#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/../src/lib/pogo/physics/rust"

cargo test
cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/pogo.wasm ../pogo.wasm
chmod 644 ../pogo.wasm
cat Cargo.toml Cargo.lock .cargo/config.toml src/lib.rs ../pogo.wasm | shasum -a 256 | cut -d ' ' -f 1 >../pogo.wasm.sha256
