type TupleIndex<Key> = Key extends `${infer Index extends number}`
  ? Index
  : never;

type PathKey<T> = T extends readonly unknown[]
  ? number extends T['length']
    ? number
    : TupleIndex<keyof T>
  : keyof T;

// The depth bound keeps recursive object types finite during path completion.
type NestedPath<T, Depth extends unknown[] = []> =
  | readonly []
  | (Depth['length'] extends 13
      ? never
      : T extends object
      ? {
          [K in PathKey<T> & keyof T]-?: readonly [
            K,
            ...NestedPath<T[K], [...Depth, unknown]>,
          ];
        }[PathKey<T> & keyof T]
      : never);

export type PojoPath<T> = readonly PropertyKey[] & NestedPath<T>;

// A successful lookup can only descend into union members that contain the key.
type PropertyValue<T, K> = T extends unknown
  ? K extends keyof T
    ? T[K]
    : never
  : never;

export type PojoPathValue<T, Path> = Path extends readonly [
  infer Key,
  ...infer Rest,
]
  ? PojoPathValue<PropertyValue<T, Key>, Rest>
  : T;
