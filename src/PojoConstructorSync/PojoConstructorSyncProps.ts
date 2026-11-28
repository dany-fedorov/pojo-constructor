import type { PojoConstructorPropMethodResult } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorSyncHelpersHost } from './PojoConstructorSyncHelpersHost';
import type { PojoConstructorSyncUnboxedHelpersHost } from './PojoConstructorSyncHelpersHost';

export type PojoConstructorSyncProxy<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? (input?: CtorInput) => PojoConstructorPropMethodResult<Pojo[K], M>
    : never;
};

export type PojoConstructorSyncUnboxedProxy<
  Pojo extends object,
  CtorInput = undefined,
> = {
  [K in keyof Pojo]: K extends string ? (input?: CtorInput) => Pojo[K] : never;
};

export type PojoConstructorSyncPropFn<
  Pojo extends object,
  V,
  CtorInput = undefined,
  M = unknown,
> = (
  input: CtorInput,
  helpers: PojoConstructorSyncHelpersHost<Pojo, CtorInput, M>,
) => PojoConstructorPropMethodResult<V, M>;

export type PojoConstructorSyncProps<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorSyncPropFn<Pojo, Pojo[K], CtorInput, M>
    : unknown;
} & ThisType<
  PojoConstructorSyncProps<Pojo, CtorInput, M> &
    PojoConstructorSyncProxy<Pojo, CtorInput, M>
>;

export type PojoConstructorSyncUnboxedPropFn<
  Pojo extends object,
  V,
  CtorInput = undefined,
> = (
  input: CtorInput,
  helpers: PojoConstructorSyncUnboxedHelpersHost<Pojo, CtorInput>,
) => V;

export type PojoConstructorSyncUnboxedProps<
  Pojo extends object,
  CtorInput = undefined,
> = {
  [K in keyof Pojo]: K extends string
    ? PojoConstructorSyncUnboxedPropFn<Pojo, Pojo[K], CtorInput>
    : unknown;
} & ThisType<
  PojoConstructorSyncUnboxedProps<Pojo, CtorInput> &
    PojoConstructorSyncUnboxedProxy<Pojo, CtorInput>
>;
