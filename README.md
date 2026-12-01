# Recordr 0.3.9 (build 12)

Privacy-first lokale meetingrecorder voor macOS met fysieke microfoonselectie, automatische taalherkenning, live transcript/notities, lokale LLM-consolidatie, herstel, bewerking en verplichte verwijdering na 30 dagen.

## Repositorystatus

- macOS is het enige actieve releaseplatform.
- Apple Silicon en Intel worden waar mogelijk afzonderlijk gebouwd.
- Windows/NSIS is bewust uitgesteld tot ongeveer versie 0.9.
- Geen automatische updates.
- Geen cloudtranscriptie of cloud-LLM.
- Geen runtime npm-dependencies.
- Geen Apple Developer-account of signingsecrets vereist.

## Lokale ontwikkeling

```bash
npm ci --ignore-scripts
npm test
npm run check
npm run quality
npm run audit:dependencies
```

macOS-app lokaal bouwen:

```bash
npm run build:mac
```

De app verschijnt in `release/Recordr.app`. Voor directe installatie vanuit de bronmap kan op macOS ook **Installeer Recordr.command** worden gebruikt.

## Naar GitHub pushen

Maak bij voorkeur eerst een **private** lege GitHub-repository zonder automatisch gegenereerde README of licentie. Voer daarna vanuit de Recordr-map uit:

```bash
git init
git add .
git commit -m "Initial Recordr repository"
git branch -M main
git remote add origin git@github.com:<eigenaar>/<repository>.git
git push -u origin main
```

Met HTTPS:

```bash
git remote add origin https://github.com/<eigenaar>/<repository>.git
```

Controleer vóór de eerste push:

```bash
npm run check
npm test
git status --short
git ls-files | grep -E '\.(gguf|bin|dmg)$|(^|/)Recordings/|(^|/)Transcripts/' && exit 1 || true
```

De repository hoort geen opnames, transcripties, modellen, secrets, certificaten, `.env`, `node_modules`, apps of DMG’s te bevatten.

## Release maken met een Git-tag

De centrale versiebron is `build/version.json`. Voor een volgende release:

1. Pas `version` en `build` aan.
2. Synchroniseer afgeleide velden:

   ```bash
   node scripts/sync-version.cjs
   ```

3. Voeg bovenaan `CHANGELOG.md` release notes toe.
4. Test en push:

   ```bash
   npm test
   npm run check
   npm run quality
   git add .
   git commit -m "Prepare Recordr $(node scripts/version.cjs version)"
   git push origin main
   ```

5. Tag en push:

   ```bash
   VERSION="$(node scripts/version.cjs version)"
   git tag -a "v${VERSION}" -m "Recordr ${VERSION}"
   git push origin "v${VERSION}"
   ```

`.github/workflows/release-macos.yml` valideert vervolgens de tag, draait alle gates, bouwt arm64 en x64, maakt `.app.zip` en `.dmg`, berekent SHA-256-checksums en maakt automatisch een GitHub Release met notities uit `CHANGELOG.md`.

## macOS-artefacten

Een release bevat:

- `Recordr-<versie>-build<build>-macos-arm64.app.zip`
- `Recordr-<versie>-build<build>-macos-arm64.dmg`
- overeenkomstige `macos-x64`-bestanden
- architectuurmetadata (`.json`)
- `SHA256SUMS.txt`

## Gatekeeper zonder Apple Developer-account

Recordr wordt ad-hoc ondertekend, maar niet met Developer ID en niet genotariseerd. Bij eerste opening kan macOS daarom een waarschuwing tonen.

Gebruik:

1. controleer `SHA256SUMS.txt`;
2. open de DMG en sleep Recordr naar Apps;
3. klik in Finder met rechts op Recordr;
4. kies **Open**;
5. bevestig nogmaals **Open**.

Ad-hoc signing controleert bundelintegriteit, maar bewijst geen uitgeversidentiteit. Zie [docs/RELEASING.md](docs/RELEASING.md).

## Documentatie

- [Architectuur](docs/ARCHITECTURE.md)
- [Bouwen](docs/BUILDING.md)
- [Releases](docs/RELEASING.md)
- [Lokale modellen](docs/MODELS.md)
- [Privacy en retentie](docs/PRIVACY.md)
- [Productaudit](docs/PRODUCT_AUDIT.md)
- [Windows-roadmap](docs/WINDOWS.md)
- [Security](SECURITY.md)
- [Bijdragen](CONTRIBUTING.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

## Licentie

Recordr zelf is momenteel private evaluation software en `UNLICENSED`; zie `LICENSE`. Derdepartijcomponenten behouden hun eigen licenties; zie `THIRD_PARTY_NOTICES.md`.
