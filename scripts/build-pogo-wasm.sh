#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/../src/lib/pogo/physics/blood"

blood check
blood lint
blood test
blood build pogo --emit cdylib --target wasm32-unknown-unknown --opt 3 -o ../pogo.wasm
chmod 644 ../pogo.wasm
cat package.blood pogo.blood | shasum -a 256 | cut -d ' ' -f 1 >../pogo.wasm.source-sha256
