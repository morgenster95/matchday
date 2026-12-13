#!/usr/bin/env bash
# Builds dist/ for Firebase Hosting: landing page + the match viewer it embeds.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/proto dist/sim dist/brand
cp site/index.html dist/soon.html
sed -e 's#\./#./proto/#g' -e 's#<script type="module"#<script>window.PK_LAUNCH = 1</script><script type="module"#' proto/app.html > dist/index.html
cp proto/app.js proto/account.js proto/app.css proto/cards.css proto/web.css proto/cards.js proto/fut.css proto/fut.js proto/perkprev.js dist/proto/
cp proto/clubs.js proto/index.html proto/game.js proto/demo.js proto/font.js proto/pose.js proto/pose-hd.js proto/schedule.js proto/commentary.js proto/sfx.js proto/styles.js proto/tricks.js proto/perks.js dist/proto/
cp -r proto/sprites dist/proto/ 2>/dev/null || true
cp sim/*.js dist/sim/
mkdir -p dist/engine dist/web && cp engine/shop.js dist/engine/ && cp web/firebase-config.js dist/web/
cp brand/pixkicker_avatar_A.jpg brand/og.jpg dist/brand/
cp -r audio dist/audio 2>/dev/null || true   # spoken commentary lines
cp -r media dist/media   # images and videos for IG publishing (Firebase until assets.pixkicker.app works)
# videos waiting in the IG queue are not in git: take them from the GitHub Release "media" (only in Actions, gh + GH_TOKEN)
if [ -n "${GH_TOKEN:-}" ] && [ -f marketing/queue.json ]; then
  for f in $(node -e "const q=require('./marketing/queue.json');console.log([...new Set(q.items.filter(i=>!i.published).flatMap(i=>i.files).filter(f=>/\.mp4$/i.test(f)))].join(' '))"); do
    gh release download media -p "$f" -D dist/media --clobber || echo "! $f is not in the release media"
  done
fi
# live game data (written by the bot loop); without it the web shows the preseason
mkdir -p dist/data
if [ -f data/world.json ]; then cp data/world.json dist/data/
else node -e "import('./engine/game.js').then(g => process.stdout.write(JSON.stringify(g.publicWorld(g.newState()))))" > dist/data/world.json; fi
echo "dist: $(du -sh dist | cut -f1)"
# pixkicker.web.app / firebaseapp.com -> pixkicker.app (Firebase Hosting cannot redirect its own default domain). Only when pixkicker.app already answers
# with a valid certificate (the fetch fails otherwise), so nobody lands on a certificate error while the domain is still being set up.
REDIR='<script>if(/^pixkicker\\.(web\\.app|firebaseapp\\.com)$/.test(location.hostname)){fetch("https://pixkicker.app/brand/pixkicker_avatar_A.jpg",{mode:"no-cors",cache:"no-store"}).then(function(){location.replace("https://pixkicker.app"+location.pathname+location.search+location.hash)}).catch(function(){})}</script>'
for f in dist/index.html dist/soon.html; do [ -f "$f" ] && sed -i "0,/<head>/s##<head>${REDIR//&/\\&}#" "$f"; done
# safety net: every relative import of a served script must exist in dist (a missing module = black page, no tabs)
node -e "
const fs=require('fs'),path=require('path');let bad=0;
const walk=(d)=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
for(const f of walk('dist').filter(f=>f.endsWith('.js'))){const src=fs.readFileSync(f,'utf8');
  for(const m of src.matchAll(/(?:from\\s+|import\\()\\s*['\"](\\.[^'\"]+)['\"]/g)){const t=path.resolve(path.dirname(f),m[1]);if(!fs.existsSync(t)&&!m[1].includes('data/')){console.error('MISSING in dist:',f,'->',m[1]);bad=1;}}}
process.exit(bad)"
