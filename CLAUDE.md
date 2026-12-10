# PIXKICKER: pokyny pro Claude

Fotbalová hra přes Instagram, sestra hry MUD AND IRON (repo `morgenster95/fronta`, odtud se přebírá infrastruktura). Návrh a rozhodnutí: `docs/DESIGN.md`.

- **Jméno hry: PIXKICKER** (uživatel 10. 12.; repo zůstává `matchday`). V pixelovém písmu velkými písmeny PIXKICKER. **Doména `pixkicker.app` (zaregistrovaná uživatelem 10. 12.), Instagram @pixkicker** (https://www.instagram.com/pixkicker). Profilovka `brand/pixkicker_avatar_*.jpg`. **Repo je od 10. 12. VEŘEJNÉ:** žádné klíče, e-maily ani osobní údaje do commitů. Web = Firebase Hosting (`pixkicker.web.app`, workflow `deploy`, Cloudflare DNS záznamy „DNS only“). **Doména pixkicker.app zatím nefunguje (10. 12. problém u registrátora, řeší podpora), web běží na `pixkicker.web.app`; média zatím na Firebase `pixkicker.web.app/media/` (složka `media/`, `tools/build-site.sh`).** Až doména půjde: média = GitHub Pages ze složky `media/` (workflow `media`, teď jen ruční) za `assets.pixkicker.app` (Cloudflare CNAME **Proxied**, SSL Full strict), aby web ani DNS neprozradily GitHub, jako `assets.mudandiron.app`. IG klíč: Unified login, system-user token bez expirace, API host `graph.facebook.com` (test `ig-check`).
- **Kartičky hráčů a ligy (10. 12.):** vlastní tvar karty (rovný obdélník, dva seříznuté rohy na úhlopříčce, hodnocení v kulatém medailonu, `proto/cards.js`), NE štít jako FIFA/FUT; žádné jejich zkratky ani názvy („Ultimate Team“). Ligy = odznaky vedle sebe (National Cup → League Two → League One → Elite).
- **Odpovídej česky.** Texty ve hře a na IG anglicky (publikum USA/UK), slovo **football**.
- **Skutečné státy ano, nic od FIFA/UEFA:** žádná loga, názvy soutěží („World Cup“, „Nations League“, „Champions League“), skuteční hráči ani oficiální dresy. Dresy jen obecné barvy.
- **V pixelovém písmu nikdy „&“** (vypadá jako $), piš AND.
- Simulace je jedna (`sim/match.js`) pro denní kolo, web i videa. Po každé změně čísel spusť `node sim/balance.mjs` a uživateli ukaž výsledky (cíl: národ jen s AI vyhraje proti národu se skutečnými hráči ~20 %, ligu vyhrávají národy se skutečnými hráči).
- **Videa nedávat do gitu** (stejná chyba jako ve Frontě, historie roste). Ukázky jen mimo repo nebo v Release.
- Prototyp: `python3 -m http.server 5190` v kořeni repa, pak `http://localhost:5190/proto/index.html` (`?m=<zápas>&hl=1&speed=4`). Snímky přes `window.__advance(sekundy)`.
- Žádné nové placené služby bez souhlasu; nic nepublikovat na IG bez výslovného souhlasu.
