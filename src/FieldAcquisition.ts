import {
  checkedFieldResult,
  FieldResolutionError,
  FieldValueRequiredError,
} from './PojoConstructorSyncAndAsync/errors';
import type {
  FieldAcquisition,
  PojoAsyncResult,
  PojoFieldResult,
  PojoSyncResult,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';

/** Defer a boxed field until the build evaluates it. Async builds may use it as a fallback. */
export function fieldFromSync<Result extends PojoFieldResult<unknown>>(
  read: () => Result,
): PojoSyncResult<Result> {
  return { sync: read };
}

/** Defer a boxed field until an async build evaluates it. */
export function fieldFromAsync<Result extends PojoFieldResult<unknown>>(
  read: () => PromiseLike<Result>,
): PojoAsyncResult<Result> {
  return { async: async () => read() };
}

/** Supplies an existing boxed field result to a build. */
export function fieldFromResult<Result extends PojoFieldResult<unknown>>(
  result: Result,
): PojoSyncResult<Result> {
  return fieldFromSync(() => result);
}

/** Supplies a present field value, including an explicit undefined. */
export function fieldFromValue<Value>(
  value: Value,
): PojoSyncResult<{ value: Value }> {
  return fieldFromResult({ value });
}

export type FieldAcquisitionOptions = {
  /** Identifies the field in standalone acquisition errors. */
  fieldName?: string;
};

/** Acquires the full result synchronously. Throws if only async acquisition is available. */
export function acquireFieldResultSync<
  Result extends PojoFieldResult<unknown>,
  Async extends PojoFieldResult<unknown> = Result,
>(
  acquisition: FieldAcquisition<Result, Async>,
  options?: FieldAcquisitionOptions,
): Result {
  if (typeof acquisition?.sync !== 'function') {
    throw new FieldResolutionError(
      options?.fieldName,
      'The field does not support synchronous acquisition',
    );
  }
  return checkedFieldResult(acquisition.sync(), options?.fieldName);
}

/** Prefers asynchronous acquisition and falls back to synchronous acquisition. */
export function acquireFieldResultAsync<
  Result extends PojoFieldResult<unknown>,
>(
  acquisition: { async: () => Promise<Result> },
  options?: FieldAcquisitionOptions,
): Promise<Result>;
export function acquireFieldResultAsync<
  Sync extends PojoFieldResult<unknown>,
  Async extends PojoFieldResult<unknown> = Sync,
>(
  acquisition: FieldAcquisition<Sync, Async>,
  options?: FieldAcquisitionOptions,
): Promise<Sync | Async>;
export async function acquireFieldResultAsync<
  Sync extends PojoFieldResult<unknown>,
  Async extends PojoFieldResult<unknown>,
>(
  acquisition: FieldAcquisition<Sync, Async>,
  options?: FieldAcquisitionOptions,
): Promise<Sync | Async> {
  if (typeof acquisition?.async === 'function') {
    return checkedFieldResult(await acquisition.async(), options?.fieldName);
  }
  if (typeof acquisition?.sync === 'function') {
    return checkedFieldResult(acquisition.sync(), options?.fieldName);
  }
  throw new FieldResolutionError(
    options?.fieldName,
    'The field does not support asynchronous or synchronous acquisition',
  );
}

function requireValue<Result extends PojoFieldResult<unknown>>(
  result: Result,
  options?: FieldAcquisitionOptions,
): Result['value'] {
  if ('value' in result) return result.value;
  throw new FieldValueRequiredError(options?.fieldName);
}

/** Acquires a boxed field and returns its value. Throws if the value is absent. */
export function requireFieldValueSync<
  Result extends PojoFieldResult<unknown>,
  Async extends PojoFieldResult<unknown> = Result,
>(
  acquisition: FieldAcquisition<Result, Async>,
  options?: FieldAcquisitionOptions,
): Result['value'] {
  return requireValue(acquireFieldResultSync(acquisition, options), options);
}

/** Acquires a boxed field and returns its value. Rejects if the value is absent. */
export function requireFieldValueAsync<Result extends PojoFieldResult<unknown>>(
  acquisition: { async: () => Promise<Result> },
  options?: FieldAcquisitionOptions,
): Promise<Awaited<Result['value']>>;
export function requireFieldValueAsync<
  Sync extends PojoFieldResult<unknown>,
  Async extends PojoFieldResult<unknown> = Sync,
>(
  acquisition: FieldAcquisition<Sync, Async>,
  options?: FieldAcquisitionOptions,
): Promise<Awaited<(Sync | Async)['value']>>;
export async function requireFieldValueAsync<
  Sync extends PojoFieldResult<unknown>,
  Async extends PojoFieldResult<unknown>,
>(
  acquisition: FieldAcquisition<Sync, Async>,
  options?: FieldAcquisitionOptions,
): Promise<Awaited<(Sync | Async)['value']>> {
  return await requireValue(
    await acquireFieldResultAsync(acquisition, options),
    options,
  );
}
