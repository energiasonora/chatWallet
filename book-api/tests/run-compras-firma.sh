#!/bin/bash
# Recuperar compras con firma (POST /purchases): API + página. Estado y puertos propios (:8788, :8790,
# :9471), así puede correr a la par de run-libro-g1.sh.   FOTO=/ruta.png guarda una captura.
set -e
cd "$(dirname "$0")/.."
export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"; unset NODE_OPTIONS
export EST=$(mktemp -d) API=http://127.0.0.1:8788
export CLAVE=0x$(openssl rand -hex 32)
export CHROME=${CHROME:-$(ls -d "$HOME"/.cache/puppeteer/chrome-headless-shell/*/*/chrome-headless-shell | tail -1)}
A=$(node -e 'import("ethers").then(({Wallet})=>console.log(new Wallet(process.env.CLAVE).address.toLowerCase()))')
printf '%%PDF-1.4\n%% prueba\n' > "$EST/es.pdf"
npx wrangler d1 execute chatwallet-purchases --local --persist-to "$EST/d" --file=schema.sql > /dev/null
npx wrangler d1 execute chatwallet-purchases --local --persist-to "$EST/d" --command "INSERT INTO purchases (token,address,tx_hash,amount_eth,block_number,network,format,lang,created_at) VALUES ('tok-viejo','$A','0xaa11111111111111111111','0.004',1,'arbitrum-one','digital','es',1),('tok-nuevo','$A','0xbb22222222222222222222','0.005',2,'arbitrum-one','digital','es',2),('tok-g1','$A','g1:x',NULL,3,'g1','digital','es',3)" > /dev/null
KEY=$(sed -n 's/^BOOK_FILE_KEY  *= "\(.*\)".*/\1/p' wrangler.toml)
npx wrangler r2 object put "chatwallet-book/$KEY" --file="$EST/es.pdf" --local --persist-to "$EST/d" > /dev/null
npx wrangler dev --local --persist-to "$EST/d" --port 8788 --inspector-port 9239 --var TOKEN_SECRET:prueba > "$EST/wrangler.log" 2>&1 & WR=$!
trap 'kill $WR 2>/dev/null || true; rm -rf "$EST"' EXIT
for i in $(seq 1 60); do curl -s -o /dev/null "$API/purchases?address=0x0" && break; sleep 0.5; done
node tests/compras-firma.mjs
