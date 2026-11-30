import { definePojo, type PojoDefinitions } from '../src';

type Settings = {
  requestBudget: number;
  enabledTools: string[];
  auditLogging: boolean;
};

type Tenant = 'acme' | 'birch';
type TenantPolicy = Partial<Settings>;
type Source = 'tenant policy' | 'service default';
type LoadPolicy = (tenant: Tenant) => Promise<TenantPolicy>;
type All = Settings & { tenantPolicy: TenantPolicy };
type Definitions = PojoDefinitions<All, Tenant, Source>;

const defaults: Settings = {
  requestBudget: 100,
  enabledTools: ['search'],
  auditLogging: true,
};

const policies: Record<Tenant, TenantPolicy> = {
  acme: { requestBudget: 0, auditLogging: false },
  birch: { enabledTools: [] },
};

function setting<T>(
  override: T | undefined,
  fallback: T,
): { value: T; metadata: Source } {
  return override === undefined
    ? { value: fallback, metadata: 'service default' }
    : { value: override, metadata: 'tenant policy' };
}

const effectiveSettings = {
  requestBudget: (_, { resolveCached }) => ({
    async: async () => {
      const { value: policy } = await resolveCached.tenantPolicy().async();
      return setting(policy.requestBudget, defaults.requestBudget);
    },
  }),
  enabledTools: (_, { resolveCached }) => ({
    async: async () => {
      const { value: policy } = await resolveCached.tenantPolicy().async();
      return setting(policy.enabledTools, defaults.enabledTools);
    },
  }),
  auditLogging: (_, { resolveCached }) => ({
    async: async () => {
      const { value: policy } = await resolveCached.tenantPolicy().async();
      return setting(policy.auditLogging, defaults.auditLogging);
    },
  }),
} satisfies Pick<Definitions, keyof Settings>;

function tenantPolicyFields(loadPolicy: LoadPolicy) {
  return {
    tenantPolicy: (tenant) => ({
      async: async () => ({ value: await loadPolicy(tenant) }),
    }),
  } satisfies Pick<Definitions, 'tenantPolicy'>;
}

function createSettingsConstructor(loadPolicy: LoadPolicy) {
  return definePojo<All, Tenant, Source>(
    { ...tenantPolicyFields(loadPolicy), ...effectiveSettings },
    { concurrency: 3 },
  ).selectOutputFields('auditLogging', 'enabledTools', 'requestBudget');
}

async function main() {
  let reads = 0;
  const settings = createSettingsConstructor(async (tenant) => {
    reads++;
    return policies[tenant];
  });

  for (const tenant of ['acme', 'birch'] as const) {
    const before = reads;
    const result = await settings.buildAsync({ input: tenant });
    const requestBudget = result.requireFieldAt(['requestBudget']);
    const policyReads = reads - before;
    if (policyReads !== 1) {
      throw new Error(
        `Expected one policy read for ${tenant}, got ${policyReads}`,
      );
    }
    console.log(
      JSON.stringify({
        tenant,
        settings: result.value,
        requestBudgetSource: requestBudget.metadata,
        policyReads,
      }),
    );
  }
}

void main();
