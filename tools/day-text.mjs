// Title, description and chapters for a day cut-down (YouTube) from the archive and the recorded timeline.
// node tools/day-text.mjs <date> <frames.reel.json> > description.txt
import fs from 'node:fs';
import { highlightsOf } from '../engine/highlights.js';
import { NATIONS } from '../sim/match.js';
const [date, reelFile] = process.argv.slice(2);
const A = JSON.parse(fs.readFileSync(`data/archive/${date}.json`, 'utf8')), R = JSON.parse(fs.readFileSync(reelFile, 'utf8'));
const nm = (c) => NATIONS[c]?.name || c, mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const picks = highlightsOf(A.slots, R.clips.length).sort((a, b) => a.slot - b.slot || a.minute - b.minute);
const real = (h) => A.slots[h.slot].result.xi.flat().includes(h.player);
const goals = A.slots.reduce((n, s) => n + s.result.score[0] + s.result.score[1], 0);
const verb = { goal: 'goal', save: 'save', miss: 'big chance', red: 'red card', offside: 'offside', tackle: 'tackle', yellow: 'yellow card' };
console.log(`PIXKICKER Matchday ${A.day}: the best moments (${goals} goals in 16 matches)\n`);
console.log(`The best moments of PIXKICKER matchday ${A.day}. Every player you see commented their country on Instagram and plays in a real daily football league. Join free: comment your country under a post on Instagram @pixkicker, or play at pixkicker.app\n`);
console.log('0:00 Intro');
R.clips.forEach((c, i) => { const h = picks[i]; if (h) console.log(`${mmss(c.from)} ${h.minute}' ${nm(h.h)} v ${nm(h.a)}: ${verb[h.type] || h.type}${real(h) ? ' (real player ' + h.player + ')' : ''}${h.why.length ? ' - ' + h.why.join(', ') : ''}`); });
console.log(`${mmss(R.dur - 13)} All results of the day`);
console.log('\n#football #pixelart #indiegame #soccer #instagramgame');
