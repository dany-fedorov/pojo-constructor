import type { PojoBuildArguments } from './PojoBuildArguments';
import pMap from '@esm2cjs/p-map';
import { getSortedKeysForPojoConstructorSyncAndAsyncProps } from './getSortedKeysForPojoConstructorSyncAndAsyncProps';
import type {
  PojoConstructorSyncAndAsyncProps,
  PojoSyncAndAsyncResult,
  PojoAsyncResult,
  PojoMetadata,
  PojoConstructorResult,
  PojoSyncOrAsyncResult,
  PojoConstructorPropMethodResult,
} from './PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorSyncAndAsyncOptions } from './PojoConstructorSyncAndAsyncOptions';
import { PojoConstructorSyncAndAsyncProxiesHost } from './PojoConstructorSyncAndAsyncProxiesHost';
import { PojoConstructorSyncAndAsyncHelpersHostBase } from './PojoConstructorSyncAndAsyncHelpersHost';
import { PojoHost } from './PojoHost';
import type { FailurePath, ReportFailure } from './processCaughtInCachingProxy';
import { debugMe, declaredVariantNames } from './utils';

function anonymousConstructorName(): string {
  return `(anonymous-${new Date()
    .toISOString()
    .replace(/[^0-9A-z]/g, '-')
    .replace('T', '-')
    .replace('Z', '')})`;
}

type FieldEntry = [string, PojoConstructorPropMethodResult<unknown>];

function assembleHost<Pojo extends object, M>(
  entries: FieldEntry[],
  definitions: object,
): PojoHost<Pojo, M> {
  const declared: string[] | undefined = Reflect.get(
    definitions,
    declaredVariantNames,
  );
  const names = new Set([
    ...(declared ?? []),
    ...entries.flatMap(([, field]) => Object.keys(field.variants ?? {})),
  ]);
  function assemble(variant?: string): PojoConstructorResult<Pojo, M> {
    const values: [string, unknown][] = [];
    const metadata: [string, unknown][] = [];
    for (const [key, field] of entries) {
      const result =
        variant !== undefined &&
        field.variants &&
        Object.prototype.hasOwnProperty.call(field.variants, variant)
          ? field.variants[variant]!
          : field;
      if ('value' in result) values.push([key, result.value]);
      if ('metadata' in result) metadata.push([key, result.metadata]);
    }
    const result: PojoConstructorResult<Pojo, M> = {
      value: Object.fromEntries(values) as Pojo,
    };
    if (metadata.length)
      result.metadata = Object.fromEntries(metadata) as PojoMetadata<Pojo, M>;
    return result;
  }
  const result = assemble();
  if (names.size)
    result.variants = Object.fromEntries(
      Array.from(names, (name) => [name, assemble(name)]),
    );
  return new PojoHost(result);
}

function makePojoSyncConstructor<Pojo extends object, CtorInput, M = unknown>(
  constructorName: string,
  proxiesHost: PojoConstructorSyncAndAsyncProxiesHost<Pojo, CtorInput, M>,
  sortedKeys: string[],
  input: CtorInput | undefined,
  doCatch: (
    caught: unknown,
    i: number | null,
    key: string,
    path?: FailurePath,
  ) => void,
) {
  return function constructPojoSync(): PojoHost<Pojo, M> {
    const debugHere = debugMe.extend(`sync:${constructorName}`);
    const entries: FieldEntry[] = [];
    for (let index = 0; index < sortedKeys.length; index++) {
      const key = sortedKeys[index]!;
      let path: FailurePath | undefined;
      const remember: ReportFailure = (_, failure) => {
        path = failure;
      };
      try {
        const field = (proxiesHost.cachingProxy as any)[key]
          .call(proxiesHost.errorCatchingProxy, input, undefined, remember)
          .sync();
        entries.push([key, field]);
        debugHere(`Constructed "${key}" prop. (i = ${index})`);
      } catch (caught) {
        debugHere(`Failed to construct "${key}" prop. (i = ${index})`);
        doCatch(caught, index, key, path);
      }
    }
    return assembleHost<Pojo, M>(entries, proxiesHost.constructorProps);
  };
}

function makePojoAsyncConstructor<Pojo extends object, CtorInput, M = unknown>(
  constructorName: string,
  proxiesHost: PojoConstructorSyncAndAsyncProxiesHost<Pojo, CtorInput, M>,
  sortedKeys: string[],
  input: CtorInput | undefined,
  doCatch: (
    caught: unknown,
    i: number | null,
    key: string,
    path?: FailurePath,
  ) => void,
  effectiveOptions: PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>,
) {
  return async function constructPojoPromise(): Promise<PojoHost<Pojo, M>> {
    const debugHere = debugMe.extend(`async:${constructorName}`);
    const concurrency = effectiveOptions.concurrency;
    const fields = await pMap(
      sortedKeys,
      async (key, index): Promise<FieldEntry[]> => {
        let path: FailurePath | undefined;
        const remember: ReportFailure = (_, failure) => {
          path = failure;
        };
        try {
          const field = await (proxiesHost.cachingProxy as any)[key]
            .call(proxiesHost.errorCatchingProxy, input, undefined, remember)
            .async();
          debugHere(`Constructed "${key}" prop.`);
          return [[key, field]];
        } catch (caught) {
          debugHere(`Failed to construct "${key}" prop.`);
          await doCatch(caught, concurrency ? null : index, key, path);
          return [];
        }
      },
      { concurrency: concurrency || 1 },
    );
    return assembleHost<Pojo, M>(fields.flat(), proxiesHost.constructorProps);
  };
}

function applyPropsDecorators<T extends object>(
  target: T,
  decorators: ((x: T) => T)[] | undefined,
): T {
  if (!Array.isArray(decorators)) {
    return target;
  }
  let cur: T = target;
  for (const decorator of decorators) {
    cur = decorator(cur);
  }
  return cur;
}

/**
 * Each field provides a `sync` function, an `async` function, or both.
 * An async build falls back to the field’s `sync` function. A sync build
 * requires `sync` for fields without a cached value.
 *
 * @example
 * ```typescript
 * const ctor = new PojoConstructorSyncAndAsyncBoxed<{ field: number }, number>({
 *   field: input => ({ sync: () => ({ value: input + 2 }) }),
 * });
 * const first = ctor.pojo(2).sync();
 * const second = await ctor.pojo(3).async();
 * // first.value.field === 4, second.value.field === 5
 * ```
 */
export class PojoConstructorSyncAndAsync<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> {
  constructor(
    public readonly props: PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M>,
    public readonly options?: PojoConstructorSyncAndAsyncOptions<
      Pojo,
      CtorInput,
      M
    >,
  ) {}

  static new<Pojo extends object, CtorInput = undefined, M = unknown>(
    props: PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M>,
    options?: PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>,
  ): PojoConstructorSyncAndAsync<Pojo, CtorInput, M> {
    return new PojoConstructorSyncAndAsync<Pojo, CtorInput, M>(props, options);
  }

  static create<Pojo extends object, CtorInput = undefined, M = unknown>(
    options: PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M> | null,
    props: PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M>,
  ): PojoConstructorSyncAndAsync<Pojo, CtorInput, M> {
    const effectiveOptions = options === null ? {} : options;
    return new PojoConstructorSyncAndAsync<Pojo, CtorInput, M>(
      props,
      effectiveOptions,
    );
  }

  pojo(
    ...args: PojoBuildArguments<
      CtorInput,
      PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>
    >
  ): PojoSyncAndAsyncResult<PojoHost<Pojo, M>> {
    const [input, options] = args;
    const effectiveOptions: PojoConstructorSyncAndAsyncOptions<
      Pojo,
      CtorInput,
      M
    > = {
      ...(this.options ?? {}),
      ...(options ?? {}),
    };
    const constructorName =
      typeof effectiveOptions.name === 'string'
        ? effectiveOptions.name
        : anonymousConstructorName();
    const sortedKeys = getSortedKeysForPojoConstructorSyncAndAsyncProps(
      this.props,
      effectiveOptions,
    );
    const helpersHost = Object.create(
      null,
    ) as PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, CtorInput, M>;
    const proxiesHost = new PojoConstructorSyncAndAsyncProxiesHost(
      applyPropsDecorators(
        this.props,
        effectiveOptions.propsDecorators ??
          effectiveOptions._experimental_syncAndAsyncPropsDecorators,
      ),
      input as CtorInput,
      helpersHost,
      typeof effectiveOptions.cacheKeyFromConstructorInput !== 'function'
        ? {}
        : {
            cacheKeyFromConstructorInput:
              effectiveOptions.cacheKeyFromConstructorInput,
          },
    );
    const helpersHostPrototype = new PojoConstructorSyncAndAsyncHelpersHostBase(
      constructorName,
      proxiesHost.cachingProxy,
      proxiesHost.errorCatchingProxy,
    );
    Object.setPrototypeOf(helpersHost, helpersHostPrototype);
    const doCatch = (
      caught: unknown,
      i: number | null,
      key: string,
      path?: FailurePath,
    ) => {
      if (path && caught instanceof Error)
        Reflect.set(caught, 'pojoConstructorStack', path);
      if (typeof effectiveOptions?.catch !== 'function') {
        throw caught;
      }
      return effectiveOptions?.catch(caught, {
        key,
        keysStack: [...(path ?? [])],
        keySequentialIndex: i,
      });
    };
    return {
      sync: makePojoSyncConstructor<Pojo, CtorInput, M>(
        constructorName,
        proxiesHost,
        sortedKeys,
        input,
        doCatch,
      ),
      async: makePojoAsyncConstructor<Pojo, CtorInput, M>(
        constructorName,
        proxiesHost,
        sortedKeys,
        input,
        doCatch,
        effectiveOptions,
      ),
    };
  }

  static async resolveSasToResultAsync<T, M = unknown>(
    syncOrAsync: PojoSyncOrAsyncResult<PojoConstructorPropMethodResult<T, M>>,
  ): Promise<PojoConstructorPropMethodResult<T, M>> {
    if ('async' in syncOrAsync && typeof syncOrAsync.async === 'function') {
      return await syncOrAsync.async();
    } else if (
      'sync' in syncOrAsync &&
      typeof syncOrAsync.sync === 'function'
    ) {
      return syncOrAsync.sync();
    }
    throw new Error(
      `${PojoConstructorSyncAndAsync.name}.resolveAsync: No "async" or "sync" functions.`,
    );
  }

  static async resolveSasToValueAsync<T, M = unknown>(
    syncOrAsync: PojoSyncOrAsyncResult<PojoConstructorPropMethodResult<T, M>>,
  ): Promise<T> {
    const r = await PojoConstructorSyncAndAsync.resolveSasToResultAsync(
      syncOrAsync,
    );
    if (!r || typeof r !== 'object') {
      throw new Error(
        `${PojoConstructorSyncAndAsync.name}.resolveAsyncValue: Result object is bad - ${r}`,
      );
    }
    if ('value' in r) {
      return r.value;
    } else {
      throw new Error(
        `${PojoConstructorSyncAndAsync.name}.resolveSyncValue: No value in result.`,
      );
    }
  }

  static resolveSasToResultSync<T, M = unknown>(
    syncOrAsync: PojoSyncOrAsyncResult<PojoConstructorPropMethodResult<T, M>>,
  ): PojoConstructorPropMethodResult<T, M> {
    if ('sync' in syncOrAsync && typeof syncOrAsync.sync === 'function') {
      return syncOrAsync.sync();
    }
    throw new Error(
      `${PojoConstructorSyncAndAsync.name}.resolveSync: No "async" or "sync" functions.`,
    );
  }

  static resolveSasToValueSync<T, M = unknown>(
    syncOrAsync: PojoSyncOrAsyncResult<PojoConstructorPropMethodResult<T, M>>,
  ): T {
    const r = PojoConstructorSyncAndAsync.resolveSasToResultSync(syncOrAsync);
    if (!r || typeof r !== 'object') {
      throw new Error(
        `${PojoConstructorSyncAndAsync.name}.resolveSyncValue: Result object is bad - ${r}`,
      );
    }
    if ('value' in r) {
      return r.value;
    } else {
      throw new Error(
        `${PojoConstructorSyncAndAsync.name}.resolveSyncValue: No value in result.`,
      );
    }
  }

  static sasFromSyncUnboxed<T>(
    syncUnboxed: () => T,
  ): PojoSyncAndAsyncResult<PojoConstructorPropMethodResult<T>> {
    const sync = function sync() {
      const value = syncUnboxed();
      if (value === undefined) {
        return {};
      }
      return { value };
    };
    const async = async () => sync();
    return {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      sync,
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      async,
    };
  }

  static sasFromSync<T, M = unknown>(
    sync: () => PojoConstructorPropMethodResult<T, M>,
  ): PojoSyncAndAsyncResult<PojoConstructorPropMethodResult<T, M>> {
    const async = async () => sync();
    return {
      sync,
      async,
    };
  }

  static sasFromAsyncUnboxed<T>(
    asyncUnboxed: () => Promise<T>,
  ): PojoAsyncResult<PojoConstructorPropMethodResult<T>> {
    const async = async function async() {
      const value = await asyncUnboxed();
      if (value === undefined) {
        return {};
      }
      return { value };
    };
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    return { async };
  }

  static sasFromAsync<T, M = unknown>(
    read: () => Promise<PojoConstructorPropMethodResult<T, M>>,
  ): PojoAsyncResult<PojoConstructorPropMethodResult<T, M>> {
    return { async: async () => read() };
  }

  static sasFromResult<T, M = unknown>(
    result: PojoConstructorPropMethodResult<T, M>,
  ): PojoSyncAndAsyncResult<PojoConstructorPropMethodResult<T, M>> {
    const sync = function sync() {
      return result;
    };
    const async = async () => sync();
    return {
      sync,
      async,
    };
  }

  static sasFromValue<T>(
    value: T,
  ): PojoSyncAndAsyncResult<PojoConstructorPropMethodResult<T>> {
    const sync = function sync() {
      if (value === undefined) {
        return {};
      }
      return { value };
    };
    const async = async () => sync();
    return {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      sync,
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      async,
    };
  }
}

export const PCSAS = PojoConstructorSyncAndAsync;
