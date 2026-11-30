import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EvaluationTable,
  FieldDependencyCycleError,
  FieldOmittedError,
} from '../src/evaluateFields.js';
import {
  field,
  optionalField,
  type Field,
  type FieldContext,
} from '../src/field.js';

const identity = <T>(value: T) => value;

test('concurrent outputs share an in-flight field and each records the read', async () => {
  let calls = 0;
  const shared = field<string, number>('shared', async () => ({
    value: ++calls,
    why: {},
  }));
  const derive = (label: string) =>
    field<string, number>(label, async (ctx) => ({
      value: await ctx.read(shared),
      why: {},
    }));
  const table = new EvaluationTable();
  const [a, b] = await Promise.all([
    table.evaluate(derive('a'), 'in', identity),
    table.evaluate(derive('b'), 'in', identity),
  ]);
  assert.equal(calls, 1);
  assert.ok(a.status === 'present' && b.status === 'present');
  assert.equal(a.value, 1);
  assert.deepEqual(table.nodes.get(a.id)?.reads, table.nodes.get(b.id)?.reads);
  assert.equal(table.nodes.get(a.id)?.reads.length, 1);
});

test('read cache respects input reference identity and fresh reads record a separate attempt', async () => {
  let calls = 0;
  const shared = field<object, number>('same label', () => ({
    value: ++calls,
    why: {},
  }));
  const first = {},
    second = {};
  const root = field<object, number[]>('same label', async (ctx) => ({
    value: [
      await ctx.read(shared),
      await ctx.read(shared, second),
      await ctx.read(shared, first),
      await ctx.readFresh(shared),
    ],
    why: {},
  }));
  const table = new EvaluationTable();
  const out = await table.evaluate(root, first, identity);
  assert.ok(out.status === 'present');
  assert.deepEqual(out.value, [1, 2, 1, 3]);
  const ids = table.nodes.get(out.id)!.reads;
  assert.equal(ids[0], ids[2]);
  assert.equal(new Set(ids).size, 3);
});

test('cache keys apply to explicit reads and undefined can be passed explicitly', async () => {
  let calls = 0;
  type Input = { id: number } | undefined;
  const shared = field<Input, number>('shared', () => ({
    value: ++calls,
    why: {},
  }));
  const root = field<Input, number[]>('root', async (ctx) => ({
    value: [
      await ctx.read(shared),
      await ctx.read(shared, { id: 1 }),
      await ctx.read(shared, undefined),
    ],
    why: {},
  }));
  const out = await new EvaluationTable().evaluate(
    root,
    { id: 1 } as Input,
    (input) => input?.id,
  );
  assert.ok(out.status === 'present');
  assert.deepEqual(out.value, [1, 1, 2]);
});

test('failed attempts remain in the graph and later reads retry the same handle', async () => {
  let calls = 0;
  const failure = new Error('unavailable');
  const flaky = field<void, number>('flaky', () => {
    if (++calls === 1) throw failure;
    return { value: 4, why: {} };
  });
  const root = field<void, number>('retry', async (ctx) => {
    await assert.rejects(ctx.read(flaky), (e) => e === failure);
    return { value: await ctx.read(flaky), why: {} };
  });
  const table = new EvaluationTable();
  const out = await table.evaluate(root, undefined, identity);
  assert.ok(out.status === 'present');
  const ids = table.nodes.get(out.id)!.reads;
  assert.notEqual(ids[0], ids[1]);
  assert.deepEqual(
    ids.map((id) => table.nodes.get(id)!.status),
    ['failed', 'present'],
  );
});

test(
  'same-input recursion and cross-output wait cycles fail without hanging',
  { timeout: 2000 },
  async () => {
    for (const fresh of [false, true]) {
      const recurse: Field<number, number> = field(
        'recursive',
        async (ctx) => ({
          value: await (fresh ? ctx.readFresh(recurse) : ctx.read(recurse)),
          why: {},
        }),
      );
      const out = await new EvaluationTable().evaluate(recurse, 1, identity);
      assert.ok(
        out.status === 'failed' &&
          out.error instanceof FieldDependencyCycleError,
      );
    }
    const a: Field<number, number> = field('a', async (ctx) => ({
      value: await ctx.read(b),
      why: {},
    }));
    const b: Field<number, number> = field('b', async (ctx) => ({
      value: await ctx.read(a),
      why: {},
    }));
    const table = new EvaluationTable();
    for (const out of await Promise.all([
      table.evaluate(a, 1, identity),
      table.evaluate(b, 1, identity),
    ])) {
      assert.ok(
        out.status === 'failed' &&
          out.error instanceof FieldDependencyCycleError,
      );
    }
  },
);

test('inspect distinguishes omission from present undefined and read rejects omission', async () => {
  const missing = optionalField<void, undefined>('absent', () => ({
    omitted: true,
    why: {},
  }));
  const explicit = field<void, undefined>('present', () => ({
    value: undefined,
    why: {},
  }));
  const root = field<void, boolean>('root', async (ctx) => {
    assert.deepEqual(await ctx.inspect(missing), { present: false });
    assert.deepEqual(await ctx.inspect(explicit), {
      present: true,
      value: undefined,
    });
    await assert.rejects(ctx.read(missing), FieldOmittedError);
    return { value: true, why: {} };
  });
  const out = await new EvaluationTable().evaluate(root, undefined, identity);
  assert.ok(out.status === 'present');
});

test('escaped contexts cannot acquire dependencies after resolution', async () => {
  let context: FieldContext<void> | undefined;
  let calls = 0;
  const childDiBagContainer = field<void, number>('child', () => ({
    value: ++calls,
    why: {},
  }));
  const root = field<void, number>('root', (ctx) => {
    context = ctx;
    return { value: 1, why: {} };
  });
  const table = new EvaluationTable();
  const out = await table.evaluate(root, undefined, identity);
  await assert.rejects(
    async () => context!.read(childDiBagContainer),
    /active|finished|closed/i,
  );
  assert.equal(calls, 0);
  assert.deepEqual(table.nodes.get(out.id)?.reads, []);
});

test('evidence is copied, deeply frozen and preserves JSON keys including __proto__', async () => {
  const evidence = {
    data: [JSON.parse('{"__proto__":"literal"}') as Record<string, string>],
  };
  const root = field<void, number>('root', () => ({ value: 1, why: evidence }));
  const table = new EvaluationTable();
  const out = await table.evaluate(root, undefined, identity);
  evidence.data[0]!['__proto__'] = 'mutated';
  const node = table.nodes.get(out.id)!;
  assert.equal(JSON.stringify(node.why), '{"data":[{"__proto__":"literal"}]}');
  assert.ok(
    Object.isFrozen(node) &&
      Object.isFrozen(node.reads) &&
      Object.isFrozen(node.why),
  );
  assert.ok(Object.isFrozen(node.why!['data']));
});

test('nested projections distinguish independent cache strategies with colliding keys', async (t) => {
  const { DiBag } = await import('di-bag');
  const { pojoDiBagModule } = await import('../src/pojo.di-bag-module.js');
  const testDiBagContainer = DiBag.createBuilder()
    .withInstalledModules([pojoDiBagModule])
    .buildContainer();
  t.after(() => testDiBagContainer.close());
  const make = testDiBagContainer.resolve('pojo').forInput<string>();
  const recurse: Field<string, string> = field('resolve', async (ctx) => {
    if (ctx.input === 'b') return { value: 'inner', why: {} };
    const result = await ctx.build(inner, { input: 'b' });
    return { value: result.value.f, why: {} };
  });
  const inner = make.project({ f: () => recurse }, { cacheKey: () => 'a' });
  const outer = make.project({ f: () => recurse });
  assert.deepEqual((await outer.build({ input: 'a' })).value, { f: 'inner' });
});

test('reads already started finish before a result is published', async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const childDiBagContainer = field<void, number>('child', async () => {
    await gate;
    return { value: 2, why: {} };
  });
  const why = { version: 'first' };
  const root = field<void, number>('root', (ctx) => {
    void ctx.read(childDiBagContainer);
    queueMicrotask(() => {
      why.version = 'later';
      release();
    });
    return { value: 1, why };
  });
  const table = new EvaluationTable();
  const out = await table.evaluate(root, undefined, identity);
  const node = table.nodes.get(out.id)!;
  assert.deepEqual(node.why, { version: 'first' });
  assert.equal(table.nodes.get(node.reads[0]!)?.status, 'present');
});

test('invalid evidence yields a failed attempt without retaining the payload', async () => {
  const cyclic: { loop?: unknown } = {};
  cyclic.loop = cyclic;
  for (const why of [
    cyclic,
    { value: NaN },
    { value: new Date() },
    { value: Symbol('x') },
    { value: [1, , 3] },
  ]) {
    const table = new EvaluationTable();
    const invalid = field<void, boolean>('invalid', () => ({
      value: true,
      why: why as never,
    }));
    const out = await table.evaluate(invalid, undefined, identity);
    assert.ok(out.status === 'failed' && out.error instanceof TypeError);
    assert.equal(Object.hasOwn(table.nodes.get(out.id)!, 'why'), false);
  }
});

test('a field cannot claim presence and omission in the same outcome', async () => {
  // @ts-expect-error a result with an omitted marker and a value is contradictory
  const invalid = optionalField<void, number>('ambiguous', () => ({
    value: 4,
    omitted: true,
    why: {},
  }));
  const table = new EvaluationTable();
  const result = await table.evaluate(invalid, undefined, identity);
  assert.ok(result.status === 'failed' && result.error instanceof TypeError);
});

test('optional undefined markers follow plain strict TypeScript presence semantics', async () => {
  const present = field<void, undefined>('present', () =>
    Object.defineProperty({ value: undefined, why: {} }, 'omitted', {
      value: undefined,
    }),
  );
  const omitted = optionalField<void, number>('omitted', () =>
    Object.defineProperty({ omitted: true as const, why: {} }, 'value', {
      value: undefined,
    }),
  );
  const table = new EvaluationTable();
  assert.equal(
    (await table.evaluate(present, undefined, identity)).status,
    'present',
  );
  assert.equal(
    (await table.evaluate(omitted, undefined, identity)).status,
    'omitted',
  );
});

test('a projection cache key accepts every input that its field rules can read', async () => {
  const { DiBag } = await import('di-bag');
  const { pojoDiBagModule } = await import('../src/pojo.di-bag-module.js');
  const testDiBagContainer = DiBag.createBuilder()
    .withInstalledModules([pojoDiBagModule])
    .buildContainer();
  try {
    const leaf = field<unknown, number>('leaf', () => ({ value: 1, why: {} }));
    const wide = field<unknown, number>('wide', async (ctx) => ({
      value: await ctx.read(leaf, {}),
      why: {},
    }));
    const make = testDiBagContainer.resolve('pojo').forInput<string>();
    // @ts-expect-error this resolver can supply a non-string input to the projection cache
    make.project({ wide: () => wide }, { cacheKey: (s) => s.toUpperCase() });
    const text = field<string, number>('text', (ctx) => ({
      value: ctx.input.length,
      why: {},
    }));
    const narrow = field<string, number>('narrow', async (ctx) => ({
      value: await ctx.read(text, 'ok'),
      why: {},
    }));
    const projection = make.project(
      { narrow: () => narrow },
      { cacheKey: (s) => s.toUpperCase() },
    );
    assert.deepEqual((await projection.build({ input: 'initial' })).value, {
      narrow: 2,
    });
  } finally {
    await testDiBagContainer.close();
  }
});

test('value reads await promise payloads and inspection preserves the original payload', async () => {
  const payload = Promise.resolve(4);
  const promised = field<void, Promise<number>>('promised', () => ({ value: payload, why: {} }));
  const check = field<void, number>('check', async ctx => {
    const inspected = await ctx.inspect(promised);
    assert.ok(inspected.present);
    assert.equal(inspected.value, payload);
    const a = await ctx.read(promised).then(n => n.toFixed(0));
    const b = await ctx.readFresh(promised).then(n => n.toFixed(0));
    return { value: Number(a) + Number(b), why: {} };
  });
  const evaluated = await new EvaluationTable().evaluate(check, undefined, identity);
  assert.ok(evaluated.status === 'present');
  assert.equal(evaluated.value, 8);
});
