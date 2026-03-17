#!/usr/bin/env bash
set -euo pipefail
CHAT_ROOT="/home/node/.openclaw/workspace-chat"
MAIN_ROOT="/home/node/.openclaw/workspace"
PROJECT="party-pool"
SRC="$MAIN_ROOT/projects/$PROJECT"
DST="$CHAT_ROOT/projects/$PROJECT"

mkdir -p "$DST/implementation"
# Sync implementation (code) back to shared
if [ -d "$SRC/implementation" ]; then
  cp -a "$SRC/implementation/." "$DST/implementation/" 2>/dev/null || true
fi

echo "Synced implementation back to $DST"