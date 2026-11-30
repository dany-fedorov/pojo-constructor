import type {
  PojoConstructorSyncAndAsyncUnboxedProps as SyncAndAsyncPlainFields,
  PojoConstructorSyncAndAsyncUnboxedPropFn as SyncAndAsyncPlainResolver,
  PojoConstructorSyncAndAsyncUnboxedProxy as SyncAndAsyncPlainReads,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import type {
  PojoConstructorAsyncUnboxedProps as AsyncPlainFields,
  PojoConstructorAsyncUnboxedPropFn as AsyncPlainResolver,
  PojoConstructorAsyncUnboxedProxy as AsyncPlainReads,
} from './PojoConstructorAsync/PojoConstructorAsyncProps';
import type {
  PojoConstructorSyncUnboxedProps as SyncPlainFields,
  PojoConstructorSyncUnboxedPropFn as SyncPlainResolver,
  PojoConstructorSyncUnboxedProxy as SyncPlainReads,
} from './PojoConstructorSync/PojoConstructorSyncProps';
export {
  PojoConstructorSyncAndAsync as PojoConstructorSyncAndAsyncBoxed,
  PCSAS,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
export type {
  FieldAcquisition,
  PojoAsyncResult,
  PojoConstructorResult,
  PojoConstructorPropMethodResult,
  PojoFieldMetadata,
  PojoFieldResult,
  PojoKeyProcessingStage,
  PojoMetadata,
  PojoSyncAndAsyncResult,
  PojoSyncOrAsyncResult,
  PojoSyncResult,
  PojoConstructorSyncAndAsyncFieldReads,
  PojoConstructorSyncAndAsyncUnboxedFieldReads,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
export * from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncOptions';
export {
  PojoConstructorSyncAndAsyncHelpersHost as PojoConstructorSyncAndAsyncBoxedHelpersHost,
  PojoConstructorSyncAndAsyncUnboxedHelpersHost,
  PojoConstructorSyncAndAsyncHelpersHostBase as PojoConstructorSyncAndAsyncBoxedHelpersHostBase,
  PojoConstructorSyncAndAsyncUnboxedHelpersHostBase,
  PojoConstructorSyncAndAsyncHelpersHostForKey as PojoConstructorSyncAndAsyncBoxedHelpersHostForKey,
  PojoConstructorSyncAndAsyncUnboxedHelpersHostForKey,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncHelpersHost';
export * from './PojoConstructorSyncAndAsync/constructPojoSyncAndAsync';
export {
  PojoConstructorAsync as PojoConstructorAsyncBoxed,
  PCAS,
} from './PojoConstructorAsync/PojoConstructorAsync';
export type {
  PojoConstructorAsyncProps as PojoConstructorAsyncBoxedProps,
  PojoConstructorAsyncUnboxedProps,
  PojoConstructorAsyncPropFn as PojoConstructorAsyncBoxedPropFn,
  PojoConstructorAsyncUnboxedPropFn,
  PojoConstructorAsyncProxy as PojoConstructorAsyncBoxedProxy,
  PojoConstructorAsyncUnboxedProxy,
} from './PojoConstructorAsync/PojoConstructorAsyncProps';
export * from './PojoConstructorAsync/PojoConstructorAsyncOptions';
export {
  PojoConstructorAsyncHelpersHost as PojoConstructorAsyncBoxedHelpersHost,
  PojoConstructorAsyncUnboxedHelpersHost,
} from './PojoConstructorAsync/PojoConstructorAsyncHelpersHost';
export * from './PojoConstructorAsync/constructPojoAsync';
export {
  PojoConstructorSync as PojoConstructorSyncBoxed,
  PCS,
} from './PojoConstructorSync/PojoConstructorSync';
export * from './PojoConstructorSync/PojoConstructorSyncOptions';
export type {
  PojoConstructorSyncProps as PojoConstructorSyncBoxedProps,
  PojoConstructorSyncUnboxedProps,
  PojoConstructorSyncPropFn as PojoConstructorSyncBoxedPropFn,
  PojoConstructorSyncUnboxedPropFn,
  PojoConstructorSyncProxy as PojoConstructorSyncBoxedProxy,
  PojoConstructorSyncUnboxedProxy,
} from './PojoConstructorSync/PojoConstructorSyncProps';
export {
  PojoConstructorSyncHelpersHost as PojoConstructorSyncBoxedHelpersHost,
  PojoConstructorSyncUnboxedHelpersHost,
} from './PojoConstructorSync/PojoConstructorSyncHelpersHost';
export * from './PojoConstructorSync/constructPojoSync';
export * from './PojoConstructorAdapters';
export * from './PojoConstructorDecorators';
export type {
  PojoConstructorSyncAndAsyncProps as PojoConstructorSyncAndAsyncBoxedProps,
  PojoConstructorSyncAndAsyncUnboxedProps,
  PojoConstructorSyncAndAsyncPropFn as PojoConstructorSyncAndAsyncBoxedPropFn,
  PojoConstructorSyncAndAsyncUnboxedPropFn,
  PojoConstructorSyncAndAsyncProxy as PojoConstructorSyncAndAsyncBoxedProxy,
  PojoConstructorSyncAndAsyncUnboxedProxy,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
export * from './UnboxedConstructors';
/** @deprecated Use PojoConstructorSyncPlain. */
export { PojoConstructorSyncPlain as PojoConstructorSync } from './UnboxedConstructors';
/** @deprecated Use PojoConstructorAsyncPlain. */
export { PojoConstructorAsyncPlain as PojoConstructorAsync } from './UnboxedConstructors';
/** @deprecated Use PojoConstructorSyncAndAsyncPlain. */
export { PojoConstructorSyncAndAsyncPlain as PojoConstructorSyncAndAsync } from './UnboxedConstructors';
export {
  PojoBuildResult,
  PojoHost,
  requireOutputFields,
  type FieldInspection,
  type FieldPresence,
  type OutputWithFields,
  type PojoHostProp,
  type PojoPathMetadata,
} from './PojoConstructorSyncAndAsync/PojoHost';
export type {
  PojoPath,
  PojoPathValue,
} from './PojoConstructorSyncAndAsync/PojoPath';
export type {
  FieldReadArguments,
  PojoBuildArguments,
  PojoBuildRequest,
  PojoBuildRequestArguments,
} from './PojoConstructorSyncAndAsync/PojoBuildArguments';
export * from './definePojo';
export * from './CompanionAdapters';
export {
  AsyncPlainThenableError,
  FieldDependencyCycleError,
  FieldPathNotFoundError,
  FieldResolutionError,
  FieldValueRequiredError,
  UnknownOutputFieldError,
  getFieldFailure,
  PojoConstructorCannotAsyncResolveError,
  PojoConstructorCannotSyncResolveError,
  PojoConstructorError,
  PojoConstructorNonErrorCaughtWrapperError,
  type FieldFailureContext,
  type FieldFailureStage,
} from './PojoConstructorSyncAndAsync/errors';

export type {
  PojoConstructorSyncAndAsyncProps as PojoConstructorSyncAndAsyncBoxedFields,
  PojoConstructorSyncAndAsyncUnboxedProps as PojoConstructorSyncAndAsyncPlainFields,
  PojoConstructorSyncAndAsyncPropFn as PojoConstructorSyncAndAsyncBoxedFieldResolver,
  PojoConstructorSyncAndAsyncUnboxedPropFn as PojoConstructorSyncAndAsyncPlainFieldResolver,
  PojoConstructorSyncAndAsyncFieldReads as PojoConstructorSyncAndAsyncBoxedFieldReads,
  PojoConstructorSyncAndAsyncUnboxedFieldReads as PojoConstructorSyncAndAsyncPlainFieldReads,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
export type {
  PojoConstructorSyncAndAsyncHelpersHost as PojoConstructorSyncAndAsyncBoxedFieldContext,
  PojoConstructorSyncAndAsyncUnboxedHelpersHost as PojoConstructorSyncAndAsyncPlainFieldContext,
} from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncHelpersHost';

export type {
  PojoConstructorSyncProps as PojoConstructorSyncBoxedFields,
  PojoConstructorSyncUnboxedProps as PojoConstructorSyncPlainFields,
  PojoConstructorSyncPropFn as PojoConstructorSyncBoxedFieldResolver,
  PojoConstructorSyncUnboxedPropFn as PojoConstructorSyncPlainFieldResolver,
  PojoConstructorSyncProxy as PojoConstructorSyncBoxedFieldReads,
  PojoConstructorSyncUnboxedProxy as PojoConstructorSyncPlainFieldReads,
} from './PojoConstructorSync/PojoConstructorSyncProps';
export type {
  PojoConstructorSyncHelpersHost as PojoConstructorSyncBoxedFieldContext,
  PojoConstructorSyncUnboxedHelpersHost as PojoConstructorSyncPlainFieldContext,
} from './PojoConstructorSync/PojoConstructorSyncHelpersHost';

export type {
  PojoConstructorAsyncProps as PojoConstructorAsyncBoxedFields,
  PojoConstructorAsyncUnboxedProps as PojoConstructorAsyncPlainFields,
  PojoConstructorAsyncPropFn as PojoConstructorAsyncBoxedFieldResolver,
  PojoConstructorAsyncUnboxedPropFn as PojoConstructorAsyncPlainFieldResolver,
  PojoConstructorAsyncProxy as PojoConstructorAsyncBoxedFieldReads,
  PojoConstructorAsyncUnboxedProxy as PojoConstructorAsyncPlainFieldReads,
} from './PojoConstructorAsync/PojoConstructorAsyncProps';
export type {
  PojoConstructorAsyncHelpersHost as PojoConstructorAsyncBoxedFieldContext,
  PojoConstructorAsyncUnboxedHelpersHost as PojoConstructorAsyncPlainFieldContext,
} from './PojoConstructorAsync/PojoConstructorAsyncHelpersHost';
export * from './FieldAcquisition';
export type { PreparedPojoBuild } from './PojoConstructorSyncAndAsync/PreparedPojoBuild';

/** @deprecated Use PojoConstructorSyncPlainFields. */
export type PojoConstructorSyncProps<
  Pojo extends object,
  Input = undefined,
> = SyncPlainFields<Pojo, Input>;
/** @deprecated Use PojoConstructorSyncPlainFieldResolver. */
export type PojoConstructorSyncPropFn<
  Pojo extends object,
  Value,
  Input = undefined,
> = SyncPlainResolver<Pojo, Value, Input>;
/** @deprecated Use PojoConstructorSyncPlainFieldReads. */
export type PojoConstructorSyncProxy<
  Pojo extends object,
  Input = undefined,
> = SyncPlainReads<Pojo, Input>;
/** @deprecated Use PojoConstructorSyncPlainFieldContext. */
export { PojoConstructorSyncUnboxedHelpersHost as PojoConstructorSyncHelpersHost } from './PojoConstructorSync/PojoConstructorSyncHelpersHost';
/** @deprecated Use PojoConstructorAsyncPlainFields. */
export type PojoConstructorAsyncProps<
  Pojo extends object,
  Input = undefined,
> = AsyncPlainFields<Pojo, Input>;
/** @deprecated Use PojoConstructorAsyncPlainFieldResolver. */
export type PojoConstructorAsyncPropFn<
  Pojo extends object,
  Value,
  Input = undefined,
> = AsyncPlainResolver<Pojo, Value, Input>;
/** @deprecated Use PojoConstructorAsyncPlainFieldReads. */
export type PojoConstructorAsyncProxy<
  Pojo extends object,
  Input = undefined,
> = AsyncPlainReads<Pojo, Input>;
/** @deprecated Use PojoConstructorAsyncPlainFieldContext. */
export { PojoConstructorAsyncUnboxedHelpersHost as PojoConstructorAsyncHelpersHost } from './PojoConstructorAsync/PojoConstructorAsyncHelpersHost';
/** @deprecated Use PojoConstructorSyncAndAsyncPlainFields. */
export type PojoConstructorSyncAndAsyncProps<
  Pojo extends object,
  Input = undefined,
> = SyncAndAsyncPlainFields<Pojo, Input>;
/** @deprecated Use PojoConstructorSyncAndAsyncPlainFieldResolver. */
export type PojoConstructorSyncAndAsyncPropFn<
  Pojo extends object,
  Value,
  Input = undefined,
> = SyncAndAsyncPlainResolver<Pojo, Value, Input>;
/** @deprecated Use PojoConstructorSyncAndAsyncPlainFieldReads. */
export type PojoConstructorSyncAndAsyncProxy<
  Pojo extends object,
  Input = undefined,
> = SyncAndAsyncPlainReads<Pojo, Input>;
/** @deprecated Use PojoConstructorSyncAndAsyncPlainFieldContext. */
export { PojoConstructorSyncAndAsyncUnboxedHelpersHost as PojoConstructorSyncAndAsyncHelpersHost } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncHelpersHost';
/** @deprecated Use PojoConstructorSyncAndAsyncUnboxedHelpersHostBase. */
export { PojoConstructorSyncAndAsyncUnboxedHelpersHostBase as PojoConstructorSyncAndAsyncHelpersHostBase } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncHelpersHost';
/** @deprecated Use PojoConstructorSyncAndAsyncUnboxedHelpersHostForKey. */
export { PojoConstructorSyncAndAsyncUnboxedHelpersHostForKey as PojoConstructorSyncAndAsyncHelpersHostForKey } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncHelpersHost';
