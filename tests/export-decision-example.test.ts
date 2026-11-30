import assert from 'node:assert/strict';
import test from 'node:test';
import { DiBag } from 'di-bag';
import { exportDecisionModule } from '../examples/export-decision-module.js';
import { pojoModule } from '../src/index.js';

test('the export module shares quota reads and skips usage for a policy denial', async (t) => {
  let policyReads = 0;
  let usageReads = 0;
  const bag = DiBag.createBuilder()
    .withInstalledModules([pojoModule, exportDecisionModule])
    .withServices({
      policyReader: () => ({
        async read(tenantId: string) {
          policyReads++;
          return { exportsEnabled: tenantId === 'acme', dailyLimit: 10_000, revision: '42' };
        },
      }),
      usageReader: () => ({
        async read(tenantId: string, day: string) {
          usageReads++;
          return { exportedRows: 8_000, ledgerId: tenantId + '-' + day };
        },
      }),
    })
    .buildContainer();
  t.after(() => bag.close());

  const input = { tenantId: 'acme', day: '2026-11-30', requestedRows: 5_000 };
  const decision = bag.resolve('exportDecision');
  const deniedByQuota = await decision.build({ input });
  assert.deepEqual(deniedByQuota.value, { allowed: false, remaining: 2000 });
  assert.equal(policyReads, 1);
  assert.equal(usageReads, 1);
  assert.equal(
    deniedByQuota.explain(['allowed'])?.nodes.find(node => node.label === 'remaining')?.id,
    deniedByQuota.explain(['remaining'])?.rootId,
  );

  const deniedByPolicy = await decision.select('allowed')
    .build({ input: { ...input, tenantId: 'blocked' } });
  assert.deepEqual(deniedByPolicy.value, { allowed: false });
  assert.deepEqual(deniedByPolicy.explain(['allowed'])?.nodes.map(node => node.label), ['allowed', 'policy']);
  assert.equal(policyReads, 2);
  assert.equal(usageReads, 1);
});
