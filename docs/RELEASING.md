# GitHub releases

## Scope

Tot ongeveer versie 0.9 publiceert Recordr alleen macOS-releases. Windows-, NSIS- en Microsoft-signingjobs zijn afwezig. De gedeelde Windows-platformarchitectuur blijft bestaan, maar er worden geen Windowsartefacten gemaakt.

## Centrale versiebron

`build/version.json` is de enige handmatig te wijzigen versiebron:

```json
{
  "version": "0.3.9",
  "build": 12,
  "channel": "development"
}
```

Na een wijziging:

```bash
node scripts/sync-version.cjs
npm test
npm run check
```

Gebruik tijdens de 0.x-fase kleine puntreleases en verhoog het buildnummer bij iedere verspreide build.

## Een release starten

1. Werk `build/version.json` bij.
2. Voer `node scripts/sync-version.cjs` uit.
3. Voeg bovenaan `CHANGELOG.md` exact toe:

   ```text
   # Recordr <version> — build <build>
   ```

4. Commit en push naar `main`.
5. Wacht tot CI groen is.
6. Maak en push exact de tag uit de versiebron:

   ```bash
   VERSION="$(node scripts/version.cjs version)"
   git tag -a "v${VERSION}" -m "Recordr ${VERSION}"
   git push origin "v${VERSION}"
   ```

De workflow `.github/workflows/release-macos.yml` valideert de tag en maakt daarna automatisch de GitHub Release.

## Releaseartefacten

Per architectuur:

- `Recordr-<version>-build<build>-macos-arm64.app.zip`
- `Recordr-<version>-build<build>-macos-arm64.dmg`
- `Recordr-<version>-build<build>-macos-arm64.json`
- overeenkomstige `macos-x64`-bestanden
- gezamenlijke `SHA256SUMS.txt`

De `.app.zip` bevat de zelfstandige app. De DMG bevat `Recordr.app` en een link naar `/Applications`.

## Signing, notarization en Gatekeeper

Er is geen Apple Developer-account. De build gebruikt daarom alleen ad-hoc signing:

```bash
codesign --force --deep --sign - ... Recordr.app
```

De app is **niet genotariseerd** en heeft geen Developer ID. Gevolgen:

- Gatekeeper kan “Apple kan niet controleren op schadelijke software” of “onbekende ontwikkelaar” tonen.
- De eerste start gebeurt via Finder: rechtermuisknop op Recordr → **Open** → nogmaals **Open**.
- Gebruikers moeten `SHA256SUMS.txt` controleren.
- Ad-hoc signing bewijst bundelintegriteit na de build, maar niet de identiteit van de uitgever.
- Gebruik deze distributie voor gecontroleerde testgroepen, niet als brede publieke 1.0-distributie.

## GitHub-permissies en secrets

De releasejob gebruikt uitsluitend de ingebouwde `GITHUB_TOKEN` met:

```yaml
permissions:
  contents: write
```

Er zijn geen Apple-, notarization-, Microsoft- of cloud-AI-secrets nodig. Repository-/organisatiebeleid moet GitHub Actions toestaan releases te schrijven. Andere workflows gebruiken alleen `contents: read`.

## Caches en reproduceerbaarheid

- npm-cache bevat geen runtime dependencies; `npm ci --ignore-scripts` is deterministisch via `package-lock.json`.
- Electron is vastgepind en wordt tegen de officiële checksumlijst gecontroleerd.
- Lokale AI-runtimes/modellen worden na appstart uit vaste releases/revisies gehaald en geverifieerd.
- GitHub Actions-runners en action majors kunnen in de tijd wijzigen; dit is geen byte-identieke reproducibilitygarantie.
- DMG, zip, ad-hoc signatures en archieftimestamps zijn niet gegarandeerd byte-identiek.
- De release legt daarom commit/tag, versie/build, architectuurmetadata en SHA-256 van alle artefacten vast.

## Handmatige testbuild

`.github/workflows/build-macos.yml` kan handmatig worden gestart. Deze workflow uploadt tijdelijke Actions-artefacten maar maakt geen GitHub Release.
