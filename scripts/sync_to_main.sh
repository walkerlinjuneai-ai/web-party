#!/usr/bin/env bash
set -euo pipefail
CHAT_ROOT="/home/node/.openclaw/workspace-chat"
MAIN_ROOT="/home/node/.openclaw/workspace"
PROJECT="party-pool"
SRC="$CHAT_ROOT/projects/$PROJECT"
DST="$MAIN_ROOT/projects/$PROJECT"

mkdir -p "$DST"
# Sync task/architecture/review/docs to main (no code overwrite rules here)
cp -a "$SRC/task.md" "$DST/" 2>/dev/null || true
cp -a "$SRC/architecture.md" "$DST/" 2>/dev/null || true
cp -a "$SRC/review.md" "$DST/" 2>/dev/null || true
mkdir -p "$DST/docs"
cp -a "$SRC/docs/." "$DST/docs/" 2>/dev/null || true

echo "Synced to $DST"