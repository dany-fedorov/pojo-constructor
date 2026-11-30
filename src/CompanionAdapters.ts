import { PojoConstructorError } from './PojoConstructorSyncAndAsync/errors';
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

/**
 * Adapts supplied SAS Box operations and preserves their receiver.
 * Acquires lazily. The sync result is returned verbatim, even if it is a promise.
 */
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
export type ValBoxSnapshot<V, Metadata> = {
  readonly value: Presence<V>;
  readonly metadata: Presence<Metadata>;
  readonly alias: string | null;
};

/** A required snapshot value was absent. */
export class ValBoxSnapshotEmptyError extends PojoConstructorError {
  constructor() {
    super('ValBox snapshot has no value');
    this.name = 'ValBoxSnapshotEmptyError';
  }
}

type SnapshotChannel<Key extends string, Channel> = [Channel] extends [
  { readonly present: true; readonly value: infer Value },
]
  ? Record<Key, Value>
  : Partial<
      Record<
        Key,
        Extract<Channel, { present: true }> extends infer Present
          ? Present extends { value: infer Value }
            ? Value
            : never
          : never
      >
    >;

/** Converts independent value and metadata presence. The snapshot alias is ignored. */
export function fromValBoxSnapshot<
  Snapshot extends ValBoxSnapshot<unknown, unknown>,
>(
  snapshot: Snapshot,
  options?: { requireValue?: false },
): SnapshotChannel<'value', Snapshot['value']> &
  SnapshotChannel<'metadata', Snapshot['metadata']>;
export function fromValBoxSnapshot<V, Metadata>(
  snapshot: ValBoxSnapshot<V, Metadata>,
  options: { requireValue: true },
): { value: V; metadata?: Metadata };
export function fromValBoxSnapshot<V, Metadata>(
  snapshot: ValBoxSnapshot<V, Metadata>,
  options?: { requireValue?: boolean },
): { value?: V; metadata?: Metadata };
export function fromValBoxSnapshot<V, Metadata>(
  { value, metadata }: ValBoxSnapshot<V, Metadata>,
  options?: { requireValue?: boolean },
): { value?: V; metadata?: Metadata } {
  const result = metadata.present ? { metadata: metadata.value } : {};
  if (value.present) return { value: value.value, ...result };
  if (options?.requireValue) throw new ValBoxSnapshotEmptyError();
  return result;
}

/** @deprecated Use fromValBoxSnapshot. */
export const fromValBox = fromValBoxSnapshot;
