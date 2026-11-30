import {
  createFieldReadsAdapter,
  adaptConstructor,
  adaptFieldResolver,
  adaptFieldReads,
  PojoConstructorCannotSyncResolveError,
  adaptFieldDefinitions,
  UnknownOutputFieldError,
  PojoConstructorAdapters,
  decorateFieldResolvers,
  PojoConstructorSyncAndAsyncBoxedProps as PojoConstructorSyncAndAsyncProps,
  PojoConstructorAsyncBoxed as PojoConstructorAsync,
  PojoConstructorSyncBoxed as PojoConstructorSync,
  PojoConstructorSyncAndAsyncBoxed as PojoConstructorSyncAndAsync,
} from '../src';

describe('PojoConstructorAdapters.proxy', function () {
  test('sync 2 sync', () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'sync',
      dst: 'sync',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
    const fieldRes = adapted.field();
    expect(fieldRes.value).toBe(fieldVal);
  });

  test('sync 2 async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'sync',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    const fieldRes = await adapted.field();
    expect(fieldRes.value).toBe(fieldVal);
  });

  test('sync 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'sync',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    const fieldResSync = adapted.field().sync!();
    expect(fieldResSync.value).toBe(fieldVal);
    const fieldResAsync = await adapted.field().async!();
    expect(fieldResAsync.value).toBe(fieldVal);
  });

  test('async 2 sync', async () => {
    expect.assertions(1);
    try {
      PojoConstructorAdapters.proxy({
        src: 'async',
        // @ts-expect-error Async-only fields cannot be converted to sync.
        dst: 'sync',
      });
    } catch (caught) {
      expect(caught).toMatchInlineSnapshot(
        `[Error: Cannot adapt async to sync]`,
      );
    }
  });

  test('async 2 async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'async',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => Promise.resolve({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
    const fieldRes = await adapted.field();
    expect(fieldRes.value).toBe(fieldVal);
  });

  test('async 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'async',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => Promise.resolve({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    expect('sync' in adapted.field()).toBe(false);
    const fieldResAsync = await adapted.field().async!();
    expect(fieldResAsync.value).toBe(fieldVal);
  });

  test('sync-and-async 2 sync', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'sync-and-async',
      dst: 'sync',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ sync: () => ({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    const fieldRes = adapted.field();
    expect(fieldRes.value).toBe(fieldVal);
  });

  /**
   * Not a valid test case, sync-and-async proxy based on sync-only props provider will have an async that falls back on sync
   */
  test('sync-and-async (sync) 2 async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'sync-and-async',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ sync: () => ({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    const fieldRes = await adapted.field();
    expect(fieldRes.value).toBe(fieldVal);
  });

  test('sync-and-async (async) 2 async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'sync-and-async',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ async: () => Promise.resolve({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    const fieldRes = await adapted.field();
    expect(fieldRes.value).toBe(fieldVal);
  });

  test('sync-and-async (sync) 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'sync-and-async',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ sync: () => ({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
    const fieldResSync = adapted.field().sync!();
    expect(fieldResSync.value).toBe(fieldVal);
  });

  test('sync-and-async (async) 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'sync-and-async',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ async: () => Promise.resolve({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
    const fieldResSync = await adapted.field().async!();
    expect(fieldResSync.value).toBe(fieldVal);
  });

  test('plain-object 2 sync', () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'plain',
      dst: 'sync',
    });
    const fieldVal = Math.random();
    const orig = { field: fieldVal };
    const adapted = adapter(orig);
    const fieldRes = adapted.field();
    expect(fieldRes.value).toBe(fieldVal);
  });

  test('plain-object 2 async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'plain',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = { field: fieldVal };
    const adapted = adapter(orig);
    const fieldRes = await adapted.field();
    expect(fieldRes.value).toBe(fieldVal);
  });

  test('plain-object 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.proxy({
      src: 'plain',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = { field: fieldVal };
    const adapted = adapter(orig);
    const fieldResSync = adapted.field().sync!();
    expect(fieldResSync.value).toBe(fieldVal);
    const fieldResAsync = await adapted.field().async!();
    expect(fieldResAsync.value).toBe(fieldVal);
  });
});

describe('PojoConstructorAdapters.props', function () {
  test('sync 2 sync', () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'sync',
      dst: 'sync',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
  });

  test('sync 2 async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'sync',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    const ctor = new PojoConstructorAsync(adapted);
    const res = await ctor.pojo();
    expect(res).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'sync',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    const ctor = new PojoConstructorSyncAndAsync(adapted);
    const resAsync = await ctor.pojo().async();
    expect(resAsync).toMatchObject({ value: { field: fieldVal } });
    const resSync = ctor.pojo().sync();
    expect(resSync).toMatchObject({ value: { field: fieldVal } });
  });

  test('async 2 sync', async () => {
    expect.assertions(1);
    try {
      PojoConstructorAdapters.props({
        src: 'async',
        // @ts-expect-error Async-only fields cannot be converted to sync.
        dst: 'sync',
      });
    } catch (caught) {
      expect(caught).toMatchInlineSnapshot(
        `[Error: Cannot adapt async to sync]`,
      );
    }
  });

  test('async 2 async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'async',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => Promise.resolve({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
  });

  test('async 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'async',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => Promise.resolve({ value: fieldVal }),
    };
    const adapted = adapter(orig);
    const ctor = new PojoConstructorSyncAndAsync(adapted);
    const resAsync = await ctor.pojo().async();
    expect(resAsync).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async 2 sync', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'sync-and-async',
      dst: 'sync',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ sync: () => ({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    const ctor = new PojoConstructorSync(adapted);
    const res = ctor.pojo();
    expect(res).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async (sync) 2 async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'sync-and-async',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ sync: () => ({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    const ctor = new PojoConstructorAsync(adapted);
    const res = await ctor.pojo();
    expect(res).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async (async) 2 async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'sync-and-async',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ async: () => Promise.resolve({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    const ctor = new PojoConstructorAsync(adapted);
    const res = await ctor.pojo();
    expect(res).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async (sync) 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'sync-and-async',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ sync: () => ({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
    const ctor = new PojoConstructorSyncAndAsync(adapted);
    const resSync = ctor.pojo().sync();
    expect(resSync).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async (async) 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'sync-and-async',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = {
      field: () => ({ async: () => Promise.resolve({ value: fieldVal }) }),
    };
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
    const ctor = new PojoConstructorSyncAndAsync(adapted);
    const resAsync = await ctor.pojo().async();
    expect(resAsync).toMatchObject({ value: { field: fieldVal } });
  });

  test('plain-object 2 sync', () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'plain',
      dst: 'sync',
    });
    const fieldVal = Math.random();
    const orig = { field: fieldVal };
    const adapted = adapter(orig);
    const ctor = new PojoConstructorSync(adapted);
    const res = ctor.pojo();
    expect(res).toMatchObject({ value: orig });
  });

  test('plain-object 2 async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'plain',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = { field: fieldVal };
    const adapted = adapter(orig);
    const ctor = new PojoConstructorAsync(adapted);
    const res = await ctor.pojo();
    expect(res).toMatchObject({ value: orig });
  });

  test('plain-object 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.props({
      src: 'plain',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = { field: fieldVal };
    const adapted = adapter(orig);
    const ctor = new PojoConstructorSyncAndAsync(adapted);
    const resAsync = await ctor.pojo().async();
    expect(resAsync).toMatchObject({ value: orig });
    const resSync = ctor.pojo().sync();
    expect(resSync).toMatchObject({ value: orig });
  });
});

describe('PojoConstructorAdapters.pojoConstructor', function () {
  test('sync 2 sync', () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'sync',
      dst: 'sync',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorSync({
      field: () => ({ value: fieldVal }),
    });
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
  });

  test('sync 2 async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'sync',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorSync({
      field: () => ({ value: fieldVal }),
    });
    const adapted = adapter(orig);
    const res = await adapted.pojo();
    expect(res).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'sync',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorSync({
      field: () => ({ value: fieldVal }),
    });
    const adapted = adapter(orig);
    const resAsync = await adapted.pojo().async();
    expect(resAsync).toMatchObject({ value: { field: fieldVal } });
    const resSync = adapted.pojo().sync();
    expect(resSync).toMatchObject({ value: { field: fieldVal } });
  });

  test('async 2 sync', async () => {
    expect.assertions(1);
    try {
      PojoConstructorAdapters.pojoConstructor({
        src: 'async',
        // @ts-expect-error Async-only fields cannot be converted to sync.
        dst: 'sync',
      });
    } catch (caught) {
      expect(caught).toMatchInlineSnapshot(
        `[Error: Cannot adapt async to sync]`,
      );
    }
  });

  test('async 2 async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'async',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorAsync({
      field: () => Promise.resolve({ value: fieldVal }),
    });
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
  });

  test('async 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'async',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorAsync({
      field: () => Promise.resolve({ value: fieldVal }),
    });
    const adapted = adapter(orig);
    const resAsync = await adapted.pojo().async();
    expect(resAsync).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async 2 sync', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'sync-and-async',
      dst: 'sync',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorSyncAndAsync({
      field: () => ({ sync: () => ({ value: fieldVal }) }),
    });
    const adapted = adapter(orig);
    const res = adapted.pojo();
    expect(res).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async (sync) 2 async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'sync-and-async',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorSyncAndAsync({
      field: () => ({ sync: () => ({ value: fieldVal }) }),
    });
    const adapted = adapter(orig);
    const res = await adapted.pojo();
    expect(res).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async (async) 2 async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'sync-and-async',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorSyncAndAsync({
      field: () => ({ async: () => Promise.resolve({ value: fieldVal }) }),
    });
    const adapted = adapter(orig);
    const res = await adapted.pojo();
    expect(res).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async (sync) 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'sync-and-async',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorSyncAndAsync({
      field: () => ({ sync: () => ({ value: fieldVal }) }),
    });
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
    const resSync = adapted.pojo().sync();
    expect(resSync).toMatchObject({ value: { field: fieldVal } });
  });

  test('sync-and-async (async) 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'sync-and-async',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = new PojoConstructorSyncAndAsync({
      field: () => ({ async: () => Promise.resolve({ value: fieldVal }) }),
    });
    const adapted = adapter(orig);
    expect(adapted).toBe(orig);
    const resAsync = await adapted.pojo().async();
    expect(resAsync).toMatchObject({ value: { field: fieldVal } });
  });

  test('plain-object 2 sync', () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'plain',
      dst: 'sync',
    });
    const fieldVal = Math.random();
    const orig = { field: fieldVal };
    const adapted = adapter(orig);
    const res = adapted.pojo();
    expect(res).toMatchObject({ value: orig });
  });

  test('plain-object 2 async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'plain',
      dst: 'async',
    });
    const fieldVal = Math.random();
    const orig = { field: fieldVal };
    const adapted = adapter(orig);
    const res = await adapted.pojo();
    expect(res).toMatchObject({ value: orig });
  });

  test('plain-object 2 sync-and-async', async () => {
    const adapter = PojoConstructorAdapters.pojoConstructor({
      src: 'plain',
      dst: 'sync-and-async',
    });
    const fieldVal = Math.random();
    const orig = { field: fieldVal };
    const adapted = adapter(orig);
    const resAsync = await adapted.pojo().async();
    expect(resAsync).toMatchObject({ value: orig });
    const resSync = adapted.pojo().sync();
    expect(resSync).toMatchObject({ value: orig });
  });
});

describe('public field representation contracts', () => {
  test('boxed constructors preserve omitted, undefined and false values and field sources', async () => {
    type Settings = { omitted?: boolean; unset: undefined; flag: boolean };
    const sync = new PojoConstructorSync<Settings>({
      omitted: () => ({ metadata: 'missing' }),
      unset: () => ({ value: undefined }),
      flag: () => ({ value: false, metadata: 'tenant' }),
    });
    const asyncCtor = PojoConstructorAdapters.pojoConstructor({
      src: 'sync',
      dst: 'async',
    })(sync);
    const combined = new PojoConstructorSyncAndAsync<Settings>({
      omitted: () => ({ sync: () => ({ metadata: 'missing' }) }),
      unset: () => ({ sync: () => ({ value: undefined }) }),
      flag: () => ({ sync: () => ({ value: false, metadata: 'tenant' }) }),
    });
    for (const result of [
      sync.pojo(),
      await asyncCtor.pojo(),
      combined.pojo().sync(),
      await combined.pojo().async(),
    ]) {
      expect(
        Object.prototype.hasOwnProperty.call(result.value, 'omitted'),
      ).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(result.value, 'unset')).toBe(
        true,
      );
      expect(result.value.unset).toBeUndefined();
      expect(Object.prototype.hasOwnProperty.call(result.value, 'flag')).toBe(
        true,
      );
      expect(result.get(['flag'] as const)).toStrictEqual({
        value: false,
        metadata: 'tenant',
      });
      expect(result.metadata?.omitted).toBe('missing');
    }
  });

  test('plain constructor adapters carry explicit undefined and supplied metadata into each boxed mode', async () => {
    const plain = { flag: false, unset: undefined };
    const extra = { metadata: { flag: 'tenant', unset: 'default' } };
    const sync = PojoConstructorAdapters.pojoConstructor({
      src: 'plain',
      dst: 'sync',
    })(plain, extra);
    const asyncCtor = PojoConstructorAdapters.pojoConstructor({
      src: 'plain',
      dst: 'async',
    })(plain, extra);
    const combined = PojoConstructorAdapters.pojoConstructor({
      src: 'plain',
      dst: 'sync-and-async',
    })(plain, extra);
    for (const result of [
      sync.pojo(),
      await asyncCtor.pojo(),
      combined.pojo().sync(),
      await combined.pojo().async(),
    ]) {
      expect(result.value).toStrictEqual({ flag: false, unset: undefined });
      expect(result.get(['flag'] as const)).toStrictEqual({
        value: false,
        metadata: 'tenant',
      });
      expect(result.metadata).toStrictEqual(extra.metadata);
    }
  });

  test('unboxed prop and props adapters omit undefined and preserve false through cached dependencies', () => {
    type Settings = {
      flag: boolean;
      copy: boolean;
      absent?: number;
      single?: string;
    };
    const props = PojoConstructorAdapters.props({
      src: 'sync-unboxed',
      dst: 'sync',
    })<Settings>({
      flag: () => false,
      copy: (_, { cache }) => cache.flag(),
      absent: () => undefined,
    });
    const ctor = new PojoConstructorSync<Settings>({
      flag: props.flag,
      copy: props.copy,
      absent: props.absent!,
      single: PojoConstructorAdapters.prop({
        src: 'sync-unboxed',
        dst: 'sync',
      })<Settings, 'single'>('single', () => undefined),
    });
    expect(ctor.pojo().value).toStrictEqual({ flag: false, copy: false });
  });

  test('a constructor-wide decorator can attach a source to every adapted field in both combined modes', async () => {
    type Settings = { flag: boolean; copy: boolean };
    type Props = PojoConstructorSyncAndAsyncProps<Settings>;
    const props = PojoConstructorAdapters.props({
      src: 'sync-unboxed',
      dst: 'sync-and-async',
    })<Settings>({
      flag: () => false,
      copy: (_, { cache }) => cache.flag(),
    });
    const addSource =
      (resolve: Props['flag'], fieldName: keyof Props): Props['flag'] =>
      (...args) =>
        PojoConstructorSyncAndAsync.sasFromSync(() => ({
          ...PojoConstructorSyncAndAsync.resolveSasToResultSync(
            resolve(...args),
          ),
          metadata: fieldName,
        }));
    const withSource = decorateFieldResolvers<Props>({
      flag: addSource,
      copy: addSource,
    });
    const ctor = new PojoConstructorSyncAndAsync(props, {
      _experimental_syncAndAsyncPropsDecorators: [withSource],
    });
    for (const result of [ctor.pojo().sync(), await ctor.pojo().async()]) {
      expect(result.value).toStrictEqual({ flag: false, copy: false });
      expect(result.metadata).toStrictEqual({ flag: 'flag', copy: 'copy' });
    }
  });
});

describe('named field variants', () => {
  test('variants compose through nested hosts and boxed adapters in every evaluation mode', async () => {
    type Child = { flag: boolean; label?: string | undefined };
    const child = new PojoConstructorSync<Child>({
      flag: () => ({
        value: false,
        metadata: 'default',
        variants: { preview: { value: true, metadata: 'preview policy' } },
      }),
      label: () => ({
        value: 'stable',
        variants: {
          preview: { metadata: 'hidden' },
          other: { value: undefined },
        },
      }),
    });
    const base = new PojoConstructorSync({
      policy: () => child.pojo(),
      unchanged: () => ({ value: 0, metadata: 'default' }),
    });
    const asyncCtor = PojoConstructorAdapters.pojoConstructor({
      src: 'sync',
      dst: 'async',
    })(base);
    const combined = PojoConstructorAdapters.pojoConstructor({
      src: 'sync',
      dst: 'sync-and-async',
    })(base);
    for (const result of [
      base.pojo(),
      await asyncCtor.pojo(),
      combined.pojo().sync(),
      await combined.pojo().async(),
    ]) {
      expect(result.value).toStrictEqual({
        policy: { flag: false, label: 'stable' },
        unchanged: 0,
      });
      const preview = result.variants!['preview']!;
      expect(preview.value).toStrictEqual({
        policy: { flag: true },
        unchanged: 0,
      });
      expect(preview.get(['policy', 'flag'] as const)).toStrictEqual({
        value: true,
        metadata: 'preview policy',
      });
      expect(preview.metadata).toStrictEqual({
        policy: { flag: 'preview policy', label: 'hidden' },
        unchanged: 'default',
      });
      expect(result.variants!['other']!.value).toStrictEqual({
        policy: { flag: false, label: undefined },
        unchanged: 0,
      });
    }
  });

  test('plain constructor adapters can reconstruct metadata-only and variant-only fields', async () => {
    type Data = { published: boolean; draft?: boolean; absent?: string };
    const plain: Data = { published: false };
    const extra = {
      metadata: { published: 'default', absent: 'missing' },
      variants: {
        preview: {
          value: { published: false, draft: true },
          metadata: { draft: 'preview' },
        },
      },
    };
    const ctor = PojoConstructorAdapters.pojoConstructor({
      src: 'plain',
      dst: 'async',
    })(plain, extra);
    const result = await ctor.pojo();
    expect(result.value).toStrictEqual(plain);
    expect(result.metadata).toStrictEqual(extra.metadata);
    expect(result.variants!['preview']!.value).toStrictEqual({
      published: false,
      draft: true,
    });
    expect(result.variants!['preview']!.metadata).toStrictEqual({
      draft: 'preview',
    });
  });
});

test('both combined unboxed implementations stay lazy and available through the adapter', async () => {
  type Data = { policy: boolean; copy: boolean };
  const reads: string[] = [];
  const adapted = PojoConstructorAdapters.props({
    src: 'sync-and-async-unboxed',
    dst: 'sync-and-async',
  })<Data>({
    policy: () => ({
      sync: () => {
        reads.push('sync');
        return false;
      },
      async: async () => {
        reads.push('async');
        return true;
      },
    }),
    copy: (_, { cache }) => cache.policy(),
  });
  const ctor = new PojoConstructorSyncAndAsync(adapted);
  expect(ctor.pojo().sync().value).toStrictEqual({
    policy: false,
    copy: false,
  });
  expect((await ctor.pojo().async()).value).toStrictEqual({
    policy: true,
    copy: true,
  });
  expect(reads).toEqual(['sync', 'async']);
});

test('constructor-wide decorators compose in order', async () => {
  type Props = PojoConstructorSyncAndAsyncProps<{ label: string }>;
  const suffix = (text: string) =>
    decorateFieldResolvers<Props>({
      label:
        (resolve) =>
        (...args) =>
          PojoConstructorSyncAndAsync.sasFromSync(() => ({
            value:
              PojoConstructorSyncAndAsync.resolveSasToValueSync(
                resolve(...args),
              ) + text,
          })),
    });
  const ctor = new PojoConstructorSyncAndAsync(
    { label: () => ({ sync: () => ({ value: 'start' }) }) },
    { propsDecorators: [suffix('-1'), suffix('-2')] },
  );
  expect((await ctor.pojo().async()).value).toStrictEqual({
    label: 'start-1-2',
  });
});

test('combined unboxed fields receive the expected cache representation when adapted to one mode', async () => {
  type Data = { policy: number; copy: number };
  const fields: import('../src').PojoConstructorSyncAndAsyncUnboxedProps<Data> =
    {
      policy: () => ({ sync: () => 2, async: async () => 4 }),
      copy: (_, { cache }) => ({
        sync: () => cache.policy().sync!() + 1,
        async: async () => (await cache.policy().async!()) + 1,
      }),
    };
  const sync = PojoConstructorAdapters.props({
    src: 'sync-and-async-unboxed',
    dst: 'sync',
  })(fields);
  const asyncProps = PojoConstructorAdapters.props({
    src: 'sync-and-async-unboxed',
    dst: 'async',
  })(fields);
  expect(new PojoConstructorSync(sync).pojo().value).toStrictEqual({
    policy: 2,
    copy: 3,
  });
  expect(
    (await new PojoConstructorAsync(asyncProps).pojo()).value,
  ).toStrictEqual({ policy: 4, copy: 5 });
});

test('a sync prop adapts into an async unboxed method', async () => {
  type Data = { limit: number };
  const adapted = PojoConstructorAdapters.props({
    src: 'sync',
    dst: 'async-unboxed',
  })<Data>({
    limit: () => ({ value: 12 }),
  });
  const { PojoConstructorAsync: RawAsync } = await import('../src');
  expect(await new RawAsync(adapted).pojo()).toStrictEqual({ limit: 12 });
});

test('single plain field adapters preserve an alternative and its metadata', async () => {
  type Data = { enabled: boolean };
  const enabled = PojoConstructorAdapters.prop({ src: 'plain', dst: 'async' })<
    Data,
    'enabled'
  >('enabled', false, {
    metadata: 'default',
    variants: { preview: { value: true, metadata: 'preview' } },
  });
  const result = await new PojoConstructorAsync({ enabled }).pojo();
  expect(result.get(['enabled'] as const)).toStrictEqual({
    value: false,
    metadata: 'default',
  });
  expect(result.variants!['preview']!.get(['enabled'] as const)).toStrictEqual({
    value: true,
    metadata: 'preview',
  });
});

test('async adapters preserve synchronous cache dependencies across separately adapted fields', async () => {
  type Data = { base: number; copy: number };
  let reads = 0;
  const props = PojoConstructorAdapters.props({
    src: 'sync',
    dst: 'async-unboxed',
  })<Data>({
    base: () => ({ value: ++reads, metadata: 'default' }),
    copy: (_, { cache }) => cache.base(),
  });
  const { PojoConstructorAsync: RawAsync } = await import('../src');
  const ctor = new RawAsync<Data>({ base: props.base, copy: props.copy });
  expect(await ctor.pojo(undefined, { concurrency: 2 })).toStrictEqual({
    base: 1,
    copy: 1,
  });
  expect(reads).toBe(1);
});

test('an async adapter exposes a chainable promise for combined sync fallbacks', async () => {
  const proxy = PojoConstructorAdapters.proxy({
    src: 'sync-and-async',
    dst: 'async',
  })<{ port: number }>({ port: () => ({ sync: () => ({ value: 3000 }) }) });
  expect(await proxy.port().then((field) => field.value)).toBe(3000);
});

test.each([
  'async',
  'async-unboxed',
  'sync-and-async',
  'sync-and-async-unboxed',
] as const)(
  'a sync proxy adapted to %s rejects synchronous field failures',
  async (dst) => {
    const error = new Error('no policy');
    const proxy = PojoConstructorAdapters.proxy({ src: 'sync', dst })<{
      flag: boolean;
    }>({
      flag: () => {
        throw error;
      },
    });
    const field = proxy.flag();
    const read = 'async' in field ? field.async!() : field;
    await expect(read).rejects.toBe(error);
  },
);

test('an async proxy adapted to combined rejects a synchronous source failure', async () => {
  const error = new Error('no policy');
  const proxy = PojoConstructorAdapters.proxy({
    src: 'async',
    dst: 'sync-and-async',
  })<{
    flag: boolean;
  }>({
    flag: () => {
      throw error;
    },
  });
  await expect(proxy.flag().async!()).rejects.toBe(error);
});

test('boxed combined helpers expose synchronous failures as rejected promises', async () => {
  const error = new Error('no policy');
  const fail = () => {
    throw error;
  };
  for (const field of [
    PojoConstructorSyncAndAsync.sasFromSync(fail),
    PojoConstructorSyncAndAsync.sasFromSyncUnboxed(fail),
    PojoConstructorSyncAndAsync.sasFromAsync(fail),
  ]) {
    await expect(field.async()).rejects.toBe(error);
  }
});

test('a single combined field adapted to async supports promise chains inside a constructor', async () => {
  type Settings = { budget: number; double: number };
  const budget = PojoConstructorAdapters.prop({
    src: 'sync-and-async',
    dst: 'async',
  })<Settings, 'budget'>('budget', () => ({ sync: () => ({ value: 10 }) }));
  const ctor = new PojoConstructorAsync<Settings>({
    budget,
    double: (input, helpers) =>
      budget(input, helpers).then(({ value }) => ({ value: value * 2 })),
  });
  expect((await ctor.pojo()).value).toEqual({ budget: 10, double: 20 });
});

test('an adapted async constructor rejects a synchronous build setup failure', async () => {
  const error = new Error('could not select fields');
  const source = new PojoConstructorSync<{ port: number }>(
    { port: () => ({ value: 3000 }) },
    {
      keys: () => {
        throw error;
      },
    },
  );
  const adapted = PojoConstructorAdapters.pojoConstructor({
    src: 'sync',
    dst: 'async',
  })(source);
  await expect(adapted.pojo()).rejects.toBe(error);
});

test('plain adaptation exposes only visible own fields without inventing inherited values', () => {
  type Data = { actual: number; toString?: () => string; draft?: number };
  const source: Data = Object.assign(Object.create({ inherited: 8 }), {
    actual: 1,
  });
  const fields = adaptFieldDefinitions({
    src: 'plain',
    dst: 'sync-boxed',
  })<Data>(source, {
    metadata: { toString: 'missing value' },
    variants: { trial: { value: { actual: 2, draft: 3 } } },
  });
  expect(Reflect.has(fields, 'actual')).toBe(true);
  expect(Reflect.has(fields, 'draft')).toBe(true);
  expect(Reflect.has(fields, 'inherited')).toBe(false);
  expect(Object.getOwnPropertyDescriptor(fields, 'missing')).toBeUndefined();
  expect(Reflect.get(fields, 'missing')).toBeUndefined();
  const ctor = new PojoConstructorSync<Data>(fields);
  const result = ctor.buildSync();
  expect(result.value).toEqual({ actual: 1 });
  expect(result.inspectFieldAt(['toString'])).toEqual({
    value: { present: false },
    metadata: { present: true, value: 'missing value' },
  });
  expect(result.variantNamed('trial')?.value).toEqual({ actual: 2, draft: 3 });
  expect(() =>
    Reflect.apply(ctor.buildSync, ctor, [
      {
        options: { outputFields: ['missing'] },
      },
    ]),
  ).toThrow(UnknownOutputFieldError);
});

test('converting combined reads to sync reports unavailable acquisition by field', () => {
  const convert = adaptFieldReads({
    src: 'sync-and-async-boxed',
    dst: 'sync-boxed',
  });
  const fields = convert<{ policy: number }>({
    policy: () => ({ async: async () => ({ value: 1 }) }),
  });
  expect(() => fields.policy()).toThrow(PojoConstructorCannotSyncResolveError);
});

test('a single adapted field can inspect and invoke sibling definitions', async () => {
  type Output = { list: string; sibling: number };
  const list = adaptFieldResolver({ src: 'sync-plain', dst: 'async-boxed' })<
    Output,
    'list'
  >(
    'list',
    (input, host) =>
      Object.keys(host.fieldDefinitions).sort().join('/') +
      ':' +
      host.fieldDefinitions.sibling(input, host),
  );
  const boxed = new PojoConstructorAsync<Output>({
    list,
    sibling: adaptFieldResolver({ src: 'sync-plain', dst: 'async-boxed' })<
      Output,
      'sibling'
    >('sibling', () => 8),
  });
  await expect(boxed.buildAsync()).resolves.toMatchObject({
    value: { list: 'list/sibling:8', sibling: 8 },
  });
});

test('lifting a sync constructor carries its error collector into async builds', async () => {
  const error = new Error('failed to load');
  const collected: string[] = [];
  const source = new PojoConstructorSync<{ good: number; bad: number }>(
    {
      good: () => ({ value: 3 }),
      bad: () => {
        throw error;
      },
    },
    {
      onFieldErrorSync: (caught, { fieldName }) => {
        expect(caught).toBe(error);
        collected.push(fieldName);
      },
    },
  );
  const lifted = adaptConstructor({ src: 'sync-boxed', dst: 'async-boxed' })(
    source,
  );
  await expect(lifted.buildAsync()).resolves.toMatchObject({
    value: { good: 3 },
  });
  const combined = adaptConstructor({
    src: 'sync-boxed',
    dst: 'sync-and-async-boxed',
  })(source).prepareBuild();
  expect(combined.buildSync().value).toEqual({ good: 3 });
  await expect(combined.buildAsync()).resolves.toMatchObject({
    value: { good: 3 },
  });
  expect(collected).toEqual(['bad', 'bad', 'bad']);
});

test('composed decorators retain wrapper state and allocate once per source method', () => {
  let wrappers = 0;
  const decorate = decorateFieldResolvers<{ field(): number }>({
    field: (resolve) => {
      wrappers++;
      let reads = 0;
      return () => resolve() + ++reads;
    },
  });
  const base = { field: () => 0 };
  let fields = base;
  for (let depth = 0; depth < 8; depth++) fields = decorate(fields);
  expect(fields.field).toBe(fields.field);
  expect(fields.field()).toBe(8);
  expect(fields.field()).toBe(16);
  expect(wrappers).toBe(8);
  base.field = () => 100;
  expect(fields.field()).toBe(108);
  expect(wrappers).toBe(16);
});

test('one-off decoration and plain field adaptation infer their field signature', () => {
  const amount = adaptFieldResolver({ src: 'plain', dst: 'sync-boxed' })(
    'amount',
    3,
  );
  const fields = decorateFieldResolvers(
    { amount },
    {
      amount:
        (resolve) =>
        (...args) => {
          const result = resolve(...args);
          const value: number = result.value;
          return { value: value + 1 };
        },
    },
  );
  expect(new PojoConstructorSync(fields).buildSync().value).toEqual({
    amount: 4,
  });
});

test('lifting through an async adapter preserves sync-safe resolver decorators in both modes', async () => {
  const definitions = adaptFieldDefinitions({
    src: 'sync-boxed',
    dst: 'async-boxed',
  })<{ amount: number }>({
    amount: () => ({ value: 4 }),
  });
  let calls = 0;
  const decorated = decorateFieldResolvers(definitions, {
    amount:
      (resolve) =>
      (...args) => {
        calls++;
        return resolve(...args);
      },
  });
  const combined = adaptFieldDefinitions({
    src: 'async-boxed',
    dst: 'sync-and-async-boxed',
  })(decorated);
  const build = new PojoConstructorSyncAndAsync<{ amount: number }>(
    combined,
  ).prepareBuild();
  expect(build.buildSync().value).toEqual({ amount: 4 });
  expect((await build.buildAsync()).value).toEqual({ amount: 4 });
  expect(calls).toBe(2);
});

test('an async decorator stays available without pretending it can run synchronously', async () => {
  const definitions = adaptFieldDefinitions({
    src: 'sync-plain',
    dst: 'async-plain',
  })<{ amount: number }>({ amount: () => 5 });
  const decorated = decorateFieldResolvers(definitions, {
    amount:
      (resolve) =>
      async (...args) =>
        (await resolve(...args)) + 2,
  });
  const combined = adaptFieldDefinitions({
    src: 'async-plain',
    dst: 'sync-and-async-boxed',
  })(decorated);
  const build = new PojoConstructorSyncAndAsync<{ amount: number }>(
    combined,
  ).prepareBuild();
  expect(() => build.buildSync()).toThrow(/decorat/i);
  await expect(build.buildAsync()).resolves.toMatchObject({
    value: { amount: 7 },
  });
});

test('explicit adapter factory modes expose guaranteed read capabilities', async () => {
  const fromObject = createFieldReadsAdapter({
    src: 'object-values',
    dst: 'sync-and-async-boxed',
  })({ amount: 5 });
  expect(fromObject.amount().sync()).toEqual({ value: 5 });
  await expect(fromObject.amount().async()).resolves.toEqual({ value: 5 });

  const fromAsync = createFieldReadsAdapter({
    src: 'async-plain',
    dst: 'sync-and-async-plain',
  })<{ amount: number }>({ amount: async () => 7 });
  await expect(fromAsync.amount().async()).resolves.toBe(7);
  expect(fromAsync.amount().sync).toBeUndefined();
});
