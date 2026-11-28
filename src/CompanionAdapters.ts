import type { PojoAsyncResult } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';

/** The acquisition methods accepted from sas-box. */
export type SasBoxSource<Sync, Async = Sync> = {
  readonly sync?: (() => Sync) | undefined;
  readonly async: () => PromiseLike<Async>;
};

type SasBoxModes<Sync, Async> = {
  sync: () => Sync;
  async: () => Promise<Async>;
};

/** Adapts acquisition modes while preserving the original receiver and result. */
export function fromSasBox<Sync, Async = Sync>(
  source: SasBoxSource<Sync, Async> & { readonly sync: () => Sync },
): SasBoxModes<Sync, Async>;
export function fromSasBox<Async>(
  source: SasBoxSource<never, Async> & { readonly sync?: undefined },
): PojoAsyncResult<Async>;
export function fromSasBox<Sync, Async = Sync>(
  source: SasBoxSource<Sync, Async>,
): PojoAsyncResult<Async> | SasBoxModes<Sync, Async>;
export function fromSasBox<Sync, Async>(
  source: SasBoxSource<Sync, Async>,
): PojoAsyncResult<Async> | SasBoxModes<Sync, Async> {
  const sync = source.sync;
  const async = async () => source.async();
  return typeof sync === 'function'
    ? { sync: () => sync.call(source), async }
    : { async };
}

type Presence<T> =
  | { readonly present: false }
  | { readonly present: true; readonly value: T };

/** The snapshot structure supplied by val-box. */
export type ValBoxSnapshot<V, M> = {
  readonly value: Presence<V>;
  readonly metadata: Presence<M>;
  readonly alias: string | null;
};

/** Converts independent value and metadata presence. The snapshot alias is ignored. */
export function fromValBox<V, M>(
  snapshot: ValBoxSnapshot<V, M>,
  options: { requireValue: true },
): { value: V; metadata?: M };
export function fromValBox<V, M>(
  snapshot: ValBoxSnapshot<V, M>,
  options?: { requireValue?: boolean },
): { value?: V; metadata?: M };
export function fromValBox<V, M>(
  { value, metadata }: ValBoxSnapshot<V, M>,
  options?: { requireValue?: boolean },
): { value?: V; metadata?: M } {
  const result = metadata.present ? { metadata: metadata.value } : {};
  if (value.present) return { value: value.value, ...result };
  if (options?.requireValue) throw new Error('ValBox snapshot has no value');
  return result;
}
