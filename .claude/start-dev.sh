#!/bin/bash
# Portable dev-server launcher. Keeps Homebrew on PATH for environments
# where it isn't inherited (e.g. some IDE-launched debug sessions).
export PATH="/opt/homebrew/bin:/opt/homebrew/sbin:$PATH"
cd "$(dirname "$0")/.."
exec npx --no-install next dev
