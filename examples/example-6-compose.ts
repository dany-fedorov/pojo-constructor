import { PojoConstructorSyncBoxed } from '../src';

type Top = {
  a: {
    b: 1;
    c: string;
  };
};

const acon = new PojoConstructorSyncBoxed<Top['a']>({
  b() {
    return {
      value: 1,
    };
  },

  c() {
    return {
      value: 'hey',
      metadata: 'hoh',
    };
  },
});

const top = new PojoConstructorSyncBoxed<Top>({
  a() {
    return acon.pojo();
  },
});

const result = top.pojo();
console.log(result.get(['a', 'b'])); // { value: 1 }
console.log(result.get(['a', 'c'])); // { value: 'hey', metadata: 'hoh' }
