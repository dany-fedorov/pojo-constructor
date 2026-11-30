import { FieldDependencyCycleError } from './errors';

function sameIdentity(left: unknown, right: unknown): boolean {
  return left === right || Object.is(left, right);
}

/** One in-flight field evaluation. Edges last until the dependent read settles. */
export class FieldEvaluation {
  private active = true;
  private readonly dependencies = new Set<FieldEvaluation>();

  constructor(
    readonly fieldName: string,
    private readonly input: unknown,
    private readonly mode: 'sync' | 'async',
    private readonly parent?: FieldEvaluation,
    private readonly cache?: { key: unknown },
  ) {}

  dependOn(dependency: FieldEvaluation): () => void {
    if (!this.active || !dependency.active) return () => {};

    // A cached dependency can already be waiting on this evaluation, even
    // when it started in another concurrent output field.
    const existingPath = dependency.pathTo(this, new Set());
    if (existingPath) {
      throw new FieldDependencyCycleError(
        [this, ...existingPath].map((field) => field.fieldName),
      );
    }

    // An uncached evaluation gets a fresh node. Re-entering an active ancestor
    // with the same input and mode still forms a recursive dependency.
    const ancestry = [dependency.fieldName];
    for (
      let ancestor: FieldEvaluation | undefined = this;
      ancestor;
      ancestor = ancestor.parent
    ) {
      ancestry.unshift(ancestor.fieldName);
      if (
        ancestor.active &&
        ancestor.fieldName === dependency.fieldName &&
        ancestor.mode === dependency.mode &&
        (sameIdentity(ancestor.input, dependency.input) ||
          (ancestor.cache &&
            dependency.cache &&
            sameIdentity(ancestor.cache.key, dependency.cache.key)))
      ) {
        throw new FieldDependencyCycleError(ancestry);
      }
    }

    this.dependencies.add(dependency);
    return () => {
      this.dependencies.delete(dependency);
    };
  }

  finish(): void {
    this.active = false;
    this.dependencies.clear();
  }

  private pathTo(
    target: FieldEvaluation,
    visited: Set<FieldEvaluation>,
  ): FieldEvaluation[] | undefined {
    if (this === target) return [this];
    if (!this.active || visited.has(this)) return undefined;
    visited.add(this);
    for (const dependency of Array.from(this.dependencies)) {
      const path = dependency.pathTo(target, visited);
      if (path) return [this, ...path];
    }
    return undefined;
  }
}
