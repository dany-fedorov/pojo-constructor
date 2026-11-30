import { applyFieldDecorators } from './fieldDecoratorOptions';
import {
  acquireFieldResultAsync,
  acquireFieldResultSync,
  requireFieldValueAsync,
  requireFieldValueSync,
} from '../FieldAcquisition';
import { preparedPojoBuild, type PreparedPojoBuild } from './PreparedPojoBuild';
import {
  toBuildRequest,
  type PojoBuildArguments,
  type PojoBuildRequestArguments,
} from './PojoBuildArguments';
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
import type { PojoConstructorSyncAndAsyncBoxedOptions } from './PojoConstructorSyncAndAsyncOptions';
import { PojoConstructorSyncAndAsyncProxiesHost } from './PojoConstructorSyncAndAsyncProxiesHost';
import { PojoConstructorSyncAndAsyncHelpersHostBase } from './PojoConstructorSyncAndAsyncHelpersHost';
import { PojoBuildResult } from './PojoHost';
import {
  processCaughtInCachingProxy,
  writeLegacyFailurePath,
  type FailurePath,
  type ReportFailure,
} from './processCaughtInCachingProxy';
import { debugMe, declaredVariantNames } from './utils';
import { describeFieldFailure, recordFieldFailure } from './errors';

// A value needs a channel unless its type permits the legacy undefined omission.
function boxDefinedValue<Value>(
  value: Value,
): PojoConstructorPropMethodResult<Value>;
function boxDefinedValue(
  value: unknown,
): PojoConstructorPropMethodResult<unknown> {
  return value === undefined ? {} : { value };
}

function anonymousConstructorName(): string {
  return `(anonymous-${new Date()
    .toISOString()
    .replace(/[^0-9A-Za-z]/g, '-')
    .replace('T', '-')
    .replace('Z', '')})`;
}

type FieldEntry = [string, PojoConstructorPropMethodResult<unknown>];

// Read resolver-owned channels under the selected field's error policy.
function snapshotFieldResult(
  key: string,
  field: FieldEntry[1],
  report: ReportFailure,
): FieldEntry[1] {
  function channels(result: FieldEntry[1]): FieldEntry[1] {
    return {
      ...('value' in result ? { value: result.value } : {}),
      ...('metadata' in result ? { metadata: result.metadata } : {}),
    };
  }

  function variants(overrides: FieldEntry[1]['variants']) {
    if (!overrides) return undefined;
    const snapshot: NonNullable<FieldEntry[1]['variants']> =
      Object.create(null);
    for (const name of Object.getOwnPropertyNames(overrides)) {
      const override = overrides[name];
      Object.defineProperty(snapshot, name, {
        value: override != null ? channels(override) : undefined,
        enumerable: Object.prototype.propertyIsEnumerable.call(overrides, name),
      });
    }
    return snapshot;
  }

  try {
    const result = channels(field);
    const propagated = variants(field.variants);
    const authored = variants(field.variantOverrides);
    if (propagated) result.variants = propagated;
    if (authored)
      result.variantOverrides = authored as NonNullable<
        FieldEntry[1]['variantOverrides']
      >;
    return result;
  } catch (error) {
    throw processCaughtInCachingProxy(
      error,
      { key, stage: 'result-assembly' },
      undefined,
      report,
    );
  }
}

function assembleHost<Pojo extends object, Metadata>(
  entries: FieldEntry[],
  definitions: object,
): PojoBuildResult<Pojo, Metadata> {
  const declared: string[] | undefined = Reflect.get(
    definitions,
    declaredVariantNames,
  );
  const names = new Set([
    ...(declared ?? []),
    ...entries.flatMap(([, field]) => [
      ...Object.keys(field.variants ?? {}),
      ...Object.keys(field.variantOverrides ?? {}),
    ]),
  ]);
  function overrideNamed(
    overrides: PojoConstructorPropMethodResult<unknown>['variants'],
    name: string,
  ) {
    return overrides && Object.prototype.hasOwnProperty.call(overrides, name)
      ? overrides[name]
      : undefined;
  }
  function assemble(variant?: string): PojoConstructorResult<Pojo, Metadata> {
    const values: [string, unknown][] = [];
    const metadata: [string, unknown][] = [];
    for (const [key, field] of entries) {
      const result =
        variant === undefined
          ? field
          : overrideNamed(field.variantOverrides, variant) ??
            overrideNamed(field.variants, variant) ??
            field;
      if ('value' in result) values.push([key, result.value]);
      if ('metadata' in result) metadata.push([key, result.metadata]);
    }
    const result: PojoConstructorResult<Pojo, Metadata> = {
      value: Object.fromEntries(values) as Pojo,
    };
    if (metadata.length)
      result.metadata = Object.fromEntries(metadata) as PojoMetadata<
        Pojo,
        Metadata
      >;
    return result;
  }
  const result = assemble();
  if (names.size)
    result.variants = Object.fromEntries(
      Array.from(names, (name) => [name, assemble(name)]),
    );
  return new PojoBuildResult(result);
}

function makePojoSyncConstructor<
  Pojo extends object,
  Input,
  Metadata = unknown,
>(
  constructorName: string,
  proxiesHost: PojoConstructorSyncAndAsyncProxiesHost<Pojo, Input, Metadata>,
  sortedKeys: string[],
  input: Input | undefined,
  doCatch: (
    caught: unknown,
    i: number,
    key: string,
    path?: FailurePath,
  ) => void,
) {
  return function constructPojoSync(): PojoBuildResult<
    Partial<Pojo>,
    Metadata
  > {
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
        entries.push([key, snapshotFieldResult(key, field, remember)]);
        debugHere(`Constructed "${key}" prop. (i = ${index})`);
      } catch (caught) {
        debugHere(`Failed to construct "${key}" prop. (i = ${index})`);
        doCatch(caught, index, key, path);
      }
    }
    return assembleHost<Partial<Pojo>, Metadata>(
      entries,
      proxiesHost.constructorProps,
    );
  };
}

function makePojoAsyncConstructor<
  Pojo extends object,
  Input,
  Metadata = unknown,
>(
  constructorName: string,
  proxiesHost: PojoConstructorSyncAndAsyncProxiesHost<Pojo, Input, Metadata>,
  sortedKeys: string[],
  input: Input | undefined,
  doCatch: (
    caught: unknown,
    i: number,
    key: string,
    path?: FailurePath,
  ) => void,
  effectiveOptions: PojoConstructorSyncAndAsyncBoxedOptions<
    Pojo,
    Input,
    Metadata
  >,
) {
  return async function constructPojoPromise(): Promise<
    PojoBuildResult<Partial<Pojo>, Metadata>
  > {
    const debugHere = debugMe.extend(`async:${constructorName}`);
    const concurrency = effectiveOptions.concurrency ?? 1;
    if (
      concurrency !== Infinity &&
      (!Number.isInteger(concurrency) || concurrency < 1)
    ) {
      throw new RangeError(
        'concurrency must be a positive integer or Infinity',
      );
    }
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
          return [[key, snapshotFieldResult(key, field, remember)]];
        } catch (caught) {
          debugHere(`Failed to construct "${key}" prop.`);
          await doCatch(caught, index, key, path);
          return [];
        }
      },
      { concurrency },
    );
    return assembleHost<Partial<Pojo>, Metadata>(
      fields.flat(),
      proxiesHost.constructorProps,
    );
  };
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
  Input = undefined,
  Metadata = unknown,
> {
  constructor(
    public readonly fieldDefinitions: PojoConstructorSyncAndAsyncProps<
      Pojo,
      Input,
      Metadata
    >,
    public readonly options?: PojoConstructorSyncAndAsyncBoxedOptions<
      Pojo,
      Input,
      Metadata
    >,
  ) {}

  /** @deprecated Use fieldDefinitions. */
  readonly props = this.fieldDefinitions;

  /** @deprecated Use the constructor with fields followed by options. */
  static new<Pojo extends object, Input = undefined, Metadata = unknown>(
    props: PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>,
    options?: PojoConstructorSyncAndAsyncBoxedOptions<Pojo, Input, Metadata>,
  ): PojoConstructorSyncAndAsync<Pojo, Input, Metadata> {
    return new PojoConstructorSyncAndAsync<Pojo, Input, Metadata>(
      props,
      options,
    );
  }

  /** @deprecated Use the constructor with fields followed by options. */
  static create<Pojo extends object, Input = undefined, Metadata = unknown>(
    options: PojoConstructorSyncAndAsyncBoxedOptions<
      Pojo,
      Input,
      Metadata
    > | null,
    props: PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>,
  ): PojoConstructorSyncAndAsync<Pojo, Input, Metadata> {
    const effectiveOptions = options ?? undefined;
    return new PojoConstructorSyncAndAsync<Pojo, Input, Metadata>(
      props,
      effectiveOptions,
    );
  }

  /** @deprecated Use prepareBuild. */
  pojo(
    ...args: PojoBuildArguments<
      Input,
      PojoConstructorSyncAndAsyncBoxedOptions<Pojo, Input, Metadata>
    >
  ) {
    return this.prepareBuild(...toBuildRequest(args));
  }

  prepareBuild(
    ...[request]: PojoBuildRequestArguments<
      Input,
      PojoConstructorSyncAndAsyncBoxedOptions<Pojo, Input, Metadata>
    >
  ): PreparedPojoBuild<PojoBuildResult<Partial<Pojo>, Metadata>> {
    const { input, options } = request ?? {};
    const effectiveOptions: PojoConstructorSyncAndAsyncBoxedOptions<
      Pojo,
      Input,
      Metadata
    > = {
      ...(this.options ?? {}),
      ...(options ?? {}),
    };
    const constructorName =
      options?.buildName ??
      options?.name ??
      this.options?.buildName ??
      this.options?.name ??
      anonymousConstructorName();
    const fields = applyFieldDecorators(
      this.fieldDefinitions,
      effectiveOptions.fieldDecorators,
    );
    const sortedKeys = getSortedKeysForPojoConstructorSyncAndAsyncProps(
      fields,
      effectiveOptions,
    );
    const helpersHost = Object.create(
      null,
    ) as PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, Input, Metadata>;
    const proxiesHost = new PojoConstructorSyncAndAsyncProxiesHost(
      applyFieldDecorators(
        fields,
        effectiveOptions.propsDecorators ??
          effectiveOptions._experimental_syncAndAsyncPropsDecorators,
      ),
      input as Input,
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
    const handleFailure = (
      handler: 'onFieldErrorSync' | 'onFieldErrorAsync',
      caught: unknown,
      i: number,
      key: string,
      path?: FailurePath,
    ) => {
      const context = describeFieldFailure(key, i, path ?? []);
      if (caught instanceof Error) {
        recordFieldFailure(caught, context);
        if (path) writeLegacyFailurePath(caught, path);
      }
      const onFieldError = effectiveOptions[handler];
      if (onFieldError) {
        return onFieldError(caught, context);
      }
      if (typeof effectiveOptions.catch === 'function') {
        return effectiveOptions.catch(caught, {
          key,
          keysStack: [...(path ?? [])],
          keySequentialIndex:
            handler === 'onFieldErrorAsync' &&
            effectiveOptions.concurrency !== undefined
              ? null
              : i,
        });
      }
      throw caught;
    };
    return preparedPojoBuild(
      makePojoSyncConstructor<Pojo, Input, Metadata>(
        constructorName,
        proxiesHost,
        sortedKeys,
        input,
        (error, index, key, path) => {
          const result = handleFailure(
            'onFieldErrorSync',
            error,
            index,
            key,
            path,
          );
          if (
            result &&
            typeof (result as PromiseLike<unknown>).then === 'function'
          ) {
            void Promise.resolve(result).catch(() => {});
            throw new TypeError('onFieldErrorSync must return synchronously');
          }
        },
      ),
      makePojoAsyncConstructor<Pojo, Input, Metadata>(
        constructorName,
        proxiesHost,
        sortedKeys,
        input,
        (error, index, key, path) =>
          handleFailure('onFieldErrorAsync', error, index, key, path),
        effectiveOptions,
      ),
    );
  }

  /** @deprecated Use {@link acquireFieldResultAsync}. */
  static async resolveSasToResultAsync<T, Metadata = unknown>(
    acquisition: PojoSyncOrAsyncResult<
      PojoConstructorPropMethodResult<T, Metadata>
    >,
  ): Promise<PojoConstructorPropMethodResult<T, Metadata>> {
    return acquireFieldResultAsync(acquisition);
  }

  /** @deprecated Use {@link requireFieldValueAsync}. */
  static async resolveSasToValueAsync<T, Metadata = unknown>(
    acquisition: PojoSyncOrAsyncResult<
      PojoConstructorPropMethodResult<T, Metadata>
    >,
  ): Promise<Awaited<T>> {
    return requireFieldValueAsync(acquisition) as Promise<Awaited<T>>;
  }

  /** @deprecated Use {@link acquireFieldResultSync}. */
  static resolveSasToResultSync<T, Metadata = unknown>(
    acquisition: PojoSyncOrAsyncResult<
      PojoConstructorPropMethodResult<T, Metadata>
    >,
  ): PojoConstructorPropMethodResult<T, Metadata> {
    return acquireFieldResultSync(acquisition);
  }

  /** @deprecated Use {@link requireFieldValueSync}. */
  static resolveSasToValueSync<T, Metadata = unknown>(
    acquisition: PojoSyncOrAsyncResult<
      PojoConstructorPropMethodResult<T, Metadata>
    >,
  ): T {
    return requireFieldValueSync(acquisition) as T;
  }

  /** @deprecated Use fieldFromSync with an explicit boxed result. */
  static sasFromSyncUnboxed<T>(
    syncUnboxed: () => T,
  ): PojoSyncAndAsyncResult<PojoConstructorPropMethodResult<T>> {
    return PojoConstructorSyncAndAsync.sasFromSync<T>(() =>
      boxDefinedValue(syncUnboxed()),
    );
  }

  /** @deprecated Use {@link fieldFromSync}. */
  static sasFromSync<T, Metadata = unknown>(
    sync: () => PojoConstructorPropMethodResult<T, Metadata>,
  ): PojoSyncAndAsyncResult<PojoConstructorPropMethodResult<T, Metadata>> {
    const async = async () => sync();
    return {
      sync,
      async,
    };
  }

  /** @deprecated Use fieldFromAsync with an explicit boxed result. */
  static sasFromAsyncUnboxed<T>(
    asyncUnboxed: () => Promise<T>,
  ): PojoAsyncResult<PojoConstructorPropMethodResult<T>> {
    return PojoConstructorSyncAndAsync.sasFromAsync<T>(async () =>
      boxDefinedValue<T>(await asyncUnboxed()),
    );
  }

  /** @deprecated Use {@link fieldFromAsync}. */
  static sasFromAsync<T, Metadata = unknown>(
    read: () => Promise<PojoConstructorPropMethodResult<T, Metadata>>,
  ): PojoAsyncResult<PojoConstructorPropMethodResult<T, Metadata>> {
    return { async: async () => read() };
  }

  /** @deprecated Use {@link fieldFromResult}. */
  static sasFromResult<T, Metadata = unknown>(
    result: PojoConstructorPropMethodResult<T, Metadata>,
  ): PojoSyncAndAsyncResult<PojoConstructorPropMethodResult<T, Metadata>> {
    const sync = function sync() {
      return result;
    };
    const async = async () => sync();
    return {
      sync,
      async,
    };
  }

  /** @deprecated Use fieldFromValue. It preserves an explicit undefined. */
  static sasFromValue<T>(
    value: T,
  ): PojoSyncAndAsyncResult<PojoConstructorPropMethodResult<T>> {
    return PojoConstructorSyncAndAsync.sasFromSync<T>(() =>
      boxDefinedValue(value),
    );
  }
}

/** @deprecated Use PojoConstructorSyncAndAsyncBoxed. */
export const PCSAS = PojoConstructorSyncAndAsync;
