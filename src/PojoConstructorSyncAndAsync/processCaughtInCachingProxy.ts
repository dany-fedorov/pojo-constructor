import {
  PojoConstructorNonErrorCaughtWrapperError,
  PojoKeyProcessingStage,
} from './errors';

export type FailurePath = { key: string; stage: PojoKeyProcessingStage }[];
export type ReportFailure = (error: unknown, path: FailurePath) => void;

export function writeLegacyFailurePath(error: Error, path: FailurePath): void {
  try {
    Reflect.set(error, 'pojoConstructorStack', path);
  } catch {
    // Custom setters and frozen errors must not replace the original failure.
  }
}

export const processCaughtInCachingProxy = (
  caught: unknown,
  entry: FailurePath[number],
  dependencyPath?: FailurePath,
  report?: ReportFailure,
): Error => {
  const error =
    caught instanceof Error
      ? caught
      : new PojoConstructorNonErrorCaughtWrapperError(caught, entry);
  const path = [entry, ...(dependencyPath ?? [])];
  // The callback also carries paths for errors that do not allow new properties.
  report?.(error, path);
  writeLegacyFailurePath(error, path);
  return error;
};
