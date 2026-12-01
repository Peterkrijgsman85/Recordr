# Recordr 0.3.9 — build 12

## GitHub release engineering

- Eén centrale versiebron toegevoegd: `build/version.json`.
- Afgeleide versies in package-, renderer- en desktopbestanden worden gecontroleerd en gesynchroniseerd.
- Tagvalidatie vereist exact `v<version>`; een tag en bronversie kunnen niet stil afwijken.
- Nieuwe GitHub Actions-releaseworkflow voor tags `v*.*.*`.
- Release bouwt uitsluitend macOS: Apple Silicon en Intel.
- Iedere architectuur levert een zelfstandige `.app.zip` en een sleep-naar-Apps-DMG.
- Appbundels worden ad-hoc ondertekend; Developer ID, notarization en Apple-secrets zijn niet vereist.
- Architectuur, appversie, buildnummer en codesign-integriteit worden vóór packaging gecontroleerd.
- GitHub Release krijgt automatisch release notes, metadata en één gezamenlijke `SHA256SUMS.txt`.
- Release wordt alleen gepubliceerd nadat tests, repositorychecks, quality gate, dependency-audit en Apple Silicon provisioning-E2E zijn geslaagd.
- Losse macOS-buildworkflow is handmatig; alleen de tagworkflow maakt een GitHub Release.
- Windows-/NSIS-buildscripts en releasejobs zijn uit de actieve repository verwijderd en uitgesteld tot ongeveer 0.9.

## Repositorykwaliteit

- Releasepermissies beperkt tot `contents: write`; overige workflows blijven `contents: read`.
- Concurrency voorkomt dubbele publicatie van dezelfde tag.
- Artefactnamen bevatten versie, build, platform en architectuur.
- Gatekeeper-gedrag zonder Developer ID is expliciet gedocumenteerd.
- Reproduceerbaarheidsgrenzen, pinned downloads, checksums, caches, licenties en push-/release-instructies zijn bijgewerkt.

Alle Recordr-functionaliteit uit 0.3.8 blijft behouden.
