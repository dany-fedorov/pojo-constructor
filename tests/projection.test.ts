import assert from 'node:assert/strict';
import test from 'node:test';
import { DiBag } from 'di-bag';
import {
  field,
  optionalField,
  PojoBuildError,
  pojoDiBagModule,
} from '../src/index.js';

function createTestDiBagContainer() {
  return DiBag.createBuilder()
    .withInstalledModules([pojoDiBagModule])
    .buildContainer();
}

test('selection preserves literal, dynamic and optional output types and skips unselected getters', async (t) => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  let otherCalls = 0;
  const a = field<string, number>('a', () => ({ value: 1, why: {} }));
  const b = optionalField<string, number>('b', () => ({
    omitted: true,
    why: { reason: 'absent' },
  }));
  const p = testDiBagContainer
    .resolve('pojo')
    .forInput<string>()
    .project({
      a: () => a,
      b: () => b,
      c: () => {
        otherCalls++;
        return a;
      },
    });
  const empty = await p.select().build({ input: '' });
  assert.deepEqual(empty.value, {});
  const selected = await p.select('b', 'a', 'b').build({ input: '' });
  const one: number = selected.value.a;
  assert.equal(one, 1);
  // @ts-expect-error c was unselected
  assert.equal(selected.value.c, undefined);
  // @ts-expect-error an optional rule can omit its output
  const guaranteed: number = selected.value.b;
  assert.equal(guaranteed, undefined);
  const keys: ('a' | 'b')[] = ['b'];
  const dynamic = await p.select(...keys).build({ input: '' });
  // @ts-expect-error a widened list cannot guarantee a particular key
  const missing: number = dynamic.value.a;
  assert.equal(missing, undefined);
  const mixed = await p.select(...keys, 'a').build({ input: '' });
  const always: number = mixed.value.a;
  assert.equal(always, 1);
  const partial = await p.select('a').buildPartial({ input: '' });
  // @ts-expect-error partial results may lack even required fields
  const maybe: number = partial.value.a;
  assert.equal(maybe, 1);
  assert.equal(otherCalls, 0);
  assert.throws(() => p.select('a').select('b' as 'a'));
});

test('output and failures follow selection order while execution is bounded', async (t) => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const boom = new Error('shared');
  let running = 0;
  let peak = 0;
  const rule = (key: string, fails: boolean) =>
    field<void, number>(key, async () => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, key === 'a' ? 15 : 1));
      running--;
      if (fails) throw boom;
      return { value: 1, why: {} };
    });
  const [a, b, c, d] = [
    rule('a', true),
    rule('b', false),
    rule('c', true),
    rule('d', false),
  ] as const;
  const p = testDiBagContainer
    .resolve('pojo')
    .forInput<void>()
    .project({ a: () => a, b: () => b, c: () => c, d: () => d });
  const out = await p
    .select('a', 'd', 'c', 'b')
    .buildPartial({ input: undefined, concurrency: 2 });
  assert.equal(peak, 2);
  assert.deepEqual(Object.keys(out.value), ['d', 'b']);
  assert.deepEqual(
    out.failures.map((f) => f.path),
    [['a'], ['c']],
  );
  for (const failure of out.failures) assert.equal(failure.error, boom);
  assert.notEqual(out.explain(['a'])?.rootId, out.explain(['c'])?.rootId);
  await assert.rejects(p.build({ input: undefined }), PojoBuildError);
  await assert.rejects(
    p.build({ input: undefined, concurrency: 0 }),
    RangeError,
  );
});

test('prototype-looking keys are own data properties, and explanation lookup respects own properties', async (t) => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const payload = field<void, { leaf: undefined }>('source', () => ({
    value: { leaf: undefined },
    why: {},
  }));
  const p = testDiBagContainer
    .resolve('pojo')
    .forInput<void>()
    .project({ ['__proto__']: () => payload, constructor: () => payload });
  const r = await p.build({ input: undefined });
  assert.equal(Object.getPrototypeOf(r.value), Object.prototype);
  assert.deepEqual(Object.keys(r.value), ['__proto__', 'constructor']);
  assert.deepEqual(r.value.__proto__, { leaf: undefined });
  assert.ok(r.explain(['__proto__', 'leaf']));
  assert.equal(r.explain(['constructor', 'toString']), undefined);
  assert.throws(() => p.select('toString' as 'constructor'));
});

test('nested results preserve child explanations, opaque outputs attribute own descendants to their field', async (t) => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const make = testDiBagContainer.resolve('pojo').forInput<void>();
  const child = field<void, number[]>('child', () => ({
    value: [7],
    why: { source: 'child' },
  }));
  const inner = make.project({ items: () => child });
  const nested = field<void, { items: number[] }>('nested', (ctx) =>
    ctx.build(inner, { input: undefined }),
  );
  const opaque = field<void, { items: number[] }>('opaque', () => ({
    value: { items: [7] },
    why: { source: 'opaque' },
  }));
  const out = await make
    .project({ nested: () => nested, opaque: () => opaque })
    .build({ input: undefined });
  assert.deepEqual(out.value.nested, out.value.opaque);
  assert.equal(out.explain(['nested', 'items', 0])?.nodes[0]?.label, 'child');
  assert.equal(out.explain(['opaque', 'items', 0])?.nodes[0]?.label, 'opaque');
  assert.equal(out.explain(['nested', 'missing']), undefined);
  assert.equal(out.explain(['opaque', 'items', 1]), undefined);
});

test('nested failures prefix leaf paths and retain the failed field and its completed reads', async (t) => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const make = testDiBagContainer.resolve('pojo').forInput<void>();
  const boom = new Error('bad child');
  const source = field<void, number>('source', () => ({ value: 3, why: {} }));
  const bad = field<void, number>('bad', async (ctx) => {
    await ctx.read(source);
    throw boom;
  });
  const inner = make.project({ bad: () => bad });
  const middle = field<void, { bad: number }>('middle', (ctx) =>
    ctx.build(inner, { input: undefined }),
  );
  const out = await make
    .project({ middle: () => middle, ok: () => source })
    .buildPartial({ input: undefined });
  assert.deepEqual(out.value, { ok: 3 });
  assert.deepEqual(out.failures, [{ path: ['middle', 'bad'], error: boom }]);
  assert.equal(out.explain(['middle'])?.nodes[0]?.status, 'failed');
  assert.deepEqual(
    out.explain(['middle', 'bad'])?.nodes.map((n) => n.label),
    ['bad', 'source'],
  );
});

test('opaque paths never invoke an accessor when inspecting descendants', async (t) => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const rule = field<void, object>('object', () => ({
    value: {
      get unsafe() {
        throw new Error('must not run an accessor');
      },
    },
    why: {},
  }));
  const result = await testDiBagContainer
    .resolve('pojo')
    .forInput<void>()
    .project({ obj: () => rule })
    .build({ input: undefined });
  assert.ok(result.explain(['obj', 'unsafe']));
  assert.equal(result.explain(['obj', 'unsafe', 'unknown']), undefined);
});

test('numeric names use their string spelling, and projection keys must be own string properties', async (t) => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const make = testDiBagContainer.resolve('pojo').forInput<void>();
  const fieldHandle = field<void, string>('text', () => ({
    value: 'ok',
    why: {},
  }));
  const named = { 1: () => fieldHandle, hidden: () => fieldHandle };
  Object.defineProperty(named, 'hidden', { enumerable: false });
  const p = make.project(named);
  const r = await p.select('1', 'hidden').build({ input: undefined });
  const numeric: string = r.value['1'];
  assert.equal(numeric, 'ok');
  assert.deepEqual(r.value, { '1': 'ok', hidden: 'ok' });
  const symbol = Symbol();
  // @ts-expect-error public field names must be strings
  assert.throws(() => make.project({ [symbol]: () => fieldHandle }), TypeError);
  assert.throws(
    () => make.project(Object.create({ inherited: () => fieldHandle })),
    TypeError,
  );
});


test('projection input contracts reject a provider that accepts a narrower input', async t => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const pojo = testDiBagContainer.resolve('pojo');
  const upper = field<string, string>('upper', ctx => ({ value: ctx.input.toUpperCase(), why: {} }));
  const onlyStrings = pojo.forInput<string>().project({ upper: () => upper });
  // @ts-expect-error A consumer of this service may supply input 42.
  const unsafe: import('../src/index.js').Projection<unknown, { upper: string }> = onlyStrings;
  assert.equal(typeof unsafe.build, 'function');
  const any = field<unknown, string>('describe', ctx => ({ value: String(ctx.input), why: {} }));
  const narrow: import('../src/index.js').Projection<string, { text: string }> =
    pojo.forInput<unknown>().project({ text: () => any });
  assert.deepEqual((await narrow.build({ input: 'hello' })).value, { text: 'hello' });
});

test('a scalar reading a failed nested field keeps the failure at its own output path', async t => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const make = testDiBagContainer.resolve('pojo').forInput<void>();
  const boom = new Error('price unavailable');
  const price = field<void, number>('private price', () => { throw boom; });
  const items = make.project({ internalPrice: () => price });
  const invoice = field<void, { internalPrice: number }>('invoice', ctx => ctx.build(items, { input: undefined }));
  const total = field<void, number>('total', async ctx => ({
    value: (await ctx.read(invoice)).internalPrice,
    why: {},
  }));
  const result = await make.project({ total: () => total }).buildPartial({ input: undefined });
  assert.deepEqual(result.failures, [{ path: ['total'], error: boom }]);
  assert.equal(result.explain(['total', 'internalPrice']), undefined);
  assert.deepEqual(result.explain(['total'])?.nodes.map(n => n.label), ['total', 'invoice', 'private price']);
});

test('reusing an outcome from another evaluation does not acquire its child path index', async t => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const make = testDiBagContainer.resolve('pojo').forInput<void>();
  const price = field<void, number>('price', () => ({ value: 7, why: {} }));
  const items = make.project({ internalPrice: () => price });
  let saved: import('../src/index.js').Present<{ internalPrice: number }>;
  const owner = field<void, { internalPrice: number }>('owner', async ctx => {
    saved = await ctx.build(items, { input: undefined });
    return saved;
  });
  const other = field<void, { internalPrice: number }>('other', () => saved);
  const result = await make.project({ owner: () => owner, other: () => other }).build({ input: undefined, concurrency: 1 });
  assert.equal(result.explain(['owner', 'internalPrice'])?.nodes[0]?.label, 'price');
  assert.deepEqual(result.explain(['other', 'internalPrice'])?.nodes.map(n => n.label), ['other']);
});

test('opaque explanations retain historical paths after mutation, including cyclic and aliased records', async t => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  const shared: Record<string, unknown> = { original: undefined };
  shared['self'] = shared;
  const payload = { aliases: [shared, shared] };
  const handle = field<void, typeof payload>('payload', () => ({ value: payload, why: {} }));
  const result = await testDiBagContainer.resolve('pojo').forInput<void>().project({ payload: () => handle }).build({ input: undefined });
  delete shared['original'];
  shared['added'] = true;
  payload.aliases.pop();
  const evidence = result.explain(['payload']);
  assert.deepEqual(result.explain(['payload', 'aliases', 1, 'self', 'self', 'original']), evidence);
  assert.deepEqual(result.explain(['payload', 'aliases', 0, 'original']), evidence);
  assert.equal(result.explain(['payload', 'aliases', 0, 'self', 'added']), undefined);
});

test('opaque explanations survive disposal of a returned proxy', async () => {
  const source = Proxy.revocable({ address: { street: 'Main' } }, {});
  const testDiBagContainer = DiBag.createBuilder().withInstalledModules([pojoDiBagModule]).withServices({
    addressBook: DiBag.providerWithDisposal({ provider: () => source.proxy, disposeService: () => source.revoke() }),
  }).buildContainer();
  const address = field<void, { address: { street: string } }>('book', () => ({ value: testDiBagContainer.resolve('addressBook'), why: {} }));
  const result = await testDiBagContainer.resolve('pojo').forInput<void>().project({ book: () => address }).build({ input: undefined });
  await testDiBagContainer.close();
  assert.throws(() => Object.keys(result.value.book), TypeError);
  assert.equal(result.explain(['book', 'address', 'street'])?.nodes[0]?.label, 'book');
  assert.equal(result.explain(['book', 'missing']), undefined);
});

test('reflection-throwing proxies and class instances are leaves, and deep records do not overflow', async t => {
  const testDiBagContainer = createTestDiBagContainer();
  t.after(() => testDiBagContainer.close());
  class Instance { readonly privateState = 1; }
  const unavailable = new Proxy({ privateState: true }, { ownKeys: () => { throw new Error('opaque'); } });
  let deep: object = { leaf: undefined };
  const depth = 12000;
  for (let i = 0; i < depth; i++) deep = { child: deep };
  const payload = { instance: new Instance(), unavailable, deep };
  const handle = field<void, typeof payload>('payload', () => ({ value: payload, why: {} }));
  const result = await testDiBagContainer.resolve('pojo').forInput<void>().project({ value: () => handle }).build({ input: undefined });
  assert.ok(result.explain(['value', 'unavailable']));
  assert.equal(result.explain(['value', 'unavailable', 'privateState']), undefined);
  assert.equal(result.explain(['value', 'instance', 'privateState']), undefined);
  assert.ok(result.explain(['value', 'deep', ...Array<string>(depth).fill('child'), 'leaf']));
});
