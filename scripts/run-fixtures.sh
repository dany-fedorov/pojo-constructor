#!/bin/sh
set -eu

mode=$1
shift
# Compile inside the project so the programs resolve the host's DI Bag installation.
output_dir=$(mktemp -d "$PWD/.fixture-build.XXXXXX")
trap 'rm -rf "$output_dir"' EXIT
tsc -p tsconfig.json --noEmit false --rootDir . --outDir "$output_dir"

if [ "$mode" = "example" ]; then
  node "$output_dir/examples/di-bag-settings.js"
  exit
fi

if [ "${1:-}" = "--runInBand" ]; then
  shift
  set -- --test-isolation=none "$@"
fi
node --test "$@" "$output_dir"/tests/*.test.js
