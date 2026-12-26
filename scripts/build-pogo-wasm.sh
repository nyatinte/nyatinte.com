#!/usr/bin/env sh
set -eu

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root/src/lib/pogo/physics/rust"

pnpm dlx --package=rust@1.101.0 cargo test
pnpm dlx --package=rust@1.101.0 cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/pogo.wasm ../pogo.wasm
chmod 644 ../pogo.wasm
cat Cargo.toml Cargo.lock .cargo/config.toml ../../../../../rust-toolchain.toml src/lib.rs ../pogo.wasm | shasum -a 256 | cut -d ' ' -f 1 >../pogo.wasm.sha256
