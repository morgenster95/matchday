// Shop and player orders (shared by the web and the bot).
// The web writes orders to Firestore orders/{uid}; the bot applies them once (p.ordersDone) and saves the result.
import { upgradeCost, MAIN } from '../sim/match.js';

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
];
export const POSITIONS = ['GK', 'DEF', 'MID', 'FWD'];
export const POS_NAME = { GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Striker' };
export const STAT_NAME = { pace: 'speed', shoot: 'shooting', pass: 'passing', def: 'defending', gk: 'goalkeeping' };
export const trainable = (pos) => (pos === 'GK' ? ['gk', 'pace', 'pass'] : ['shoot', 'pass', 'pace', 'def']);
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
    const c = upgradeCost(p.stats[k]); if (p.coins < c) return null;
    p.coins -= c; p.stats[k]++;
    return `Trained ${STAT_NAME[k]}: ${p.stats[k]} now.`;
  }
  const it = SHOP.find((x) => x.id === k);
  if (o.op === 'buy') {
    if (!it || p.owned.includes(k) || p.coins < it.price) return null;
    p.coins -= it.price; p.owned.push(k); wear(p, it);
    return `Bought the ${it.name.toLowerCase()}.`;
  }
  if (o.op === 'wear') { if (!it || !p.owned.includes(k)) return null; wear(p, it); return null; }
  if (o.op === 'off') { if (k === 'hat') { delete p.style.hat; delete p.style.hatCol; } else if (k === 'boot') { delete p.style.bootBody; delete p.style.boot; } return null; }
  if (o.op === 'pos') {
    if (!POSITIONS.includes(k) || k === p.pos || p.posDay === day) return null;
    const from = p.pos; p.pos = k; p.posDay = day;
    return `Asked the coach to play me as a ${POS_NAME[k].toLowerCase()}, not a ${POS_NAME[from].toLowerCase()}.`;
  }
  return null;
}
function wear(p, it) {
  if (isHat(it.id)) { delete p.style.hat; delete p.style.hatCol; } else { delete p.style.bootBody; delete p.style.boot; }
  Object.assign(p.style, it.look);
}
export { MAIN, upgradeCost };
