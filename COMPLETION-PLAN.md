# POJO Constructor completion plan

## Release goal

A TypeScript service can build its effective settings for one tenant, share expensive reads across independently defined fields, and explain where a setting came from. A maintainer can reproduce that behavior from a clean checkout and from the packaged release.

The maintainer expanded the release to v10 to include the full historical checklist. Expose raw-value constructors under the unqualified names. Move the v9 field-result contract to explicitly boxed constructors, with a migration guide for all three modes. The release adds no required companion packages. The previous review built v9.2.0 on Node 24 and ran 124 passing tests after a regular install. A clean install with npm 11 reported missing optional `fsevents` lockfile entries.

## 1. Prove the value in one consumer

- [x] Pick one service or CLI that already assembles settings from several sources. Capture its existing output and fallback rules in a fixture. If a real consumer is unavailable, use a tenant-policy fixture for the example and label it as a demonstration.
- [x] In a temporary comparison, implement the same rules with an ordinary async function and with `PojoConstructorAsync`. For the tenant example, let `requestBudget` and `enabledTools` read a shared `tenantPolicy` field through `cache`. Have each derived field explicitly return metadata naming its winning source. Keep remote reads behind an injected fixture loader with a call counter.
- [x] Exercise a tenant override, a default, and two consecutive builds for different tenants. Compare the outputs and loader counts. Then add one field that reuses the policy and trace one unexpected value back to its source in both implementations.
- [x] Record which changes the library simplified for the consumer. Continue with the public release if the example demonstrates a recurring maintenance benefit. If plain TypeScript handles the real case as clearly, keep v9 in maintenance and retain the example as a reference.

## 2. Restore the clean build

- [x] Reproduce `npm ci` from a fresh checkout using Node 24 and npm 11. Reconcile `package-lock.json` with `package.json` and review the dependency diff. Keep unrelated upgrades separate.
- [x] Align the install, test, build and release jobs in `.github/workflows/test.yml` and `.github/workflows/test-and-release.yml` on the verified toolchain. Document supported versions in the README. Check any existing compatibility commitments before changing a runtime floor.
- [x] From an empty dependency directory, run `npm ci`, `npm run build`, and `npm test -- --runInBand`. All five existing suites must pass, and a second clean install must leave the lockfile unchanged.

## 3. Verify what the public API promises

Start from `tests/async-mode.test.ts`, `tests/sync-mode.test.ts`, `tests/combined-mode.test.ts`, and `tests/PojoConstructorAdapters.test.ts`. Reuse existing cases and add coverage for observed gaps.

| Contract | Acceptance check |
| --- | --- |
| Shared reads | Two concurrently evaluated fields requesting the same field and input via `cache` cause one loader call. A separate `.pojo()` call reads again. Document the default input identity rule. |
| Presence and source | Inspect own-property presence for an omitted field, explicit `undefined`, and `false`. Check the application-supplied source for a present field using `.get(path)` and metadata for an omitted field through `.metadata`. |
| Errors and partial output | Make a shared dependency reject. In default mode the build rejects. With a collecting `catch` handler, inspect the failed field, dependency path and surviving fields. Explain how a handled error or restricted `keys` selection can produce fewer fields than the declared object type. |
| Existing modes and adapters | Run equivalent synchronous and asynchronous fixtures. Verify the documented async fallback for a sync field in combined mode. For adapters used in the examples, verify presence and metadata wherever the destination representation supports them. |

If a check exposes a mismatch, add a regression case at the public entry point before fixing the relevant constructor, proxy, host or adapter. Treat breaking type or runtime changes as separate versioned decisions.

## 4. Give users one runnable starting point

- [x] Promote the pilot to `examples/example-13-tenant-settings.ts` using deterministic local fixtures. Lead `README.md` with the input, resulting object, source of one field, and number of reads. Link the existing sync, combined and adapter examples as follow-up material.
- [x] Show how to choose between a plain async function and this library using the pilot's actual change. Explain cache lifetime and how field authors supply provenance. Correct the README's method names and class usage comments against the compiled example.
- [x] Run `npm run ts-file -- ./examples/example-13-tenant-settings.ts` and verify the documented output. Type-check the consumer example separately because the repository's example runner uses transpile-only mode.

## 5. Verify the distribution

- [x] Run `npm run prepublish-me`, then `npm pack ./npm-module-build`. Inspect the tarball for the JS entry point, declarations, README and MIT license. The current staging script copies the README and package manifest explicitly, so check license inclusion there.
- [x] Install that tarball in a fresh TypeScript consumer, import `PojoConstructorAsync` from `pojo-constructor`, type-check and run the quickstart. This catches packaging errors that tests importing `../src` cannot detect.
- [x] Configure the release job to depend on the clean install, suites, example and packed-consumer check. For this local delivery, run the workflow commands and retain the tarball; a hosted run takes place when the changes reach GitHub. Review the release notes against the verified behavior. Choose the version from the actual compatibility impact.

## Local release verification

- The offline tenant demonstration and a plain TypeScript implementation returned identical values and source metadata before and after the third setting was added. Each read the policy once per tenant.
- Two clean installs on Node 24.20.0 and npm 11.19.0 preserved the lockfile. The source and examples passed TypeScript checks. All 161 tests in six suites and all 137 snapshots passed.
- Independent API and release reviews exercised constructor migration, nested dependency calls, inherited and frozen definitions, failure isolation, adapter promises, required inputs, and packed declarations. Regression cases cover the reported behavior.
- TypeDoc generated the guide and API reference with warnings treated as errors. All 21,144 local links and fragments across 74 HTML pages resolved.
- A fresh consumer installed the delivered `pojo-constructor-10.0.0.tgz`, compiled its declarations strictly, and matched the documented output. CommonJS and native ESM imports succeeded. The verified artifact has SHA-256 `e692be7117e469eaae109eae6d015c31cda9db63cef37cd12e283756f17b65ce`.
- This evidence describes the original local v10 verification. The GitHub Actions release job repeats the checks on the merged source before publication.

## Release notes for v10

- The default synchronous, asynchronous and combined constructors take raw field values and return plain objects. Migrate v9 definitions and their field and helper types to the corresponding `Boxed` names to preserve field results and `PojoHost` access. Constructors default the input type to `undefined`.
- Boxed fields support application-defined metadata and named variants. Nested results carry their variants into the parent, and `PojoHost.get()` infers the value type from its path. The release is checked with TypeScript 4.9.
- Use `propsDecorators` to wrap field methods for a constructor or a single build. The guide includes a runnable, offline tenant configuration example.

- Async adapters return promises for immediate errors as well as successful reads. A rejection at the adapter boundary reports the `promise-resolution` stage. Direct combined methods that throw before returning a promise report `async-result-method`.

## Finish line

The tenant demonstration exercises shared reads and source metadata. The example runs offline after installation. A clean build, type checks, contract tests, generated guide and isolated package installation verify release readiness. The expanded v10 scope includes every item in `TODO.md`, including typed metadata, named variants and the constructor migration.

## Modular API decision

`definePojo(...).select(...)` projects public settings from reusable field definitions. The existing boxed engine supplies dependency resolution, metadata, variants, and build-local caching. The projection starts a fresh build for either mode. Literal selections retain precise keys and dynamic selections use partial results.

`fromSasBox` preserves the two acquisition routes. `fromValBox` preserves each snapshot presence channel. Install DI Bag in the consuming application and pass its resolved service to a field factory. This leaves service lifetime with the application and keeps the package's TypeScript 4.9 declaration baseline.

## Publishing on npm

The `Publish verified package` workflow runs on demand from `main`. Its verification job uploads the exact tarball it installed in a fresh consumer. The publish job downloads that tarball and uses npm Trusted Publishing.

In the npm package settings for `pojo-constructor`, configure a GitHub Actions trusted publisher for owner `dany-fedorov`, repository `pojo-constructor`, and workflow filename `test-and-release.yml`. Then run the publish workflow from `main`. Future releases must update both the manifest version and lockfile before dispatch.

With an authenticated npm 11.15+ session, the equivalent CLI setup is:

```sh
npm trust github pojo-constructor --repo dany-fedorov/pojo-constructor --file test-and-release.yml --allow-publish
gh workflow run test-and-release.yml --ref main --repo dany-fedorov/pojo-constructor
```
