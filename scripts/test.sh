#!/usr/bin/env bash
# Runs the engine's tests. Needs Node.js 20 or later, nothing else.
set -euo pipefail
cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/../engine"
exec node --test test/*.test.js
