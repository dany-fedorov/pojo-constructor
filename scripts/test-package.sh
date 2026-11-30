#!/bin/sh
set -eu

project_dir=$(pwd)
consumer_dir=$(mktemp -d)
trap 'rm -rf "$consumer_dir"' EXIT
cd "$consumer_dir"

# npm scripts put a transitive copy of npm on PATH. Use the caller's npm.
tarball=$(node "$npm_execpath" pack --silent "$project_dir/npm-module-build")
echo '{"name":"quickstart-consumer","version":"1.0.0","private":true}' > package.json
node "$npm_execpath" install --ignore-scripts --no-audit --no-fund "./$tarball"

package_dir=node_modules/pojo-constructor
test -f "$package_dir/index.js"
test -f "$package_dir/index.d.ts"
cmp "$project_dir/README.md" "$package_dir/README.md"
cmp "$project_dir/CHANGELOG.md" "$package_dir/CHANGELOG.md"
cmp "$project_dir/LICENSE" "$package_dir/LICENSE"

sed "s|'../src'|'pojo-constructor'|g" \
  "$project_dir/examples/example-13-tenant-settings.ts" > quickstart.ts
cp "$project_dir/scripts/package-consumer-types.ts" .
"$project_dir/node_modules/.bin/tsc" --strict --exactOptionalPropertyTypes \
  --noUncheckedIndexedAccess --skipLibCheck false --target ES2020 \
  --module commonjs --moduleResolution node --esModuleInterop \
  quickstart.ts package-consumer-types.ts
node quickstart.js > actual.jsonl
awk '/^```text$/ { output = 1; next } output && /^```$/ { exit } output' \
  "$package_dir/README.md" > expected.jsonl
test -s expected.jsonl
diff -u expected.jsonl actual.jsonl
cat actual.jsonl

# Publish the same archive that the isolated consumer installed.
if [ -n "${VERIFIED_PACKAGE_DIR:-}" ]; then
  mkdir -p "$VERIFIED_PACKAGE_DIR"
  cp "$tarball" "$VERIFIED_PACKAGE_DIR/"
fi
