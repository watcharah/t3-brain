#!/bin/sh
set -eu
node init.mjs
node watch.mjs &
node embeddings.mjs &
exec node node_modules/next/dist/bin/next start -p 3300
