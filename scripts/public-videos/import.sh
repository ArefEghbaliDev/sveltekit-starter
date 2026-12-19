#!/bin/sh
set -eu

echo "[1/2] seeding public videos..."
node src/seed-public-videos.ts /videos "$@"

echo "[2/2] seeding public movements..."
node src/seed-public-movements.ts
