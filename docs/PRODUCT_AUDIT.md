# Product and codebase audit — updated for 0.3.9 build 12

## Completed in this release

### P0 — reliability and data safety

- Native process output is bounded; runaway stdout/stderr is killed without exhausting the Electron main process.
- LLM token output, prompt size and transcript block size are bounded.
- Long-meeting memory checkpoints are written after every processed block and reused after restart.
- Interrupted recordings are journaled and recovered as valid WAV files at next startup.
- Interrupted finalization resumes automatically.
- Preflight and periodic recording checks cover microphone permission, write access and free disk space.
- Processing errors become recoverable UI states rather than uncaught main-process exceptions.

### P0 — provisioning

- Runtime components and selected Goed/Beter/Best models are provisioned and verified in the background after startup.
- Recording remains available while provisioning runs; live/final processing waits for readiness.
- Progress, ready, retry and failure states use nontechnical language.

### P1 — product completeness

- Local speaker clustering labels transcript turns as Spreker 1/2/etc.
- Users can assign names to speakers afterward.
- Summary, decisions, actions and transcript can be edited locally.
- Expiry and local privacy information are visible.

### P1 — engineering quality

- Synthetic non-personal test audio added.
- Fixed Dutch quality set and thresholds added for WER, factual recall, hallucination rate, chunking speed and heap growth.
- CI includes tests, project/secret checks, quality regression and dependency audit.
- macOS remains an ad-hoc signed build requiring no Apple Developer account.
- Unsigned per-user NSIS structure is documented for a future Windows test build.
- Automatic updates are deliberately excluded.

## Remaining priorities

### P0 before broad external testing

1. **True production diarization** — current local acoustic clustering is intentionally lightweight. Benchmark a dedicated local speaker-embedding/diarization runtime against Dutch multi-speaker rooms, cross-talk and distant microphones.
2. **Real speech corpus in controlled storage** — synthetic audio validates mechanics but not Dutch ASR quality. Create consented, de-identified, access-controlled test recordings outside the public repository and publish only aggregate metrics.
3. **End-to-end crash/fault injection on macOS** — automate power-loss, disk-full, killed native process, corrupted model and network interruption scenarios on real Apple Silicon CI or a dedicated runner.

### P1 before beta

4. **Native audio worklet** — replace deprecated `ScriptProcessorNode` with `AudioWorklet` to reduce dropouts and main-renderer scheduling sensitivity.
5. **Processing worker boundary** — move orchestration and checkpoint writes from Electron main into a dedicated utility process with a small IPC protocol; native inference is already isolated, but orchestration can be isolated further.
6. **Resource scheduling** — pause or reduce live LLM work when the Mac is on battery, thermally constrained or memory pressured, without exposing technical settings.
7. **Editing audit UX** — visually mark manually edited fields and offer local undo/history until the 30-day deletion point.
8. **Accessibility/localization audit** — keyboard-only flow, VoiceOver labels, reduced motion and contrast checks.

### P2 before 1.0

9. **Signed/notarized distribution** — optional once an Apple Developer account is available; retain the current no-account path for internal testing.
10. **Automatic updates** — explicitly deferred by product decision.
11. **Windows implementation** — pin Windows runtimes, add provisioning, microphone tests, CI and unsigned NSIS test releases; later add signing if available.
12. **Observability without content** — local-only operational diagnostics with timings and error codes, never transcript/audio content, plus an explicit export action.

## Input and readiness follow-up in 0.3.7

- The home recording card no longer contains a nonfunctional overflow button.
- Physical audio inputs are enumerated, selected, tested, persisted and requested with an exact device constraint.
- Device removal is handled explicitly and never silently swaps an active recording.
- Manual language selection is removed; local automatic detection uses Dutch only when confidence is insufficient.
- Background preparation now exposes four user-facing stages on the home and recording screens.

## Provisioning follow-up in 0.3.8

- Speech runtime installation is now atomic and manifest-based.
- The installed executable is resolved from the real archive layout rather than a guessed filename.
- Readiness requires successful `--help` execution from the final installed path.
- Persistent phase-specific logs can be revealed from the UI.
- Apple Silicon release CI includes an empty-cache real-binary E2E with verified model and synthetic WAV.

## Release engineering follow-up in 0.3.9

- A single version source, tag validation and derived-version checks prevent mismatched releases.
- The tag workflow publishes only macOS arm64/x64 app zips and DMGs with checksums and generated notes.
- Release permissions are least-privilege: only the publish job can write repository contents.
- Developer ID signing/notarization is intentionally absent and Gatekeeper behavior is documented.
- Windows/NSIS release automation is removed until the product reaches roughly 0.9 and can be properly tested.
