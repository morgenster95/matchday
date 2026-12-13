# PIXKICKER on Patreon: everything to fill in

Patreon allows images only; paste the texts below. All images are pixel art drawn from the game itself (`make.html`, run again to change them).

## Page setup
| Field | Value |
|---|---|
| Page name | **PIXKICKER** |
| Page URL | patreon.com/pixkicker (if taken: pixkickergame) |
| Creating | "a free football game played on Instagram" (category: Games) |
| Profile picture | `profile_1024.png` (the game avatar) |
| Cover | `cover_2500x625.png` (2500 x 625, 4:1; a plain screenshot from the game, no text). Alternatives: `cover_alt_text_2500x625.png` (with text), `cover_alt_perks_2500x625.png` (patron perks) |
| Payment | monthly, charged up front |

## Headline (one line under the name)
Pick a country. Play a match every day. Back the club and your player gets goal celebrations, boot trails, and for the top tier your message on the LED boards.

## About (paste in "About")
PIXKICKER is a football game you play on Instagram. 200 nations, one match a day, played live.

Comment your country under any post on @pixkicker and your player joins your nation's team. Claim him on pixkicker.app, train him, win coins and buy boots and hats. Every match is simulated from a fixed seed and replayed live as a pixel match on the site.

The game is free for everyone, and it stays free. Patreon is how you help me keep it running and growing: servers, new features, new animations, more nations.

**What you get is only for show.** Patron perks are looks only: celebrations, trails, a card frame and a message on the stadium boards. They never change a match, a stat or a result. Nobody can buy a win.

### Where the money goes
- running the site and the daily matches
- new goal celebrations, boot trails, hats and stadium looks
- new leagues, cups and game modes

## Tiers
Summary graphic of all perks: `summary.png` (1920 x 1080, use as the pinned post or tier overview).
Images: `tier1.png`, `tier2.png`, `tier3.png` (460 x 200). Every tier includes everything below it.

### Supporter, $4 / month  (`tier1.png`)
- Patron mark on your player card (gold card frame)
- Halo hat
- Goal celebrations: **Airplane**, **Power landing**
- Boot trail: **Sparks**

### Sponsor, $6 / month  (`tier2.png`)
Everything in Supporter, plus:
- Top hat, **Patron gold boots**, **Patron neon boots**
- Goal celebrations: **Knee slide**, **Strong man**
- Boot trails: **Speed lines**, **Fire**
- Brighter card frame

### Chairman, $10 / month  (`tier3.png`)
Everything in Sponsor, plus:
- Goal celebrations: **The general** (salute), **Helicopter**
- Boot trails: **Rainbow**, **Stars**
- Purple card frame with the rainbow patron mark
- **Your own message on the LED boards** around the pitch (1 message, I approve it first). Only Chairman gets this.
- My thanks by name in a post

## Welcome message (sent to every new patron; paste per tier)
Thank you for backing PIXKICKER!

To switch your perks on, send **your Instagram name** (the one your player uses) to @pixkicker on Instagram, and tell me which tier you joined. I add you by hand, usually within a day. Then open pixkicker.app, tap My player, and pick your celebration, trail and look in the Patron perks box. Tap any option to see a preview first.

Chairman only: your LED message. Type it in the same box (up to 40 letters, numbers and . , ! ? - :). I read every message before it goes on the boards.

Perks are looks only. They never change the match. Enjoy the pitch!

## First post (use `post.png` as the image, 1920 x 1080)
**Title:** Welcome to the club

**Text:**
PIXKICKER now has a Patreon. Thank you for being here.

What changes in the game today:
- Goal celebrations: when your player scores, he celebrates in his own way (airplane, knee slide, helicopter and more)
- Boot trails: fire, rainbow, stars and more while he runs
- LED boards (Chairman): your own message scrolls on the stadium boards around the pitch
- A card frame in your tier colour

Everything is looks only. The match is the same for everyone.

How to join: pick a tier, then send your Instagram name to @pixkicker. Play free: pixkicker.app

## News post: Clubs (use `clubs_1920x1080.png` as the image, 1920 x 1080)
**Title:** Clubs are here

**Text:**
You can now build your own club in PIXKICKER, together with your friends.

How it works:
- Create a club: pick a name, two colours, a pattern and a pixel icon for your crest
- Invite friends with one link. Open to all or invite only
- With 11 players and a goalkeeper, your club is in the league
- Your club plays in your own colours, kick-off 30 minutes after you are ready, and the match is shown on the big screen
- Seasons last 2 weeks. Win and go up from League Two to League One and the Elite League. Promoted clubs earn coins for every member

Patron perks (goal celebrations, boot trails) are looks only, same as always. The match is the same for everyone.

Please use your own club names, not real club names. Play free: pixkicker.app

## Rules for me (the owner)
- Add a patron: command `{ "id": "patron-<handle>-<n>", "cmd": "patron", "handle": "<handle>", "level": "supporter|sponsor|chairman" }` in `data/commands.json` (Claude does it from "nick + level").
- Remove: `unpatron`. Approve an LED message: `msgOk` (see `node tools/led.mjs` for pending ones).
- Captain and Legend are in-game titles earned by playing, never sold.
- No FIFA, UEFA or real club names or logos in any post.
