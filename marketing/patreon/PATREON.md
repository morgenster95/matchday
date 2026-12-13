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
Pick a country. Play a match every day. The Founder Pass is $5, once: every goal celebration and boot trail, a gold card frame and a ribbon by your name. Forever.

## About (paste in "About")
PIXKICKER is a football game you play on Instagram. 200 nations, one match a day, played live.

Comment your country under any post on @pixkicker and your player joins your nation's team. Claim him on pixkicker.app, train him, win coins and buy boots and hats. Every match is simulated from a fixed seed and replayed live as a pixel match on the site.

The game is free for everyone, and it stays free. Patreon is how you help me keep it running and growing: servers, new features, new animations, more nations.

**What you get is only for show.** Patron perks are looks only: celebrations, trails, a card frame and a message on the stadium boards. They never change a match, a stat or a result. Nobody can buy a win.

### Where the money goes
- running the site and the daily matches
- new goal celebrations, boot trails, hats and stadium looks
- new leagues, cups and game modes

## What is sold (changed 13 Dec 2026: one payment instead of monthly tiers)
Patreon takes about 10% plus card fees, and monthly 4 and 6 dollar tiers did not sell. So the main offer is now ONE thing, bought once.

### Founder Pass, $5 once  (a Shop product on Patreon: "Digital product", one-time purchase; image `founder_1920x1080.png`)
Yours forever. No monthly payment.
- **All goal celebrations:** Airplane, Power landing, Knee slide, Strong man, The general, Helicopter
- **All boot trails:** Sparks, Speed lines, Fire, Rainbow, Stars
- Halo and top hat, Patron gold boots and neon boots
- **Gold card frame** with the FOUNDER mark
- **The ribbon next to your name** everywhere in the game (tables, match pages, club pages, squads)
- Your name in the club's thank-you now and then (daily news, videos)
In the game it is the patron level `founder`.

### Chairman, $10 / month (optional, `tier3.png`)
Everything in the Founder Pass, plus
- **Your own message on the LED boards** around the pitch (1 message, I approve it first). Only Chairman gets this.
- Purple card frame with the rainbow mark
- My thanks by name in a post
In the game it is the patron level `chairman`. The old Supporter ($4) and Sponsor ($6) tiers are retired (nobody had them): remove them on the page.

Why it is a one-time pass: players are young, a monthly bill is a big step, and a 5 dollar pass is a small step. It is also a "launch" offer: the price may go up later, so buying early is a reason to buy now.

## Shop product text (paste into the Founder Pass product)
**Title:** PIXKICKER Founder Pass

**Description:**
One payment, yours forever. No monthly bill.

You get:
- Every goal celebration (airplane, knee slide, strong man, the general, helicopter and more)
- Every boot trail (sparks, speed lines, fire, rainbow, stars)
- Gold boots, neon boots, halo and top hat
- A gold card frame with the FOUNDER mark
- The ribbon next to your name everywhere in the game

It is looks only. It never changes a match, a stat or a result. The game stays free for everybody.

How to switch it on: after you buy it, send me your Instagram name (the one your player uses) in a **private message here on Patreon**. I switch it on by hand, usually within a day. Then open pixkicker.app, tap My player and pick your look.

Play free: pixkicker.app

## Welcome message (sent to every new patron; paste per tier)
Thank you for backing PIXKICKER!

To switch your perks on, send me **your Instagram name** (the one your player uses) in a **private message here on Patreon**, and tell me whether you bought the Founder Pass or joined Chairman. I add you by hand, usually within a day. Then open pixkicker.app, tap My player, and pick your celebration, trail and look in the Patron perks box. Tap any option to see a preview first.

Chairman only: your LED message. Type it in the same box (up to 40 letters, numbers and . , ! ? - :). I read every message before it goes on the boards.

Perks are looks only. They never change the match. Enjoy the pitch!

## First post, REPLACES the old welcome post (use `founder_1920x1080.png`, 1920 x 1080)
**Title:** The Founder Pass: $5, once, forever

**Text:**
PIXKICKER is free and it stays free. If you want to back the club, there is now one simple way: the Founder Pass. $5, one payment, no monthly bill.

What you get, for good:
- Every goal celebration: airplane, knee slide, strong man, the general, helicopter and more
- Every boot trail: sparks, speed lines, fire, rainbow, stars
- Gold boots, neon boots, halo and top hat
- A gold card frame with the FOUNDER mark
- A ribbon next to your name everywhere in the game, so everybody sees who backed the club

Looks only. It never changes a match, a stat or a result. The match is the same for everyone.

How to get it: buy the Founder Pass in the Shop tab, then send me your Instagram name in a private message here on Patreon. I switch it on by hand, usually within a day.

Want your own message on the stadium LED boards? That is the Chairman tier, $10 a month.

Play free: pixkicker.app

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
