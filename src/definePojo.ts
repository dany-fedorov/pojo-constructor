import type { GuaranteedKeys } from './PojoConstructorSyncAndAsync/fieldSelection';
import type { FieldFailureContext } from './PojoConstructorSyncAndAsync/errors';
import { assertKnownOutputField } from './PojoConstructorSyncAndAsync/getSortedKeysForPojoConstructorSyncAndAsyncProps';
import type { PreparedPojoBuild } from './PojoConstructorSyncAndAsync/PreparedPojoBuild';
import { PojoConstructorSyncAndAsync } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
import {
  toBuildRequest,
  type FieldReadArguments,
  type PojoBuildRequestArguments,
} from './PojoConstructorSyncAndAsync/PojoBuildArguments';
import type {
  AsyncFieldErrorHandler,
  PojoConstructorSyncAndAsyncBoxedOptions,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncOptions';
import type {
  PojoConstructorSyncAndAsyncProps,
  PojoFieldMetadata,
  PojoFieldResult,
  PojoSyncAndAsyncResult,
  FieldAcquisition,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import type { PojoBuildResult } from './PojoConstructorSyncAndAsync/PojoHost';

type FieldKey<All> = Extract<keyof All, string>;

type DefinitionField<
  All extends object,
  Key extends FieldKey<All>,
  Metadata,
> = (Pick<All, Key> extends Required<Pick<All, Key>>
  ? { value: All[Key] }
  : { value?: Required<Pick<All, Key>>[Key] }) & {
  metadata?: PojoFieldMetadata<All[Key], Metadata>;
};

type DefinitionResult<
  All extends object,
  Key extends FieldKey<All>,
  Metadata,
> = DefinitionField<All, Key, Metadata> & {
  /** Replaces the entire field result for this name and takes precedence over a propagated variant. */
  variantOverrides?: Record<string, DefinitionField<All, Key, Metadata>>;
  /** Carries assembled variants from a nested boxed result. */
  variants?: Partial<Record<string, DefinitionField<All, Key, Metadata>>>;
};

type DefinitionProxy<All extends object, Input, Metadata> = {
  [Key in FieldKey<All>]-?: (
    ...args: FieldReadArguments<Input>
  ) => PojoSyncAndAsyncResult<DefinitionResult<All, Key, Metadata>>;
};

type DefinitionHelpers<All extends object, Input, Metadata> = {
  readonly resolveCached: DefinitionProxy<All, Input, Metadata>;
  readonly resolveUncached: DefinitionProxy<All, Input, Metadata>;
  readonly fieldDefinitions: PojoDefinitions<All, Input, Metadata>;
  readonly fieldName: FieldKey<All>;
  readonly buildName: string;
  /** @deprecated Use resolveCached. */
  readonly cache: DefinitionProxy<All, Input, Metadata>;
  /** @deprecated Use resolveUncached. */
  readonly proxy: DefinitionProxy<All, Input, Metadata>;
  /** @deprecated Use fieldName. */
  readonly key: FieldKey<All>;
  /** @deprecated Use buildName. */
  readonly constructorName: string;
};

/** A resolver for one string-keyed field, with access to the entire graph. */
export type PojoFieldResolver<
  All extends object,
  Key extends FieldKey<All>,
  Input = undefined,
  Metadata = unknown,
> = (
  input: Input,
  helpers: DefinitionHelpers<All, Input, Metadata>,
) => FieldAcquisition<DefinitionResult<All, Key, Metadata>>;

/** @deprecated Use PojoFieldResolver. */
export type PojoDefinition<
  All extends object,
  Key extends FieldKey<All>,
  Input = undefined,
  Metadata = unknown,
> = PojoFieldResolver<All, Key, Input, Metadata>;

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
  Metadata = unknown,
> = [OpenKey<FieldKey<All>>] extends [never]
  ? {
      [Key in FieldKey<All>]-?: PojoFieldResolver<All, Key, Input, Metadata>;
    }
  : never;

export type PojoDefinitionOptions<Input = undefined> = Pick<
  PojoConstructorSyncAndAsyncBoxedOptions<object, Input>,
  'concurrency' | 'cacheKeyFromConstructorInput' | 'buildName'
>;

type Projection<
  All extends object,
  Keys extends readonly string[],
  Selected extends FieldKey<All> = Extract<Keys[number], FieldKey<All>>,
  Possible extends FieldKey<All> = Exclude<Selected, GuaranteedKeys<Keys>>,
> = [Possible] extends [never]
  ? Pick<All, Selected>
  : Pick<All, GuaranteedKeys<Keys> & FieldKey<All>> &
      Partial<Pick<All, Possible>>;

type BuildInput<Input> =
  | [input: Input]
  | (undefined extends Input ? [input?: undefined] : never);

/** A failed selected field and its build diagnostic. */
export type PartialFieldFailure = {
  readonly error: unknown;
  readonly context: FieldFailureContext;
};

export type PartialPojoBuildResult<
  Output extends object,
  Metadata = unknown,
  Variant extends object = Output,
> = PojoBuildResult<Partial<Output>, Metadata, Partial<Variant>> & {
  readonly failures: readonly PartialFieldFailure[];
};

export type PartialAsyncBuildOptions = {
  /** Receives each failed selected field. A rejected handler rejects the build. */
  onFieldError?: AsyncFieldErrorHandler;
};

/** A reusable selection. Each call starts a fresh build and cache. */
export type PojoProjection<
  Output extends object,
  Input = undefined,
  Metadata = unknown,
  Variant extends object = Output,
> = {
  buildSync(
    ...args: PojoBuildRequestArguments<Input, never>
  ): PojoBuildResult<Output, Metadata, Variant>;
  buildAsync(
    ...args: PojoBuildRequestArguments<Input, never>
  ): Promise<PojoBuildResult<Output, Metadata, Variant>>;
  /** @deprecated Use buildSync. */
  sync(...args: BuildInput<Input>): PojoBuildResult<Output, Metadata, Variant>;
  /** @deprecated Use buildAsync. */
  async(
    ...args: BuildInput<Input>
  ): Promise<PojoBuildResult<Output, Metadata, Variant>>;
  /** Omits failed fields and returns the successful fields as a partial result. */
  buildPartialAsync(
    ...args: PojoBuildRequestArguments<Input, PartialAsyncBuildOptions>
  ): Promise<PartialPojoBuildResult<Output, Metadata, Variant>>;
};

/** A complete definition with independently reusable output projections. */
export interface PojoSchema<
  All extends object,
  Input = undefined,
  Metadata = unknown,
  Variant extends object = All,
> {
  selectOutputFields<Keys extends FieldKey<All>[]>(
    ...keys: Keys
  ): PojoProjection<
    Projection<All, Keys>,
    Input,
    Metadata,
    Projection<Variant, Keys>
  >;

  /** @deprecated Use selectOutputFields. */
  select<Keys extends FieldKey<All>[]>(
    ...keys: Keys
  ): PojoProjection<
    Projection<All, Keys>,
    Input,
    Metadata,
    Projection<Variant, Keys>
  >;
}

type InferredFieldDefinitions<Input = undefined> = Record<
  string,
  (input: Input) => FieldAcquisition<PojoFieldResult<unknown>>
>;

type AcquisitionResult<Acquisition> = Acquisition extends {
  sync: () => infer Result;
}
  ? Result | AsyncAcquisitionResult<Acquisition>
  : AsyncAcquisitionResult<Acquisition>;

type AsyncAcquisitionResult<Acquisition> = Acquisition extends {
  async: () => PromiseLike<infer Result>;
}
  ? Result
  : never;

type VariantResults<
  Result,
  Channel extends 'variantOverrides' | 'variants',
> = Channel extends keyof Result
  ? NonNullable<
      NonNullable<Result[Channel]>[keyof NonNullable<Result[Channel]>]
    >
  : never;

type PossibleResults<Result> = Result extends object
  ?
      | Result
      | VariantResults<Result, 'variantOverrides'>
      | VariantResults<Result, 'variants'>
  : never;

type ResolverResults<
  Resolver,
  Channel extends 'base' | 'variant',
> = Resolver extends (...args: never[]) => infer Acquisition
  ? Channel extends 'base'
    ? AcquisitionResult<Acquisition>
    : PossibleResults<AcquisitionResult<Acquisition>>
  : never;

type InferredChannel<Result, Key extends PropertyKey> = Result extends object
  ? Key extends keyof Result
    ? Required<Pick<Result, Key>>[Key]
    : never
  : never;

type InferredOutput<
  Fields extends object,
  Channel extends 'base' | 'variant',
> = {
  [Key in keyof Fields as [ResolverResults<Fields[Key], Channel>] extends [
    { value: unknown },
  ]
    ? Key
    : never]: InferredChannel<ResolverResults<Fields[Key], Channel>, 'value'>;
} & {
  [Key in keyof Fields as [ResolverResults<Fields[Key], Channel>] extends [
    { value: unknown },
  ]
    ? never
    : Key]?: InferredChannel<ResolverResults<Fields[Key], Channel>, 'value'>;
};

type InferredMetadata<
  Fields extends object,
  Metadata = InferredChannel<
    ResolverResults<Fields[keyof Fields], 'variant'>,
    'metadata'
  >,
> = [Metadata] extends [never] ? unknown : Metadata;

type FiniteInferredDefinitions<Fields> = Fields &
  ([keyof Fields] extends [string]
    ? [OpenKey<FieldKey<Fields>>] extends [never]
      ? unknown
      : never
    : never);

type InferredSchema<Fields extends object, Input> = PojoSchema<
  InferredOutput<Fields, 'base'>,
  Input,
  InferredMetadata<Fields>,
  InferredOutput<Fields, 'variant'>
>;

type InputResolvers<Input, Acquisitions> = {
  [Key in keyof Acquisitions]: (input: Input) => Acquisitions[Key];
};

export interface PojoDefinitionFor<Input> {
  <
    Acquisitions extends Record<
      string,
      FieldAcquisition<PojoFieldResult<unknown>>
    >,
  >(
    definitions: InputResolvers<Input, Acquisitions>,
    options?: PojoDefinitionOptions<Input>,
  ): FiniteInferredDefinitions<Acquisitions> extends never
    ? never
    : InferredSchema<InputResolvers<Input, Acquisitions>, Input>;

  withFields<All extends object, Metadata = unknown>(
    definitions: PojoDefinitions<All, Input, Metadata>,
    options?: PojoDefinitionOptions<Input>,
  ): PojoSchema<All, Input, Metadata>;
}

/** Fixes the input type, then infers independent fields or contextualizes a graph. */
export function definePojoFor<Input>(): PojoDefinitionFor<Input> {
  // Both entry points use the same runtime builder with different inference.
  const build = (definitions: object, options?: object) =>
    Reflect.apply(definePojo, undefined, [definitions, options]);
  return Object.assign(build, {
    withFields: build,
  }) as unknown as PojoDefinitionFor<Input>;
}

/**
 * Defines field resolvers and selects which fields appear in the public host.
 * Unselected fields can still be resolved through cache or proxy dependencies.
 */
export function definePojo<Fields extends InferredFieldDefinitions>(
  definitions: FiniteInferredDefinitions<Fields>,
  options?: PojoDefinitionOptions,
): InferredSchema<Fields, undefined>;

export function definePojo<
  All extends object = never,
  Input = undefined,
  Metadata = unknown,
>(
  definitions: [All] extends [never]
    ? never
    : PojoDefinitions<All, Input, Metadata>,
  options?: PojoDefinitionOptions<Input>,
): PojoSchema<All, Input, Metadata>;

export function definePojo<
  All extends object,
  Input = undefined,
  Metadata = unknown,
>(
  definitions: PojoDefinitions<All, Input, Metadata>,
  options?: PojoDefinitionOptions<Input>,
): object {
  return createSchema(definitions, options);
}

function createSchema<All extends object, Input, Metadata>(
  definitions: PojoDefinitions<All, Input, Metadata>,
  options?: PojoDefinitionOptions<Input>,
): PojoSchema<All, Input, Metadata> {
  const { concurrency, cacheKeyFromConstructorInput, buildName } =
    options ?? {};
  const legacyName: unknown = options && Reflect.get(options, 'name');

  function selectOutputFields<Keys extends FieldKey<All>[]>(
    ...keys: Keys
  ): PojoProjection<Projection<All, Keys>, Input, Metadata> {
    const selected = Array.from(new Set(keys));
    for (const fieldName of selected) {
      assertKnownOutputField(definitions, fieldName, false);
    }
    const constructor = new PojoConstructorSyncAndAsync<All, Input, Metadata>(
      // The legacy engine supports a wider result type for fields that admit undefined.
      definitions as unknown as PojoConstructorSyncAndAsyncProps<
        All,
        Input,
        Metadata
      >,
      {
        outputFields: selected,
        ...(concurrency === undefined ? {} : { concurrency }),
        ...(cacheKeyFromConstructorInput === undefined
          ? {}
          : { cacheKeyFromConstructorInput }),
        ...(buildName === undefined ? {} : { buildName }),
        ...(typeof legacyName === 'string' ? { name: legacyName } : {}),
      },
    );
    // Only the selected keys are assembled by the engine.
    const build = (...args: PojoBuildRequestArguments<Input, never>) =>
      constructor.prepareBuild(...args) as unknown as PreparedPojoBuild<
        PojoBuildResult<Projection<All, Keys>, Metadata>
      >;
    const buildSync = (...args: PojoBuildRequestArguments<Input, never>) =>
      build(...args).buildSync();
    const buildAsync = async (
      ...args: PojoBuildRequestArguments<Input, never>
    ) => build(...args).buildAsync();
    return {
      buildSync,
      buildAsync,
      sync: (...args) => buildSync(...toBuildRequest<Input, never>(args)),
      async: (...args) => buildAsync(...toBuildRequest<Input, never>(args)),
      buildPartialAsync: async (...[request]) => {
        const failures: PartialFieldFailure[] = [];
        const args = [
          {
            input: request?.input,
            options: {
              onFieldErrorAsync: (error, context) => {
                failures.push({ error, context });
                return request?.options?.onFieldError?.(error, context);
              },
            },
          },
        ] as PojoBuildRequestArguments<
          Input,
          PojoConstructorSyncAndAsyncBoxedOptions<All, Input, Metadata>
        >;
        const result = (await constructor
          .prepareBuild(...args)
          .buildAsync()) as unknown as PojoBuildResult<
          Partial<Projection<All, Keys>>,
          Metadata
        >;
        failures.sort(
          (left, right) => left.context.fieldIndex - right.context.fieldIndex,
        );
        return Object.assign(result, { failures: Object.freeze(failures) });
      },
    };
  }

  return {
    selectOutputFields,
    /** @deprecated Use selectOutputFields. */
    select: selectOutputFields,
  };
}
