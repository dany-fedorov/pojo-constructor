import type {
  Field,
  FieldContext,
  Inspection,
  Omitted,
  Present,
} from './field.js';
import { buildNested } from './projection.js';
import {
  copyEvidence,
  type Evidence,
  type ProvenanceNode,
} from './provenance.js';

/** A field requested a dependency that is already waiting for it. */
export class FieldDependencyCycleError extends Error {
  constructor(readonly fields: readonly string[]) {
    super(`Field dependency cycle: ${fields.join(' -> ')}`);
    this.name = 'FieldDependencyCycleError';
  }
}

/** A value-only read requested a field whose resolver recorded an omission. */
export class FieldOmittedError extends Error {
  constructor(readonly label: string) {
    super(`Field ${JSON.stringify(label)} was omitted`);
    this.name = 'FieldOmittedError';
  }
}

type Failed = { id: number; status: 'failed'; error: unknown };
export type Evaluated<Value> =
  | { id: number; status: 'present'; value: Value; outcome: object }
  | { id: number; status: 'omitted' }
  | Failed;

class Attempt {
  readonly reads: number[] = [];
  readonly waits = new Set<Attempt>();
  result!: Promise<Evaluated<unknown>>;

  constructor(
    readonly id: number,
    readonly handle: object,
    readonly label: string,
    readonly input: unknown,
    readonly key: unknown,
    readonly strategy: object,
    readonly parent?: Attempt,
  ) {}

  pathTo(target: Attempt, visited = new Set<Attempt>()): string[] | undefined {
    if (this === target) return [this.label];
    if (visited.has(this)) return undefined;
    visited.add(this);
    for (const dependency of this.waits) {
      const path = dependency.pathTo(target, visited);
      if (path) return [this.label, ...path];
    }
    return undefined;
  }
}

function sameKey(a: unknown, b: unknown): boolean {
  return a === b || Object.is(a, b);
}

/** Owns the cache, in-flight dependencies and completed records of one build. @internal */
export class EvaluationTable {
  private nextId = 1;
  private readonly records = new Map<number, ProvenanceNode>();
  readonly nodes: ReadonlyMap<number, ProvenanceNode> = this.records;
  private readonly active = new Map<number, Attempt>();
  private readonly cache = new Map<
    object,
    Map<object, Map<unknown, Attempt>>
  >();

  private entriesFor(strategy: object, handle: object): Map<unknown, Attempt> {
    let handles = this.cache.get(strategy);
    if (!handles) {
      handles = new Map();
      this.cache.set(strategy, handles);
    }
    let entries = handles.get(handle);
    if (!entries) {
      entries = new Map();
      handles.set(handle, entries);
    }
    return entries;
  }

  failure(label: string, error: unknown, parentId?: number): Failed {
    const id = this.nextId++;
    if (parentId !== undefined) this.active.get(parentId)?.reads.push(id);
    this.records.set(
      id,
      Object.freeze({ id, label, status: 'failed', reads: Object.freeze([]) }),
    );
    return { id, status: 'failed', error };
  }

  evaluate<I, V>(
    handle: Field<I, V, boolean>,
    input: I,
    cacheKey: (input: I) => unknown,
    parentId?: number,
    fresh = false,
  ): Promise<Evaluated<V>> {
    const label = handle.label;
    const parent =
      parentId === undefined ? undefined : this.active.get(parentId);
    let key: unknown;
    try {
      key = cacheKey(input);
    } catch (error) {
      return Promise.resolve(this.failure(label, error, parentId));
    }
    const entries = fresh ? undefined : this.entriesFor(cacheKey, handle);
    const cached = entries?.get(key);
    if (parent) {
      const path = cached?.pathTo(parent);
      if (path)
        return Promise.resolve(
          this.failure(
            label,
            new FieldDependencyCycleError([parent.label, ...path]),
            parentId,
          ),
        );
      // A fresh read cannot hit the cache. Detect re-entry using the handle
      // and input/key of its active ancestors before allocating another task.
      if (!cached) {
        const chain = [label];
        for (
          let ancestor: Attempt | undefined = parent;
          ancestor;
          ancestor = ancestor.parent
        ) {
          chain.unshift(ancestor.label);
          if (
            ancestor.handle === handle &&
            (sameKey(ancestor.input, input) ||
              (ancestor.strategy === cacheKey && sameKey(ancestor.key, key)))
          ) {
            return Promise.resolve(
              this.failure(
                label,
                new FieldDependencyCycleError(chain),
                parentId,
              ),
            );
          }
        }
      }
    }
    const attempt =
      cached ??
      new Attempt(this.nextId++, handle, label, input, key, cacheKey, parent);
    if (!cached) {
      this.active.set(attempt.id, attempt);
      entries?.set(key, attempt);
      // Install the attempt and its promise before invoking user code so a
      // simultaneous selection or nested read can safely join the same work.
      attempt.result = Promise.resolve().then(async () => {
        const result = await this.run(attempt, handle, input, cacheKey);
        this.active.delete(attempt.id);
        if (result.status === 'failed') entries?.delete(key);
        return result;
      });
    }
    const result = attempt.result as Promise<Evaluated<V>>;
    if (!parent) return result;
    parent.reads.push(attempt.id);
    if (!this.active.has(attempt.id)) return result;
    parent.waits.add(attempt);
    return result.then((out) => {
      parent.waits.delete(attempt);
      return out;
    });
  }

  private async run<I, V>(
    attempt: Attempt,
    handle: Field<I, V, boolean>,
    input: I,
    cacheKey: (input: I) => unknown,
  ): Promise<Evaluated<V>> {
    let accepting = true;
    const pending = new Set<Promise<unknown>>();
    function track<T>(start: () => Promise<T>): Promise<T> {
      if (!accepting)
        return Promise.reject(new Error('Field resolver context is closed'));
      const task = start();
      pending.add(task);
      const done = () => {
        pending.delete(task);
      };
      task.then(done, done);
      return task;
    }
    const inspect = async <T>(
      target: Field<I, T, boolean>,
      args: [] | [I],
      fresh: boolean,
    ): Promise<Inspection<T>> => {
      const result = await this.evaluate(
        target,
        args.length ? args[0] : input,
        cacheKey,
        attempt.id,
        fresh,
      );
      if (result.status === 'failed') throw result.error;
      return result.status === 'present'
        ? { present: true, value: result.value }
        : { present: false };
    };
    const read = async <T>(
      target: Field<I, T, boolean>,
      args: [] | [I],
      fresh: boolean,
    ): Promise<Awaited<T>> => {
      const result = await inspect(target, args, fresh);
      if (!result.present) throw new FieldOmittedError(target.label);
      return await result.value;
    };
    const context: FieldContext<I> = {
      input,
      read: (target, ...args) => track(() => read(target, args, false)),
      readFresh: (target, ...args) => track(() => read(target, args, true)),
      inspect: (target, ...args) => track(() => inspect(target, args, false)),
      build: (projection, options) =>
        track(() => buildNested(projection, this, options.input, attempt.id)),
    };
    let result: Evaluated<V>;
    let why: Evidence | undefined;
    try {
      const resolved = handle.resolve(context);
      const outcome =
        resolved && 'then' in resolved && typeof resolved.then === 'function'
          ? await resolved
          : (resolved as Present<V> | Omitted);
      accepting = false;
      if (!outcome || typeof outcome !== 'object')
        throw new TypeError('A field resolver must return an outcome object');
      const hasValue = Object.hasOwn(outcome, 'value');
      const omitted = outcome.omitted;
      if (omitted !== undefined) {
        if (
          !handle.optional ||
          omitted !== true ||
          (hasValue && outcome.value !== undefined)
        )
          throw new TypeError('Invalid omitted field outcome');
        result = { id: attempt.id, status: 'omitted' };
      } else {
        if (!hasValue)
          throw new TypeError(
            'A present field outcome requires its own value property',
          );
        result = {
          id: attempt.id,
          status: 'present',
          value: outcome.value,
          outcome,
        };
      }
      why = copyEvidence(outcome.why);
    } catch (error) {
      result = { id: attempt.id, status: 'failed', error };
    } finally {
      accepting = false;
      // A resolver may stop waiting (e.g. Promise.race). Its observed reads
      // still belong to the explanation and must settle before it is published.
      if (pending.size) await Promise.allSettled(pending);
    }
    const node = {
      id: attempt.id,
      label: attempt.label,
      status: result.status,
      reads: Object.freeze(attempt.reads),
    };
    this.records.set(attempt.id, Object.freeze(why ? { ...node, why } : node));
    return result;
  }
}
