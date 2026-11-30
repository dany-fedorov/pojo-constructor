# API review follow-up

The 25 items below track the original Swift API Design Guidelines review of `ffec97e`. The revised API uses explicit field and build operations. Legacy entry points still forward where practical so existing callers can migrate incrementally.

## Build contracts

1. [x] **Partial build contract.** `buildPartialAsync` awaits the optional collector and returns `Partial<Output>`. Selection and error collection can omit fields from class builds, so all six class builders and their wrappers return partial types. Exact projections retain their output guarantees. Verified in `tests/define-pojo.test.ts`, `tests/public-constructors.test.ts`, and the packed consumer.
2. [x] **Dependency input.** Cached and uncached reads inherit the invoking field's input. Explicit `undefined` overrides it when the declared input permits it. Both modes and the required-input type check are covered in `tests/define-pojo.test.ts`.
3. [x] **Dependency cycles.** `FieldEvaluation` records active dependencies and detects synchronous, uncached async, and cross-field concurrent cycles. `FieldDependencyCycleError.fieldPath` gives the cycle. Regression tests also allow a recursive field with a different input.
4. [x] **Fresh and prepared builds.** Projections start fresh on each `buildSync` or `buildAsync` call. `prepareBuild` explicitly gives callers a shared-cache handle. Tests cover distinct async results and async-only fields, and the existing suite covers sync fallback reuse.
5. [x] **Variant overrides.** `variantOverrides` replaces the whole field envelope. Tests cover independent metadata and value omission, unchanged dependent fields, and composition with nested boxed results.
6. [x] **Typed resolution diagnostics.** Exported errors and `getFieldFailure` expose mode selection and resolver failures. Both modes validate acquisition results with the same field envelope check. Tests cover malformed acquisitions, malformed results, and frozen application errors.
7. [x] **Result lookup.** `requireFieldAt`, `inspectFieldAt`, and `variantNamed` clarify failure and presence. Tests cover metadata-only fields, present `undefined`, and prototype names that do not identify a variant.
8. [x] **Adapter capabilities.** `AdapterConfiguration` rejects async-only to sync conversions in TypeScript for legacy and explicit mode names. Negative type checks and runtime adapter tests cover the restriction. The README documents information lost in plain-value conversions.
9. [x] **Decorator types.** `decorateFieldResolvers` checks each wrapper against the named field. The legacy decorator can no longer claim an arbitrary output type. `decoratePlainObject` infers callable field types and preserves symbols. The type checks and decorated constructor tests cover both.

## Call-site clarity

10. [x] **Output selection and terminal verbs.** `selectOutputFields`, `buildSync`, and `buildAsync` name each operation. The projection test verifies empty lists, deduplication, and first selection order. Compatibility aliases delegate to the same operations.
11. [x] **Resolver context.** Resolvers use `resolveCached`, `resolveUncached`, `fieldDefinitions`, `fieldName`, and `buildName`. Tests demonstrate shared and fresh reads and show that build names are propagated through classes and projections.
12. [x] **Field representation names.** Canonical constructors and contextual types use `Plain` or `Boxed`. Adapter mode strings use explicit suffixes. Legacy abbreviations are deprecated. A constructor adapter test verifies an explicit plain-to-boxed conversion and rejects an incompatible destination.
13. [x] **Lazy acquisition.** `fieldFromSync` and `fieldFromAsync` defer work until evaluation. Engine-provided combined field reads expose both callable operations, including a runtime error when the selected field has no sync capability. Checked with plain and boxed fixtures.
14. [x] **Named public roles.** The packed consumer imports `PojoSchema`, `PojoFieldResolver`, `PojoFieldResult`, `FieldAcquisition`, and `PojoBuildResult`. Its annotated variant and projection exercise the declaration files.
15. [x] **Schema inference.** Independent fields infer their values and optionality from base and variant results. The strict packed consumer checks required input on explicit schemas, inferred omission and present `undefined`, unknown fields, malformed results, and optional output for dynamic selections.
16. [x] **Failure handlers.** `onFieldErrorSync` and `onFieldErrorAsync` receive `FieldFailureContext`. Mode-specific tests verify routing and awaiting, and a sync build rejects a promise-returning handler.
17. [x] **Build requests.** Use `new Constructor(fieldDefinitions, options)` followed by `buildSync({ input, options })`, `buildAsync`, or `prepareBuild`. A request can contain just options if input is optional. The class test verifies required input, per-build overrides, and the legacy positional form.
18. [x] **Class wrappers.** `buildPojoFromClassSync`, `buildPojoFromClassAsync`, and `preparePojoBuildFromClass` instantiate a resolver class with the input. Already-instantiated resolvers go directly to a constructor. Tests exercise both operations on a `PreparedPojoBuild`.
19. [x] **Adapter and decorator verbs.** `adaptFieldResolver`, `adaptFieldDefinitions`, `adaptFieldReads`, `adaptConstructor`, and `decorateFieldResolvers` name their inputs. The adapter and decorator composition test builds through the normal class entry point.

## Defaults and reference material

20. [x] **Standalone field acquisition operations.** `fieldFromResult`, `fieldFromValue`, `acquireFieldResultSync/Async`, and `requireFieldValueSync/Async` replace opaque static names. Tests verify fallback, metadata, required-value errors, and explicit `undefined`.
21. [x] **Companion interoperability.** `fromValBoxSnapshot` preserves the two presence channels and throws `ValBoxSnapshotEmptyError` on a required absent value. The README and packed fixture cover lazy SAS Box acquisition, receivers, and verbatim sync payloads.
22. [x] **Selection, concurrency, and cache defaults.** `outputFields` accepts a readonly list, and `compareFields` controls ordering. Async builds validate concurrency and report stable selected-field indexes through `FieldFailureContext`. Tests cover selection order, redundant names, empty selections, invalid limits, and `Infinity`. The README describes cache identity and ordering defaults.
23. [x] **Field vocabulary and unknown selection.** Public generics use `Input` and `Metadata`. Canonical definitions and contexts use field terminology. The obsolete metadata alias was removed. Explicit unknown selection throws `UnknownOutputFieldError` in class and schema builds.
24. [x] **Diagnostics, links, and type checks.** Fixed acquisition error wording, wrapper documentation links, and the anonymous-name regex. Legacy helpers use a checked value-channel conversion with no TypeScript suppressions in production code. Updated seven snapshots for intentional diagnostic changes. TypeDoc passed with warnings treated as errors.
25. [x] **Minimum TypeScript.** The manifest and lockfile pin TypeScript 4.9.4, which is documented as the minimum. The compiler built the library, type-checked workspace projects, and compiled the isolated consumer with strict options and library declarations checked.

## Follow-up reviews

- [x] Passed 204 tests and 137 snapshots, strict compilation of the packed package, the offline tenant example, and TypeDoc with warnings treated as errors.
- [x] Repeated the independent Claude Fable 5 high and GPT-6.2 Astra high reviews on the revised API. Fable completed a focused review after the full packet timed out.
- [x] Recorded 35 new and remaining findings by impact in the [follow-up review](API-REVIEW-FOLLOWUP.md).
