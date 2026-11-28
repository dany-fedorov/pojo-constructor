import { declaredVariantNames } from './PojoConstructorSyncAndAsync/utils';
import {
  PojoConstructorSync as RawSync,
  PojoConstructorAsync as RawAsync,
  PojoConstructorSyncAndAsync as RawCombined,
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
  PojoConstructorSyncAndAsyncUnboxedHelpersHost,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncHelpersHost';
import { PojoConstructorSync } from './PojoConstructorSync/PojoConstructorSync';
import { PojoConstructorSyncAndAsync } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
import { PojoConstructorAsync } from './PojoConstructorAsync/PojoConstructorAsync';

export type PojoConstructorAdapterSrc = PojoConstructorAdapterDst | 'plain';
export type PojoConstructorAdapterDst =
  | 'sync'
  | 'sync-unboxed'
  | 'async'
  | 'async-unboxed'
  | 'sync-and-async'
  | 'sync-and-async-unboxed';

export function decoratePlainObject<T extends object>(
  obj: T,
  makeDecorator: (
    target: T,
    key: Extract<keyof T, string>,
  ) => (...args: any[]) => unknown,
): unknown {
  return decorateProperties(obj, (target, key) =>
    isPropNameProxiable(key)
      ? makeDecorator(target, key as Extract<keyof T, string>)
      : Reflect.get(target, key),
  );
}

type Destination<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = S extends 'async' | 'async-unboxed'
  ? Exclude<D, 'sync' | 'sync-unboxed'>
  : D;

type PlainExtras<P extends object, M> = Omit<
  PojoConstructorResult<P, M>,
  'value'
>;

type ProxyByMode<P extends object, I, M> = {
  'sync': PojoConstructorSyncProxy<P, I, M>;
  'sync-unboxed': PojoConstructorSyncUnboxedProxy<P, I>;
  'async': PojoConstructorAsyncProxy<P, I, M>;
  'async-unboxed': PojoConstructorAsyncUnboxedProxy<P, I>;
  'sync-and-async': PojoConstructorSyncAndAsyncProxy<P, I, M>;
  'sync-and-async-unboxed': PojoConstructorSyncAndAsyncUnboxedProxy<P, I>;
};

type PropsByMode<P extends object, I, M> = {
  'sync': PojoConstructorSyncProps<P, I, M>;
  'sync-unboxed': PojoConstructorSyncUnboxedProps<P, I>;
  'async': PojoConstructorAsyncProps<P, I, M>;
  'async-unboxed': PojoConstructorAsyncUnboxedProps<P, I>;
  'sync-and-async': PojoConstructorSyncAndAsyncProps<P, I, M>;
  'sync-and-async-unboxed': PojoConstructorSyncAndAsyncUnboxedProps<P, I>;
};

type PropFnByMode<P extends object, K extends keyof P, I, M> = {
  'sync': PojoConstructorSyncPropFn<P, P[K], I, M>;
  'sync-unboxed': PojoConstructorSyncUnboxedPropFn<P, P[K], I>;
  'async': PojoConstructorAsyncPropFn<P, P[K], I, M>;
  'async-unboxed': PojoConstructorAsyncUnboxedPropFn<P, P[K], I>;
  'sync-and-async': PojoConstructorSyncAndAsyncPropFn<P, P[K], I, M>;
  'sync-and-async-unboxed': PojoConstructorSyncAndAsyncUnboxedPropFn<
    P,
    P[K],
    I
  >;
};

type ConstructorByMode<P extends object, I, M> = {
  'sync': PojoConstructorSync<P, I, M>;
  'async': PojoConstructorAsync<P, I, M>;
  'sync-and-async': PojoConstructorSyncAndAsync<P, I, M>;
  'sync-unboxed': RawSync<P, I>;
  'async-unboxed': RawAsync<P, I>;
  'sync-and-async-unboxed': RawCombined<P, I>;
};

export type ProxyAdapterFunction<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = S extends 'plain'
  ? <P extends object, I = undefined, M = unknown>(
      value: P,
      extra?: PlainExtras<P, M>,
    ) => ProxyByMode<P, I, M>[Destination<S, D>]
  : <P extends object, I = undefined, M = unknown>(
      source: ProxyByMode<P, I, M>[Extract<S, PojoConstructorAdapterDst>],
    ) => ProxyByMode<P, I, M>[Destination<S, D>];

export type PropsAdapterFunction<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = S extends 'plain'
  ? <P extends object, I = undefined, M = unknown>(
      value: P,
      extra?: PlainExtras<P, M>,
    ) => PropsByMode<P, I, M>[Destination<S, D>]
  : <P extends object, I = undefined, M = unknown>(
      source: PropsByMode<P, I, M>[Extract<S, PojoConstructorAdapterDst>],
    ) => PropsByMode<P, I, M>[Destination<S, D>];

export type PropAdapterFunction<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = <P extends object, K extends keyof P, I = undefined, M = unknown>(
  key: K,
  field: S extends 'plain'
    ? P[K]
    : PropFnByMode<P, K, I, M>[Extract<S, PojoConstructorAdapterDst>],
  extra?: S extends 'plain'
    ? Omit<PojoConstructorPropMethodResult<P[K], M>, 'value'>
    : never,
) => PropFnByMode<P, K, I, M>[Destination<S, D>];

export type PojoConstructorAdapterFunction<
  S extends PojoConstructorAdapterSrc,
  D extends PojoConstructorAdapterDst,
> = S extends 'plain'
  ? <P extends object, I = undefined, M = unknown>(
      value: P,
      extra?: PlainExtras<P, M>,
    ) => ConstructorByMode<P, I, M>[Destination<S, D>]
  : S extends 'sync'
  ? <P extends object, I = undefined, M = unknown>(
      source: PojoConstructorSync<P, I, M>,
    ) => ConstructorByMode<P, I, M>[Destination<S, D>]
  : S extends 'async'
  ? <P extends object, I = undefined, M = unknown>(
      source: PojoConstructorAsync<P, I, M>,
    ) => ConstructorByMode<P, I, M>[Destination<S, D>]
  : S extends 'sync-and-async'
  ? <P extends object, I = undefined, M = unknown>(
      source: PojoConstructorSyncAndAsync<P, I, M>,
    ) => ConstructorByMode<P, I, M>[Destination<S, D>]
  : S extends 'sync-unboxed'
  ? <P extends object, I = undefined>(
      source: RawSync<P, I>,
    ) => ConstructorByMode<P, I, unknown>[D]
  : S extends 'async-unboxed'
  ? <P extends object, I = undefined>(
      source: RawAsync<P, I>,
    ) => ConstructorByMode<P, I, unknown>[Destination<S, D>]
  : S extends 'sync-and-async-unboxed'
  ? <P extends object, I = undefined>(
      source: RawCombined<P, I>,
    ) => ConstructorByMode<P, I, unknown>[D]
  : never;

function mapCombined<S, D>(
  source: PojoSyncOrAsyncResult<S>,
  convert: (value: S) => D,
): PojoSyncOrAsyncResult<D> {
  const sync = source.sync && (() => convert(source.sync!()));
  const async = source.async
    ? async () => convert(await source.async!())
    : async () => sync!();
  return sync ? { sync, async } : { async };
}

function plainField(
  source: object,
  metadata: object | undefined,
  key: PropertyKey,
) {
  const field: PojoConstructorPropMethodResult<unknown> = {};
  if (key in source) field.value = Reflect.get(source, key);
  if (metadata && key in metadata) field.metadata = Reflect.get(metadata, key);
  return field;
}

// Extra keys may exist only in the metadata or in one alternative object.
// Use a separate proxy target so frozen input objects can also be adapted.
function plainProperties<P extends object, M>(
  value: P,
  extra?: PlainExtras<P, M>,
) {
  const variants = Object.entries(extra?.variants ?? {});
  return new Proxy(Object.create(null), {
    getPrototypeOf: () => Object.getPrototypeOf(value),
    ownKeys() {
      return Array.from(
        new Set([
          ...Reflect.ownKeys(value),
          ...Object.keys(extra?.metadata ?? {}),
          ...variants.flatMap(([, v]) => [
            ...Object.keys(v.value),
            ...Object.keys(v.metadata ?? {}),
          ]),
        ]),
      );
    },
    getOwnPropertyDescriptor(_, key) {
      return {
        configurable: true,
        enumerable:
          Object.getOwnPropertyDescriptor(value, key)?.enumerable ?? true,
      };
    },
    get(_, key) {
      if (key === declaredVariantNames) return variants.map(([name]) => name);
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
  SrcType extends PojoConstructorAdapterSrc,
  DstType extends PojoConstructorAdapterDst,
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

                  async function async() {
                    return sync();
                  }

                  return { sync, async };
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

                  async function async() {
                    return sync();
                  }

                  return { sync, async };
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
                  return invokeField(target, key, rest).sync();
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
                  const res = invokeField(target, key, rest).sync();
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
                  const res = invokeField(target, key, rest);
                  if ('async' in res) {
                    return res.async();
                  } else if ('sync' in res) {
                    return res.sync();
                  } else {
                    throw new Error('Could not get not sync nor async');
                  }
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
                  const res = invokeField(target, key, rest);
                  let res2;
                  if ('async' in res) {
                    res2 = await res.async();
                  } else if ('sync' in res) {
                    res2 = res.sync();
                  } else {
                    throw new Error('Could not get not sync nor async');
                  }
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
  SrcType extends PojoConstructorAdapterSrc,
  DstType extends PojoConstructorAdapterDst,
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
        new PojoConstructorSyncAndAsyncUnboxedHelpersHost<any, any>(
          srcInstance,
          key,
          cache,
          proxy,
        ),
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
type CombinedField = (
  ...args: any[]
) => PojoSyncOrAsyncResult<PojoConstructorPropMethodResult<unknown>>;
const syncImplementations = new WeakMap<Function, CombinedField>();

function withoutFieldMetadata(field: CombinedField): CombinedField {
  return function (this: unknown, ...args) {
    return mapCombined(field.apply(this, args), (result) =>
      result.value === undefined ? {} : { value: result.value },
    );
  };
}

export class PojoConstructorAdapters {
  static proxy<
    SrcType extends PojoConstructorAdapterSrc,
    DstType extends PojoConstructorAdapterDst,
  >(cfg: {
    src: SrcType;
    dst: DstType;
  }): ProxyAdapterFunction<SrcType, DstType> {
    return pojoConstructorAdapt(cfg.src, cfg.dst) as ProxyAdapterFunction<
      SrcType,
      DstType
    >;
  }

  static props<
    SrcType extends PojoConstructorAdapterSrc,
    DstType extends PojoConstructorAdapterDst,
  >(cfg: {
    src: SrcType;
    dst: DstType;
  }): PropsAdapterFunction<SrcType, DstType> {
    if (
      (cfg.src === 'sync' || cfg.src === 'sync-unboxed') &&
      (cfg.dst === 'async' || cfg.dst === 'async-unboxed')
    ) {
      const syncAndAsyncPropsAdapter = pojoConstructorAdapt(
        cfg.src,
        'sync-and-async',
        pojoConstructorPropsAdaptProcessArgs,
      );
      const fromCombined = pojoConstructorAdapt(
        'sync-and-async',
        cfg.dst,
        pojoConstructorPropsAdaptProcessArgs,
      );
      return ((source: object) => {
        const combined = syncAndAsyncPropsAdapter(source);
        const adapted = fromCombined(combined);
        return decoratePojoConstructorMethods(adapted, (_, key) => {
          const method = adapted[key];
          const syncField = combined[key];
          syncImplementations.set(
            method,
            cfg.dst === 'async-unboxed'
              ? withoutFieldMetadata(syncField)
              : syncField,
          );
          return method;
        });
      }) as PropsAdapterFunction<SrcType, DstType>;
    }
    const adapt = pojoConstructorAdapt(
      cfg.src,
      cfg.dst,
      pojoConstructorPropsAdaptProcessArgs,
    );
    if (
      (cfg.src === 'async' || cfg.src === 'async-unboxed') &&
      (cfg.src as string) !== cfg.dst
    ) {
      return ((source: any) => {
        const adapted = adapt(source);
        return decoratePojoConstructorMethods(adapted, (_, key) => {
          const original = syncImplementations.get(source[key]);
          if (original && cfg.dst === 'sync-and-async') {
            syncBackedFields.add(original);
            return original;
          }
          if (original && cfg.dst === 'sync-and-async-unboxed') {
            return pojoConstructorAdapt(
              'sync-and-async',
              cfg.dst,
              pojoConstructorPropsAdaptProcessArgs,
            )({ [key]: original })[key];
          }
          const method = adapted[key];
          if (original)
            syncImplementations.set(
              method,
              cfg.dst === 'async-unboxed'
                ? withoutFieldMetadata(original)
                : original,
            );
          return method;
        });
      }) as PropsAdapterFunction<SrcType, DstType>;
    }
    return adapt as PropsAdapterFunction<SrcType, DstType>;
  }

  static pojoConstructor<
    SrcType extends PojoConstructorAdapterSrc,
    DstType extends PojoConstructorAdapterDst,
  >(cfg: {
    src: SrcType;
    dst: DstType;
  }): PojoConstructorAdapterFunction<SrcType, DstType> {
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
    const adapt = PojoConstructorAdapters.props(cfg) as (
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
    return ((source: any, extra?: object) =>
      cfg.src === 'plain'
        ? new Constructor(adapt(source, extra))
        : new Constructor(
            adapt(source.props),
            source.options,
          )) as PojoConstructorAdapterFunction<SrcType, DstType>;
  }

  static prop<
    SrcType extends PojoConstructorAdapterSrc,
    DstType extends PojoConstructorAdapterDst,
  >(cfg: {
    src: SrcType;
    dst: DstType;
  }): PropAdapterFunction<SrcType, DstType> {
    return function (key: string, srcFn: any, extra?: object) {
      if (cfg.src === 'plain') {
        const fromSync = pojoConstructorAdapt(
          'sync',
          cfg.dst,
          (_, __, ___, args) => args,
        );
        return fromSync({ [key]: () => ({ value: srcFn, ...extra }) })[key];
      }
      const adapter = PojoConstructorAdapters.props(cfg) as (
        source: object,
      ) => any;
      return adapter({ [key]: srcFn })[key];
    } as PropAdapterFunction<SrcType, DstType>;
  }
}
