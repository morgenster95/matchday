# Clubs (design, agreed with the user 13 Dec 2026) — NOT BUILT YET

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
4. Pairing + fixtures + table.
