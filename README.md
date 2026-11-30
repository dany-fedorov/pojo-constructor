# POJO Constructor

**Why was this export denied?** Build a plain object and trace a decision back to the rules and data that produced it. Here the API and a support CLI share one export module. The API reads current policy and usage, while support can replay the same request with the records used at the time.

```sh
npm install pojo-constructor di-bag
```

## Build and explain an export decision

The feature accepts two services from its host. Save the linked module beside this example and change its library import to `pojo-constructor` when running outside the repository. The example uses in-memory readers. An API can supply its policy client and usage store through the same bindings. [Export decision module](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/export-decision-module.ts)

```typescript
import { DiBag } from 'di-bag';
import { pojoModule } from 'pojo-constructor';
import { exportDecisionModule } from './export-decision-module.js';

async function main() {
  const app = DiBag.createBuilder()
    .withInstalledModules([pojoModule, exportDecisionModule])
    .withServices({
      policyReader: () => ({
        read: async (_tenantId: string) =>
          ({ exportsEnabled: true, dailyLimit: 10_000, revision: '42' }),
      }),
      usageReader: () => ({
        read: async (_tenantId: string, _day: string) =>
          ({ exportedRows: 8_000, ledgerId: 'acme-2026-11-30-v3' }),
      }),
    })
    .buildContainer();

  try {
    const result = await app.resolve('exportDecision')
      .select('allowed', 'remaining')
      .build({ input: { tenantId: 'acme', day: '2026-11-30', requestedRows: 5_000 } });

    console.log(JSON.stringify(result.value));
    const trace = result.explain(['allowed']);
    for (const { label, why } of trace?.nodes ?? []) {
      console.log(label, JSON.stringify(why));
    }
  } finally {
    await app.close();
  }
}

void main();
```

```text
{"allowed":false,"remaining":2000}
allowed {"rule":"Requested rows must fit within the remaining quota","requestedRows":5000,"remaining":2000}
policy {"source":"tenant policy","revision":"42","exportsEnabled":true,"dailyLimit":10000}
remaining {"rule":"Daily limit minus rows already exported, floored at zero"}
usage {"source":"daily usage ledger","day":"2026-11-30","ledgerId":"acme-2026-11-30-v3","exportedRows":8000}
```

The loop prints each node’s evidence. The trace also contains the links between those nodes. `allowed` read both `policy` and `remaining`, and `remaining` read `policy` and `usage`. The result has two public fields. The other fields appear only in the explanation.

## Open the feature module

The module exports one service, `exportDecision`. Its field providers hold the rules and declare the services they need. The rest of the application can build a decision without knowing how to calculate the quota.

The `allowed` rule checks policy first. If exports are disabled and the caller selects only `allowed`, it returns before reading the quota or querying the usage ledger.

```ts
// Inside the allowed field's resolver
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
```

When the caller also selects `remaining`, the output field and any read from `allowed` share one quota evaluation for that build. The policy evaluation is shared too. A new build starts with its own cache.

## Replay the decision in another bag

A support CLI installs the same feature and supplies readers backed by a recorded policy revision and usage snapshot. It passes the original tenant, day, and requested row count to `build`. The field rules stay in the module, so support can reproduce how the API reached its decision. Replay a historical decision with the same version of the rules as well as the original records.

```ts
const support = DiBag.createBuilder()
  .withInstalledModules([pojoModule, exportDecisionModule])
  .withServices({
    policyReader: () => recordedPolicyReader,
    usageReader: () => recordedUsageReader,
  })
  .buildContainer();

try {
  const replay = await support.resolve('exportDecision')
    .select('allowed', 'remaining')
    .build({ input: originalRequest });
  console.log(replay.explain(['allowed']));
} finally {
  await support.close();
}
```

The host closes its bag after outstanding builds finish. An explanation remains available after closure.

## Read the explanation

A field supplies a plain JSON object in `why`. Record the source, revision, rule, or fallback reason where the code makes the decision. The runtime records each field read that actually happens. It can show that a rule consulted two fields, while the rule itself can explain which one it chose.

- `result.explain(['allowed'])` returns a graph with `rootId` and `nodes`. Each node has a build-local ID, field label, status, and an ordered list of IDs in `reads`. Successful and intentionally omitted field outcomes carry their authored evidence. An unselected field can appear as a dependency inside a selected field’s explanation.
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
| `BuildResult.explain(path)` | Returns an `Explanation` for a path such as `['allowed']`, or `undefined` if the path has no recorded evaluation. |
| `Explanation` | Contains `rootId` and the reachable `nodes`. Each `ProvenanceNode` has an `id`, `label`, `status`, ordered `reads`, and optional `why` evidence. |
| `PartialBuildResult.failures` | Contains the failed output paths in selection order. Each `FieldFailure` gives the `path` and original `error`. Successful fields remain in `value`. |
| `PojoBuildError` | A strict build rejects with this error when any selected field fails. Inspect its `failures` to find the underlying errors. |
| `FieldDependencyCycleError` | The resolver encountered a dependency cycle. Its `fields` array gives the cycle’s field labels. |
| `FieldOmittedError` | A value-only read encountered an omitted field. Its `label` identifies the field. Use `ctx.inspect` to handle omission explicitly. |

## Requirements

v11 requires DI Bag 0.5.2 or a compatible 0.5.x release and supports strict TypeScript 6.0.3 or newer.
