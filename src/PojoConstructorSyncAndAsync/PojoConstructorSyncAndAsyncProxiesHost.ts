import { usesSyncFallback } from './syncFallback';
import { FieldEvaluation } from './FieldEvaluation';
import type {
  PojoConstructorSyncAndAsyncFieldReads,
  PojoConstructorSyncAndAsyncProps,
} from './PojoConstructorSyncAndAsyncProps';
import {
  processCaughtInCachingProxy,
  type FailurePath,
  type ReportFailure,
} from './processCaughtInCachingProxy';
import {
  checkedFieldResult,
  PojoConstructorCannotAsyncResolveError,
  PojoConstructorCannotSyncResolveError,
} from './errors';
import { PojoConstructorSyncAndAsyncCacheMap } from './PojoConstructorSyncAndAsyncCacheMap';
import type { PojoConstructorSyncAndAsyncBoxedOptions } from './PojoConstructorSyncAndAsyncOptions';
import {
  PojoConstructorSyncAndAsyncHelpersHost,
  PojoConstructorSyncAndAsyncHelpersHostBase,
  PojoConstructorSyncAndAsyncHelpersHostForKey,
} from './PojoConstructorSyncAndAsyncHelpersHost';

// Only adapter-generated fields whose async result is the same synchronous
// computation may reuse a sync cache entry during asynchronous construction.
export const syncBackedFields = new WeakSet<Function>();

export function isPropNameProxiable(propName: string | symbol): boolean {
  return typeof propName === 'string';
}

// Decorating a frozen own property requires a separate proxy target: JavaScript
// requires a get trap on the original target to return its exact frozen value.
export function decorateProperties<T extends object>(
  obj: T,
  read: (target: T, key: string | symbol) => unknown,
): T {
  return new Proxy(Object.create(null) as T, {
    get: (_, key) => read(obj, key),
    has: (_, key) => Reflect.has(obj, key),
    ownKeys: () => Reflect.ownKeys(obj),
    getPrototypeOf: () => Reflect.getPrototypeOf(obj),
    getOwnPropertyDescriptor(_, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(obj, key);
      return descriptor && { ...descriptor, configurable: true };
    },
    set: (_, key, value) => Reflect.set(obj, key, value),
    deleteProperty: (_, key) => Reflect.deleteProperty(obj, key),
    setPrototypeOf: (_, prototype) => Reflect.setPrototypeOf(obj, prototype),
    defineProperty: (_, key, descriptor) =>
      descriptor.configurable !== false &&
      Reflect.defineProperty(obj, key, descriptor),
    preventExtensions: () => false,
  });
}

export function decoratePojoConstructorMethods<T extends object>(
  obj: T,
  decorate: (
    target: T,
    key: Extract<keyof T, string>,
    resolve: (...args: any[]) => unknown,
  ) => (...args: any[]) => unknown,
): unknown {
  const wrapped = new Map<string, { resolve: Function; method: Function }>();
  return decorateProperties(obj, (target, key) => {
    const resolve: unknown = Reflect.get(target, key);
    if (typeof key !== 'string' || typeof resolve !== 'function')
      return resolve;
    const existing = wrapped.get(key);
    if (existing?.resolve === resolve) return existing.method;
    const method = decorate(
      target,
      key as Extract<keyof T, string>,
      resolve as (...args: any[]) => unknown,
    );
    wrapped.set(key, { resolve, method });
    return method;
  });
}

// Bind the caller's failure recorder to its dependency reads. Multiple callers
// may await the same rejection while retaining different paths to the field.
function trackDependencies(
  proxy: object,
  inheritedInput: unknown,
  caller: FieldEvaluation,
  report: ReportFailure,
): unknown {
  return decoratePojoConstructorMethods(
    proxy,
    (target, key) =>
      (
        ...args: [input?: unknown, host?: unknown, nestedReport?: ReportFailure]
      ) =>
        Reflect.get(target, key as string).call(
          proxy,
          args.length ? args[0] : inheritedInput,
          args[1],
          args[2] ?? report,
          caller,
        ),
  );
}

function resolveHelpers<Pojo extends object, Input, Metadata = unknown>(
  helpers: PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, Input, Metadata>,
  interceptedHelpersArg:
    | PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, Input, Metadata>
    | undefined,
  key: Extract<keyof Pojo, string>,
  target?: PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>,
) {
  // The most specific, with key and target
  if (interceptedHelpersArg instanceof PojoConstructorSyncAndAsyncHelpersHost) {
    return interceptedHelpersArg;
  }
  if (
    interceptedHelpersArg instanceof
    PojoConstructorSyncAndAsyncHelpersHostForKey
  ) {
    if (target === undefined) {
      return interceptedHelpersArg;
    }
    const forKey: PojoConstructorSyncAndAsyncHelpersHostForKey<
      Pojo,
      Input,
      Metadata
    > = interceptedHelpersArg;
    return forKey.forTarget(target);
  }
  // The least specific
  if (
    interceptedHelpersArg instanceof PojoConstructorSyncAndAsyncHelpersHostBase
  ) {
    const forKeyHelpers = interceptedHelpersArg.forKey(key);
    if (target === undefined) {
      return forKeyHelpers;
    }
    return forKeyHelpers.forTarget(target);
  }
  // Intercepted argument does not fit
  const forKeyHelpers = helpers.forKey(key);
  if (target === undefined) {
    return forKeyHelpers;
  }
  return forKeyHelpers.forTarget(target);
}

export function makeErrorCatchingProxy<
  Pojo extends object,
  Input,
  Metadata = unknown,
>(
  constructorProps: PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>,
  input: Input,
  helpers: PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, Input, Metadata>,
) {
  const errorCatchingProxy = decoratePojoConstructorMethods(
    constructorProps,
    (target, key) => {
      return function PojoConstructor_errorCatchingProxy_decoratorFn(
        interceptedInputArg?: Input,
        interceptedHelpersArg?: PojoConstructorSyncAndAsyncHelpersHost<
          Pojo,
          Input,
          Metadata
        >,
        report?: ReportFailure,
        caller?: FieldEvaluation,
        cachedEvaluation?: FieldEvaluation,
        resolveSyncFallback?: (resolve: () => unknown) => unknown,
      ) {
        const effectiveInput = arguments.length
          ? (interceptedInputArg as Input)
          : input;
        const acquisition = (evaluation: FieldEvaluation) => {
          const originalHelpers = resolveHelpers(
            helpers,
            interceptedHelpersArg,
            key,
            target,
          );
          const dependencyPaths = new Map<unknown, FailurePath>();
          const recordDependency: ReportFailure = (error, path) =>
            dependencyPaths.set(error, path);
          const resolveCached = trackDependencies(
            originalHelpers.cache,
            effectiveInput,
            evaluation,
            recordDependency,
          );
          const resolveUncached = trackDependencies(
            originalHelpers.proxy,
            effectiveInput,
            evaluation,
            recordDependency,
          );
          const effectiveHelpers = Object.assign(
            Object.create(originalHelpers),
            {
              resolveCached,
              resolveUncached,
              cache: resolveCached,
              proxy: resolveUncached,
            },
          );
          const thisProxy = trackDependencies(
            errorCatchingProxy as object,
            effectiveInput,
            evaluation,
            recordDependency,
          );
          const annotate = (caught: unknown, entry: FailurePath[number]) =>
            processCaughtInCachingProxy(
              caught,
              entry,
              dependencyPaths.get(caught),
              report,
            );
          return {
            sync: () => {
              let res;
              try {
                res = (target as any)[key].call(
                  thisProxy,
                  effectiveInput,
                  effectiveHelpers,
                );
              } catch (caught) {
                throw annotate(caught, {
                  key,
                  stage: 'key-method',
                });
              }
              if (typeof res?.sync !== 'function') {
                const error = new PojoConstructorCannotSyncResolveError(
                  `${PojoConstructor_errorCatchingProxy_decoratorFn.name}->sync`,
                  key as string,
                  res,
                );
                report?.(error, error.pojoConstructorStack);
                throw error;
              }
              let v;
              try {
                v = checkedFieldResult(res.sync(), key);
              } catch (caught: unknown) {
                throw annotate(caught, {
                  key,
                  stage: 'sync-result-method',
                });
              }
              return v;
            },
            async: async () => {
              let res;
              try {
                res = (target as any)[key].call(
                  thisProxy,
                  effectiveInput,
                  effectiveHelpers,
                );
              } catch (caught: unknown) {
                throw annotate(caught, {
                  key,
                  stage: 'key-method',
                });
              }
              let v;
              if (typeof res?.async === 'function' && !res[usesSyncFallback]) {
                let vpromise;
                try {
                  vpromise = res?.async();
                } catch (caught: unknown) {
                  throw annotate(caught, {
                    key,
                    stage: 'async-result-method',
                  });
                }
                try {
                  v = checkedFieldResult(await vpromise, key);
                } catch (caught: unknown) {
                  throw annotate(caught, {
                    key,
                    stage: 'promise-resolution',
                  });
                }
              } else if (typeof res?.sync === 'function') {
                try {
                  const sync: () => unknown = res.sync.bind(res);
                  const resolve = () => checkedFieldResult(sync(), key);
                  v = resolveSyncFallback
                    ? resolveSyncFallback(resolve)
                    : resolve();
                } catch (caught: unknown) {
                  throw annotate(caught, {
                    key,
                    stage: 'sync-result-method',
                  });
                }
              } else {
                const error = new PojoConstructorCannotAsyncResolveError(
                  `${PojoConstructor_errorCatchingProxy_decoratorFn.name}->async`,
                  key as string,
                  res,
                );
                report?.(error, error.pojoConstructorStack);
                throw error;
              }
              return v;
            },
          };
        };
        const begin = (mode: 'sync' | 'async') => {
          const evaluation =
            cachedEvaluation ??
            new FieldEvaluation(key, effectiveInput, mode, caller);
          const release = cachedEvaluation
            ? undefined
            : caller?.dependOn(evaluation);
          return {
            evaluation,
            finish() {
              if (!cachedEvaluation) evaluation.finish();
              release?.();
            },
          };
        };
        return {
          syncBacked: syncBackedFields.has(Reflect.get(target, key)),
          sync() {
            const { evaluation, finish } = begin('sync');
            try {
              return acquisition(evaluation).sync();
            } finally {
              finish();
            }
          },
          async async() {
            const { evaluation, finish } = begin('async');
            try {
              return await acquisition(evaluation).async();
            } finally {
              finish();
            }
          },
        };
      };
    },
  );
  return errorCatchingProxy as PojoConstructorSyncAndAsyncFieldReads<
    Pojo,
    Input,
    Metadata
  >;
}

export function makeCachingProxy<
  Pojo extends object,
  Input,
  Metadata = unknown,
>(
  errorCatchingProxy: PojoConstructorSyncAndAsyncFieldReads<
    Pojo,
    Input,
    Metadata
  >,
  input: Input,
  helpers: PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, Input, Metadata>,
  options: Pick<
    PojoConstructorSyncAndAsyncBoxedOptions<Pojo, Input, Metadata>,
    'cacheKeyFromConstructorInput'
  >,
) {
  const cacheKeyFn =
    typeof options?.cacheKeyFromConstructorInput === 'function'
      ? options?.cacheKeyFromConstructorInput
      : (x?: Input) => x;

  const syncCache = new PojoConstructorSyncAndAsyncCacheMap();
  type AsyncRead = {
    promise?: Promise<unknown>;
    evaluation: FieldEvaluation;
    failure: { path?: FailurePath };
  };
  const asyncCache = new PojoConstructorSyncAndAsyncCacheMap<AsyncRead>();
  const cachingProxy = decoratePojoConstructorMethods(
    errorCatchingProxy,
    (target, key) => {
      return function PojoConstructor_cachingProxy_decoratorFn(
        interceptedInputArg?: Input,
        interceptedHelpersArg?: PojoConstructorSyncAndAsyncHelpersHost<
          Pojo,
          Input,
          Metadata
        >,
        report?: ReportFailure,
        caller?: FieldEvaluation,
      ) {
        const effectiveInput = arguments.length
          ? (interceptedInputArg as Input)
          : input;
        const effectiveHelpers = resolveHelpers(
          helpers,
          interceptedHelpersArg,
          key,
        );
        const inputCacheKey = cacheKeyFn(effectiveInput);
        return {
          sync: () => {
            if (syncCache.has(key, inputCacheKey)) {
              return syncCache.get(key, inputCacheKey);
            }
            const evaluation = new FieldEvaluation(
              key,
              effectiveInput,
              'sync',
              caller,
              { key: inputCacheKey },
            );
            const release = caller?.dependOn(evaluation);
            try {
              const v = (target as any)[key]
                .call(
                  target,
                  effectiveInput,
                  effectiveHelpers,
                  report,
                  caller,
                  evaluation,
                )
                .sync();
              syncCache.set(key, inputCacheKey, v);
              return v;
            } finally {
              evaluation.finish();
              release?.();
            }
          },
          async: async () => {
            const existing = asyncCache.has(key, inputCacheKey)
              ? asyncCache.get(key, inputCacheKey)
              : undefined;
            const read: AsyncRead = existing ?? {
              evaluation: new FieldEvaluation(
                key,
                effectiveInput,
                'async',
                caller,
                { key: inputCacheKey },
              ),
              failure: {},
            };
            const release = caller?.dependOn(read.evaluation);
            if (!existing) {
              asyncCache.set(key, inputCacheKey, read);
              read.promise = (async () => {
                try {
                  const remember: ReportFailure = (_, path) => {
                    read.failure.path = path;
                  };
                  const resolveSyncFallback = (resolve: () => unknown) => {
                    if (syncCache.has(key, inputCacheKey)) {
                      return syncCache.get(key, inputCacheKey);
                    }
                    const value = resolve();
                    syncCache.set(key, inputCacheKey, value);
                    return value;
                  };
                  const field = (target as any)[key].call(
                    target,
                    effectiveInput,
                    effectiveHelpers,
                    remember,
                    caller,
                    read.evaluation,
                    resolveSyncFallback,
                  );
                  return field.syncBacked
                    ? resolveSyncFallback(() => field.sync())
                    : await field.async();
                } catch (error) {
                  // Current waiters retain this read. A later acquisition may retry.
                  asyncCache.delete(key, inputCacheKey);
                  throw error;
                } finally {
                  read.evaluation.finish();
                }
              })();
            }
            try {
              // A recursive read during initialization is rejected by dependOn.
              return await read.promise!;
            } catch (error) {
              if (read.failure.path) report?.(error, read.failure.path);
              throw error;
            } finally {
              release?.();
            }
          },
        };
      };
    },
  );
  return cachingProxy as PojoConstructorSyncAndAsyncFieldReads<
    Pojo,
    Input,
    Metadata
  >;
}

export class PojoConstructorSyncAndAsyncProxiesHost<
  Pojo extends object,
  Input,
  Metadata = unknown,
> {
  cachingProxy: PojoConstructorSyncAndAsyncFieldReads<Pojo, Input, Metadata>;
  errorCatchingProxy: PojoConstructorSyncAndAsyncFieldReads<
    Pojo,
    Input,
    Metadata
  >;

  constructor(
    public readonly constructorProps: PojoConstructorSyncAndAsyncProps<
      Pojo,
      Input,
      Metadata
    >,
    input: Input,
    helpers: PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, Input, Metadata>,
    options: Pick<
      PojoConstructorSyncAndAsyncBoxedOptions<Pojo, Input, Metadata>,
      'cacheKeyFromConstructorInput'
    >,
  ) {
    this.errorCatchingProxy = makeErrorCatchingProxy(
      this.constructorProps,
      input,
      helpers,
    );
    this.cachingProxy = makeCachingProxy(
      this.errorCatchingProxy,
      input,
      helpers,
      options,
    );
  }
}
