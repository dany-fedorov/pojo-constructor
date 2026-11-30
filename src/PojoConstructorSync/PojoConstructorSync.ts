import {
  mapFieldDecoratorOptions,
  mapFieldDecoratorRequest,
} from '../PojoConstructorSyncAndAsync/fieldDecoratorOptions';
import {
  toBuildRequest,
  type PojoBuildArguments,
  type PojoBuildRequestArguments,
} from '../PojoConstructorSyncAndAsync/PojoBuildArguments';
import { PojoConstructorSyncAndAsync } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
import type { PojoConstructorSyncBoxedOptions } from './PojoConstructorSyncOptions';
import type { PojoConstructorSyncProps } from './PojoConstructorSyncProps';
import { PojoConstructorAdapters } from '../PojoConstructorAdapters';
import type { PojoBuildResult } from '../PojoConstructorSyncAndAsync/PojoHost';

/**
 * Each field returns its boxed result synchronously.
 *
 * @example
 * ```typescript
 * const ctor = new PojoConstructorSyncBoxed<{ field: number }, number>({
 *   field: input => ({ value: input + 2 }),
 * });
 * const result = ctor.buildSync({ input: 2 });
 * // result.value.field === 4
 * ```
 */
export class PojoConstructorSync<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> {
  private readonly adaptFields = PojoConstructorAdapters.props({
    src: 'sync',
    dst: 'sync-and-async',
  })<Pojo, Input, Metadata>;

  /** @deprecated Use buildSync. */
  public readonly pojoConstructor: PojoConstructorSyncAndAsync<
    Pojo,
    Input,
    Metadata
  >;

  constructor(
    public readonly fieldDefinitions: PojoConstructorSyncProps<
      Pojo,
      Input,
      Metadata
    >,
    public readonly options?: PojoConstructorSyncBoxedOptions<
      Pojo,
      Input,
      Metadata
    >,
  ) {
    this.pojoConstructor = new PojoConstructorSyncAndAsync<
      Pojo,
      Input,
      Metadata
    >(
      this.adaptFields(this.fieldDefinitions),
      mapFieldDecoratorOptions(
        this.options,
        this.fieldDefinitions,
        this.adaptFields,
      ),
    );
  }

  /** @deprecated Use fieldDefinitions. */
  readonly props = this.fieldDefinitions;

  /** @deprecated Use the constructor with fields followed by options. */
  static new<Pojo extends object, Input = undefined, Metadata = unknown>(
    props: PojoConstructorSyncProps<Pojo, Input, Metadata>,
    options?: PojoConstructorSyncBoxedOptions<Pojo, Input, Metadata>,
  ): PojoConstructorSync<Pojo, Input, Metadata> {
    return new PojoConstructorSync<Pojo, Input, Metadata>(props, options);
  }

  /** @deprecated Use the constructor with fields followed by options. */
  static create<Pojo extends object, Input = undefined, Metadata = unknown>(
    options: PojoConstructorSyncBoxedOptions<Pojo, Input, Metadata> | null,
    props: PojoConstructorSyncProps<Pojo, Input, Metadata>,
  ): PojoConstructorSync<Pojo, Input, Metadata> {
    const effectiveOptions = options ?? undefined;
    return new PojoConstructorSync<Pojo, Input, Metadata>(
      props,
      effectiveOptions,
    );
  }

  /** @deprecated Use buildSync. */
  pojo(
    ...args: PojoBuildArguments<
      Input,
      PojoConstructorSyncBoxedOptions<Pojo, Input, Metadata>
    >
  ) {
    return this.buildSync(...toBuildRequest(args));
  }

  buildSync(
    ...args: PojoBuildRequestArguments<
      Input,
      PojoConstructorSyncBoxedOptions<Pojo, Input, Metadata>
    >
  ): PojoBuildResult<Partial<Pojo>, Metadata> {
    return this.pojoConstructor
      .prepareBuild(
        ...mapFieldDecoratorRequest(
          args,
          this.fieldDefinitions,
          this.adaptFields,
        ),
      )
      .buildSync();
  }
}

/** @deprecated Use PojoConstructorSyncBoxed. */
export const PCS = PojoConstructorSync;
