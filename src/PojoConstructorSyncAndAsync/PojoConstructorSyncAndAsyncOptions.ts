import type { FieldFailureContext } from './errors';
import type {
  PojoConstructorSyncAndAsyncProps,
  PojoConstructorSyncAndAsyncUnboxedProps,
  PojoKeyProcessingStage,
} from './PojoConstructorSyncAndAsyncProps';

export type PojoConstructorOptionsCatchFn = {
  key: string;
  keysStack: { key: string; stage: PojoKeyProcessingStage }[];
  keySequentialIndex: number | null;
};

export type SyncFieldErrorHandler = (
  error: unknown,
  context: FieldFailureContext,
) => void | undefined;
export type AsyncFieldErrorHandler = (
  error: unknown,
  context: FieldFailureContext,
) => void | PromiseLike<void>;

type SyncAndAsyncOptionsFor<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
  Fields extends object = PojoConstructorSyncAndAsyncProps<
    Pojo,
    Input,
    Metadata
  >,
> = {
  /** Fields to assemble, in caller-supplied order. An empty list assembles no fields. */
  outputFields?: readonly Extract<keyof Pojo, string>[];
  /** Orders selected fields before evaluation. Defaults to alphabetical order for automatic selection. */
  compareFields?: (
    left: Extract<keyof Pojo, string>,
    right: Extract<keyof Pojo, string>,
  ) => number;
  /** @deprecated Supply outputFields for the build. */
  keys?: () => Extract<keyof Pojo, string>[];
  /** @deprecated Use compareFields. */
  sortKeys?: (
    keys: Extract<keyof Pojo, string>[],
  ) => Extract<keyof Pojo, string>[];
  /** Concurrent top-level async fields. Defaults to 1. Accepts a positive integer or Infinity. */
  concurrency?: number;
  /** Computes the identity used to share field work within one build. Defaults to the input itself. */
  cacheKeyFromConstructorInput?: (input: Input) => unknown;
  /** Returning normally omits the failed field. Throw to fail the build. */
  onFieldErrorSync?: SyncFieldErrorHandler;
  /** The build waits for this handler. Throw or reject to fail the build. */
  onFieldErrorAsync?: AsyncFieldErrorHandler;
  /** @deprecated Use onFieldErrorSync or onFieldErrorAsync. */
  catch?: (caught: unknown, options: PojoConstructorOptionsCatchFn) => unknown;
  /** Name exposed to field resolvers and used in diagnostic logging. */
  buildName?: string;
  /** @deprecated Use buildName. */
  name?: string;
  /** Wraps the declared field representation before adaptation. */
  fieldDecorators?: readonly ((fields: Fields) => Fields)[];
  /** @deprecated Use fieldDecorators for the declared field representation. */
  propsDecorators?: ((
    obj: PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>,
  ) => PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>)[];
  /** @deprecated Use propsDecorators. */
  _experimental_syncAndAsyncPropsDecorators?: ((
    obj: PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>,
  ) => PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>)[];
};

export type PojoConstructorSyncAndAsyncBoxedOptions<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = SyncAndAsyncOptionsFor<Pojo, Input, Metadata>;

export type PojoConstructorSyncAndAsyncPlainOptions<
  Pojo extends object,
  Input = undefined,
> = SyncAndAsyncOptionsFor<
  Pojo,
  Input,
  unknown,
  PojoConstructorSyncAndAsyncUnboxedProps<Pojo, Input>
>;

/** @deprecated Use the corresponding BoxedOptions or PlainOptions type. */
export type PojoConstructorSyncAndAsyncOptions<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
  Fields extends object = PojoConstructorSyncAndAsyncProps<
    Pojo,
    Input,
    Metadata
  >,
> = SyncAndAsyncOptionsFor<Pojo, Input, Metadata, Fields>;
