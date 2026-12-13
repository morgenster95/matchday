# Clubs (design, agreed with the user 13 Dec 2026) — steps 1-4 BUILT (13 Dec 2026)

Players can found and join clubs; clubs play the club leagues (League Two → One → Elite). The national team (National Cup) stays alongside.

## Rules (agreed)
- A club has 11 to 20 players (11 on the pitch, up to 9 subs). A club needs **at least 11 real players** to play in a league; under 11 it is FORMING and its members keep playing for their nation.
- Founder = **captain** (the commander). The captain can **kick** players, and can only **pass the armband** to another member (no dissolving; the captain cannot leave before passing it).
- Club is **Open** (anyone taps Join) or **Invite only** (invite code / link, e.g. HAWK-7Q2K); the captain can switch it and make a new code.
- Name: 3-18 letters, unique, bad-word filter. Logo is built from presets (shield colour, stripe colour, icon): no image uploads.
- One club at a time per player; switching clubs once every 7 days (not on matchdays). Players without a club can press "Join a club for me": the game puts them into a club with free spots that needs their position.
- Entry to League Two: the player needs the existing condition (7 trainings + rating 55), the club needs 11 players.
- Lineup: the game picks the best 11 by position from the club members (like the national team); real players only, missing spots are not filled for league play (11 are required).

## Fixtures
- **Clubs play 3 times a week** (days to be chosen, suggestion Tue/Thu/Sat); national teams keep their daily matches.
- Pairing per club matchday: Swiss system by points (a club meets one close to it in the table), works with any number of clubs; a new club starts at the bottom with 0 points. Odd number of clubs: one rests and gets 1 point.
- While there are few clubs, all play in one pool; when enough exist (League Two 32), split into leagues with promotion/relegation.
- Club matches use the free slots of the schedule (26 slots a day from 14 Dec 2026, see proto/schedule.js).

## Fatigue (user, 13 Dec 2026)
Fatigue is counted per match, not summed: a player who plays two matches in a day (nation + club) starts the second one with the fatigue reset, it does not add up.

## Mockup
Screens (create, club page captain view, find a club, next match/table): shown to the user 13 Dec 2026 (not in the repo).

## Build order (proposed)
1. Data model + Firestore rules (clubs, members, invite codes, kick, armband).
2. Create / join / leave UI in the app.
3. Club page with the pitch lineup (reuse `pitchHtml`).
4. Pairing + fixtures + table. BUILT: `engine/clubleague.js`.

## Step 4 as built (13 Dec 2026)
- Club days: **Tue, Thu, Sat (UTC)**, user confirmed. Matches are simulated in the evening edition (`settle`), after the nations' matches, with the frozen member squads (`snap`), engine v4, seed from date + clubs. They do NOT use the nations' slots (the nations' draw and results are untouched).
- Pairing: Swiss, by points then goal difference; no immediate rematch if avoidable; odd club out = rest (1 point), a club does not rest twice before the others. A club needs 11 members.
- State: `state.clubLeague = { table, rounds (last 6) }`; web gets `world.clubLeague` (table + last 3 rounds). Club page and Clubs list show the table and the last club day.
- Club matches give only a diary line (no coins, no stats, no fatigue) while the nations stay the main job; the match is not live in the viewer yet.
- NOT built yet: watching a club match live/as a replay, the per-player entry condition (7 trainings + rating 55), splitting into League Two/One/Elite with promotion, coins and stats for club matches.

## Divisions and seasons (built 13 Dec 2026, user: "2 týdny, mince minimálně stejně jako národní, stačí 11 hráčů")
- Divisions: League Two (every new club starts here) -> League One -> Elite League. Each division has its own Swiss pairing and table.
- A season = 2 weeks = 6 club days (Tue/Thu/Sat). At the end: the top 2 of a division go up, the bottom 2 of the divisions above go down, **only in a division with 6+ clubs** (`MIN_DIV`, `MOVE`). Then every table starts at 0 (`endSeason` in `engine/clubleague.js`, past champions in `clubLeague.seasons`).
- Coins: the same pay as a national match (`rewards`: win 25, draw 15, loss 10, goal 8, assist 5, clean sheet 6, MOTM 10) times the division multiplier (`LEAGUE_PAY`: two 1.5, one 2, elite 3); +30 coins for every member of a promoted club. A diary line for every member.
- Entry: only 11 players per club (the 7 trainings + rating 55 condition does NOT apply to club members, user's decision).
- "7 trainings" in the game = days on which the player commented TRAIN under a training post (`p.trainings`), not coins spent on skills.
- Web: Clubs list and club page show the divisions (promotion ▲ / relegation ▼ marks), season progress and the last club day. Leaderboards and scorers show the club crest and name next to the flag.

## Timing change (13 Dec 2026, user: pair clubs as they appear, play any time of day)
- `playClubsNow` runs in every loop step (not only in the evening edition): as soon as two clubs of the same division can be paired, the match is played. An odd club waits for the next one that appears.
- Tue/Thu/Sat stay the regular club days (every club that has not played that day is paired; 6 club days = a season). On other days only clubs that have never played (`ever`) are paired, so a new club does not wait for the next club day.
- At the end of a club day (evening edition) the club without an opponent rests (1 point) and the day counts for the season.

## Auto clubs (13 Dec 2026, user: no computer stand-ins; with 3333 players something must always be happening)
- `engine/autoclubs.js`, runs in every loop step: every player without a club is placed by the league. New auto clubs are full elevens (1 GK, 4 DEF, 4 MID, 2 FWD, about 15 players per club, the most active players first); everybody else is added to the club with the fewest players of that position, up to 20. With the live mix (3346 players) that is about 220 clubs of 15-16 players, all ready to play at once (no computer players needed).
- Open clubs founded by players that are still under 11 are filled up to 11 first. Invite-only clubs are never filled.
- A player in an auto club can create or join another club at once (no 7 day wait; leaving by choice sets `p.noAuto`, the league stops placing him). An auto club passes the captaincy on by itself.
- Web: the list shows clubs founded by players first, 24 at a time (SHOW MORE); a big division table shows the top 14 and your club; the public league data has only the last club day (scores only).
- Names come from two word lists (30 x 30), logos are generated from the club id.
