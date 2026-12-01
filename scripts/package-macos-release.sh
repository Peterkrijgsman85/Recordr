#!/bin/bash
set -Eeuo pipefail
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
IFS=$'\t' read -r VERSION BUILD_NUMBER < <("$ROOT_DIR/scripts/read-version.sh")
ARCH="${1:-}"
case "$ARCH" in arm64|x64) ;; *) echo "Gebruik: $0 arm64|x64" >&2; exit 2;; esac
APP="$ROOT_DIR/release/Recordr.app"
[[ -d "$APP" ]] || { echo "Build ontbreekt: $APP" >&2; exit 1; }
INFO_VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$APP/Contents/Info.plist")"
INFO_BUILD="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$APP/Contents/Info.plist")"
[[ "$INFO_VERSION" == "$VERSION" && "$INFO_BUILD" == "$BUILD_NUMBER" ]] || { echo "Appversie wijkt af: $INFO_VERSION ($INFO_BUILD)" >&2; exit 1; }
codesign --verify --deep --strict "$APP"
ACTUAL_ARCHES="$(lipo -archs "$APP/Contents/MacOS/Electron")"
EXPECTED_ARCH="$( [[ "$ARCH" == arm64 ]] && echo arm64 || echo x86_64 )"
[[ " $ACTUAL_ARCHES " == *" $EXPECTED_ARCH "* ]] || { echo "App bevat niet $EXPECTED_ARCH: $ACTUAL_ARCHES" >&2; exit 1; }

OUT="$ROOT_DIR/release/artifacts"
STAGE="$ROOT_DIR/release/dmg-${ARCH}"
mkdir -p "$OUT"; rm -rf "$STAGE"; mkdir -p "$STAGE"
BASE="Recordr-${VERSION}-build${BUILD_NUMBER}-macos-${ARCH}"
ZIP="$OUT/${BASE}.app.zip"
DMG="$OUT/${BASE}.dmg"
rm -f "$ZIP" "$DMG" "$OUT/SHA256SUMS-${ARCH}.txt"
ditto -c -k --sequesterRsrc --keepParent "$APP" "$ZIP"
ditto "$APP" "$STAGE/Recordr.app"
ln -s /Applications "$STAGE/Applications"
hdiutil create -quiet -volname "Recordr ${VERSION}" -srcfolder "$STAGE" -ov -format UDZO "$DMG"
VERIFY_DIR="$(mktemp -d "${TMPDIR:-/tmp}/recordr-package-check.XXXXXX")"
trap 'rm -rf "$VERIFY_DIR" "$STAGE"' EXIT
ditto -x -k "$ZIP" "$VERIFY_DIR"
codesign --verify --deep --strict "$VERIFY_DIR/Recordr.app"
hdiutil verify -quiet "$DMG"
(
  cd "$OUT"
  shasum -a 256 "$(basename "$ZIP")" "$(basename "$DMG")" > "SHA256SUMS-${ARCH}.txt"
)
cat > "$OUT/${BASE}.json" <<EOF
{"version":"$VERSION","build":$BUILD_NUMBER,"arch":"$ARCH","appArches":"$ACTUAL_ARCHES","signing":"ad-hoc","notarized":false}
EOF
rm -rf "$STAGE"
printf 'Gemaakt:\n%s\n%s\n' "$ZIP" "$DMG"
