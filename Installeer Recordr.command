#!/bin/bash
set -Eeuo pipefail
cd "$(dirname "$0")"
./scripts/install-macos.sh --reinstall
printf '\nInstallatie voltooid. Je vindt Recordr voortaan in je persoonlijke Apps-map.\n'
printf 'Dit venster kan worden gesloten.\n'
