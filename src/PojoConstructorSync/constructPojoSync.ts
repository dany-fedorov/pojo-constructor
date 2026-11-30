import { bindClassFieldResolvers } from '../PojoConstructorSyncAndAsync/getSortedKeysForPojoConstructorSyncAndAsyncProps';
import {
  toBuildRequest,
  type PojoBuildArguments,
  type PojoBuildRequestArguments,
} from '../PojoConstructorSyncAndAsync/PojoBuildArguments';
import type { PojoConstructorSyncProps } from './PojoConstructorSyncProps';
import type { PojoConstructorSyncBoxedOptions } from './PojoConstructorSyncOptions';
import { PojoConstructorSync } from './PojoConstructorSync';
import type { PojoBuildResult } from '../PojoConstructorSyncAndAsync/PojoHost';

/** @deprecated Pass the field map or instance to new PojoConstructorSyncBoxed. */
export function constructPojoFromInstanceSync<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
>(
  ctorProps: PojoConstructorSyncProps<Pojo, Input, Metadata>,
  ...args: PojoBuildArguments<
    Input,
    PojoConstructorSyncBoxedOptions<Pojo, Input, Metadata>
  >
): PojoBuildResult<Partial<Pojo>, Metadata> {
  const ctor = new PojoConstructorSync<Pojo, Input, Metadata>(ctorProps);
  return ctor.buildSync(...toBuildRequest(args));
}

/** @deprecated Use {@link buildPojoFromClassSync}. */
export function constructPojoSync<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
>(
  CTorPropsSyncClass: {
    new (input: Input): PojoConstructorSyncProps<Pojo, Input, Metadata>;
  },
  ...args: PojoBuildArguments<
    Input,
    PojoConstructorSyncBoxedOptions<Pojo, Input, Metadata>
  >
): PojoBuildResult<Partial<Pojo>, Metadata> {
  return constructPojoFromInstanceSync<Pojo, Input, Metadata>(
    new CTorPropsSyncClass(args[0] as Input),
    ...args,
  );
}

/** Instantiates a boxed field class with the build input and runs the build. */
export function buildPojoFromClassSync<
  Output extends object,
  Input = undefined,
  Metadata = unknown,
>(
  FieldsClass: new (input: Input) => PojoConstructorSyncProps<
    Output,
    Input,
    Metadata
  >,
  ...args: PojoBuildRequestArguments<
    Input,
    PojoConstructorSyncBoxedOptions<Output, Input, Metadata>
  >
): PojoBuildResult<Partial<Output>, Metadata> {
  const instance = new FieldsClass(args[0]?.input as Input);
  return new PojoConstructorSync<Output, Input, Metadata>(
    bindClassFieldResolvers(instance),
  ).buildSync(...args);
}
