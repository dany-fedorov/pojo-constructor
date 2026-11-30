import { _pojo_jsonStringifySafe, plines } from './utils';

export class PojoConstructorError extends Error {
  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = new.target.name;
  }
}

export class FieldResolutionError extends PojoConstructorError {
  constructor(readonly fieldName: string | undefined, message: string) {
    super(message);
  }
}

/** A plain async output would be treated as a promise. */
export class AsyncPlainThenableError extends FieldResolutionError {
  constructor() {
    super(
      'then',
      'Async plain output cannot contain a callable "then" field. Use a boxed constructor for this output.',
    );
    this.name = 'AsyncPlainThenableError';
  }
}

/** The acquired result did not expose a value channel. */
export class FieldValueRequiredError extends FieldResolutionError {
  constructor(fieldName?: string) {
    super(fieldName, 'The acquired field result has no value');
    this.name = 'FieldValueRequiredError';
  }
}

export function checkedFieldResult<Result extends object>(
  value: Result,
  fieldName?: string,
): Result;
export function checkedFieldResult(value: unknown, fieldName?: string): object;
export function checkedFieldResult(value: unknown, fieldName?: string): object {
  const field =
    fieldName === undefined ? 'The resolver' : `Field "${fieldName}"`;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new FieldResolutionError(
      fieldName,
      `${field} must return a field result object`,
    );
  }
  if (typeof Reflect.get(value, 'then') === 'function') {
    // Observe a native rejection without invoking a custom thenable.
    try {
      void Promise.prototype.then.call(value, undefined, () => undefined);
    } catch {
      // A non-Promise thenable has no native rejection to observe.
    }
    throw new FieldResolutionError(
      fieldName,
      `${field} must return a field result object. Received a thenable instead.`,
    );
  }
  return value;
}

export class PojoConstructorCannotAsyncResolveError extends FieldResolutionError {
  pojoConstructorThrownWhenProcessingKey: string;
  pojoConstructorStack: { key: string; stage: PojoKeyProcessingStage }[];

  constructor(prefix: string, fieldName: string, acquisition: unknown) {
    super(
      fieldName,
      plines(
        prefix,
        `Could not resolve field "${fieldName}"`,
        `- The resolver for "${fieldName}" must provide a callable "async" or "sync" operation`,
        `- Acquisition: ${_pojo_jsonStringifySafe(acquisition)}`,
      ),
    );
    this.pojoConstructorStack = [{ key: fieldName, stage: 'glue-code' }];
    this.pojoConstructorThrownWhenProcessingKey = fieldName;
  }
}

export class PojoConstructorCannotSyncResolveError extends FieldResolutionError {
  pojoConstructorThrownWhenProcessingKey: string;
  pojoConstructorStack: { key: string; stage: PojoKeyProcessingStage }[];

  constructor(prefix: string, fieldName: string, acquisition: unknown) {
    super(
      fieldName,
      plines(
        prefix,
        `Could not resolve field "${fieldName}"`,
        `- The resolver for "${fieldName}" does not have "sync" as a callable operation`,
        `- Acquisition: ${_pojo_jsonStringifySafe(acquisition)}`,
      ),
    );
    this.pojoConstructorStack = [{ key: fieldName, stage: 'glue-code' }];
    this.pojoConstructorThrownWhenProcessingKey = fieldName;
  }
}

export type PojoKeyProcessingStage =
  | 'key-method'
  | 'glue-code'
  | 'async-result-method'
  | 'sync-result-method'
  | 'promise-resolution'
  | 'result-assembly'
  | 'unknown';

export class PojoConstructorNonErrorCaughtWrapperError extends FieldResolutionError {
  pojoConstructorOrigCaught: unknown;
  pojoConstructorStack: [{ key: string; stage: PojoKeyProcessingStage }];

  constructor(
    caught: unknown,
    pojoConstructorStackEntry: { key: string; stage: PojoKeyProcessingStage },
  ) {
    const msg = plines(
      `Caught a non-Error value while resolving field "${pojoConstructorStackEntry.key}" at "${pojoConstructorStackEntry.stage}"`,
      `- Thrown value: ${_pojo_jsonStringifySafe(caught)}`,
    );
    super(pojoConstructorStackEntry.key, msg);
    this.pojoConstructorOrigCaught = caught;
    this.pojoConstructorStack = [{ ...pojoConstructorStackEntry }];
  }
}

export class PojoConstructorCacheMapCannotGet extends Error {
  pojoConstructorCacheMapPropName: any;
  pojoConstructorCacheMapPropNameInputCacheKey: any;

  constructor(propName: any, inputCacheKey: any) {
    const msg = plines(
      'PojoConstructorCacheMap',
      'Cannot get by',
      `- Prop Name ${_pojo_jsonStringifySafe(propName)}`,
      `- Input ${_pojo_jsonStringifySafe(inputCacheKey)}`,
    );
    super(msg);
    this.pojoConstructorCacheMapPropName = propName;
    this.pojoConstructorCacheMapPropNameInputCacheKey = inputCacheKey;
  }
}

/** A field resolution would wait on itself, directly or through dependencies. */
export class FieldDependencyCycleError extends PojoConstructorError {
  constructor(readonly fieldPath: readonly string[]) {
    super(`Field dependency cycle: ${fieldPath.join(' -> ')}`);
    this.name = 'FieldDependencyCycleError';
  }
}

export type FieldFailureStage =
  | 'field-resolver'
  | 'mode-selection'
  | 'async-field-result'
  | 'sync-field-result'
  | 'awaited-field-result'
  | 'field-assembly'
  | 'unknown';

const failureStages: Record<PojoKeyProcessingStage, FieldFailureStage> = {
  'key-method': 'field-resolver',
  'glue-code': 'mode-selection',
  'async-result-method': 'async-field-result',
  'sync-result-method': 'sync-field-result',
  'promise-resolution': 'awaited-field-result',
  'result-assembly': 'field-assembly',
  unknown: 'unknown',
};

export type FieldFailureContext = {
  readonly fieldName: string;
  readonly dependencyPath: ReadonlyArray<{
    readonly fieldName: string;
    readonly stage: FieldFailureStage;
  }>;
  readonly fieldIndex: number;
};

const contextualFailures = new WeakMap<Error, FieldFailureContext>();

export function describeFieldFailure(
  fieldName: string,
  fieldIndex: number,
  path: ReadonlyArray<{ key: string; stage: PojoKeyProcessingStage }>,
): FieldFailureContext {
  return {
    fieldName,
    fieldIndex,
    dependencyPath: path.length
      ? path.map(({ key, stage }) => ({
          fieldName: key,
          stage: failureStages[stage],
        }))
      : [{ fieldName, stage: 'unknown' }],
  };
}

export function recordFieldFailure(
  error: Error,
  context: FieldFailureContext,
): void {
  contextualFailures.set(error, context);
}

/** Diagnostic from the most recent build that encountered this error object. */
export function getFieldFailure(
  error: unknown,
): FieldFailureContext | undefined {
  return error instanceof Error ? contextualFailures.get(error) : undefined;
}

/** The value channel did not contain the requested field path. */
export class FieldPathNotFoundError extends PojoConstructorError {
  readonly path: readonly PropertyKey[];
  readonly missingSegment: PropertyKey;

  constructor(path: readonly PropertyKey[], readonly segmentIndex: number) {
    const missingSegment = path[segmentIndex]!;
    super(
      `[pojo-constructor] No value at ${path
        .map(String)
        .join('.')} (missing segment ${segmentIndex}: ${String(
        missingSegment,
      )})`,
    );
    this.name = 'FieldPathNotFoundError';
    this.path = path.slice();
    this.missingSegment = missingSegment;
  }
}

/** The output selection named a field with no accessible resolver. */
export class UnknownOutputFieldError extends TypeError {
  constructor(readonly fieldName: unknown) {
    super(`Unknown POJO field "${String(fieldName)}"`);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'UnknownOutputFieldError';
  }
}
