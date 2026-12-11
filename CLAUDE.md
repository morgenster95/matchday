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
- **PROVÁZANOST: před každou změnou projdi, co všechno na ní visí (pravidlo uživatele 11. 12.).** Hra má tři spolu svázané části a změna v jedné se téměř vždy dotkne dalších:
  1. **Engine a simulace** (`engine/game.js`, `sim/`): stav hráčů, losování, zámky, zúčtování. Změna pravidla = zkontrolovat testy (`npm test`) a to, že web přehraje zápas stejně jako bot (stejný seed, zmrazené sestavy; změna simulace mění přehrání už zamčených zápasů).
  2. **Bot na Instagramu** (`bot/poll.mjs`, odpovědi v `applyComment`, deník, fronta `marketing/queue.json`): texty odpovědí, popisky a příkazy (`data/commands.json`). Bot nikdy neslibuje čas zápasu ani soupeře (losování se během dne opravuje); co se na webu změní, musí odpovídat tomu, co bot lidem píše (např. role se mění jen na webu, žádné přepínání národa).
  3. **Web** (`proto/*`, `tools/build-site.sh`, `firestore.rules`): nový soubor musí do `build-site.sh`; po větších změnách ověřit, že živý web načte všechny skripty (deploy má smoke test `tools/smoke.cjs`). Nová data pro web patří do `publicWorld`.
  Konkrétně při změně: zeptej se „co tohle změní v botovi (texty, příkazy, fronta), na webu (karta, seznam, TV, mobil), v datech (`state.json`, `world.json`, zpětná kompatibilita starých hráčů) a v testech?“ a výsledek napiš uživateli. Texty hráčům zkontroluj i tehdy, když měním jen mechaniku.

## Engine v2 (od 11. 12.)
- `sim/play.js`: zápas se hraje po zónách (0 = vlastní vápno … 4 = vápno soupeře) a drahách; podle skillů hráčů, kteří jsou v tu minutu na hřišti (střídání jsou v `lineupAt`). Pro nové zámky `lock.v2` (a `lock.subs`); starší zámky hrají beze změny.
- Kalibrace proti v1 (`node /tmp/...bal2.mjs`-styl, viz `sim/balance.mjs`): vyrovnané týmy ~2,4 gólu, W/D/L ~37/27/36, střely ~19. Každý skill (+15) posouvá rozdíl gólů o 0,25–0,5.
- Gól nese `how` (combo, counter, cross, corner, freekick, solo, onetwo, long, tap) a `chain` (skuteční nahrávači); viewer (`proto/game.js`) podle toho staví akci.
- Při změně sim vždy: `npm test`, `node tools/smoke.cjs` po `tools/build-site.sh`, a zkontrolovat, že odehrané (zamčené) zápasy mají stejné skóre jako uložený výsledek.

## Brankářské skilly (11. 12.)
`ref` (Reflexes: zákroky ze střel zblízka, hlavou a dorážek, 40 % váhy proti `gk`) a `dist` (Distribution: šance, že po zákroku brankář rychle rozehraje protiútok). Trénují se jen na pozici GK, uloží se při přepnutí. Nevyškolený brankář je má na úrovni `gk` (`kst`), takže staré hráče a zápasy to nemění. `overall` brankáře = .6 gk + .2 ref + .2 dist. Při změně: `reflexes +30` ≈ −0,28 gólů na zápas, `gk +30` ≈ −0,5.
Změřeno (3000 zápasů, rozdíl gólů na zápas oproti základu): Distribution +10 → +0,05, +20 → +0,09, +30 → +0,10; Reflexes +10 → +0,10, +20 → +0,19, +30 → +0,27. Šance na rychlou rozehru po zákroku = 0,12 + (dist − 50) × 0,014. Síla týmu celkově (všechny staty o N výš): rozdíl 10 → 68/19/13 % V/R/P, 20 → 90/7/3, 30 → 97/2/1.
**Odstupňování náskoku (11. 12., `LEAD` v `sim/match.js`):** v2 zmenší náskok silnějšího týmu (průměr `overall` XI v minutě 1): rozdíl 10 → účinně ~7, 20 → ~11, 40 → ~17 bodů (`cut = gap − a·ln(1 + gap/b)`, a=b=11), stropy tak, aby slabší vždy měl šanci. Změřeno (1500 zápasů, V/R/P silnějšího): rozdíl 0 → 35/26/39, 10 → 59/23/18, 20 → 72/19/9, 30 → 81/14/6, 40 → 85/10/4. Staré zámky (bez v2) beze změny.
**Statistiky hned po zápase (11. 12.):** `finishSlot` v `engine/game.js` (tabulka, `apps/goals/assists/st`, mince, deník, zranění, únava) běží v `step` 28 min po výkopu (`MATCH_MIN`), jednou na zápas (`slot.fin`, také ve `world.json`); večerní vydání dopočítá jen zbytek. Web v živé tabulce přeskakuje zápasy s `fin`, aby se nezapočítaly dvakrát.

## Engine v3 (11. 12., `lock.v3`; v2 zmrazen v `sim/play2.js`)
Nové zámky mají `v3: true` (`engine/game.js`); zápasy zamčené jako v2 se přehrávají přesně jako dřív (`sim/play2.js`, `LEAD_V2`, test se zlatými výsledky). **Nikdy neměň `play2.js`.** V3 (`sim/play.js`):
- **Rozdíly, ne poměry:** šance gólu = logistická funkce (základní šance + (střelec − brankář)/`sGk` − (obrana − střelec)/`sPress` + rychlost), forma a fanoušci posouvají skill o body, ne násobkem. Bod skillu váží stejně na každé úrovni (test: náskok 10 → 50–75 % výher na úrovni 50, 70 i 90). Chuť ke střelbě a váhy přihrávek/tacklů jsou relativní k týmu.
- **Souboje:** držitel míče se vybírá `exp((skill−50)/k)`, tackler stejně; vlastní výkon hráče po +10 na hlavním skillu: útočník +95 % gólů, záložník +30 % asistencí, obránce +29 % vybojovaných míčů, brankář −12 % obdržených gólů.
- **Liga:** `LEAD` (a=4, b=4, lin=.06) stlačuje náskok uvnitř ligy (rozdíl 10/20/30/40 → 61/72/81/86 % výher silnějšího), nad 40 bodů se dále zvedá až k stropu (`max`), rozdíl 50+ = ≥96 %. Překalibrovat jen přes `node tools/balance-v3.mjs 4000` a nahoře uvedený test.
- **Střídání:** 11 oken (10, 15, 22, 30, 38, 46, 53, 60, 67, 75, 82), až 11 výměn v okně, takže při 80 rezervách nastoupí skoro všichni (test ≥ 70 z 80). Brankář se mění jen v 46.
- **Cena skillu:** `upgradeCost` = 10 + 0,6 × (úroveň − 50) (10 na 50, 39 na 99), protože odměny neškálují.
- **Odměny:** výhra/remíza/prohra se platí celému kádru i těm, kdo nehráli (`rewards`), `finishSlot` je přidělí hned po zápase.
