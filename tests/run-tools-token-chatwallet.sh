#!/usr/bin/env bash
# /tools/token firmado con ChatWallet: billetera real + herramienta + XMTP producción + anvil.
set -uo pipefail
cd "$(dirname "$0")/.."
NODE_BIN="${NODE_BIN:-$(ls -d "$HOME"/.nvm/versions/node/v22*/bin | tail -1)}"
export PATH="$NODE_BIN:$PATH"; unset NODE_OPTIONS
BUILD="${BUILD_DIR:-dist-token-test}"
trap 'kill ${WEB_PID:-} ${ANVIL_PID:-} 2>/dev/null' EXIT
if [ "${SKIP_BUILD:-0}" != "1" ]; then
  rm -rf "$BUILD" .parcel-cache-token-test
  COLUMNS=120 LINES=40 npx parcel build src/dapp.html --dist-dir "$BUILD" --public-url ./ --cache-dir .parcel-cache-token-test > /tmp/build-token.log 2>&1 || { tail -20 /tmp/build-token.log; exit 1; }
  ./scripts/build-puente.sh "$BUILD" >> /tmp/build-token.log 2>&1 || { tail -20 /tmp/build-token.log; exit 1; }
fi
python3 -m http.server 8857 --bind 127.0.0.1 --directory "$BUILD" >/dev/null 2>&1 & WEB_PID=$!
anvil --port 8547 --silent & ANVIL_PID=$!
sleep 2
node tests/tools-token-chatwallet-cdp.mjs
