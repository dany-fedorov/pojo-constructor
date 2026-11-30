# POJO Constructor

Build just the settings you need from one shared policy read. POJO Constructor can also tell you where each value came from.

```sh
npm install pojo-constructor
```

```typescript
import { definePojo, fieldFromAsync } from 'pojo-constructor';

type Fields = { policy: { budget: number }; budget: number; canSend: boolean };
let policyReads = 0;

const settings = definePojo<Fields>({
  policy: () => fieldFromAsync(async () => {
    policyReads++;
    return { value: { budget: 0 } };
  }),
  budget: (_, { resolveCached }) => fieldFromAsync(async () => ({
    value: (await resolveCached.policy().async()).value.budget,
    metadata: 'tenant policy',
  })),
  canSend: (_, { resolveCached }) => fieldFromAsync(async () => ({
    value: (await resolveCached.policy().async()).value.budget > 0,
  })),
}).selectOutputFields('budget', 'canSend');

const result = await settings.buildAsync();
console.log(result.value);                     // { budget: 0, canSend: false }
console.log(result.requireFieldAt(['budget'])); // { value: 0, metadata: 'tenant policy' }
console.log(policyReads);                       // 1
```

## Examples

The published types require TypeScript 4.9.4 or later. The package verification builds the library and compiles a strict external consumer with 4.9.4.

### Build an object from field rules

Export a group of field definitions from one module and extend it in another. The invoice rule reads the price through the build's cache.

```typescript
import { PojoConstructorSyncPlain, type PojoConstructorSyncPlainFields } from 'pojo-constructor';

const pricing = {
  price: (input) => input,
} satisfies PojoConstructorSyncPlainFields<{ price: number }, number>;

const invoice = new PojoConstructorSyncPlain<{ price: number; total: number }, number>({
  ...pricing,
  total: (_, { resolveCached }) => 2 * resolveCached.price(),
});

invoice.buildSync({ input: 3 }); // { price: 3, total: 6 }
```

### Build tenant settings from a shared policy

Define internal dependencies alongside public fields, then use `selectOutputFields` to expose the settings the caller needs. The policy loader is supplied by the application. An explicit budget of zero overrides the default, and the resulting field records its source.

```typescript
import { definePojo, type PojoDefinitions } from 'pojo-constructor';

type Source = 'service default' | 'tenant policy';
type Policy = { requestBudget?: number };
type Fields = { requestBudget: number; tenantPolicy: Policy };
type Definitions = PojoDefinitions<Fields, string, Source>;

const budgetFields = {
  requestBudget: (_, { resolveCached }) => ({
    async: async () => {
      const { value: policy } = await resolveCached.tenantPolicy().async();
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
  }).selectOutputFields('requestBudget');
}

const settings = settingsFor(async () => ({ requestBudget: 0 }));
const result = await settings.buildAsync({ input: 'acme' });
// result.value is { requestBudget: 0 }
// result.requireFieldAt(['requestBudget']) is { value: 0, metadata: 'tenant policy' }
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
    variantOverrides: { trial: { value: 10, metadata: 'trial policy' } },
  }),
  auditLogging: () => ({ value: true }),
});

const base = ctor.buildSync();
const trial = base.variantNamed('trial');
// base.value is { auditLogging: true, requestBudget: 100 }
// trial?.requireFieldAt(['requestBudget']) is { value: 10, metadata: 'trial policy' }
```

### Use SAS Box and Val Box

Use a SAS Box loader to choose how a field is acquired. Convert its Val Box snapshot into a field result with separate value and metadata channels. With DI Bag, resolve a service at application setup and pass it to the field factory, as with the policy loader above.

```typescript
import { SasBox } from 'sas-box';
import { ValBox } from 'val-box';
import { definePojo, fromSasBox, fromValBoxSnapshot } from 'pojo-constructor';

const quota = new ValBox.WithValue.WithMetadata(0, 'tenant policy');
const settings = definePojo<{ quota: number }>({
  quota: () => fromSasBox(SasBox.fromSync(
    () => fromValBoxSnapshot(quota.snapshot(), { requireValue: true }),
  )),
}).selectOutputFields('quota');

settings.buildSync().requireFieldAt(['quota']); // { value: 0, metadata: 'tenant policy' }
```

## API reference

### `definePojo<All, Input, Metadata>(definitions, options?)`

With `definePojo(definitions)`, the schema infers its field values from each resolver's sync and async results. A field is optional in the base output if a base resolver result can omit it. Variant outputs can separately omit fields when a named override allows it. Metadata is inferred from the declared results. Specify `definePojo<All, Input, Metadata>` to type the input, metadata, and reads between fields. Use `definePojoFor<Input>()` to reuse one input type across schemas. Call it with independent fields to infer their results, or use its `withFields<All>()` method to type a dependency graph. Supply one own resolver per string key, including optional fields.

Use `PojoSchema<All, Input, Metadata>` to annotate a reusable schema, `PojoDefinitions<All, Input, Metadata>` for the definition map, and `PojoFieldResolver<All, Field, Input, Metadata>` for one resolver. A combined resolver returns a `FieldAcquisition<PojoFieldResult<Value, Metadata>>` with a `sync` or `async` operation, or both.

| Option | Behavior |
| --- | --- |
| `concurrency` | Number of top-level fields to evaluate concurrently in async builds. Defaults to 1. Accepts positive integers or `Infinity`. Validation occurs when an async build runs. |
| `cacheKeyFromConstructorInput` | Computes the key used to share a field's work within a build. The default uses the input itself, comparing objects by reference. |
| `buildName` | Names the build in resolver contexts and diagnostic logging. |

### Select output fields and build

`schema.selectOutputFields(...fields)` returns a reusable projection. Unselected fields remain available to dependencies. Literal names produce a `Pick` of the schema. Dynamic arrays and union keys make potentially absent fields optional. An empty selection yields an empty object. Repeated names count once at their first position. Selection order governs sequential evaluation and the order in which fields are inserted. JavaScript enumerates integer-like keys in numeric order even when fields were inserted in a different order. Dependencies and concurrent fields can finish in a different order. An unknown name throws `UnknownOutputFieldError`.

- `projection.buildSync({ input })` returns a `PojoBuildResult` and requires sync acquisition for each resolved field.
- `await projection.buildAsync({ input })` prefers async acquisition and falls back to sync.
- `await projection.buildPartialAsync({ input, options: { onFieldError } })` returns surviving fields and a `failures` list in selection order. Each failure has the original error and a field diagnostic. The build awaits a supplied handler for each failed selected field. Throw or reject from the handler to fail the build.

Each call starts with a fresh cache. Omit the input when its type includes `undefined`. Inside a resolver, `resolveCached.someField()` and `resolveUncached.someField()` inherit the invoking field's input. Pass an argument to override it, including an explicit `undefined` when the type permits. Cached reads also share in-flight async work. The context exposes `fieldName`, `fieldDefinitions`, and `buildName`.

A recursive dependency at the same field and input fails with `FieldDependencyCycleError` and its `fieldPath`. `getFieldFailure(error)` retrieves the most recent build diagnostic recorded for the original error object. A failure handler receives its own context with the selected field's index and the stages of its dependency path.

The library's named build and acquisition errors extend `PojoConstructorError`. `UnknownOutputFieldError` remains a `TypeError`, and invalid concurrency raises a `RangeError`. Application errors retain their identity.

For example, if two fields throw the same error instance, each error handler receives the diagnostic for its selected field. Keeping those diagnostic objects preserves both paths. A later `getFieldFailure(sharedError)` uses the last recorded path.

### Boxed field results

Paths traverse own properties, including own properties of functions. The type system can suggest class members declared on a prototype. `inspectFieldAt` reports their absence and `requireFieldAt` throws for missing segments. Typed paths support up to 13 segments.

| Member | Behavior |
| --- | --- |
| `result.value` | The assembled plain object. |
| `result.metadata` | Optional metadata keyed by field. |
| `result.requireFieldAt(path)` | Returns the value and any metadata at a typed path such as `['settings', 'quota']`. Throws `FieldPathNotFoundError` if the value is absent. |
| `result.inspectFieldAt(path)` | Reports value and metadata presence separately, including a present value of `undefined`. |
| `result.variantNamed(name)` | Returns the named assembled variant or `undefined`. |
| `result.variants` | Optional map of assembled alternatives. |

Return `{}` to omit an optional boxed field, or include `metadata` alone to record why it was omitted. Read that metadata with `inspectFieldAt(path)`. Use `{ value: undefined }` to create an own property whose value is undefined. A required projection field must supply the value channel in both the base result and each override.

Fields that supply the same name in `variantOverrides` contribute to the same alternative. An override replaces the whole field result, including its metadata. Other fields keep their base results, including values computed from dependencies. Returning a nested boxed result propagates its assembled variants to the parent.

### Constructors and prepared builds

| Mode | Plain-value constructor | Boxed constructor | Operation |
| --- | --- | --- | --- |
| Sync | `PojoConstructorSyncPlain` | `PojoConstructorSyncBoxed` | `ctor.buildSync(request)` |
| Async | `PojoConstructorAsyncPlain` | `PojoConstructorAsyncBoxed` | `await ctor.buildAsync(request)` |
| Combined | `PojoConstructorSyncAndAsyncPlain` | `PojoConstructorSyncAndAsyncBoxed` | `ctor.prepareBuild(request)` |

Instantiate a constructor with `new Constructor(fieldDefinitions, options?)`. The build request accepts `{ input, options }`. For a build without required input, pass `{ options }` or omit the request. Plain resolvers return raw values and omit fields that return `undefined`. Async plain resolvers await promise values. A combined build can retain a promise payload from a synchronous fallback. Async plain builds reject a callable `then` field with `AsyncPlainThenableError`. Use a boxed build for that output. Boxed resolvers return field envelopes, and their constructors return a `PojoBuildResult`. Field-map types follow the constructor names, such as `PojoConstructorAsyncPlainFields` and `PojoConstructorAsyncBoxedFields`. Named option types use the same suffixes, such as `PojoConstructorAsyncPlainOptions`.

`outputFields` selects fields in the given order. Automatic selection sorts field names alphabetically. Use `compareFields` to supply a sort comparator. An async build preserves assembly order regardless of completion order. Constructor builds expose partial result types since selection or collectors can omit fields. Check known required fields and narrow the result with `result.requireFields(...fields)` for boxed builds or `requireOutputFields(output, ...fields)` for plain builds.

Use `onFieldErrorSync` for sync collection and `onFieldErrorAsync` for awaited collection. Returning normally omits the failed field. Throw or reject to fail the build. A sync handler that returns a promise fails the build.

A `PreparedPojoBuild` exposes `buildSync()` and `buildAsync()`. Its caches share genuine sync fallbacks while keeping distinct sync and async results. In-flight reads share failures. Later reads retry failed acquisitions and continue to reuse successful results. An async-only field always requires async acquisition. Prepare another build to start fresh caches. Pass an existing resolver instance to a constructor, or use `buildPojoFromClassSync`, `buildPojoFromClassAsync`, or `preparePojoBuildFromClass` to construct a boxed resolver instance with the request input. These class helpers run methods on the original instance. Use `options.outputFields` when the class also contains ordinary helper methods and use the resolver context for field dependencies.

### Acquisition helpers and interoperability

- `fieldFromSync(fn)` and `fieldFromAsync(fn)` create lazy boxed acquisitions. `fieldFromResult(result)` supplies an existing envelope and `fieldFromValue(value)` supplies a present value, including `undefined`.
- `acquireFieldResultSync(acquisition)` and `acquireFieldResultAsync(acquisition)` return the full result. `requireFieldValueSync(acquisition)` and `requireFieldValueAsync(acquisition)` return its value or fail with `FieldValueRequiredError`. Standalone acquisition and required-value helpers accept `{ fieldName }` for diagnostics.
- `fromSasBox(source)` forwards the supplied methods lazily with their original receiver. The sync result is returned as supplied, including a promise payload. Wrap a raw payload in `{ value: payload }` to use it as a boxed result.
- `fromValBoxSnapshot(snapshot, options?)` uses the value and metadata channels and ignores the alias. Set `requireValue: true` to throw `ValBoxSnapshotEmptyError` when the value is absent.

### Adapters and decorators

- `createFieldResolverAdapter`, `createFieldDefinitionsAdapter`, `createFieldReadsAdapter`, and `createConstructorAdapter` create reusable functions that convert the corresponding field or constructor representation. Mode names combine `sync`, `async`, or `sync-and-async` with `-boxed` or `-plain`, such as `{ src: 'sync-plain', dst: 'async-boxed' }`. Use `src: 'object-values'` for an existing object. Read adapters expose both acquisition methods when a sync source can supply both. Async-only sources require an async or combined destination. Lifting a sync resolver into an async graph still requires synchronous access to its dependencies. Lift the entire sync graph together or implement the resolver asynchronously when it depends on an async-only field. [Field map adapter example](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-9-unboxed-adapters.ts)
- Converting boxed fields to plain fields drops metadata and variant overrides. Omission and an explicit value of `undefined` both become `undefined`, which a plain build omits.
- `decorateFieldResolvers({ fieldName: (resolve) => wrapper })` checks each wrapper against its resolver signature. When it decorates a lifted sync field, the wrapper can run in both modes. A promise-returning wrapper remains available through async acquisition. Apply it directly to a definition map or supply it in `fieldDecorators` for a constructor or build request. Constructor decorators receive the original plain or boxed field representation. The older `propsDecorators` option applies to the combined boxed representation. `decoratePlainObject(source, decorate)` infers callable fields and preserves symbol properties. [Decorator example](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/example-12-props-decorator-option-on-constructor.ts)

Browse signatures and public types in the [generated API reference](https://dany-fedorov.github.io/pojo-constructor/modules.html).
