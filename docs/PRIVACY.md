# Privacy and retention

Recordr processes audio and text locally. It does not send recordings or transcripts to a transcription or language-model API. The selected microphone device ID and human-readable label are stored locally as an app preference; they are not meeting content and are never uploaded.

## Mandatory 30-day retention

Recordings cannot be retained longer than 30 days. The app assigns `expiresAt` at creation and runs cleanup:

- before the library is returned at startup;
- before recordings are listed;
- every six hours while the app remains open.

Cleanup removes:

- the audio file;
- transcript and live-transcript artifacts;
- summary, decisions, actions and open questions;
- meeting memory and all other derived metadata;
- the library record itself.

Old orphan audio/transcript artifacts are also removed. Language and speech model files are application resources and are not meeting data, so they are not part of the 30-day recording lifecycle.

Manual deletion uses the same artifact cleanup path and is immediate. Speaker labels, assigned speaker names, manual edits, recovery journals and processing checkpoints are meeting data and share the same 30-day lifecycle. Operational diagnostics contain timestamps, platform/architecture and error codes only; they never include audio, transcript text or model prompts.
