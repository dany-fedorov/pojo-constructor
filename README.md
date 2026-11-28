# POJO Constructor

Build a TypeScript object one field at a time. In this tenant-settings demonstration, Acme sets its request budget to zero, disables audit logging, and inherits the service's enabled tools. Three independently defined fields share one policy read. The result records why the budget is zero.

```text
{"tenant":"acme","settings":{"auditLogging":false,"enabledTools":["search"],"requestBudget":0},"requestBudgetSource":"tenant policy","policyReads":1}
{"tenant":"birch","settings":{"auditLogging":true,"enabledTools":[],"requestBudget":100},"requestBudgetSource":"service default","policyReads":1}
```

## Run the tenant example

From a checkout, use Node.js 24.20.0 and npm 11, the toolchain used to build and test the package.

```sh
npm ci
npm run ts-file -- ./examples/example-13-tenant-settings.ts
```

The example runs offline after installation. It injects a local policy loader, counts its reads, and builds settings for Acme and Birch in succession. The service uses its default for each missing policy setting. An explicit `0`, `false`, or empty array wins. [Full runnable example](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-13-tenant-settings.ts)

Install the library with `npm install pojo-constructor`. Use `definePojo` with an explicit field schema that includes public fields and internal dependencies. This example composes the budget rule with a policy loader supplied by the application.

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

`select` returns a reusable projection. Its value, metadata, and variants expose the selected fields. With literal keys, the host's type is the corresponding `Pick`. If you spread a dynamic list or pass a union of keys, fields that might be absent are optional in the result. Each string key in the schema needs an own resolver in the definition object, including keys for optional outputs. Use a finite set of field names and keep dependencies acyclic.

### Choosing between a function and field constructors

An ordinary async function can load the policy once, compute all the settings, and return them together. Use it when the settings live in one place and the caller only needs their values.

Both implementations produced the same settings and sources with one read per tenant. Adding the third setting, `auditLogging`, shows where the work goes.

| Change | Plain function in the pilot | Typed projection in the example |
| --- | --- | --- |
| Add the setting | Extend the returned settings and source map | Add one resolver returning its value and source, then select its key |
| Share the policy | Pass the loaded policy to the new rule | Read `await cache.tenantPolicy().async()` from the new resolver |
| Explain a zero budget | Read the corresponding entry in the source map | Read `result.get(['requestBudget']).metadata` |

### Shared reads, presence, and errors

- **Cache.** `cache.tenantPolicy().async()` shares an in-flight read within one build. It uses the current build input. By default the cache key is the field name and the input itself. Equal primitives share a result, and objects share a result when they are the same reference. Set `cacheKeyFromConstructorInput` to choose another identity. Each `.sync(input)` or `.async(input)` call starts with a fresh cache.
- **Provenance.** The field resolver supplies `metadata` alongside `value`. The third type parameter, `Source` in the example, can restrict the metadata fields may return. For a present field, `result.get(['requestBudget'])` returns its value and any supplied metadata.
- **Presence.** Return `{}` to omit an optional property or supply metadata alone. A field whose declared type includes `undefined` can return `{ value: undefined }` to create an own property. Required fields must include `value` in their base result and each variant override. Check property presence with `Object.prototype.hasOwnProperty.call(result.value, key)`. For an omitted field, read any metadata through `result.metadata` because `.get(path)` requires a value.
- **Execution.** An async build prefers each field's `async` method and falls back to `sync`. A sync build requires a sync implementation for each field it resolves. Async builds reject on errors, and sync builds throw. The optional settings are `concurrency`, `cacheKeyFromConstructorInput`, and `name`.
- **Variants.** A selected field may supply named variants. An unselected dependency's variants are private unless a selected resolver includes them in its own result.

### Adapt SasBox and ValBox fields

If your application uses `sas-box` or `val-box`, adapt their public interfaces explicitly. `fromSasBox` preserves the original receiver, acquisition modes, and returned field results. `fromValBox` converts a snapshot's independent value and metadata presence and ignores the alias. For a required field, pass `{ requireValue: true }` to make a missing value a build error.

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

Use `{ value: payload }` for a business object, including one with properties named `sync`, `async`, `value`, or `metadata`.

## Constructors and migration from v9

In v10, the unqualified constructors take field methods that return plain values. The boxed constructors accept field results with `value`, `metadata`, and optional alternatives. Use the class constructors when you need options such as a collecting error handler or decorators.

| Mode | Plain-value constructor | Boxed constructor | Build |
| --- | --- | --- | --- |
| Sync | `PojoConstructorSync` | `PojoConstructorSyncBoxed` | `ctor.pojo(input)` |
| Async | `PojoConstructorAsync` | `PojoConstructorAsyncBoxed` | `await ctor.pojo(input)` |
| Combined | `PojoConstructorSyncAndAsync` | `PojoConstructorSyncAndAsyncBoxed` | `ctor.pojo(input).sync()` or `await ctor.pojo(input).async()` |

```typescript
import { PojoConstructorSync } from 'pojo-constructor';

const ctor = new PojoConstructorSync<{ port: number }>({ port: () => 3000 });
const settings = ctor.pojo();
console.log(settings.port); // 3000
```

- To keep a v9 field returning `{ value }`, change its class import to the corresponding `Boxed` name. Code that reads `host.value`, `host.metadata`, or `host.get(path)` can then keep doing so. Field declaration types follow the constructor names. For example, `PojoConstructorAsyncProps` describes raw values and `PojoConstructorAsyncBoxedProps` describes boxed results. The same naming applies to `PropFn`, `Proxy`, and `HelpersHost`. Explicit names such as `PojoConstructorAsyncUnboxedProps` remain available.
- The short aliases `PCS` (sync), `PCAS` (async), and `PCSAS` (combined) keep their boxed behavior. The `constructPojoSync`, `constructPojoAsync`, and `constructPojoSyncAndAsync` function wrappers also keep their v9 boxed results. Import `PojoHost` to name a boxed result type, or use `PojoPath<T>` and `PojoPathValue<T, P>` to type a path and its value.
- Ordinary class methods receive a proxy as `this` so a nested field call can report its dependency path. A class field defined as an arrow function keeps its original instance as `this`, which supports JavaScript `#private` state. Use the supplied `cache` helper for shared field reads.
- Constructors default their input type to `undefined`. Call `.pojo()` for a no-input build. Use the second type argument to declare a build input. For example, a constructor with `string` input requires `.pojo(tenantId)`, and `cacheKeyFromConstructorInput` receives a string. An input type that includes `undefined` also allows `.pojo()`. Field methods can still call `cache.someField()` or `proxy.someField()` to reuse the build input.
- A legacy `catch(error, { key, keysStack })` handler can collect the error and its dependency path. When the handler returns normally, successful fields survive. A collecting handler or a restricted `keys` list can leave out declared fields. Check presence when reading a partial result.
- Combined-mode field methods return `{ sync }`, `{ async }`, or both. An async build prefers `async` and falls back to `sync`. A fresh sync build requires `sync` on each selected field. A combined build handle shares its cache across calls: after `await build.async()`, `build.sync()` can reuse the resolved values. Call `.pojo(input)` again to evaluate a fresh set of resolvers. [Combined-mode example](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-3-simple-server-side-config-combined-mode.ts)

## Named variants

A boxed field can offer an alternative result under a name. The resulting host exposes a complete alternative object for that name. Fields that supply the same name contribute to the same object. Fields with no override keep their base values and metadata. To omit an optional field in a variant, supply `{}` as its override. Returning a nested boxed host from a field propagates the child's variants into the parent object.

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

## Extend a field definition

A module can export a group of fields. A consumer can spread that group into another constructor and add a rule that depends on it. Here the same price definition can build both a price-only response and an invoice.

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

## Further examples and API reference

- Configure a service synchronously or inspect optional field presence. [Sync configuration](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-1-simple-server-side-config-sync-mode.ts) · [Optional fields](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-4-optional-fields.ts)
- Adapt a group of field methods or one method at a time. The `src` and `dst` options describe how field values are represented. For example, `'async'` uses boxed async results and `'async-unboxed'` uses raw async values. Use `src: 'plain'` to start from an existing object. A boxed representation can carry field metadata and omission. A plain value carries only the value. When rebuilding a boxed constructor from a plain object, the adapter accepts a second argument with `metadata` and `variants` to restore that information. [Group adapter](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-9-unboxed-adapters.ts) · [Single-field adapter](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-10-single-prop-adapter.ts)
- Pass an array of decorators through `propsDecorators` at construction time or for a single build. The option decorates the combined boxed methods that implement the build. [Constructor option example](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-12-props-decorator-option-on-constructor.ts)

The documentation site builds this guide from the package README and generates the API reference from the public TypeScript entry point. From a checkout, run `npx --no-install typedoc` to generate it in `docs/`. To verify a packed release in a fresh TypeScript consumer, run `npm run test:package`. [Guide and API reference](https://dany-fedorov.github.io/pojo-constructor/) · [Package on npm](https://www.npmjs.com/package/pojo-constructor)
