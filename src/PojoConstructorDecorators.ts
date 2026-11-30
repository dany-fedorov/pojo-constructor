import { preserveDecoratedSyncCapability } from './PojoConstructorSyncAndAsync/liftedSyncField';
import { decoratePojoConstructorMethods } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProxiesHost';

type AnyFieldMethod = (...args: any[]) => unknown;
type FieldMethodKeys<Fields extends object> = {
  [Key in keyof Fields]-?: NonNullable<Fields[Key]> extends AnyFieldMethod
    ? Key
    : never;
}[keyof Fields] &
  string;

type FieldMethodAt<Fields extends object, Key extends keyof Fields> = Extract<
  Fields[Key],
  AnyFieldMethod
>;

/** Wraps a field method while preserving its parameter and result types. */
export type FieldMethodDecorator<Fields extends object> = <
  Key extends FieldMethodKeys<Fields>,
>(
  fields: Fields,
  fieldName: Key,
) => (
  this: ThisParameterType<FieldMethodAt<Fields, Key>>,
  ...args: Parameters<FieldMethodAt<Fields, Key>>
) => ReturnType<FieldMethodAt<Fields, Key>>;

export type FieldResolverDecorators<Fields extends object> = {
  [Key in FieldMethodKeys<Fields>]?: (
    resolve: FieldMethodAt<Fields, Key>,
    fieldName: Key,
  ) => FieldMethodAt<Fields, Key>;
};

/** Wraps named field resolvers with decorators checked against each field. */
export function decorateFieldResolvers<Fields extends object>(
  fields: Fields,
  decorators: FieldResolverDecorators<Fields>,
): Fields;
export function decorateFieldResolvers<Fields extends object>(
  decorators: FieldResolverDecorators<Fields>,
): (fields: Fields) => Fields;
export function decorateFieldResolvers<Fields extends object>(
  fieldsOrDecorators: Fields | FieldResolverDecorators<Fields>,
  decorators?: FieldResolverDecorators<Fields>,
): Fields | ((fields: Fields) => Fields) {
  function apply(
    fields: Fields,
    decorators: FieldResolverDecorators<Fields>,
  ): Fields {
    return decoratePojoConstructorMethods(fields, (_, key, resolve) => {
      if (!Object.prototype.hasOwnProperty.call(decorators, key))
        return resolve;
      const decorate = Reflect.get(decorators, key) as unknown as
        | ((resolve: AnyFieldMethod, fieldName: string) => AnyFieldMethod)
        | undefined;
      const wrapped = decorate?.(resolve, key) ?? resolve;
      return decorate
        ? preserveDecoratedSyncCapability(resolve, wrapped, decorate, key)
        : wrapped;
    }) as Fields;
  }

  return decorators === undefined
    ? (fields) =>
        apply(fields, fieldsOrDecorators as FieldResolverDecorators<Fields>)
    : apply(fieldsOrDecorators as Fields, decorators);
}

export class PojoConstructorDecorators {
  /** @deprecated Use {@link decorateFieldResolvers}. */
  static props<Fields extends object>(
    decorate: FieldMethodDecorator<Fields>,
  ): (fields: Fields) => Fields {
    return (fields) =>
      decoratePojoConstructorMethods(
        fields,
        (target, key) =>
          decorate(
            target,
            key as unknown as FieldMethodKeys<Fields>,
          ) as AnyFieldMethod,
      ) as Fields;
  }
}
