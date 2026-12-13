// data/archive/clubdemo.json: a MADE-UP club match for the clubs reel (Harbour Hawks v Iron Owls, anonymous players, the viewer runs with anon=1).
// node tools/make-clubdemo.mjs   (a goal-rich seed is searched; the file looks like data/world.json so the viewer takes it with ?cworld=clubdemo)
import { newState, snap, publicWorld } from '../engine/game.js';
import { markReady, scheduleClubs, advanceClubs, replayClub } from '../engine/clubleague.js';
import fs from 'node:fs';
const POSS = ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD'], NAT = ['CZE', 'BRA', 'ENG', 'ESP', 'GER', 'ITA', 'FRA', 'POR', 'NED', 'ARG', 'MEX'];
const CL = [['harbour-hawks', 'Harbour Hawks', { shield: '#2c63d6', stripe: '#ffd84a', icon: 'anchor', pattern: 'fess' }], ['iron-owls', 'Iron Owls', { shield: '#c8483a', stripe: '#ffffff', icon: 'knight', pattern: 'pale' }]];
const st = newState(); st.day = 8;
CL.forEach(([id, name, logo], c) => { st.clubs[id] = { id, name, logo, open: true, captain: `x${c}_0`, members: [], createdDay: 1 };
  for (let i = 0; i < 11; i++) { const h = `x${c}_${i}`; st.players[h] = { handle: h, nation: NAT[(i + c * 3) % NAT.length], pos: POSS[i], club: id, stats: { pace: 55 + (i * 3 + c * 5) % 12, shoot: 56 + (i * 5 + c * 2) % 14, pass: 55 + (i * 7) % 12, def: 55 + (i * 4 + c) % 12, gk: 58 + c }, fatigue: 0, injured: 0, coins: 0, diary: [], goals: 0, assists: 0, tricks: [] }; st.clubs[id].members.push(h); } });
const ms = Date.parse('2026-12-14T12:00:00Z'), T = { day: 8, date: '2026-12-14' };
markReady(st, ms); const f = scheduleClubs(st, T, ms)[0]; advanceClubs(st, T, f.ko - 4 * 60000, snap, { reserve: 46, aiOnly: 41 });
const F = st.clubLeague.fixtures[0]; let best = null;
for (let s = 1; s < 400; s++) { F.seed = s; const m = replayClub(F), g = m.events.filter((e) => e.type === 'goal'), sc = m.score; if (sc[0] > 0 && sc[1] > 0 && g.length >= 4 && g.length <= 6 && Math.abs(sc[0] - sc[1]) <= 1) { best = s; break; } }
F.seed = best || 1; console.log('seed', F.seed, replayClub(F).score);
const w = publicWorld(st); fs.writeFileSync('data/archive/clubdemo.json', JSON.stringify(w)); console.log('fixture', w.clubLeague.fixtures[0].id, w.clubLeague.fixtures[0].h, w.clubLeague.fixtures[0].a);
