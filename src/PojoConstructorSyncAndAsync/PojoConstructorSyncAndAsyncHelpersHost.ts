import type {
  PojoConstructorSyncAndAsyncProps,
  PojoConstructorSyncAndAsyncFieldReads,
  PojoConstructorSyncAndAsyncUnboxedProps,
  PojoConstructorSyncAndAsyncUnboxedFieldReads,
} from './PojoConstructorSyncAndAsyncProps';

export class PojoConstructorSyncAndAsyncHelpersHostBase<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> {
  constructor(
    public readonly constructorName: string,
    public readonly cache: PojoConstructorSyncAndAsyncFieldReads<
      Pojo,
      Input,
      Metadata
    >,
    public readonly proxy: PojoConstructorSyncAndAsyncFieldReads<
      Pojo,
      Input,
      Metadata
    >,
  ) {}

  readonly buildName = this.constructorName;

  readonly resolveCached = this.cache;

  readonly resolveUncached = this.proxy;

  forKey(
    key: Extract<keyof Pojo, string>,
  ): PojoConstructorSyncAndAsyncHelpersHostForKey<Pojo, Input, Metadata> {
    return new PojoConstructorSyncAndAsyncHelpersHostForKey(
      key,
      this.constructorName,
      this.cache,
      this.proxy,
    );
  }
}

export class PojoConstructorSyncAndAsyncUnboxedHelpersHostBase<
  Pojo extends object,
  Input = undefined,
> {
  constructor(
    public readonly cache: PojoConstructorSyncAndAsyncUnboxedFieldReads<
      Pojo,
      Input
    >,
    public readonly proxy: PojoConstructorSyncAndAsyncUnboxedFieldReads<
      Pojo,
      Input
    >,
    public readonly constructorName = 'anonymous',
  ) {}

  readonly buildName = this.constructorName;

  readonly resolveCached = this.cache;

  readonly resolveUncached = this.proxy;

  forKey(
    key: Extract<keyof Pojo, string>,
  ): PojoConstructorSyncAndAsyncUnboxedHelpersHostForKey<Pojo, Input> {
    return new PojoConstructorSyncAndAsyncUnboxedHelpersHostForKey(
      key,
      this.cache,
      this.proxy,
      this.buildName,
    );
  }
}

export class PojoConstructorSyncAndAsyncHelpersHostForKey<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> extends PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, Input, Metadata> {
  constructor(
    public readonly key: Extract<keyof Pojo, string>,
    name: string,
    cache: PojoConstructorSyncAndAsyncFieldReads<Pojo, Input, Metadata>,
    proxy: PojoConstructorSyncAndAsyncFieldReads<Pojo, Input, Metadata>,
  ) {
    super(name, cache, proxy);
  }

  readonly fieldName = this.key;

  forTarget(
    target: PojoConstructorSyncAndAsyncProps<Pojo, Input, Metadata>,
  ): PojoConstructorSyncAndAsyncHelpersHost<Pojo, Input, Metadata> {
    return new PojoConstructorSyncAndAsyncHelpersHost(
      target,
      this.key,
      this.constructorName,
      this.cache,
      this.proxy,
    );
  }
}

export class PojoConstructorSyncAndAsyncUnboxedHelpersHostForKey<
  Pojo extends object,
  Input = undefined,
> extends PojoConstructorSyncAndAsyncUnboxedHelpersHostBase<Pojo, Input> {
  constructor(
    public readonly key: Extract<keyof Pojo, string>,
    cache: PojoConstructorSyncAndAsyncUnboxedFieldReads<Pojo, Input>,
    proxy: PojoConstructorSyncAndAsyncUnboxedFieldReads<Pojo, Input>,
    buildName?: string,
  ) {
    super(cache, proxy, buildName);
  }

  readonly fieldName = this.key;

  forTarget(
    target: PojoConstructorSyncAndAsyncUnboxedProps<Pojo, Input>,
  ): PojoConstructorSyncAndAsyncUnboxedHelpersHost<Pojo, Input> {
    return createCombinedPlainFieldContext({
      fieldDefinitions: target,
      fieldName: this.key,
      resolveCached: this.cache,
      resolveUncached: this.proxy,
      buildName: this.buildName,
    });
  }
}

export class PojoConstructorSyncAndAsyncHelpersHost<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> extends PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, Input, Metadata> {
  constructor(
    public readonly target: PojoConstructorSyncAndAsyncProps<
      Pojo,
      Input,
      Metadata
    >,
    public readonly key: Extract<keyof Pojo, string>,
    constructorName: string,
    cache: PojoConstructorSyncAndAsyncFieldReads<Pojo, Input, Metadata>,
    proxy: PojoConstructorSyncAndAsyncFieldReads<Pojo, Input, Metadata>,
  ) {
    super(constructorName, cache, proxy);
  }
  readonly fieldDefinitions = this.target;

  readonly fieldName = this.key;
}

export class PojoConstructorSyncAndAsyncUnboxedHelpersHost<
  Pojo extends object,
  Input = undefined,
> extends PojoConstructorSyncAndAsyncUnboxedHelpersHostBase<Pojo, Input> {
  constructor(
    public readonly target: PojoConstructorSyncAndAsyncUnboxedProps<
      Pojo,
      Input
    >,
    public readonly key: Extract<keyof Pojo, string>,
    cache: PojoConstructorSyncAndAsyncUnboxedFieldReads<Pojo, Input>,
    proxy: PojoConstructorSyncAndAsyncUnboxedFieldReads<Pojo, Input>,
    buildName?: string,
  ) {
    super(cache, proxy, buildName);
  }
  readonly fieldDefinitions = this.target;

  readonly fieldName = this.key;
}

export function createCombinedPlainFieldContext<
  Pojo extends object,
  Input,
>(context: {
  fieldDefinitions: PojoConstructorSyncAndAsyncUnboxedProps<Pojo, Input>;
  fieldName: Extract<keyof Pojo, string>;
  resolveCached: PojoConstructorSyncAndAsyncUnboxedFieldReads<Pojo, Input>;
  resolveUncached: PojoConstructorSyncAndAsyncUnboxedFieldReads<Pojo, Input>;
  buildName: string;
}): PojoConstructorSyncAndAsyncUnboxedHelpersHost<Pojo, Input> {
  const {
    fieldDefinitions,
    fieldName,
    resolveCached,
    resolveUncached,
    buildName,
  } = context;
  return new PojoConstructorSyncAndAsyncUnboxedHelpersHost(
    fieldDefinitions,
    fieldName,
    resolveCached,
    resolveUncached,
    buildName,
  );
}
