# Clubs (design, agreed with the user 13 Dec 2026) — steps 1-4 BUILT (13 Dec 2026)

Players can found and join clubs; clubs play the club leagues (League Two → One → Elite). The national team (National Cup) stays alongside.

## Rules (agreed)
- A club has 11 to 20 players (11 on the pitch, up to 9 subs). A club needs **at least 11 real players** to play in a league; under 11 it is FORMING and its members keep playing for their nation.
- Founder = **captain** (the commander). The captain can **kick** players, and can only **pass the armband** to another member (no dissolving; the captain cannot leave before passing it).
- Club is **Open** (anyone taps Join) or **Invite only** (invite code / link, e.g. HAWK-7Q2K); the captain can switch it and make a new code.
- Name: 3-18 letters, unique, bad-word filter. Logo is built from presets (shield colour, stripe colour, icon): no image uploads.
- One club at a time per player; switching clubs once every 7 days (not on matchdays). Players without a club can press "Join a club for me": the game puts them into a club with free spots that needs their position.
- Entry to League Two: the player needs rating 55 and 3 matches played (user 14. 12.: the 7 trainings are gone), the club needs 11 players.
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
- NOT built yet: watching a club match live/as a replay, the per-player entry condition (rating 55 + 3 matches), splitting into League Two/One/Elite with promotion, coins and stats for club matches.

## Divisions and seasons (built 13 Dec 2026, user: "2 týdny, mince minimálně stejně jako národní, stačí 11 hráčů")
- Divisions: League Two (every new club starts here) -> League One -> Elite League. Each division has its own Swiss pairing and table.
- A season = 2 weeks = 6 club days (Tue/Thu/Sat). At the end: **every club with 2.0 or more points per match goes up, every club with 0.6 or less goes down (user 13. 12.; at most half of a division each way, so not only two clubs move)**, **only in a division with 6+ clubs** (`MIN_DIV`, `MOVE`). Then every table starts at 0 (`endSeason` in `engine/clubleague.js`, past champions in `clubLeague.seasons`).
- Coins: the same pay as a national match (`rewards`: win 25, draw 15, loss 10, goal 8, assist 5, clean sheet 6, MOTM 10) times the division multiplier (`LEAGUE_PAY`: two 1.5, one 2, elite 3); +30 coins for every member of a promoted club. A diary line for every member.
- Entry: only 11 players per club (the per-player League Two condition, rating 55 + 3 matches, does NOT apply to club members, user's decision).
- "7 trainings" in the game = days on which the player commented TRAIN under a training post (`p.trainings`), not coins spent on skills.
- Web: Clubs list and club page show the divisions (promotion ▲ / relegation ▼ marks), season progress and the last club day. Leaderboards and scorers show the club crest and name next to the flag.

## Timing change (13 Dec 2026, user: pair clubs as they appear, play any time of day)
- `playClubsNow` runs in every loop step (not only in the evening edition): as soon as two clubs of the same division can be paired, the match is played. An odd club waits for the next one that appears.
- Tue/Thu/Sat stay the regular club days (every club that has not played that day is paired; 6 club days = a season). On other days only clubs that have never played (`ever`) are paired, so a new club does not wait for the next club day.
- At the end of a club day (evening edition) the club without an opponent rests (1 point) and the day counts for the season.

## No auto clubs (13 Dec 2026, user decision)
Clubs are made only by players (found, invite, join, or the button 'Join a club for me'). The game never places players in clubs and never fills clubs up; no computer stand-ins. An auto-club engine was written and removed the same day (git history: be8dd68, 09269a4).

## Club match schedule and broadcast (13 Dec 2026, user: show the match, announce it, not at once but 30 min after the 11th player)
- A club is READY with 11 real players and at least one goalkeeper (no computer keeper). `readyAt` is stored when it becomes ready.
- `scheduleClubs` (every loop step) pairs ready clubs without a match and **announces** the match at once: kick-off = 30 min after both clubs became ready (at least 10 min after the pairing). Regular club days (Tue/Thu/Sat): kick-off from 17:00 UTC, 10 min apart. A debut can be on any day.
- Squads are frozen 5 min before kick-off (`lock`, like a nation's match), the result counts 28 min after kick-off (table, coins, diary), fixtures stay in `clubLeague.fixtures` for 3 hours (replay).
- Web: Matches tab has a "Club league" section (countdown, LIVE, FT, replay) and a "YOUR CLUB PLAYS" card for members; the club page and Clubs list show the same rows. Tap = the big screen loads the viewer with `?club=<fixture id>`: `proto/demo.js` registers the two clubs as pseudo nations ('~club-id', kit from the crest colours) and plays the frozen squads with the fixture's seed (same match for everybody). Not announced on Instagram yet (needs the user's go-ahead).

## Fairness (13 Dec 2026, user: every club should have the same number of matches in the 14 days)
- A rest (odd club out) counts as a played match (P+1, 1 point), so with an odd number of clubs nobody falls behind.
- At most `SEASON_DAYS + 1` = 7 matches per club per season (6 club days, +1 for a first match on a normal day). The table is ordered by **points per match** (Avg), then goal difference per match, so a club that joined late or lost a match to a cancelled fixture is not punished.
- A club needs `MIN_P` = 3 matches in the season to be promoted or relegated.
