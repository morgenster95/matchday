// PIXKICKER game core: players from Instagram comments, one matchday per UTC day, evening settlement.
// The state lives in data/state.json (git), the bot loop (tools/loop.sh) calls step() every ~5 minutes.
//
// Day timeline (UTC): 00:00 new matchday (fixtures, kick-off order) · 13:00-20:30 (from 2026-12-14: 08:00-20:30, 26 matches) a kick-off every 30 min,
// each match is locked (squads frozen, result computed) ~10 min before kick-off · 21:00 evening edition
// (table, coins, diaries, injuries). The web replays every locked match from the same frozen squads and seed,
// so everyone sees the same match and the same result.
import { highlightsOf } from './highlights.js';
import { NATIONS, POS, XI_SHAPE, MAIN, WORLD, makeRng, makePlayer, playMatch, rewards, roundRobin, setWorldLevel, upgradeCost, overall } from '../sim/match.js';
import { applyOrder } from './shop.js';
import { applyClubOrder, publicClubs } from './clubs.js';
import { markReady, scheduleClubs, advanceClubs, closeClubDay, publicLeague } from './clubleague.js';
import { nationsIn, positionIn, hasWord, nationName } from './nations.js';
import { kickoff, EVENING, firstKo, matchesOn, hhmm } from '../proto/schedule.js';

export const CODES = Object.keys(NATIONS);
export const MATCHES = 16;                            // matches a day: 32 nations play, the rest of the world rests and takes turns
export const SEASON_DAYS = 30;
export const LOCK_MIN = 10;
export const V4_FROM = '2026-12-12';               // engine v4 (sim/play4.js) for matchdays from this date on; earlier locks replay with v3                          // lock a match this many minutes before kick-off
export const TRAIN_COINS = 15;
const isTrainPost = (state, id) => (state.trainPosts || []).includes(id) || (state.trainOncePosts || []).includes(id);
export const START_COINS = 20;
export const SWITCH_HOURS = 24;
export const SITE = 'pixkicker.app';
const POSN = { GK: 'goalkeeper', DEF: 'defender', MID: 'midfielder', FWD: 'striker' };
const STATN = { pace: 'speed', shoot: 'shooting', pass: 'passing', def: 'defending', gk: 'goalkeeping' };

export function newState() {
  return {
    version: 1, day: 0, season: 1, players: {}, teams: Object.fromEntries(CODES.map((c) => [c, blankRow()])),
    today: null, history: [], seasons: [], trainPosts: [], seenComments: [], mediaCounts: {}, commandsDone: [], news: [], clubs: {},
  };
}
const blankRow = () => ({ last: 0, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0, form: [] });

const dateKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayStartMs = (date) => Date.parse(`${date}T00:00:00Z`);
const hash = (s) => [...s].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 2166136261);
export const squadOf = (state, code) => Object.values(state.players).filter((p) => p.nation === code);

// one diary entry per day: entries of the same day are joined
export function addEntry(p, day, text) {
  const last = p.diary.at(-1);
  if (last && last[0] === day) last[1] += ` ${text}`; else p.diary.push([day, text]);
}

// ---------- the matchday ----------
export function startDay(state, nowMs) {
  const date = dateKey(nowMs);
  state.day++;
  if (state.day > 1 && (state.day - 1) % SEASON_DAYS === 0) newSeason(state);
  const real = (c) => squadOf(state, c).length;
  // 32 of the nations play today: the longer a nation has waited (and the more players it has), the likelier it is drawn
  const score = (c) => (state.day - (state.teams[c].last || 0)) * (1 + Math.min(real(c), 5)) + (hash(`${date}:${c}`) % 1000) / 1000;
  const picked = [...CODES].sort((x, y) => score(y) - score(x)).slice(0, matchesOn(dayStartMs(date)) * 2);
  picked.sort((x, y) => hash(`${date}:p:${x}`) - hash(`${date}:p:${y}`));
  const pairs = []; for (let i = 0; i < picked.length; i += 2) pairs.push({ h: picked[i], a: picked[i + 1], i: i / 2 });
  // prime time: the matches with the most real players kick off last
  const order = pairs.sort((x, y) => real(x.h) + real(x.a) - (real(y.h) + real(y.a)) || x.i - y.i);
  state.today = { date, day: state.day, season: state.season, slots: order.map(({ h, a }, s) => ({ h, a, seed: hash(`${date}:${s}:${h}${a}`), lock: null })), settled: false };
  return state.today;
}

function newSeason(state) {
  const table = sortedTable(state);
  state.seasons.push({ season: state.season, champion: table[0].code, table: table.map((r) => [r.code, r.Pts]) });
  state.news.push({ day: state.day, kind: 'season', text: `${nationName(table[0].code)} won season ${state.season}! A new season starts today.` });
  state.season++;
  for (const c of CODES) state.teams[c] = blankRow();
}

export const sortedTable = (state) => CODES.map((code) => ({ code, ...state.teams[code] }))
  .sort((x, y) => y.Pts - x.Pts || (y.GF - y.GA) - (x.GF - x.GA) || y.GF - x.GF || x.code.localeCompare(y.code));

// what playMatch needs, nothing else (the web gets exactly this)
// activity: who claimed the player and keeps training and playing starts before an equally good inactive one (read by pickXI, frozen in the lock)
export const activity = (p) => (p.ownerUid ? 8 : 0) + Math.min(6, p.trainings || 0) + Math.min(6, p.apps || 0);
// what other people see of a patron's perks (cosmetics only; the LED message is public only after approval)
const perksOf = (p) => { const { cel, trail, frame } = p.perks || {}; return { ...(cel ? { cel } : {}), ...(trail ? { trail } : {}), ...(frame ? { frame } : {}) }; };
export const snap = (p) => ({ act: activity(p), handle: p.handle, nation: p.nation, pos: p.pos, stats: { ...p.stats }, fatigue: p.fatigue, injured: p.injured, tricks: [...(p.tricks || [])], style: { ...(p.style || {}) }, ...(p.patron ? { patron: p.patron, perks: perksOf(p) } : {}) });

export function worldLevel(state) {
  const all = Object.values(state.players);
  if (all.length) setWorldLevel(all.reduce((s, p) => s + Math.max(...Object.values(p.stats)), 0) / all.length);
  else { WORLD.reserve = 46; WORLD.aiOnly = 41; }
  return { reserve: WORLD.reserve, aiOnly: WORLD.aiOnly };
}

// the same function runs on the web: frozen squads + seed + level -> the same match
export function replay(slot) {
  const L = slot.lock;
  WORLD.reserve = L.level.reserve; WORLD.aiOnly = L.level.aiOnly;
  return playMatch({ code: slot.h, subs: !!L.subs, v2: !!L.v2, v3: !!L.v3, v4: !!L.v4, keep: !!L.keep, squad: L.squads[0].map((p) => ({ ...p, stats: { ...p.stats } })) },
    { code: slot.a, subs: !!L.subs, v2: !!L.v2, v3: !!L.v3, v4: !!L.v4, keep: !!L.keep, squad: L.squads[1].map((p) => ({ ...p, stats: { ...p.stats } })) }, makeRng(slot.seed));
}

// Real players come first. A nation with players that is not in today's draw (its first player joined later) takes the place of
// a nation without players in a slot that is not locked yet. Only if every free slot already holds nations with players, the one
// that has waited least for its turn (waiting days x players) gives way, and only to a nation that has waited longer.
const priority = (state, c) => (state.day - (state.teams[c].last || 0)) * (1 + Math.min(squadOf(state, c).length, 5));
export function ensurePlayers(state) {
  const T = state.today; if (!T || T.settled) return [];
  const real = (c) => squadOf(state, c).length, log = [];
  const playing = () => new Set(T.slots.flatMap((x) => [x.h, x.a]));
  const waiting = CODES.filter((c) => real(c) && !playing().has(c)).sort((x, y) => priority(state, y) - priority(state, x) || real(y) - real(x) || x.localeCompare(y));
  for (const c of waiting) {
    const free = T.slots.filter((x) => !x.lock).flatMap((x) => [[x, 'h'], [x, 'a']]);
    const empty = free.filter(([x, k]) => !real(x[k]));
    const pool = empty.length ? empty : free.filter(([x, k]) => priority(state, x[k]) < priority(state, c)).sort((m, n) => priority(state, m[0][m[1]]) - priority(state, n[0][n[1]]));
    const pick = empty.length ? empty.sort((m, n) => real(m[0].h) + real(m[0].a) - (real(n[0].h) + real(n[0].a)))[0] : pool[0];
    if (!pick) continue;
    const [slot, k] = pick, old = slot[k]; slot[k] = c; log.push(`${c} joins today's match (${slot.h}-${slot.a}, replaces ${old})`);
  }
  // prime time: matches that are not locked yet are re-sorted, the ones with the most real players kick off last
  const idx = T.slots.map((x, i) => i).filter((i) => !T.slots[i].lock), pool = idx.map((i) => T.slots[i]);
  const w = (x) => real(x.h) + real(x.a), sorted = pool.map((x, i) => ({ x, i })).sort((m, n) => w(m.x) - w(n.x) || m.i - n.i).map((o) => o.x);
  idx.forEach((i, k) => { T.slots[i] = sorted[k]; });
  return log;
}

// what is kept of a played match: score, man of the match, who played, the events and the match statistics of the real players
const resultOf = (m, strip) => {
  const pl = m.played || m.xi, real = new Set(pl.flat().filter((p) => !p.ai).map((p) => p.handle)), stats = {};
  for (const h of real) if (m.stats?.[h]) stats[h] = m.stats[h];
  return { score: m.score, motm: m.motm, xi: pl.map((x) => x.filter((p) => !p.ai).map((p) => p.handle)), events: strip ? m.events.map((e) => ({ ...e, chain: undefined, y: undefined })) : m.events, stats };
};

export function lockDue(state, nowMs) {
  const T = state.today; if (!T) return [];
  const out = [];
  T.slots.forEach((s, i) => {
    if (s.lock || nowMs < kickoff(dayStartMs(T.date), i) - LOCK_MIN * 60000) return;
    s.lock = { at: new Date(nowMs).toISOString(), subs: true, v2: true, v3: true, v4: T.date >= V4_FROM, keep: true, level: worldLevel(state), squads: [squadOf(state, s.h).map(snap), squadOf(state, s.a).map(snap)] };
    const m = replay(s);
    s.result = resultOf(m, true);
    out.push(s);
  });
  return out;
}

const ORD = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

function diaryLine(p, slot, ti, rng) {
  const r = slot.result, opp = nationName(ti ? slot.h : slot.a);
  const [mine, theirs] = ti ? [r.score[1], r.score[0]] : r.score;
  const res = mine > theirs ? 'W' : mine === theirs ? 'D' : 'L';
  const played = r.xi[ti].includes(p.handle);
  const goals = r.events.filter((e) => e.type === 'goal' && e.player === p.handle);
  const assists = r.events.filter((e) => e.type === 'goal' && e.assist === p.handle);
  const inj = r.events.find((e) => e.type === 'injury' && e.player === p.handle);
  let s;
  if (p.injured && !played) s = rng.pick([
    `Still with the physio. The ankle feels better. Watched the ${mine}-${theirs} against ${opp} from the stands.`,
    `Ice, stretching, more ice. The team played ${opp} without me: ${mine}-${theirs}.`]);
  else if (!played) s = rng.pick([
    `On the bench against ${opp}. Coach says my legs need rest. We ${res === 'W' ? 'won' : res === 'D' ? 'drew' : 'lost'} ${mine}-${theirs}.`,
    `Not in the starting eleven today. I cheered from the bench. ${mine}-${theirs} against ${opp}.`]);
  else if (goals.length) {
    const trick = goals[0].trick === 'bicycle' ? ' with a bicycle kick' : goals[0].trick === 'header' ? ' with a diving header' : goals[0].trick === 'chip' ? ' with a chip over the keeper' : '';
    s = `${res === 'W' ? 'We beat' : res === 'D' ? 'We drew with' : 'We lost to'} ${opp} ${mine}-${theirs}. I scored in the ${ORD(goals[0].minute)} minute${trick}` +
      (goals.length > 1 ? ` and again in the ${ORD(goals[1].minute)}!` : '.') + (res === 'W' ? ' The fans sang my name all the way to the bus.' : ' It was not enough.');
  } else if (assists.length) s = `${opp}, ${mine}-${theirs}. My pass set up the goal in the ${ORD(assists[0].minute)} minute. Best feeling in the world.`;
  else if (res === 'W') s = rng.pick([`We beat ${opp} ${mine}-${theirs}. Ninety minutes of running. I slept on the bus.`, `${mine}-${theirs} win against ${opp}. Coach shook every hand in the locker room.`]);
  else if (res === 'D') s = rng.pick([`${mine}-${theirs} against ${opp}. A point is a point, but we wanted more.`, `A ${mine}-${theirs} draw with ${opp}. Tired legs, honest work.`]);
  else s = rng.pick([`We lost ${mine}-${theirs} to ${opp}. Long ride home. Nobody talked.`, `${opp} were better today. ${mine}-${theirs}. Extra training tomorrow.`]);
  if (r.motm === p.handle) s += ' Player of the match!';
  if (inj) s += ` Then I went down in the ${ORD(inj.minute)} minute. Out for ${inj.days} day${inj.days > 1 ? 's' : ''}.`;
  return { s, res: played ? res : '-', played };
}

// Everything a finished match changes: the league table, the real players' statistics, coins, diary, injuries and tiredness.
// Runs 28 minutes after kick-off (see step), at the latest in the evening edition. Once per match (`s.fin`).
export const MATCH_MIN = 28;
function finishSlot(state, T, s, rng) {
  s.fin = true;
    const r = s.result, [g0, g1] = r.score;
    for (const [code, f, a] of [[s.h, g0, g1], [s.a, g1, g0]]) {
      const t = state.teams[code];
      t.last = T.day; t.P++; t.GF += f; t.GA += a;
      if (f > a) { t.W++; t.Pts += 3; t.form.push('W'); } else if (f === a) { t.D++; t.Pts++; t.form.push('D'); } else { t.L++; t.form.push('L'); }
      t.form = t.form.slice(-10);
    }
    // coins: rewards() wants the squads and the XI as player objects
    const sq = s.lock.squads.map((list) => list.map((x) => state.players[x.handle]).filter(Boolean));
    const xiObj = r.xi.map((list) => list.map((h) => state.players[h] || { handle: h, ai: true }));
    const pay = rewards({ score: r.score, events: r.events, motm: r.motm, xi: xiObj, stats: r.stats }, sq);
    for (const ti of [0, 1]) for (const p of sq[ti]) {
      const d = diaryLine(p, s, ti, rng);
      if (d.played) p.apps++;
      p.form = [...(p.form || []), d.res].slice(-10);
      for (const e of r.events) if (e.type === 'goal') { if (e.player === p.handle) p.goals++; if (e.assist === p.handle) p.assists++; }
      if (r.motm === p.handle) p.motm = (p.motm || 0) + 1;
      if (d.played) {   // real statistics, counted after every match
        const t = p.st = p.st || { shots: 0, onTarget: 0, saves: 0, conceded: 0, cs: 0, yellow: 0, goalsFor: 0 };
        const against = r.score[ti ? 0 : 1];
        for (const e of r.events) {
          if (e.player === p.handle && (e.type === 'goal' || e.type === 'save' || e.type === 'miss')) { t.shots++; if (e.type !== 'miss') t.onTarget++; }
          if (e.player === p.handle && e.type === 'yellow') t.yellow++;
          if (p.pos === 'GK' && e.keeper === p.handle && e.type === 'save') t.saves++;
          if (e.player === p.handle && e.type === 'red') t.red = (t.red || 0) + 1;
          if (e.player === p.handle && e.type === 'offside') t.offside = (t.offside || 0) + 1;
          if (e.player === p.handle && e.pen && e.type === 'goal') t.penGoals = (t.penGoals || 0) + 1;
          if (e.player === p.handle && e.pen && e.type !== 'goal') t.penMiss = (t.penMiss || 0) + 1;
        }
        const mine = r.events.filter((e) => e.type === 'goal' && e.player === p.handle).length;
        if (mine >= 3) t.hat = (t.hat || 0) + 1;
        const ms = r.stats?.[p.handle]; if (ms) { t.tackles = (t.tackles || 0) + ms.tackles; t.passes = (t.passes || 0) + ms.passes; t.passOk = (t.passOk || 0) + ms.passOk; }
        const timed = ms && ms.min !== undefined, mine2 = timed ? ms.conceded : against, long = timed ? ms.min >= 30 : true;   // goals conceded while he was on, clean sheet from 30 minutes
        if (p.pos === 'GK') t.conceded += mine2;
        if ((p.pos === 'GK' || p.pos === 'DEF') && mine2 === 0 && long) t.cs++;
      }
      const coins = pay.get(p.handle) || 0;
      p.coins += coins;
      let text = `${d.s} +${coins} coins.`;
      // coins wait for the player: only the owner spends them on the web (claim with Google + code, user 10. 12.)
      addEntry(p, T.day, text);
      if (p.injured) p.injured--;
      const inj = r.events.find((e) => e.type === 'injury' && e.player === p.handle);
      if (inj) p.injured = inj.days;
      p.fatigue = d.played ? Math.min(1, (p.fatigue || 0) + 0.35) : Math.max(0, (p.fatigue || 0) - 0.5);
    }
}

export function settle(state) {
  const T = state.today; if (!T || T.settled) return null;
  const rng = makeRng(hash(`settle:${T.date}`));
  const results = [];
  for (const s of T.slots) {
    if (!s.lock) { s.lock = { at: null, subs: true, v2: true, v3: true, v4: T.date >= V4_FROM, keep: true, level: worldLevel(state), squads: [squadOf(state, s.h).map(snap), squadOf(state, s.a).map(snap)] }; const m = replay(s); s.result = resultOf(m, false); }
    const r = s.result;
    if (!s.fin) finishSlot(state, T, s, makeRng(hash(`fin:${T.date}:${s.h}${s.a}`)));
    results.push({ h: s.h, a: s.a, score: r.score, goals: r.events.filter((e) => e.type === 'goal').map((e) => [e.minute, e.team, e.player, e.assist || null, e.trick || null]), motm: r.motm });
  }
  // players who joined after their nation's match was locked
  for (const p of Object.values(state.players)) if (!p.diary.some(([d]) => d === T.day)) addEntry(p, T.day, T.slots.some((x) => x.h === p.nation || x.a === p.nation) ? 'Watched the match from the stands. My first match is coming up.' : `Rest day. ${nationName(p.nation)} was not drawn today. Nations take turns, so our match is coming up.`);
  // the last two days stay replayable (seed + frozen squads): the web shows them as recordings before a match goes live
  state.history.push({ day: T.day, date: T.date, season: T.season, results, hl: highlightsOf(T.slots), rec: T.slots.map((s) => ({ h: s.h, a: s.a, seed: s.seed, lock: { level: s.lock.level, squads: s.lock.squads, subs: !!s.lock.subs, v2: !!s.lock.v2, v3: !!s.lock.v3, v4: !!s.lock.v4, keep: !!s.lock.keep } })) });
  for (const h of state.history.slice(0, -2)) delete h.rec;
  closeClubDay(state, T);   // club league: the club day is closed in the evening edition (the matches themselves run in step, see clubleague.js)
  T.settled = true;
  return results;
}

// ---------- the loop step: call every few minutes ----------
export function step(state, nowMs) {
  const log = [];
  const date = dateKey(nowMs);
  for (const c of CODES) if (!state.teams[c]) state.teams[c] = blankRow(); // nations added later
  // nations were added before anything was played today: draw today's fixtures again
  if (state.today && !state.today.settled && state.today.slots.length !== matchesOn(dayStartMs(state.today.date)) && !state.today.slots.some((x) => x.lock)) { state.day--; state.today = null; log.push('fixtures redrawn for the new nation list'); }
  if (state.today && !state.today.settled && (state.today.date < date || nowMs >= dayStartMs(state.today.date) + EVENING * 60000)) {
    settle(state); log.push(`evening edition: day ${state.today.day} settled`);
  }
  // the very first matchday starts only if it can be played in full (launch after the first kick-off = preseason until midnight)
  const late = !state.today && !(state.history && state.history.length) && nowMs - dayStartMs(date) > (firstKo(dayStartMs(date)) - LOCK_MIN) * 60000;
  if (late) log.push('preseason: the first matchday starts at 00:00 UTC');
  else if (!state.today || (state.today.date < date && state.today.settled)) { startDay(state, nowMs); log.push(`day ${state.day} (${date}) started`); }
  log.push(...ensurePlayers(state));
  for (const s of lockDue(state, nowMs)) log.push(`locked ${s.h}-${s.a}: ${s.result.score.join('-')}`);
  // club league: club matches are announced when two clubs can be paired, kick off 30 min after both have 11 players, locked 5 min before and finished 28 min after kick-off
  { const Tc = state.today || { day: state.day, date: dateKey(nowMs) }; markReady(state, nowMs); for (const f of scheduleClubs(state, Tc, nowMs)) log.push(`club match announced ${f.h}-${f.a} for ${new Date(f.ko).toISOString().slice(11, 16)} UTC`); for (const f of advanceClubs(state, Tc, nowMs, snap, worldLevel(state))) log.push(`club match finished ${f.h}-${f.a}: ${f.result.score.join('-')}`); }
  // a match that has been played to the end counts right away: statistics, coins, table (not only in the evening edition)
  const T = state.today;
  if (T && !T.settled) T.slots.forEach((s, i) => { if (s.lock && s.result && !s.fin && nowMs >= kickoff(dayStartMs(T.date), i) + MATCH_MIN * 60000) { finishSlot(state, T, s, makeRng(hash(`fin:${T.date}:${s.h}${s.a}`))); log.push(`finished ${s.h}-${s.a}: stats counted`); } });
  return log;
}

// ---------- comments ----------
function pickPos(state, nation, wanted, seed) {
  if (wanted) return wanted;
  const sq = squadOf(state, nation), n = sq.length + 1;
  let best = null, bestNeed = -Infinity;
  POS.forEach((pos, i) => {
    const need = XI_SHAPE[pos] * n / 11 - sq.filter((p) => p.pos === pos).length + ((seed >> i) & 1) * 0.01;
    if (need > bestNeed) { best = pos; bestNeed = need; }
  });
  return best;
}

// Times and opponents change while players join (the draw is corrected during the day), so the bot never promises a kick-off time.
export function nextMatch() {
  return { when: 'comes when your nation is drawn. The draw changes through the day, so watch the match list on the site', opp: null };
}

const vsOpp = (n) => (n.opp ? ` against ${nationName(n.opp)}` : '');

// c = { id, text, username, userId, timestamp }; returns { type, reply?, player? } or null
export function applyComment(state, c, nowMs = Date.now()) {
  const handle = String(c.username || '').toLowerCase();
  if (!handle || state.seenComments.includes(c.id)) return null;
  state.seenComments.push(c.id);
  const text = c.text || '';
  const p = state.players[handle] || Object.values(state.players).find((x) => c.userId && x.igId === c.userId);
  const code = (text.toUpperCase().match(/\bPK-[A-Z0-9]{4}\b/) || [])[0];
  if (code) return { type: 'claim', code, handle, player: p || null };
  const { nations } = nationsIn(text);
  if (!p) {
    if ((hasWord(text, 'train') || hasWord(text, 'training')) && isTrainPost(state, c.mediaId)) return { type: 'needplayer', reply: `@${handle}, training is for players. Comment your country on one of our other posts to get your footballer first, then come back here and comment TRAIN. 💪` };
    if (nations.length > 1) return { type: 'ask', reply: `@${handle}, we spotted ${nations.slice(0, 3).map(nationName).join(' and ')} in your comment. Which country do you play for? Comment just one and your footballer is ready.` };
    if (nations.length === 0) {
      const t = text.trim();
      if (t.length < 4 || t.length > 30 || t.split(/\s+/).length > 3 || !/^[\p{L} .'-]+$/u.test(t)) return null; // a short country-like word only
      return { type: 'unknown', reply: `@${handle}, ${t} is not in the league yet. We play with ${CODES.length} nations: ${Object.values(NATIONS).map((n) => n.name).join(', ')}. Comment one of them and your footballer is ready.` };
    }
    if (nations.length !== 1) return null;
    const nation = nations[0];
    const seed = hash(handle);
    const pos = pickPos(state, nation, positionIn(text), seed);
    const np = makePlayer(makeRng(seed), handle, nation, pos);
    np.tricks = []; np.assists = 0; np.form = []; np.diary = []; np.motm = 0; np.trainings = 0; np.coins = START_COINS; np.startBonus = true;
    Object.assign(np, { igId: c.userId || null, joinedAt: new Date(nowMs).toISOString(), joinedDay: state.day, switchUsed: false, comment: c.id });
    state.players[handle] = np;
    const nm = nextMatch(state, nation, nowMs);
    addEntry(np, state.day, `Signed for ${nationName(nation)} today as a ${POSN[pos]}. The shirt fits. A welcome gift of ${START_COINS} coins is in the locker. First match ${nm.when}${vsOpp(nm)}.`);
    return { type: 'enlist', player: np, reply: `⚽ Welcome to ${nationName(nation)}, @${handle}! You're a ${POSN[pos]} now. First match ${nm.when}${vsOpp(nm)}. Claim your player on ${SITE} to change the role, train and shop. Don't forget to follow @pixkicker for match news! 🔔` };
  }
  if (!p.igId && c.userId) p.igId = c.userId;
  // TRAIN counts only under our training posts (queue items with train: true, user 10. 12.); elsewhere it is ignored
  if ((hasWord(text, 'train') || hasWord(text, 'training')) && isTrainPost(state, c.mediaId)) {
    if ((state.trainOncePosts || []).includes(c.mediaId)) {   // a one-time session: every such post pays once per player (user 13. 12.), next to the daily one
      const done = (p.trainedPosts ||= []);
      if (done.includes(c.mediaId)) return { type: 'trained', reply: `@${handle}, you already trained under this post. Watch for our next training post. 💪` };
      done.push(c.mediaId); p.trainings = (p.trainings || 0) + 1; p.coins += TRAIN_COINS;
      addEntry(p, state.day, `Extra training on my own. +${TRAIN_COINS} coins.`);
      return { type: 'train', player: p, reply: `💪 Training done, @${handle}! +${TRAIN_COINS} coins (${p.coins} now). Trainings: ${p.trainings}. Next session: our next training post.` };
    }
    const today = dateKey(nowMs);
    if (p.lastTrain === today) return { type: 'trained', reply: `@${handle}, you already trained today. Rest up, the next session opens at 00:00 UTC.` };
    p.lastTrain = today; p.trainings = (p.trainings || 0) + 1; p.coins += TRAIN_COINS;
    addEntry(p, state.day, `Extra training on my own. +${TRAIN_COINS} coins.`);
    return { type: 'train', player: p, reply: `💪 Training done, @${handle}! +${TRAIN_COINS} coins (${p.coins} now). Trainings: ${p.trainings}. See you tomorrow.` };
  }
  return null;
}

// ---------- claim and orders (Firestore is read by the bot, see bot/poll.mjs) ----------
export function confirmClaim(state, handle, uid) {
  const p = state.players[handle]; if (!p || !uid) return false;
  if (p.ownerUid === uid) return true;
  p.ownerUid = uid; p.claimedDay = state.day;
  addEntry(p, state.day, 'Signed my contract in person today. From now on I decide how I train.');
  return true;
}
// orders from orders/{uid}; only the owner's orders count. Returns the number applied.
export function applyOrders(state, handle, uid, list) {
  const p = state.players[handle]; if (!p || !uid || p.ownerUid !== uid || !Array.isArray(list)) return 0;
  let n = 0; const notes = [];
  for (const o of list.slice(0, 40)) { const before = (p.ordersDone || []).length; const t = o && o.op === 'club' ? applyClubOrder(state, p, o) : applyOrder(p, o, state.day); if ((p.ordersDone || []).length > before) n++; if (t) notes.push(t); }
  const ups = notes.filter((t) => t.startsWith('Trained'));
  const other = notes.filter((t) => !t.startsWith('Trained'));
  if (ups.length) other.unshift(ups.length > 1 ? `Extra drills: ${ups.length} sessions. ${ups.at(-1)}` : ups[0]);
  if (other.length) addEntry(p, state.day, other.join(' '));
  return n;
}

// a finished day for good: seed, frozen squads, level and the FULL event list of each match (see bot/poll.mjs archiveDay)
export function archiveOf(state) {
  const T = state.today, h = state.history.at(-1);
  return { date: T.date, day: T.day, season: T.season, hl: h?.hl || [], slots: T.slots.map((s) => { const m = s.lock ? replay(s) : null; return { h: s.h, a: s.a, seed: s.seed, lock: s.lock, result: s.result, score: m?.score, events: m?.events }; }) };
}

// ---------- public data for the web (data/world.json) ----------
export function publicWorld(state, nowMs = Date.now()) {
  const T = state.today;
  const pl = (p) => ({ act: activity(p), handle: p.handle, nation: p.nation, pos: p.pos, club: p.club || null, stats: p.stats, coins: p.coins, goals: p.goals, assists: p.assists, apps: p.apps, motm: p.motm || 0, st: p.st || null,
    injured: p.injured, fatigue: p.fatigue, form: p.form || [], tricks: p.tricks || [], trainings: p.trainings || 0, joinedDay: p.joinedDay, diary: p.diary.slice(-30), style: p.style || {}, owned: p.owned || [], ...(p.patron ? { patron: p.patron, perks: { ...perksOf(p), ...(p.perks && p.perks.msg ? { msg: p.perks.msg, msgOk: !!p.perks.msgOk } : {}) } } : {}), claimed: !!p.ownerUid, ordersDone: (p.ordersDone || []).slice(-60), posDay: p.posDay ?? null, rating: Math.round(overall(p)) });
  return {
    updated: new Date(nowMs).toISOString(), day: state.day, season: state.season, round: T ? T.round : null,
    teams: sortedTable(state), clubs: publicClubs(state), clubLeague: publicLeague(state), players: Object.values(state.players).map(pl),
    today: T ? { date: T.date, day: T.day, settled: T.settled, slots: T.slots.map((s) => ({ h: s.h, a: s.a, seed: s.seed, fin: !!s.fin, lock: s.lock ? { level: s.lock.level, squads: s.lock.squads, subs: !!s.lock.subs, v2: !!s.lock.v2, v3: !!s.lock.v3, v4: !!s.lock.v4, keep: !!s.lock.keep } : null })) } : null,
    last: state.history.slice(-3).map(({ rec, ...h }) => h),
    led: Object.values(state.players).filter((p) => p.patron === 'chairman' && p.perks && p.perks.msg && p.perks.msgOk).slice(0, 30).map((p) => ({ n: p.handle.toUpperCase().slice(0, 14), t: p.perks.msg })),
    rec: state.history.slice(-2).flatMap((h) => (h.rec || []).map((r) => ({ ...r, day: h.day, date: h.date }))), seasons: state.seasons, news: state.news.slice(-10),
  };
}
