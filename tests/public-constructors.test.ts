import {
  PojoConstructorSyncBoxed,
  requireOutputFields,
  adaptConstructor,
  adaptFieldReads,
  fieldFromValue,
  requireFieldValueAsync,
  buildPojoFromClassAsync,
  UnknownOutputFieldError,
  adaptFieldDefinitions,
  buildPojoFromClassSync,
  preparePojoBuildFromClass,
  decoratePlainObject,
  decorateFieldResolvers,
  PojoConstructorAdapters,
  PojoConstructorDecorators,
  PojoConstructorAsync,
  PojoConstructorAsyncBoxed,
  type PojoConstructorSyncPlainFields,
  PojoConstructorSync,
  PojoConstructorSyncPlain,
  PojoConstructorSyncAndAsync,
  PojoConstructorSyncAndAsyncBoxed,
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

test('class field selection exposes a partial return type', () => {
  const selected = new PojoConstructorSync<{ port: number; quota: number }>(
    { port: () => 3000, quota: () => 100 },
    { keys: () => ['port'] },
  ).pojo();

  void (() => {
    // @ts-expect-error Configured selection can leave out a declared field.
    const quota: number = selected.quota;
    return quota;
  });
  expect(selected).toStrictEqual({ port: 3000 });
});

test('a prepared build keeps sync and async results distinct', async () => {
  const constructor = new PojoConstructorSyncAndAsync<{ result: number }>({
    result: () => ({ sync: () => 7, async: async () => 9 }),
  });
  const build = constructor.prepareBuild();
  expect(build.sync()).toStrictEqual({ result: 7 });
  await expect(build.async()).resolves.toStrictEqual({ result: 9 });
  expect(build.sync()).toStrictEqual({ result: 7 });
});

test('a completed async result cannot make an async-only field build synchronously', async () => {
  const build = new PojoConstructorSyncAndAsync<{ result: number }>({
    result: () => ({ async: async () => 9 }),
  }).prepareBuild();
  await expect(build.async()).resolves.toStrictEqual({ result: 9 });
  expect(() => build.sync()).toThrow(/does not have "sync"/);
});

test('plain-object decoration infers the callable fields and retains symbols', () => {
  const raw = Symbol('raw');
  const decorated = decoratePlainObject(
    { count: 3, [raw]: true },
    (source, key) => () => source[key] + 1,
  );
  const count: number = decorated.count();
  const flag: boolean = decorated[raw];
  expect([count, flag]).toEqual([4, true]);
});

test('a field decorator cannot claim an unrelated result shape', () => {
  void (() => {
    // @ts-expect-error The decorator no longer accepts an arbitrary output type.
    PojoConstructorDecorators.props<{ count(): number }, { invented: string }>(
      (_, key) => () => key.length,
    );
    // @ts-expect-error The wrapped resolver must preserve its result type.
    PojoConstructorDecorators.props<{ count(): number }>(() => () => 'wrong');
  });
  const decorate = decorateFieldResolvers<{ count(): number }>({
    count: (resolve) => () => resolve() + 1,
  });
  expect(decorate({ count: () => 1 }).count()).toBe(2);
});

test('adapter and constructor names explicitly identify plain and boxed fields', async () => {
  type Settings = { limit: number };
  const fields: PojoConstructorSyncPlainFields<Settings> = { limit: () => 5 };
  const source = new PojoConstructorSyncPlain(fields);
  const adapt = PojoConstructorAdapters.pojoConstructor({
    src: 'sync-plain',
    dst: 'async-boxed',
  });
  const adapted: PojoConstructorAsyncBoxed<Settings> = adapt(source);
  expect((await adapted.buildAsync()).value).toEqual({ limit: 5 });
  void (() => {
    PojoConstructorAdapters.pojoConstructor({
      src: 'async-boxed',
      // @ts-expect-error An async-only constructor cannot offer a sync build.
      dst: 'sync-plain',
    });
  });
});

test('combined boxed and plain reads statically expose sync and async acquisition', async () => {
  const plain = new PojoConstructorSyncAndAsync<{ base: number; next: number }>(
    {
      base: () => ({ sync: () => 4 }),
      next: (_, { resolveCached }) => ({
        sync: () => resolveCached.base().sync() + 1,
        async: async () => (await resolveCached.base().async()) + 2,
      }),
    },
  );
  const boxed = new PojoConstructorSyncAndAsyncBoxed<{
    base: number;
    next: number;
  }>({
    base: () => ({ async: async () => ({ value: 4 }) }),
    next: (_, { resolveUncached }) => ({
      sync: () => ({ value: resolveUncached.base().sync().value + 1 }),
      async: async () => ({
        value: (await resolveUncached.base().async()).value + 2,
      }),
    }),
  });
  expect(plain.prepareBuild().sync()).toEqual({ base: 4, next: 5 });
  await expect(plain.prepareBuild().async()).resolves.toEqual({
    base: 4,
    next: 6,
  });
  expect(() => boxed.prepareBuild().sync()).toThrow(/does not have "sync"/);
  expect((await boxed.prepareBuild().async()).value).toEqual({
    base: 4,
    next: 6,
  });
});

test('a prepared build routes field failures to the handler for the current mode', async () => {
  const failure = new Error('load failed');
  const events: string[] = [];
  const ctor = new PojoConstructorSyncAndAsync<{ field: number }>(
    {
      field: () => ({
        sync: () => {
          throw failure;
        },
        async: async () => {
          throw failure;
        },
      }),
    },
    {
      onFieldErrorSync: (error, { fieldName }) => {
        expect(error).toBe(failure);
        events.push(fieldName + '/sync');
      },
      onFieldErrorAsync: async (error, { fieldName }) => {
        expect(error).toBe(failure);
        await Promise.resolve();
        events.push(fieldName + '/async');
      },
    },
  );
  const build = ctor.prepareBuild();
  expect(build.sync()).toEqual({});
  expect(events).toEqual(['field/sync']);
  await expect(build.async()).resolves.toEqual({});
  expect(events).toEqual(['field/sync', 'field/async']);
});

test('a sync field error handler cannot return a promise', () => {
  const ctor = new PojoConstructorSync<{ field: number }>(
    {
      field: () => {
        throw new Error('failed');
      },
    },
    {
      // @ts-expect-error Sync handlers reject asynchronous functions in TypeScript.
      onFieldErrorSync: async () => {
        throw new Error('async handler failed');
      },
    },
  );
  expect(() => ctor.buildSync()).toThrow(/onFieldErrorSync.*synchronously/);
});

test('build requests accept options without a placeholder and label required input', async () => {
  type Settings = { result: string };
  const ctor = new PojoConstructorSync<Settings>({
    result: (_, { buildName }) => buildName,
  });
  expect(ctor.buildSync({ options: { buildName: 'requested' } })).toEqual({
    result: 'requested',
  });

  const named = new PojoConstructorAsync<Settings, string>(
    {
      result: async (input, { buildName }) => input + '/' + buildName,
    },
    { buildName: 'default' },
  );
  await expect(
    named.buildAsync({ input: 'tenant', options: { buildName: 'request' } }),
  ).resolves.toEqual({ result: 'tenant/request' });
  await expect(named.pojo('tenant')).resolves.toEqual({
    result: 'tenant/default',
  });
  void (() => {
    // @ts-expect-error A request cannot omit required input.
    named.buildAsync({ options: {} });
  });
});

test('class wrappers distinguish immediate builds and reusable prepared handles', async () => {
  type Settings = { name: string };
  class Fields {
    constructor(readonly tenant: string) {}
    name(input: string) {
      return { value: this.tenant + '/' + input };
    }
  }
  class Combined {
    constructor(readonly tenant: string) {}
    name() {
      return { sync: () => ({ value: this.tenant }) };
    }
  }
  expect(
    buildPojoFromClassSync<Settings, string>(Fields, { input: 'west' }).value,
  ).toEqual({ name: 'west/west' });
  const prepared = preparePojoBuildFromClass<Settings, string>(Combined, {
    input: 'east',
  });
  expect(prepared.buildSync().value).toEqual({ name: 'east' });
  expect((await prepared.buildAsync()).value).toEqual({ name: 'east' });
});

test('named adapter operations and decorators compose through the same build', () => {
  type Settings = { limit: number };
  type Fields = PojoConstructorSyncPlainFields<Settings>;
  const fields = adaptFieldDefinitions({ src: 'plain', dst: 'sync-plain' })({
    limit: 5,
  });
  const decorate = decorateFieldResolvers<Fields>({
    limit:
      (resolve) =>
      (...args) =>
        resolve(...args) + 1,
  });
  expect(new PojoConstructorSyncPlain(decorate(fields)).buildSync()).toEqual({
    limit: 6,
  });
});

test('class output fields preserve explicit order and support a field comparator', () => {
  const ctor = new PojoConstructorSync<{ earlier: string; later: string }>(
    {
      earlier: () => 'early',
      later: () => 'late',
    },
    { outputFields: ['later', 'earlier', 'later'] },
  );
  expect(Object.keys(ctor.buildSync())).toEqual(['later', 'earlier']);
  expect(
    Object.keys(
      ctor.buildSync({
        options: {
          compareFields: (first, second) => first.localeCompare(second),
        },
      }),
    ),
  ).toEqual(['earlier', 'later']);
  expect(ctor.buildSync({ options: { outputFields: [] } })).toEqual({});
});

test('async concurrency uses stable failure indexes and rejects invalid limits', async () => {
  const diagnostics: Array<[string, number]> = [];
  const ctor = new PojoConstructorAsync<{ first: number; second: number }>(
    {
      first: async () => {
        throw new Error('failed first');
      },
      second: async () => {
        throw new Error('failed second');
      },
    },
    {
      outputFields: ['second', 'first'],
      concurrency: 2,
      onFieldErrorAsync: (_, { fieldName, fieldIndex }) => {
        diagnostics.push([fieldName, fieldIndex]);
      },
    },
  );
  await expect(ctor.buildAsync()).resolves.toEqual({});
  expect(diagnostics.sort((a, b) => a[1] - b[1])).toEqual([
    ['second', 0],
    ['first', 1],
  ]);
  for (const concurrency of [0, -1, NaN, 2.5]) {
    await expect(ctor.buildAsync({ options: { concurrency } })).rejects.toThrow(
      /concurrency/,
    );
  }
  await expect(
    ctor.buildAsync({ options: { concurrency: Infinity } }),
  ).resolves.toEqual({});
});

test('explicit output selection throws a recognizable error for an unknown field', () => {
  const ctor = new PojoConstructorSync<{ first: number }>({ first: () => 1 });
  expect(typeof ctor.fieldDefinitions.first).toBe('function');
  const call = () =>
    Reflect.apply(ctor.buildSync, ctor, [
      {
        options: { outputFields: ['toString'] },
      },
    ]);
  expect(call).toThrow(UnknownOutputFieldError);
  expect(call).toThrow(/toString/);
});

test.each(['sync-first', 'async-first'])(
  'prepared plain and adapted constructors share their sync fallback (%s)',
  async (order) => {
    let plainReads = 0;
    let adaptedReads = 0;
    const plain = new PojoConstructorSyncAndAsync<{ count: number }>({
      count: () => ({ sync: () => ++plainReads }),
    }).prepareBuild();
    const source = new PojoConstructorSyncPlain<{ count: number }>({
      count: () => ++adaptedReads,
    });
    const boxed = PojoConstructorAdapters.pojoConstructor({
      src: 'sync-plain',
      dst: 'sync-and-async-boxed',
    })(source).prepareBuild();

    if (order === 'sync-first') {
      expect(plain.buildSync()).toEqual({ count: 1 });
      expect(boxed.buildSync().value).toEqual({ count: 1 });
      await expect(plain.buildAsync()).resolves.toEqual({ count: 1 });
      expect((await boxed.buildAsync()).value).toEqual({ count: 1 });
    } else {
      await expect(plain.buildAsync()).resolves.toEqual({ count: 1 });
      expect((await boxed.buildAsync()).value).toEqual({ count: 1 });
      expect(plain.buildSync()).toEqual({ count: 1 });
      expect(boxed.buildSync().value).toEqual({ count: 1 });
    }
    expect([plainReads, adaptedReads]).toEqual([1, 1]);
  },
);

test('modern class helpers keep the real instance for private state and ordinary calls', async () => {
  const factors = new WeakMap<Fields, number>();
  class Fields {
    constructor(readonly input: number) {
      factors.set(this, 2);
    }
    readonly adjust = (amount: number) => amount + 1;

    calculate(amount: number) {
      const factor = factors.get(this);
      if (factor === undefined) throw new Error('Invalid field receiver');
      return factor * this.adjust(amount);
    }

    count() {
      return { value: this.calculate(this.input) };
    }
    async total() {
      return { value: this.calculate(this.input) };
    }
    combined() {
      return { sync: () => ({ value: this.calculate(this.input) }) };
    }
  }

  const result = buildPojoFromClassSync<{ count: number }, number>(Fields, {
    input: 6,
    options: { outputFields: ['count'] },
  });
  expect(result.value).toEqual({ count: 14 });
  const asyncResult = await buildPojoFromClassAsync<{ total: number }, number>(
    Fields,
    {
      input: 8,
      options: { outputFields: ['total'] },
    },
  );
  expect(asyncResult.value).toEqual({ total: 18 });
  const prepared = preparePojoBuildFromClass<{ combined: number }, number>(
    Fields,
    {
      input: 10,
      options: { outputFields: ['combined'] },
    },
  );
  expect(prepared.buildSync().value).toEqual({ combined: 22 });
  expect((await prepared.buildAsync()).value).toEqual({ combined: 22 });
});

test('async plain builds reject a callable then field without invoking it', async () => {
  const then = jest.fn(() => 2);
  const plain = new PojoConstructorAsync<{ then: () => number }>({
    then: async () => then,
  });
  const prepared = new PojoConstructorSyncAndAsync<{ then: () => number }>({
    then: () => ({ sync: () => then }),
  }).prepareBuild();

  await expect(plain.buildAsync()).rejects.toMatchObject({
    name: 'AsyncPlainThenableError',
    fieldName: 'then',
  });
  await expect(prepared.buildAsync()).rejects.toMatchObject({
    name: 'AsyncPlainThenableError',
    fieldName: 'then',
  });
  expect(prepared.buildSync().then).toBe(then);
  expect(then).not.toHaveBeenCalled();
  const ordinary = new PojoConstructorAsync<{ then: number }>({
    then: async () => 2,
  });
  await expect(ordinary.buildAsync()).resolves.toEqual({ then: 2 });
}, 350);

test('async unboxing types and values reflect promise assimilation', async () => {
  const value = Promise.resolve(4);
  const asyncReads = adaptFieldReads({ src: 'plain', dst: 'async-plain' })({
    value,
  });
  const combinedReads = adaptFieldReads({
    src: 'plain',
    dst: 'sync-and-async-plain',
  })({ value });
  const unboxed = requireFieldValueAsync(fieldFromValue(value));
  const asyncRead: Promise<number> = asyncReads.value();
  const combinedRead: Promise<number> = combinedReads.value().async!();
  const helperRead: Promise<number> = unboxed;
  const constructor = adaptConstructor({ src: 'plain', dst: 'async-plain' })({
    value,
  });
  const built: number | undefined = (await constructor.buildAsync()).value;
  expect(built).toBe(4);
  expect(combinedReads.value().sync!()).toBe(value);
  await expect(
    Promise.all([asyncRead, combinedRead, helperRead]),
  ).resolves.toEqual([4, 4, 4]);
});

test('combined plain build declarations retain raw sync and awaited async values', async () => {
  const value = Promise.resolve(4);
  const plain = new PojoConstructorSyncAndAsync<{ value: Promise<number> }>({
    value: () => ({ sync: () => value, async: async () => 6 }),
  }).prepareBuild();
  const syncValue: Promise<number> | undefined = plain.buildSync().value;
  const asyncValue: Promise<number> | number | undefined = (
    await plain.buildAsync()
  ).value;
  void (() => {
    // @ts-expect-error A combined async build may contain an awaited number.
    const nestedPromise: Promise<number> | undefined = asyncValue;
    return nestedPromise;
  });
  expect(syncValue).toBe(value);
  expect(asyncValue).toBe(6);
});

test('prepared builds retry a failed async acquisition without discarding successful fields', async () => {
  let attempts = 0;
  let stableReads = 0;
  const error = new Error('try again');
  const build = new PojoConstructorSyncAndAsync<{
    retry: number;
    stable: number;
  }>(
    {
      retry: () => ({
        async: async () => {
          if (++attempts === 1) throw error;
          return 3;
        },
      }),
      stable: () => ({ async: async () => ++stableReads }),
    },
    { outputFields: ['stable', 'retry'] },
  ).prepareBuild();
  await expect(build.buildAsync()).rejects.toThrow(error);
  await expect(build.buildAsync()).resolves.toEqual({ stable: 1, retry: 3 });
  expect([stableReads, attempts]).toEqual([1, 2]);
});

test('constructor decorators use the declared representation before adaptation', async () => {
  const raw = new PojoConstructorSyncPlain<{ amount: number }>(
    {
      amount: () => 3,
    },
    {
      fieldDecorators: [
        (fields) =>
          decorateFieldResolvers(fields, {
            amount:
              (resolve) =>
              (...args) =>
                resolve(...args) * 2,
          }),
      ],
    },
  );
  const value: number = requireOutputFields(raw.buildSync(), 'amount').amount;
  expect(value).toBe(6);
  const lifted = adaptConstructor({ src: 'sync-plain', dst: 'async-boxed' })(
    raw,
  );
  expect((await lifted.buildAsync()).requireFields('amount').value.amount).toBe(
    6,
  );

  const boxed = new PojoConstructorSyncBoxed<{ amount: number }>({
    amount: () => ({ value: 2 }),
  });
  const result = boxed.buildSync({
    options: {
      fieldDecorators: [
        (fields) =>
          decorateFieldResolvers(fields, {
            amount:
              (resolve) =>
              (...args) => ({ value: resolve(...args).value + 4 }),
          }),
      ],
    },
  });
  const amount: number = result.requireFields('amount').value.amount;
  expect(amount).toBe(6);
  expect(() =>
    boxed.buildSync({ options: { outputFields: [] } }).requireFields('amount'),
  ).toThrow();
});
