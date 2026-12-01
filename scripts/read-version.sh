#!/bin/bash
set -Eeuo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION_FILE="$ROOT_DIR/build/version.json"
[[ -f "$VERSION_FILE" ]] || { echo "build/version.json ontbreekt" >&2; exit 1; }
VERSION="$(sed -n 's/^[[:space:]]*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$VERSION_FILE" | head -1)"
BUILD_NUMBER="$(sed -n 's/^[[:space:]]*"build"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$VERSION_FILE" | head -1)"
[[ "$VERSION" =~ ^0\.[0-9]+\.[0-9]+$ ]] || { echo "Ongeldige versie in $VERSION_FILE" >&2; exit 1; }
[[ "$BUILD_NUMBER" =~ ^[0-9]+$ ]] || { echo "Ongeldig buildnummer in $VERSION_FILE" >&2; exit 1; }
printf '%s\t%s\n' "$VERSION" "$BUILD_NUMBER"
