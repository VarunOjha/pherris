#!/usr/bin/env bash
# Runs cargo for the pilot's Rust app inside Docker (no host Rust). Usage: ./cargo.sh build --release | test | ...
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
exec docker run --rm -u 1000:1000 -v "$here/rust:/app" -w /app \
  -v pherris_cargo-home:/cargo-home -v pherris_pilot_target:/target \
  -e CARGO_HOME=/cargo-home -e CARGO_TARGET_DIR=/target pherris-rust:latest cargo "$@"
