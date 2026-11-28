import type {
  PojoConstructorSyncAndAsyncProps,
  PojoConstructorSyncAndAsyncProxy,
  PojoConstructorSyncAndAsyncUnboxedProps,
  PojoConstructorSyncAndAsyncUnboxedProxy,
} from './PojoConstructorSyncAndAsyncProps';

export class PojoConstructorSyncAndAsyncHelpersHostBase<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> {
  constructor(
    public readonly constructorName: string,
    public readonly cache: PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>,
    public readonly proxy: PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>,
  ) {}

  forKey(
    key: Extract<keyof Pojo, string>,
  ): PojoConstructorSyncAndAsyncHelpersHostForKey<Pojo, CtorInput, M> {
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
  CtorInput = undefined,
> {
  constructor(
    public readonly cache: PojoConstructorSyncAndAsyncUnboxedProxy<
      Pojo,
      CtorInput
    >,
    public readonly proxy: PojoConstructorSyncAndAsyncUnboxedProxy<
      Pojo,
      CtorInput
    >,
  ) {}

  forKey(
    key: Extract<keyof Pojo, string>,
  ): PojoConstructorSyncAndAsyncUnboxedHelpersHostForKey<Pojo, CtorInput> {
    return new PojoConstructorSyncAndAsyncUnboxedHelpersHostForKey(
      key,
      this.cache,
      this.proxy,
    );
  }
}

export class PojoConstructorSyncAndAsyncHelpersHostForKey<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> extends PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, CtorInput, M> {
  constructor(
    public readonly key: Extract<keyof Pojo, string>,
    name: string,
    cache: PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>,
    proxy: PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>,
  ) {
    super(name, cache, proxy);
  }

  forTarget(
    target: PojoConstructorSyncAndAsyncProps<Pojo, CtorInput, M>,
  ): PojoConstructorSyncAndAsyncHelpersHost<Pojo, CtorInput, M> {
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
  CtorInput = undefined,
> extends PojoConstructorSyncAndAsyncUnboxedHelpersHostBase<Pojo, CtorInput> {
  constructor(
    public readonly key: Extract<keyof Pojo, string>,
    cache: PojoConstructorSyncAndAsyncUnboxedProxy<Pojo, CtorInput>,
    proxy: PojoConstructorSyncAndAsyncUnboxedProxy<Pojo, CtorInput>,
  ) {
    super(cache, proxy);
  }

  forTarget(
    target: PojoConstructorSyncAndAsyncUnboxedProps<Pojo, CtorInput>,
  ): PojoConstructorSyncAndAsyncUnboxedHelpersHost<Pojo, CtorInput> {
    return new PojoConstructorSyncAndAsyncUnboxedHelpersHost(
      target,
      this.key,
      this.cache,
      this.proxy,
    );
  }
}

export class PojoConstructorSyncAndAsyncHelpersHost<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> extends PojoConstructorSyncAndAsyncHelpersHostBase<Pojo, CtorInput, M> {
  constructor(
    public readonly target: PojoConstructorSyncAndAsyncProps<
      Pojo,
      CtorInput,
      M
    >,
    public readonly key: Extract<keyof Pojo, string>,
    constructorName: string,
    cache: PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>,
    proxy: PojoConstructorSyncAndAsyncProxy<Pojo, CtorInput, M>,
  ) {
    super(constructorName, cache, proxy);
  }
}

export class PojoConstructorSyncAndAsyncUnboxedHelpersHost<
  Pojo extends object,
  CtorInput = undefined,
> extends PojoConstructorSyncAndAsyncUnboxedHelpersHostBase<Pojo, CtorInput> {
  constructor(
    public readonly target: PojoConstructorSyncAndAsyncUnboxedProps<
      Pojo,
      CtorInput
    >,
    public readonly key: Extract<keyof Pojo, string>,
    cache: PojoConstructorSyncAndAsyncUnboxedProxy<Pojo, CtorInput>,
    proxy: PojoConstructorSyncAndAsyncUnboxedProxy<Pojo, CtorInput>,
  ) {
    super(cache, proxy);
  }
}
