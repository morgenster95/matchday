// Clubs (docs/CLUBS.md): players found and join clubs. Orders come from the web (orders/{uid}, op 'club'), only the bot loop changes the state.
// state.clubs[id] = { id, name, logo: { shield, stripe, icon }, open, captain, members: [handles], codeHash, createdDay }
import { createHash } from 'node:crypto';
import { ORDER_RE } from './shop.js';

export const CLUB_MAX = 20, CLUB_MIN = 11, SWITCH_DAYS = 7;
export const SHIELDS = ['#2c63d6', '#c8483a', '#2e9a5c', '#8a6bff', '#111111', '#f2c43f', '#ff7a4e', '#38d2ff', '#d94fa0', '#7a4a2b', '#6b7480', '#1b2a6b'], STRIPES = ['#ffd84a', '#ffffff', '#38d2ff', '#ff7a4e', '#111111', '#2e9a5c', '#c8483a', '#2c63d6', '#8a6bff', '#d94fa0', '#b8c0cc', '#7a4a2b'];
export const PATTERNS = ['fess', 'plain', 'pale', 'halves', 'chief', 'bend', 'cross', 'chevron', 'quarters', 'checks', 'saltire'];
export const ICONS = ['star', 'knight', 'anchor', 'eagle', 'flame', 'bolt', 'crown', 'clover', 'ball', 'skull', 'heart', 'moon'];
const BAD = /(fuck|shit|nazi|hitler|rape|nigg|cunt|bitch|whore|slut|dick|cock|porn|sex|isis|kkk|fag|retard|\bass\b)/i;
export const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 ]{1,16}[A-Za-z0-9]$/;
export const CODE_RE = /^[A-Z0-9-]{4,16}$/;
const sha = (s) => createHash('sha256').update(String(s)).digest('hex');
export const clubId = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const clubOf = (state, p) => (p.club && state.clubs?.[p.club]) || null;
function drop(state, p) { const c = clubOf(state, p); delete p.club; if (c) c.members = c.members.filter((h) => h !== p.handle); }

// one club order; returns a diary line (or null). Every order id counts once (p.ordersDone).
export function applyClubOrder(state, p, o) {
  p.ordersDone = p.ordersDone || [];
  if (!o || !ORDER_RE.test(String(o.id)) || p.ordersDone.includes(o.id)) return null;
  p.ordersDone.push(o.id); if (p.ordersDone.length > 200) p.ordersDone = p.ordersDone.slice(-200);
  state.clubs = state.clubs || {};
  const act = String(o.k || ''), day = state.day, mine = clubOf(state, p), isCap = mine && mine.captain === p.handle;
  const waited = (p.clubLeftDay || -99) + SWITCH_DAYS > day;
  const leaveAuto = () => { if (mine && mine.auto) { drop(state, p); if (isCap && mine.members.length) mine.captain = mine.members[0]; } };   // a player placed by the league moves to a club he chose without any wait
  const join = (c) => { leaveAuto(); c.members.push(p.handle); p.club = c.id; return `Joined ${c.name}.`; };
  const free = !p.club || (mine && mine.auto);
  if (act === 'create') {
    if (!free || waited) return null;
    const name = String(o.name || '').trim().replace(/\s+/g, ' '), id = clubId(name);
    if (!NAME_RE.test(name) || BAD.test(name) || !id || state.clubs[id]) return null;
    const logo = { shield: SHIELDS.includes(o.shield) ? o.shield : SHIELDS[0], stripe: STRIPES.includes(o.stripe) ? o.stripe : STRIPES[0], icon: ICONS.includes(o.icon) ? o.icon : ICONS[0], pattern: PATTERNS.includes(o.pattern) ? o.pattern : PATTERNS[0] };
    const c = state.clubs[id] = { id, name, logo, open: o.open !== false, captain: p.handle, members: [], codeHash: CODE_RE.test(String(o.code || '')) ? sha(o.code) : null, createdDay: day };
    return join(c) + ' You are the captain.';
  }
  if (act === 'join') {
    const c = state.clubs[String(o.club || '')]; if (!c || !free || waited || c.members.length >= CLUB_MAX || c === mine) return null;
    if (!c.open && !(c.codeHash && CODE_RE.test(String(o.code || '')) && sha(o.code) === c.codeHash)) return null;
    return join(c);
  }
  if (act === 'auto') {   // "join a club for me": an open club with free spots that has the fewest players of my position, then the fewest players
    if (p.club || waited) return null;
    const open = Object.values(state.clubs).filter((c) => c.open && c.members.length < CLUB_MAX);
    const cnt = (c) => c.members.filter((h) => state.players[h]?.pos === p.pos).length;
    open.sort((a, b) => cnt(a) - cnt(b) || a.members.length - b.members.length || a.id.localeCompare(b.id));
    return open[0] ? join(open[0]) : null;
  }
  if (!mine) return null;
  if (act === 'leave') {
    if (isCap && mine.members.length > 1 && !mine.auto) return null;   // the captain passes the armband first (an auto club passes it on by itself)
    const name = mine.name; drop(state, p); if (!mine.auto) p.clubLeftDay = day; p.noAuto = true;   // leaving an auto club is free; the league stops placing him
    if (mine.auto && isCap && mine.members.length) mine.captain = mine.members[0];
    if (!mine.members.length) delete state.clubs[mine.id];   // the last one leaves: the club ends
    return `Left ${name}.`;
  }
  if (!isCap) return null;
  if (act === 'kick') {
    const t = state.players[String(o.target || '')]; if (!t || t.handle === p.handle || t.club !== mine.id) return null;
    drop(state, t); addNote(t, day, `The captain of ${mine.name} dropped me from the squad.`); return `Dropped ${t.handle} from ${mine.name}.`;
  }
  if (act === 'armband') {
    const t = state.players[String(o.target || '')]; if (!t || t.handle === p.handle || t.club !== mine.id) return null;
    mine.captain = t.handle; return `Passed the captain's armband of ${mine.name} to ${t.handle}.`;
  }
  if (act === 'set') {
    if (typeof o.open === 'boolean') mine.open = o.open;
    if (CODE_RE.test(String(o.code || ''))) mine.codeHash = sha(o.code);
    return null;
  }
  return null;
}
function addNote(p, day, text) { p.diary = p.diary || []; const last = p.diary.at(-1); if (last && last[0] === day) last[1] += ` ${text}`; else p.diary.push([day, text]); }

// public view for world.json (never the code hash)
export const publicClubs = (state) => Object.values(state.clubs || {}).map((c) => ({ id: c.id, name: c.name, logo: c.logo, open: c.open, captain: c.captain, members: c.members.slice(), createdDay: c.createdDay, auto: !!c.auto }));
