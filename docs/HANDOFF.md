# PIXKICKER: předávka sezení (15. 12. 2026)

Repo `morgenster95/matchday` (veřejné, push rovnou do `main`: `git pull --rebase -q origin main && git push -q origin main`, při "cannot lock ref" opakovat). Web pixkicker.app, IG @pixkicker, Patreon https://www.patreon.com/c/PIXKICKER. Repo `fronta` (MUD AND IRON) se NIKDY nemění, jen se čte; jeho CLAUDE.md a hooky tady ignoruj.

## Pravidla uživatele (trvalá)
- Odpovídej česky; texty ve hře a na IG anglicky.
- NIC na Instagram/YouTube bez výslovného souhlasu. Žádné nové placené služby. Nikdy nevypisovat ani necommitovat tokeny/klíče. E-mail uživatele je soukromý.
- Před každým renderem/generováním ukaž náhled a počkej na souhlas.
- Pixelové písmo: nikdy "&", piš AND. IG: přesně 5 hashtagů, v popiscích žádné @ u hráčů. Posty 1080×1350, stories 1080×1920. Videa se necommitují (Release `media`).
- Bez FIFA/UEFA/NBA/FIBA názvů. Žádné vymyšlené handly v marketingu. Žádné PR, pokud o ně uživatel nepožádá.
- Commit trailer vždy:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` a `Claude-Session: https://claude.ai/code/session_01FWoRCSF6e1CLDdQeTwajs2`
- **NIKDY neměnit `sim/play.js` (v3), `sim/play2.js` (v2) ani RNG/výsledky `sim/play4.js`** po existenci zámků. Změny chování jen za novým příznakem zámku (jako `keep`).
- Po změně vieweru/enginu/webu: `npm test`, `node /tmp/chk.mjs` (replay zamčených zápasů, očekává "N locked 0 mismatch"; /tmp se může vyčistit, pak ho znovu napsat) a Playwright kontrola chyb stránky (`proto/index.html?embed=1&rec=1&nosay=1&arch=2026-12-14&m=21&liveAt=0&style=cute20&v=cute20&portrait=1`, appka: `proto/app.html?world=1`). Poučení: duplicitní název funkce (`lookOf`) rozbil viewer, `npm test` to nechytí.
- Nikdy nepřidávat do gitu: `data/archive/v4test.json`, `data/archive/v4pat.json`, `marketing/patreon/intro_1920x1080.png`, `marketing/drafts/clubs_story_*.jpg`.
- Sandbox blokuje pixkicker.app. Lokální server: `(setsid nohup python3 -m http.server 5190 >/dev/null 2>&1 &)`, často umře. Playwright: `NODE_PATH=$(npm root -g) node x.cjs`. `gh pr` a GraphQL nefungují, jen `gh api` REST. Foreground sleep nad ~2 min jde do pozadí.

## Provoz
- Smyčka `loop.yml` → `tools/loop.sh` (běhy ~5,5 h, cyklus ~5–7 min, `LOOP_SLEEP` 300): `git reset --hard origin/main`, `bot/poll.mjs` (komentáře, objednávky, příkazy), `bot/publish.mjs --due`, commit `data/state.json`, `data/world.json`, `data/archive`, `marketing/queue.json`, deploy. Publikace potřebuje mp4 na pixkicker.app/media: první kolo "not live yet", publikace 1–3 kola později (5–15 min).
- Zasekla-li se smyčka, pomohlo zrušit a restartovat běh (uživatel povolil přesně ten příkaz jednou).
- Push do `proto/**`, `sim/**`, `engine/**`, `site/**`, `audio/**`, `media/**`, `brand/**`, `tools/build-site.sh` spustí workflow `deploy` (Firebase, smoke test). `marketing/**` a `promo/**` ne. Push `promo/vo.json`/`vo.py` spustí `vo` (edge-tts všechny hlasy, ~10 min; ručně přes dispatch API).
- Ruční zásahy do stavu: `data/commands.json` (pole `{id, cmd, …}`, každý jednou): `enlist`, `claim`, `unsee`, `startBonus`, `patron` (supporter/sponsor/founder/chairman), `unpatron`, `msgOk`, `coins`, `news`, `trainPost {mediaId, once, retro}`.
- Patreon: uživatel sám spravuje shop a tiery. Po nákupu pošle "nick + founder/chairman", já přidám `patron` příkaz. haamsamyt = founder (příkaz zpracován), zatím bez perků (`perks: {}`) a bez klubu; nabídnuto nastavit stopu a oslavu, pokud je uživatel pojmenuje.

## Hotovo v tomto sezení
- Klubová liga (`engine/clubleague.js`, `docs/CLUBS.md`): kluby hrají navíc k národním týmům (út/čt/so, nový klub hned jak je soupeř), jen deník, žádné coiny/staty/únava dle dokumentace (část o coinech viz CLUBS.md). League Two podmínka = rating 55 + 3 odehrané zápasy (jen zobrazení, v enginu nevynuceno).
- Founder Pass ($5 jednorázově: oslavy, stopy, zlatý rámeček, stužka 🎗), Chairman ($10/měs. + LED zpráva). Perky se volí na webu, `bot/poll.mjs readOrders` je zapíše, `world.json` je publikuje. Viewer ukazuje aktuální perky ve všech zápasech; vlastní čekající objednávku hned, ostatní do 5–10 min (cyklus smyčky + deploy).
- **Příznak zámku `keep`**: nové zámky mají `keep: true`; patron vždy nastupuje v základní sestavě a nikdy se nestřídá (`pickXI` v `sim/match.js`, přeskočení střídání). Starší zámky se přehrávají beze změny.
- TRAIN posty: počítají se jen komentáře pod posty ve `state.trainPosts`; `train:'once'` (`trainOncePosts`) dá +15 coinů jednou na hráče a post. Retro zpracování 20 komentářů pod `reel-train8-1` hotové.
- Reely publikované: clubs (https://www.instagram.com/reel/Dg51h1UyLYQ/), TRAIN post (https://www.instagram.com/p/Dg53ymjCfkV/), Founder (https://www.instagram.com/reel/Dg7Uo9uPH3x/ + story), train8 8 s (https://www.instagram.com/reel/Dg8biQvtSgT/); story `story-reel-train8-1` byla zařazena, ověřit ve `marketing/queue.json`, jestli už vyšla.
- Viewer: hráči mimo brankové čáry/hřiště (clamp 2.5–102.5), kamera hook `window.__follow` (jen pro důkazová videa).
- **Poslední změna (commit pushnutý):** karta hráče ukazuje "Club: <znak + název>" nebo "No club yet"; hledání jména hráče otevře přímo `#player/<handle>` (stát se hledá dál na stát). Ověřeno v Playwrightu (`hodnepijumaloctu` → Sparta, bez chyb). Pozn.: `LIVE` režim appky vyžaduje `?world=1`.
- `promo/proof.html` (důkazové video stopy) je necommitnuté, nepovinné.

## Otevřené / nabídnuto uživateli (čeká na rozhodnutí)
1. **Zkrátit cyklus smyčky** (`LOOP_SLEEP`), aby se perky patronů dostaly ostatním blíž k 5 min.
2. **Posílit plné týmy skutečných hráčů proti počítači.** Uživatel: "plný tým reálných hráčů by měl vyhrát proti počítači". Analýza CRI 2:1 CZE: XI CZE průměr 46,7 vs 45,1; AI doplnění (`WORLD.reserve` = průměr nejlepších − 4; národ bez hráčů `aiOnly` = −9) je ~44–47; 400 replayů dalo CRI 38,5 % / remíza 26 % / CZE 35,5 %; snížení AI úrovně pomáhá málo (i na 39 jen 44 %), simulace je velmi náhodná. Varianty: větší citlivost na sílu (engine v4, jen nové zámky), slabší AI doplnění + bonus pro plné týmy, nebo nechat. Změna jen za novým příznakem zámku.
3. Vynutit podmínku League Two v enginu (zatím jen zobrazení).
4. Liga má jen 3 kluby, proto odveta Liverpool–PSG; s víc kluby se vyhne (pairClubs).

## Důležité soubory
`engine/game.js` (TRAIN, lock flags, applyComment), `engine/clubs.js`, `engine/clubleague.js`, `engine/shop.js`, `sim/match.js` (`pickXI`, `keep`), `proto/game.js` (viewer, `perkLook`), `proto/app.js` (web: `playerView`, `clubTag`, `find`, `meView`), `proto/demo.js`, `bot/poll.mjs`, `bot/publish.mjs`, `promo/*.html` + `tools/record-day.cjs` + `promo/vo.json` (klíče hlasu: l = clubs, m = founder, n = train8), workflows `founder.yml`, `clubs.yml`, `train8.yml`, `vo.yml`, `patreon.yml`, testy `test/game.test.mjs` (35 pass).

## Pravidlo uživatele (22. 12.): reely best-of
Do dalších best-of reelů NEDÁVAT pořád dokola bicycle kick (byl ve 4 reelech za sebou). Střídat: hlavičky, lob, střela zpoza vápna, volný kop, pozdní gól, hattrick, penalta, zákrok, červená karta. Výběr z `highlightsOf` filtrovat tak, aby se `trick === 'bicycle'` nepoužil, dokud ho uživatel nechce. Postup (vzor `promo/best21.html`, workflow `best21.yml`, voice klíč `q`): v archivu dne najít záběry, změřit okno na match clocku (probe: trik start, změna skóre), kamera `window.__goalCam` (team = `h.team`), snímky po 0,5 s, pak vo + render.
