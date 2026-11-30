#!/bin/sh
set -eu

mode=$1
shift
# Compile inside the project so the programs resolve the host's DI Bag installation.
output_dir=$(mktemp -d "$PWD/.fixture-build.XXXXXX")
trap 'rm -rf "$output_dir"' EXIT
node node_modules/typescript-native/bin/tsc -p tsconfig.json --noEmit false --rootDir . --outDir "$output_dir"

if [ "$mode" = "example" ]; then
  case "${1:-settings}" in
    settings) node "$output_dir/examples/di-bag-settings.js" ;;
    invoice) node "$output_dir/examples/di-bag-invoice.js" ;;
    *) echo 'Usage: npm run example -- [settings|invoice]' >&2; exit 2 ;;
  esac
  exit
fi

if [ "${1:-}" = "--runInBand" ]; then
  shift
  set -- --test-isolation=none "$@"
fi
node --test "$@" "$output_dir"/tests/*.test.js
