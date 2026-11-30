import { bindClassFieldResolvers } from '../PojoConstructorSyncAndAsync/getSortedKeysForPojoConstructorSyncAndAsyncProps';
import {
  toBuildRequest,
  type PojoBuildArguments,
  type PojoBuildRequestArguments,
} from '../PojoConstructorSyncAndAsync/PojoBuildArguments';
import type { PojoConstructorAsyncProps } from './PojoConstructorAsyncProps';
import type { PojoConstructorAsyncBoxedOptions } from './PojoConstructorAsyncOptions';
import { PojoConstructorAsync } from './PojoConstructorAsync';
import type { PojoBuildResult } from '../PojoConstructorSyncAndAsync/PojoHost';

/** @deprecated Pass the field map or instance to new PojoConstructorAsyncBoxed. */
export async function constructPojoFromInstanceAsync<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
>(
  ctorProps: PojoConstructorAsyncProps<Pojo, Input, Metadata>,
  ...args: PojoBuildArguments<
    Input,
    PojoConstructorAsyncBoxedOptions<Pojo, Input, Metadata>
  >
): Promise<PojoBuildResult<Partial<Pojo>, Metadata>> {
  const ctor = new PojoConstructorAsync<Pojo, Input, Metadata>(ctorProps);
  return ctor.buildAsync(...toBuildRequest(args));
}

/** @deprecated Use {@link buildPojoFromClassAsync}. */
export async function constructPojoAsync<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
>(
  CTorPropsAsyncClass: {
    new (input: Input): PojoConstructorAsyncProps<Pojo, Input, Metadata>;
  },
  ...args: PojoBuildArguments<
    Input,
    PojoConstructorAsyncBoxedOptions<Pojo, Input, Metadata>
  >
): Promise<PojoBuildResult<Partial<Pojo>, Metadata>> {
  return constructPojoFromInstanceAsync<Pojo, Input, Metadata>(
    new CTorPropsAsyncClass(args[0] as Input),
    ...args,
  );
}

/** Instantiates a boxed field class with the build input and runs the build. */
export async function buildPojoFromClassAsync<
  Output extends object,
  Input = undefined,
  Metadata = unknown,
>(
  FieldsClass: new (input: Input) => PojoConstructorAsyncProps<
    Output,
    Input,
    Metadata
  >,
  ...args: PojoBuildRequestArguments<
    Input,
    PojoConstructorAsyncBoxedOptions<Output, Input, Metadata>
  >
): Promise<PojoBuildResult<Partial<Output>, Metadata>> {
  const instance = new FieldsClass(args[0]?.input as Input);
  return new PojoConstructorAsync<Output, Input, Metadata>(
    bindClassFieldResolvers(instance),
  ).buildAsync(...args);
}
