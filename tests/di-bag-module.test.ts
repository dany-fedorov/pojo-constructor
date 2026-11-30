import assert from 'node:assert/strict';
import test from 'node:test';
import { DiBag } from 'di-bag';
import { settingsModule, type PolicyReader } from '../examples/di-bag-settings.js';
import { field, pojoModule, type Field, type PojoRuntime } from '../src/index.js';

function reader(budget?: number): PolicyReader {
  return { read: async () => budget === undefined ? { revision: '42' } : { budget, revision: '42' } };
}

test('two application bags use one feature with different policies and detached explanations', async () => {
  const host = (policy: PolicyReader) => DiBag.createBuilder()
    .withInstalledModules([settingsModule, pojoModule])
    .withServices({ policy: () => policy })
    .buildContainer();
  const explicit = host(reader(0));
  const fallback = host(reader());
  async function run(app: typeof explicit) {
    try {
      return await app.resolve('settings').select('canSend').build({ input: 'acme' });
    } finally {
      await app.close();
    }
  }
  const [a, b] = await Promise.all([run(explicit), run(fallback)]);
  assert.deepEqual(a.value, { canSend: false });
  assert.deepEqual(a.value, b.value);
  const evidence = (result: typeof a) => result.explain(['canSend'])!.nodes.find(n => n.label === 'budget')?.why;
  assert.deepEqual(evidence(a), { source: 'policy', revision: '42' });
  assert.deepEqual(evidence(b), { source: 'default', reason: 'budget absent from policy' });
});

test('renamed installations, private bindings, deferred acquisition and scoped ownership', async () => {
  let opened = 0;
  let reads = 0;
  let closed = 0;
  const graph = DiBag.createBuilder()
    .withInstalledModules([
      pojoModule,
      settingsModule,
      settingsModule
        .withRenamedRequirement({ currentRequirementKey: 'policy', newRequirementKey: 'otherPolicy' })
        .withRenamedExport({ currentExportKey: 'settings', newExportKey: 'otherSettings' }),
    ])
    .withServices({
      policy: DiBag.providerWithDisposal({
        provider: (): PolicyReader => {
          opened++;
          return { read: async () => { reads++; return { budget: 9, revision: '9' }; } };
        },
        disposeService: () => { closed++; },
      }),
      otherPolicy: (): PolicyReader => reader(7),
    });
  graph.verifyGraphAtCompileTime() satisfies void;
  const app = graph.buildContainer();
  try {
    const projection = app.resolve('settings');
    assert.equal(opened, 0);
    const result = await projection.select('budget', 'canSend').build({ input: 'acme' });
    assert.deepEqual(result.value, { budget: 9, canSend: true });
    assert.equal(opened, 1);
    assert.equal(reads, 1);
    assert.equal(closed, 0);
    assert.equal((await app.resolve('otherSettings').select('budget').build({ input: 'acme' })).value.budget, 7);
    const child = app.createChildContainer(['policy'], { policy: (): PolicyReader => reader(0) });
    try {
      const local = await child.resolve('settings').select('budget').build({ input: 'acme' });
      assert.equal(local.value.budget, 0);
    } finally {
      await child.close();
    }
    assert.equal(closed, 0);
    assert.equal((await projection.select('budget').build({ input: 'acme' })).value.budget, 9);
    assert.equal(reads, 2);
    // @ts-expect-error The field is private to the sealed feature.
    assert.throws(() => app.resolve('budget'));
  } finally {
    await app.close();
  }
  assert.equal(closed, 1);
});

// @ts-expect-error The feature requires the host to bind its policy reader.
DiBag.createBuilder().withInstalledModules([pojoModule, settingsModule]).verifyGraphAtCompileTime() satisfies void;

test('one module derives a field from a handle exported by another module', async () => {
  type Price = Field<string, number>;
  const prices = DiBag.createBuilder().withServices({
    price: (deps: { lookup: (sku: string) => number }): Price =>
      field('price', ctx => ({ value: deps.lookup(ctx.input), why: { source: 'catalog' } })),
  }).buildModule({ exportedServiceKeys: ['price'] });
  const billing = DiBag.createBuilder().withServices({
    total: (deps: { price: Price }): Price =>
      field('total', async ctx => ({ value: 2 * await ctx.read(deps.price), why: { units: 2 } })),
  }).withServices({
    invoice: (deps: { total: Price; pojo: PojoRuntime }) =>
      deps.pojo.forInput<string>().project({ total: () => deps.total }),
  }).buildModule({ exportedServiceKeys: ['invoice'] });

  const bag = DiBag.createBuilder().withInstalledModules([pojoModule, prices, billing])
    .withServices({ lookup: () => (sku: string) => sku.length })
    .buildContainer();
  try {
    const result = await bag.resolve('invoice').build({ input: 'abc' });
    assert.deepEqual(result.value, { total: 6 });
    const trace = result.explain(['total'])!;
    const parent = trace.nodes.find(n => n.id === trace.rootId)!;
    const source = trace.nodes.find(n => n.id === parent.reads[0])!;
    assert.deepEqual([parent.label, source.label], ['total', 'price']);
    assert.deepEqual(source.why, { source: 'catalog' });
  } finally {
    await bag.close();
  }
});
