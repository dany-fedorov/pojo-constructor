import type { FieldReadArguments } from '../PojoConstructorSyncAndAsync/PojoBuildArguments';
import type { PojoConstructorPropMethodResult } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorSyncHelpersHost } from './PojoConstructorSyncHelpersHost';
import type { PojoConstructorSyncUnboxedHelpersHost } from './PojoConstructorSyncHelpersHost';

export type PojoConstructorSyncProxy<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? (
        ...args: FieldReadArguments<Input>
      ) => PojoConstructorPropMethodResult<Pojo[K], Metadata>
    : never;
};

export type PojoConstructorSyncUnboxedProxy<
  Pojo extends object,
  Input = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? (...args: FieldReadArguments<Input>) => Pojo[K]
    : never;
};

export type PojoConstructorSyncPropFn<
  Pojo extends object,
  V,
  Input = undefined,
  Metadata = unknown,
> = (
  input: Input,
  helpers: PojoConstructorSyncHelpersHost<Pojo, Input, Metadata>,
) => PojoConstructorPropMethodResult<V, Metadata>;

export type PojoConstructorSyncProps<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorSyncPropFn<Pojo, Pojo[K], Input, Metadata>
    : unknown;
} & ThisType<
  PojoConstructorSyncProps<Pojo, Input, Metadata> &
    PojoConstructorSyncProxy<Pojo, Input, Metadata>
>;

export type PojoConstructorSyncUnboxedPropFn<
  Pojo extends object,
  V,
  Input = undefined,
> = (
  input: Input,
  helpers: PojoConstructorSyncUnboxedHelpersHost<Pojo, Input>,
) => V;

export type PojoConstructorSyncUnboxedProps<
  Pojo extends object,
  Input = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorSyncUnboxedPropFn<Pojo, Pojo[K], Input>
    : unknown;
} & ThisType<
  PojoConstructorSyncUnboxedProps<Pojo, Input> &
    PojoConstructorSyncUnboxedProxy<Pojo, Input>
>;
