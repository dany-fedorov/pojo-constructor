import { PojoConstructorSyncAndAsyncBoxed } from '../src';

type Cfg = {
  a: number;
};

PojoConstructorSyncAndAsyncBoxed.create<Cfg>(null, {
  a() {
    return {
      sync: () => {
        return { value: 123 };
      },
    };
  },
});
