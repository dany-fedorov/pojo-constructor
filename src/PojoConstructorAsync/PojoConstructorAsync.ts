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
import type { PojoConstructorAsyncBoxedOptions } from './PojoConstructorAsyncOptions';
import type { PojoConstructorAsyncProps } from './PojoConstructorAsyncProps';
import { PojoConstructorAdapters } from '../PojoConstructorAdapters';
import type { PojoBuildResult } from '../PojoConstructorSyncAndAsync/PojoHost';

/**
 * Each field returns a promise for its boxed result.
 *
 * @example
 * ```typescript
 * const ctor = new PojoConstructorAsyncBoxed<{ field: number }, number>({
 *   field: async input => ({ value: input + 2 }),
 * });
 * const result = await ctor.buildAsync({ input: 2 });
 * // result.value.field === 4
 * ```
 */
export class PojoConstructorAsync<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> {
  private readonly adaptFields = PojoConstructorAdapters.props({
    src: 'async',
    dst: 'sync-and-async',
  })<Pojo, Input, Metadata>;

  /** @deprecated Use buildAsync. */
  public readonly pojoConstructor: PojoConstructorSyncAndAsync<
    Pojo,
    Input,
    Metadata
  >;

  constructor(
    public readonly fieldDefinitions: PojoConstructorAsyncProps<
      Pojo,
      Input,
      Metadata
    >,
    public readonly options?: PojoConstructorAsyncBoxedOptions<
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
    props: PojoConstructorAsyncProps<Pojo, Input, Metadata>,
    options?: PojoConstructorAsyncBoxedOptions<Pojo, Input, Metadata>,
  ): PojoConstructorAsync<Pojo, Input, Metadata> {
    return new PojoConstructorAsync<Pojo, Input, Metadata>(props, options);
  }

  /** @deprecated Use the constructor with fields followed by options. */
  static create<Pojo extends object, Input = undefined, Metadata = unknown>(
    options: PojoConstructorAsyncBoxedOptions<Pojo, Input, Metadata> | null,
    props: PojoConstructorAsyncProps<Pojo, Input, Metadata>,
  ): PojoConstructorAsync<Pojo, Input, Metadata> {
    const effectiveOptions = options ?? undefined;
    return new PojoConstructorAsync<Pojo, Input, Metadata>(
      props,
      effectiveOptions,
    );
  }

  /** @deprecated Use buildAsync. */
  pojo(
    ...args: PojoBuildArguments<
      Input,
      PojoConstructorAsyncBoxedOptions<Pojo, Input, Metadata>
    >
  ) {
    return this.buildAsync(...toBuildRequest(args));
  }

  async buildAsync(
    ...args: PojoBuildRequestArguments<
      Input,
      PojoConstructorAsyncBoxedOptions<Pojo, Input, Metadata>
    >
  ): Promise<PojoBuildResult<Partial<Pojo>, Metadata>> {
    return this.pojoConstructor
      .prepareBuild(
        ...mapFieldDecoratorRequest(
          args,
          this.fieldDefinitions,
          this.adaptFields,
        ),
      )
      .buildAsync();
  }
}

/** @deprecated Use PojoConstructorAsyncBoxed. */
export const PCAS = PojoConstructorAsync;
