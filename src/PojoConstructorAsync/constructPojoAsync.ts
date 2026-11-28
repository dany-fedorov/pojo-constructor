import type { PojoBuildArguments } from '../PojoConstructorSyncAndAsync/PojoBuildArguments';
import type { PojoConstructorAsyncProps } from './PojoConstructorAsyncProps';
import type { PojoConstructorAsyncOptions } from './PojoConstructorAsyncOptions';
import { PojoConstructorAsync } from './PojoConstructorAsync';
import type { PojoHost } from '../PojoConstructorSyncAndAsync/PojoHost';

/**
 * Wrapper for {@link PojoConstructorAsyncProps}.
 */
export async function constructPojoFromInstanceAsync<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
>(
  ctorProps: PojoConstructorAsyncProps<Pojo, CtorInput, M>,
  ...args: PojoBuildArguments<
    CtorInput,
    PojoConstructorAsyncOptions<Pojo, CtorInput, M>
  >
): Promise<PojoHost<Pojo, M>> {
  const ctor = new PojoConstructorAsync<Pojo, CtorInput, M>(ctorProps);
  return ctor.pojo(...args);
}

/**
 * Wrapper for {@link constructPojoFromInstance}.<br>
 * Instantiates `CTorPropsAsyncClass` passing `constructPojoInput` to constructor.
 */
export async function constructPojoAsync<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
>(
  CTorPropsAsyncClass: {
    new (input: CtorInput): PojoConstructorAsyncProps<Pojo, CtorInput, M>;
  },
  ...args: PojoBuildArguments<
    CtorInput,
    PojoConstructorAsyncOptions<Pojo, CtorInput, M>
  >
): Promise<PojoHost<Pojo, M>> {
  return constructPojoFromInstanceAsync<Pojo, CtorInput, M>(
    new CTorPropsAsyncClass(args[0] as CtorInput),
    ...args,
  );
}
