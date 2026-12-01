#!/bin/bash
set -Eeuo pipefail
cd "$(dirname "$0")"
APP="$HOME/Applications/Recordr.app"
IFS=$'\t' read -r REQUIRED_VERSION _ < <(./scripts/read-version.sh)
CURRENT_VERSION=""
if [[ -f "$APP/Contents/Info.plist" ]]; then
  CURRENT_VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$APP/Contents/Info.plist" 2>/dev/null || true)"
fi
if [[ "$CURRENT_VERSION" != "$REQUIRED_VERSION" ]]; then
  echo "Recordr wordt als zelfstandige macOS-app geïnstalleerd…"
  ./scripts/install-macos.sh --reinstall
else
  open "$APP"
fi
