#!/bin/bash
export PATH="/opt/homebrew/bin:/opt/homebrew/sbin:$PATH"
cd "$(dirname "$0")/.."
exec /opt/homebrew/bin/node /Users/gaomo/Desktop/github-projects/agent-marketplace/node_modules/.bin/next dev
