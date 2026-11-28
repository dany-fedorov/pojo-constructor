import type { PojoBuildArguments } from './PojoBuildArguments';
import type {
  PojoConstructorSyncAndAsyncProps,
  PojoSyncAndAsyncResult,
} from './PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorSyncAndAsyncOptions } from './PojoConstructorSyncAndAsyncOptions';
import { PojoConstructorSyncAndAsync } from './PojoConstructorSyncAndAsync';
import type { PojoHost } from './PojoHost';

/**
 * Wrapper for {@link PojoConstructorSyncAndAsync}.
 */
export function constructPojoFromInstance<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
>(
  ctorProps: PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M>,
  ...args: PojoBuildArguments<
    CtorInput,
    PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>
  >
): PojoSyncAndAsyncResult<PojoHost<Pojo, M>> {
  const ctor = new PojoConstructorSyncAndAsync<Pojo, CtorInput, M>(ctorProps);
  return ctor.pojo(...args);
}

/**
 * Wrapper for {@link constructPojoFromInstance}.<br>
 * Instantiates `CTorPropsClass` passing `constructPojoInput` to constructor.
 */
export function constructPojoSyncAndAsync<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
>(
  CTorPropsClass: {
    new (input: CtorInput): PojoConstructorSyncAndAsyncProps<
      Pojo,
      CtorInput,
      M
    >;
  },
  ...args: PojoBuildArguments<
    CtorInput,
    PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>
  >
): PojoSyncAndAsyncResult<PojoHost<Pojo, M>> {
  return constructPojoFromInstance<Pojo, CtorInput, M>(
    new CTorPropsClass(args[0] as CtorInput),
    ...args,
  );
}
