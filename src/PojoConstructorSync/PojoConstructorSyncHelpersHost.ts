import type {
  PojoConstructorSyncProps,
  PojoConstructorSyncProxy,
  PojoConstructorSyncUnboxedProps,
  PojoConstructorSyncUnboxedProxy,
} from './PojoConstructorSyncProps';

export class PojoConstructorSyncHelpersHost<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> {
  constructor(
    public readonly target: PojoConstructorSyncProps<Pojo, CtorInput, M>,
    public readonly key: Extract<keyof Pojo, string>,
    public readonly constructorName: string,
    public readonly cache: PojoConstructorSyncProxy<Pojo, CtorInput, M>,
    public readonly proxy: PojoConstructorSyncProxy<Pojo, CtorInput, M>,
  ) {}
}

export class PojoConstructorSyncUnboxedHelpersHost<
  Pojo extends object,
  CtorInput = undefined,
> {
  constructor(
    public readonly target: PojoConstructorSyncUnboxedProps<Pojo, CtorInput>,
    public readonly key: Extract<keyof Pojo, string>,
    public readonly constructorName: string,
    public readonly cache: PojoConstructorSyncUnboxedProxy<Pojo, CtorInput>,
    public readonly proxy: PojoConstructorSyncUnboxedProxy<Pojo, CtorInput>,
  ) {}
}
