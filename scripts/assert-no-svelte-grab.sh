#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/.."

test -d .svelte-kit/cloudflare
if grep -rIil "__SVELTE_GRAB__\|svelte-grab" .svelte-kit/cloudflare; then
  echo "svelte-grab がビルド成果物に含まれています: .svelte-kit/cloudflare" >&2
  exit 1
fi
