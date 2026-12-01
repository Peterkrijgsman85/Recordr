# Local processing profiles

The user sees only **Goed**, **Beter** and **Best**. Each profile selects two different local model types.

## Why the earlier numbers were 75 / 142 / 466 MB

Those are the approximate disk sizes of the multilingual Whisper `tiny`, `base` and `small` speech-to-text files used by whisper.cpp. Their only job is **audio → transcript**. They are not general language models and cannot by themselves produce high-quality meeting summaries or reason reliably about decisions and actions.

## Audit of the previous implementation

Up to and including 0.3.3, only Whisper was a learned model. The live notes and final fields were produced by deterministic keyword rules. That could recognize obvious phrases, but it was not a volwaardig local LLM and could not deliver the previously discussed multi-gigabyte language-model quality.

## Why the complete profiles are now larger

From 0.3.4 onward, a full profile combines speech recognition with a separate quantized local language model for **transcript → meeting understanding**. From 0.3.6 onward, runtimes and models are prepared and verified in the background immediately after startup rather than waiting for the first recording:

| Profile | Speech-to-text | Language processing | Approx. total download |
|---|---:|---:|---:|
| Goed | 75 MB | 382 MB | 0.5 GB |
| Beter | 142 MB | 1.28 GB | 1.4 GB |
| Best | 466 MB | 2.5 GB | 3.0 GB |

The earlier discussion of several-gigabyte local models referred to this second category. The current implementation now includes it.

## Responsibilities

- whisper.cpp: provisional/final transcript and timestamps.
- llama.cpp + local GGUF model: live meeting memory, final summary, decisions, action items and open questions.
- Deterministic fallback: only used if local language inference fails; the saved result is marked with `analysisEngine: "rules-fallback"` and the UI shows a warning.

## Reproducibility and integrity

Runtime releases, model repository revisions and file hashes are pinned in source. Downloads are verified before use. Model files are never committed to Git and contain no user data.
