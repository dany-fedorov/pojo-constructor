import { mapFieldDecoratorOptions } from './PojoConstructorSyncAndAsync/fieldDecoratorOptions';
import {
  attachSyncCapability,
  readSyncCapability,
  type LiftedCombinedField,
} from './PojoConstructorSyncAndAsync/liftedSyncField';
import {
  PojoConstructorCannotAsyncResolveError,
  PojoConstructorCannotSyncResolveError,
} from './PojoConstructorSyncAndAsync/errors';
import {
  usesSyncFallback,
  withSyncFallback,
} from './PojoConstructorSyncAndAsync/syncFallback';
import { declaredVariantNames } from './PojoConstructorSyncAndAsync/utils';
import {
  PojoConstructorSyncPlain as RawSync,
  PojoConstructorAsyncPlain as RawAsync,
  PojoConstructorSyncAndAsyncPlain as RawCombined,
} from './UnboxedConstructors';
import type {
  PojoConstructorAsyncPropFn,
  PojoConstructorAsyncProps,
  PojoConstructorAsyncProxy,
  PojoConstructorAsyncUnboxedPropFn,
  PojoConstructorAsyncUnboxedProps,
  PojoConstructorAsyncUnboxedProxy,
} from './PojoConstructorAsync/PojoConstructorAsyncProps';
import type {
  PojoConstructorSyncPropFn,
  PojoConstructorSyncProps,
  PojoConstructorSyncProxy,
  PojoConstructorSyncUnboxedPropFn,
  PojoConstructorSyncUnboxedProps,
  PojoConstructorSyncUnboxedProxy,
} from './PojoConstructorSync/PojoConstructorSyncProps';
import type {
  PojoConstructorSyncAndAsyncPropFn,
  PojoConstructorSyncAndAsyncProps,
  PojoConstructorSyncAndAsyncProxy,
  PojoConstructorSyncAndAsyncFieldReads,
  PojoConstructorSyncAndAsyncUnboxedFieldReads,
  PojoConstructorSyncAndAsyncUnboxedPropFn,
  PojoConstructorSyncAndAsyncUnboxedProps,
  PojoConstructorSyncAndAsyncUnboxedProxy,
  PojoConstructorResult,
  PojoConstructorPropMethodResult,
  PojoSyncOrAsyncResult,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import {
  decorateProperties,
  decoratePojoConstructorMethods,
  isPropNameProxiable,
  syncBackedFields,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProxiesHost';
import {
  PojoConstructorSyncHelpersHost,
  PojoConstructorSyncUnboxedHelpersHost,
} from './PojoConstructorSync/PojoConstructorSyncHelpersHost';
import {
  PojoConstructorAsyncHelpersHost,
  PojoConstructorAsyncUnboxedHelpersHost,
} from './PojoConstructorAsync/PojoConstructorAsyncHelpersHost';
import {
  PojoConstructorSyncAndAsyncHelpersHost,
  createCombinedPlainFieldContext,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncHelpersHost';
import { PojoConstructorSync } from './PojoConstructorSync/PojoConstructorSync';
import { PojoConstructorSyncAndAsync } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
import { PojoConstructorAsync } from './PojoConstructorAsync/PojoConstructorAsync';

const explicitFieldModes = {
  'sync-boxed': 'sync',
  'sync-plain': 'sync-unboxed',
  'async-boxed': 'async',
  'async-plain': 'async-unboxed',
  'sync-and-async-boxed': 'sync-and-async',
  'sync-and-async-plain': 'sync-and-async-unboxed',
} as const;

/** A resolver's evaluation mode and result representation. */
export type FieldAdapterMode = keyof typeof explicitFieldModes;
type InternalFieldMode = (typeof explicitFieldModes)[FieldAdapterMode];
type InternalSourceMode = InternalFieldMode | 'plain';
export type PojoConstructorAdapterDst = FieldAdapterMode | InternalFieldMode;
/** A field representation or a map of existing object values. */
export type PojoConstructorAdapterSrc =
  | PojoConstructorAdapterDst
  | 'object-values'
  | 'plain';

type InternalMode<Mode extends PojoConstructorAdapterSrc> =
  Mode extends 'object-values'
    ? 'plain'
    : Mode extends FieldAdapterMode
    ? (typeof explicitFieldModes)[Mode]
    : Mode;

function internalMode<Mode extends PojoConstructorAdapterSrc>(
  mode: Mode,
): InternalMode<Mode> {
  return (
    mode === 'object-values'
      ? 'plain'
      : Object.prototype.hasOwnProperty.call(explicitFieldModes, mode)
      ? explicitFieldModes[mode as FieldAdapterMode]
      : mode
  ) as InternalMode<Mode>;
}

export type DecoratedPlainObject<Source extends object, Method> = {
  [Key in keyof Source]: Key extends string | number ? Method : Source[Key];
};

/** Returns a view that replaces string-keyed properties with the supplied methods. */
export function decoratePlainObject<
  Source extends object,
  Method extends (...args: any[]) => unknown,
>(
  obj: Source,
  makeDecorator: (
    target: Source,
    key: Extract<keyof Source, string> | `${Extract<keyof Source, number>}`,
  ) => Method,
): DecoratedPlainObject<Source, Method> {
  return decorateProperties(obj, (target, key) =>
    isPropNameProxiable(key)
      ? makeDecorator(target, key as Extract<keyof Source, string>)
      : Reflect.get(target, key),
  ) as unknown as DecoratedPlainObject<Source, Method>;
}

type SyncOnlyMode = 'sync' | 'sync-unboxed' | 'sync-boxed' | 'sync-plain';

type Destination<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = InternalMode<S> extends 'async' | 'async-unboxed'
  ? InternalMode<Exclude<D, SyncOnlyMode>>
  : InternalMode<D>;

/** Async-only sources cannot be adapted to a synchronous destination. */
export type AdapterConfiguration<
  Source extends PojoConstructorAdapterSrc,
  DestinationMode extends PojoConstructorAdapterDst,
> = {
  src: Source;
  dst: DestinationMode &
    (Extract<InternalMode<Source>, 'async' | 'async-unboxed'> extends never
      ? PojoConstructorAdapterDst
      : Exclude<PojoConstructorAdapterDst, SyncOnlyMode>);
};

function internalConfiguration(config: {
  src: PojoConstructorAdapterSrc;
  dst: PojoConstructorAdapterDst;
}) {
  return { src: internalMode(config.src), dst: internalMode(config.dst) };
}

type PlainExtras<P extends object, Metadata> = Omit<
  PojoConstructorResult<P, Metadata>,
  'value'
>;

type ProxyByMode<P extends object, I, Metadata> = {
  'sync': PojoConstructorSyncProxy<P, I, Metadata>;
  'sync-unboxed': PojoConstructorSyncUnboxedProxy<P, I>;
  'async': PojoConstructorAsyncProxy<P, I, Metadata>;
  'async-unboxed': PojoConstructorAsyncUnboxedProxy<P, I>;
  'sync-and-async': PojoConstructorSyncAndAsyncProxy<P, I, Metadata>;
  'sync-and-async-unboxed': PojoConstructorSyncAndAsyncUnboxedProxy<P, I>;
};

type PropsByMode<P extends object, I, Metadata> = {
  'sync': PojoConstructorSyncProps<P, I, Metadata>;
  'sync-unboxed': PojoConstructorSyncUnboxedProps<P, I>;
  'async': PojoConstructorAsyncProps<P, I, Metadata>;
  'async-unboxed': PojoConstructorAsyncUnboxedProps<P, I>;
  'sync-and-async': PojoConstructorSyncAndAsyncProps<P, I, Metadata>;
  'sync-and-async-unboxed': PojoConstructorSyncAndAsyncUnboxedProps<P, I>;
};

type PropFnByMode<P extends object, K extends keyof P, I, Metadata> = {
  'sync': PojoConstructorSyncPropFn<P, P[K], I, Metadata>;
  'sync-unboxed': PojoConstructorSyncUnboxedPropFn<P, P[K], I>;
  'async': PojoConstructorAsyncPropFn<P, P[K], I, Metadata>;
  'async-unboxed': PojoConstructorAsyncUnboxedPropFn<P, P[K], I>;
  'sync-and-async': PojoConstructorSyncAndAsyncPropFn<P, P[K], I, Metadata>;
  'sync-and-async-unboxed': PojoConstructorSyncAndAsyncUnboxedPropFn<
    P,
    P[K],
    I
  >;
};

type ConstructorByMode<P extends object, I, Metadata> = {
  'sync': PojoConstructorSync<P, I, Metadata>;
  'async': PojoConstructorAsync<P, I, Metadata>;
  'sync-and-async': PojoConstructorSyncAndAsync<P, I, Metadata>;
  'sync-unboxed': RawSync<P, I>;
  'async-unboxed': RawAsync<P, I>;
  'sync-and-async-unboxed': RawCombined<P, I>;
};

type AsyncReadAcquisitions<Reads> = {
  [Key in keyof Reads]: Reads[Key] extends (...args: infer Args) => infer Result
    ? (...args: Args) => { async: () => Result; sync?: never }
    : Reads[Key];
};

type AdaptedReadMap<
  Source extends PojoConstructorAdapterSrc,
  Target extends PojoConstructorAdapterDst,
  P extends object,
  I,
  Metadata,
> = Destination<Source, Target> extends 'sync-and-async'
  ? InternalMode<Source> extends 'plain' | 'sync' | 'sync-unboxed'
    ? PojoConstructorSyncAndAsyncFieldReads<P, I, Metadata>
    : InternalMode<Source> extends 'async' | 'async-unboxed'
    ? AsyncReadAcquisitions<PojoConstructorAsyncProxy<P, I, Metadata>>
    : ProxyByMode<P, I, Metadata>[Destination<Source, Target>]
  : Destination<Source, Target> extends 'sync-and-async-unboxed'
  ? InternalMode<Source> extends 'plain' | 'sync' | 'sync-unboxed'
    ? PojoConstructorSyncAndAsyncUnboxedFieldReads<P, I>
    : InternalMode<Source> extends 'async' | 'async-unboxed'
    ? AsyncReadAcquisitions<PojoConstructorAsyncUnboxedProxy<P, I>>
    : ProxyByMode<P, I, Metadata>[Destination<Source, Target>]
  : ProxyByMode<P, I, Metadata>[Destination<Source, Target>];

export type ProxyAdapterFunction<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = S extends 'plain' | 'object-values'
  ? <P extends object, I = undefined, Metadata = unknown>(
      value: P,
      extra?: PlainExtras<P, Metadata>,
    ) => AdaptedReadMap<S, D, P, I, Metadata>
  : <P extends object, I = undefined, Metadata = unknown>(
      source: ProxyByMode<P, I, Metadata>[Extract<
        InternalMode<S>,
        InternalFieldMode
      >],
    ) => AdaptedReadMap<S, D, P, I, Metadata>;

export type PropsAdapterFunction<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = S extends 'plain' | 'object-values'
  ? <P extends object, I = undefined, Metadata = unknown>(
      value: P,
      extra?: PlainExtras<P, Metadata>,
    ) => PropsByMode<P, I, Metadata>[Destination<S, D>]
  : <P extends object, I = undefined, Metadata = unknown>(
      source: PropsByMode<P, I, Metadata>[Extract<
        InternalMode<S>,
        InternalFieldMode
      >],
    ) => PropsByMode<P, I, Metadata>[Destination<S, D>];

type SchemaPropAdapterFunction<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = <P extends object, K extends keyof P, I = undefined, Metadata = unknown>(
  key: K,
  field: S extends 'plain' | 'object-values'
    ? P[K]
    : PropFnByMode<P, K, I, Metadata>[Extract<
        InternalMode<S>,
        InternalFieldMode
      >],
  extra?: S extends 'plain' | 'object-values'
    ? Omit<PojoConstructorPropMethodResult<P[K], Metadata>, 'value'>
    : never,
) => PropFnByMode<P, K, I, Metadata>[Destination<S, D>];

export type PropAdapterFunction<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = S extends 'plain' | 'object-values'
  ? SchemaPropAdapterFunction<S, D> &
      (<K extends string, Value, Metadata = unknown>(
        key: K,
        value: Value,
        extra?: Omit<PojoConstructorPropMethodResult<Value, Metadata>, 'value'>,
      ) => PropFnByMode<
        Record<K, Value>,
        K,
        undefined,
        Metadata
      >[InternalMode<D>])
  : SchemaPropAdapterFunction<S, D>;

export type PojoConstructorAdapterFunction<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = S extends 'plain' | 'object-values'
  ? <P extends object, I = undefined, Metadata = unknown>(
      value: P,
      extra?: PlainExtras<P, Metadata>,
    ) => ConstructorByMode<P, I, Metadata>[Destination<S, D>]
  : InternalMode<S> extends 'sync'
  ? <P extends object, I = undefined, Metadata = unknown>(
      source: PojoConstructorSync<P, I, Metadata>,
    ) => ConstructorByMode<P, I, Metadata>[Destination<S, D>]
  : InternalMode<S> extends 'async'
  ? <P extends object, I = undefined, Metadata = unknown>(
      source: PojoConstructorAsync<P, I, Metadata>,
    ) => ConstructorByMode<P, I, Metadata>[Destination<S, D>]
  : InternalMode<S> extends 'sync-and-async'
  ? <P extends object, I = undefined, Metadata = unknown>(
      source: PojoConstructorSyncAndAsync<P, I, Metadata>,
    ) => ConstructorByMode<P, I, Metadata>[Destination<S, D>]
  : InternalMode<S> extends 'sync-unboxed'
  ? <P extends object, I = undefined>(
      source: RawSync<P, I>,
    ) => ConstructorByMode<P, I, unknown>[InternalMode<D>]
  : InternalMode<S> extends 'async-unboxed'
  ? <P extends object, I = undefined>(
      source: RawAsync<P, I>,
    ) => ConstructorByMode<P, I, unknown>[Destination<S, D>]
  : InternalMode<S> extends 'sync-and-async-unboxed'
  ? <P extends object, I = undefined>(
      source: RawCombined<P, I>,
    ) => ConstructorByMode<P, I, unknown>[InternalMode<D>]
  : never;

function mapCombined<S, D>(
  source: PojoSyncOrAsyncResult<S>,
  convert: (value: S) => D,
): PojoSyncOrAsyncResult<D> {
  const sync =
    typeof source.sync === 'function'
      ? () => convert(source.sync!())
      : undefined;
  if (
    sync &&
    (typeof source.async !== 'function' || usesSyncFallback in source)
  ) {
    return withSyncFallback(sync);
  }
  const async = async () => convert(await source.async!());
  return sync ? { sync, async } : { async };
}

function plainField(
  source: object,
  metadata: object | undefined,
  key: PropertyKey,
) {
  const field: PojoConstructorPropMethodResult<unknown> = {};
  if (Object.prototype.hasOwnProperty.call(source, key))
    field.value = Reflect.get(source, key);
  if (metadata && Object.prototype.hasOwnProperty.call(metadata, key))
    field.metadata = Reflect.get(metadata, key);
  return field;
}

// Extra keys may exist only in the metadata or in one alternative object.
// Use a separate proxy target so frozen input objects can also be adapted.
function plainProperties<P extends object, Metadata>(
  value: P,
  extra?: PlainExtras<P, Metadata>,
) {
  const variants = Object.entries(extra?.variants ?? {});
  const extraChannels = () => [
    extra?.metadata,
    ...variants.flatMap(([, variant]) => [variant.value, variant.metadata]),
  ];
  const isVisible = (key: PropertyKey) =>
    Object.prototype.hasOwnProperty.call(value, key) ||
    (typeof key === 'string' &&
      extraChannels().some(
        (channel) =>
          channel && Object.prototype.propertyIsEnumerable.call(channel, key),
      ));

  return new Proxy(Object.create(null), {
    getPrototypeOf: () => Object.getPrototypeOf(value),
    ownKeys() {
      return Array.from(
        new Set([
          ...Reflect.ownKeys(value),
          ...extraChannels().flatMap((channel) => Object.keys(channel ?? {})),
        ]),
      );
    },
    has(_, key) {
      return isVisible(key);
    },
    getOwnPropertyDescriptor(_, key) {
      if (!isVisible(key)) return undefined;
      return {
        configurable: true,
        enumerable:
          Object.getOwnPropertyDescriptor(value, key)?.enumerable ?? true,
      };
    },
    get(_, key) {
      if (key === declaredVariantNames) return variants.map(([name]) => name);
      if (!isVisible(key)) return undefined;
      if (typeof key !== 'string') return Reflect.get(value, key);
      return () => {
        const field = plainField(value, extra?.metadata, key);
        if (variants.length)
          field.variants = Object.fromEntries(
            variants.map(([name, v]) => [
              name,
              plainField(v.value, v.metadata, key),
            ]),
          );
        return field;
      };
    },
  });
}

function pojoConstructorAdapt<
  SrcType extends InternalSourceMode,
  DstType extends InternalFieldMode,
>(
  src: SrcType,
  dst: DstType,
  argumentsDecorator?: (
    src: SrcType,
    dst: DstType,
    srcInstance: any,
    args: any[],
  ) => any[],
): (srcInstance: any, extra?: any) => any {
  function invokeField(
    target: any,
    key: PropertyKey,
    args: any[],
    destination = dst,
  ): any {
    if (!argumentsDecorator) return target[key](...args);
    const adaptedArgs = argumentsDecorator(src, destination, target, args);
    // Nested this.field() calls use uncached reads in the source field's mode.
    return Reflect.apply(target[key], adaptedArgs[1].proxy, adaptedArgs);
  }

  function readCombinedSync(target: object, key: string, args: any[]) {
    const source = invokeField(target, key, args);
    if (typeof source?.sync === 'function') return source.sync();
    throw new PojoConstructorCannotSyncResolveError(
      'Field adapter',
      key,
      source,
    );
  }

  async function readCombinedAsync(target: object, key: string, args: any[]) {
    const source = invokeField(target, key, args);
    if (typeof source?.async === 'function') return source.async();
    if (typeof source?.sync === 'function') return source.sync();
    throw new PojoConstructorCannotAsyncResolveError(
      'Field adapter',
      key,
      source,
    );
  }

  switch (src) {
    case 'sync': {
      switch (dst) {
        case 'sync': {
          return (srcInstance: any) => srcInstance;
        }
        case 'sync-unboxed': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return function PojoConstructorAdapters_sync2SyncUnboxed_decoratorFn(
                  ...rest
                ) {
                  const res = invokeField(target, key, rest);
                  if (!res || typeof res !== 'object' || !('value' in res)) {
                    return undefined;
                  }
                  return res.value;
                };
              },
            );
          };
        }
        case 'async': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return async function PojoConstructorAdapters_sync2Async_decoratorFn(
                  ...rest
                ) {
                  return invokeField(target, key, rest);
                };
              },
            );
          };
        }
        case 'async-unboxed': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return async function PojoConstructorAdapters_sync2AsyncUnboxed_decoratorFn(
                  ...rest
                ) {
                  const res = invokeField(target, key, rest);
                  if (!res || typeof res !== 'object' || !('value' in res)) {
                    return undefined;
                  }
                  return res.value;
                };
              },
            );
          };
        }
        case 'sync-and-async': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return function PojoConstructorAdapters_sync2SyncAndAsync_decoratorFn(
                  ...rest
                ) {
                  function sync() {
                    return invokeField(target, key, rest);
                  }

                  return withSyncFallback(sync);
                };
              },
            );
          };
        }
        case 'sync-and-async-unboxed': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return function PojoConstructorAdapters_sync2SyncAndAsyncUnbox_decoratorFn(
                  ...rest
                ) {
                  function sync() {
                    const res = invokeField(target, key, rest);
                    if (!res || typeof res !== 'object' || !('value' in res)) {
                      return undefined;
                    }
                    return res.value;
                  }

                  return withSyncFallback(sync);
                };
              },
            );
          };
        }
        default: {
          throw new Error(`Unknown dst - ${dst}`);
        }
      }
    }
    case 'sync-unboxed': {
      const adaptSyncSrc = pojoConstructorAdapt(
        'sync' as SrcType,
        dst,
        argumentsDecorator,
      );
      return (srcInstance: any) => {
        const syncSrc = decoratePojoConstructorMethods(
          srcInstance,
          (target, key) => {
            return function PojoConstructorAdapters_syncUnboxed2Sync_decoratorFn(
              ...rest
            ) {
              const value = invokeField(target, key, rest, 'sync' as DstType);
              if (value === undefined) {
                return {};
              }
              return { value };
            };
          },
        );
        return adaptSyncSrc(syncSrc);
      };
    }
    case 'async': {
      switch (dst) {
        case 'sync': {
          throw new Error('Cannot adapt async to sync');
        }
        case 'sync-unboxed': {
          throw new Error('Cannot adapt async to sync-unboxed');
        }
        case 'async': {
          return (srcInstance: any) => srcInstance;
        }
        case 'async-unboxed': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return async function PojoConstructorAdapters_async2AsyncUnboxed_decoratorFn(
                  ...rest
                ) {
                  const res = await invokeField(target, key, rest);
                  if (!res || typeof res !== 'object' || !('value' in res)) {
                    return undefined;
                  }
                  return res.value;
                };
              },
            );
          };
        }
        case 'sync-and-async': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return function PojoConstructorAdapters_async2SyncAndAsync_decoratorFn(
                  ...rest
                ) {
                  async function async() {
                    return invokeField(target, key, rest);
                  }

                  return { async };
                };
              },
            );
          };
        }
        case 'sync-and-async-unboxed': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return function PojoConstructorAdapters_async2SyncAndAsyncUnboxed_decoratorFn(
                  ...rest
                ) {
                  async function async() {
                    const res = await invokeField(target, key, rest);
                    if (!res || typeof res !== 'object' || !('value' in res)) {
                      return undefined;
                    }
                    return res.value;
                  }

                  return { async };
                };
              },
            );
          };
        }
        default: {
          throw new Error(`Unknown dst - ${dst}`);
        }
      }
    }
    case 'async-unboxed': {
      const adaptAsyncSrc = pojoConstructorAdapt(
        'async' as SrcType,
        dst,
        argumentsDecorator,
      );
      return (srcInstance: any) => {
        const asyncSrc = decoratePojoConstructorMethods(
          srcInstance,
          (target, key) => {
            return async function PojoConstructorAdapters_asyncUnboxed2Async_decoratorFn(
              ...rest
            ) {
              const value = await invokeField(
                target,
                key,
                rest,
                'async' as DstType,
              );
              if (value === undefined) {
                return {};
              }
              return { value };
            };
          },
        );
        return adaptAsyncSrc(asyncSrc);
      };
    }
    case 'sync-and-async': {
      switch (dst) {
        case 'sync': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return function PojoConstructorAdapters_syncAndAsync2Sync_decoratorFn(
                  ...rest
                ) {
                  return readCombinedSync(target, key, rest);
                };
              },
            );
          };
        }
        case 'sync-unboxed': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return function PojoConstructorAdapters_syncAndAsync2SyncUnboxed_decoratorFn(
                  ...rest
                ) {
                  const res = readCombinedSync(target, key, rest);
                  if (!res || typeof res !== 'object' || !('value' in res)) {
                    return undefined;
                  }
                  return res.value;
                };
              },
            );
          };
        }
        case 'async': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return async function PojoConstructorAdapters_syncAndAsync2Async_decoratorFn(
                  ...rest
                ) {
                  return readCombinedAsync(target, key, rest);
                };
              },
            );
          };
        }
        case 'async-unboxed': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return async function PojoConstructorAdapters_syncAndAsync2AsyncUnboxed_decoratorFn(
                  ...rest
                ) {
                  const res2 = await readCombinedAsync(target, key, rest);
                  if (!res2 || typeof res2 !== 'object' || !('value' in res2)) {
                    return undefined;
                  }
                  return res2.value;
                };
              },
            );
          };
        }
        case 'sync-and-async': {
          return ((srcInstance: any) => srcInstance) as ProxyAdapterFunction<
            SrcType,
            DstType
          >;
        }
        case 'sync-and-async-unboxed': {
          return (srcInstance: any) => {
            return decoratePojoConstructorMethods(
              srcInstance,
              (target, key) => {
                return function PojoConstructorAdapters_syncAndAsync2SyncAndAsyncUnboxed_decoratorFn(
                  ...rest
                ) {
                  const res = invokeField(target, key, rest);
                  return mapCombined<
                    PojoConstructorPropMethodResult<unknown>,
                    unknown
                  >(res, (field) => field?.value);
                };
              },
            );
          };
        }
        default: {
          throw new Error(`unknown dst - ${dst}`);
        }
      }
    }
    case 'sync-and-async-unboxed': {
      const adaptSyncAndAsyncSrc = pojoConstructorAdapt(
        'sync-and-async' as SrcType,
        dst,
        argumentsDecorator,
      );
      return (srcInstance: any) => {
        const syncAndAsyncSrc = decoratePojoConstructorMethods(
          srcInstance,
          (target, key) => {
            return function PojoConstructorAdapters_syncAndAsyncUnboxed2SyncAndAsync_decoratorFn(
              ...rest
            ) {
              const res = invokeField(
                target,
                key,
                rest,
                'sync-and-async' as DstType,
              );
              return mapCombined(res, (value) =>
                value === undefined ? {} : { value },
              );
            };
          },
        );
        return adaptSyncAndAsyncSrc(syncAndAsyncSrc);
      };
    }
    case 'plain': {
      const fromSync = pojoConstructorAdapt('sync', dst);
      return (value: object, extra?: PlainExtras<object, unknown>) =>
        fromSync(plainProperties(value, extra));
    }
    default: {
      throw new Error(`Unknown src - ${src}`);
    }
  }
}

function pojoConstructorPropsAdaptProcessArgs<
  SrcType extends InternalSourceMode,
  DstType extends InternalFieldMode,
>(src: SrcType, dst: DstType, srcInstance: any, args: any[]) {
  if (src === 'plain') return args;
  const [input, helpersHost] = args;
  const adaptProxy = pojoConstructorAdapt(dst, src);
  const cache = adaptProxy(helpersHost.cache);
  const proxy = adaptProxy(helpersHost.proxy);
  const key = helpersHost.key;
  const name = helpersHost.constructorName;
  switch (src) {
    case 'sync':
      return [
        input,
        new PojoConstructorSyncHelpersHost<any, any>(
          srcInstance,
          key,
          name,
          cache,
          proxy,
        ),
      ];
    case 'sync-unboxed':
      return [
        input,
        new PojoConstructorSyncUnboxedHelpersHost<any, any>(
          srcInstance,
          key,
          name,
          cache,
          proxy,
        ),
      ];
    case 'async':
      return [
        input,
        new PojoConstructorAsyncHelpersHost<any, any>(
          srcInstance,
          key,
          name,
          cache,
          proxy,
        ),
      ];
    case 'async-unboxed':
      return [
        input,
        new PojoConstructorAsyncUnboxedHelpersHost<any, any>(
          srcInstance,
          key,
          name,
          cache,
          proxy,
        ),
      ];
    case 'sync-and-async-unboxed':
      return [
        input,
        createCombinedPlainFieldContext<any, any>({
          fieldDefinitions: srcInstance,
          fieldName: key,
          resolveCached: cache,
          resolveUncached: proxy,
          buildName: name,
        }),
      ];
    default:
      return [
        input,
        new PojoConstructorSyncAndAsyncHelpersHost<any, any>(
          srcInstance,
          key,
          name,
          cache,
          proxy,
        ),
      ];
  }
}

// A promise-returning facade over a sync field still has a synchronous
// implementation. Retain it per method so separately composed fields can
// synchronously read each other through the combined constructor's cache.
function withoutFieldMetadata(field: LiftedCombinedField): LiftedCombinedField {
  return function (this: unknown, ...args) {
    return mapCombined(field.apply(this, args), (result) =>
      result.value === undefined ? {} : { value: result.value },
    );
  };
}

function createDefinitionAdapter<
  SrcType extends PojoConstructorAdapterSrc,
  DstType extends PojoConstructorAdapterDst,
>(
  config: AdapterConfiguration<SrcType, DstType>,
  adaptArguments = pojoConstructorPropsAdaptProcessArgs,
): PropsAdapterFunction<SrcType, DstType> {
  const cfg = internalConfiguration(config);
  if (
    (cfg.src === 'sync' || cfg.src === 'sync-unboxed') &&
    (cfg.dst === 'async' || cfg.dst === 'async-unboxed')
  ) {
    const syncAndAsyncPropsAdapter = pojoConstructorAdapt(
      cfg.src,
      'sync-and-async',
      adaptArguments,
    );
    const fromCombined = pojoConstructorAdapt(
      'sync-and-async',
      cfg.dst,
      adaptArguments,
    );
    return ((source: object) => {
      const combined = syncAndAsyncPropsAdapter(source);
      const adapted = fromCombined(combined);
      return decoratePojoConstructorMethods(adapted, (_, key, method) => {
        const syncField = combined[key];
        const plain = cfg.dst === 'async-unboxed';
        return attachSyncCapability(method, {
          field: plain ? withoutFieldMetadata(syncField) : syncField,
          plain,
          sharesAsyncResult: true,
        });
      });
    }) as PropsAdapterFunction<SrcType, DstType>;
  }
  const adapt = pojoConstructorAdapt(cfg.src, cfg.dst, adaptArguments);
  if (
    (cfg.src === 'async' || cfg.src === 'async-unboxed') &&
    (cfg.src as string) !== cfg.dst
  ) {
    return ((source: any) => {
      const adapted = adapt(source);
      const boxedAsync =
        cfg.dst === 'sync-and-async-unboxed'
          ? pojoConstructorAdapt(
              cfg.src,
              'sync-and-async',
              adaptArguments,
            )(source)
          : adapted;
      return decoratePojoConstructorMethods(adapted, (_, key, method) => {
        const lift = readSyncCapability(source[key]);
        if (!lift) return method;

        if (
          cfg.dst === 'sync-and-async' ||
          cfg.dst === 'sync-and-async-unboxed'
        ) {
          const field: LiftedCombinedField = lift.sharesAsyncResult
            ? lift.field
            : function (this: unknown, ...args) {
                const originalAsync = boxedAsync[key];
                return {
                  sync: () => lift.field.apply(this, args).sync!(),
                  async: () => originalAsync.apply(this, args).async(),
                };
              };
          if (cfg.dst === 'sync-and-async') {
            if (lift.sharesAsyncResult) syncBackedFields.add(field);
            return field;
          }
          return pojoConstructorAdapt(
            'sync-and-async',
            cfg.dst,
            adaptArguments,
          )({ [key]: field })[key];
        }

        const plain = cfg.dst === 'async-unboxed';
        return attachSyncCapability(method, {
          ...lift,
          field: plain ? withoutFieldMetadata(lift.field) : lift.field,
          plain,
        });
      });
    }) as PropsAdapterFunction<SrcType, DstType>;
  }
  return adapt as PropsAdapterFunction<SrcType, DstType>;
}

export class PojoConstructorAdapters {
  /** @deprecated Use {@link createFieldReadsAdapter}. */
  static proxy<
    SrcType extends PojoConstructorAdapterSrc,
    DstType extends PojoConstructorAdapterDst,
  >(
    config: AdapterConfiguration<SrcType, DstType>,
  ): ProxyAdapterFunction<SrcType, DstType> {
    const cfg = internalConfiguration(config);
    return pojoConstructorAdapt(cfg.src, cfg.dst) as ProxyAdapterFunction<
      SrcType,
      DstType
    >;
  }

  /** @deprecated Use {@link createFieldDefinitionsAdapter}. */
  static props<
    SrcType extends PojoConstructorAdapterSrc,
    DstType extends PojoConstructorAdapterDst,
  >(
    config: AdapterConfiguration<SrcType, DstType>,
  ): PropsAdapterFunction<SrcType, DstType> {
    return createDefinitionAdapter(config);
  }

  /** @deprecated Use {@link createConstructorAdapter}. */
  static pojoConstructor<
    SrcType extends PojoConstructorAdapterSrc,
    DstType extends PojoConstructorAdapterDst,
  >(
    config: AdapterConfiguration<SrcType, DstType>,
  ): PojoConstructorAdapterFunction<SrcType, DstType> {
    const cfg = internalConfiguration(config);
    if ((cfg.src as string) === cfg.dst) {
      return ((source: unknown) => source) as PojoConstructorAdapterFunction<
        SrcType,
        DstType
      >;
    }
    if (
      (cfg.src === 'async' || cfg.src === 'async-unboxed') &&
      (cfg.dst === 'sync' || cfg.dst === 'sync-unboxed')
    ) {
      throw new Error('Cannot adapt async to sync');
    }
    const adapt = PojoConstructorAdapters.props<SrcType, DstType>(config) as (
      source: object,
      extra?: object,
    ) => any;
    const constructors = {
      sync: PojoConstructorSync,
      async: PojoConstructorAsync,
      'sync-and-async': PojoConstructorSyncAndAsync,
      'sync-unboxed': RawSync,
      'async-unboxed': RawAsync,
      'sync-and-async-unboxed': RawCombined,
    };
    const Constructor: new (props: any, options?: any) => object =
      constructors[cfg.dst];
    return ((source: any, extra?: object) => {
      if (cfg.src === 'plain') return new Constructor(adapt(source, extra));
      const fields = source.fieldDefinitions ?? source.props;
      const options = mapFieldDecoratorOptions(source.options, fields, adapt);
      const liftSyncPolicy =
        (cfg.src === 'sync' || cfg.src === 'sync-unboxed') &&
        cfg.dst !== 'sync' &&
        cfg.dst !== 'sync-unboxed' &&
        options?.['onFieldErrorSync'] &&
        !options['onFieldErrorAsync'];
      return new Constructor(
        adapt(fields),
        liftSyncPolicy
          ? { ...options, onFieldErrorAsync: options['onFieldErrorSync'] }
          : options,
      );
    }) as PojoConstructorAdapterFunction<SrcType, DstType>;
  }

  /** @deprecated Use {@link createFieldResolverAdapter}. */
  static prop<
    SrcType extends PojoConstructorAdapterSrc,
    DstType extends PojoConstructorAdapterDst,
  >(
    config: AdapterConfiguration<SrcType, DstType>,
  ): PropAdapterFunction<SrcType, DstType> {
    const cfg = internalConfiguration(config);
    return function (key: string, srcFn: any, extra?: object) {
      if (cfg.src === 'plain') {
        const fromSync = pojoConstructorAdapt(
          'sync',
          cfg.dst,
          (_, __, ___, args) => args,
        );
        return fromSync({ [key]: () => ({ value: srcFn, ...extra }) })[key];
      }
      const adapter = createDefinitionAdapter(
        config,
        (src, dst, source, args) => {
          const helpers = args[1];
          const graph = helpers.fieldDefinitions ?? helpers.target;
          if (graph === undefined || src === 'plain') {
            return pojoConstructorPropsAdaptProcessArgs(src, dst, source, args);
          }
          const definitions = pojoConstructorAdapt(
            dst,
            src,
            pojoConstructorPropsAdaptProcessArgs,
          )(graph);
          const fieldDefinitions =
            src === cfg.src
              ? decorateProperties(definitions, (target, name) =>
                  name === key ? srcFn : Reflect.get(target, name),
                )
              : definitions;
          return pojoConstructorPropsAdaptProcessArgs(
            src,
            dst,
            fieldDefinitions,
            args,
          );
        },
      ) as (source: object) => any;
      return adapter({ [key]: srcFn })[key];
    } as PropAdapterFunction<SrcType, DstType>;
  }
}

/** Creates a reusable adapter for a map of field reads. */
export const createFieldReadsAdapter = PojoConstructorAdapters.proxy;
/** Creates a reusable adapter for a complete field definition map. */
export const createFieldDefinitionsAdapter = PojoConstructorAdapters.props;
/** Creates a reusable adapter for a constructor instance or existing object values. */
export const createConstructorAdapter = PojoConstructorAdapters.pojoConstructor;
/** Creates a reusable adapter for one field resolver or value. */
export const createFieldResolverAdapter = PojoConstructorAdapters.prop;

/** @deprecated Use createFieldReadsAdapter. */
export const adaptFieldReads = createFieldReadsAdapter;
/** @deprecated Use createFieldDefinitionsAdapter. */
export const adaptFieldDefinitions = createFieldDefinitionsAdapter;
/** @deprecated Use createConstructorAdapter. */
export const adaptConstructor = createConstructorAdapter;
/** @deprecated Use createFieldResolverAdapter. */
export const adaptFieldResolver = createFieldResolverAdapter;
