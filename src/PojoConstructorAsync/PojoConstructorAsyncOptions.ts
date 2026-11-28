import type { PojoConstructorSyncAndAsyncOptions } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncOptions';

export type PojoConstructorAsyncOptions<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> = PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>;
