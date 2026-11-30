import assert from 'node:assert/strict';
import test from 'node:test';
import { DiBag } from 'di-bag';
import { field, optionalField, pojoDiBagModule } from '../src/index.js';

test('explanations survive container closure and isolate reachable, observed evidence', async () => {
  const testDiBagContainer = DiBag.createBuilder()
    .withInstalledModules([pojoDiBagModule])
    .buildContainer();
  let calls = 0;
  const evidence = { rule: { name: 'positive' } };
  const budget = field<boolean, number>('budget', ({ input }) => {
    calls++;
    return { value: 0, why: { source: input ? 'policy' : 'default' } };
  });
  const unused = field<boolean, number>('unused', () => {
    throw new Error('untaken');
  });
  const allowed = field<boolean, boolean>('allowed', async (ctx) => {
    const amount = await ctx.read(budget);
    return { value: amount > 0 && (await ctx.read(unused)) > 0, why: evidence };
  });
  const projection = testDiBagContainer
    .resolve('pojo')
    .forInput<boolean>()
    .project({ result: () => allowed, unused: () => unused });
  const policy = await projection.select('result').build({ input: true });
  const fallback = await projection.select('result').build({ input: false });
  await testDiBagContainer.close();
  evidence.rule.name = 'changed';
  assert.deepEqual(policy.value, fallback.value);
  const p = policy.explain(['result'])!;
  const f = fallback.explain(['result'])!;
  assert.deepEqual(
    p.nodes.map((n) => n.label),
    ['allowed', 'budget'],
  );
  assert.deepEqual(p.nodes[0]?.why, { rule: { name: 'positive' } });
  assert.deepEqual(p.nodes[1]?.why, { source: 'policy' });
  assert.deepEqual(f.nodes[1]?.why, { source: 'default' });
  assert.equal(policy.explain(['unused']), undefined);
  assert.deepEqual(policy.explain(['result']), p);
  assert.equal(calls, 2);
});

test('a diamond exposes one shared evaluation and read order follows calls', async (t) => {
  const testDiBagContainer = DiBag.createBuilder()
    .withInstalledModules([pojoDiBagModule])
    .buildContainer();
  t.after(() => testDiBagContainer.close());
  const leaf = field<void, number>('leaf', () => ({ value: 2, why: {} }));
  const left = field<void, number>('left', async (ctx) => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    return { value: await ctx.read(leaf), why: {} };
  });
  const right = field<void, number>('right', async (ctx) => ({
    value: await ctx.read(leaf),
    why: {},
  }));
  const root = field<void, number>('root', async (ctx) => {
    const [a, b] = await Promise.all([ctx.read(left), ctx.read(right)]);
    return { value: a + b, why: {} };
  });
  const r = await testDiBagContainer
    .resolve('pojo')
    .forInput<void>()
    .project({ root: () => root, leaf: () => leaf })
    .build({ input: undefined });
  const trace = r.explain(['root'])!;
  const at = (label: string) => trace.nodes.find((n) => n.label === label)!;
  assert.equal(trace.nodes.length, 4);
  assert.deepEqual(at('root').reads, [at('left').id, at('right').id]);
  assert.deepEqual(at('left').reads, [at('leaf').id]);
  assert.deepEqual(at('right').reads, [at('leaf').id]);
  assert.equal(at('leaf').id, r.explain(['leaf'])?.rootId);
});

test('present undefined, omitted and unselected outputs have distinct path behavior', async (t) => {
  const testDiBagContainer = DiBag.createBuilder()
    .withInstalledModules([pojoDiBagModule])
    .buildContainer();
  t.after(() => testDiBagContainer.close());
  const absent = optionalField<void, number>('absent', () => ({
    omitted: true,
    why: {},
  }));
  const undef = field<void, undefined>('undef', () => ({
    value: undefined,
    why: {},
  }));
  const out = await testDiBagContainer
    .resolve('pojo')
    .forInput<void>()
    .project({ absent: () => absent, undef: () => undef, other: () => undef })
    .select('undef', 'absent')
    .build({ input: undefined });
  assert.deepEqual(Object.keys(out.value), ['undef']);
  assert.equal(out.explain(['undef'])?.nodes[0]?.status, 'present');
  assert.equal(out.explain(['absent'])?.nodes[0]?.status, 'omitted');
  assert.equal(out.explain(['other']), undefined);
  assert.equal(out.explain(['absent', 'x']), undefined);
});
