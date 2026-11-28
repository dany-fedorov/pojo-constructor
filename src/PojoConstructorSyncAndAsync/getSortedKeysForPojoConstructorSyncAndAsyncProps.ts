import type { PojoConstructorSyncAndAsyncProps } from './PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorSyncAndAsyncOptions } from './PojoConstructorSyncAndAsyncOptions';

const OBJ_DEFAULT_PROTOTYPE = Object.getPrototypeOf({});

export function extractMethodKeysForPojoConstructorInstance<
  Pojo extends object,
  CtorInput,
  M = unknown,
>(
  ctorProps: PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M>,
  isPrototype = false,
): Extract<keyof Pojo, string>[] {
  const names = new Set<string>();
  for (
    let current: object | null = ctorProps;
    current && current !== OBJ_DEFAULT_PROTOTYPE;
    current = Object.getPrototypeOf(current)
  ) {
    for (const name of Object.getOwnPropertyNames(current)) {
      if (name !== 'constructor' || (current === ctorProps && !isPrototype)) {
        names.add(name);
      }
    }
  }
  return Array.from(names).filter(
    (name) => typeof Reflect.get(ctorProps, name) === 'function',
  ) as Extract<keyof Pojo, string>[];
}

export function getSortedKeysForPojoConstructorSyncAndAsyncProps<
  Pojo extends object,
  CtorInput,
  M = unknown,
>(
  ctorProps: PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M>,
  options?: Pick<
    PojoConstructorSyncAndAsyncOptions<Pojo, CtorInput, M>,
    'keys' | 'sortKeys'
  >,
): Extract<keyof Pojo, string>[] {
  const keys =
    typeof options?.keys === 'function'
      ? options.keys()
      : extractMethodKeysForPojoConstructorInstance(ctorProps);
  const sortedKeys =
    typeof options?.sortKeys !== 'function'
      ? keys.slice().sort()
      : options.sortKeys(keys);
  return sortedKeys as Extract<keyof Pojo, string>[];
}
