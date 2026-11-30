import type { GuaranteedKeys } from './fieldSelection';
import type {
  PojoConstructorResult,
  PojoMetadata,
} from './PojoConstructorSyncAndAsyncProps';
import type { PojoPath, PojoPathValue } from './PojoPath';
import { FieldPathNotFoundError } from './errors';

type MetadataAtPath<Tree, Path> = Path extends readonly [
  infer Key,
  ...infer Rest,
]
  ? unknown extends Tree
    ? unknown
    : Tree extends object
    ? Key extends keyof Tree
      ? MetadataAtPath<Required<Pick<Tree, Key>>[Key], Rest>
      : never
    : never
  : Tree;

/** Metadata as found by traversing the metadata channel along a value path. */
export type PojoPathMetadata<
  Pojo extends object,
  Path,
  Metadata = unknown,
> = MetadataAtPath<PojoMetadata<Pojo, Metadata>, Path>;

export type PojoHostProp<
  Pojo extends object,
  P extends PojoPath<Pojo>,
  Metadata = unknown,
> = {
  value: PojoPathValue<Pojo, P>;
  metadata?: PojoPathMetadata<Pojo, P, Metadata>;
};

export type FieldPresence<Value> =
  | { readonly present: false }
  | { readonly present: true; readonly value: Value };

export type FieldInspection<Value, Metadata> = {
  readonly value: FieldPresence<Value>;
  readonly metadata: FieldPresence<Metadata>;
};

function readFieldPath(
  root: unknown,
  path: readonly PropertyKey[],
):
  | { present: true; value: unknown }
  | { present: false; segmentIndex: number } {
  let value = root;
  for (let index = 0; index < path.length; index++) {
    const key = path[index]!;
    if (
      value === null ||
      (typeof value !== 'object' && typeof value !== 'function') ||
      !Object.prototype.hasOwnProperty.call(value, key)
    ) {
      return { present: false, segmentIndex: index };
    }
    value = Reflect.get(value, key);
  }
  return { present: true, value };
}

export type OutputWithFields<
  Output extends object,
  Names extends readonly string[],
> = Output &
  Required<Pick<Output, Extract<GuaranteedKeys<Names>, keyof Output>>>;

/** Checks that the selected own fields are present, including explicitly undefined values. */
export function requireOutputFields<
  Output extends object,
  Names extends Extract<keyof Output, string>[],
>(output: Output, ...names: Names): OutputWithFields<Output, Names> {
  for (const name of names) {
    if (!Object.prototype.hasOwnProperty.call(output, name)) {
      throw new FieldPathNotFoundError([name], 0);
    }
  }
  return output as OutputWithFields<Output, Names>;
}

/** The assembled output of a boxed build, including metadata and named variants. */
export class PojoBuildResult<
  Pojo extends object,
  Metadata = unknown,
  Variant extends object = Pojo,
> {
  value: Pojo;
  metadata?: PojoMetadata<Pojo, Metadata>;
  variants?: Partial<Record<string, PojoBuildResult<Variant, Metadata>>>;

  constructor(result: PojoConstructorResult<Pojo, Metadata, Variant>) {
    this.value = result.value;
    if ('metadata' in result) this.metadata = result.metadata;
    if (result.variants) {
      this.variants = Object.setPrototypeOf(
        Object.fromEntries(
          Object.entries(result.variants).map(([name, variant]) => [
            name,
            new PojoBuildResult<Variant, Metadata>(variant),
          ]),
        ),
        null,
      );
    }
  }

  /** @deprecated Use requireFieldAt. */
  get<P extends PojoPath<Pojo>>(path: P): PojoHostProp<Pojo, P, Metadata> {
    return this.requireFieldAt(path);
  }

  /** Returns the field value and any metadata, or throws if the value is absent. */
  requireFieldAt<P extends PojoPath<Pojo>>(
    path: P,
  ): PojoHostProp<Pojo, P, Metadata> {
    const value = readFieldPath(this.value, path);
    if (!value.present)
      throw new FieldPathNotFoundError(path, value.segmentIndex);
    const metadata = readFieldPath(this, ['metadata', ...path]);
    const result: PojoHostProp<Pojo, P, Metadata> = {
      value: value.value as PojoPathValue<Pojo, P>,
    };
    if (metadata.present) {
      result.metadata = metadata.value as PojoPathMetadata<Pojo, P, Metadata>;
    }
    return result;
  }

  /** Inspects the value and metadata channels independently. */
  inspectFieldAt<P extends PojoPath<Pojo>>(
    path: P,
  ): FieldInspection<
    PojoPathValue<Pojo, P>,
    PojoPathMetadata<Pojo, P, Metadata>
  > {
    const value = readFieldPath(this.value, path);
    const metadata = readFieldPath(this, ['metadata', ...path]);
    return {
      value: value.present
        ? { present: true, value: value.value as PojoPathValue<Pojo, P> }
        : { present: false },
      metadata: metadata.present
        ? {
            present: true,
            value: metadata.value as PojoPathMetadata<Pojo, P, Metadata>,
          }
        : { present: false },
    };
  }

  /** Checks and narrows the base output. Variant output types are unchanged. */
  requireFields<Names extends Extract<keyof Pojo, string>[]>(
    ...names: Names
  ): PojoBuildResult<OutputWithFields<Pojo, Names>, Metadata, Variant> {
    requireOutputFields(this.value, ...names);
    return this as unknown as PojoBuildResult<
      OutputWithFields<Pojo, Names>,
      Metadata,
      Variant
    >;
  }

  /** Looks up a named output variant without consulting inherited properties. */
  variantNamed(name: string): PojoBuildResult<Variant, Metadata> | undefined {
    return this.variants &&
      Object.prototype.hasOwnProperty.call(this.variants, name)
      ? this.variants[name]
      : undefined;
  }
}

/** @deprecated Use PojoBuildResult. */
export { PojoBuildResult as PojoHost };
