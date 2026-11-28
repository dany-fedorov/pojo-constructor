import {
  decoratePlainObject,
  PojoConstructorAdapters,
  PojoConstructorAsync,
  PojoConstructorAsyncBoxed,
  PojoConstructorSync,
  PojoConstructorSyncAndAsync,
  PojoConstructorSyncProps,
  PojoConstructorSyncHelpersHost,
  PojoConstructorSyncProxy,
} from '../src';

test('frozen definitions retain their own and inherited fields through decoration', () => {
  class Definition {
    base = () => 3;
    total() {
      return this.base() * 2;
    }
  }
  const fields = Object.freeze(new Definition());
  const ctor = new PojoConstructorSync<{ base: number; total: number }>(fields);
  expect(ctor.pojo()).toStrictEqual({ base: 3, total: 6 });

  const decorated = decoratePlainObject(
    fields,
    (target, key) => () => target[key](),
  ) as Definition;
  expect(Object.getPrototypeOf(decorated)).toBe(Definition.prototype);
  expect(Object.keys(decorated)).toEqual(['base']);
  expect(decorated.base()).toBe(3);
  expect(decorated.total()).toBe(6);
});

test('nested this reads receive the build input, their own helpers and class data', () => {
  type Fields = { leaf: string; middle: string; root: string };
  class Definition {
    prefix = 'tenant';
    leaf(
      input: string,
      { key }: PojoConstructorSyncHelpersHost<Fields, string>,
    ) {
      return [this.prefix, input, key].join('/');
    }
    middle(this: PojoConstructorSyncProxy<Fields, string>) {
      return this.leaf();
    }
    root(this: PojoConstructorSyncProxy<Fields, string>) {
      return this.middle();
    }
  }
  const ctor = new PojoConstructorSync<Fields, string>(new Definition(), {
    keys: () => ['root'],
  });
  expect(ctor.pojo('acme')).toStrictEqual({ root: 'tenant/acme/leaf' });
});

test('async boxed fields report every nested this read to the catch handler', async () => {
  type Fields = { leaf: string; middle: string; root: string };
  const paths: string[][] = [];
  const ctor = new PojoConstructorAsyncBoxed<Fields>(
    {
      async leaf() {
        throw new Error('no tenant');
      },
      async middle() {
        return this.leaf();
      },
      async root(...args) {
        return this.middle(...args);
      },
    },
    {
      keys: () => ['root'],
      catch: (_, info) => paths.push(info.keysStack.map((entry) => entry.key)),
    },
  );
  expect((await ctor.pojo()).value).toStrictEqual({});
  expect(paths).toEqual([['root', 'middle', 'leaf']]);
});

test.each([
  ['frozen', Object.freeze(new Error('unavailable'))],
  ['mutable', new Error('unavailable')],
])(
  'a reused %s error keeps its identity and each build reports its own path',
  async (_, failure) => {
    type Fields = { leaf: number; root: number };
    const errors: unknown[] = [];
    const paths: string[][] = [];
    const ctor = new PojoConstructorSyncAndAsync<Fields>(
      {
        leaf: () => ({
          sync: () => {
            throw failure;
          },
        }),
        root: (_, { cache }) => cache.leaf(),
      },
      {
        catch(error, { keysStack }) {
          errors.push(error);
          paths.push(keysStack.map((entry) => entry.key));
        },
      },
    );
    ctor.pojo(undefined, { keys: () => ['root'] }).sync();
    await ctor.pojo(undefined, { keys: () => ['leaf'] }).async();
    expect(errors[0]).toBe(failure);
    expect(errors[1]).toBe(failure);
    expect(paths).toEqual([['root', 'leaf'], ['leaf']]);
  },
);

test('extend a sync definition with a field that reads a raw cached value', () => {
  const base = {
    price: (input) => input,
  } satisfies PojoConstructorSyncProps<{ price: number }, number>;
  const extended = PojoConstructorSync.create<
    { price: number; total: number },
    number
  >(null, {
    ...base,
    total: (_, { cache }) => 2 * cache.price(),
  });
  expect(extended.pojo(3)).toEqual({ price: 3, total: 6 });
});

test('async constructors await raw values and accept no input by default', async () => {
  const ctor = PojoConstructorAsync.new<{ enabled: boolean }>({
    enabled: async (input) => {
      const absent: undefined = input;
      return absent === undefined;
    },
  });
  expect(await ctor.pojo()).toEqual({ enabled: true });
  void (async () => {
    // @ts-expect-error The default input type is undefined.
    await ctor.pojo('unused');
  });
});

test('combined constructors retain both acquisition modes', async () => {
  const ctor = new PojoConstructorSyncAndAsync<{ result: number }>({
    result: () => ({ sync: () => 7, async: async () => 9 }),
  });
  const build = ctor.pojo();
  expect(build.sync()).toEqual({ result: 7 });
  expect(await ctor.pojo().async()).toEqual({ result: 9 });
});

test('boxed constructors type-check field metadata and cached reads', async () => {
  type Source = 'policy' | 'default';
  const ctor = new PojoConstructorAsyncBoxed<
    { quota: number; limit: number },
    string,
    Source
  >({
    quota: async () => ({ value: 3, metadata: 'policy' }),
    limit: async (_, { cache }) => {
      const { value, metadata } = await cache.quota();
      return { value: value * 2, metadata: metadata ?? 'default' };
    },
  });
  const result = await ctor.pojo('acme');
  const source: Source | undefined = result.get(['limit'] as const).metadata;
  expect(source).toBe('policy');
  expect(result.value.limit).toBe(6);
  void (() => {
    new PojoConstructorAsyncBoxed<{ quota: number }, string, Source>({
      // @ts-expect-error A boxed field must return the declared metadata type.
      quota: async () => ({ value: 0, metadata: 'typo' }),
    });
  });
});

test('constructor adapters preserve raw definitions, input and options across modes', async () => {
  const input = new PojoConstructorSync<{ field: string }, string>(
    { field: (tenant, { constructorName }) => tenant + '/' + constructorName },
    { name: 'settings' },
  );
  const boxed = PojoConstructorAdapters.pojoConstructor({
    src: 'sync-unboxed',
    dst: 'async',
  })(input);
  expect((await boxed.pojo('birch')).value).toEqual({
    field: 'birch/settings',
  });
  const raw = PojoConstructorAdapters.pojoConstructor({
    src: 'async',
    dst: 'async-unboxed',
  })(boxed);
  expect(await raw.pojo('acme')).toEqual({ field: 'acme/settings' });
  const combined = PojoConstructorAdapters.pojoConstructor({
    src: 'plain',
    dst: 'sync-and-async-unboxed',
  })({ field: 0 });
  expect(combined.pojo().sync()).toEqual({ field: 0 });
});

test('async uncached field dependencies inherit the current build input', async () => {
  const ctor = new PojoConstructorAsync<{ base: number; copy: number }, number>(
    {
      base: async (input) => input,
      copy: async (_, { proxy }) => proxy.base(),
    },
  );
  expect(await ctor.pojo(7, { keys: () => ['copy'] })).toEqual({ copy: 7 });
});

test('rebuilding a plain object retains an explicitly named empty variant', async () => {
  const rebuild = PojoConstructorAdapters.pojoConstructor({
    src: 'plain',
    dst: 'sync-and-async',
  });
  const build = rebuild({}, { variants: { preview: { value: {} } } }).pojo();
  expect(build.sync().variants?.['preview']?.value).toStrictEqual({});
  expect((await build.async()).variants?.['preview']?.value).toStrictEqual({});
});

test('an overriding field is selected once when a class extends a definition', () => {
  const failures: string[] = [];
  class Defaults {
    limit(): number {
      return 1;
    }
  }
  class Tenant extends Defaults {
    override limit(): number {
      throw new Error('missing policy');
    }
  }
  const ctor = new PojoConstructorSync(new Tenant());
  expect(
    ctor.pojo(undefined, { catch: (_, { key }) => failures.push(key) }),
  ).toEqual({});
  expect(failures).toEqual(['limit']);
});
