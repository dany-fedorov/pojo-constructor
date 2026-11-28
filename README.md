# POJO Constructor

**Why is this tenant’s request budget zero?** Build the settings from one policy read and keep the answer alongside each value.

POJO Constructor builds typed objects from field resolvers. Define each rule in its own function, share synchronous or asynchronous dependencies within a build, and select the fields your caller should see. Use it for service configuration, tenant policies, or any object whose fields have independent rules and shared inputs.

## Examples

Install the package with `npm install pojo-constructor`.

### Build an object from field rules

Export a group of field definitions from one module and extend it in another. The invoice rule reads the price through the build's cache.

```typescript
import { PojoConstructorSync, type PojoConstructorSyncProps } from 'pojo-constructor';

const pricing = {
  price: (input) => input,
} satisfies PojoConstructorSyncProps<{ price: number }, number>;

const invoice = new PojoConstructorSync<{ price: number; total: number }, number>({
  ...pricing,
  total: (_, { cache }) => 2 * cache.price(),
});

invoice.pojo(3); // { price: 3, total: 6 }
```

### Build tenant settings from a shared policy

Define internal dependencies alongside public fields, then use `select` to expose the settings the caller needs. The policy loader is supplied by the application. An explicit budget of zero overrides the default, and the resulting field records its source.

```typescript
import { definePojo, type PojoDefinitions } from 'pojo-constructor';

type Source = 'service default' | 'tenant policy';
type Policy = { requestBudget?: number };
type Fields = { requestBudget: number; tenantPolicy: Policy };
type Definitions = PojoDefinitions<Fields, string, Source>;

const budgetFields = {
  requestBudget: (_, { cache }) => ({
    async: async () => {
      const { value: policy } = await cache.tenantPolicy().async();
      return policy.requestBudget === undefined
        ? { value: 100, metadata: 'service default' }
        : { value: policy.requestBudget, metadata: 'tenant policy' };
    },
  }),
} satisfies Pick<Definitions, 'requestBudget'>;

function settingsFor(loadPolicy: (id: string) => Promise<Policy>) {
  const policyFields = {
    tenantPolicy: (id) => ({
      async: async () => ({ value: await loadPolicy(id) }),
    }),
  } satisfies Pick<Definitions, 'tenantPolicy'>;

  return definePojo<Fields, string, Source>({
    ...policyFields,
    ...budgetFields,
  }).select('requestBudget');
}

const settings = settingsFor(async () => ({ requestBudget: 0 }));
const result = await settings.async('acme');
// result.value is { requestBudget: 0 }
// result.get(['requestBudget']) is { value: 0, metadata: 'tenant policy' }
```

The full example builds three settings from one shared policy read per tenant. Run it offline after installing the repository's dependencies with Node.js 24.20.0 and npm 11. [Runnable tenant example](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-13-tenant-settings.ts)

```sh
npm ci
npm run ts-file -- ./examples/example-13-tenant-settings.ts
```

```text
{"tenant":"acme","settings":{"auditLogging":false,"enabledTools":["search"],"requestBudget":0},"requestBudgetSource":"tenant policy","policyReads":1}
{"tenant":"birch","settings":{"auditLogging":true,"enabledTools":[],"requestBudget":100},"requestBudgetSource":"service default","policyReads":1}
```

### Offer an alternative configuration

Give a field a named override. Here the trial keeps audit logging enabled and uses a smaller budget.

```typescript
import { PojoConstructorSyncBoxed } from 'pojo-constructor';

const ctor = new PojoConstructorSyncBoxed<{ requestBudget: number; auditLogging: boolean }>({
  requestBudget: () => ({
    value: 100,
    metadata: 'service default',
    variants: { trial: { value: 10, metadata: 'trial policy' } },
  }),
  auditLogging: () => ({ value: true }),
});

const base = ctor.pojo();
const trial = base.variants?.['trial'];
// base.value is { auditLogging: true, requestBudget: 100 }
// trial?.get(['requestBudget']) is { value: 10, metadata: 'trial policy' }
```

### Use SAS Box and Val Box

Use a SAS Box loader to choose how a field is acquired. Convert its Val Box snapshot into a field result with separate value and metadata channels. With DI Bag, resolve a service at application setup and pass it to the field factory, as with the policy loader above.

```typescript
import { SasBox } from 'sas-box';
import { ValBox } from 'val-box';
import { definePojo, fromSasBox, fromValBox } from 'pojo-constructor';

const quota = new ValBox.WithValue.WithMetadata(0, 'tenant policy');
const settings = definePojo<{ quota: number }>({
  quota: () => fromSasBox(SasBox.fromSync(
    () => fromValBox(quota.snapshot(), { requireValue: true }),
  )),
}).select('quota');

settings.sync().get(['quota']); // { value: 0, metadata: 'tenant policy' }
```

## API reference

### `definePojo<All, Input, Metadata>(definitions, options?)`

Declare an explicit schema for public fields and internal dependencies. Supply one own resolver per string key, including optional fields. Keep dependencies acyclic. A resolver receives the build input and helpers, and returns `{ sync }`, `{ async }`, or both. Each implementation returns a field result with `value`, optional `metadata`, and optional `variants`.

Use `PojoDefinitions<All, Input, Metadata>` to type a complete definition map and `Pick<PojoDefinitions<...>, Keys>` to type an independently reusable group.

| Option | Behavior |
| --- | --- |
| `concurrency` | Limits concurrent evaluation of selected fields in async builds. |
| `cacheKeyFromConstructorInput` | Computes the identity used for cached reads. The default uses the input itself, so objects share a cache entry by reference. |
| `name` | Sets the name exposed by the resolver's `constructorName` helper. |

### `definition.select(...keys)` and build modes

`select` returns a reusable projection. Its value, metadata, and variants expose the selected fields. Literal keys produce a `Pick` of the schema. Dynamic key lists and union keys make potentially absent fields optional.

- `projection.sync(input)` returns a `PojoHost` and requires a sync implementation for each field it resolves.
- `projection.async(input)` returns a promise for a `PojoHost`. It prefers an async implementation and falls back to sync.
- Each call starts with a fresh cache. A sync build throws on failure and an async build rejects.

The input type defaults to `undefined`. If the input type excludes `undefined`, you must supply an argument to build. Within a field, `cache.someField()` inherits the current input and shares work, including pending async reads. Pass an input to read a different cache entry. Use `proxy.someField()` for an uncached read.

### Field results and `PojoHost`

| Member | Behavior |
| --- | --- |
| `host.value` | The assembled plain object. |
| `host.metadata` | Optional metadata keyed by field. Each resolver supplies its own metadata. |
| `host.get(path)` | Returns the value and any metadata at a typed path such as `['settings', 'quota']`. Throws if the value is absent. |
| `host.variants` | Optional named hosts for alternative objects. Fields without an override inherit their base results. |

Return `{}` to omit an optional boxed field, or include `metadata` alone to record why it was omitted. Read that metadata through `host.metadata`. Use `{ value: undefined }` to create an own property whose value is undefined. A required projection field must supply the value channel in its base and variant results.

Fields that supply the same variant name contribute to the same alternative. Returning a nested boxed host propagates its variants to the parent. Variants override field results and use the values already computed for other fields.

### Class constructors

| Mode | Plain-value constructor | Boxed constructor | Build |
| --- | --- | --- | --- |
| Sync | `PojoConstructorSync` | `PojoConstructorSyncBoxed` | `ctor.pojo(input)` |
| Async | `PojoConstructorAsync` | `PojoConstructorAsyncBoxed` | `await ctor.pojo(input)` |
| Combined | `PojoConstructorSyncAndAsync` | `PojoConstructorSyncAndAsyncBoxed` | `ctor.pojo(input).sync()` or `await ctor.pojo(input).async()` |

Plain-value constructors accept raw field results and return a plain object. A field returning `undefined` is omitted. Boxed constructors accept field envelopes and return a `PojoHost`. Field types follow the constructor names, such as `PojoConstructorAsyncProps` and `PojoConstructorAsyncBoxedProps`.

Class constructor options include `keys` to select fields dynamically, `sortKeys` to order them, `catch(error, { key, keysStack })` to collect failures, and `propsDecorators` to wrap field methods. A collecting handler or restricted key list can leave out declared fields. A combined `.pojo(input)` handle shares its cache across its two build modes. Call `.pojo(input)` again for a fresh cache.

### Adapters and decorators

- `fromSasBox(source)` forwards the supplied acquisition methods with their receiver and results. Wrap a raw payload in `{ value: payload }` when the result will be used as a boxed field.
- `fromValBox(snapshot, options?)` preserves value and metadata presence and omits the alias. Set `requireValue: true` to throw when the snapshot has no value.
- `PojoConstructorAdapters` converts individual field methods, field maps, proxies, or constructors. The mode strings include `'sync'`, `'async'`, and `'sync-and-async'` for boxed results, with `-unboxed` forms for raw values. Use `src: 'plain'` for an existing object and supply metadata or variants when constructing boxed results. [Field map adapter example](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-9-unboxed-adapters.ts)
- `PojoConstructorDecorators.props(decorator)` wraps field methods. Pass the result in `propsDecorators` to apply it at construction or for one build. [Decorator example](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-12-props-decorator-option-on-constructor.ts)

Browse signatures and public types in the [generated API reference](https://dany-fedorov.github.io/pojo-constructor/modules.html).
