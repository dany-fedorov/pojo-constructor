import { PojoConstructorSyncAndAsync } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
import type { PojoConstructorSyncAndAsyncOptions } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncOptions';
import type {
  PojoConstructorSyncAndAsyncProps,
  PojoFieldMetadata,
  PojoSyncAndAsyncResult,
  PojoSyncOrAsyncResult,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import type { PojoHost } from './PojoConstructorSyncAndAsync/PojoHost';

type FieldKey<All> = Extract<keyof All, string>;

type DefinitionField<All extends object, Key extends FieldKey<All>, M> = (Pick<
  All,
  Key
> extends Required<Pick<All, Key>>
  ? { value: All[Key] }
  : { value?: Required<Pick<All, Key>>[Key] }) & {
  metadata?: PojoFieldMetadata<All[Key], M>;
};

type DefinitionResult<
  All extends object,
  Key extends FieldKey<All>,
  M,
> = DefinitionField<All, Key, M> & {
  variants?: Record<string, DefinitionField<All, Key, M>>;
};

type DefinitionProxy<All extends object, Input, M> = {
  [Key in FieldKey<All>]-?: (
    input?: Input,
  ) => PojoSyncAndAsyncResult<DefinitionResult<All, Key, M>>;
};

type DefinitionHelpers<All extends object, Input, M> = {
  readonly cache: DefinitionProxy<All, Input, M>;
  readonly proxy: DefinitionProxy<All, Input, M>;
  readonly key: FieldKey<All>;
  readonly constructorName: string;
};

/** A resolver for one string-keyed field, with access to the entire graph. */
export type PojoDefinition<
  All extends object,
  Key extends FieldKey<All>,
  Input = undefined,
  M = unknown,
> = (
  input: Input,
  helpers: DefinitionHelpers<All, Input, M>,
) => PojoSyncOrAsyncResult<DefinitionResult<All, Key, M>>;

type OpenKey<Key extends string> = Key extends unknown
  ? {} extends Record<Key, never>
    ? Key
    : never
  : never;

/**
 * Every string-keyed field has a resolver, including optional output fields.
 * The schema must list a finite set of string keys.
 */
export type PojoDefinitions<
  All extends object,
  Input = undefined,
  M = unknown,
> = [OpenKey<FieldKey<All>>] extends [never]
  ? {
      [Key in FieldKey<All>]-?: PojoDefinition<All, Key, Input, M>;
    } & ThisType<DefinitionProxy<All, Input, M>>
  : never;

export type PojoDefinitionOptions<Input = undefined> = Pick<
  PojoConstructorSyncAndAsyncOptions<object, Input>,
  'concurrency' | 'cacheKeyFromConstructorInput' | 'name'
>;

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

type Projection<
  All extends object,
  Keys extends readonly FieldKey<All>[],
  Possible extends FieldKey<All> = Exclude<Keys[number], GuaranteedKeys<Keys>>,
> = [Possible] extends [never]
  ? Pick<All, Keys[number]>
  : Pick<All, GuaranteedKeys<Keys> & FieldKey<All>> &
      Partial<Pick<All, Possible>>;

type BuildInput<Input> =
  | [input: Input]
  | (undefined extends Input ? [input?: undefined] : never);

/** A reusable selection. Each call starts a fresh build and cache. */
export type PojoProjection<
  Output extends object,
  Input = undefined,
  M = unknown,
> = {
  sync(...args: BuildInput<Input>): PojoHost<Output, M>;
  async(...args: BuildInput<Input>): Promise<PojoHost<Output, M>>;
};

/**
 * Defines field resolvers and selects which fields appear in the public host.
 * Unselected fields can still be resolved through cache or proxy dependencies.
 */
export function definePojo<All extends object, Input = undefined, M = unknown>(
  definitions: PojoDefinitions<All, Input, M>,
  options?: PojoDefinitionOptions<Input>,
) {
  const { concurrency, cacheKeyFromConstructorInput, name } = options ?? {};

  return {
    select<Keys extends FieldKey<All>[]>(
      ...keys: Keys
    ): PojoProjection<Projection<All, Keys>, Input, M> {
      const selected = Array.from(new Set(keys));
      for (const key of selected) {
        if (
          typeof key !== 'string' ||
          !Object.prototype.hasOwnProperty.call(definitions, key) ||
          typeof Reflect.get(definitions, key) !== 'function'
        ) {
          throw new TypeError(`Unknown POJO field "${String(key)}"`);
        }
      }
      const constructor = new PojoConstructorSyncAndAsync<All, Input, M>(
        // The legacy engine supports a wider result type for fields that admit undefined.
        definitions as unknown as PojoConstructorSyncAndAsyncProps<
          All,
          Input,
          M
        >,
        {
          keys: () => selected,
          ...(concurrency === undefined ? {} : { concurrency }),
          ...(cacheKeyFromConstructorInput === undefined
            ? {}
            : { cacheKeyFromConstructorInput }),
          ...(name === undefined ? {} : { name }),
        },
      );
      // Only the selected keys are assembled by the engine.
      const build = (...args: BuildInput<Input>) =>
        constructor.pojo(...args) as unknown as PojoSyncAndAsyncResult<
          PojoHost<Projection<All, Keys>, M>
        >;
      return {
        sync: (...args) => build(...args).sync(),
        async: async (...args) => build(...args).async(),
      };
    },
  };
}
