import { DiBag } from 'di-bag';
import { field, pojoModule, type Field, type PojoRuntime } from '../src/index.js';

export interface PolicyReader {
  read(id: string): Promise<{ budget?: number; revision: string }>;
}

type Budget = Field<string, number>;
type CanSend = Field<string, boolean>;

/** Install this feature with pojoModule and a host-provided policy reader. */
export const settingsModule = DiBag.createBuilder()
  .withServices({
    budget: (deps: { policy: PolicyReader }): Budget =>
      field<string, number>('budget', async ({ input }) => {
        const policy = await deps.policy.read(input);
        return policy.budget === undefined
          ? { value: 0, why: { source: 'default', reason: 'budget absent from policy' } }
          : { value: policy.budget, why: { source: 'policy', revision: policy.revision } };
      }),
  })
  .withServices({
    canSend: (deps: { budget: Budget }): CanSend =>
      field<string, boolean>('canSend', async ctx => ({
        value: (await ctx.read(deps.budget)) > 0,
        why: { rule: 'budget > 0' },
      })),
  })
  .withServices({
    settings: (deps: { pojo: PojoRuntime; budget: Budget; canSend: CanSend }) =>
      deps.pojo.forInput<string>().project({
        budget: () => deps.budget,
        canSend: () => deps.canSend,
      }),
  })
  .buildModule({ moduleLabel: 'settings', exportedServiceKeys: ['settings'] });

async function main() {
  const app = DiBag.createBuilder()
    .withInstalledModules([pojoModule, settingsModule])
    .withServices({
      policy: (): PolicyReader => ({
        read: async id => id === 'acme' ? { budget: 0, revision: '42' } : { revision: '43' },
      }),
    })
    .buildContainer();
  try {
    const settings = app.resolve('settings').select('canSend');
    for (const tenant of ['acme', 'birch']) {
      const result = await settings.build({ input: tenant });
      const trace = result.explain(['canSend'])!;
      console.log(JSON.stringify({ tenant, settings: result.value, evidence: trace.nodes.map(n => n.why) }));
    }
  } finally {
    await app.close();
  }
}

if (require.main === module) void main();
