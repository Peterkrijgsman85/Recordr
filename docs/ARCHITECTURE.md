# Recordr architecture

## Boundaries

- `renderer/app.js`, `renderer/styles.css`, `index.html`: renderer and user experience. No direct filesystem access.
- `electron/preload.cjs`: narrow, explicit IPC API.
- `electron/main.cjs`: desktop orchestration and IPC registration.
- `electron/platform/`: OS adapters. macOS permissions/window effects live here; the Windows adapter is already present.
- `electron/services/`: platform-neutral data lifecycle services, including mandatory retention.
- `scripts/`: reproducible packaging and validation scripts.

## Local processing pipeline

1. The renderer captures mono PCM and streams it to the main process.
2. whisper.cpp produces provisional and confirmed transcript segments.
3. A local llama.cpp runtime updates a bounded meeting memory with a local GGUF language model.
4. After Stop, the full audio is transcribed again.
5. Long transcripts are reduced hierarchically into a bounded memory.
6. The local language model produces final summary, decisions, actions and open questions as structured JSON.
7. Results are persisted in the recording metadata and expire with the recording.

The rule-based extractor remains only as a clearly marked resilience fallback. A successful normal result stores `analysisEngine: "local-llm"`.

## Long meetings

Live transcription operates on overlapping recent audio. Confirmed segments are retained in the main process, while the renderer displays only recent lines. Meeting memory is bounded and updated periodically. Final consolidation works block-by-block, so context does not grow linearly with meeting duration.

## Cross-platform direction

Shared recording metadata, retention, analysis and IPC contracts are platform-neutral. `electron/platform/index.cjs` chooses the adapter. Windows packaging still needs a signed installer and pinned Windows whisper.cpp/llama.cpp binaries; this does not require redesigning the renderer or data model.

## Data model

Every recording has `createdAt` and `expiresAt`. Audio, transcript artifacts, summary, decisions, actions, open questions and meeting memory share the same recording ID and lifecycle. The retention service removes all of them after 30 days.

## Runtime provisioning

The small macOS installer contains the app shell and pinned Electron runtime. After startup, a background provisioning state machine downloads exact whisper.cpp and llama.cpp architecture assets plus the selected Goed/Beter/Best models, verifies digest and architecture, and exposes only checking/downloading/ready/error states. Recording can start while provisioning runs; processing waits for readiness. Provisioning is retriable and changing quality schedules the newly selected profile.

## Failure isolation and recovery

Native inference runs in child processes with bounded pipes, timeouts and hard output limits. Long transcripts are streamed through bounded blocks and checkpointed after each block. Active recordings have journals; interrupted WAV files are repaired and restored at startup. Processing states and checkpoints allow finalization to resume after an unexpected exit.

## Input and language selection

The renderer enumerates `audioinput` devices after microphone consent, persists only the selected device ID/label, requests that device with an exact media constraint, and verifies the active track settings. Device changes are monitored; Recordr never silently swaps microphones during an active recording.

Language is not a user setting. The first local Whisper window runs with automatic detection. A bounded parser accepts a detection at or above the confidence threshold; otherwise the window is rerun locally with Dutch. The resolved language is reused for subsequent live windows and stored with the meeting.

## Atomic speech runtime installation

Speech provisioning uses `electron/services/whisper-runtime.cjs`. It downloads to a temporary archive, verifies SHA-256, extracts to a unique staging directory, resolves executable names/symlinks, validates permissions and Mach-O architecture, launches `--help`, writes `runtime.json`, atomically swaps staging into `Components/transcription`, and launches again from the final path. Readiness is derived only from this manifest and successful final launch, never from a guessed filename or the existence of a directory.

Provisioning events are written as privacy-safe JSON lines to the Diagnostics directory. The UI maps exact phases to understandable Dutch labels and can reveal the log in Finder.
