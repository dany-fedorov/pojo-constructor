## 11.0.0

### Explain a field value

- Install the shared `pojoModule` in a DI Bag host. Compose reusable field handles into a typed projection and inject the projection into other services.
- Follow `result.explain(path)` from a selected field to the evaluations it consulted. Each read refers to a build-local ID. Successful and omitted fields preserve their rule's JSON evidence after the bag closes.
- Use `buildPartial` for ordered errors and surviving fields. A rule can compose another projection and preserve its nested paths.

### Breaking changes and migration

- Install `di-bag` as a peer and use TypeScript 6.0.3 or newer in strict mode. Replace `definePojo`, class helpers, and constructor families with `field`, `optionalField`, and `pojo.forInput().project()`.
- Builds return promises. Migrate synchronous, combined, boxed, plain and prepared builds to `await projection.build({ input })`. Access the plain object through `result.value`. Use `select` for output selection.
- Replace resolver metadata and path helpers with `why` and `explain`. Replace cached and uncached name proxies with `ctx.read`, `ctx.inspect`, and `ctx.readFresh` on handles.
- Express variants as scenario inputs or separately composed projections. Dependent fields recompute when a scenario is built.
- Move decorators and cross-mode adapters to rule or DI provider wrappers. Convert SAS Box acquisitions and Val Box snapshots at the rule boundary. Preserve value presence with an explicit present or omitted outcome.

## 10.0.0

### Breaking changes

- The supported TypeScript floor is 4.9.4. The release verifies declarations with an isolated consumer using that compiler.
- Named build methods accept a request such as `buildSync({ input })` or `buildAsync({ input, options })`. Use `selectOutputFields` for projections. The deprecated positional methods remain available.
- Constructor builds return partial output types because selection and error collection may omit fields. Use `requireFields` or `requireOutputFields` to validate and narrow required fields. Exact schema projections retain their selected field types.
- Use `PojoBuildResult` in place of `PojoHost`. The old export aliases the same constructor. Replace the removed `PojoConstructorPropMetadataType` alias with a concrete metadata type or `unknown`.
- Use the explicit `Plain` and `Boxed` constructor, field, and resolver names. The previous bare constructor and type aliases remain available during migration.

### Features

- Compose fields with `definePojo` and `definePojoFor`. Inferred base and variant outputs carry independent optionality. Partial projections include ordered field failure diagnostics.
- Prepared builds preserve sync fallback reuse and retry failed acquisitions. Named errors report dependency cycles, unavailable acquisition modes, and invalid async plain output.
- Use `fieldDecorators` for the constructor's declared representation. Use the `createField…Adapter` factories for repeat conversions and `decorateFieldResolvers(fields, decorators)` for one-off decoration.
- Use `fromSasBox` for acquisition and `fromValBoxSnapshot` for snapshot presence. Build results support typed metadata paths and named variants.

# [9.2.0](https://github.com/dany-fedorov/pojo-constructor/compare/v9.1.2...v9.2.0) (2023-02-14)


### Features

* Fix sasFromAsync input ([bdfecd4](https://github.com/dany-fedorov/pojo-constructor/commit/bdfecd45b44537b4acd432c72bd9c24b6ca8db90))

## [9.1.2](https://github.com/dany-fedorov/pojo-constructor/compare/v9.1.1...v9.1.2) (2023-02-14)


### Bug Fixes

* Add async methods ([40dc1c1](https://github.com/dany-fedorov/pojo-constructor/commit/40dc1c1785243e5dcd43f5d667892d3b04515336))

## [9.1.1](https://github.com/dany-fedorov/pojo-constructor/compare/v9.1.0...v9.1.1) (2023-02-14)


### Bug Fixes

* Add asyn-ubboxed as source ([0ce3deb](https://github.com/dany-fedorov/pojo-constructor/commit/0ce3debcbee84f5c84a2d44cdb1a9b4d0e32c0ef))

# [9.1.0](https://github.com/dany-fedorov/pojo-constructor/compare/v9.0.1...v9.1.0) (2023-02-14)


### Features

* Add result parameter to pops decorator ([35bed38](https://github.com/dany-fedorov/pojo-constructor/commit/35bed38d1e28f42caee2c8578d3643627c539147))

## [9.0.1](https://github.com/dany-fedorov/pojo-constructor/compare/v9.0.0...v9.0.1) (2023-02-13)


### Bug Fixes

* Better debug messages ([2a536fd](https://github.com/dany-fedorov/pojo-constructor/commit/2a536fd231acd9dec853cc8cc652feb0fd197885))

# [9.0.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.9.0...v9.0.0) (2023-02-12)


### Features

* More comprehensive APIs ([d0f8321](https://github.com/dany-fedorov/pojo-constructor/commit/d0f8321b6345e6b61fe840d1c759b972d2732cf8))


### BREAKING CHANGES

* Changed helper APIs

# [8.9.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.8.0...v8.9.0) (2023-02-11)


### Features

* Add aliases ([84a118a](https://github.com/dany-fedorov/pojo-constructor/commit/84a118a9acc2e24b313a362447bef3782b77980d))
* Add PCSAS.bothFromResult helper ([fdf4143](https://github.com/dany-fedorov/pojo-constructor/commit/fdf414331b065f8ec0a3c6b0331ffbba86abd535))

# [8.8.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.7.0...v8.8.0) (2023-02-11)


### Features

* Add helpers ([7ce5558](https://github.com/dany-fedorov/pojo-constructor/commit/7ce5558383a4ba2bc9ee8bbd2cf7067d206f7d19))

# [8.7.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.6.0...v8.7.0) (2023-02-11)


### Features

* Add _experimental_syncAndAsyncPropsDecorators ([ede6ad4](https://github.com/dany-fedorov/pojo-constructor/commit/ede6ad4d42aa3e89720afba5a4a4a89195a1d106))

# [8.6.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.5.0...v8.6.0) (2023-02-11)


### Features

* Pass constructor name to methods ([1f7d220](https://github.com/dany-fedorov/pojo-constructor/commit/1f7d220c3ac63291ff26ed97087b324e2c2bb882))

# [8.5.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.4.0...v8.5.0) (2023-02-11)


### Features

* Use ISO timestamp for anonymous constructor debug tag ([2ddb274](https://github.com/dany-fedorov/pojo-constructor/commit/2ddb274678946ff9934167ec4e8fbf694df95f77))

# [8.4.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.3.1...v8.4.0) (2023-02-11)


### Features

* Add debug lib (pojo-constructor:* prefix), add name option ([1ae25c6](https://github.com/dany-fedorov/pojo-constructor/commit/1ae25c610391a7996976d53f588760517f8fdd96))

## [8.3.1](https://github.com/dany-fedorov/pojo-constructor/compare/v8.3.0...v8.3.1) (2023-02-11)


### Bug Fixes

* Fix hasMetadata var modifier ([ee3fa0e](https://github.com/dany-fedorov/pojo-constructor/commit/ee3fa0ed0cbfccf67f151900e3a75a272e90fa7d))
* Fix not tracking metadata ([682ca78](https://github.com/dany-fedorov/pojo-constructor/commit/682ca784ce2b5ccd08b30434aa259b69b4f9337c))

# [8.3.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.2.0...v8.3.0) (2023-02-10)


### Features

* Add static .new constructor ([b8c0e2f](https://github.com/dany-fedorov/pojo-constructor/commit/b8c0e2fd5997e0900125cc6b24c460f2ddd74b43))

# [8.2.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.1.0...v8.2.0) (2023-02-09)


### Features

* refactoring ([1c119b9](https://github.com/dany-fedorov/pojo-constructor/commit/1c119b966a3405792b6aa9793080d65626f9491d))
* refactoring ([74e0fc7](https://github.com/dany-fedorov/pojo-constructor/commit/74e0fc7dd3b559e3009157540b21627006438732))

# [8.1.0](https://github.com/dany-fedorov/pojo-constructor/compare/v8.0.0...v8.1.0) (2023-02-09)


### Features

* Add helper static methods ([9b890f9](https://github.com/dany-fedorov/pojo-constructor/commit/9b890f94b0631aae64b633cf7917a169cac44a76))

# [8.0.0](https://github.com/dany-fedorov/pojo-constructor/compare/v7.0.0...v8.0.0) (2023-02-09)


### Features

* Add static method to eval either async or sync, change type name ([8219d61](https://github.com/dany-fedorov/pojo-constructor/commit/8219d61383b72bb9494f5f5e78d780ca78863d1e))


### BREAKING CHANGES

* Change type name

# [7.0.0](https://github.com/dany-fedorov/pojo-constructor/compare/v6.2.0...v7.0.0) (2023-02-08)


### Features

* Add decorator, unboxed adapters, change constructor API ([93b8b56](https://github.com/dany-fedorov/pojo-constructor/commit/93b8b5649779ed1883195e2d378537e0b6ed223e))


### BREAKING CHANGES

* .new becomes .pojo

# [6.2.0](https://github.com/dany-fedorov/pojo-constructor/compare/v6.1.0...v6.2.0) (2023-02-07)


### Features

* Add metadata feature, add PojoHost#get ([5c9852a](https://github.com/dany-fedorov/pojo-constructor/commit/5c9852ad8025e927005c5ff01c3ab1b99f32040c))

# [6.1.0](https://github.com/dany-fedorov/pojo-constructor/compare/v6.0.3...v6.1.0) (2023-01-22)


### Features

* Allow CtorInput type parameter for adapters from plain-object ([13e891b](https://github.com/dany-fedorov/pojo-constructor/commit/13e891bb1e2daaf36fc03bf4beeca681d5f069f3))

## [6.0.3](https://github.com/dany-fedorov/pojo-constructor/compare/v6.0.2...v6.0.3) (2023-01-22)

## [6.0.2](https://github.com/dany-fedorov/pojo-constructor/compare/v6.0.1...v6.0.2) (2023-01-22)

## [6.0.1](https://github.com/dany-fedorov/pojo-constructor/compare/v6.0.0...v6.0.1) (2023-01-22)

# [6.0.0](https://github.com/dany-fedorov/pojo-constructor/compare/v5.0.0...v6.0.0) (2023-01-22)


### Features

* Add .pojoConstructor to PojoConstructorAdapters ([e849c51](https://github.com/dany-fedorov/pojo-constructor/commit/e849c51257eb1d2a5c2af92fb791b2af2e46ef15))
* Rename `promise` to `async` field in combined result type ([d680303](https://github.com/dany-fedorov/pojo-constructor/commit/d680303aa47a1928a16905dbcc44f02c7c324b6e))


### BREAKING CHANGES

* Rename `promise` to `async` field in combined result type

# [5.0.0](https://github.com/dany-fedorov/pojo-constructor/compare/v4.3.0...v5.0.0) (2023-01-21)


### Bug Fixes

* Export PojoConstructorAdapters ([e2d4dc3](https://github.com/dany-fedorov/pojo-constructor/commit/e2d4dc3c452e36a904d6150802ac1a5f9f0a6fd4))


### Features

* Change names to be more verbose but more consistent ([7ddbe9e](https://github.com/dany-fedorov/pojo-constructor/commit/7ddbe9e027c1659b6346f1d4c56afca9c062c7fa))
* Finish code for PojoConstructorAdapters ([0881a60](https://github.com/dany-fedorov/pojo-constructor/commit/0881a601602293a4ea5f3e1afe673ec48ef6213a))
* WIP on PojoConstructorAdapters ([f6bcbe8](https://github.com/dany-fedorov/pojo-constructor/commit/f6bcbe83bad50c67027760f1c80a4f1375cc6c6f))


### BREAKING CHANGES

* Change names to be more verbose but more consistent

# [4.3.0](https://github.com/dany-fedorov/pojo-constructor/compare/v4.2.2...v4.3.0) (2023-01-15)


### Features

* Better type for key prop on helpers host ([2e596b8](https://github.com/dany-fedorov/pojo-constructor/commit/2e596b86e5451deb4c4b94d3eb37c29e20bcbb17))

## [4.2.2](https://github.com/dany-fedorov/pojo-constructor/compare/v4.2.1...v4.2.2) (2023-01-13)

## [4.2.1](https://github.com/dany-fedorov/pojo-constructor/compare/v4.2.0...v4.2.1) (2023-01-13)

# [4.2.0](https://github.com/dany-fedorov/pojo-constructor/compare/v4.1.0...v4.2.0) (2023-01-13)


### Features

* Changes to helpers host API - add key and target props ([370a20b](https://github.com/dany-fedorov/pojo-constructor/commit/370a20bb50f80e229fdfd5066ce4bb44409ccd33))

# [4.1.0](https://github.com/dany-fedorov/pojo-constructor/compare/v4.0.4...v4.1.0) (2023-01-13)


### Features

* Change some undocumented API and make more examples ([2e1d99c](https://github.com/dany-fedorov/pojo-constructor/commit/2e1d99ca16aa22fdeae2dbd7c98cb83633f17ab6))

## [4.0.4](https://github.com/dany-fedorov/pojo-constructor/compare/v4.0.3...v4.0.4) (2023-01-13)

## [4.0.3](https://github.com/dany-fedorov/pojo-constructor/compare/v4.0.2...v4.0.3) (2023-01-13)

## [4.0.2](https://github.com/dany-fedorov/pojo-constructor/compare/v4.0.1...v4.0.2) (2023-01-13)

## [4.0.1](https://github.com/dany-fedorov/pojo-constructor/compare/v4.0.0...v4.0.1) (2023-01-12)


### Bug Fixes

* Do not export syncProps2Props and fix README link ([354a840](https://github.com/dany-fedorov/pojo-constructor/commit/354a840023adb37eae4f09ef1dfb626a4f146130))

# [4.0.0](https://github.com/dany-fedorov/pojo-constructor/compare/v3.0.2...v4.0.0) (2023-01-12)


### Bug Fixes

* Add exports ([6cc02aa](https://github.com/dany-fedorov/pojo-constructor/commit/6cc02aab1dc7717b41e2d62b390d2fe2ca13fdbd))
* Add more exports and gen docs ([7ff5cbb](https://github.com/dany-fedorov/pojo-constructor/commit/7ff5cbb5ee43298e73c94aa1cabd10db6029a7d3))
* Remove unused directories ([b3b42ba](https://github.com/dany-fedorov/pojo-constructor/commit/b3b42bafc57990700bf417f1ee6611be0c4525aa))


### Features

* Add sync and async wrappers + fix some tests ([eb91533](https://github.com/dany-fedorov/pojo-constructor/commit/eb915334ffbbe0a46dcccec40c9f506d932f8982))
* Better API for keys stack + add error catching proxy ([71706cf](https://github.com/dany-fedorov/pojo-constructor/commit/71706cf0168d96b54d816ffcd02a64f1b7e2a67a))
* WIP on new API ([27cd0c2](https://github.com/dany-fedorov/pojo-constructor/commit/27cd0c28cfce74e8a156eff6272a67c690ba8561))


### BREAKING CHANGES

* - Introduce new API

## [3.0.2](https://github.com/dany-fedorov/pojo-constructor/compare/v3.0.1...v3.0.2) (2023-01-10)

## [3.0.1](https://github.com/dany-fedorov/pojo-constructor/compare/v3.0.0...v3.0.1) (2023-01-08)

# [3.0.0](https://github.com/dany-fedorov/pojo-constructor/compare/v2.0.5...v3.0.0) (2023-01-03)


### Features

* Change value setting interface ([5622bc4](https://github.com/dany-fedorov/pojo-constructor/commit/5622bc497ce1d03a9cca9f2ff57764671c4e94e2))


### BREAKING CHANGES

* Methods that set value should reutrn { value } object.
Methods that do not set a value should return empty object - {}.

## [2.0.5](https://github.com/dany-fedorov/pojo-constructor/compare/v2.0.4...v2.0.5) (2023-01-02)

## [2.0.4](https://github.com/dany-fedorov/pojo-constructor/compare/v2.0.3...v2.0.4) (2023-01-02)

## [2.0.3](https://github.com/dany-fedorov/pojo-constructor/compare/v2.0.2...v2.0.3) (2023-01-02)

## [2.0.2](https://github.com/dany-fedorov/pojo-constructor/compare/v2.0.1...v2.0.2) (2023-01-02)

## [2.0.1](https://github.com/dany-fedorov/pojo-constructor/compare/v2.0.0...v2.0.1) (2023-01-02)

# [2.0.0](https://github.com/dany-fedorov/pojo-constructor/compare/v1.5.0...v2.0.0) (2023-01-01)


* feat!: Do not add properties that threw error to result pojo ([89fcb8a](https://github.com/dany-fedorov/pojo-constructor/commit/89fcb8abfb49655bac691be98c6b8bfbc36f8c99))


### BREAKING CHANGES

* Previous versions will add fields that threw to result
pojo with undefined values.
