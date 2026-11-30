import type {
  PojoConstructorSyncProps,
  PojoConstructorSyncProxy,
  PojoConstructorSyncUnboxedProps,
  PojoConstructorSyncUnboxedProxy,
} from './PojoConstructorSyncProps';

export class PojoConstructorSyncHelpersHost<
  Pojo extends object,
  Input = undefined,
  Metadata = unknown,
> {
  constructor(
    public readonly target: PojoConstructorSyncProps<Pojo, Input, Metadata>,
    public readonly key: Extract<keyof Pojo, string>,
    public readonly constructorName: string,
    public readonly cache: PojoConstructorSyncProxy<Pojo, Input, Metadata>,
    public readonly proxy: PojoConstructorSyncProxy<Pojo, Input, Metadata>,
  ) {}

  readonly fieldDefinitions = this.target;

  readonly fieldName = this.key;

  readonly buildName = this.constructorName;

  readonly resolveCached = this.cache;

  readonly resolveUncached = this.proxy;
}

export class PojoConstructorSyncUnboxedHelpersHost<
  Pojo extends object,
  Input = undefined,
> {
  constructor(
    public readonly target: PojoConstructorSyncUnboxedProps<Pojo, Input>,
    public readonly key: Extract<keyof Pojo, string>,
    public readonly constructorName: string,
    public readonly cache: PojoConstructorSyncUnboxedProxy<Pojo, Input>,
    public readonly proxy: PojoConstructorSyncUnboxedProxy<Pojo, Input>,
  ) {}

  readonly fieldDefinitions = this.target;

  readonly fieldName = this.key;

  readonly buildName = this.constructorName;

  readonly resolveCached = this.cache;

  readonly resolveUncached = this.proxy;
}
