import type { FieldReadArguments } from '../PojoConstructorSyncAndAsync/PojoBuildArguments';
import type { PojoConstructorPropMethodResult } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorAsyncHelpersHost } from './PojoConstructorAsyncHelpersHost';
import type { PojoConstructorAsyncUnboxedHelpersHost } from './PojoConstructorAsyncHelpersHost';

export type PojoConstructorAsyncProxy<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? (
        ...args: FieldReadArguments<Input>
      ) => Promise<PojoConstructorPropMethodResult<Pojo[K], Metadata>>
    : never;
};

export type PojoConstructorAsyncUnboxedProxy<
  Pojo extends object,
  Input = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? (...args: FieldReadArguments<Input>) => Promise<Awaited<Pojo[K]>>
    : never;
};

export type PojoConstructorAsyncPropFn<
  Pojo extends object,
  V,
  Input = undefined,
  Metadata = unknown,
> = (
  input: Input,
  helpers: PojoConstructorAsyncHelpersHost<Pojo, Input, Metadata>,
) => Promise<PojoConstructorPropMethodResult<V, Metadata>>;

export type PojoConstructorAsyncProps<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorAsyncPropFn<Pojo, Pojo[K], Input, Metadata>
    : unknown;
} & ThisType<
  PojoConstructorAsyncProps<Pojo, Input, Metadata> &
    PojoConstructorAsyncProxy<Pojo, Input, Metadata>
>;

export type PojoConstructorAsyncUnboxedPropFn<
  Pojo extends object,
  V,
  Input = undefined,
> = (
  input: Input,
  helpers: PojoConstructorAsyncUnboxedHelpersHost<Pojo, Input>,
) => Promise<V> | Promise<Awaited<V>>;

export type PojoConstructorAsyncUnboxedProps<
  Pojo extends object,
  Input = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorAsyncUnboxedPropFn<Pojo, Pojo[K], Input>
    : unknown;
} & ThisType<
  PojoConstructorAsyncUnboxedProps<Pojo, Input> &
    PojoConstructorAsyncUnboxedProxy<Pojo, Input>
>;
