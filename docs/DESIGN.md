# PIXKICKER: návrh hry

Fotbalová obdoba hry MUD AND IRON (repo `fronta`): lidé si na Instagramu pod postem claimnou fotbalistu
a národ, fotbalista má deník, každý den se odehrají zápasy a za výsledky jsou mince na vylepšení statistik.

## Rozhodnuto (uživatel 10. 12. 2026)
- **Skutečné státy** (názvy a barvy dresů ano; nic od FIFA/UEFA: žádná loga, „World Cup“, „Nations League“, skuteční hráči ani oficiální dresy).
- Hra anglicky, slovo **football**.
- **Každý národ hraje jeden zápas denně.** Liga každý s každým, 32 národů = 31 dní na sezónu.
- **Každý zápas jde sledovat** na webu: celý (90 min za ~6 min při 1×, zrychlení 2/4/8×) nebo jen sestřih gólů.
- **Národy bez hráčů hrají od začátku s AI**, ale slabší: národ se skutečnými hráči má vyhrávat většinou (cíl ~75–80 %, ne vždy).

## Základní smyčka
1. **Claim** komentářem pod postem: národ + pozice (GK / DEF / MID / FWD). Fotbalista nese IG jméno hráče. Převzetí kódem jako ve Frontě.
2. **Denní kolo** (13:00 UTC, smyčka jako `front-loop`): všechny zápasy se nasimulují (`sim/match.js`), výsledkem je seznam událostí.
3. **Mince** (`PAY`): výhra 25, remíza 15, prohra 10 pro všechny hráče národa; gól +8, asistence +5, čisté konto (GK/DEF) +6, hráč zápasu +10.
   Prohra dává záměrně dost, aby slabší národy nezaostávaly navždy.
4. **Vylepšení** na kartě hráče (web): cena bodu `10 × 1,15^(úroveň − 50)`, každý další bod dražší (jako Shakes & Fidget).
5. **Deník**: jeden zápis denně (trénink, zápas, lavička, zranění, fyzio, fanoušci, dopis z domova…), šablony jako `story.json` ve Frontě.

## Jak to drží rovnováhu (ověřeno `node sim/balance.mjs`)
- Na zápas nastoupí **jedenáctka 4-4-2**: nejlepší zdraví hráči podle formy a únavy, chybějící místa doplní **AI náhradníci**.
  Únava zajistí rotaci, takže na hřiště se dostane i hráč z velkého národa.
- Síla týmu je **průměr**, ne součet; velký národ má jen bonus fanoušků (max +3 %).
- AI úroveň se **odvozuje od průměru světa** (`setWorldLevel`): náhradníci = průměr − 4, národ bez hráčů = průměr − 9.
  Bez toho skuteční hráči za pár týdnů AI přerostou a národy jen s AI by nevyhrály nikdy.
- Výsledky simulace (6 sezón, 32 národů, nerovnoměrně obsazené):
  - národ jen s AI porazí národ se skutečnými hráči v ~18–21 % zápasů,
  - ligu vyhraje vždy národ se skutečnými hráči, občas i malý (4–7 hráčů),
  - rozdíl statistik 10 bodů: favorit vyhraje ~69 %, 15 bodů ~79 %,
  - ~2,4–3 góly na zápas.

## Co lidé sledují
1. **Zápasy dne**: přehrávač (`proto/`), celý zápas nebo góly, výsledky skryté, dokud zápas nedohraje.
   Jméno nad hráčem s míčem, ukazatel minut, GOAL! se jménem střelce a nahrávače, karty, zranění, poločas.
2. **Živý zápasový den** (nápad): výsledky spočítané ve 13:00, ale zápasy „běží“ 13:00–13:30 a góly naskakují postupně.
3. **Tabulka, rozpis, střelci, karta hráče s deníkem, stránka národa** (soupiska, sestava, hlasování o taktice).
4. **Tréninkové centrum** (místo mapy zákopů): každý národ má hřiště, hráči na něm běhají, zranění u fyzia, patroni s páskou a psem.

## Videa
- **Matchday highlights** (Day reel): všechny góly dne z přehrávače, tabulka, hráč dne s deníkem, zranění, počet hráčů. Hlas edge-tts.
- Goal of the Day, příběh hráče, finále sezóny, nový národ v lize.
- Výroba stejně jako ve Frontě: headless Chrome natočí přehrávač (`window.__advance` posouvá čas po snímcích), ffmpeg, Release `media`.

## Grafika
Prototyp je **celý kreslený v kódu** (hřiště, branky se sítí, diváci podle barev národů, hráči 7×14 px se 4snímkovým během,
kop, skluz/robinzonáda brankáře, pád, oslava, písmo 3×5). PixelLab zatím netřeba; případně později jedna základní sada
pohybů hráče a přebarvení dresů v kódu.

## Převzít z Fronty (nové repo, zkopírovat a upravit)
Ingest komentářů a claim (`ingest/`, `claim.js`, Firestore), smyčka (`tools/loop.sh`, `front-loop.yml`), stav po částech (`tools/lib.mjs`),
deníky (`engine/story.js`, `addEntry`), noviny (`chronicle.js`), příkazy (`data/commands.json`, `switchFaction` → přestup národa),
Patreon (stužka → zlaté kopačky, hvězda → kapitánská páska, pes → maskot), výroba reelů (`record-reel.mjs`, `make-reel.sh`, `story_vo.py`).

## Fáze
1. ✅ Prototyp: simulace + vyvážení + přehrávač v kódu (tento commit).
2. Základní hra: claim, soupiska, denní kolo, deníky, mince a vylepšení, tabulka a noviny, web.
3. Sledování: živý zápasový den, Matchday highlights, tréninkové centrum.
4. Růst: divize podle kontinentů, postupy a sestupy, pohár, hlasování o taktice, kapitán.
5. Kluby a přestupy.

## Otevřené otázky
- Název hry.
- Jak pojmenovat AI náhradníky (teď „CZE AI“): vymyšlená jména podle země?
- Živý zápasový den (13:00–13:30), nebo výsledky hned?
- Kolik národů na začátku (teď 32) a kdy přidat další.

## Web a technika (stejně jako Fronta, maketa `proto/web.html`)
Obrazovky (mobil, lidé přicházejí z IG): **Matches** (nahoře přehrávač zápasu s nejvíc hráči, seznam 16 zápasů dne s tlačítkem Watch, včerejší výsledky),
**Table** (tabulka s počtem hráčů národa a formou, střelci), **Nations** (seznam národů → stránka národa: forma, hlasování o taktice, soupiska, „Play for …“),
**My player** (pixelový avatar v dresu, mince, statistiky s tlačítky +1 a cenou, deník), **Claim** (národ + pozice → Google → kód do komentáře).

| Část | Fronta | PIXKICKER |
|---|---|---|
| Stav hry | `data/state.json` + `state-records/` v gitu | stejně (hráči, národy, tabulka, deníky, mince) |
| Web | statický (Vite) na Firebase Hosting, data jako JSON | stejně; zápasy se přehrávají v prohlížeči ze seznamu událostí, takže data jsou malá |
| Claim | Google login → kód `ENLIST-XXXX` do Firestore `claims` → komentář na IG → smyčka spáruje | stejně, kód `KICKOFF-XXXX`; navíc claim přímo komentářem „CLAIM Czechia striker“ |
| Akce hráče z webu | Firestore `profiles` (signup, moveTo, stance) → smyčka do 5 min provede | stejně: `train` (nákup statistik), `vote` (taktika); web hned ukáže „orders sent“ |
| Bot | `ingest/poll-comments.mjs` (Graph API, odpovědi pod komentáře) | stejný kód, jiné šablony odpovědí |
| Smyčka | GitHub Actions `front-loop.yml` + `tools/loop.sh` každých ~5 min | stejně; denní kolo 13:00 UTC |
| Videa | workflow `reel`, headless Chrome, edge-tts, Release `media` | stejně, natáčí se přehrávač (`window.__advance`) |

Potřeba nově: IG účet + Meta aplikace/token (nebo stejné firemní portfolio), nový Firebase projekt (Spark zdarma stačí na začátek), doména.
Mince se mění jen ve smyčce (hráč posílá jen objednávku), takže podvádět přes web nejde a není potřeba žádná placená Cloud Function.

## Zápasový den živě (návrh 10. 12., `proto/web.html`, `proto/schedule.js`)
- **Výkop každých 30 minut** od 13:00 UTC, 16 zápasů, poslední 20:30. Každý zápas běží 28 minut skutečného času (2 × 12,5 min + 3 min přestávka), takže po celé odpoledne a večer pořád něco běží.
- Všechny zápasy dne se spočítají najednou (předem), ale web dostane data zápasu až při jeho výkopu (žádné prozrazení výsledku v datech).
- Kdo přijde uprostřed, naskočí do správné minuty (přehrávač se dopočítá do ~1 s). Dohrané zápasy jdou pustit znovu celé nebo jen góly.
- **Nejvíc obsazené národy hrají poslední** (prime time: večer v Evropě, odpoledne v USA); AI proti AI hraje dopoledne.
- Výsledky a **živá tabulka** se plní průběžně po každém zápase. **Večerní vydání ve 21:00 UTC** (po posledním zápase): konečná tabulka, mince, deníky, noviny Matchday Gazette, video se všemi góly dne.
- Ve Frontě je tah jednou denně; tady smyčka (každých ~5 min) jen vystaví data zápasu, který začíná, a večer provede vyúčtování.

## Triky (návrh, `proto/tricks.html`, `proto/pose.js`)
Postava se kreslí z kloubů (trup, stehna, lýtka, ruce, hlava) ve stejné pixelové velikosti jako v zápase, takže umí skákat, otáčet se a padat.
| Trik | Kdo | Požadavek (návrh) | Účinek |
|---|---|---|---|
| Bicycle kick (nůžky) | FWD, MID | Shooting 60 · 400 mincí | část gólů z centrů padne nůžkami, zpomalený záběr |
| Diving header (rybička) | FWD, MID, DEF | Shooting 55 · 250 | góly hlavou po přízemním centru |
| Chip shot (vršovka) | FWD, MID | Shooting 55, Passing 50 · 250 | lob přes vybíhajícího brankáře |
| Rainbow flick (duha) | FWD, MID | Pace 55 · 300 | přehození přes sebe a obránce, začíná útoky |
| Sliding tackle (skluz) | DEF, MID | Defending 58 · 250 | získání míče, občas zastaví gól |
| Flying save (robinzonáda) | GK | Goalkeeping 58 · 300 | zákroky do šibenice |
| Backflip (salto) | všichni | 150 | jen oslava gólu |
Zatím hlavně vzhled (v simulaci se jen označí, kterým trikem gól padl); malý herní bonus lze přidat po ověření v `sim/balance.mjs`.
Triky jsou i dobrá odměna pro Patreon (oslavy) a obsah do videí („Trick of the day“).

## Přihláška komentářem (uživatel 10. 12.)
- Hráč narukuje tak, že pod naším postem napíše **svou zemi** (název nebo vlajku), ne slovo CLAIM. Volitelně i pozici (`🇨🇿 striker`), jinak se vylosuje.
- **Kdo ještě nemá hráče a zmíní v komentáři právě jeden národ ze hry, narukuje** (i v delší větě, „Brazil will win today“). Omylem narukovat nevadí, je to růst.
- Kdo už hráče má: zmínky zemí se ignorují. Dva národy v jednom komentáři: bot se zeptá, kterou zemi chce, a nic nezaloží.
- Bot odpoví do ~5 min: národ, pozice, čas prvního zápasu a „Wrong country? Comment another one within 24 hours to switch“ (jedna změna zdarma do 24 h, pak až za sezónu).
- Rozpoznávání: celá slova a vlajky, aliasy (Czechia / Czech Republic / Česko, Netherlands / Holland, South Korea / Korea, USA / United States / America, Turkey / Türkiye), tolerance překlepů; **třípísmenné kódy NE** (can, den, nor, mar, sen, por = běžná slova). Neznámá země: odpověď se seznamem národů.
- Hráč pak hraje sám; trénink komentářem `TRAIN`. Web (utrácení, šatna, deník) se páruje kódem v komentáři jako ve Frontě.

## Jádro hry a bot (nasazeno 10. 12., smyčka zatím vypnutá)
- `engine/nations.js`: rozpoznání země v komentáři (vlajky, názvy, přezdívky, demonyma, překlep o 1 písmeno u slov od 6 písmen; „North Korea“, „French fries“ apod. se ignorují). Neznámé vlajky bot neřeší (žádná odpověď, kvůli politicky citlivým vlajkám).
- `engine/game.js`: hráč z komentáře (pozice z textu, jinak podle toho, co národu chybí do 4-4-2), `TRAIN` 1× za den UTC = +15 mincí a počítadlo tréninků, jedna změna země zdarma do 24 h, zápasový den: 00:00 UTC rozpis (nejvíc hráčů = poslední výkop), zápas se uzamkne 10 min před výkopem (zmrazené soupisky + seed, web ho přehraje stejně), 21:00 UTC večerní vydání (tabulka, mince, deníky, zranění, únava). První den začne jen tehdy, když se dá odehrát celý (jinak preseason do půlnoci). Sezóna = 31 kol.
- **Dočasně: mince utrácí trenér** každý večer na hlavní statistiku (web zatím nemá přihlášení a obchod). Obchod a nákupy z webu až s přihlášením.
- `bot/` (z Fronty): `poll.mjs` (komentáře, odpovědi, příkazy `data/commands.json`), `publish.mjs` (fronta `marketing/queue.json`), `ig.js`. Smyčka `tools/loop.sh` + workflow `loop` každých ~5 min, **vypínač `data/loop.json`** (`enabled`, `reply`): zapnout jen se souhlasem uživatele.
- Web na živých datech: `data/world.json` (píše smyčka), `proto/demo.js` v režimu LIVE; „My player“ = hledání podle IG jména (bez přihlášení, data jsou veřejná).
- Videa pro IG nejsou v gitu: Release `media`, `tools/build-site.sh` stáhne videa čekající ve frontě do `dist/media/`.
- Hlas promo videí: workflow `vo` (edge-tts v Actions, `promo/vo.json`), z cloudového sezení je TTS server blokovaný.

## Převzetí hráče a obchod (10. 12.)
- Hráč se přidá komentářem se zemí (pozice jde napsat hned, např. „Brazil striker“). Na webu (My player) najde hráče, klikne **Claim** → přihlášení Googlem → kód `PK-XXXX` (Firestore `claims/{uid}`, status pending) → kód okomentuje na IG ze svého účtu → bot ověří kód + jméno a zapíše `ownerUid`, odpoví. Jeden Google účet = jeden hráč. Ruční převzetí: příkaz `{ id, cmd: "claim", handle, uid }`.
- Majitel na webu: **pozice** (1× denně, platí od dalšího nezamčeného zápasu), **trénink** (+1 do dovednosti za `upgradeCost`), **šatna** (čepice a kopačky, jen vzhled, vidět v zápasech). Objednávky jdou do `orders/{uid}.list`, bot je ve smyčce (~5 min) jednou provede (`engine/shop.js applyOrder`, kontrola mincí), zapíše do deníku a z listu je smaže. Bot čte jen dokumenty změněné od minulého kola (kvóta Firestore zdarma).
- Mince nepřevzatého hráče čekají (trenér už je neutrácí), motivace k převzetí.
- Kontrola Firestore: workflow `fscheck`.
