import type { PojoConstructorPropMethodResult } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorAsyncHelpersHost } from './PojoConstructorAsyncHelpersHost';
import type { PojoConstructorAsyncUnboxedHelpersHost } from './PojoConstructorAsyncHelpersHost';

export type PojoConstructorAsyncProxy<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? (
        input?: CtorInput,
      ) => Promise<PojoConstructorPropMethodResult<Pojo[K], M>>
    : never;
};

export type PojoConstructorAsyncUnboxedProxy<
  Pojo extends object,
  CtorInput = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? (input?: CtorInput) => Promise<Pojo[K]>
    : never;
};

export type PojoConstructorAsyncPropFn<
  Pojo extends object,
  V,
  CtorInput = undefined,
  M = unknown,
> = (
  input: CtorInput,
  helpers: PojoConstructorAsyncHelpersHost<Pojo, CtorInput, M>,
) => Promise<PojoConstructorPropMethodResult<V, M>>;

export type PojoConstructorAsyncProps<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorAsyncPropFn<Pojo, Pojo[K], CtorInput, M>
    : unknown;
} & ThisType<
  PojoConstructorAsyncProps<Pojo, CtorInput, M> &
    PojoConstructorAsyncProxy<Pojo, CtorInput, M>
>;

export type PojoConstructorAsyncUnboxedPropFn<
  Pojo extends object,
  V,
  CtorInput = undefined,
> = (
  input: CtorInput,
  helpers: PojoConstructorAsyncUnboxedHelpersHost<Pojo, CtorInput>,
) => Promise<V>;

export type PojoConstructorAsyncUnboxedProps<
  Pojo extends object,
  CtorInput = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorAsyncUnboxedPropFn<Pojo, Pojo[K], CtorInput>
    : unknown;
} & ThisType<
  PojoConstructorAsyncUnboxedProps<Pojo, CtorInput> &
    PojoConstructorAsyncUnboxedProxy<Pojo, CtorInput>
>;
