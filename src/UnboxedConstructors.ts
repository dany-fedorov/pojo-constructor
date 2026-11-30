import {
  mapFieldDecoratorOptions,
  mapFieldDecoratorRequest,
} from './PojoConstructorSyncAndAsync/fieldDecoratorOptions';
import { AsyncPlainThenableError } from './PojoConstructorSyncAndAsync/errors';
import { preparedPojoBuild } from './PojoConstructorSyncAndAsync/PreparedPojoBuild';
import {
  toBuildRequest,
  type PojoBuildArguments,
  type PojoBuildRequestArguments,
} from './PojoConstructorSyncAndAsync/PojoBuildArguments';
import { PojoConstructorAdapters } from './PojoConstructorAdapters';
import { PojoConstructorSync as PojoConstructorSyncBoxed } from './PojoConstructorSync/PojoConstructorSync';
import type { PojoConstructorSyncUnboxedProps } from './PojoConstructorSync/PojoConstructorSyncProps';
import type { PojoConstructorSyncPlainOptions } from './PojoConstructorSync/PojoConstructorSyncOptions';
import { PojoConstructorAsync as PojoConstructorAsyncBoxed } from './PojoConstructorAsync/PojoConstructorAsync';
import type { PojoConstructorAsyncUnboxedProps } from './PojoConstructorAsync/PojoConstructorAsyncProps';
import type { PojoConstructorAsyncPlainOptions } from './PojoConstructorAsync/PojoConstructorAsyncOptions';
import { PojoConstructorSyncAndAsync as PojoConstructorSyncAndAsyncBoxed } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsync';
import type { PojoConstructorSyncAndAsyncUnboxedProps } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncProps';
import type { PojoConstructorSyncAndAsyncPlainOptions } from './PojoConstructorSyncAndAsync/PojoConstructorSyncAndAsyncOptions';

function checkedAsyncOutput<Output extends object>(value: Output): Output {
  if (typeof Reflect.get(value, 'then') === 'function') {
    throw new AsyncPlainThenableError();
  }
  return value;
}

type AsyncPlainOutput<Pojo> = { [Field in keyof Pojo]?: Awaited<Pojo[Field]> };
type AsyncCombinedPlainOutput<Pojo> = {
  [Field in keyof Pojo]?: Pojo[Field] | Awaited<Pojo[Field]>;
};

/** Build a plain object from sync field methods that return raw values. */
export class PojoConstructorSyncPlain<Pojo extends object, Input = undefined> {
  private readonly boxed: PojoConstructorSyncBoxed<Pojo, Input>;
  private readonly adaptFields = PojoConstructorAdapters.props({
    src: 'sync-unboxed',
    dst: 'sync',
  })<Pojo, Input>;

  constructor(
    public readonly fieldDefinitions: PojoConstructorSyncUnboxedProps<
      Pojo,
      Input
    >,
    public readonly options?: PojoConstructorSyncPlainOptions<Pojo, Input>,
  ) {
    this.boxed = new PojoConstructorSyncBoxed<Pojo, Input>(
      this.adaptFields(fieldDefinitions),
      mapFieldDecoratorOptions(options, fieldDefinitions, this.adaptFields),
    );
  }

  /** @deprecated Use fieldDefinitions. */
  readonly props = this.fieldDefinitions;

  /** @deprecated Use the constructor with fields followed by options. */
  static new<Pojo extends object, Input = undefined>(
    props: PojoConstructorSyncUnboxedProps<Pojo, Input>,
    options?: PojoConstructorSyncPlainOptions<Pojo, Input>,
  ) {
    return new PojoConstructorSyncPlain<Pojo, Input>(props, options);
  }

  /** @deprecated Use the constructor with fields followed by options. */
  static create<Pojo extends object, Input = undefined>(
    options: PojoConstructorSyncPlainOptions<Pojo, Input> | null,
    props: PojoConstructorSyncUnboxedProps<Pojo, Input>,
  ) {
    return new PojoConstructorSyncPlain<Pojo, Input>(
      props,
      options ?? undefined,
    );
  }

  /** @deprecated Use buildSync. */
  pojo(
    ...args: PojoBuildArguments<
      Input,
      PojoConstructorSyncPlainOptions<Pojo, Input>
    >
  ) {
    return this.buildSync(...toBuildRequest(args));
  }

  buildSync(
    ...args: PojoBuildRequestArguments<
      Input,
      PojoConstructorSyncPlainOptions<Pojo, Input>
    >
  ): Partial<Pojo> {
    return this.boxed.buildSync(
      ...mapFieldDecoratorRequest(
        args,
        this.fieldDefinitions,
        this.adaptFields,
      ),
    ).value;
  }
}

/** Build a plain object from async field methods that return raw values. */
export class PojoConstructorAsyncPlain<Pojo extends object, Input = undefined> {
  private readonly boxed: PojoConstructorAsyncBoxed<Pojo, Input>;
  private readonly adaptFields = PojoConstructorAdapters.props({
    src: 'async-unboxed',
    dst: 'async',
  })<Pojo, Input>;

  constructor(
    public readonly fieldDefinitions: PojoConstructorAsyncUnboxedProps<
      Pojo,
      Input
    >,
    public readonly options?: PojoConstructorAsyncPlainOptions<Pojo, Input>,
  ) {
    this.boxed = new PojoConstructorAsyncBoxed<Pojo, Input>(
      this.adaptFields(fieldDefinitions),
      mapFieldDecoratorOptions(options, fieldDefinitions, this.adaptFields),
    );
  }

  /** @deprecated Use fieldDefinitions. */
  readonly props = this.fieldDefinitions;

  /** @deprecated Use the constructor with fields followed by options. */
  static new<Pojo extends object, Input = undefined>(
    props: PojoConstructorAsyncUnboxedProps<Pojo, Input>,
    options?: PojoConstructorAsyncPlainOptions<Pojo, Input>,
  ) {
    return new PojoConstructorAsyncPlain<Pojo, Input>(props, options);
  }

  /** @deprecated Use the constructor with fields followed by options. */
  static create<Pojo extends object, Input = undefined>(
    options: PojoConstructorAsyncPlainOptions<Pojo, Input> | null,
    props: PojoConstructorAsyncUnboxedProps<Pojo, Input>,
  ) {
    return new PojoConstructorAsyncPlain<Pojo, Input>(
      props,
      options ?? undefined,
    );
  }

  /** @deprecated Use buildAsync. */
  pojo(
    ...args: PojoBuildArguments<
      Input,
      PojoConstructorAsyncPlainOptions<Pojo, Input>
    >
  ) {
    return this.buildAsync(...toBuildRequest(args));
  }

  async buildAsync(
    ...args: PojoBuildRequestArguments<
      Input,
      PojoConstructorAsyncPlainOptions<Pojo, Input>
    >
  ): Promise<AsyncPlainOutput<Pojo>> {
    const result = await this.boxed.buildAsync(
      ...mapFieldDecoratorRequest(
        args,
        this.fieldDefinitions,
        this.adaptFields,
      ),
    );
    // The plain async field adapter awaits each value before creating its envelope.
    return checkedAsyncOutput(result.value as AsyncPlainOutput<Pojo>);
  }
}

/** Build a plain object from sync-and-async field methods that return raw values. */
export class PojoConstructorSyncAndAsyncPlain<
  Pojo extends object,
  Input = undefined,
> {
  private readonly boxed: PojoConstructorSyncAndAsyncBoxed<Pojo, Input>;
  private readonly adaptFields = PojoConstructorAdapters.props({
    src: 'sync-and-async-unboxed',
    dst: 'sync-and-async',
  })<Pojo, Input>;

  constructor(
    public readonly fieldDefinitions: PojoConstructorSyncAndAsyncUnboxedProps<
      Pojo,
      Input
    >,
    public readonly options?: PojoConstructorSyncAndAsyncPlainOptions<
      Pojo,
      Input
    >,
  ) {
    this.boxed = new PojoConstructorSyncAndAsyncBoxed<Pojo, Input>(
      this.adaptFields(fieldDefinitions),
      mapFieldDecoratorOptions(options, fieldDefinitions, this.adaptFields),
    );
  }

  /** @deprecated Use fieldDefinitions. */
  readonly props = this.fieldDefinitions;

  /** @deprecated Use the constructor with fields followed by options. */
  static new<Pojo extends object, Input = undefined>(
    props: PojoConstructorSyncAndAsyncUnboxedProps<Pojo, Input>,
    options?: PojoConstructorSyncAndAsyncPlainOptions<Pojo, Input>,
  ) {
    return new PojoConstructorSyncAndAsyncPlain<Pojo, Input>(props, options);
  }

  /** @deprecated Use the constructor with fields followed by options. */
  static create<Pojo extends object, Input = undefined>(
    options: PojoConstructorSyncAndAsyncPlainOptions<Pojo, Input> | null,
    props: PojoConstructorSyncAndAsyncUnboxedProps<Pojo, Input>,
  ) {
    return new PojoConstructorSyncAndAsyncPlain<Pojo, Input>(
      props,
      options ?? undefined,
    );
  }

  /** @deprecated Use prepareBuild. */
  pojo(
    ...args: PojoBuildArguments<
      Input,
      PojoConstructorSyncAndAsyncPlainOptions<Pojo, Input>
    >
  ) {
    return this.prepareBuild(...toBuildRequest(args));
  }

  prepareBuild(
    ...args: PojoBuildRequestArguments<
      Input,
      PojoConstructorSyncAndAsyncPlainOptions<Pojo, Input>
    >
  ) {
    const build = this.boxed.prepareBuild(
      ...mapFieldDecoratorRequest(
        args,
        this.fieldDefinitions,
        this.adaptFields,
      ),
    );
    return preparedPojoBuild(
      () => build.buildSync().value,
      async (): Promise<AsyncCombinedPlainOutput<Pojo>> =>
        checkedAsyncOutput((await build.buildAsync()).value),
    );
  }
}
