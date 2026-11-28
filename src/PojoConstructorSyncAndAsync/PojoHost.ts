import type {
  PojoConstructorResult,
  PojoFieldMetadata,
  PojoMetadata,
} from './PojoConstructorSyncAndAsyncProps';
import type { PojoPath, PojoPathValue } from './PojoPath';

export type PojoHostProp<
  Pojo extends object,
  P extends PojoPath<Pojo>,
  M = unknown,
> = {
  value: PojoPathValue<Pojo, P>;
  metadata?: PojoFieldMetadata<PojoPathValue<Pojo, P>, M>;
};

export class PojoHost<Pojo extends object, M = unknown> {
  value: Pojo;
  metadata?: PojoMetadata<Pojo, M>;
  variants?: Record<string, PojoHost<Pojo, M>>;

  constructor(result: PojoConstructorResult<Pojo, M>) {
    this.value = result.value;
    if ('metadata' in result) this.metadata = result.metadata;
    if (result.variants) {
      this.variants = Object.fromEntries(
        Object.entries(result.variants).map(([name, variant]) => [
          name,
          new PojoHost<Pojo, M>(variant),
        ]),
      );
    }
  }

  get<P extends PojoPath<Pojo>>(path: P): PojoHostProp<Pojo, P, M> {
    let value: unknown = this.value;
    let metadata: unknown = this.metadata;
    let hasMetadata = metadata !== undefined;
    for (const key of path) {
      if (
        value === null ||
        typeof value !== 'object' ||
        !Object.prototype.hasOwnProperty.call(value, key)
      ) {
        throw new Error('[pojo-constructor] [PojoHost#get] No value');
      }
      value = (value as Record<PropertyKey, unknown>)[key];
      hasMetadata =
        metadata !== null &&
        typeof metadata === 'object' &&
        Object.prototype.hasOwnProperty.call(metadata, key);
      metadata = hasMetadata
        ? (metadata as Record<PropertyKey, unknown>)[key]
        : undefined;
    }
    const result: PojoHostProp<Pojo, P, M> = {
      value: value as PojoPathValue<Pojo, P>,
    };
    if (hasMetadata)
      result.metadata = metadata as PojoFieldMetadata<
        PojoPathValue<Pojo, P>,
        M
      >;
    return result;
  }
}
