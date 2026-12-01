# Third-party notices

Recordr itself is not open-source licensed; see `LICENSE`. The following downloaded or bundled components retain their own licenses.

## Electron 41.5.0

- Source: https://github.com/electron/electron
- License: MIT
- Copyright: Electron contributors and GitHub Inc.
- License copy: `licenses/MIT-Electron.txt`

Electron's distributed runtime also contains Chromium and other third-party notices inside its app resources.

## whisper.cpp command-line runtime

- Source: https://github.com/ggml-org/whisper.cpp
- Provisioning binary source currently used by Recordr: pinned macOS release assets from https://github.com/sjoerdteunisse/whisper.cpp/releases/tag/v1.0.0
- License: MIT
- Copyright: Georgi Gerganov and contributors
- License copy: `licenses/MIT-whisper.cpp.txt`

## Whisper GGML speech-recognition models

- Source: https://huggingface.co/ggerganov/whisper.cpp
- Pinned revision and file hashes: `electron/main.cjs`
- Repository license: MIT
- Purpose: local audio-to-text only

## llama.cpp b8145

- Source: https://github.com/ggml-org/llama.cpp
- License: MIT
- Copyright: llama.cpp contributors
- License copy: `licenses/MIT-llama.cpp.txt`

Recordr provisions the exact official Apple Silicon or Intel macOS archive from GitHub release metadata and verifies its published digest, size and architecture.

## Qwen3 GGUF language models

Profiles currently use pinned files from:

- Goed: https://huggingface.co/unsloth/Qwen3-0.6B-GGUF
- Beter: https://huggingface.co/lmstudio-community/Qwen3-1.7B-GGUF
- Best: https://huggingface.co/Qwen/Qwen3-4B-GGUF

- License: Apache License 2.0
- License copy: `licenses/Apache-2.0.txt`
- Exact revisions and SHA-256 hashes: `electron/main.cjs`
- Purpose: local meeting memory, summary, decisions, actions and open questions

Model files and runtimes contain no Recordr user data. Meeting data is never uploaded to these repositories; downloads are one-way application-resource downloads.
