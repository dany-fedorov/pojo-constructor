import { DiBag, type Module } from 'di-bag';
import { forInput, type InputProjector } from './projection.js';

/** The projection factory resolved as the pojo service of an application DI Bag container. */
export interface PojoRuntime {
  /** Specify the input shared by the projection and its field reads. */
  forInput<Input>(): InputProjector<Input>;
}

// DI Bag 0.5.2 exports this type as Module. Keep it in the emitted declaration.
/** Install this sealed DI Bag module to inject the scoped pojo runtime. */
export const pojoDiBagModule: Module<
  { pojo: PojoRuntime },
  Readonly<{}>,
  never,
  { pojo: () => PojoRuntime }
> = DiBag.createBuilder()
  .withServices({
    pojo: DiBag.createProvider((): PojoRuntime => ({ forInput }), {
      factoryReturnKind: 'sync-value',
    }),
  })
  .buildModule({
    moduleLabel: 'pojo-constructor',
    exportedServiceKeys: ['pojo'],
  });

/** @deprecated Use `pojoDiBagModule`. */
export const pojoModule: typeof pojoDiBagModule = pojoDiBagModule;
