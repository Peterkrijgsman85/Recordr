# Windows roadmap — uitgesteld tot ongeveer 0.9

De gedeelde renderer, IPC-contracten, opslag, 30-dagenretentie, lokale analyse en platformadapter blijven Windows-bewust. Er zijn echter bewust **geen Windows-buildjobs, releasejobs of NSIS-scripts** in de huidige actieve repository.

Reden: Windows kan nu niet goed genoeg door de gebruiker worden getest. Een niet-geteste installer zou een onbetrouwbare release suggereren.

Rond versie 0.9 zijn minimaal nodig:

1. vastgepinde en geverifieerde Windows-assets voor whisper.cpp en llama.cpp;
2. echte Windows 11-microfoon-, herstel- en disk-fulltests;
3. Windows GitHub Actions end-to-endtests;
4. een unsigned per-user NSIS-installer als eerste testdistributie;
5. expliciete documentatie van de onbekende-uitgeverwaarschuwing;
6. later optionele Microsoft-signing wanneer certificaten en testcapaciteit beschikbaar zijn.

Tot die mijlpaal produceert iedere tagrelease uitsluitend macOS-artefacten.
