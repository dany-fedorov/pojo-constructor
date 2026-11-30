import {
  PojoConstructorAsync,
  PojoConstructorSync,
  PojoConstructorSyncAndAsync,
  PojoConstructorAsyncBoxed,
  PojoConstructorSyncBoxed,
  PojoConstructorSyncAndAsyncBoxed,
  constructPojoSync,
  constructPojoFromInstanceSync,
  constructPojoAsync,
  constructPojoFromInstanceAsync,
  constructPojoSyncAndAsync,
  constructPojoFromInstance,
  createFieldReadsAdapter,
  definePojoFor,
  fieldFromValue,
  fromValBoxSnapshot,
  requireOutputFields,
  definePojo,
  fromSasBox,
  fromValBox,
  type PojoDefinitions,
  type PojoHost,
  type PojoSchema,
  type PojoFieldResolver,
  type PojoFieldResult,
  type FieldAcquisition,
  type PojoBuildResult,
} from 'pojo-constructor';

type Settings = {
  nested?: { labels: readonly string[] };
  pair: readonly [boolean, { enabled: boolean }];
};

declare const host: PojoHost<Settings, 'service default' | 'tenant policy'>;
const root: Settings = host.get([]).value;
const optional: Settings['nested'] = host.get(['nested']).value;
const label: string = host.get(['nested', 'labels', 0] as const).value;
const enabled: boolean = host.get(['pair', 1, 'enabled']).value;
const source: 'service default' | 'tenant policy' | undefined = host.get([
  'pair',
  1,
  'enabled',
]).metadata;
const plain: Promise<{ enabled?: boolean }> = new PojoConstructorAsync({
  async enabled() {
    return true;
  },
}).pojo();
// @ts-expect-error Settings has no such field.
host.get(['missing']);
// @ts-expect-error The tuple ends at index 1.
host.get(['pair', 2]);
// @ts-expect-error Array elements are strings.
const wrongType: number = host.get(['nested', 'labels', 0]).value;

type Counter = { count: number };
type Tenant = { id: string };
declare const sync: PojoConstructorSync<Counter, Tenant>;
declare const asyncCtor: PojoConstructorAsync<Counter, Tenant>;
declare const combined: PojoConstructorSyncAndAsync<Counter, Tenant>;
declare const syncBoxed: PojoConstructorSyncBoxed<Counter, Tenant>;
declare const asyncBoxed: PojoConstructorAsyncBoxed<Counter, Tenant>;
declare const combinedBoxed: PojoConstructorSyncAndAsyncBoxed<Counter, Tenant>;
function buildForTenant<Input>(
  ctor: PojoConstructorSync<Counter, Input>,
  input: Input,
) {
  return ctor.pojo(input);
}
// @ts-expect-error A sync build requires its declared tenant.
sync.pojo();
// @ts-expect-error An async build requires its declared tenant.
asyncCtor.pojo();
// @ts-expect-error A combined build requires its declared tenant.
combined.pojo();
// @ts-expect-error A boxed sync build requires its declared tenant.
syncBoxed.pojo();
// @ts-expect-error A boxed async build requires its declared tenant.
asyncBoxed.pojo();
// @ts-expect-error A boxed combined build requires its declared tenant.
combinedBoxed.pojo();
// @ts-expect-error Explicit undefined is also missing the tenant.
sync.pojo(undefined, { name: 'missing tenant' });
declare const maybeTenant: PojoConstructorAsync<Counter, Tenant | undefined>;
maybeTenant.pojo();
maybeTenant.pojo(undefined, { name: 'global' });
maybeTenant.pojo({ id: 'acme' });

class SyncFields {
  constructor(readonly tenant: Tenant) {}
  count() {
    return { value: 1 };
  }
}
class CombinedFields {
  constructor(readonly tenant: Tenant) {}
  count() {
    return { sync: () => ({ value: 1 }) };
  }
}
const tenant = { id: 'acme' };
const syncFields = new SyncFields(tenant);
const asyncFields = { count: async () => syncFields.count() };
class AsyncDefinition {
  constructor(readonly tenant: Tenant) {}
  async count() {
    return { value: 1 };
  }
}
constructPojoSync<Counter, Tenant>(SyncFields, tenant, {
  cacheKeyFromConstructorInput: (input) => input.id,
});
constructPojoAsync<Counter, Tenant>(AsyncDefinition, tenant);
constructPojoSyncAndAsync<Counter, Tenant>(CombinedFields, tenant);
// @ts-expect-error Class wrappers require the declared input.
constructPojoSync<Counter, Tenant>(SyncFields);
// @ts-expect-error Class wrappers require the declared input.
constructPojoAsync<Counter, Tenant>(AsyncDefinition);
// @ts-expect-error Class wrappers require the declared input.
constructPojoSyncAndAsync<Counter, Tenant>(CombinedFields);
// @ts-expect-error Instance wrappers require the declared input.
constructPojoFromInstanceSync<Counter, Tenant>(syncFields);
// @ts-expect-error Instance wrappers require the declared input.
constructPojoFromInstanceAsync<Counter, Tenant>(asyncFields);
// @ts-expect-error Instance wrappers require the declared input.
constructPojoFromInstance<Counter, Tenant>(new CombinedFields(tenant));

type ProjectionFields = {
  policy: number;
  budget: number;
  description?: string;
  present: string | undefined;
  optionalUndefined?: string | undefined;
  7: boolean;
};
type Provenance = 'policy' | 'default';
type Definitions = PojoDefinitions<ProjectionFields, Tenant, Provenance>;

const policyField = {
  policy: ({ id }) => ({ sync: () => ({ value: id.length }) }),
} satisfies Pick<Definitions, 'policy'>;
const projected = definePojo<ProjectionFields, Tenant, Provenance>({
  ...policyField,
  budget: (_, { cache }) => ({
    sync: () => ({
      value: cache.policy().sync!().value,
      metadata: 'policy',
    }),
  }),
  description: () => ({ sync: () => ({ metadata: 'default' }) }),
  present: () => ({
    sync: () => ({
      value: undefined,
      variants: { trial: { value: undefined } },
    }),
  }),
  optionalUndefined: () => ({ sync: () => ({ value: undefined }) }),
});
const budgetProjection = projected.selectOutputFields(
  'budget',
  'description',
  'present',
);
const budgetHost: PojoHost<
  Pick<ProjectionFields, 'budget' | 'description' | 'present'>,
  Provenance
> = budgetProjection.sync(tenant);
const exactBudget: number = budgetHost.get(['budget']).value;
const budgetMetadata: Provenance | undefined = budgetHost.get([
  'budget',
]).metadata;
// @ts-expect-error Internal fields are absent from the projected value.
budgetHost.value.policy;
// @ts-expect-error Internal fields are absent from projected paths.
budgetHost.get(['policy']);
// @ts-expect-error The projection requires its declared input.
budgetProjection.async();
// @ts-expect-error Numeric field names are not selectable.
projected.selectOutputFields(7);
// @ts-expect-error Unknown field names are not selectable.
projected.selectOutputFields('hidden');

declare const fields: ('budget' | 'present')[];
const dynamicProjection = projected.selectOutputFields(...fields).sync(tenant);
const dynamicBudget: number | undefined = dynamicProjection.value.budget;
// @ts-expect-error A dynamic list may omit budget.
const guaranteedBudget: number = dynamicProjection.value.budget;
declare const either: 'budget' | 'present';
const mixedProjection = projected
  .selectOutputFields('policy', either)
  .sync(tenant);
const exactPolicy: number = mixedProjection.value.policy;
// @ts-expect-error A union key in a single slot may omit budget.
const unionBudget: number = mixedProjection.value.budget;
declare const unionOfSelections: ['budget'] | ['present'];
const unionProjection = projected
  .selectOutputFields(...unionOfSelections)
  .sync(tenant);
// @ts-expect-error A union of tuples may omit budget.
const tupleBudget: number = unionProjection.value.budget;

type PresenceFields = { result: number | undefined; optional?: string };
definePojo<PresenceFields>({
  // @ts-expect-error Required fields explicitly carry a value even when it is undefined.
  result: () => ({ sync: () => ({}) }),
  optional: () => ({ sync: () => ({}) }),
});
definePojo<PresenceFields>({
  result: () => ({
    // @ts-expect-error Variant overrides cannot omit the value of a required field.
    sync: () => ({ value: undefined, variants: { missing: {} } }),
  }),
  optional: () => ({ sync: () => ({}) }),
});
definePojo<PresenceFields>({
  result: () => ({ sync: () => ({ value: undefined }) }),
  // @ts-expect-error An optional string can be omitted but cannot explicitly contain undefined.
  optional: () => ({ sync: () => ({ value: undefined }) }),
});
// @ts-expect-error Each field in the graph must have a definition.
definePojo<PresenceFields>({ result: () => ({ sync: () => ({ value: 0 }) }) });
// @ts-expect-error Projection options do not accept legacy error collection.
definePojo(
  { budget: () => ({ sync: () => ({ value: 2 }) }) },
  {
    catch: () => undefined,
  },
);

const crossLibrary = definePojo<
  { value: number | undefined },
  undefined,
  Provenance
>({
  value: () =>
    fromSasBox({
      sync: undefined,
      async: async () =>
        fromValBox<number | undefined, Provenance>(
          {
            value: { present: true, value: undefined },
            metadata: { present: true, value: 'policy' },
            alias: 'policy box',
          },
          { requireValue: true },
        ),
    }),
}).selectOutputFields('value');
const crossLibraryHost: Promise<
  PojoHost<{ value: number | undefined }, Provenance>
> = crossLibrary.async();

const eagerSource = fromSasBox({ sync: () => 1, async: async () => 2 });
const eagerValue: number = eagerSource.sync();

const projectedFromOptional = definePojo<{ label?: string; count: number }>({
  label: () => ({ sync: () => ({}) }),
  count: (_, { cache }) => ({
    async: async () => ({
      value: (await cache.label().async()).value?.length ?? 0,
    }),
  }),
}).selectOutputFields('count');
const optionalDependency: Promise<PojoHost<{ count: number }>> =
  projectedFromOptional.async();

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B
  ? 1
  : 2
  ? true
  : false;
const exactProjection: Equal<
  ReturnType<typeof budgetProjection.sync>['value'],
  Pick<ProjectionFields, 'budget' | 'description' | 'present'>
> = true;

const promisedSource = fromSasBox({
  sync: () => Promise.resolve(42),
  async: async () => 42,
});
const synchronousPromise: Promise<number> = promisedSource.sync();
const asynchronousValue: Promise<number> = promisedSource.async();

// @ts-expect-error An index signature does not specify a finite graph.
definePojo<Record<string, number>>({ a: () => ({ sync: () => ({}) }) });

async function verifyPartialBuildType() {
  const result = await budgetProjection.buildPartialAsync({ input: tenant });
  const optionalBudget: number | undefined = result.value.budget;
  // @ts-expect-error A partial build can omit even a required field.
  const requiredBudget: number = result.value.budget;
  return { optionalBudget, requiredBudget };
}
void verifyPartialBuildType;

type ReviewerSchema = { limit: number };
const resolveLimit: PojoFieldResolver<ReviewerSchema, 'limit'> = () =>
  limitAcquisition;
const limitResult: PojoFieldResult<number> = {
  value: 5,
  variantOverrides: { trial: { value: 2 } },
};
const limitAcquisition: FieldAcquisition<PojoFieldResult<number>> = {
  sync: () => limitResult,
};
const reviewerSchema: PojoSchema<ReviewerSchema> = definePojo<ReviewerSchema>({
  limit: resolveLimit,
});
const builtLimit: PojoBuildResult<ReviewerSchema> = reviewerSchema
  .selectOutputFields('limit')
  .buildSync();

const inferredSchema = definePojo({
  base: () => ({ sync: () => ({ value: 5 }) }),
  label: () => ({
    async: async () => ({ value: 'a', variantOverrides: { hidden: {} } }),
  }),
  omitted: () => ({ sync: () => ({ metadata: 'no input' }) }),
  present: () => ({ sync: () => ({ value: undefined }) }),
});
const inferredFull = inferredSchema
  .selectOutputFields('base', 'label', 'omitted', 'present')
  .buildSync().value;
const inferredNumber: number = inferredFull.base;
const inferredOptional: string | undefined = inferredFull.label;
const inferredPresent: { present: undefined } = inferredFull;
const labelAlwaysPresent: string = inferredFull.label;
const hidden = inferredSchema
  .selectOutputFields('label')
  .buildSync()
  .variantNamed('hidden')!;
// @ts-expect-error A named variant can omit the field.
const variantLabel: string = hidden.value.label;
// @ts-expect-error The definition has no such field.
inferredSchema.selectOutputFields('unknown');

// @ts-expect-error Inference requires a boxed field result.
definePojo({ malformed: () => ({ sync: () => 3 }) });

const typedInputSchema = definePojoFor<{ amount: number }>()({
  amount: ({ amount }) => fieldFromValue(amount),
});
const typedInputValue: number = typedInputSchema
  .selectOutputFields('amount')
  .buildSync({ input: { amount: 6 } }).value.amount;
const objectReads = createFieldReadsAdapter({
  src: 'object-values',
  dst: 'sync-and-async-boxed',
})({ amount: 6 });
const readAmount: number = objectReads.amount().sync().value;
const staticSnapshot: number = fromValBoxSnapshot({
  value: { present: true, value: 6 },
  metadata: { present: false },
  alias: null,
}).value;
const checkedOutput: number = requireOutputFields(
  {} as { amount?: number },
  'amount',
).amount;
const checkedBoxed: number = new PojoConstructorSyncBoxed<{ amount: number }>({
  amount: () => ({ value: 6 }),
})
  .buildSync()
  .requireFields('amount').value.amount;
