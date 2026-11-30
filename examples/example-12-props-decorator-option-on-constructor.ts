import {
  decorateFieldResolvers,
  createFieldDefinitionsAdapter,
  acquireFieldResultSync,
  fieldFromSync,
  PojoConstructorSyncAndAsyncBoxed,
  PojoConstructorSyncAndAsyncBoxedFieldResolver,
  PojoConstructorSyncAndAsyncBoxedFields,
} from '../src';

type Config = { b: string; a: number };

function withTimestamp<Value>(
  resolve: PojoConstructorSyncAndAsyncBoxedFieldResolver<Config, Value>,
  metadataKey: string,
): PojoConstructorSyncAndAsyncBoxedFieldResolver<Config, Value> {
  return (...args) => {
    const source = resolve(...args);
    return fieldFromSync(() => {
      const result = acquireFieldResultSync(source);
      const metadata =
        typeof result.metadata === 'object' ? result.metadata : {};
      return {
        ...result,
        metadata: { ...metadata, [metadataKey]: new Date() },
      };
    });
  };
}

const timestamps = (metadataKey: string) =>
  decorateFieldResolvers<PojoConstructorSyncAndAsyncBoxedFields<Config>>({
    a: (resolve) => withTimestamp(resolve, metadataKey),
    b: (resolve) => withTimestamp(resolve, metadataKey),
  });
const fields = createFieldDefinitionsAdapter({
  src: 'sync-plain',
  dst: 'sync-and-async-boxed',
})<Config>({
  b: () => '123',
  a: (_, { resolveCached }) => Number(resolveCached.b()),
});
const constructor = new PojoConstructorSyncAndAsyncBoxed(fields, {
  fieldDecorators: [timestamps('configuredAt')],
});

async function main() {
  const result = await constructor
    .prepareBuild({ options: { fieldDecorators: [timestamps('builtAt')] } })
    .buildAsync();
  console.log(result.requireFieldAt(['a']));
}

main();
