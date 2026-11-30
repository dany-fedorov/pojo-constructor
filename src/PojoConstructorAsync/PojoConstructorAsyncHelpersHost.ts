import type {
  PojoConstructorAsyncProps,
  PojoConstructorAsyncProxy,
  PojoConstructorAsyncUnboxedProps,
  PojoConstructorAsyncUnboxedProxy,
} from './PojoConstructorAsyncProps';

export class PojoConstructorAsyncHelpersHost<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> {
  constructor(
    public readonly target: PojoConstructorAsyncProps<Pojo, Input, Metadata>,
    public readonly key: Extract<keyof Pojo, string>,
    public readonly constructorName: string,
    public readonly cache: PojoConstructorAsyncProxy<Pojo, Input, Metadata>,
    public readonly proxy: PojoConstructorAsyncProxy<Pojo, Input, Metadata>,
  ) {}

  readonly fieldDefinitions = this.target;

  readonly fieldName = this.key;

  readonly buildName = this.constructorName;

  readonly resolveCached = this.cache;

  readonly resolveUncached = this.proxy;
}

export class PojoConstructorAsyncUnboxedHelpersHost<
  Pojo extends object,
  Input = undefined,
> {
  constructor(
    public readonly target: PojoConstructorAsyncUnboxedProps<Pojo, Input>,
    public readonly key: Extract<keyof Pojo, string>,

    public readonly constructorName: string,
    public readonly cache: PojoConstructorAsyncUnboxedProxy<Pojo, Input>,
    public readonly proxy: PojoConstructorAsyncUnboxedProxy<Pojo, Input>,
  ) {}

  readonly fieldDefinitions = this.target;

  readonly fieldName = this.key;

  readonly buildName = this.constructorName;

  readonly resolveCached = this.cache;

  readonly resolveUncached = this.proxy;
}
