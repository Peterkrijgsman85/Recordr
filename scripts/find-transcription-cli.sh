#!/bin/bash
set -Eeuo pipefail

ROOT="${1:-}"
[[ -d "$ROOT" ]] || exit 1

# Release archives do not all use the same layout. Some contain whisper-cli as
# a symbolic link, while others still call the executable `main`.
for name in whisper-cli whisper-cli-bin main whisper; do
  while IFS= read -r candidate; do
    if [[ -f "$candidate" ]]; then
      printf '%s\n' "$candidate"
      exit 0
    fi
  done < <(find "$ROOT" -name "$name" -print 2>/dev/null)
done

# Final macOS fallback: identify the Mach-O executable rather than relying on
# its filename. Dynamic libraries are deliberately excluded.
if command -v file >/dev/null 2>&1; then
  while IFS= read -r candidate; do
    description="$(file -b "$candidate" 2>/dev/null || true)"
    if [[ "$description" == *"Mach-O"*"executable"* ]]; then
      printf '%s\n' "$candidate"
      exit 0
    fi
  done < <(find "$ROOT" -type f -size -25M -print 2>/dev/null)
fi

exit 1
