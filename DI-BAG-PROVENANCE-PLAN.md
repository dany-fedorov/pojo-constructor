# Build explainable objects in DI Bag

**v11 design and implementation plan.** A caller can ask “Why does this field have this value?” and follow the answer from an output field, through the rules that ran, to the source or fallback that supplied it. Two builds can produce identical objects and give different, correct explanations.

## Install a feature in an application bag

Ship `pojoModule` as a real, sealed DI Bag module exporting a `pojo` service. A feature author writes ordinary DI providers for field rules and exports a projection such as `settings`. The application installs the runtime once and supplies the feature’s requirements. Another feature can inject `settings` just as it injects a repository. A CLI can install the same modules with a file reader, and a server can use its existing policy client. An application that already has a live container adds the modules to the builder at its next composition/startup.

This consumer API uses DI Bag 0.5.2 and POJO Constructor v11. The runnable settings feature exercises the same wiring in the repository and in the packed-consumer check.

```ts
import { DiBag } from 'di-bag'
import { field, pojoModule, type Field, type PojoRuntime } from 'pojo-constructor'

type PolicyReader = {
  read(id: string): Promise<{ budget?: number; revision: string }>
}
type Budget = Field<string, number>
type CanSend = Field<string, boolean>

export const settingsModule = DiBag.createBuilder()
  .withServices({
    budget: (deps: { policy: PolicyReader }): Budget =>
      field<string, number>('budget', async ({ input }) => {
        const policy = await deps.policy.read(input)
        return policy.budget === undefined
          ? { value: 0, why: { source: 'default', reason: 'budget absent from policy' } }
          : { value: policy.budget, why: { source: 'policy', revision: policy.revision } }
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
  .buildModule({ moduleLabel: 'settings', exportedServiceKeys: ['settings'] })

export async function example(policy: PolicyReader) {
  const app = DiBag.createBuilder()
    .withInstalledModules([pojoModule, settingsModule])
    .withServices({ policy: () => policy })
    .buildContainer()
  try {
    return await app.resolve('settings').select('canSend').build({ input: 'acme' })
  } finally {
    await app.close()
  }
}
```

For a policy at revision `42` with an explicit budget of zero, the result’s `value` is `{ canSend: false }`. Calling `result.explain(['canSend'])` after `example` returns yields a root with rule `budget > 0` and a read pointing to the private `budget` evaluation, whose source is `policy` and revision is `42`. Removing the budget keeps the output identical and changes that source to `default` with the recorded reason. A non-tenant example is an invoice total derived from quantity and a unit price supplied by a catalog revision.

### Composition and ownership

- **Each field is a DI service returning a stable rule handle.** DI checks declared service requirements and owns clients, lifetimes, replacements and disposal. Keep field providers scoped by default. A handle carries a display name and an evaluator. Its identity distinguishes separate installations with the same field names. The public output key can differ from the display name.
- **A projection belongs to the bag that resolved it.** Resolve it from the request’s child container to see that child’s service replacements. `build` borrows the bag, creates fresh evaluation state, and leaves the bag open. The host finishes outstanding builds before closing its scope. Only the finished result needs to survive closure.
- **Projection construction is lazy.** The key-to-getter map gives TypeScript the public output shape. A getter reads one declared dependency from DI Bag’s factory dependency object when selected. Likewise, the budget rule looks up its policy client when evaluated. Avoid enumerating the DI dependency proxy. Another bag can install the feature twice using the standard requirement and export renaming APIs. Feature authors can export a field handle as well when another module needs to derive a new field from it.
- **Publish a required DI Bag peer** (`>=0.5.2 <0.6.0` initially) and test with the same version as a development dependency. Applications supply one compatible DI Bag installation. Use explicit `factoryReturnKind: 'sync-value'` for the library’s own factory that returns the runtime service so it works on hosts without automatic Promise classification. The sketch above uses the Node registration shorthand.

## What counts as provenance

A build owns an evaluation table and an index from selected output paths to evaluation IDs. Each evaluation has a build-local ID, field label, outcome (present, omitted or failed), authored evidence, and ordered references to the evaluations it read. Keep a record of observed reads separately from the resolver’s stated reason. A resolver may inspect two sources and choose only one. A provider declaration or an unexecuted branch is insufficient evidence for an observed read.

- `ctx.read(field)` inherits the current input and returns its value. `ctx.read(field, input)` uses an explicit input. Reads share completed and in-flight evaluations by handle and input key. `ctx.readFresh` runs a new evaluation. Preserve default reference identity for object inputs and allow a projection to supply a cache key. Each build has a fresh cache even if the bag or projection is reused.
- A required `field` returns `{ value, why }`. An `optionalField` can also return `{ omitted: true, why }`. A present `undefined` has an own output property. Reading an omitted field through the value-only `ctx.read` raises a field error. Provide `ctx.inspect(field)` for rules that branch on presence and record that read too.
- `why` is a small, author-supplied JSON record, such as a rule name, source revision or fallback reason. Copy evidence on acquisition. Store IDs and evidence in the explanation, leaving raw inputs, clients and intermediate payloads out of it. Keep public values in `result.value`. Have `explain(path)` return a detached, readonly `{ rootId, nodes }` containing only evaluations reachable from that path. Preserve shared IDs across explanations from the same build.
- Omitted selected fields still have an explanation. A failed selected field in a partial build retains its failure path and any completed reads. An unselected path has no explanation. A rule can compose a nested projection through `ctx.build(projection, { input })`. It shares the active build’s evaluation table and returns a nested outcome that preserves the child paths when the rule returns it. For an ordinary object returned as one field, nested own-property paths point back to that field’s evidence.

## Implementation sequence

1. [x] **Prove the consumer contract with real bags.** Add `examples/di-bag-settings.ts` and `tests/di-bag-module.test.ts` using the feature above. Introduce `pojoModule`, `PojoRuntime` and the minimal async projection in `src/pojoModule.ts`; expose them from `src/index.ts`. Update `package.json`, the lockfile, TypeScript configuration and CI consumer compiler together. Baseline the new major on strict TypeScript 6.0.3. Install the same feature in two independent application bags. In one bag install it twice with renamed `policy` requirements and `settings` exports. Verify private fields stay private, an omitted DI requirement fails compilation, a child replacement is visible only to the child, and the owner disposes each acquired resource exactly once. Resolve a projection without building it and assert zero policy acquisitions.
2. [x] **Move evaluation behind field handles.** Put `Field<Input, Value>`, `field`, `optionalField` and the resolver context in `src/field.ts`. Implement build-scoped evaluation in `src/evaluateFields.ts`. Adapt the in-flight dependency checks in `src/PojoConstructorSyncAndAsync/FieldEvaluation.ts` to handle identity. Keep the temporary wait graph used for cycle detection separate from the persistent record of reads. In `tests/field-evaluation.test.ts`, request the same field concurrently from two outputs and assert one call and one ID. Read two inputs, repeat one, then force a fresh read and assert three calls and three IDs. Reject an acquisition, retry it, and verify a new ID. Catch same-input recursion and concurrent wait cycles without deadlock. Verify an unselected independent field never runs.
3. [x] **Deliver the first end-to-end explanation.** Add `src/provenance.ts` for evidence and read edges, and `src/explain.ts` for path lookup and the reachable graph. Record an edge at the read call, including cache hits, preserving call order across parallel completion. Give failed attempts their own terminal status. In `tests/provenance.test.ts`, run the explicit-zero and default-zero fixtures from the example. Assert identical values, different budget sources and the same rule at the root. Test an untaken branch, a diamond with one shared leaf, metadata mutation after return, omitted versus present `undefined`, and inspection after bag closure. Calling `explain` twice must cause zero additional reads.
4. [x] **Finish projection and failure behavior.** Reuse the selection logic from `src/PojoConstructorSyncAndAsync/fieldSelection.ts` and path handling from `PojoHost.ts` and `PojoPath.ts` in that directory. Add nested path indexing to `src/explain.ts`. In `tests/projection.test.ts`, select a literal subset, an empty set and dynamic keys. Check inferred output types, own-property presence, deterministic output order under concurrency, and the difference between an omitted and an unselected field. Make `build` reject on failure. Make `buildPartial` return surviving values, failures in selection order and per-path explanations. Test two selected fields throwing the same error instance with distinct paths. Test a nested projection and an opaque object with the same shape to prove the documented evidence boundaries.
5. [x] **Ship the major with a migration guide and a packed consumer.** Replace the v10 entry point with the DI-backed one. Port the tenant example and record migrations for each API family below in `CHANGELOG.md` and `README.md`. Update `scripts/package-consumer-types.ts`, `scripts/test-package.sh`, the TypeDoc configuration and the verification workflow. Install the tarball alongside DI Bag in a fresh strict TS 6.0.3 consumer, compile the README feature and run it in a host-owned bag. Run `npm ci`, `npm run build`, `npm run test-ci -- --runInBand`, `npm run test:package` and `npx --no-install typedoc --treatWarningsAsErrors`. The release owner can publish the verified tarball using the existing manual release workflow after this change reaches main.

### Breaking changes to budget for

| v10 consumer | v11 migration |
| --- | --- |
| `definePojo` or a constructor owns the schema | Install the runtime and a feature module. Inject a projection or a field handle through the host bag. |
| Separate sync, async, combined, boxed and plain constructors, class builders and prepared builds | Use one async build contract. Synchronous rules can return an immediate outcome. Move class dependencies into DI providers. Await the build and use `result.value` where a plain object is required. |
| Resolver metadata, path access and `resolveCached` / `resolveUncached` | Move source and decision details into `why`, use `explain` for history, and route field reads through `ctx.read`, `ctx.inspect` or `ctx.readFresh`. Explicitly model omission. |
| Variant overlays | Model each alternative as a separately composed projection or a scenario input and rebuild it. Derived fields then use the selected alternative’s values. Call out this semantic change for consumers that depend on v10 overlays retaining previously computed fields. |
| Mode adapters, decorators, SAS Box and Val Box | Wrap rule functions or DI providers directly. Convert a SAS Box acquisition or Val Box snapshot at the field boundary, explicitly carrying presence and relevant source evidence. Retire the mode-conversion matrix. |
| TypeScript 4.9.4 and standalone installation | Consumers moving to v11 adopt DI Bag and strict TypeScript 6.0.3 or newer. Consumers needing synchronous builds or the earlier compiler can remain on v10. |

## Does DI Bag need changes?

The design works with DI Bag 0.5.2’s existing module, provider and replacement APIs. Adding field history to a container snapshot would conflate a long-lived service with many evaluations for different inputs and builds. The POJO runtime has the information needed to record that history directly.

One potential upstream improvement is a guide recipe showing how a scoped service can return a deferred field evaluator or projection and access declared dependencies on first use. The recipe should show that a child resolves its own projection and that a snapshot can outlive that child. If real module authors repeatedly need several chained renames for multiple installations, consider a typed batch rename that preserves collision diagnostics. The existing individual renames support the first release.

**Feasibility evidence.** A temporary strict TypeScript consumer used the local DI Bag 0.5.2 checkout to seal a feature, install it twice with renamed requirements and exports, reject a missing dependency at compile time and resolve a child-scoped replacement at runtime. It verified deferred client acquisition, parent-owned disposal and detached source data after close. That probe used a one-field projector stand-in. The consumer sketch above also type-checked on TypeScript 6.0.3 against real DI Bag declarations and a declaration-only prototype of the proposed POJO surface. Its selected output exposed `canSend` and rejected access to `budget`. Steps 1–5 verify the implemented POJO API and provenance engine. [DI Bag API at the tested revision](https://github.com/dany-fedorov/di-bag/blob/f74ebbebb3311685aa7c8f3f9db9c9c89fc7a7cb/docs/agent/api-card.md) · [DI Bag integration recipes](https://github.com/dany-fedorov/di-bag/blob/f74ebbebb3311685aa7c8f3f9db9c9c89fc7a7cb/docs/agent/recipes.md)

## Local v11 verification

All five implementation steps are complete. The release workflow remains manual.

- The clean lockfile install and TypeScript 6.0.3 build passed against DI Bag 0.5.2. The 34 runtime tests include independent hosts, renamed installations, cross-module field reads, child replacement and disposal. Compiler assertions cover the matching public contracts.
- The field and projection suites exercise shared and fresh reads, retries and cycles, partial failures, nested explanations, historical object paths and evidence retention after scope disposal.
- A fresh consumer installed the v11 tarball with DI Bag, compiled the README and feature example under plain strict TypeScript and with exact optional property types, and ran them. The same archive passed CommonJS and native ESM checks. The settings example produced identical settings with distinct policy and fallback evidence.
- TypeDoc regenerated the API site with warnings treated as errors. All 1,417 local references resolved across 28 generated pages.
