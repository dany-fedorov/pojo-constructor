# POJO Constructor

**Why does this field have this value?** Build a plain object and follow any selected field back to the rules and sources that produced it. A checkout can explain that shipping is free because the invoice crossed a threshold, and show which invoice revision it used.

```sh
npm install pojo-constructor di-bag
```

## Build one field

A field turns the build input into a value and supplies evidence in `why`. A projection names the fields that can appear in the output.

```typescript
import { DiBag } from 'di-bag';
import { field, pojoModule } from 'pojo-constructor';

async function example() {
  const app = DiBag.createBuilder().withInstalledModules([pojoModule]).buildContainer();

  try {
    const projector = app.resolve('pojo').forInput<number>();
    const subtotal = field<number, number>('subtotal', ({ input }) => ({
      value: input,
      why: { source: 'invoice', revision: 'A7' },
    }));

    const result = await projector.project({ subtotal: () => subtotal }).build({ input: 120 });
    console.log(JSON.stringify(result.value));
    console.log(JSON.stringify(result.explain(['subtotal'])?.nodes[0]?.why));
  } finally {
    await app.close();
  }
}

void example();
```

```text
{"subtotal":120}
{"source":"invoice","revision":"A7"}
```

## Derive a field and follow its explanation

Add this inside the quickstart’s `try` block. The shipping rule reads `subtotal` and inherits the same build input.

```ts
const shipping = field<number, number>('shipping', async ctx => ({
  value: (await ctx.read(subtotal)) >= 100 ? 0 : 5,
  why: { rule: 'Free shipping on subtotals of 100 or more' },
}));

const checkout = projector.project({ shipping: () => shipping });
const quote = await checkout.build({ input: 120 });

console.log(quote.value); // { shipping: 0 }
console.log(quote.explain(['shipping'])?.nodes.map(node => [node.label, node.why]));
// [
//   ['shipping', { rule: 'Free shipping on subtotals of 100 or more' }],
//   ['subtotal', { source: 'invoice', revision: 'A7' }]
// ]
```

Only `shipping` appears in the object. Its explanation still includes the subtotal it read. The rule supplies the reason in `why`, and the library records the dependency when `ctx.read` runs.

## Share a read and select the output

Continue in the same block. The total reads both the subtotal and shipping. Shipping also reads the subtotal, so both rules share one subtotal evaluation in this build.

```ts
const total = field<number, number>('total', async ctx => {
  const [amount, fee] = await Promise.all([ctx.read(subtotal), ctx.read(shipping)]);
  return { value: amount + fee, why: { rule: 'Subtotal plus shipping' } };
});

const totals = projector.project({ shipping: () => shipping, total: () => total });
const receipt = await totals.select('total').build({ input: 80 });

console.log(receipt.value); // { total: 85 }
console.log(receipt.explain(['total'])?.nodes.filter(node => node.label === 'subtotal').length);
// 1
```

`select` chooses which properties to return. Dependencies of those fields still run. Each new build starts with a fresh cache.

## Explain why a field is absent

Add `optionalField` to the import from `pojo-constructor` and continue in the same block. A receipt can omit the shipping message and still record why it was omitted.

```ts
const shippingMessage = optionalField<number, string>('shippingMessage', async ctx => {
  const fee = await ctx.read(shipping);
  return fee === 0
    ? { value: 'Free shipping', why: { reason: 'The shipping fee is zero' } }
    : { omitted: true, why: { reason: 'Free shipping does not apply' } };
});

const messages = projector.project({ shippingMessage: () => shippingMessage });
const messageResult = await messages.build({ input: 80 });

console.log(messageResult.value); // {}
const messageTrace = messageResult.explain(['shippingMessage']);
console.log(messageTrace?.nodes[0]?.status); // omitted
console.log(messageTrace?.nodes[0]?.why);    // { reason: 'Free shipping does not apply' }
```

## Keep the fields that succeeded

Continue in the same block. If a tax lookup fails, `buildPartial` keeps the subtotal and reports the failure at the `tax` path.

```ts
const tax = field<number, number>('tax', () => {
  throw new Error('Tax service unavailable');
});

const estimate = projector.project({ subtotal: () => subtotal, tax: () => tax });
const partial = await estimate.buildPartial({ input: 80 });

console.log(partial.value); // { subtotal: 80 }
console.log(partial.failures.map(failure => failure.path)); // [['tax']]
console.log(partial.explain(['tax'])?.nodes[0]?.status);     // failed
```

Use `build` when the caller needs all selected fields to succeed. It rejects with a `PojoBuildError` that carries the failure paths and original errors.

## Share a feature across bags

When your fields need services such as a policy reader, put the rules and their projection in a sealed DI Bag module. Each provider returns a field handle. A field that needs an application service captures its declared dependency and consults it when the field runs. Export the projection and let the host supply its clients. The same module can run in a server, CLI, or test bag.

The [runnable settings feature](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/di-bag-settings.ts) exports a projection called `settings` and requires a `policy` reader. Install that feature and the shared runtime when composing the application:

```ts
const app = DiBag.createBuilder()
  .withInstalledModules([pojoModule, settingsModule])
  .withServices({ policy: () => policyReader })
  .buildContainer();

try {
  const result = await app.resolve('settings').select('canSend').build({ input: 'acme' });
  // result.value contains only canSend. Its explanation includes the private budget field.
} finally {
  await app.close();
}
```

From a repository checkout, run `npm ci` and then `npm run example` to see the explicit-zero and default-zero explanations side by side.

A projection resolved from a child bag sees that child’s service replacements. The host owns the bag and closes it after outstanding builds finish. Each build starts a fresh field cache. Its explanations can be read after the bag closes.

## Read the explanation

A field supplies a plain JSON object in `why`. Record the source, revision, rule, or fallback reason where the code makes the decision. The runtime records each field read that actually happens. It can show that a rule consulted two fields, while the rule itself can explain which one it chose.

- `result.explain(['shipping'])` returns a graph with `rootId` and `nodes`. Each node has a build-local ID, field label, status, and an ordered list of IDs in `reads`. Successful and intentionally omitted field outcomes carry their authored evidence. An unselected field can appear as a dependency inside a selected field’s explanation.
- An unknown output path returns `undefined`. A selected optional field can be absent from `result.value` and still explain its omission. Returning `{ value: undefined, why }` creates an own property with that value.
- A rule can return a nested projection with `ctx.build(projection, { input })`. An explanation for a nested path then leads to the inner field. For a plain record or array returned by one rule, nested own properties share that rule’s evidence. The build snapshots property names and links, including cycles, so later edits to the value leave the historical paths intact. Accessors, functions, class instances and objects that deny reflection are leaves.
- The result holds a detached explanation. Looking up the same path again reuses the recorded evidence and performs no I/O. Raw input, private field values, and service references stay outside the explanation. Only put details you intend readers to see in `why`.

## API reference

The generated reference includes the full TypeScript signatures and exported types. [Browse the API reference](https://dany-fedorov.github.io/pojo-constructor/modules.html)

### Setup and field rules

| Operation | Behavior |
| --- | --- |
| `pojoModule` | Install this DI Bag module to make the `pojo` service available. The service implements `PojoRuntime`. |
| `field<Input, Value>(label, resolve)` | Returns a reusable handle. The rule returns `{ value, why }` immediately or through a promise. Two handles can have the same label and retain separate identities. |
| `optionalField<Input, Value>(label, resolve)` | Also accepts `{ omitted: true, why }`. |
| `ctx.input` | The input for the current field evaluation. |
| `ctx.read(field, input?)` | Reads a value, inheriting the rule’s input. Pass a second argument to override it. An omitted value causes the read to fail. A promise-valued field is awaited here. `inspect` preserves the original payload. |
| `ctx.inspect(field, input?)` | Returns a presence check, either `{ present: true, value }` or `{ present: false }`, so the rule can handle omission. |
| `ctx.readFresh(field, input?)` | Runs a new evaluation and records its own ID. Ordinary reads share successful results and pending work by field and input key. A later read can retry a failure. |
| `ctx.build(projection, { input })` | Builds a nested projection in the current evaluation. Return its outcome from a field rule to preserve explanations for the nested paths. |

### Projections and builds

| Operation | Behavior |
| --- | --- |
| `pojo.forInput<Input>()` | Returns an `InputProjector<Input>` for fields that use this input type. |
| `projector.project(getters, options?)` | Defines the public output names. Each getter supplies a field handle when that output is requested. |
| `projection.select(...keys)` | Returns a projection of those keys. Selection order determines output assembly order. An empty selection builds an empty object. |
| `await projection.build({ input, concurrency? })` | Builds all selected fields and returns their plain object and explanations. A failed selected field rejects the build. |
| `await projection.buildPartial({ input, concurrency? })` | Returns successful output and ordered failures with their paths and original errors. Selected failed fields can still be explained. |

The second argument to `project` accepts `cacheKey(input)` and `concurrency`. By default, the cache uses input identity and all selected fields can start at once. Concurrency accepts a positive safe integer or `Infinity`. A build can override the projection’s concurrency.

### Results and errors

| Member | Behavior |
| --- | --- |
| `BuildResult.value` | The output object. An explicitly omitted optional field has no own property. |
| `BuildResult.explain(path)` | Returns an `Explanation` for a path such as `['shipping']`, or `undefined` if the path has no recorded evaluation. |
| `Explanation` | Contains `rootId` and the reachable `nodes`. Each `ProvenanceNode` has an `id`, `label`, `status`, ordered `reads`, and optional `why` evidence. |
| `PartialBuildResult.failures` | Contains the failed output paths in selection order. Each `FieldFailure` gives the `path` and original `error`. Successful fields remain in `value`. |
| `PojoBuildError` | A strict build rejects with this error when any selected field fails. Inspect its `failures` to find the underlying errors. |
| `FieldDependencyCycleError` | The resolver encountered a dependency cycle. Its `fields` array gives the cycle’s field labels. |
| `FieldOmittedError` | A value-only read encountered an omitted field. Its `label` identifies the field. Use `ctx.inspect` to handle omission explicitly. |

## Requirements

v11 requires DI Bag 0.5.2 or a compatible 0.5.x release and supports strict TypeScript 6.0.3 or newer.
