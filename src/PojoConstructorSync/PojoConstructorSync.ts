import type { PojoBuildArguments } from '../PojoConstructorSyncAndAsync/PojoBuildArguments';
import { PojoConstructorSyncAndAsync } from '../PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
import type { PojoConstructorSyncOptions } from './PojoConstructorSyncOptions';
import type { PojoConstructorSyncProps } from './PojoConstructorSyncProps';
import { PojoConstructorAdapters } from '../PojoConstructorAdapters';
import type { PojoHost } from '../PojoConstructorSyncAndAsync/PojoHost';

/**
 * Each field returns its boxed result synchronously.
 *
 * @example
 * ```typescript
 * const ctor = new PojoConstructorSyncBoxed<{ field: number }, number>({
 *   field: input => ({ value: input + 2 }),
 * });
 * const result = ctor.pojo(2);
 * // result.value.field === 4
 * ```
 */
export class PojoConstructorSync<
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
    public readonly props: PojoConstructorSyncProps<Pojo, CtorInput, M>,
    public readonly options?: PojoConstructorSyncOptions<Pojo, CtorInput, M>,
  ) {
    this.pojoConstructor = new PojoConstructorSyncAndAsync<Pojo, CtorInput, M>(
      PojoConstructorAdapters.props({ src: 'sync', dst: 'sync-and-async' })<
        Pojo,
        CtorInput,
        M
      >(this.props),
      this.options,
    );
  }

  static new<Pojo extends object, CtorInput = undefined, M = unknown>(
    props: PojoConstructorSyncProps<Pojo, CtorInput, M>,
    options?: PojoConstructorSyncOptions<Pojo, CtorInput, M>,
  ): PojoConstructorSync<Pojo, CtorInput, M> {
    return new PojoConstructorSync<Pojo, CtorInput, M>(props, options);
  }

  static create<Pojo extends object, CtorInput = undefined, M = unknown>(
    options: PojoConstructorSyncOptions<Pojo, CtorInput, M> | null,
    props: PojoConstructorSyncProps<Pojo, CtorInput, M>,
  ): PojoConstructorSync<Pojo, CtorInput, M> {
    const effectiveOptions = options === null ? {} : options;
    return new PojoConstructorSync<Pojo, CtorInput, M>(props, effectiveOptions);
  }

  pojo(
    ...args: PojoBuildArguments<
      CtorInput,
      PojoConstructorSyncOptions<Pojo, CtorInput, M>
    >
  ): PojoHost<Pojo, M> {
    return this.pojoConstructor.pojo(...args).sync!();
  }
}

export const PCS = PojoConstructorSync;
