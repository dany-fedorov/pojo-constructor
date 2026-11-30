import { DiBag } from 'di-bag';
import { field, type Field, type PojoRuntime } from '../src/index.js';

export interface PolicyReader {
  read(id: string): Promise<{ budget?: number; revision: string }>;
}

type Budget = Field<string, number>;
type CanSend = Field<string, boolean>;

/** Install this feature with pojoDiBagModule and a host-provided policy reader. */
export const settingsDiBagModule = DiBag.createBuilder()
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
