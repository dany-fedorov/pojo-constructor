import type { Field } from './field.js';
import { EvaluationTable, type Evaluated } from './evaluateFields.js';
import {
  createExplainer,
  ShapeSnapshot,
  type Explanation,
  type PathEntry,
  type PathIndex,
} from './explain.js';
import type { Evidence } from './provenance.js';

/** Options shared by builds of a projection and its selections. */
export interface ProjectionOptions<Input> {
  /** Map equivalent input values to the same field-cache key. Defaults to input identity. */
  readonly cacheKey?: (input: Input) => unknown;
  /** Maximum selected fields to start at once. Defaults to all selected fields. */
  readonly concurrency?: number;
}

/** Arguments for an individual build. */
export interface BuildOptions<Input> {
  readonly input: Input;
  /** Override the projection's selected-field concurrency for this build. */
  readonly concurrency?: number;
}

/** A field failure identified by the public output path, including nested projections. */
export interface FieldFailure {
  readonly path: readonly string[];
  readonly error: unknown;
}

/** Rejection of a strict build with failures ordered by selected output keys. */
export class PojoBuildError extends Error {
  constructor(readonly failures: readonly FieldFailure[]) {
    super(
      'Failed to build field(s): ' +
        failures.map((f) => JSON.stringify(f.path)).join(', '),
      { cause: failures[0]?.error },
    );
    this.name = 'PojoBuildError';
  }
}

/** The built object and a lookup of the evidence for each selected output path. */
export interface BuildResult<Output extends object> {
  readonly value: Output;
  /** Return the reachable evidence, or undefined for a path outside the built fields. */
  explain(path: readonly PropertyKey[]): Explanation | undefined;
}

/** Successful fields and ordered failures from a build that evaluated every selected field. */
export interface PartialBuildResult<Output extends object> extends BuildResult<
  Partial<Output>
> {
  readonly failures: readonly FieldFailure[];
}

type Getters<Input> = Record<string, () => Field<Input, unknown, boolean>>;
type OptionalKeys<Input, G extends Getters<Input>> = {
  [K in keyof G]: true extends ReturnType<G[K]>['optional'] ? K : never;
}[keyof G];
type FieldValue<F> =
  F extends Field<infer _Input, infer Value, boolean> ? Value : never;

type OutputKey<K> = K extends string | number ? `${K}` : never;
type Projected<Input, G extends Getters<Input>> = {
  -readonly [
    K in Exclude<keyof G, OptionalKeys<Input, G>> as OutputKey<K>
  ]: FieldValue<ReturnType<G[K]>>;
} & {
  -readonly [K in OptionalKeys<Input, G> as OutputKey<K>]?: FieldValue<
    ReturnType<G[K]>
  >;
};

type IsUnion<Key, Original = Key> = Key extends Original
  ? [Original] extends [Key]
    ? false
    : true
  : never;
type SingleLiteral<Key extends string> =
  {} extends Record<Key, never>
    ? never
    : true extends IsUnion<Key>
      ? never
      : Key;

// Only a literal tuple slot guarantees a key. A spread can occur before or after it.
type GuaranteedKeys<
  Keys extends readonly string[],
  Found extends string = never,
> = [Keys] extends [
  readonly [
    infer First extends string,
    ...infer Rest extends readonly string[],
  ],
]
  ? GuaranteedKeys<Rest, Found | SingleLiteral<First>>
  : [Keys] extends [
        readonly [
          ...infer Rest extends readonly string[],
          infer Last extends string,
        ],
      ]
    ? GuaranteedKeys<Rest, Found | SingleLiteral<Last>>
    : Found;
type Selection<O, Keys extends readonly (keyof O & string)[]> = Pick<
  O,
  Extract<GuaranteedKeys<Keys>, keyof O>
> &
  Partial<Pick<O, Exclude<Keys[number], GuaranteedKeys<Keys>>>>;

/** A projector for a single input type. Each output key names a deferred field handle getter. */
export interface InputProjector<Input> {
  project<G extends Getters<Input>>(
    getters: G & Record<Extract<keyof G, symbol>, never>,
    options?: ProjectionOptions<Input>,
  ): Projection<Input, Projected<Input, G>>;
}

interface Run {
  value: object;
  failures: FieldFailure[];
  paths: Map<string, PathEntry>;
}

// Only the field that called ctx.build can publish the child paths from that
// call. Reading its value or observing its exception records a dependency edge.
interface NestedIndex {
  readonly ownerId: number;
  readonly paths: PathIndex;
  readonly failures: readonly FieldFailure[];
}
const nestedIndexes = new WeakMap<EvaluationTable, WeakMap<object, NestedIndex>>();

function rememberNested(table: EvaluationTable, outcome: object, entry: NestedIndex) {
  let index = nestedIndexes.get(table);
  if (!index) {
    index = new WeakMap();
    nestedIndexes.set(table, index);
  }
  index.set(outcome, entry);
}

const runProjection = Symbol('runProjection');

/** A lazy selection of named fields. Each public build starts a new evaluation table. */
export interface Projection<Input, Output extends object> {
  /** Select distinct keys in call order. A widened list yields optional output keys. */
  select<const Keys extends readonly (keyof Output & string)[]>(
    ...keys: Keys
  ): Projection<Input, Selection<Output, Keys>>;
  /** Build every selected field and reject with a PojoBuildError if any field fails. */
  readonly build: (options: BuildOptions<Input>) => Promise<BuildResult<Output>>;
  /** Return successful fields together with ordered failures. */
  readonly buildPartial: (
    options: BuildOptions<Input>,
  ) => Promise<PartialBuildResult<Output>>;
  /** @internal */
  [runProjection](
    table: EvaluationTable,
    options: BuildOptions<Input>,
    parentId?: number,
  ): Promise<Run>;
}

function identity<Input>(input: Input) {
  return input;
}

function concurrencyLimit(value: number): number {
  if (value !== Infinity && (!Number.isSafeInteger(value) || value < 1)) {
    throw new RangeError('concurrency must be a positive integer or Infinity');
  }
  return value;
}

function createProjection<Input, Output extends object>(
  getters: Getters<Input>,
  selected: readonly string[],
  options: ProjectionOptions<Input>,
): Projection<Input, Output> {
  const cacheKey = options.cacheKey ?? identity;
  const defaultConcurrency = concurrencyLimit(options.concurrency ?? Infinity);

  async function run(
    table: EvaluationTable,
    build: BuildOptions<Input>,
    parentId?: number,
  ): Promise<Run> {
    const limit = concurrencyLimit(build.concurrency ?? defaultConcurrency);
    const results: Evaluated<unknown>[] = [];
    let next = 0;
    async function worker() {
      while (next < selected.length) {
        const i = next++;
        const key = selected[i]!;
        try {
          results[i] = await table.evaluate(
            getters[key]!(),
            build.input,
            cacheKey,
            parentId,
          );
        } catch (error) {
          results[i] = table.failure(key, error, parentId);
        }
      }
    }
    await Promise.all(
      Array.from({ length: Math.min(limit, selected.length) }, worker),
    );

    const value = {};
    const failures: FieldFailure[] = [];
    const paths = new Map<string, PathEntry>();
    const shapes = new ShapeSnapshot();
    selected.forEach((key, i) => {
      const evaluation = results[i]!;
      const present = evaluation.status === 'present';
      let children: PathIndex | undefined;
      if (present) {
        Object.defineProperty(value, key, {
          value: evaluation.value,
          enumerable: true,
          writable: true,
          configurable: true,
        });
        const nested = nestedIndexes.get(table)?.get(evaluation.outcome);
        if (nested?.ownerId === evaluation.id) children = nested.paths;
      } else if (evaluation.status === 'failed') {
        const error = evaluation.error;
        const nested = typeof error === 'object' && error !== null
          ? nestedIndexes.get(table)?.get(error)
          : undefined;
        if (nested?.ownerId === evaluation.id) {
          children = nested.paths;
          for (const failure of nested.failures)
            failures.push({
              path: [key, ...failure.path],
              error: failure.error,
            });
        } else {
          const cause = nested?.failures.length === 1 ? nested.failures[0]!.error : error;
          failures.push({ path: [key], error: cause });
        }
      }
      paths.set(key, {
        id: evaluation.id,
        children,
        shape: present && !children ? shapes.capture(evaluation.value) : undefined,
      });
    });
    return { value, paths, failures };
  }

  async function finish(build: BuildOptions<Input>) {
    const table = new EvaluationTable();
    const { value, failures, paths } = await run(table, build);
    return {
      value,
      failures,
      explain: createExplainer(paths, table.nodes),
    };
  }

  return {
    select(...keys) {
      const allowed = new Set(selected);
      for (const key of keys) {
        if (!allowed.has(key))
          throw new RangeError('Unknown projection key: ' + key);
      }
      return createProjection(getters, [...new Set(keys)], options);
    },
    async build(build) {
      const result = await finish(build);
      if (result.failures.length) throw new PojoBuildError(result.failures);
      return { value: result.value as Output, explain: result.explain };
    },
    async buildPartial(build) {
      const result = await finish(build);
      return { ...result, value: result.value as Partial<Output> };
    },
    [runProjection]: run,
  };
}

export function forInput<Input>(): InputProjector<Input> {
  return {
    project(getters, options = {}) {
      const prototype: unknown = Object.getPrototypeOf(getters);
      if (
        (prototype !== null && prototype !== Object.prototype) ||
        Object.getOwnPropertySymbols(getters).length > 0
      ) {
        throw new TypeError(
          'A projection requires a plain object with own string field names',
        );
      }
      return createProjection(
        getters,
        Object.getOwnPropertyNames(getters),
        options,
      );
    },
  };
}

export async function buildNested<I, O extends object>(
  projection: Projection<I, O>,
  table: EvaluationTable,
  input: I,
  parentId: number,
): Promise<{ value: O; why: Evidence }> {
  const { value, paths, failures } = await projection[runProjection](
    table,
    { input },
    parentId,
  );
  if (failures.length) {
    const error = new PojoBuildError(failures);
    rememberNested(table, error, { ownerId: parentId, paths, failures });
    throw error;
  }
  const outcome = { value: value as O, why: {} };
  rememberNested(table, outcome, { ownerId: parentId, paths, failures });
  return outcome;
}
