import { definePojo, fromSasBox, fromValBox } from '../src';

test('a projection shares in-flight private dependencies and starts fresh on each build', async () => {
  type Input = { tenant: string };
  type All = {
    policy: string;
    primary: string;
    sibling: string;
    unused: number;
  };
  let reads = 0;
  const definition = definePojo<All, Input>(
    {
      policy: (input) => ({
        async: async () => ({ value: input.tenant + '/' + ++reads }),
      }),
      primary: ({ tenant }, { cache, constructorName }) => ({
        async: async () => ({
          value:
            (await cache.policy({ tenant }).async!()).value +
            '/' +
            constructorName,
        }),
      }),
      sibling: ({ tenant }, { cache }) => cache.policy({ tenant }),
      unused: () => {
        throw new Error('an unselected, unused field was evaluated');
      },
    },
    {
      concurrency: 2,
      cacheKeyFromConstructorInput: ({ tenant }) => tenant,
      name: 'settings',
    },
  );

  const settings = definition.select('primary', 'sibling');
  expect((await settings.async({ tenant: 'acme' })).value).toStrictEqual({
    primary: 'acme/1/settings',
    sibling: 'acme/1',
  });
  expect((await settings.async({ tenant: 'acme' })).value).toStrictEqual({
    primary: 'acme/2/settings',
    sibling: 'acme/2',
  });
  expect(
    (await definition.select('policy').async({ tenant: 'birch' })).value,
  ).toStrictEqual({ policy: 'birch/3' });
  expect(() => settings.sync({ tenant: 'acme' })).toThrow(
    /does not have "sync"/,
  );
});

test('projection filters private values, provenance and variants', async () => {
  type All = {
    budget: number;
    optional?: string;
    hidden: string;
    present: undefined;
  };
  const definition = definePojo<All, undefined, string>({
    budget: () => ({
      sync: () => ({
        value: 0,
        metadata: 'policy',
        variants: { trial: { value: 10, metadata: 'trial' } },
      }),
    }),
    optional: () => ({ sync: () => ({ metadata: 'absent' }) }),
    hidden: () => ({
      sync: () => ({
        value: 'private',
        variants: { private: { value: 'also private' } },
      }),
    }),
    present: () => ({ sync: () => ({ value: undefined }) }),
  });
  const projection = definition.select('budget', 'optional', 'present');
  const result = await projection.async();

  expect(result.value).toStrictEqual({ budget: 0, present: undefined });
  expect(result.metadata).toStrictEqual({
    budget: 'policy',
    optional: 'absent',
  });
  expect(result.get(['budget'])).toStrictEqual({
    value: 0,
    metadata: 'policy',
  });
  expect(result.variants?.['trial']?.value).toStrictEqual({
    budget: 10,
    present: undefined,
  });
  expect(result.variants?.['trial']?.metadata).toStrictEqual({
    budget: 'trial',
    optional: 'absent',
  });
  expect(result.variants?.['private']).toBeUndefined();
});

test('projection validates runtime keys and deduplicates repeated fields', () => {
  let evaluations = 0;
  const definition = definePojo<{ field: number }>({
    field: () => ({ sync: () => ({ value: ++evaluations }) }),
  });

  expect(definition.select('field', 'field').sync().value).toStrictEqual({
    field: 1,
  });
  expect(definition.select().sync().value).toStrictEqual({});
  expect(evaluations).toBe(1);
  // A dynamic JavaScript caller may pass keys outside the TypeScript signature.
  expect(() =>
    Reflect.apply(definition.select, definition, ['toString']),
  ).toThrow(/toString/);
  expect(() =>
    Reflect.apply(definition.select, definition, [Symbol('field')]),
  ).toThrow(/field/);
});

test('legacy options cannot alter the projection or swallow a field failure', async () => {
  const failure = new Error('policy unavailable');
  const options = {
    name: 'projection',
    keys: () => [],
    sortKeys: () => [],
    propsDecorators: [() => ({})],
    catch: () => undefined,
  };
  const projection = definePojo<{ hidden: never; budget: never }>(
    {
      hidden: () => ({
        sync: () => {
          throw failure;
        },
      }),
      budget: (_, { cache }) => cache.hidden(),
    },
    options,
  ).select('budget');

  expect(() => projection.sync()).toThrow(failure);
  await expect(projection.async()).rejects.toMatchObject({
    message: 'policy unavailable',
    pojoConstructorStack: [{ key: 'budget' }, { key: 'hidden' }],
  });
});

test('async projection rejects errors thrown during setup', async () => {
  const projection = definePojo<{ budget: number }>(
    {
      budget: () => ({ sync: () => ({ value: 1 }) }),
    },
    { concurrency: -1 },
  ).select('budget');

  await expect(projection.async()).rejects.toThrow(/concurrency/);
});

test('fromSasBox retains each mode, its receiver and raw business-shaped values', async () => {
  const raw = { sync: () => 30, async: async () => 60, value: 'business' };
  const source = {
    result: { value: raw },
    sync() {
      return this.result;
    },
    async() {
      return {
        then: (resolve: (value: { value: typeof raw }) => unknown) =>
          Promise.resolve(
            resolve({ value: { ...this.result.value, value: 'remote' } }),
          ),
      } as PromiseLike<{ value: typeof raw }>;
    },
  };
  const projection = definePojo<{ business: typeof raw }>({
    business: () => fromSasBox(source),
  }).select('business');

  expect(projection.sync().value.business).toBe(raw);
  expect((await projection.async()).value.business).toStrictEqual({
    ...raw,
    value: 'remote',
  });
});

test('fromSasBox accepts a source that explicitly lacks sync', async () => {
  const projection = definePojo<{ budget: number }>({
    budget: () =>
      fromSasBox({
        sync: undefined,
        async: async () => ({ value: 8 }),
      }),
  }).select('budget');

  expect((await projection.async()).value).toEqual({ budget: 8 });
  expect(() => projection.sync()).toThrow(/does not have "sync"/);
});

test('fromValBox translates value and metadata presence independently', () => {
  const definition = definePojo<
    { absent?: number; present: undefined },
    undefined,
    undefined
  >({
    absent: () => ({
      sync: () =>
        fromValBox({
          value: { present: false },
          metadata: { present: true, value: undefined },
          alias: 'metadata only',
        }),
    }),
    present: () => ({
      sync: () =>
        fromValBox(
          {
            value: { present: true, value: undefined },
            metadata: { present: false },
            alias: 'explicitly undefined',
          },
          { requireValue: true },
        ),
    }),
  });
  const result = definition.select('absent', 'present').sync();

  expect(result.value).toStrictEqual({ present: undefined });
  expect(result.metadata).toStrictEqual({ absent: undefined });
  expect(
    fromValBox({
      value: { present: false },
      metadata: { present: false },
      alias: 'empty',
    }),
  ).toStrictEqual({});
  expect(() =>
    fromValBox(
      {
        value: { present: false },
        metadata: { present: false },
        alias: 'empty',
      },
      { requireValue: true },
    ),
  ).toThrow(/value/i);
});

test('projected paths use the fields and metadata that are present on the result', () => {
  const projection = definePojo<
    {
      constructor: number;
      toString?: string;
      __proto__?: string;
      label: string;
    },
    undefined,
    string
  >({
    constructor: () => ({ sync: () => ({ value: 0 }) }),
    toString: () => ({ sync: () => ({}) }),
    ['__proto__']: () => ({ sync: () => ({}) }),
    label: () => ({ sync: () => ({ value: 'present', metadata: 'policy' }) }),
  }).select('constructor', 'toString', '__proto__', 'label');

  const result = projection.sync();
  expect(result.get(['constructor'])).toStrictEqual({ value: 0 });
  expect(() => result.get(['toString'])).toThrow(/No value/);
  expect(() => result.get(['__proto__'])).toThrow(/No value/);
});
