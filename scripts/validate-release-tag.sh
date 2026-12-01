#!/bin/bash
set -Eeuo pipefail
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
IFS=$'\t' read -r VERSION BUILD_NUMBER < <("$ROOT_DIR/scripts/read-version.sh")
TAG="${1:-${GITHUB_REF_NAME:-}}"
[[ -n "$TAG" ]] || { echo "Tag ontbreekt" >&2; exit 2; }
[[ "$TAG" == "v${VERSION}" ]] || { echo "Tag $TAG komt niet overeen met build/version.json (v${VERSION}, build ${BUILD_NUMBER})" >&2; exit 1; }
git diff --exit-code -- build/version.json package.json package-lock.json renderer/app.js electron/main.cjs >/dev/null || { echo "Versiebestanden bevatten niet-gecommitte wijzigingen" >&2; exit 1; }
printf 'Release-tag geldig: %s (build %s)\n' "$TAG" "$BUILD_NUMBER"
