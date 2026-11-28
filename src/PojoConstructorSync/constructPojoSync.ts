import type { PojoBuildArguments } from '../PojoConstructorSyncAndAsync/PojoBuildArguments';
import type { PojoConstructorSyncProps } from './PojoConstructorSyncProps';
import type { PojoConstructorSyncOptions } from './PojoConstructorSyncOptions';
import { PojoConstructorSync } from './PojoConstructorSync';
import type { PojoHost } from '../PojoConstructorSyncAndAsync/PojoHost';

/**
 * Wrapper for {@link PojoConstructorSync}.
 */
export function constructPojoFromInstanceSync<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
>(
  ctorProps: PojoConstructorSyncProps<Pojo, CtorInput, M>,
  ...args: PojoBuildArguments<
    CtorInput,
    PojoConstructorSyncOptions<Pojo, CtorInput, M>
  >
): PojoHost<Pojo, M> {
  const ctor = new PojoConstructorSync<Pojo, CtorInput, M>(ctorProps);
  return ctor.pojo(...args);
}

/**
 * Wrapper for {@link constructPojoFromInstance}.<br>
 * Instantiates `CTorPropsSyncClass` passing `constructPojoInput` to constructor.
 */
export function constructPojoSync<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
>(
  CTorPropsSyncClass: {
    new (input: CtorInput): PojoConstructorSyncProps<Pojo, CtorInput, M>;
  },
  ...args: PojoBuildArguments<
    CtorInput,
    PojoConstructorSyncOptions<Pojo, CtorInput, M>
  >
): PojoHost<Pojo, M> {
  return constructPojoFromInstanceSync<Pojo, CtorInput, M>(
    new CTorPropsSyncClass(args[0] as CtorInput),
    ...args,
  );
}
