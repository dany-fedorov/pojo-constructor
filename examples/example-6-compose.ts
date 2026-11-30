import { definePojo, PojoConstructorSyncBoxed } from '../src';

type Top = {
  a: {
    b: 1;
    c: string;
  };
};

const acon = definePojo<Top['a']>({
  b() {
    return { sync: () => ({ value: 1 }) };
  },

  c() {
    return { sync: () => ({ value: 'hey', metadata: 'hoh' }) };
  },
}).selectOutputFields('b', 'c');

const top = new PojoConstructorSyncBoxed<Top>({
  a() {
    return acon.buildSync();
  },
});

const result = top.buildSync();
console.log(result.requireFieldAt(['a', 'b'])); // { value: 1 }
console.log(result.requireFieldAt(['a', 'c'])); // { value: 'hey', metadata: 'hoh' }
