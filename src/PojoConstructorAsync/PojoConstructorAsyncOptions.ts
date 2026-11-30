import type {
  PojoConstructorAsyncProps,
  PojoConstructorAsyncUnboxedProps,
} from './PojoConstructorAsyncProps';
import type { PojoConstructorSyncAndAsyncOptions } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncOptions';

type AsyncOptionsFor<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
  Fields extends object = PojoConstructorAsyncProps<Pojo, Input, Metadata>,
> = Omit<
  PojoConstructorSyncAndAsyncOptions<Pojo, Input, Metadata, Fields>,
  'onFieldErrorSync'
>;

export type PojoConstructorAsyncBoxedOptions<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = AsyncOptionsFor<Pojo, Input, Metadata>;

export type PojoConstructorAsyncPlainOptions<
  Pojo extends object,
  Input = undefined,
> = AsyncOptionsFor<
  Pojo,
  Input,
  unknown,
  PojoConstructorAsyncUnboxedProps<Pojo, Input>
>;

/** @deprecated Use the corresponding BoxedOptions or PlainOptions type. */
export type PojoConstructorAsyncOptions<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
  Fields extends object = PojoConstructorAsyncProps<Pojo, Input, Metadata>,
> = AsyncOptionsFor<Pojo, Input, Metadata, Fields>;
