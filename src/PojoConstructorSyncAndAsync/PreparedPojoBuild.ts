/** A build with caches shared across calls. */
export type PreparedPojoBuild<Result, AsyncResult = Result> = {
  buildSync(): Result;
  buildAsync(): Promise<AsyncResult>;
  /** @deprecated Use buildSync. */
  sync(): Result;
  /** @deprecated Use buildAsync. */
  async(): Promise<AsyncResult>;
};

export function preparedPojoBuild<Result, AsyncResult>(
  buildSync: () => Result,
  buildAsync: () => Promise<AsyncResult>,
): PreparedPojoBuild<Result, AsyncResult> {
  return { buildSync, buildAsync, sync: buildSync, async: buildAsync };
}
