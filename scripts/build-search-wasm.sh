#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/../src/lib/server/search"

(
  cd blood
  blood check
  blood lint
  blood test
  blood build search --emit cdylib --target wasm32-unknown-unknown --opt s -o ../search.wasm
)
chmod 644 search.wasm
cat blood/package.blood blood/search.blood | shasum -a 256 | cut -d ' ' -f 1 >search.wasm.source-sha256
