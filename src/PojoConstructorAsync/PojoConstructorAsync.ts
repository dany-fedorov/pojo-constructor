import type { PojoBuildArguments } from '../PojoConstructorSyncAndAsync/PojoBuildArguments';
import { PojoConstructorSyncAndAsync } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
import type { PojoConstructorAsyncOptions } from './PojoConstructorAsyncOptions';
import type { PojoConstructorAsyncProps } from './PojoConstructorAsyncProps';
import { PojoConstructorAdapters } from '../PojoConstructorAdapters';
import type { PojoHost } from '../PojoConstructorSyncAndAsync/PojoHost';

/**
 * Each field returns a promise for its boxed result.
 *
 * @example
 * ```typescript
 * const ctor = new PojoConstructorAsyncBoxed<{ field: number }, number>({
 *   field: async input => ({ value: input + 2 }),
 * });
 * const result = await ctor.pojo(2);
 * // result.value.field === 4
 * ```
 */
export class PojoConstructorAsync<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> {
  public readonly pojoConstructor: PojoConstructorSyncAndAsync<
    Pojo,
    CtorInput,
    M
  >;

  constructor(
    public readonly props: PojoConstructorAsyncProps<Pojo, CtorInput, M>,
    public readonly options?: PojoConstructorAsyncOptions<Pojo, CtorInput, M>,
  ) {
    this.pojoConstructor = new PojoConstructorSyncAndAsync<Pojo, CtorInput, M>(
      PojoConstructorAdapters.props({ src: 'async', dst: 'sync-and-async' })<
        Pojo,
        CtorInput,
        M
      >(this.props),
      this.options,
    );
  }

  static new<Pojo extends object, CtorInput = undefined, M = unknown>(
    props: PojoConstructorAsyncProps<Pojo, CtorInput, M>,
    options?: PojoConstructorAsyncOptions<Pojo, CtorInput, M>,
  ): PojoConstructorAsync<Pojo, CtorInput, M> {
    return new PojoConstructorAsync<Pojo, CtorInput, M>(props, options);
  }

  static create<Pojo extends object, CtorInput = undefined, M = unknown>(
    options: PojoConstructorAsyncOptions<Pojo, CtorInput, M> | null,
    props: PojoConstructorAsyncProps<Pojo, CtorInput, M>,
  ): PojoConstructorAsync<Pojo, CtorInput, M> {
    const effectiveOptions = options === null ? {} : options;
    return new PojoConstructorAsync<Pojo, CtorInput, M>(
      props,
      effectiveOptions,
    );
  }

  async pojo(
    ...args: PojoBuildArguments<
      CtorInput,
      PojoConstructorAsyncOptions<Pojo, CtorInput, M>
    >
  ): Promise<PojoHost<Pojo, M>> {
    return this.pojoConstructor.pojo(...args).async!();
  }
}

export const PCAS = PojoConstructorAsync;
