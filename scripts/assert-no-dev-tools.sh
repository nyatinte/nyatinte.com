#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/.."

test -d dist
if grep -rIil "solid-grab\|__SOLID_GRAB\|@vitejs/devtools" dist; then
  echo "開発ツールがビルド成果物に含まれています: dist" >&2
  exit 1
fi
