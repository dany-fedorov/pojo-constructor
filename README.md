# POJO Constructor

**Why does this field have this value?** Build a plain object and follow any selected field back to the rules and sources that produced it. A checkout can explain that shipping is free because the invoice crossed a threshold, and show which invoice revision it used.

```sh
npm install pojo-constructor di-bag
```

```typescript
import { DiBag } from 'di-bag';
import { field, pojoModule, type Field } from 'pojo-constructor';

type Invoice = { subtotal: number; revision: string };

async function example() {
  const app = DiBag.createBuilder()
    .withInstalledModules([pojoModule])
    .withServices({ invoice: (): Invoice => ({ subtotal: 120, revision: 'A7' }) })
    .withServices({
      subtotal: (deps: { invoice: Invoice }) => field<void, number>('subtotal', () => ({
        value: deps.invoice.subtotal, why: { source: 'invoice', revision: deps.invoice.revision },
      })),
    })
    .withServices({
      shipping: (deps: { subtotal: Field<void, number> }) => field<void, number>('shipping', async ctx => ({
        value: (await ctx.read(deps.subtotal)) >= 100 ? 0 : 5,
        why: { rule: 'free shipping for subtotals of 100 or more' },
      })),
    })
    .buildContainer();

  try {
    const checkout = app.resolve('pojo').forInput<void>().project({ shipping: () => app.resolve('shipping') });
    const result = await checkout.build({ input: undefined });
    console.log(JSON.stringify(result.value));
    for (const node of result.explain(['shipping'])!.nodes) {
      console.log(node.label, JSON.stringify(node.why));
    }
  } finally {
    await app.close();
  }
}

void example();
```

```text
{"shipping":0}
shipping {"rule":"free shipping for subtotals of 100 or more"}
subtotal {"source":"invoice","revision":"A7"}
```

## Share a feature across bags

Put reusable field rules in a sealed DI Bag module. Each provider returns a field handle. A field that needs an application service captures its declared dependency and consults it when the field runs. Export the projection and let the host supply its clients. The same module can run in a server, CLI, or test bag.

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

## Define and build fields

| Operation | Behavior |
| --- | --- |
| `field<Input, Value>(label, resolve)` | Returns a reusable handle. The rule returns `{ value, why }` immediately or through a promise. Two handles can have the same label and retain separate identities. |
| `optionalField<Input, Value>(label, resolve)` | Also accepts `{ omitted: true, why }`. |
| `ctx.read(field)` | Reads a value, inheriting the rule’s input. Pass a second argument to override it. An omitted value causes the read to fail. A promise-valued field is awaited here. `inspect` preserves the original payload. |
| `ctx.inspect(field)` | Returns a presence check, either `{ present: true, value }` or `{ present: false }`, so the rule can handle omission. |
| `ctx.readFresh(field)` | Runs a new evaluation and records its own ID. Ordinary reads share successful results and pending work by field and input key. A later read can retry a failure. |
| `pojo.forInput<Input>().project(getters)` | Defines the public output names. Each getter supplies a field handle when that output is requested. |
| `projection.select(...keys)` | Returns a projection of those keys. Selection order determines output assembly order. An empty selection builds an empty object. |
| `await projection.build({ input })` | Builds all selected fields and returns their plain object and explanations. A failed selected field rejects the build. |
| `await projection.buildPartial({ input })` | Returns successful output and ordered failures with their paths and original errors. Selected failed fields can still be explained. |

Set `cacheKey` in the second argument to `project` to share work for equivalent inputs. The default compares objects by reference. Set `concurrency` there or on an individual build to limit how many selected fields start at once. The default starts all selected fields. A strict build rejects with `PojoBuildError`; its `failures` keep the original errors and output paths.

## Migrating from v10

v11 requires DI Bag 0.5.2 or a compatible 0.5.x release and supports strict TypeScript 6.0.3 or newer.

| Existing v10 code | v11 equivalent |
| --- | --- |
| `definePojo`, a constructor, or a class builder | Install `pojoModule`, create fields with ordinary DI providers, and export a projection. |
| Sync, async, combined, plain and boxed builds | Use `await projection.build({ input })`. Rules can still return immediately. Take `result.value` for a plain object. |
| `selectOutputFields`, `buildPartialAsync` | Use `select` and `buildPartial`. |
| `resolveCached`, `resolveUncached`, prepared builds | Use `ctx.read` and `ctx.readFresh`. Share a field handle across outputs in a single build. |
| Field metadata and path inspection | Put JSON evidence in `why` and call `result.explain(path)`. Use `optionalField` to explain an omission. |
| Named variant overlays | Pass a scenario as input or compose a second projection. Rebuilding recomputes dependent fields under that scenario. |
| Mode adapters, SAS Box, Val Box and decorators | Wrap the rule or DI provider. Acquire the SAS Box value or inspect the Val Box snapshot at the field boundary, and return a field outcome with its source and presence. |

Consumers that need a synchronous build or the TypeScript 4.9 surface can stay on v10. [Generated API reference](https://dany-fedorov.github.io/pojo-constructor/modules.html)
