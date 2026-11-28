import type { PojoConstructorSyncAndAsyncOptions } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncOptions';

export type PojoConstructorSyncOptions<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> = Omit<PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>, 'concurrency'>;
