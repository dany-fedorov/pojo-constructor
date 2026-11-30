import {
  decorateFieldResolvers,
  createFieldDefinitionsAdapter,
  PojoConstructorSyncBoxed,
  PojoConstructorSyncBoxedFieldResolver,
  PojoConstructorSyncBoxedFields,
} from '../src';

type Config = { b: string; a: number };

function withTimestamp<Value>(
  resolve: PojoConstructorSyncBoxedFieldResolver<Config, Value>,
): PojoConstructorSyncBoxedFieldResolver<Config, Value> {
  return (...args) => ({
    ...resolve(...args),
    metadata: { timestamp: new Date() },
  });
}

const decorate = decorateFieldResolvers<PojoConstructorSyncBoxedFields<Config>>(
  {
    a: withTimestamp,
    b: withTimestamp,
  },
);
const fields = createFieldDefinitionsAdapter({
  src: 'sync-plain',
  dst: 'sync-boxed',
})<Config>({
  b: () => '123',
  a: (_, { resolveCached }) => Number(resolveCached.b()),
});
const constructor = new PojoConstructorSyncBoxed(decorate(fields));
const result = constructor.buildSync();
console.log(result.requireFieldAt(['a']));
