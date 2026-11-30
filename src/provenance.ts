/** A JSON value that may appear in field evidence. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | Evidence;

/** A rule's recorded reason or source. */
export type Evidence = { readonly [key: string]: JsonValue };

/** A completed field evaluation. Reads retain call order, including cache hits. */
export interface ProvenanceNode {
  readonly id: number;
  readonly label: string;
  readonly status: 'present' | 'omitted' | 'failed';
  readonly why?: Evidence;
  readonly reads: readonly number[];
}

function invalidEvidence(): never {
  throw new TypeError(
    'Field evidence must be a JSON record with finite numbers and acyclic data properties',
  );
}

function copyJson(value: unknown, parents: Set<object>): JsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean')
    return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'object' || parents.has(value)) return invalidEvidence();
  parents.add(value);
  let result: JsonValue;
  if (Array.isArray(value)) {
    const items: JsonValue[] = [];
    if (Reflect.ownKeys(value).length !== value.length + 1)
      return invalidEvidence();
    for (let i = 0; i < value.length; i++) {
      const entry = Object.getOwnPropertyDescriptor(value, i);
      if (!entry || !('value' in entry)) return invalidEvidence();
      items.push(copyJson(entry.value, parents));
    }
    result = Object.freeze(items);
  } else {
    const prototype: unknown = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null)
      return invalidEvidence();
    const entries: [string, JsonValue][] = [];
    for (const key of Reflect.ownKeys(value)) {
      const entry = Object.getOwnPropertyDescriptor(value, key)!;
      if (typeof key !== 'string' || !entry.enumerable || !('value' in entry))
        return invalidEvidence();
      entries.push([key, copyJson(entry.value, parents)]);
    }
    result = Object.freeze(Object.fromEntries(entries));
  }
  parents.delete(value);
  return result;
}

/** @internal */
export function copyEvidence(value: unknown): Evidence {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    return invalidEvidence();
  return copyJson(value, new Set()) as Evidence;
}
