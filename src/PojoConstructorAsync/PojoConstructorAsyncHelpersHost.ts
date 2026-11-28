import type {
  PojoConstructorAsyncProps,
  PojoConstructorAsyncProxy,
  PojoConstructorAsyncUnboxedProps,
  PojoConstructorAsyncUnboxedProxy,
} from './PojoConstructorAsyncProps';

export class PojoConstructorAsyncHelpersHost<
  Pojo extends object,
  CtorInput = undefined,
  M = unknown,
> {
  constructor(
    public readonly target: PojoConstructorAsyncProps<Pojo, CtorInput, M>,
    public readonly key: Extract<keyof Pojo, string>,
    public readonly constructorName: string,
    public readonly cache: PojoConstructorAsyncProxy<Pojo, CtorInput, M>,
    public readonly proxy: PojoConstructorAsyncProxy<Pojo, CtorInput, M>,
  ) {}
}

export class PojoConstructorAsyncUnboxedHelpersHost<
  Pojo extends object,
  CtorInput = undefined,
> {
  constructor(
    public readonly target: PojoConstructorAsyncUnboxedProps<Pojo, CtorInput>,
    public readonly key: Extract<keyof Pojo, string>,

    public readonly constructorName: string,
    public readonly cache: PojoConstructorAsyncUnboxedProxy<Pojo, CtorInput>,
    public readonly proxy: PojoConstructorAsyncUnboxedProxy<Pojo, CtorInput>,
  ) {}
}
