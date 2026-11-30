import { bindClassFieldResolvers } from './getSortedKeysForPojoConstructorSyncAndAsyncProps';
import type { PreparedPojoBuild } from './PreparedPojoBuild';
import {
  toBuildRequest,
  type PojoBuildArguments,
  type PojoBuildRequestArguments,
} from './PojoBuildArguments';
import type {
  PojoConstructorSyncAndAsyncProps,
  PojoSyncAndAsyncResult,
} from './PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorSyncAndAsyncBoxedOptions } from './PojoConstructorSyncAndAsyncOptions';
import { PojoConstructorSyncAndAsync } from './PojoConstructorSyncAndAsync';
import type { PojoBuildResult } from './PojoHost';

/** @deprecated Pass the field map or instance to new PojoConstructorSyncAndAsyncBoxed. */
export function constructPojoFromInstance<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
>(
  ctorProps: PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>,
  ...args: PojoBuildArguments<
    Input,
    PojoConstructorSyncAndAsyncBoxedOptions<Pojo, Input, Metadata>
  >
): PojoSyncAndAsyncResult<PojoBuildResult<Partial<Pojo>, Metadata>> {
  const ctor = new PojoConstructorSyncAndAsync<Pojo, Input, Metadata>(
    ctorProps,
  );
  return ctor.prepareBuild(...toBuildRequest(args));
}

/** @deprecated Use {@link preparePojoBuildFromClass}. */
export function constructPojoSyncAndAsync<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
>(
  CTorPropsClass: {
    new (input: Input): PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>;
  },
  ...args: PojoBuildArguments<
    Input,
    PojoConstructorSyncAndAsyncBoxedOptions<Pojo, Input, Metadata>
  >
): PojoSyncAndAsyncResult<PojoBuildResult<Partial<Pojo>, Metadata>> {
  return constructPojoFromInstance<Pojo, Input, Metadata>(
    new CTorPropsClass(args[0] as Input),
    ...args,
  );
}

/** Instantiates a boxed field class with the build input and prepares the build. */
export function preparePojoBuildFromClass<
  Output extends object,
  Input = undefined,
  Metadata = unknown,
>(
  FieldsClass: new (input: Input) => PojoConstructorSyncAndAsyncProps<
    Output,
    Input,
    Metadata
  >,
  ...args: PojoBuildRequestArguments<
    Input,
    PojoConstructorSyncAndAsyncBoxedOptions<Output, Input, Metadata>
  >
): PreparedPojoBuild<PojoBuildResult<Partial<Output>, Metadata>> {
  const instance = new FieldsClass(args[0]?.input as Input);
  return new PojoConstructorSyncAndAsync<Output, Input, Metadata>(
    bindClassFieldResolvers(instance),
  ).prepareBuild(...args);
}
