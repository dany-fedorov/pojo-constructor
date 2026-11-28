import type { PojoBuildArguments } from './PojoConstructorSyncAndAsync/PojoBuildArguments';
import { PojoConstructorAdapters } from './PojoConstructorAdapters';
import { PojoConstructorSync as PojoConstructorSyncBoxed } from './PojoConstructorSync/PojoConstructorSync';
import type { PojoConstructorSyncUnboxedProps } from './PojoConstructorSync/PojoConstructorSyncProps';
import type { PojoConstructorSyncOptions } from './PojoConstructorSync/PojoConstructorSyncOptions';
import { PojoConstructorAsync as PojoConstructorAsyncBoxed } from './PojoConstructorAsync/PojoConstructorAsync';
import type { PojoConstructorAsyncUnboxedProps } from './PojoConstructorAsync/PojoConstructorAsyncProps';
import type { PojoConstructorAsyncOptions } from './PojoConstructorAsync/PojoConstructorAsyncOptions';
import { PojoConstructorSyncAndAsync as PojoConstructorSyncAndAsyncBoxed } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
import type { PojoConstructorSyncAndAsyncUnboxedProps } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorSyncAndAsyncOptions } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncOptions';

/** Build a plain object from sync field methods that return raw values. */
export class PojoConstructorSync<Pojo extends object, Input = undefined> {
  private readonly boxed: PojoConstructorSyncBoxed<Pojo, Input>;

  constructor(
    public readonly props: PojoConstructorSyncUnboxedProps<Pojo, Input>,
    public readonly options?: PojoConstructorSyncOptions<Pojo, Input>,
  ) {
    const adapt = PojoConstructorAdapters.props({
      src: 'sync-unboxed',
      dst: 'sync',
    });
    this.boxed = new PojoConstructorSyncBoxed<Pojo, Input>(
      adapt<Pojo, Input>(props),
      options,
    );
  }

  static new<Pojo extends object, Input = undefined>(
    props: PojoConstructorSyncUnboxedProps<Pojo, Input>,
    options?: PojoConstructorSyncOptions<Pojo, Input>,
  ) {
    return new PojoConstructorSync<Pojo, Input>(props, options);
  }

  static create<Pojo extends object, Input = undefined>(
    options: PojoConstructorSyncOptions<Pojo, Input> | null,
    props: PojoConstructorSyncUnboxedProps<Pojo, Input>,
  ) {
    return new PojoConstructorSync<Pojo, Input>(props, options ?? undefined);
  }

  pojo(
    ...args: PojoBuildArguments<Input, PojoConstructorSyncOptions<Pojo, Input>>
  ): Pojo {
    return this.boxed.pojo(...args).value;
  }
}

/** Build a plain object from async field methods that return raw values. */
export class PojoConstructorAsync<Pojo extends object, Input = undefined> {
  private readonly boxed: PojoConstructorAsyncBoxed<Pojo, Input>;

  constructor(
    public readonly props: PojoConstructorAsyncUnboxedProps<Pojo, Input>,
    public readonly options?: PojoConstructorAsyncOptions<Pojo, Input>,
  ) {
    const adapt = PojoConstructorAdapters.props({
      src: 'async-unboxed',
      dst: 'async',
    });
    this.boxed = new PojoConstructorAsyncBoxed<Pojo, Input>(
      adapt<Pojo, Input>(props),
      options,
    );
  }

  static new<Pojo extends object, Input = undefined>(
    props: PojoConstructorAsyncUnboxedProps<Pojo, Input>,
    options?: PojoConstructorAsyncOptions<Pojo, Input>,
  ) {
    return new PojoConstructorAsync<Pojo, Input>(props, options);
  }

  static create<Pojo extends object, Input = undefined>(
    options: PojoConstructorAsyncOptions<Pojo, Input> | null,
    props: PojoConstructorAsyncUnboxedProps<Pojo, Input>,
  ) {
    return new PojoConstructorAsync<Pojo, Input>(props, options ?? undefined);
  }

  async pojo(
    ...args: PojoBuildArguments<Input, PojoConstructorAsyncOptions<Pojo, Input>>
  ): Promise<Pojo> {
    return (await this.boxed.pojo(...args)).value;
  }
}

/** Build a plain object from sync-and-async field methods that return raw values. */
export class PojoConstructorSyncAndAsync<
  Pojo extends object,
  Input = undefined,
> {
  private readonly boxed: PojoConstructorSyncAndAsyncBoxed<Pojo, Input>;

  constructor(
    public readonly props: PojoConstructorSyncAndAsyncUnboxedProps<Pojo, Input>,
    public readonly options?: PojoConstructorSyncAndAsyncOptions<Pojo, Input>,
  ) {
    const adapt = PojoConstructorAdapters.props({
      src: 'sync-and-async-unboxed',
      dst: 'sync-and-async',
    });
    this.boxed = new PojoConstructorSyncAndAsyncBoxed<Pojo, Input>(
      adapt<Pojo, Input>(props),
      options,
    );
  }

  static new<Pojo extends object, Input = undefined>(
    props: PojoConstructorSyncAndAsyncUnboxedProps<Pojo, Input>,
    options?: PojoConstructorSyncAndAsyncOptions<Pojo, Input>,
  ) {
    return new PojoConstructorSyncAndAsync<Pojo, Input>(props, options);
  }

  static create<Pojo extends object, Input = undefined>(
    options: PojoConstructorSyncAndAsyncOptions<Pojo, Input> | null,
    props: PojoConstructorSyncAndAsyncUnboxedProps<Pojo, Input>,
  ) {
    return new PojoConstructorSyncAndAsync<Pojo, Input>(
      props,
      options ?? undefined,
    );
  }

  pojo(
    ...args: PojoBuildArguments<
      Input,
      PojoConstructorSyncAndAsyncOptions<Pojo, Input>
    >
  ) {
    const build = this.boxed.pojo(...args);
    return {
      sync: () => build.sync().value,
      async: async () => (await build.async()).value,
    };
  }
}
