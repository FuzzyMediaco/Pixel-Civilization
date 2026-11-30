#!/bin/bash
# Build a local test copy of the game for the sculpt checks, without leaving any change in the source.
# Adds two switches to the page address: ?godtest (God mode, clear noon) and ?realtest (Real mode, clear noon).
# Run from the repo root: bash scripts/sculpt-check/testbuild.sh [port]   (default port 4303)
set -e
cd "$(git rev-parse --show-toplevel)"
PORT=${1:-4303}
mkdir -p .sculpt-check
cp src/App.tsx .sculpt-check/App.tsx.bak
trap 'cp .sculpt-check/App.tsx.bak src/App.tsx' EXIT
L=$(grep -n "const \[gameState, setGameState\] = useState<GameState>(() => unlockSky(initialIsland.city));" src/App.tsx | cut -d: -f1)
[ -n "$L" ] || { echo "Could not find the line that creates the starting city in src/App.tsx"; exit 1; }
sed -i "${L}s/.*/  const [gameState, setGameState] = useState<GameState>(() => { const c = unlockSky(initialIsland.city); if (location.search.includes(\"godtest\")) { c.mode = \"god\"; } if (location.search.includes(\"test\")) { c.timeOfDay = 11; c.timeLocked = true; c.weather = \"clear\"; c.weatherLocked = true; } return c; });/" src/App.tsx
npx vite build --outDir .sculpt-check/dist > .sculpt-check/build.log 2>&1
pgrep -f "http.server $PORT" >/dev/null || (nohup python3 -m http.server "$PORT" --directory .sculpt-check/dist >/dev/null 2>&1 &)
echo "Test build ready at http://127.0.0.1:$PORT/?noopening&notutorial&godtest"
