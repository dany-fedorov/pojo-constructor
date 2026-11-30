import {
  definePojoFor,
  definePojo,
  acquireFieldResultSync,
  acquireFieldResultAsync,
  requireFieldValueSync,
  requireFieldValueAsync,
  fieldFromResult,
  fieldFromValue,
  FieldValueRequiredError,
  FieldResolutionError,
  fieldFromAsync,
  fieldFromSync,
  fromSasBox,
  fromValBox,
  fromValBoxSnapshot,
  ValBoxSnapshotEmptyError,
  getFieldFailure,
} from '../src';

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
      buildName: 'settings',
    },
  );

  const settings = definition.select('primary', 'sibling');
  expect(
    (await settings.buildAsync({ input: { tenant: 'acme' } })).value,
  ).toStrictEqual({
    primary: 'acme/1/settings',
    sibling: 'acme/1',
  });
  expect(
    (await settings.buildAsync({ input: { tenant: 'acme' } })).value,
  ).toStrictEqual({
    primary: 'acme/2/settings',
    sibling: 'acme/2',
  });
  expect(
    (
      await definition
        .select('policy')
        .buildAsync({ input: { tenant: 'birch' } })
    ).value,
  ).toStrictEqual({ policy: 'birch/3' });
  expect(() => settings.buildSync({ input: { tenant: 'acme' } })).toThrow(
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

test('output selection evaluates each field once in first selection order', async () => {
  const evaluations: string[] = [];
  const definition = definePojo<{ first: number; second: number }>({
    first: () => ({ sync: () => ({ value: evaluations.push('first') }) }),
    second: () => ({ sync: () => ({ value: evaluations.push('second') }) }),
  });
  const projection = definition.selectOutputFields('second', 'first', 'second');
  expect(projection.buildSync().value).toStrictEqual({ second: 1, first: 2 });
  expect((await projection.buildAsync()).value).toStrictEqual({
    second: 3,
    first: 4,
  });
  expect(definition.selectOutputFields().buildSync().value).toStrictEqual({});
  expect(evaluations).toEqual(['second', 'first', 'second', 'first']);
  // A JavaScript caller can pass values outside the TypeScript signature.
  expect(() =>
    Reflect.apply(definition.selectOutputFields, definition, ['toString']),
  ).toThrow(/toString/);
  expect(() =>
    Reflect.apply(definition.selectOutputFields, definition, [Symbol('field')]),
  ).toThrow(/field/);
});

test('legacy options cannot alter the projection or swallow a field failure', async () => {
  const failure = new Error('policy unavailable');
  const options = {
    buildName: 'projection',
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

test('a partial async build reports a failure and exposes surviving fields', async () => {
  const failure = new Error('policy unavailable');
  const fields = definePojo<{ budget: number; port: number }>({
    budget: () => ({
      async: async () => {
        throw failure;
      },
    }),
    port: () => ({ sync: () => ({ value: 3000 }) }),
  }).select('budget', 'port');
  const failures: unknown[] = [];

  const result = await fields.buildPartialAsync({
    options: {
      onFieldError: async (error, { fieldName }) => {
        await Promise.resolve();
        failures.push([error, fieldName]);
      },
    },
  });

  void (() => {
    // @ts-expect-error A failed field may be missing from a partial build.
    const budget: number = result.value.budget;
    return budget;
  });
  expect(result.value).toStrictEqual({ port: 3000 });
  expect(failures).toEqual([[failure, 'budget']]);
  await expect(fields.async()).rejects.toThrow(failure);
});

test.each(['sync', 'async'] as const)(
  '%s dependencies inherit the invoking field input and preserve explicit undefined',
  async (mode) => {
    type Input = string | undefined;
    type Fields = { leaf: Input; relay: Input[]; result: Input[] };
    const definition = definePojo<Fields, Input>({
      leaf: (input) => ({ sync: () => ({ value: input }) }),
      relay: (input, { resolveCached, resolveUncached }) => ({
        sync: () => ({
          value: [
            input,
            resolveCached.leaf().sync().value,
            resolveUncached.leaf().sync().value,
            resolveCached.leaf(undefined).sync().value,
            resolveUncached.leaf(undefined).sync().value,
          ],
        }),
        async: async () => ({
          value: [
            input,
            (await resolveCached.leaf().async()).value,
            (await resolveUncached.leaf().async()).value,
            (await resolveCached.leaf(undefined).async()).value,
            (await resolveUncached.leaf(undefined).async()).value,
          ],
        }),
      }),
      result: (_, { resolveCached }) => resolveCached.relay('override'),
    }).select('result');

    expect((await definition[mode]('root')).value.result).toStrictEqual([
      'override',
      'override',
      'override',
      undefined,
      undefined,
    ]);
  },
);

test('a dependency read can inherit input but cannot override a required input with undefined', () => {
  const projection = definePojo<{ input: string; copy: string }, string>({
    input: (input) => ({ sync: () => ({ value: input }) }),
    copy: (_, { resolveCached }) => ({
      sync: () => {
        void (() => {
          // @ts-expect-error Unlike omission, an explicit override must be a string.
          resolveCached.input(undefined);
        });
        return resolveCached.input().sync();
      },
    }),
  }).select('copy');

  expect(projection.sync('root').value.copy).toBe('root');
});

test('a synchronous cycle reports the repeated dependency path', () => {
  const plan = definePojo<{ a: number; b: number }>({
    a: (_, { resolveCached }) => ({ sync: () => resolveCached.b().sync() }),
    b: (_, { resolveUncached }) => ({ sync: () => resolveUncached.a().sync() }),
  }).select('a');
  expect(() => plan.sync()).toThrow(/a -> b -> a/);
});

test('an async cycle between two concurrently started fields rejects', async () => {
  let release!: () => void;
  const bothStarted = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started = 0;
  async function rendezvous() {
    if (++started === 2) release();
    await bothStarted;
  }
  const plan = definePojo<{ a: number; b: number }>(
    {
      a: (_, { resolveCached }) => ({
        async: async () => {
          await rendezvous();
          return resolveCached.b().async();
        },
      }),
      b: (_, { resolveCached }) => ({
        async: async () => {
          await rendezvous();
          return resolveCached.a().async();
        },
      }),
    },
    { concurrency: 2 },
  ).select('a', 'b');

  await expect(plan.async()).rejects.toThrow(/a -> b -> a|b -> a -> b/);
}, 400);

test('an async cycle through uncached reads rejects across promise boundaries', async () => {
  let attempts = 0;
  const plan = definePojo<{ a: number; b: number }>({
    a: (_, { resolveUncached }) => ({
      async: async () => {
        if (++attempts > 4) throw new Error('test recursion limit');
        await Promise.resolve();
        return resolveUncached.b().async();
      },
    }),
    b: (_, { resolveUncached }) => ({
      async: async () => {
        await Promise.resolve();
        return resolveUncached.a().async();
      },
    }),
  }).select('a');
  await expect(plan.async()).rejects.toMatchObject({
    name: 'FieldDependencyCycleError',
    fieldPath: ['a', 'b', 'a'],
  });
});

test('a recursive field can build a dependency with a different input', async () => {
  const plan = definePojo<{ count: number }, number>({
    count: (input, { cache }) => ({
      async: async () => ({
        value:
          input === 0 ? 0 : 1 + (await cache.count(input - 1).async()).value,
      }),
    }),
  }).select('count');

  await expect(plan.async(3)).resolves.toMatchObject({ value: { count: 3 } });
});

test('variant overrides replace entire fields without rerunning dependent fields', () => {
  const result = definePojo<
    { price: number; total: number; optional?: string },
    undefined,
    string
  >({
    price: () => ({
      sync: () => ({
        value: 100,
        metadata: 'base price',
        variantOverrides: { trial: { value: 10 } },
      }),
    }),
    total: (_, { cache }) => ({
      sync: () => ({
        value: 2 * cache.price().sync().value,
        metadata: 'base total',
      }),
    }),
    optional: () => ({
      sync: () => ({ value: 'label', variantOverrides: { trial: {} } }),
    }),
  })
    .select('price', 'total', 'optional')
    .buildSync();

  expect(result.variants?.['trial']?.value).toStrictEqual({
    price: 10,
    total: 200,
  });
  expect(result.variants?.['trial']?.metadata).toStrictEqual({
    total: 'base total',
  });
});

test('named overrides from nested results compose with sibling overrides', () => {
  const child = definePojo<{ quota: number }>({
    quota: () => ({
      sync: () => ({ value: 100, variantOverrides: { trial: { value: 10 } } }),
    }),
  }).select('quota');
  const parent = definePojo<{ limits: { quota: number }; logging: boolean }>({
    limits: () => ({ sync: () => child.buildSync() }),
    logging: () => ({
      sync: () => ({
        value: true,
        variantOverrides: { trial: { value: false } },
      }),
    }),
  })
    .select('limits', 'logging')
    .buildSync();

  expect(parent.variants?.['trial']?.value).toStrictEqual({
    limits: { quota: 10 },
    logging: false,
  });
});

test.each([null, { sync: () => null }])(
  'malformed resolver acquisition or field result has a typed diagnostic in both modes',
  async (malformed) => {
    const plan = definePojo<{ port: number }>({
      port: () => malformed as never,
    }).select('port');

    for (const mode of ['buildSync', 'buildAsync'] as const) {
      let caught: unknown;
      try {
        await plan[mode]();
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(FieldResolutionError);
      expect(getFieldFailure(caught)).toMatchObject({
        fieldName: 'port',
        dependencyPath: [{ fieldName: 'port' }],
      });
    }
  },
);

test('a frozen application error keeps its identity and has a dependency diagnostic', async () => {
  const failure = Object.freeze(new Error('policy unavailable'));
  const plan = definePojo<{ policy: number; port: number }>({
    policy: () => ({
      async: async () => {
        throw failure;
      },
    }),
    port: (_, { cache }) => cache.policy(),
  }).select('port');

  await expect(plan.buildAsync()).rejects.toBe(failure);
  expect(
    getFieldFailure(failure)?.dependencyPath.map((field) => field.fieldName),
  ).toEqual(['port', 'policy']);
});

test('field inspection preserves value and metadata presence independently', () => {
  type Fields = { absent?: string; explicit: string | undefined };
  const result = definePojo<Fields, undefined, string | undefined>({
    absent: () => ({ sync: () => ({ metadata: 'not offered' }) }),
    explicit: () => ({
      sync: () => ({ value: undefined, metadata: undefined }),
    }),
  })
    .select('absent', 'explicit')
    .buildSync();

  expect(result.inspectFieldAt(['absent'])).toStrictEqual({
    value: { present: false },
    metadata: { present: true, value: 'not offered' },
  });
  expect(result.inspectFieldAt(['explicit'])).toStrictEqual({
    value: { present: true, value: undefined },
    metadata: { present: true, value: undefined },
  });
  expect(result.requireFieldAt(['explicit'])).toStrictEqual({
    value: undefined,
    metadata: undefined,
  });
  try {
    result.requireFieldAt(['absent']);
    throw new Error('expected required lookup to throw');
  } catch (error) {
    expect(error).toMatchObject({
      name: 'FieldPathNotFoundError',
      path: ['absent'],
      segmentIndex: 0,
    });
  }
});

test('named variant lookup returns an optional result and ignores prototype keys', () => {
  const plan = definePojo<{ budget: number }>({
    budget: () => ({
      sync: () => ({ value: 100, variantOverrides: { trial: { value: 10 } } }),
    }),
  })
    .select('budget')
    .buildSync();

  expect(plan.variantNamed('trial')?.value).toEqual({ budget: 10 });
  expect(plan.variantNamed('toString')).toBeUndefined();
  expect(plan.variants?.['toString']).toBeUndefined();
});

test('resolver context names reads by their cache behavior and identifies the build', () => {
  let reads = 0;
  type Fields = { counter: number; report: string };
  const definition = definePojo<Fields>(
    {
      counter: () => ({ sync: () => ({ value: ++reads }) }),
      report: (
        _,
        {
          fieldName,
          buildName,
          fieldDefinitions,
          resolveCached,
          resolveUncached,
        },
      ) => ({
        sync: () => {
          expect(typeof fieldDefinitions.counter).toBe('function');
          const first = resolveCached.counter().sync().value;
          const second = resolveCached.counter().sync().value;
          const third = resolveUncached.counter().sync().value;
          return {
            value: [fieldName, buildName, first, second, third].join('/'),
          };
        },
      }),
    },
    { buildName: 'configuration' },
  );
  expect(definition.selectOutputFields('report').buildSync().value).toEqual({
    report: 'report/configuration/1/1/2',
  });
});

test('field helpers defer acquisition and cached class reads expose both operations', async () => {
  let reads = 0;
  const direct = fieldFromSync(() => ({
    value: ++reads,
    metadata: 'sync' as const,
  }));
  const deferred = fieldFromAsync(async () => ({
    value: ++reads,
    metadata: 'async' as const,
  }));
  expect(reads).toBe(0);
  const definition = definePojo<{ count: number; derived: number }>({
    count: () => direct,
    derived: (_, { resolveCached }) =>
      fieldFromAsync(async () => ({
        value: (await resolveCached.count().async()).value + 1,
      })),
  });
  expect(
    (await definition.selectOutputFields('count', 'derived').buildAsync())
      .value,
  ).toEqual({ count: 1, derived: 2 });
  await expect(deferred.async()).resolves.toEqual({
    value: 2,
    metadata: 'async',
  });
  expect(direct.sync()).toEqual({ value: 3, metadata: 'sync' });
});

test('explicit acquisition operations preserve metadata, fallback, and undefined presence', async () => {
  const result = { value: 3, metadata: 'policy' };
  expect(acquireFieldResultSync(fieldFromResult(result))).toBe(result);
  await expect(acquireFieldResultAsync(fieldFromResult(result))).resolves.toBe(
    result,
  );
  expect(requireFieldValueSync(fieldFromValue(undefined))).toBeUndefined();
  await expect(requireFieldValueAsync(fieldFromValue(3))).resolves.toBe(3);
  expect(() =>
    requireFieldValueSync(fieldFromResult({ metadata: 'omitted' })),
  ).toThrow(FieldValueRequiredError);
  expect(() =>
    acquireFieldResultSync(fieldFromAsync(async () => ({ value: 5 }))),
  ).toThrow(/synchronous acquisition/);
});

test('Val Box snapshot conversion has a typed error for a required absent value', () => {
  const snapshot = {
    value: { present: false },
    metadata: { present: true, value: undefined },
    alias: 'detached',
  } as const;
  expect(fromValBoxSnapshot(snapshot)).toStrictEqual({ metadata: undefined });
  expect(() => fromValBoxSnapshot(snapshot, { requireValue: true })).toThrow(
    ValBoxSnapshotEmptyError,
  );
});

test('cycle detection distinguishes a cached key from an uncached input', () => {
  const projection = definePojo<{ count: number }, number>(
    {
      count: (input, { resolveUncached }) =>
        fieldFromSync(() => ({
          value: input === 0 ? 0 : 1 + resolveUncached.count(0).sync().value,
        })),
    },
    { cacheKeyFromConstructorInput: (input) => input - 1 },
  ).selectOutputFields('count');

  expect(projection.buildSync({ input: 1 }).value).toEqual({ count: 1 });
});

test('repeated input still forms a cycle when its cache key changes', async () => {
  let attempts = 0;
  const projection = definePojo<{ count: number }, number>(
    {
      count: (input, { resolveCached }) =>
        fieldFromAsync(async () => {
          if (++attempts > 3) throw new Error('test recursion limit');
          return resolveCached.count(input).async();
        }),
    },
    { cacheKeyFromConstructorInput: (input) => ({ input }) },
  ).selectOutputFields('count');

  await expect(projection.buildAsync({ input: 1 })).rejects.toMatchObject({
    name: 'FieldDependencyCycleError',
    fieldPath: ['count', 'count'],
  });
});

test('nested metadata lookup types reflect the value at the metadata path', () => {
  const definition = definePojo<
    { item: { units: number } },
    undefined,
    { units: string }
  >({
    item: () =>
      fieldFromResult({ value: { units: 2 }, metadata: { units: 'display' } }),
  });
  const result = definition.selectOutputFields('item').buildSync();
  const required = result.requireFieldAt(['item', 'units']).metadata;
  const inspected = result.inspectFieldAt(['item', 'units']).metadata;
  expect(required).toBe('display');
  expect(inspected).toEqual({ present: true, value: 'display' });
  void (() => {
    if (inspected.present && typeof inspected.value === 'string') {
      expect(inspected.value.toUpperCase()).toBe('DISPLAY');
    }
    // @ts-expect-error Nested metadata can be the string member, so callers must narrow it.
    const objectOnly: { units: string } | undefined = required;
    return objectOnly;
  });
});

test('partial builds collect failures while reading boxed field and variant channels', async () => {
  const getterError = new Error('cannot read value');
  const variantError = new Error('cannot read override');
  const projection = definePojo<{
    field: number;
    variant: number;
    good: number;
  }>({
    field: () =>
      fieldFromResult(
        Object.defineProperty({ value: 0 }, 'value', {
          get() {
            throw getterError;
          },
        }),
      ),
    variant: () =>
      fieldFromResult({
        value: 2,
        variantOverrides: {
          trial: Object.defineProperty({ value: 3 }, 'metadata', {
            get() {
              throw variantError;
            },
          }),
        },
      }),
    good: () => fieldFromValue(4),
  }).selectOutputFields('field', 'variant', 'good');
  const failures: unknown[] = [];
  const result = await projection.buildPartialAsync({
    options: {
      onFieldError: (error, { fieldName, fieldIndex, dependencyPath }) => {
        failures.push([error, fieldName, fieldIndex, dependencyPath[0]?.stage]);
      },
    },
  });
  expect(result.value).toEqual({ good: 4 });
  expect(result.variants).toBeUndefined();
  expect(failures).toEqual([
    [getterError, 'field', 0, 'field-assembly'],
    [variantError, 'variant', 1, 'field-assembly'],
  ]);
  expect(() => projection.buildSync()).toThrow(getterError);
  expect(getFieldFailure(getterError)?.dependencyPath).toEqual([
    { fieldName: 'field', stage: 'field-assembly' },
  ]);
});

test('inferred schemas reject definition maps with open template keys', () => {
  const definitions: Record<
    `field_${number}`,
    () => ReturnType<typeof fieldFromValue<number>>
  > = {
    field_2: () => fieldFromValue(2),
  };
  void (() => {
    // @ts-expect-error An open key pattern does not guarantee a resolver for each name.
    definePojo(definitions);
  });
  expect(
    definePojo({ field_2: definitions['field_2']! })
      .selectOutputFields('field_2')
      .buildSync().value,
  ).toEqual({ field_2: 2 });
});

test('standalone acquisition helpers keep distinct SAS Box result types per mode', async () => {
  const source = fromSasBox({
    sync: () => ({ value: 3 }),
    async: async () => ({ value: 'online' }),
  });
  const acquiredSync: number = acquireFieldResultSync(source).value;
  const acquiredAsync: string = (await acquireFieldResultAsync(source)).value;
  const requiredSync: number = requireFieldValueSync(source);
  const requiredAsync: string = await requireFieldValueAsync(source);
  expect([acquiredSync, acquiredAsync, requiredSync, requiredAsync]).toEqual([
    3,
    'online',
    3,
    'online',
  ]);
});

test('sync acquisition rejects promise envelopes but preserves a boxed promise value', async () => {
  const reason = new Error('misplaced rejected promise');
  const promise = Promise.reject(reason);
  const malformed = { sync: () => promise } as unknown as ReturnType<
    typeof fieldFromValue<number>
  >;
  const projection = definePojo<{ port: number }>({
    port: () => malformed,
  }).selectOutputFields('port');
  expect(() => projection.buildSync()).toThrow(
    /field result object.*thenable/i,
  );
  await expect(projection.buildAsync()).rejects.toThrow(
    /field result object.*thenable/i,
  );
  expect(() => acquireFieldResultSync(malformed)).toThrow(/thenable/i);
  const boxed = fieldFromValue(Promise.resolve(3));
  expect(acquireFieldResultSync(boxed)).toEqual({ value: boxed.sync().value });
});

test('projection builds use a request even when the input has its own input key', async () => {
  const projection = definePojo<{ port: number }, { input: number }>({
    port: ({ input }) => fieldFromValue(input),
  }).selectOutputFields('port');
  const request = { input: { input: 123 } };
  expect(projection.buildSync(request).value).toEqual({ port: 123 });
  await expect(projection.buildAsync(request)).resolves.toMatchObject({
    value: { port: 123 },
  });
  expect(projection.sync(request.input).value).toEqual({ port: 123 });
  void (() => {
    // @ts-expect-error Canonical projection builds require named input.
    projection.buildSync(request.input);
  });
});

test('partial output records field failures even when the caller omits a collector', async () => {
  const failure = new Error('not available');
  const projection = definePojo<{
    missing?: number;
    failed: number;
    available: number;
  }>({
    missing: () => fieldFromResult({}),
    failed: () =>
      fieldFromSync(() => {
        throw failure;
      }),
    available: () => fieldFromValue(3),
  }).selectOutputFields('missing', 'failed', 'available');
  const result = await projection.buildPartialAsync();
  expect(result.value).toEqual({ available: 3 });
  expect(result.failures).toEqual([
    {
      error: failure,
      context: {
        fieldName: 'failed',
        fieldIndex: 1,
        dependencyPath: [{ fieldName: 'failed', stage: 'sync-field-result' }],
      },
    },
  ]);
});

test('legacy stack setters cannot replace the original field error', async () => {
  const original = new Error('original failure');
  Object.defineProperty(original, 'pojoConstructorStack', {
    set() {
      throw new Error('legacy setter');
    },
  });
  const result = definePojo<{ field: number }>({
    field: () =>
      fieldFromSync(() => {
        throw original;
      }),
  }).selectOutputFields('field');
  expect(() => result.buildSync()).toThrow(original);
  const partial = await result.buildPartialAsync();
  expect(partial.failures[0]?.error).toBe(original);
  expect(getFieldFailure(original)?.fieldName).toBe('field');
});

test('path lookups traverse own callable properties and reject prototype paths', () => {
  const callable = Object.assign(() => 5, { label: 'own' });
  class Instance {
    inherited() {
      return 1;
    }
  }
  const result = definePojo({
    callable: () => fieldFromValue(callable),
    instance: () => fieldFromValue(new Instance()),
  })
    .selectOutputFields('callable', 'instance')
    .buildSync();
  expect(result.requireFieldAt(['callable', 'label']).value).toBe('own');
  expect(result.inspectFieldAt(['instance', 'inherited']).value.present).toBe(
    false,
  );
});

test('standalone acquisition diagnostics identify the supplied field', async () => {
  const options = { fieldName: 'port' };
  expect(() => requireFieldValueSync(fieldFromResult({}), options)).toThrow(
    FieldValueRequiredError,
  );
  try {
    acquireFieldResultSync(
      fieldFromAsync(async () => ({ value: 3 })),
      options,
    );
    throw new Error('expected mode error');
  } catch (error) {
    expect(error).toMatchObject({
      name: 'FieldResolutionError',
      fieldName: 'port',
    });
  }
  await expect(
    requireFieldValueAsync(fieldFromResult({}), options),
  ).rejects.toMatchObject({
    name: 'FieldValueRequiredError',
    fieldName: 'port',
  });
});

test('Val Box snapshot inference keeps statically present channels', () => {
  const result = fromValBoxSnapshot({
    value: { present: true, value: 5 },
    metadata: { present: true, value: 'origin' },
    alias: null,
  });
  const value: number = result.value;
  const metadata: string = result.metadata;
  expect([value, metadata]).toEqual([5, 'origin']);
});

test('input-first schema construction infers isolated fields and can stage a typed dependency graph', async () => {
  const configure = definePojoFor<{ port: number }>();
  const isolated = configure({
    port: ({ port }) => fieldFromValue(port),
  }).selectOutputFields('port');
  const inferred: number = isolated.buildSync({ input: { port: 55 } }).value
    .port;
  expect(inferred).toBe(55);

  const connected = configure
    .withFields<{ port: number; address: string }>({
      port: ({ port }) => fieldFromValue(port),
      address: (_input, { resolveCached }) =>
        fieldFromAsync(async () => ({
          value: ':' + (await resolveCached.port().async()).value,
        })),
    })
    .selectOutputFields('address');
  expect((await connected.buildAsync({ input: { port: 56 } })).value).toEqual({
    address: ':56',
  });
  void (() => {
    // @ts-expect-error This graph needs its declared input.
    connected.buildAsync();
  });
});

test('inference distinguishes guaranteed base values from variant omissions', () => {
  const projection = definePojo({
    limit: () =>
      fieldFromResult({
        value: 3,
        metadata: 'default' as const,
        variantOverrides: { hidden: { metadata: 'disabled' as const } },
      }),
  }).selectOutputFields('limit');
  const result = projection.buildSync();
  const base: number = result.value.limit;
  const metadata: 'default' | 'disabled' | undefined = result.requireFieldAt([
    'limit',
  ]).metadata;
  const alternative: number | undefined =
    result.variantNamed('hidden')?.value.limit;
  expect([base, metadata, alternative]).toEqual([3, 'default', undefined]);
  void (() => {
    const variant = result.variantNamed('hidden')!;
    // @ts-expect-error A variant can omit the base field.
    const mustBePresent: number = variant.value.limit;
    return mustBePresent;
  });
});

test('integer-like output fields follow selection for evaluation and numeric order for enumeration', () => {
  const reads: string[] = [];
  const projection = definePojo({
    '2': () =>
      fieldFromSync(() => {
        reads.push('2');
        return { value: 2 };
      }),
    '10': () =>
      fieldFromSync(() => {
        reads.push('10');
        return { value: 10 };
      }),
  }).selectOutputFields('10', '2');
  expect(Object.keys(projection.buildSync().value)).toEqual(['2', '10']);
  expect(reads).toEqual(['10', '2']);
});
