import { checkedFieldResult, FieldResolutionError } from './errors';
import type {
  FieldAcquisition,
  PojoFieldResult,
} from './PojoConstructorSyncAndAsyncProps';

type Method = (this: unknown, ...args: any[]) => unknown;
export type LiftedCombinedField = (
  ...args: any[]
) => FieldAcquisition<PojoFieldResult<unknown>>;

type SyncCapability = {
  readonly field: LiftedCombinedField;
  readonly plain: boolean;
  readonly sharesAsyncResult: boolean;
};

const syncCapability = Symbol('liftedSyncField');

export function readSyncCapability(
  method: unknown,
): SyncCapability | undefined {
  return typeof method === 'function'
    ? Reflect.get(method, syncCapability)
    : undefined;
}

export function attachSyncCapability<Resolver extends Method>(
  method: Resolver,
  capability: SyncCapability,
): Resolver {
  Object.defineProperty(method, syncCapability, { value: capability });
  return method;
}

export function preserveDecoratedSyncCapability(
  resolve: Method,
  wrapped: Method,
  decorate: (method: Method, name: string) => Method,
  name: string,
): Method {
  const lift = readSyncCapability(resolve);
  if (!lift || wrapped === resolve) return wrapped;

  const sync = decorate(function (...args) {
    const result = lift.field.apply(this, args).sync!();
    return lift.plain ? result.value : result;
  }, name);
  const field: LiftedCombinedField = function (this: unknown, ...args) {
    return {
      sync: () => {
        const result = sync.apply(this, args);
        if (
          result &&
          (typeof result === 'object' || typeof result === 'function') &&
          typeof Reflect.get(result, 'then') === 'function'
        ) {
          try {
            checkedFieldResult(result, name);
          } catch {
            throw new FieldResolutionError(
              name,
              `The decorator for field "${name}" cannot run synchronously`,
            );
          }
        }
        if (!lift.plain) return checkedFieldResult(result, name);
        return result === undefined ? {} : { value: result };
      },
    };
  };

  return attachSyncCapability(
    function (...args) {
      return wrapped.apply(this, args);
    },
    { ...lift, field, sharesAsyncResult: false },
  );
}
