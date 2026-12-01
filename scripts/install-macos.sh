#!/bin/bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
IFS=$'\t' read -r APP_VERSION APP_BUILD < <("$ROOT_DIR/scripts/read-version.sh")
ELECTRON_VERSION="41.5.0"
APP_NAME="Recordr"
BUNDLE_ID="nl.recordr.app"
INSTALL_DIR="${HOME}/Applications"
TARGET_APP="${INSTALL_DIR}/${APP_NAME}.app"
CACHE_DIR="${HOME}/Library/Caches/Recordr/electron-${ELECTRON_VERSION}"
LOG_DIR="${HOME}/Library/Logs/Recordr"
LOG_FILE="${LOG_DIR}/install-${APP_VERSION}-build${APP_BUILD}.log"
BUILD_ONLY=false
LAUNCH=true

fail() {
  printf '\n[%s] FOUT: %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$1" >>"$LOG_FILE" 2>/dev/null || true
  printf '\nRecordr kon niet worden geïnstalleerd.\n%s\nDiagnose: %s\n' "$1" "$LOG_FILE" >&2
  if command -v osascript >/dev/null 2>&1; then
    osascript -e "display alert \"Installatie van Recordr mislukt\" message \"${1//\"/\\\"}\\n\\nDiagnosebestand: ${LOG_FILE//\"/\\\"}\" as critical" >/dev/null 2>&1 || true
  fi
  exit 1
}

log() { printf '[%s] %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$*" | tee -a "$LOG_FILE"; }

download_with_diagnosis() {
  local label="$1" url="$2" output="$3" error_file="$WORK_DIR/curl-error.log" status
  rm -f "$error_file" "${output}.download"
  log "Download start: $label | $url"
  status="$(curl --location --retry 3 --retry-all-errors --connect-timeout 20 --max-time 1800 \
    --silent --show-error --write-out '%{http_code}' --output "${output}.download" "$url" 2>"$error_file" || true)"
  log "Download resultaat: $label | HTTP ${status:-geen} | $(tail -c 600 "$error_file" 2>/dev/null || true)"
  if [[ "$status" =~ ^2[0-9][0-9]$ && -s "${output}.download" ]]; then mv "${output}.download" "$output"; return 0; fi
  rm -f "${output}.download"
  return 1
}

for arg in "$@"; do
  case "$arg" in
    --build-only) BUILD_ONLY=true; LAUNCH=false ;;
    --no-launch) LAUNCH=false ;;
    --reinstall) ;;
    *) fail "Onbekende optie: $arg" ;;
  esac
done

mkdir -p "$LOG_DIR" && : >"$LOG_FILE"
[[ "$(uname -s)" == "Darwin" ]] || fail "Deze installer is bedoeld voor macOS."
for tool in curl ditto shasum xattr codesign /usr/libexec/PlistBuddy sips iconutil osascript file tar; do
  command -v "$tool" >/dev/null 2>&1 || fail "macOS-onderdeel ontbreekt: $tool"
done

MACHINE_ARCH="$(uname -m)"
APPLE_SILICON="$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)"
ARCH="$("$ROOT_DIR/scripts/detect-macos-arch.sh" "$MACHINE_ARCH" "$APPLE_SILICON" || true)"
case "$ARCH" in
  arm64) ;;
  x64) ;;
  *) fail "Deze Mac-architectuur wordt nog niet ondersteund: ${MACHINE_ARCH} (Apple Silicon-indicator ${APPLE_SILICON})" ;;
esac

ASSET="electron-v${ELECTRON_VERSION}-darwin-${ARCH}.zip"
BASE_URL="https://github.com/electron/electron/releases/download/v${ELECTRON_VERSION}"
ZIP_PATH="${CACHE_DIR}/${ASSET}"
SHASUMS_PATH="${CACHE_DIR}/SHASUMS256.txt"
WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/recordr-build.XXXXXX")"
trap 'rm -rf "$WORK_DIR"' EXIT

mkdir -p "$CACHE_DIR"

log "Recordr ${APP_VERSION} build ${APP_BUILD}; uname=${MACHINE_ARCH}; hw.optional.arm64=${APPLE_SILICON}; gekozen runtime=${ARCH}"
log "macOS $(sw_vers -productVersion 2>/dev/null || echo onbekend); curl $(curl --version | head -1)"
echo "Geen npm, Node.js of package-installatie nodig. Diagnose: $LOG_FILE"

if [[ ! -f "$ZIP_PATH" ]]; then
  echo "Electron-runtime downloaden (eenmalig, circa 115 MB)…"
  curl --fail --location --retry 3 --connect-timeout 20 --progress-bar \
    "${BASE_URL}/${ASSET}" --output "${ZIP_PATH}.download" || fail "Download van de officiële Electron-runtime is mislukt. Controleer de internetverbinding."
  mv "${ZIP_PATH}.download" "$ZIP_PATH"
fi

if [[ ! -f "$SHASUMS_PATH" ]]; then
  curl --fail --location --retry 3 --silent --show-error \
    "${BASE_URL}/SHASUMS256.txt" --output "$SHASUMS_PATH" || fail "De controlelijst voor de Electron-download kon niet worden opgehaald."
fi

EXPECTED="$(awk -v asset="$ASSET" '$2 == "*" asset || $2 == asset { print $1; exit }' "$SHASUMS_PATH")"
if [[ -z "$EXPECTED" ]]; then
  EXPECTED="$(grep -F "$ASSET" "$SHASUMS_PATH" | head -1 | awk '{print $1}')"
fi
[[ -n "$EXPECTED" ]] || fail "De gedownloade Electron-versie kon niet worden geverifieerd."
ACTUAL="$(shasum -a 256 "$ZIP_PATH" | awk '{print $1}')"
if [[ "$ACTUAL" != "$EXPECTED" ]]; then
  rm -f "$ZIP_PATH"
  fail "De downloadcontrole is mislukt. Het ongeldige bestand is verwijderd; start de installer opnieuw."
fi

log "Electron-runtime geverifieerd. Transcriptie- en taalcomponenten worden na de eerste appstart op de achtergrond voorbereid."

echo "Download geverifieerd. App samenstellen…"
ditto -x -k "$ZIP_PATH" "$WORK_DIR/runtime"
[[ -d "$WORK_DIR/runtime/Electron.app" ]] || fail "De Electron-runtime bevat geen geldige macOS-app."
BUILD_APP="$WORK_DIR/${APP_NAME}.app"
ditto "$WORK_DIR/runtime/Electron.app" "$BUILD_APP"

APP_RESOURCES="$BUILD_APP/Contents/Resources"
APP_SOURCE="$APP_RESOURCES/app"
rm -rf "$APP_SOURCE"
mkdir -p "$APP_SOURCE"
cp "$ROOT_DIR/index.html" "$ROOT_DIR/package.json" "$APP_SOURCE/"
ditto "$ROOT_DIR/renderer" "$APP_SOURCE/renderer"
ditto "$ROOT_DIR/electron" "$APP_SOURCE/electron"
cp "$ROOT_DIR/LICENSE" "$ROOT_DIR/THIRD_PARTY_NOTICES.md" "$APP_SOURCE/"
ditto "$ROOT_DIR/licenses" "$APP_SOURCE/licenses"

ICONSET="$WORK_DIR/Recordr.iconset"
mkdir -p "$ICONSET"
for spec in "16 icon_16x16.png" "32 icon_16x16@2x.png" "32 icon_32x32.png" "64 icon_32x32@2x.png" "128 icon_128x128.png" "256 icon_128x128@2x.png" "256 icon_256x256.png" "512 icon_256x256@2x.png" "512 icon_512x512.png" "1024 icon_512x512@2x.png"; do
  size="${spec%% *}"; name="${spec#* }"
  sips -z "$size" "$size" "$ROOT_DIR/build/icon.png" --out "$ICONSET/$name" >/dev/null
 done
iconutil -c icns "$ICONSET" -o "$APP_RESOURCES/Recordr.icns"

PLIST="$BUILD_APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleName $APP_NAME" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName $APP_NAME" "$PLIST" 2>/dev/null || /usr/libexec/PlistBuddy -c "Add :CFBundleDisplayName string $APP_NAME" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier $BUNDLE_ID" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $APP_VERSION" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $APP_BUILD" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleIconFile Recordr.icns" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :NSMicrophoneUsageDescription string Recordr gebruikt de microfoon om vergaderingen lokaal op te nemen en te transcriberen." "$PLIST" 2>/dev/null || /usr/libexec/PlistBuddy -c "Set :NSMicrophoneUsageDescription Recordr gebruikt de microfoon om vergaderingen lokaal op te nemen en te transcriberen." "$PLIST"
/usr/libexec/PlistBuddy -c "Add :NSDocumentsFolderUsageDescription string Recordr gebruikt deze toegang alleen wanneer je notulen exporteert." "$PLIST" 2>/dev/null || true

# Verwijder het bestaande Electron-ontwikkelcertificaat en teken de lokaal gebouwde app ad hoc.
xattr -cr "$BUILD_APP"
codesign --remove-signature "$BUILD_APP" >/dev/null 2>&1 || true
codesign --force --deep --sign - --entitlements "$ROOT_DIR/build/entitlements.mac.plist" "$BUILD_APP" >/dev/null || fail "macOS kon de lokaal gebouwde app niet ondertekenen."
codesign --verify --deep --strict "$BUILD_APP" >/dev/null || fail "De ondertekening van Recordr kon niet worden geverifieerd."

if $BUILD_ONLY; then
  OUTPUT_DIR="$ROOT_DIR/release"
  mkdir -p "$OUTPUT_DIR"
  rm -rf "$OUTPUT_DIR/${APP_NAME}.app"
  ditto "$BUILD_APP" "$OUTPUT_DIR/${APP_NAME}.app"
  echo "Gereed: $OUTPUT_DIR/${APP_NAME}.app"
  exit 0
fi

mkdir -p "$INSTALL_DIR"
osascript -e 'tell application "Recordr" to quit' >/dev/null 2>&1 || true
sleep 1
rm -rf "$TARGET_APP"
ditto "$BUILD_APP" "$TARGET_APP"
xattr -cr "$TARGET_APP"
codesign --verify --deep --strict "$TARGET_APP" >/dev/null || fail "De geïnstalleerde app is beschadigd geraakt."

echo "Recordr is geïnstalleerd in: $TARGET_APP"
if $LAUNCH; then
  open "$TARGET_APP"
fi
