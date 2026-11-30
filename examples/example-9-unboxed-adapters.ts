import {
  createFieldDefinitionsAdapter,
  PojoConstructorSyncBoxed,
} from '../src';

type Cfg = {
  b: string;
  a: number;
};

const ctor = new PojoConstructorSyncBoxed(
  createFieldDefinitionsAdapter({ src: 'sync-plain', dst: 'sync-boxed' })<Cfg>({
    b() {
      return '123';
    },
    a(_, { resolveCached }) {
      const bb = resolveCached.b();
      return Number(bb);
    },
  }),
);

console.log(ctor.buildSync());
