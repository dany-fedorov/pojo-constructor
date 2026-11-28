import type { PojoConstructorSyncAndAsyncHelpersHost } from './PojoConstructorSyncAndAsyncHelpersHost';
import type { PojoConstructorSyncAndAsyncUnboxedHelpersHost } from './PojoConstructorSyncAndAsyncHelpersHost';

export type { PojoKeyProcessingStage } from './errors';

export type PojoConstructorPropMetadataType = unknown;

export type PojoFieldMetadata<V, M> =
  | M
  | (V extends object ? PojoMetadata<V, M> : never);

export type PojoMetadata<Pojo extends object, M = unknown> = {
  [K in keyof Pojo]?: PojoFieldMetadata<Pojo[K], M>;
};

export type PojoConstructorResult<Pojo extends object, M = unknown> = {
  value: Pojo;
  metadata?: PojoMetadata<Pojo, M>;
  variants?: Record<string, { value: Pojo; metadata?: PojoMetadata<Pojo, M> }>;
};

export type PojoFieldResult<V, M = unknown> = (undefined extends V
  ? { value?: V }
  : { value: V }) & { metadata?: PojoFieldMetadata<V, M> };

export type PojoConstructorPropMethodResult<V, M = unknown> = PojoFieldResult<
  V,
  M
> & {
  variants?: Record<string, PojoFieldResult<V, M>>;
};

export type PojoSyncAndAsyncResult<V> = {
  sync: () => V;
  async: () => Promise<V>;
};

export type PojoSyncResult<V> = {
  sync: () => V;
  async?: never;
};

export type PojoAsyncResult<V> = {
  sync?: never;
  async: () => Promise<V>;
};

export type PojoSyncOrAsyncResult<V> =
  | PojoSyncAndAsyncResult<V>
  | PojoSyncResult<V>
  | PojoAsyncResult<V>;

export type PojoConstructorSyncAndAsyncProxy<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? (
        input?: CtorInput,
      ) => PojoSyncOrAsyncResult<PojoConstructorPropMethodResult<Pojo[K], M>>
    : never;
};

export type PojoConstructorSyncAndAsyncUnboxedProxy<
  Pojo extends object,
  CtorInput = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? (input?: CtorInput) => PojoSyncOrAsyncResult<Pojo[K]>
    : never;
};

export type PojoConstructorSyncAndAsyncPropFn<
  Pojo extends object,
  V,
  CtorInput = undefined,
  M = unknown,
> = (
  input: CtorInput,
  helpers: PojoConstructorSyncAndAsyncHelpersHost<Pojo, CtorInput, M>,
) => PojoSyncOrAsyncResult<PojoConstructorPropMethodResult<V, M>>;

export type PojoConstructorSyncAndAsyncProps<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorSyncAndAsyncPropFn<Pojo, Pojo[K], CtorInput, M>
    : unknown;
} & ThisType<
  PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M> &
    PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>
>;

export type PojoConstructorSyncAndAsyncUnboxedPropFn<
  Pojo extends object,
  V,
  CtorInput = undefined,
> = (
  input: CtorInput,
  helpers: PojoConstructorSyncAndAsyncUnboxedHelpersHost<Pojo, CtorInput>,
) => PojoSyncOrAsyncResult<V>;

export type PojoConstructorSyncAndAsyncUnboxedProps<
  Pojo extends object,
  CtorInput = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorSyncAndAsyncUnboxedPropFn<Pojo, Pojo[K], CtorInput>
    : unknown;
} & ThisType<
  PojoConstructorSyncAndAsyncUnboxedProps<Pojo, CtorInput> &
    PojoConstructorSyncAndAsyncUnboxedProxy<Pojo, CtorInput>
>;
