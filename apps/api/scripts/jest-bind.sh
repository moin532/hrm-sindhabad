#!/usr/bin/env bash
# Jest 30 breaks when the real workspace path contains spaces
# ("Old server" / "electi hr"). Run from a space-free /tmp copy.
set -euo pipefail
cd /
SRC="$(cd "$(dirname "$0")/.." && pwd)"
DEST="${ELECTIHR_JEST_DIR:-/tmp/electihr-api-jest-run}"
NM="${ELECTIHR_JEST_NM:-/tmp/electihr-api-nm}"
mkdir -p "$DEST" "$NM"
rsync -a --delete --exclude dist --exclude coverage --exclude node_modules "$SRC/" "$DEST/"
if [[ ! -x "$NM/.bin/jest" ]]; then
  echo "Installing Jest deps into $NM (first run)..."
  rsync -a "$SRC/package.json" "$DEST/package.json"
  (cd "$DEST" && npm install --ignore-scripts --no-audit --no-fund)
  rm -rf "$NM"
  mv "$DEST/node_modules" "$NM"
fi
ln -sfn "$NM" "$DEST/node_modules"
cd "$DEST"
./node_modules/.bin/jest --config jest.config.js --passWithNoTests "$@"
