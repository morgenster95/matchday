// Shop and player orders (shared by the web and the bot).
// The web writes orders to Firestore orders/{uid}; the bot applies them once (p.ordersDone) and saves the result.
import { upgradeCost, MAIN, overall } from '../sim/match.js';

// looks only, no effect on the match
export const SHOP = [
  { id: 'hat:headband', name: 'Headband', price: 40, look: { hat: 'headband', hatCol: '#f2f2f2' } },
  { id: 'hat:cap', name: 'Cap', price: 60, look: { hat: 'cap', hatCol: '#d63a3a' } },
  { id: 'hat:beanie', name: 'Beanie', price: 80, look: { hat: 'beanie', hatCol: '#2a55c9' } },
  { id: 'hat:bandana', name: 'Bandana', price: 90, look: { hat: 'bandana', hatCol: '#3fbf5a' } },
  { id: 'hat:viking', name: 'Viking helmet', price: 250, look: { hat: 'viking' } },
  { id: 'hat:crown', name: 'Crown', price: 400, look: { hat: 'crown' } },
  { id: 'boot:blaze', name: 'Blaze boots', price: 70, look: { bootBody: '#ff6a1a', boot: '#1e1e1e' } },
  { id: 'boot:ice', name: 'Ice boots', price: 70, look: { bootBody: '#2a9df4', boot: '#f2f2f2' } },
  { id: 'boot:neon', name: 'Neon boots', price: 120, look: { bootBody: '#c8ff2a', boot: '#1e1e1e' } },
  { id: 'boot:pink', name: 'Pink boots', price: 120, look: { bootBody: '#e83a9a', boot: '#f2f2f2' } },
  { id: 'boot:gold', name: 'Golden boots', price: 300, look: { bootBody: '#f2d22e', boot: '#c8962a' } },
  // patron items: free for members of that level or higher (set by the owner with the `patron` command), looks only
  { id: 'hat:halo', name: 'Halo', price: 0, patron: 'supporter', look: { hat: 'halo' } },
  { id: 'hat:tophat', name: 'Top hat', price: 0, patron: 'sponsor', look: { hat: 'tophat', hatCol: '#2a55c9' } },
  { id: 'boot:vipgold', name: 'Patron gold boots', price: 0, patron: 'sponsor', look: { bootBody: '#ffd84a', boot: '#c8962a' } },
  { id: 'boot:vipneon', name: 'Patron neon boots', price: 0, patron: 'sponsor', look: { bootBody: '#5fe0ff', boot: '#1d6f8a' } },
];
// patron levels (Patreon: Supporter 4 USD, Sponsor 6 USD, Chairman 10 USD; the words Captain and Legend are kept for in-game titles earned by playing). Cosmetics only, never any effect on a match.
export const LEVELS = ['supporter', 'sponsor', 'founder', 'chairman'];   // founder = the one-time Founder Pass (5 USD, forever): every supporter and sponsor look, a gold frame and the ribbon; chairman (10 USD a month) keeps the exclusive looks and the LED message
export const rank = (l) => LEVELS.indexOf(l) + 1;
export const canUse = (p, need) => !need || rank(p && p.patron) >= rank(need);
export const PERKS = {
  cel: [{ id: 'plane', name: 'Airplane', lvl: 'supporter' }, { id: 'roar', name: 'Power landing', lvl: 'supporter' }, { id: 'slide', name: 'Knee slide', lvl: 'sponsor' },
    { id: 'flex', name: 'Strong man', lvl: 'sponsor' }, { id: 'salute', name: 'The general', lvl: 'founder' }, { id: 'heli', name: 'Helicopter', lvl: 'founder' }],
  trail: [{ id: 'spark', name: 'Sparks', lvl: 'supporter' }, { id: 'streak', name: 'Speed lines', lvl: 'sponsor' }, { id: 'fire', name: 'Fire', lvl: 'sponsor' },
    { id: 'rainbow', name: 'Rainbow', lvl: 'founder' }, { id: 'stars', name: 'Stars', lvl: 'founder' }],
};
export const MSG_RE = /^[A-Za-z0-9 .,!?'\-:]{1,40}$/;
export const LED_MAX = { supporter: 0, sponsor: 0, founder: 0, chairman: 1 };
export const POSITIONS = ['GK', 'DEF', 'MID', 'FWD'];
export const POS_NAME = { GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Striker' };
export const STAT_NAME = { pace: 'speed', shoot: 'shooting', pass: 'passing', def: 'defending', gk: 'goalkeeping', ref: 'reflexes', dist: 'distribution' };
export const trainable = (pos) => (pos === 'GK' ? ['gk', 'ref', 'dist', 'pace', 'pass'] : ['shoot', 'pass', 'pace', 'def']);
export const isHat = (id) => id.startsWith('hat:');
export const ORDER_RE = /^o[0-9a-z]{4,20}$/;
export const MAX_ORDERS = 40;

// one order = { id, op: 'up' | 'buy' | 'wear' | 'off' | 'pos', k }
// p: player (mutated). day: today's matchday (position change once a day). Returns a short diary text or null.
export function applyOrder(p, o, day) {
  p.ordersDone = p.ordersDone || [];
  if (!o || !ORDER_RE.test(String(o.id)) || p.ordersDone.includes(o.id)) return null;
  p.ordersDone.push(o.id);
  if (p.ordersDone.length > 200) p.ordersDone = p.ordersDone.slice(-200);
  p.style = p.style || {}; p.owned = p.owned || [];
  const k = String(o.k || '');
  if (o.op === 'up') {
    if (!trainable(p.pos).includes(k) || p.stats[k] >= 99) return null;
    if (p.stats[k] === undefined) p.stats[k] = p.stats.gk; // keeper skill never trained: starts at the goalkeeping level
    const c = upgradeCost(p.stats[k]); if (p.coins < c) return null;
    p.coins -= c; p.stats[k]++;
    return `Trained ${STAT_NAME[k]}: ${p.stats[k]} now.`;
  }
  if (o.op === 'perk') {   // k = 'cel:slide' | 'trail:fire' | 'frame:off' | 'cel:' (off). Needs the patron level of that perk.
    const [type, id = ''] = k.split(':'); p.perks = p.perks || {};
    if (type === 'frame') { if (!p.patron) return null; if (id === 'off') p.perks.frame = 'off'; else delete p.perks.frame; return null; }
    if (!PERKS[type]) return null;
    if (!id) { delete p.perks[type]; return null; }
    const pk = PERKS[type].find((x) => x.id === id); if (!pk || !canUse(p, pk.lvl)) return null;
    p.perks[type] = id; return `Picked a new ${type === 'cel' ? 'goal celebration' : 'boot trail'}: ${pk.name.toLowerCase()}.`;
  }
  if (o.op === 'msg') {   // a message for the LED boards: shows only after the owner approves it
    if (!canUse(p, 'chairman') || !MSG_RE.test(k)) return null;   // the LED boards are for the top level only
    p.perks = p.perks || {}; p.perks.msg = k.trim(); p.perks.msgOk = false; return null;
  }
  const it = SHOP.find((x) => x.id === k);
  if (o.op === 'buy') {
    if (!it || p.owned.includes(k) || p.coins < it.price || !canUse(p, it.patron)) return null;
    p.coins -= it.price; p.owned.push(k); wear(p, it);
    return `Bought the ${it.name.toLowerCase()}.`;
  }
  if (o.op === 'wear') { if (!it || !p.owned.includes(k) || !canUse(p, it.patron)) return null; wear(p, it); return null; }
  if (o.op === 'off') { if (k === 'hat') { delete p.style.hat; delete p.style.hatCol; } else if (k === 'boot') { delete p.style.bootBody; delete p.style.boot; } return null; }
  if (o.op === 'pos') {
    if (!POSITIONS.includes(k) || k === p.pos || p.posDay === day) return null;
    const from = p.pos; p.stats = convertStats(p, k); p.pos = k; p.posDay = day;
    return `Asked the coach to play me as a ${POS_NAME[k].toLowerCase()}, not a ${POS_NAME[from].toLowerCase()}.`;
  }
  return null;
}
// Changing position keeps every stat. With POS_CONVERT on (prepared, switched off) the main skill of the new position starts at 70 % of the main skill of the old
// one when that is higher (a striker with shooting 60 who becomes a keeper starts with 42 instead of 20); nothing is ever taken away, so switching back loses nothing.
export const POS_CONVERT = false, CONVERT_SHARE = 0.7;
export function convertStats(p, to) {
  const st = { ...p.stats };
  if (!POS_CONVERT) return st;
  const give = Math.round(CONVERT_SHARE * p.stats[MAIN[p.pos]]);
  if (give > st[MAIN[to]]) st[MAIN[to]] = give;
  return st;
}
// what the player sees before he confirms: his rating now and as the new position
export function previewPos(p, to) {
  const now = Math.round(overall(p)), after = Math.round(overall({ ...p, pos: to, stats: convertStats(p, to) }));
  return { now, after, text: `As a ${POS_NAME[to].toLowerCase()} your rating is ${after} (now ${now} as a ${POS_NAME[p.pos].toLowerCase()}). ${to === 'GK' || p.pos === 'GK' ? 'A keeper plays only with the goalkeeping skill, an outfield player does not use it. ' : ''}Your other skills stay saved, so you can switch back any time (once a day).` };
}
function wear(p, it) {
  if (isHat(it.id)) { delete p.style.hat; delete p.style.hatCol; } else { delete p.style.bootBody; delete p.style.boot; }
  Object.assign(p.style, it.look);
}
export { MAIN, upgradeCost };
