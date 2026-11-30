import type {
  PojoConstructorSyncProps,
  PojoConstructorSyncUnboxedProps,
} from './PojoConstructorSyncProps';
import type { PojoConstructorSyncAndAsyncOptions } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncOptions';

type SyncOptionsFor<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
  Fields extends object = PojoConstructorSyncProps<Pojo, Input, Metadata>,
> = Omit<
  PojoConstructorSyncAndAsyncOptions<Pojo, Input, Metadata, Fields>,
  'concurrency' | 'onFieldErrorAsync'
>;

export type PojoConstructorSyncBoxedOptions<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = SyncOptionsFor<Pojo, Input, Metadata>;

export type PojoConstructorSyncPlainOptions<
  Pojo extends object,
  Input = undefined,
> = SyncOptionsFor<
  Pojo,
  Input,
  unknown,
  PojoConstructorSyncUnboxedProps<Pojo, Input>
>;

/** @deprecated Use the corresponding BoxedOptions or PlainOptions type. */
export type PojoConstructorSyncOptions<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
  Fields extends object = PojoConstructorSyncProps<Pojo, Input, Metadata>,
> = SyncOptionsFor<Pojo, Input, Metadata, Fields>;
