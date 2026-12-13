#!/usr/bin/env bash
# Buildea la web a un dist aparte y recorre el Historial contra un Blockscout falso.
set -uo pipefail
cd "$(dirname "$0")/.."
WEB_PORT=8856
NODE_BIN="${NODE_BIN:-$(ls -d "$HOME"/.nvm/versions/node/v22.* | tail -1)/bin/node}"
NODE_DIR="$(dirname "$NODE_BIN")"
BUILD="${BUILD_DIR:-dist-historial-test}"
unset NODE_OPTIONS
cleanup() { [ -n "${WEB_PID:-}" ] && kill "$WEB_PID" 2>/dev/null; return 0; }
trap cleanup EXIT
if [ "${SKIP_BUILD:-0}" != "1" ]; then
  echo "✦ buildeando la web en ${BUILD}…"
  PATH="$NODE_DIR:$PATH" ./scripts/tailwind.sh >/dev/null
  PATH="$NODE_DIR:$PATH" PARCEL_WORKERS=0 npx parcel build src/dapp.html \
    --dist-dir "$BUILD" --public-url ./ --cache-dir .parcel-cache-historial-test > /tmp/build-historial.log 2>&1 || {
      echo "✗ falló el build — mirá /tmp/build-historial.log"; tail -20 /tmp/build-historial.log; exit 1; }
fi
python3 -m http.server "$WEB_PORT" --bind 127.0.0.1 --directory "$BUILD" > /tmp/web-historial.log 2>&1 &
WEB_PID=$!
sleep 1
BASE="http://127.0.0.1:${WEB_PORT}/dapp.html" "$NODE_BIN" tests/historial-ui.mjs
