# MATCHDAY: pokyny pro Claude

Fotbalová hra přes Instagram, sestra hry MUD AND IRON (repo `morgenster95/fronta`, odtud se přebírá infrastruktura). Návrh a rozhodnutí: `docs/DESIGN.md`.

- **Odpovídej česky.** Texty ve hře a na IG anglicky (publikum USA/UK), slovo **football**.
- **Skutečné státy ano, nic od FIFA/UEFA:** žádná loga, názvy soutěží („World Cup“, „Nations League“, „Champions League“), skuteční hráči ani oficiální dresy. Dresy jen obecné barvy.
- **V pixelovém písmu nikdy „&“** (vypadá jako $), piš AND.
- Simulace je jedna (`sim/match.js`) pro denní kolo, web i videa. Po každé změně čísel spusť `node sim/balance.mjs` a uživateli ukaž výsledky (cíl: národ jen s AI vyhraje proti národu se skutečnými hráči ~20 %, ligu vyhrávají národy se skutečnými hráči).
- **Videa nedávat do gitu** (stejná chyba jako ve Frontě, historie roste). Ukázky jen mimo repo nebo v Release.
- Prototyp: `python3 -m http.server 5190` v kořeni repa, pak `http://localhost:5190/proto/index.html` (`?m=<zápas>&hl=1&speed=4`). Snímky přes `window.__advance(sekundy)`.
- Žádné nové placené služby bez souhlasu; nic nepublikovat na IG bez výslovného souhlasu.
