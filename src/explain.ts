import type { ProvenanceNode } from './provenance.js';

/** A build-local evaluation and the evaluations reachable through its observed reads. */
export interface Explanation {
  readonly rootId: number;
  readonly nodes: readonly ProvenanceNode[];
}

export interface PathEntry {
  readonly id: number;
  readonly children: PathIndex | undefined;
  readonly shape: OwnShape | undefined;
}

export type PathIndex = ReadonlyMap<string, PathEntry>;
type OwnShape = ReadonlyMap<PropertyKey, OwnShape | undefined>;

// Build one property-key graph per assembly. Aliases and back edges share nodes.
// The returned maps contain only keys and links. Raw objects live in the worklist
// and the temporary WeakMap, neither of which is retained by the explanation.
export class ShapeSnapshot {
  private readonly seen = new WeakMap<object, OwnShape>();

  capture(value: unknown): OwnShape | undefined {
    const pending: [object, Map<PropertyKey, OwnShape | undefined>][] = [];
    const discover = (item: unknown): OwnShape | undefined => {
      if (item === null || typeof item !== 'object') return undefined;
      const known = this.seen.get(item);
      if (known) return known;
      const shape = new Map<PropertyKey, OwnShape | undefined>();
      this.seen.set(item, shape);
      pending.push([item, shape]);
      return shape;
    };

    const root = discover(value);
    while (pending.length) {
      const [item, shape] = pending.pop()!;
      let descriptors: PropertyDescriptorMap;
      try {
        if (!Array.isArray(item)) {
          const proto: unknown = Object.getPrototypeOf(item);
          if (proto !== null && proto !== Object.prototype) continue;
        }
        descriptors = Object.getOwnPropertyDescriptors(item);
      } catch {
        // Proxies may deny reflection. Keep the field or property as a leaf.
        continue;
      }
      for (const key of Reflect.ownKeys(descriptors)) {
        const descriptor = descriptors[key]!;
        shape.set(key, Object.hasOwn(descriptor, 'value') ? discover(descriptor.value) : undefined);
      }
    }
    return root;
  }
}

function findRoot(index: PathIndex, path: readonly PropertyKey[]): number | undefined {
  for (let i = 0; i < path.length; i++) {
    const key = path[i]!;
    if (typeof key === 'symbol') return undefined;
    const entry = index.get(String(key));
    if (!entry) return undefined;
    if (i === path.length - 1) return entry.id;
    if (entry.children) {
      index = entry.children;
      continue;
    }
    let shape = entry.shape;
    for (let j = i + 1; j < path.length; j++) {
      const segment = path[j]!;
      const ownKey = typeof segment === 'number' ? String(segment) : segment;
      if (!shape?.has(ownKey)) return undefined;
      shape = shape.get(ownKey);
    }
    return entry.id;
  }
  return undefined;
}

export function createExplainer(paths: PathIndex, nodes: ReadonlyMap<number, ProvenanceNode>) {
  return (path: readonly PropertyKey[]): Explanation | undefined => {
    const rootId = findRoot(paths, path);
    if (rootId === undefined) return undefined;
    const reachable: ProvenanceNode[] = [];
    const seen = new Set<number>();
    const pending = [rootId];
    while (pending.length) {
      const id = pending.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      const node = nodes.get(id)!;
      reachable.push(node);
      for (let i = node.reads.length - 1; i >= 0; i--)
        pending.push(node.reads[i]!);
    }
    return Object.freeze({ rootId, nodes: Object.freeze(reachable) });
  };
}
