#!/bin/bash
# Starts the viewer with the Node that ships inside Dazzi, so nothing else has to be installed.
cd "$(dirname "$0")" || exit 1
for app in "$DAZZI_APP" /Applications/Dazzi.app "$HOME/Applications/Dazzi.app"; do
  node="$app/Contents/Resources/tools/node/bin/node"
  [ -n "$app" ] && [ -x "$node" ] && exec "$node" server.mjs
done
echo "Dazzi.app was not found. Install it from https://dazziapp.com/download/ and open it once."; exit 1
