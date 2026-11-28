import type {
  PojoConstructorSyncAndAsyncProxy,
  PojoConstructorSyncAndAsyncProps,
} from './PojoConstructorSyncAndAsyncProps';
import {
  processCaughtInCachingProxy,
  type FailurePath,
  type ReportFailure,
} from './processCaughtInCachingProxy';
import {
  PojoConstructorCannotAsyncResolveError,
  PojoConstructorCannotSyncResolveError,
} from './errors';
import { PojoConstructorSyncAndAsyncCacheMap } from './PojoConstructorSyncAndAsyncCacheMap';
import type { PojoConstructorSyncAndAsyncOptions } from './PojoConstructorSyncAndAsyncOptions';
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

export function isMethodPropProxiable(
  target: object,
  propName: string | symbol,
): boolean {
  return (
    isPropNameProxiable(propName) &&
    typeof Reflect.get(target, propName) === 'function'
  );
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
  ) => (...args: any[]) => unknown,
): unknown {
  return decorateProperties(obj, (target, key) =>
    isMethodPropProxiable(target, key)
      ? decorate(target, key as Extract<keyof T, string>)
      : Reflect.get(target, key),
  );
}

// Bind the caller's failure recorder to its dependency reads. Multiple callers
// may await the same rejection while retaining different paths to the field.
function trackDependencies(proxy: object, report: ReportFailure): unknown {
  return decoratePojoConstructorMethods(
    proxy,
    (target, key) =>
      (input?: unknown, host?: unknown, nestedReport = report) =>
        Reflect.get(target, key as string).call(
          proxy,
          input,
          host,
          nestedReport,
        ),
  );
}

function resolveHelpers<Pojo extends object, CtorInput, M = unknown>(
  helpers: PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, CtorInput, M>,
  interceptedHelpersArg:
    | PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, CtorInput, M>
    | undefined,
  key: Extract<keyof Pojo, string>,
  target?: PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M>,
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
      CtorInput,
      M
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
  CtorInput,
  M = unknown,
>(
  constructorProps: PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M>,
  input: CtorInput,
  helpers: PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, CtorInput, M>,
) {
  const errorCatchingProxy = decoratePojoConstructorMethods(
    constructorProps,
    (target, key) => {
      return function PojoConstructor_errorCatchingProxy_decoratorFn(
        interceptedInputArg?: CtorInput,
        interceptedHelpersArg?: PojoConstructorSyncAndAsyncHelpersHost<
          Pojo,
          CtorInput,
          M
        >,
        report?: ReportFailure,
      ) {
        const effectiveInput =
          interceptedInputArg !== undefined ? interceptedInputArg : input;
        const originalHelpers = resolveHelpers(
          helpers,
          interceptedHelpersArg,
          key,
          target,
        );
        const dependencyPaths = new Map<unknown, FailurePath>();
        const recordDependency: ReportFailure = (error, path) =>
          dependencyPaths.set(error, path);
        const effectiveHelpers = Object.assign(Object.create(originalHelpers), {
          cache: trackDependencies(originalHelpers.cache, recordDependency),
          proxy: trackDependencies(originalHelpers.proxy, recordDependency),
        });
        const thisProxy = trackDependencies(
          errorCatchingProxy as object,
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
          syncBacked: syncBackedFields.has(Reflect.get(target, key)),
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
            if (typeof res.sync !== 'function') {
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
              v = res.sync();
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
            if (typeof res?.async === 'function') {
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
                v = await vpromise;
              } catch (caught: unknown) {
                throw annotate(caught, {
                  key,
                  stage: 'promise-resolution',
                });
              }
            } else if (typeof res?.sync === 'function') {
              try {
                v = res?.sync();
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
    },
  );
  return errorCatchingProxy as PojoConstructorSyncAndAsyncProxy<
    Pojo,
    CtorInput,
    M
  >;
}

export function makeCachingProxy<Pojo extends object, CtorInput, M = unknown>(
  errorCatchingProxy: PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>,
  input: CtorInput,
  helpers: PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, CtorInput, M>,
  options: Pick<
    PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>,
    'cacheKeyFromConstructorInput'
  >,
) {
  const cacheKeyFn =
    typeof options?.cacheKeyFromConstructorInput === 'function'
      ? options?.cacheKeyFromConstructorInput
      : (x?: CtorInput) => x;

  const syncCache = new PojoConstructorSyncAndAsyncCacheMap();
  type AsyncRead = {
    promise: Promise<unknown>;
    failure: { path?: FailurePath };
  };
  const asyncCache = new PojoConstructorSyncAndAsyncCacheMap<AsyncRead>();
  const cachingProxy = decoratePojoConstructorMethods(
    errorCatchingProxy,
    (target, key) => {
      return function PojoConstructor_cachingProxy_decoratorFn(
        interceptedInputArg?: CtorInput,
        interceptedHelpersArg?: PojoConstructorSyncAndAsyncHelpersHost<
          Pojo,
          CtorInput,
          M
        >,
        report?: ReportFailure,
      ) {
        const effectiveInput =
          interceptedInputArg !== undefined ? interceptedInputArg : input;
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
            const v = (target as any)[key]
              .call(target, effectiveInput, effectiveHelpers, report)
              .sync();
            syncCache.set(key, inputCacheKey, v);
            return v;
          },
          async: async () => {
            let read: AsyncRead;
            if (asyncCache.has(key, inputCacheKey)) {
              read = asyncCache.get(key, inputCacheKey);
            } else {
              // Capture the dependency path before the shared Error reaches its callers.
              const failure: { path?: FailurePath } = {};
              const remember: ReportFailure = (_, path) => {
                failure.path = path;
              };
              const field = (target as any)[key].call(
                target,
                effectiveInput,
                effectiveHelpers,
                remember,
              );
              const resolve = async () => {
                if (field.syncBacked && syncCache.has(key, inputCacheKey)) {
                  return syncCache.get(key, inputCacheKey);
                }
                const value = field.syncBacked
                  ? field.sync()
                  : await field.async();
                syncCache.set(key, inputCacheKey, value);
                return value;
              };
              const promise = resolve();
              read = { promise, failure };
              asyncCache.set(key, inputCacheKey, read);
            }
            try {
              return await read.promise;
            } catch (error) {
              if (read.failure.path) report?.(error, read.failure.path);
              throw error;
            }
          },
        };
      };
    },
  );
  return cachingProxy as PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>;
}

export class PojoConstructorSyncAndAsyncProxiesHost<
  Pojo extends object,
  CtorInput,
  M = unknown,
> {
  cachingProxy: PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>;
  errorCatchingProxy: PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>;

  constructor(
    public readonly constructorProps: PojoConstructorSyncAndAsyncProps<
      Pojo,
      CtorInput,
      M
    >,
    input: CtorInput,
    helpers: PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, CtorInput, M>,
    options: Pick<
      PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>,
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
