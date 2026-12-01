# Contributing

1. Maak een gerichte branch vanaf `main`.
2. Voer vóór een pull request uit:

   ```bash
   npm ci --ignore-scripts
   npm test
   npm run check
   npm run quality
   npm run audit:dependencies
   ```

3. Houd renderer-code vrij van Node.js-toegang; desktoptoegang loopt via de beperkte preloadbridge.
4. Plaats OS-specifiek gedrag in `electron/platform/` en gedeelde levenscycluslogica in `electron/services/`.
5. Commit nooit opnames, transcripties, modellen, credentials, certificaten, `.env`, caches of gebouwde apps.
6. Houd gebruikerskeuzes beperkt tot Goed/Beter/Best; verberg technische modelinstellingen.
7. Wijzig versies uitsluitend in `build/version.json` en voer daarna `npm run version:sync` uit.
8. Gebruik tijdens 0.x kleine puntreleases en een oplopend buildnummer.
9. Een wijziging aan downloads vereist een vaste versie/revisie, digestcontrole, bijgewerkte third-party notices en een verificatietest.
10. Voeg geen Windows-buildjob of NSIS-installer toe vóór de afgesproken Windows-mijlpaal rond versie 0.9.
11. Voeg geen automatische updater toe zonder afzonderlijk product- en securitybesluit.

Release-instructies staan in `docs/RELEASING.md`.
