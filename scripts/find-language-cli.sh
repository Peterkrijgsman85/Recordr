#!/bin/bash
set -Eeuo pipefail
ROOT="${1:-}"
[[ -d "$ROOT" ]] || exit 1
for name in llama-cli main; do
  while IFS= read -r candidate; do
    [[ -f "$candidate" ]] && { printf '%s\n' "$candidate"; exit 0; }
  done < <(find "$ROOT" -name "$name" -print 2>/dev/null)
done
if command -v file >/dev/null 2>&1; then
  while IFS= read -r candidate; do
    description="$(file -b "$candidate" 2>/dev/null || true)"
    [[ "$description" == *"Mach-O"*"executable"* ]] && { printf '%s\n' "$candidate"; exit 0; }
  done < <(find "$ROOT" -type f -size -50M -print 2>/dev/null)
fi
exit 1
