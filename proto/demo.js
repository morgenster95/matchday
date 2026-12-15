// Demo world shared by the match viewer and the web mockup:
// 32 real nations, some claimed by (fake) IG users, five matchdays already played, today = DAY.
import { makeRng, makePlayer, playMatch, rewards, roundRobin, upgradeCost, NATIONS, POS, MAIN, WORLD } from '../sim/match.js';

// LIVE: the real game (pixkicker.app sets PK_LAUNCH, the embedded viewer gets world=1): data/world.json from the bot loop
// ?arch=<date>: a finished day from data/archive/<date>.json (the same matches again, e.g. for the day cut-downs on YouTube)
const ARCH = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('arch') : null;
export const LIVE = typeof location !== 'undefined' && (/[?#&]world=1/.test(location.href) || !!globalThis.PK_LAUNCH || !!ARCH);
// ?cworld=clubdemo: a made-up world for the clubs reel (data/archive/clubdemo.json, tools/make-clubdemo.mjs); the real game never sets it
const CWORLD = typeof location !== 'undefined' ? (new URLSearchParams(location.search || '?' + location.hash.slice(1)).get('cworld') || '').replace(/[^a-z0-9_-]/g, '') : '';
const W0 = ARCH ? await fetch(new URL(`../data/archive/${ARCH}.json`, import.meta.url)).then((r) => r.json()).then((a) => ({ day: a.day, today: { date: a.date, slots: a.slots }, players: [{ handle: 'archive', nation: 'ZZZ', pos: 'MID', stats: {}, diary: [] }], teams: null })).catch(() => null)
  : LIVE ? await fetch(new URL(`../data/${CWORLD ? 'archive/' + CWORLD : 'world'}.json`, import.meta.url), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;
// ?club=<fixture id>: a match of the club league on the big screen. The two clubs are registered as pseudo nations ('~club-id') with their colours,
// the squads are the frozen ones of the fixture (same seed = same match for everybody). Only this one match is in the list.
const CLUBQ = typeof location !== 'undefined' ? new URLSearchParams(location.search || '?' + location.hash.slice(1)).get('club') : null;
const clubKit = (l) => { const sh = l.stripe === l.shield ? '#ffffff' : l.stripe; return { shirt: l.shield, shorts: sh, socks: sh }; };
function clubWorld(w) {
  const f = (w?.clubLeague?.fixtures || []).find((x) => x.id === CLUBQ); if (!f) return w;
  const by = Object.fromEntries((w.clubs || []).map((c) => [c.id, c])), H = by[f.h], A = by[f.a]; if (!H || !A) return w;
  const ch = '~' + f.h, ca = '~' + f.a;
  NATIONS[ch] = { name: H.name, kit: clubKit(H.logo) }; NATIONS[ca] = { name: A.name, kit: clubKit(A.logo) };
  const tm = (code, c) => ({ code, club: c.id, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0, form: [] });
  return { ...w, teams: [tm(ch, H), tm(ca, A)], rec: [], today: { date: new Date(f.ko).toISOString().slice(0, 10), slots: [{ h: ch, a: ca, seed: f.seed, lock: f.lock || undefined }] } };
}
const W = CLUBQ ? clubWorld(W0) : W0;
export const WORLD_DATA = W;
export const DAY = LIVE ? (W?.day || 0) : 6;
// launch mode (empty=1 in the URL or hash, or a live game nobody has joined yet): every nation is played by AI
export const EMPTY = typeof location !== 'undefined' && (/[?#&]empty=1/.test(location.href) || (LIVE && !W?.players?.length));
const wr = makeRng(20261210);
const SYL = ['ka', 'ro', 'mi', 'te', 'zo', 'lu', 'an', 've', 'do', 'ri', 'sa', 'no', 'ba', 'fe', 'ku', 'li', 'jo', 'pa'];
const TAIL = ['_fc', '.10', '_9', '', '.gol', '_7', '.ball', '99', '_kick', '23'];
const mkHandle = () => wr.pick(SYL) + wr.pick(SYL) + (wr() < 0.5 ? wr.pick(SYL) : '') + wr.pick(TAIL);

export const codes = Object.keys(NATIONS);
export const teams = codes.map((code, i) => {
  const n0 = i < 10 ? 4 + wr.int(26) : i < 20 ? 1 + wr.int(6) : 0;
  const n = EMPTY ? 0 : n0;
  const squad = [];
  for (let k = 0; k < n; k++) {
    const p = makePlayer(wr, mkHandle(), code, wr.weighted(POS, (q) => ({ GK: 1, DEF: 3, MID: 3, FWD: 3 }[q])));
    p.diary = []; p.form = []; p.assists = 0; p.joined = 1; // demo: everyone from day 1 (the real game starts the diary on the claim day)
    p.perk = wr() < 0.04 ? 'armband' : wr() < 0.05 ? 'boots' : null;
    squad.push(p);
  }
  return { code, squad, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0, form: [] };
});
export const team = (c) => teams.find((t) => t.code === c);
{
  const tr = makeRng(77);
  for (const t of teams) for (const p of t.squad) {
    p.tricks = [];
    if (p.pos === 'FWD' || p.pos === 'MID') { if (tr() < 0.35) p.tricks.push(tr.pick(['bicycle', 'header', 'chip'])); }
    if (tr() < 0.2) p.tricks.push('backflip');
  }
}
export const fixtures = roundRobin(codes).map((r) => r.slice(0, 16));
export const results = []; // [day] -> [{h,a,m}]

const ORD = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const STAT = { shoot: 'shooting', pass: 'passing', def: 'defending', gk: 'goalkeeping', pace: 'pace' };

function diaryDay(p, d, m, ti, rng) {
  const T = team(p.nation), opp = NATIONS[ti ? m.home : m.away].name;
  const [mine, theirs] = ti ? [m.score[1], m.score[0]] : m.score;
  const res = mine > theirs ? 'W' : mine === theirs ? 'D' : 'L';
  const played = m.xi[ti].includes(p);
  const goals = m.events.filter((e) => e.type === 'goal' && e.player === p.handle);
  const assists = m.events.filter((e) => e.type === 'goal' && e.assist === p.handle);
  const inj = m.events.find((e) => e.type === 'injury' && e.player === p.handle);
  let s;
  if (p.injured && !played) s = rng.pick([
    `Still with the physio. The ankle feels better. Watched the ${mine}-${theirs} against ${opp} from the stands.`,
    `Ice, stretching, more ice. The team played ${opp} without me: ${mine}-${theirs}.`]);
  else if (!played) s = rng.pick([
    `On the bench against ${opp}. Coach says my legs need rest. We ${res === 'W' ? 'won' : res === 'D' ? 'drew' : 'lost'} ${mine}-${theirs}.`,
    `Not in the starting eleven today. I cheered from the bench. ${mine}-${theirs} against ${opp}.`]);
  else if (goals.length) s = `${res === 'W' ? 'We beat' : res === 'D' ? 'We drew with' : 'We lost to'} ${opp} ${mine}-${theirs}. I scored in the ${ORD(goals[0].minute)} minute` +
    (goals.length > 1 ? ` and again in the ${ORD(goals[1].minute)}!` : '.') + (res === 'W' ? ' The fans sang my name all the way to the bus.' : ' It was not enough.');
  else if (assists.length) s = `${opp}, ${mine}-${theirs}. My pass set up the goal in the ${ORD(assists[0].minute)} minute. Best feeling in the world.`;
  else if (res === 'W') s = rng.pick([`We beat ${opp} ${mine}-${theirs}. Ninety minutes of running. I slept on the bus.`, `${mine}-${theirs} win against ${opp}. Coach shook every hand in the locker room.`]);
  else if (res === 'D') s = `${mine}-${theirs} against ${opp}. A point is a point, but we wanted more.`;
  else s = rng.pick([`We lost ${mine}-${theirs} to ${opp}. Long ride home. Nobody talked.`, `${opp} were better today. ${mine}-${theirs}. Extra training tomorrow.`]);
  if (m.motm === p.handle) s += ' Player of the match!';
  if (inj) s += ` Then I went down in the ${ORD(inj.minute)} minute. Out for ${inj.days} days.`;
  p.diary.push({ day: d, text: s });
  p.form.push(played ? res : '-');
}

for (let d = 1; d <= (LIVE ? 0 : DAY); d++) {
  const rng = makeRng(500 + d);
  const today = fixtures[d - 1].map(([h, a], i) => ({ h, a, m: playMatch(team(h), team(a), makeRng(d * 1000 + i)) }));
  results.push(today);
  if (d === DAY) break; // today's matches are shown in the viewer, not applied yet
  for (const { h, a, m } of today) {
    const H = team(h), A = team(a);
    const [g0, g1] = m.score;
    for (const [T, f, ag] of [[H, g0, g1], [A, g1, g0]]) {
      T.P++; T.GF += f; T.GA += ag;
      if (f > ag) { T.W++; T.Pts += 3; T.form.push('W'); } else if (f === ag) { T.D++; T.Pts++; T.form.push('D'); } else { T.L++; T.form.push('L'); }
    }
    const pay = rewards(m, [H.squad, A.squad]);
    for (const e of m.events) if (e.type === 'goal') {
      const s = [...H.squad, ...A.squad].find((p) => p.handle === e.player); if (s) s.goals++;
      const as = [...H.squad, ...A.squad].find((p) => p.handle === e.assist); if (as) as.assists++;
    }
    for (const [ti, T] of [[0, H], [1, A]]) for (const p of T.squad) {
      if (p.joined > d) continue;
      if (m.xi[ti].includes(p)) p.apps++;
      diaryDay(p, d, m, ti, rng);
      p.coins += pay.get(p.handle) || 0;
      // most players spend; some save up
      const k = MAIN[p.pos];
      if (rng() < 0.6 && p.coins >= upgradeCost(p.stats[k])) {
        let n = 0, c = 0;
        while (p.coins >= upgradeCost(p.stats[k])) { c += upgradeCost(p.stats[k]); p.coins -= upgradeCost(p.stats[k]); p.stats[k]++; n++; }
        p.diary.at(-1).text += ` Spent ${c} coins on ${STAT[k]} drills (${p.stats[k]} now).`;
      }
      if (p.injured) p.injured--;
      const inj = m.events.find((e) => e.type === 'injury' && e.player === p.handle);
      if (inj) p.injured = inj.days;
    }
  }
}

// ---------- live world ----------
// today's slots are already in kick-off order; a slot is replayed only once the bot has locked it (frozen squads + seed)
function liveWorld() {
  const players = (W?.players || []).map((p) => ({ ...p, diary: p.diary.map(([day, text]) => ({ day, text })) }));
  const T = (W?.teams || codes.map((code) => ({ code, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0, form: [] })))
    .map((t) => ({ ...t, form: [...(t.form || [])], squad: players.filter((p) => (t.club ? p.club === t.club : p.nation === t.code)) }));
  const replay = (s) => { WORLD.reserve = s.lock.level.reserve; WORLD.aiOnly = s.lock.level.aiOnly;
    const m = playMatch({ code: s.h, subs: !!s.lock.subs, v2: !!s.lock.v2, v3: !!s.lock.v3, v4: !!s.lock.v4, keep: !!s.lock.keep, squad: s.lock.squads[0] }, { code: s.a, subs: !!s.lock.subs, v2: !!s.lock.v2, v3: !!s.lock.v3, v4: !!s.lock.v4, keep: !!s.lock.keep, squad: s.lock.squads[1] }, makeRng(s.seed));
    if (s.events) { m.events = s.events; m.score = s.score; }   // an archived match plays its stored events, whatever the simulation code does later
    return m; };
  let today = W?.today, preseason = false;
  if (!today) { // before the first matchday: friendlies of nobody's players, shown as replays
    preseason = true;
    const d = new Date(Date.now() - 86400e3).toISOString().slice(0, 10);
    today = { date: d, slots: fixtures[0].map(([h, a], i) => ({ h, a, seed: 900 + i, lock: { level: { reserve: 46, aiOnly: 41 }, squads: [[], []] } })) };
  }
  // before a match is locked the TV shows a friendly of the same pairing (nobody's players), so the screen is never black
  const friendly = (s, i) => { WORLD.reserve = 46; WORLD.aiOnly = 41; return playMatch({ code: s.h, squad: [] }, { code: s.a, squad: [] }, makeRng(900 + i)); };
  // before a match is locked the TV shows a recording: the last meeting of the two teams, else a recent match of one of them, else a friendly
  const recs = W?.rec || [], teamReal = (c) => (W?.players || []).filter((p) => p.nation === c).length;
  const recFor = (s, i) => {
    if (!recs.length) return null;
    const score = (r) => (((r.h === s.h && r.a === s.a) || (r.h === s.a && r.a === s.h)) ? 100 : 0) + [s.h, s.a].reduce((t, c) => t + (c === r.h || c === r.a ? 10 + teamReal(c) : 0), 0) + r.lock.squads.flat().length + ((i * 7 + recs.indexOf(r) * 3) % 5) * 0.1;
    return [...recs].sort((x, y) => score(y) - score(x))[0];
  };
  const M = today.slots.map((s, i) => {
    if (s.lock) return { h: s.h, a: s.a, m: replay(s), fm: null };
    const r = recFor(s, i);
    if (!r) return { h: s.h, a: s.a, m: null, fm: friendly(s, i), fmTag: 'FRIENDLY' };
    const h2h = (r.h === s.h && r.a === s.a) || (r.h === s.a && r.a === s.h);
    return { h: s.h, a: s.a, m: null, fm: replay(r), fmH: r.h, fmA: r.a, fmTag: h2h ? 'LAST MEETING' : 'REPLAY' };
  });
  return { players, T, M, start: Date.parse(`${today.date}T00:00:00Z`), preseason };
}
const LW = LIVE ? liveWorld() : null;
export const PRESEASON = !!LW?.preseason;
export const DAYSTART = LW ? LW.start : Date.UTC(2026, 11, 10);
if (LW) { teams.length = 0; teams.push(...LW.T); }
export const matches = LW ? LW.M : results[DAY - 1]; // today's 16 matches
export const allPlayers = teams.flatMap((t) => t.squad);
export const table = () => [...teams].sort((x, y) => y.Pts - x.Pts || (y.GF - y.GA) - (x.GF - x.GA) || y.GF - x.GF);
export const scorers = () => [...allPlayers].sort((x, y) => y.goals - x.goals || y.assists - x.assists).slice(0, 10);
