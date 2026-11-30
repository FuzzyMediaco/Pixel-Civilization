#!/bin/bash
# Build a local test copy of the game for the sculpt checks, without leaving any change in the source.
# Adds two switches to the page address: ?godtest (God mode, clear noon) and ?realtest (Real mode, clear noon).
# Run from the repo root: bash scripts/sculpt-check/testbuild.sh [port] [--build-only]
set -eu
cd "$(git rev-parse --show-toplevel)"
PORT=${1:-4303}
mkdir -p .sculpt-check
if ! npx vite build --config scripts/sculpt-check/vite.config.mjs --outDir .sculpt-check/dist > .sculpt-check/build.log 2>&1; then
  cat .sculpt-check/build.log >&2
  exit 1
fi
if [ "${2:-}" != "--build-only" ]; then
  nohup python3 -m http.server "$PORT" --bind 127.0.0.1 --directory .sculpt-check/dist > .sculpt-check/server.log 2>&1 &
  server=$!
  for _ in {1..50}; do
    if curl --fail --silent "http://127.0.0.1:$PORT/" >/dev/null; then
      if ! kill -0 "$server" 2>/dev/null; then cat .sculpt-check/server.log >&2; exit 1; fi
      echo "Test build ready at http://127.0.0.1:$PORT/?noopening&notutorial&godtest"
      exit 0
    fi
    sleep 0.1
  done
  cat .sculpt-check/server.log >&2
  exit 1
fi
echo "Built .sculpt-check/dist. Serve it on loopback to run the checks."
