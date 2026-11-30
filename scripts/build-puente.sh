#!/usr/bin/env bash
# Puente CW Connect de /tools → <destino>/tools/cw/. Build aparte del de la app: así no cambia
# cómo Parcel parte los paquetes de dapp.html. El APK no lo lleva (sumaría 11 MB que no usa).
#   scripts/build-puente.sh [public]
set -euo pipefail
cd "$(dirname "$0")/.."
DESTINO="${1:-public}/tools/cw"
rm -rf "$DESTINO" .parcel-cache-puente
COLUMNS=120 LINES=40 yarn -s parcel build src/cw-puente.html --config ./.parcelrc-puente \
  --dist-dir "$DESTINO" --public-url ./ --cache-dir .parcel-cache-puente
[ -f "$DESTINO/cw-puente.html" ] || { echo "✗ no salió $DESTINO/cw-puente.html"; exit 1; }
