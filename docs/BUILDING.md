# Building Recordr

## Vereisten

Repositorychecks:

- Node.js 22 LTS aanbevolen, minimaal Node 20;
- npm met `package-lock.json`.

macOS-builds:

- macOS;
- Bash, curl, ditto, hdiutil, codesign, iconutil, PlistBuddy en standaard Apple command-line tools.

## Centrale versie

`build/version.json` is de handmatige bron. `scripts/sync-version.cjs` werkt de afgeleide velden bij. `npm run check` faalt bij afwijkingen.

## Validatie

```bash
npm ci --ignore-scripts
npm test
npm run check
npm run quality
npm run audit:dependencies
```

## Lokale macOS-build

```bash
./scripts/install-macos.sh --build-only
./scripts/package-macos-release.sh arm64   # op Apple Silicon
# of
./scripts/package-macos-release.sh x64     # op Intel
```

De eerste stap maakt een ad-hoc signed `release/Recordr.app`; de tweede maakt de app-zip, DMG, metadata en architectuurspecifieke checksums.

## Pinned inputs

- Electron-versie staat vast in `scripts/install-macos.sh` en wordt gecontroleerd met de officiële SHA-256-lijst.
- whisper.cpp/llama.cpp en modellen worden na appstart uit vaste release/revisiebronnen geprovisiond en gecontroleerd.
- npm heeft geen runtime dependencies; de lockfile borgt de repositorytooling.

## Geen Developer ID

`codesign --sign -` gebruikt ad-hoc signing. Er is geen notarizationstap. CI verwacht daarom geen Apple secrets. Zie `RELEASING.md` voor Gatekeeper en gebruiksbeperkingen.

## Workflows

- `ci.yml`: Linux repository-, test-, quality- en dependencygates.
- `provisioning-macos.yml`: echte Apple Silicon whisper-provisioning-E2E.
- `build-macos.yml`: handmatige tijdelijke macOS-builds, geen GitHub Release.
- `release-macos.yml`: uitsluitend op een versie-tag; bouwt en publiceert een GitHub Release.

Er zijn geen Windowsjobs.
