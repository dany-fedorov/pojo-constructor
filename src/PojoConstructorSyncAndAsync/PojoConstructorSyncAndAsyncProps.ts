import type { FieldReadArguments } from './PojoBuildArguments';
import type { PojoConstructorSyncAndAsyncHelpersHost } from './PojoConstructorSyncAndAsyncHelpersHost';
import type { PojoConstructorSyncAndAsyncUnboxedHelpersHost } from './PojoConstructorSyncAndAsyncHelpersHost';

export type { PojoKeyProcessingStage } from './errors';

export type PojoFieldMetadata<V, Metadata> =
  | Metadata
  | (V extends object ? PojoMetadata<V, Metadata> : never);

export type PojoMetadata<Pojo extends object, Metadata = unknown> = {
  [K in keyof Pojo]?: PojoFieldMetadata<Pojo[K], Metadata>;
};

export type PojoConstructorResult<
  Pojo extends object,
  Metadata = unknown,
  Variant extends object = Pojo,
> = {
  value: Pojo;
  metadata?: PojoMetadata<Pojo, Metadata>;
  variants?: Record<
    string,
    { value: Variant; metadata?: PojoMetadata<Variant, Metadata> }
  >;
};

type FieldChannels<Value, Metadata> = (undefined extends Value
  ? { value?: Value }
  : { value: Value }) & { metadata?: PojoFieldMetadata<Value, Metadata> };

/** The value, metadata, and named overrides contributed by one field. */
export type PojoFieldResult<Value, Metadata = unknown> = FieldChannels<
  Value,
  Metadata
> & {
  /** Replaces the entire field result for this name. An explicit override takes precedence over a propagated variant. */
  variantOverrides?: Record<string, FieldChannels<Value, Metadata>>;
  /** Carries assembled variants from a nested boxed result. Set variantOverrides to author an override for this field. */
  variants?: Partial<Record<string, FieldChannels<Value, Metadata>>>;
};

/** @deprecated Use PojoFieldResult. */
export type PojoConstructorPropMethodResult<
  Value,
  Metadata = unknown,
> = PojoFieldResult<Value, Metadata>;

export type PojoSyncAndAsyncResult<V, Async = V> = {
  sync: () => V;
  async: () => Promise<Async>;
};

export type PojoSyncResult<V> = {
  sync: () => V;
  async?: never;
};

export type PojoAsyncResult<V> = {
  sync?: never;
  async: () => Promise<V>;
};

/** The operations a field resolver provides for acquiring its result. */
export type FieldAcquisition<Result, Async = Result> =
  | PojoSyncAndAsyncResult<Result, Async>
  | PojoSyncResult<Result>
  | PojoAsyncResult<Async>;

/** @deprecated Use FieldAcquisition. */
export type PojoSyncOrAsyncResult<Result> = FieldAcquisition<Result>;

export type PojoConstructorSyncAndAsyncProxy<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? (
        ...args: FieldReadArguments<Input>
      ) => PojoSyncOrAsyncResult<
        PojoConstructorPropMethodResult<Pojo[K], Metadata>
      >
    : never;
};

export type PojoConstructorSyncAndAsyncUnboxedProxy<
  Pojo extends object,
  Input = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? (
        ...args: FieldReadArguments<Input>
      ) => FieldAcquisition<Pojo[K], Awaited<Pojo[K]>>
    : never;
};

export type PojoConstructorSyncAndAsyncFieldReads<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? (
        ...args: FieldReadArguments<Input>
      ) => PojoSyncAndAsyncResult<
        PojoConstructorPropMethodResult<Pojo[K], Metadata>
      >
    : never;
};

export type PojoConstructorSyncAndAsyncUnboxedFieldReads<
  Pojo extends object,
  Input = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? (
        ...args: FieldReadArguments<Input>
      ) => PojoSyncAndAsyncResult<Pojo[K], Awaited<Pojo[K]>>
    : never;
};

export type PojoConstructorSyncAndAsyncPropFn<
  Pojo extends object,
  V,
  Input = undefined,
  Metadata = unknown,
> = (
  input: Input,
  helpers: PojoConstructorSyncAndAsyncHelpersHost<Pojo, Input, Metadata>,
) => PojoSyncOrAsyncResult<PojoConstructorPropMethodResult<V, Metadata>>;

export type PojoConstructorSyncAndAsyncProps<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorSyncAndAsyncPropFn<Pojo, Pojo[K], Input, Metadata>
    : unknown;
} & ThisType<
  PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata> &
    PojoConstructorSyncAndAsyncProxy<Pojo, Input, Metadata>
>;

export type PojoConstructorSyncAndAsyncUnboxedPropFn<
  Pojo extends object,
  V,
  Input = undefined,
> = (
  input: Input,
  helpers: PojoConstructorSyncAndAsyncUnboxedHelpersHost<Pojo, Input>,
) => FieldAcquisition<V, Awaited<V>>;

export type PojoConstructorSyncAndAsyncUnboxedProps<
  Pojo extends object,
  Input = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorSyncAndAsyncUnboxedPropFn<Pojo, Pojo[K], Input>
    : unknown;
} & ThisType<
  PojoConstructorSyncAndAsyncUnboxedProps<Pojo, Input> &
    PojoConstructorSyncAndAsyncUnboxedProxy<Pojo, Input>
>;
