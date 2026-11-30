/** Distinguishes a lifted sync acquisition from an independent async one. */
export const usesSyncFallback = Symbol('usesSyncFallback');

export function withSyncFallback<Result>(sync: () => Result) {
  return { sync, async: async () => sync(), [usesSyncFallback]: true };
}
