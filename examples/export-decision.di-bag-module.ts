import { DiBag } from 'di-bag';
import { field, type Field, type PojoRuntime } from '../src/index.js';

export interface ExportRequest {
  tenantId: string;
  day: string;
  requestedRows: number;
}

interface Policy {
  exportsEnabled: boolean;
  dailyLimit: number;
  revision: string;
}

interface Usage {
  exportedRows: number;
  ledgerId: string;
}

export interface PolicyReader {
  read(tenantId: string): Promise<Policy>;
}

export interface UsageReader {
  read(tenantId: string, day: string): Promise<Usage>;
}

type ExportField<Value> = Field<ExportRequest, Value>;

export const exportDecisionDiBagModule = DiBag.createBuilder()
  .withServices({
    policy: (deps: { policyReader: PolicyReader }) =>
      field<ExportRequest, Policy>('policy', async ({ input }) => {
        const policy = await deps.policyReader.read(input.tenantId);
        return {
          value: policy,
          why: {
            source: 'tenant policy',
            revision: policy.revision,
            exportsEnabled: policy.exportsEnabled,
            dailyLimit: policy.dailyLimit,
          },
        };
      }),
    usage: (deps: { usageReader: UsageReader }) =>
      field<ExportRequest, Usage>('usage', async ({ input }) => {
        const usage = await deps.usageReader.read(input.tenantId, input.day);
        return {
          value: usage,
          why: {
            source: 'daily usage ledger',
            day: input.day,
            ledgerId: usage.ledgerId,
            exportedRows: usage.exportedRows,
          },
        };
      }),
  })
  .withServices({
    remaining: (deps: { policy: ExportField<Policy>; usage: ExportField<Usage> }) =>
      field<ExportRequest, number>('remaining', async ctx => {
        const [policy, usage] = await Promise.all([
          ctx.read(deps.policy),
          ctx.read(deps.usage),
        ]);
        return {
          value: Math.max(0, policy.dailyLimit - usage.exportedRows),
          why: { rule: 'Daily limit minus rows already exported, floored at zero' },
        };
      }),
  })
  .withServices({
    allowed: (deps: { policy: ExportField<Policy>; remaining: ExportField<number> }) =>
      field<ExportRequest, boolean>('allowed', async ctx => {
        const policy = await ctx.read(deps.policy);
        if (!policy.exportsEnabled) {
          return { value: false, why: { reason: 'Tenant policy disables exports' } };
        }

        const remaining = await ctx.read(deps.remaining);
        const { requestedRows } = ctx.input;
        return {
          value: requestedRows <= remaining,
          why: { rule: 'Requested rows must fit within the remaining quota', requestedRows, remaining },
        };
      }),
  })
  .withServices({
    exportDecision: (deps: {
      pojo: PojoRuntime;
      allowed: ExportField<boolean>;
      remaining: ExportField<number>;
    }) => deps.pojo.forInput<ExportRequest>().project({
      allowed: () => deps.allowed,
      remaining: () => deps.remaining,
    }),
  })
  .buildModule({ moduleLabel: 'export-decision', exportedServiceKeys: ['exportDecision'] });
