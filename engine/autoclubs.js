// Auto clubs (user, 13 Dec 2026: "with 3333 players something must always be happening for them").
// Nobody waits for friends: every player without a club is placed by the league, balanced by position (1 keeper, 4 defenders, 4 midfielders,
// 2 forwards for a ready 11, then the rest as subs up to 20). Players change club any time (no 7 day wait from an auto club); leaving by choice
// switches the automatic placing off for that player (p.noAuto). Open clubs founded by players that are still under 11 are filled up to 11 first.
import { CLUB_MAX, CLUB_MIN, SHIELDS, STRIPES, ICONS, PATTERNS, clubId } from './clubs.js';

const hash = (s) => [...String(s)].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 2166136261);
const A = ['Harbour', 'Iron', 'Red', 'Golden', 'Silver', 'North', 'Old', 'Royal', 'Lucky', 'Wild', 'Blue', 'Black', 'Green', 'Fast', 'Bold', 'Rapid', 'Grand', 'Brave', 'Sunny', 'Storm', 'Copper', 'Amber', 'Crimson', 'Misty', 'Mighty', 'Noble', 'Swift', 'Frosty', 'Lone', 'Dusty'];
const B = ['Hawks', 'Owls', 'Wolves', 'Rovers', 'United', 'Athletic', 'City', 'Town', 'Rangers', 'Stars', 'Giants', 'Foxes', 'Lions', 'Bears', 'Falcons', 'Sharks', 'Tigers', 'Eagles', 'Bulls', 'Comets', 'Knights', 'Pirates', 'Wanderers', 'Dynamos', 'Spartans', 'Vipers', 'Ravens', 'Panthers', 'Rockets', 'Hornets'];
const NEED = { GK: 1, DEF: 4, MID: 4, FWD: 2 }, POS = ['GK', 'DEF', 'MID', 'FWD'];
const act = (p) => (p.ownerUid ? 8 : 0) + Math.min(6, p.trainings || 0) + Math.min(6, p.apps || 0);

function newName(state, k) {
  for (let i = 0; i < 2000; i++) { const h = hash(`auto:${k}:${i}`), name = `${A[h % A.length]} ${B[(h >>> 5) % B.length]}`, id = clubId(name); if (!state.clubs[id]) return [id, name]; }
  const name = `United ${k}`; return [clubId(name), name];
}
const logoFor = (id) => { const h = hash(id); return { shield: SHIELDS[h % SHIELDS.length], stripe: STRIPES[(h >>> 4) % STRIPES.length], icon: ICONS[(h >>> 8) % ICONS.length], pattern: PATTERNS[(h >>> 12) % PATTERNS.length] }; };
function put(state, c, p, day, text) {
  c.members.push(p.handle); p.club = c.id;
  const last = p.diary.at(-1), line = text || `The league placed me at ${c.name}. I can change club any time in the Clubs tab.`;
  if (last && last[0] === day) last[1] += ` ${line}`; else p.diary.push([day, line]);
}

export function autoClubs(state) {
  if (!state.autoClubs || state.autoClubs.on !== true) return [];   // OFF by default (user 13 Dec 2026: wait); switch on only with his go-ahead
  state.clubs = state.clubs || {};
  const day = state.day, pool = Object.values(state.players).filter((p) => !p.club && !p.noAuto).sort((x, y) => act(y) - act(x) || hash(x.handle) - hash(y.handle)), log = [];
  if (!pool.length) return log;
  const by = Object.fromEntries(POS.map((q) => [q, pool.filter((p) => p.pos === q)])), take = (q) => by[q].shift();
  const cnt = (c, q) => c.members.filter((h) => state.players[h]?.pos === q).length;
  // 1. open clubs founded by players that are still under 11: fill them up to 11, the position they miss most first
  for (const c of Object.values(state.clubs).filter((x) => !x.auto && x.open && x.members.length < CLUB_MIN).sort((x, y) => y.members.length - x.members.length || x.id.localeCompare(y.id))) {
    while (c.members.length < CLUB_MIN) {
      const q = [...POS].sort((a, b) => (NEED[b] - cnt(c, b)) - (NEED[a] - cnt(c, a)) || POS.indexOf(a) - POS.indexOf(b)).find((x) => by[x].length); if (!q) break;
      put(state, c, take(q), day); 
    }
  }
  // 2. new auto clubs: as many full elevens as the pool allows (about 15 players per club), the best-known players first
  const left = () => POS.reduce((s, q) => s + by[q].length, 0);
  const K = Math.min(Math.floor(left() / 15), ...POS.map((q) => Math.floor(by[q].length / NEED[q])));
  for (let k = 0; k < K; k++) {
    const [id, name] = newName(state, Object.keys(state.clubs).length + k);
    const c = state.clubs[id] = { id, name, logo: logoFor(id), open: true, auto: true, captain: null, members: [], codeHash: null, createdDay: day };
    for (const q of POS) for (let i = 0; i < NEED[q]; i++) put(state, c, take(q), day);
    c.captain = [...c.members].sort((x, y) => act(state.players[y]) - act(state.players[x]) || x.localeCompare(y))[0];
    log.push(`auto club ${name}`);
  }
  // 3. everybody else: into the auto (or open, forming) club with the fewest players of the position, then the fewest players, up to 20
  const homes = () => Object.values(state.clubs).filter((c) => (c.auto || (c.open && c.members.length < CLUB_MIN)) && c.members.length < CLUB_MAX);
  for (const q of POS) for (let p; (p = by[q].shift());) {
    const h = homes().sort((x, y) => cnt(x, q) - cnt(y, q) || x.members.length - y.members.length || x.id.localeCompare(y.id))[0]; if (!h) break;
    put(state, h, p, day);
  }
  return log;
}
