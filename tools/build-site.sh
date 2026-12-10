#!/usr/bin/env bash
# Builds dist/ for Firebase Hosting: landing page + the match viewer it embeds.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/proto dist/sim dist/brand
cp site/index.html dist/
cp proto/index.html proto/game.js proto/demo.js proto/font.js proto/pose.js proto/pose-hd.js proto/schedule.js proto/styles.js proto/tricks.js dist/proto/
cp -r proto/sprites dist/proto/ 2>/dev/null || true
cp sim/match.js dist/sim/
cp brand/pixkicker_avatar_A.jpg dist/brand/
cp -r media dist/media   # images and videos for IG publishing (Firebase until assets.pixkicker.app works)
echo "dist: $(du -sh dist | cut -f1)"
