type IsUnion<Key, Original = Key> = Key extends Original
  ? [Original] extends [Key]
    ? false
    : true
  : never;

type SingleLiteral<Key extends string> = {} extends Record<Key, never>
  ? never
  : true extends IsUnion<Key>
  ? never
  : Key;

// Each fixed tuple slot can guarantee one key. A widened array supplies no
// guarantees, and a union in a slot can contain any one of its keys.
export type GuaranteedKeys<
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
