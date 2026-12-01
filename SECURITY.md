# Security policy

Meld kwetsbaarheden niet in een publieke issue wanneer audio, transcripties, lokale paden, provisioningintegriteit of releaseketen betrokken kunnen zijn. Gebruik GitHub Private Vulnerability Reporting of neem rechtstreeks contact op met de repository-eigenaar.

## Ondersteunde lijn

De actieve ontwikkellijn is `0.3.x`. Securityfixes gebruiken een kleine puntrelease en een oplopend buildnummer.

## Nooit committen

- opnames, transcripties, samenvattingen of speakerdata;
- GGUF/GGML-modellen en gedownloade runtimes;
- Apple-/Microsoftcertificaten of provisioningprofielen;
- tokens, secrets, `.env` of persoonlijke diagnostiek;
- `node_modules`, `.app`, DMG en lokale caches.

## GitHub Actions

CI/buildworkflows hebben `contents: read`. Alleen de publishjob van een versie-tag heeft tijdelijk `contents: write` via de ingebouwde `GITHUB_TOKEN`. De release gebruikt geen Apple-, notarization-, Microsoft- of cloud-AI-secrets.

## Release-integriteit

Controleer bij testreleases altijd `SHA256SUMS.txt`. Ad-hoc signing controleert bundelintegriteit, maar bewijst geen uitgeversidentiteit en vervangt geen notarization.
