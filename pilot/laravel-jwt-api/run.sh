#!/usr/bin/env bash
# Runs the pilot port with a headless Claude Code session and records its token usage in result.json.
set -euo pipefail
cd "$(dirname "$0")"
date -u +%FT%TZ > started_at
claude -p "$(cat PROMPT.md)" --model claude-opus-5-5 --permission-mode acceptEdits \
  --allowedTools "Bash" "Read" "Write" "Edit" "Glob" "Grep" \
  --max-budget-usd 80 --output-format json > result.json 2> stderr.log
date -u +%FT%TZ > finished_at
