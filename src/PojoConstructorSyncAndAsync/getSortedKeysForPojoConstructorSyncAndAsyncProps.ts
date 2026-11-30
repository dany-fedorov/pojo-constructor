import { UnknownOutputFieldError } from './errors';
import type { PojoConstructorSyncAndAsyncProps } from './PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorSyncAndAsyncOptions } from './PojoConstructorSyncAndAsyncOptions';

const OBJ_DEFAULT_PROTOTYPE = Object.getPrototypeOf({});

export function assertKnownOutputField(
  fields: object,
  fieldName: unknown,
  inherited: boolean,
): void {
  if (typeof fieldName === 'string') {
    let current: object | null = fields;
    while (current && current !== OBJ_DEFAULT_PROTOTYPE) {
      if (Object.prototype.hasOwnProperty.call(current, fieldName)) {
        if (typeof Reflect.get(fields, fieldName) === 'function') return;
        break;
      }
      current = inherited ? Object.getPrototypeOf(current) : null;
    }
  }
  throw new UnknownOutputFieldError(fieldName);
}

function extractMethodKeysForPojoConstructorInstance(
  ctorProps: object,
): string[] {
  const names = new Set<string>();
  for (
    let current: object | null = ctorProps;
    current && current !== OBJ_DEFAULT_PROTOTYPE;
    current = Object.getPrototypeOf(current)
  ) {
    for (const name of Object.getOwnPropertyNames(current)) {
      if (name !== 'constructor' || current === ctorProps) {
        names.add(name);
      }
    }
  }
  return Array.from(names).filter(
    (name) => typeof Reflect.get(ctorProps, name) === 'function',
  );
}

/** Keep class receivers intact when the build invokes their resolvers. */
export function bindClassFieldResolvers<Fields extends object>(
  instance: Fields,
): Fields {
  return Object.fromEntries(
    extractMethodKeysForPojoConstructorInstance(instance).flatMap((key) => {
      const resolve: unknown = Reflect.get(instance, key);
      return typeof resolve === 'function'
        ? [[key, resolve.bind(instance)]]
        : [];
    }),
  ) as Fields;
}

export function getSortedKeysForPojoConstructorSyncAndAsyncProps<
  Pojo extends object,
  Input,
  Metadata = unknown,
>(
  ctorProps: PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>,
  options?: Pick<
    PojoConstructorSyncAndAsyncOptions<Pojo, Input, Metadata>,
    'outputFields' | 'compareFields' | 'keys' | 'sortKeys'
  >,
): Extract<keyof Pojo, string>[] {
  const selected = options?.outputFields;
  const keys = selected
    ? Array.from(new Set(selected))
    : options?.keys?.() ??
      (extractMethodKeysForPojoConstructorInstance(ctorProps) as Extract<
        keyof Pojo,
        string
      >[]);
  if (selected || options?.keys) {
    for (const fieldName of keys)
      assertKnownOutputField(ctorProps, fieldName, true);
  }
  if (options?.compareFields) return keys.slice().sort(options.compareFields);
  if (options?.sortKeys) return options.sortKeys(keys);
  return selected ? keys : keys.slice().sort();
}
