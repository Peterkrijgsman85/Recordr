#!/bin/bash
set -Eeuo pipefail
MACHINE_ARCH="${1:-$(uname -m)}"
APPLE_SILICON="${2:-$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)}"
case "${MACHINE_ARCH}:${APPLE_SILICON}" in
  arm64:*|x86_64:1) printf 'arm64\n' ;;
  x86_64:0) printf 'x64\n' ;;
  *) exit 1 ;;
esac
