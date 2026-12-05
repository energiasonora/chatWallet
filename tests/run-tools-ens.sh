#!/usr/bin/env bash
# /tools/ens contra una copia de Ethereum mainnet: arranca el fork y corre la prueba en Chrome.
# OJO: --hardfork osaka. Con el anvil por defecto los contratos de ENSv2 (que usan opcodes
# nuevos) gastan todo el gas y revierten sin motivo, cosa que en mainnet no pasa.
set -uo pipefail
cd "$(dirname "$0")/.."
ANVIL="${ANVIL:-$HOME/.foundry/bin/anvil}"
NODE_BIN="${NODE_BIN:-$(ls -d "$HOME"/.nvm/versions/node/v22.* | tail -1)/bin/node}"
PORT=8574
unset NODE_OPTIONS
"$ANVIL" --fork-url "${FORK_ETH:-https://ethereum-rpc.publicnode.com}" --port "$PORT" --hardfork osaka \
  --silent --retries 12 --fork-retry-backoff 1500 > /tmp/anvil-ens.log 2>&1 &
ANVIL_PID=$!
trap 'kill $ANVIL_PID 2>/dev/null' EXIT
for i in $(seq 1 60); do
  curl -s -m 2 -X POST -H 'content-type: application/json' --data '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' "http://127.0.0.1:$PORT" | grep -q result && break
  sleep 1
done
RPC="http://127.0.0.1:$PORT" "$NODE_BIN" tests/tools-ens-cdp.mjs
