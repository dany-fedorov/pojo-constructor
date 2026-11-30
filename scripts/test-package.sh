#!/bin/sh
set -eu

project_dir=$(pwd)
consumer_dir=$(mktemp -d)
trap 'rm -rf "$consumer_dir"' EXIT
npm pack --pack-destination "$consumer_dir" --loglevel error
cd "$consumer_dir"
set -- pojo-constructor-*.tgz
test "$#" -eq 1
tarball=$1
tar -tzf "$tarball" | awk '
  /^package\/(package.json|README.md|CHANGELOG.md|LICENSE)$/ { next }
  /^package\/dist\/.*\.(js|d\.ts)$/ { next }
  { print "Unexpected package file: " $0; exit 1 }
'

# Use the release's compiler and DI Bag version in an independent installation.
node - "$project_dir/package.json" <<'JS'
const { devDependencies } = require(process.argv[2]);
require('node:fs').writeFileSync('package.json', JSON.stringify({
  name: 'pojo-quickstart-consumer',
  private: true,
  dependencies: { 'di-bag': process.env.DI_BAG_CONSUMER_VERSION || devDependencies['di-bag'] },
  devDependencies: {
    typescript: devDependencies.typescript,
    '@types/node': devDependencies['@types/node']
  }
}));
JS
npm install --include=dev --ignore-scripts --no-audit --no-fund --prefer-offline "./$tarball"

package_dir=node_modules/pojo-constructor
test -f "$package_dir/dist/index.js"
test -f "$package_dir/dist/index.d.ts"
for doc in README.md CHANGELOG.md LICENSE; do
  cmp "$project_dir/$doc" "$package_dir/$doc"
done

# Execute the actual README snippet and compare it to its documented output.
awk '/^```(ts|typescript)$/ { printing = 1; next } printing && /^```$/ { exit } printing' \
  "$package_dir/README.md" > quickstart.ts
awk '/^```text$/ { printing = 1; next } printing && /^```$/ { exit } printing' \
  "$package_dir/README.md" > expected.jsonl
test -s quickstart.ts
test -s expected.jsonl
for example in di-bag-settings settings.di-bag-module settings-app.di-bag-container \
  invoice.di-bag-module invoice.di-bag-container invoice-fixture invoice-rules invoice-plain di-bag-invoice; do
  sed "s|'../src/index.js'|'pojo-constructor'|" "$project_dir/examples/$example.ts" > "$example.ts"
done
cp "$project_dir/scripts/package-consumer-types.ts" .
./node_modules/.bin/tsc --strict --noEmit --target ES2022 --module Node16 --types node \
  quickstart.ts di-bag-settings.ts di-bag-invoice.ts
./node_modules/.bin/tsc --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess \
  --skipLibCheck false --target ES2022 --module Node16 --types node \
  quickstart.ts di-bag-settings.ts di-bag-invoice.ts package-consumer-types.ts
# Consumers may use either CommonJS (above) or native ESM named imports.
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { DiBag } from 'di-bag';
import { field, pojoDiBagModule, pojoModule } from 'pojo-constructor';

assert.equal(pojoModule, pojoDiBagModule);
const appDiBagContainer = DiBag.createBuilder().withInstalledModules([pojoDiBagModule]).buildContainer();
try {
  const count = field('count', () => ({ value: 3, why: { source: 'example' } }));
  const projection = appDiBagContainer.resolve('pojo').forInput().project({ count: () => count });
  const result = await projection.build({ input: undefined });
  assert.deepEqual(result.value, { count: 3 });
} finally {
  await appDiBagContainer.close();
}
JS

node quickstart.js > actual.jsonl
diff -u expected.jsonl actual.jsonl
cat actual.jsonl

node di-bag-settings.js > tenant.jsonl
node <<'JS'
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const rows = readFileSync('tenant.jsonl', 'utf8').trim().split('\n').map(row => JSON.parse(row));
assert.deepEqual(rows, [
  { tenant: 'acme', settings: { canSend: false }, evidence: [
      { rule: 'budget > 0' }, { source: 'policy', revision: '42' }
  ] },
  { tenant: 'birch', settings: { canSend: false }, evidence: [
      { rule: 'budget > 0' }, { source: 'default', reason: 'budget absent from policy' }
  ] }
]);
JS
cat tenant.jsonl

if [ -n "${VERIFIED_PACKAGE_DIR:-}" ]; then
  mkdir -p "$VERIFIED_PACKAGE_DIR"
  cp "$tarball" "$VERIFIED_PACKAGE_DIR/"
fi
