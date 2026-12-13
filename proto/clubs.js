// Clubs page (docs/CLUBS.md): create a club, join one, club page with the captain's buttons. Orders go to orders/{uid} (op 'club'),
// the bot applies them within ~10 minutes (engine/clubs.js). The code of an invite-only club never leaves the captain's browser and the order.
import { rating } from './cards.js';
export const SHIELDS = ['#2c63d6', '#c8483a', '#2e9a5c', '#8a6bff', '#111111', '#f2c43f', '#ff7a4e', '#38d2ff', '#d94fa0', '#7a4a2b', '#6b7480', '#1b2a6b'], STRIPES = ['#ffd84a', '#ffffff', '#38d2ff', '#ff7a4e', '#111111', '#2e9a5c', '#c8483a', '#2c63d6', '#8a6bff', '#d94fa0', '#b8c0cc', '#7a4a2b'];
const MAX = 20, MIN = 11;
export const ICONS = {
  star: ['.....##.....', '....####....', '....####....', '############', '.##########.', '..########..', '...######...', '...######...', '..###..###..', '.###....###.', '.##......##.'],
  knight: ['..........##', '.........###', '........###.', '.......###..', '......###...', '.#...###....', '..#.###.....', '...####.....', '....###.....', '...#.##.....', '..##..#.....', '.##.........'],
  anchor: ['....####....', '...##..##...', '....####....', '.....##.....', '..########..', '.....##.....', '.....##.....', '#....##....#', '##...##...##', '.##..##..##.', '..########..', '....####....'],
  eagle: ['#..........#', '##........##', '###..##..###', '####.##.####', '############', '.##########.', '..########..', '...######...', '....####....', '....####....', '...##..##...', '..##....##..'],
  flame: ['.....#......', '.....##.....', '....###.....', '....####..#.', '...#####.##.', '..#######.#.', '.###########', '.###########', '.###########', '..#########.', '...#######..', '....#####...'],
  bolt: ['......###...', '.....###....', '....###.....', '...###......', '..#######...', '..#######...', '......###...', '.....###....', '....###.....', '...##.......', '..##........', '.#..........'],
  crown: ['#....##....#', '.#...##...#.', '.##.####.##.', '.##.####.##.', '.##########.', '.##########.', '.##########.', '.##########.', '.##########.', '############', '############'],
  clover: ['..###..###..', '.####..####.', '.####..####.', '..###..###..', '....####....', '..###..###..', '.####..####.', '.####..####.', '..###..###..', '......##....', '.....##.....', '....##......'],
  ball: ['...######...', '..########..', '.###.##.###.', '###.####.###', '##.######.##', '#.########.#', '#.########.#', '##.######.##', '###.####.###', '.###.##.###.', '..########..', '...######...'],
  skull: ['..########..', '.##########.', '############', '##..####..##', '##..####..##', '############', '.####..####.', '..########..', '...#.##.#...', '...#.##.#...', '...######...'],
  heart: ['..###..###..', '.####..####.', '############', '############', '############', '.##########.', '..########..', '...######...', '....####....', '.....##.....'],
  moon: ['...#####....', '..####...##.', '.####.....#.', '.###........', '####........', '####........', '####........', '####........', '.###........', '.####.....#.', '..####...##.', '...#####....'],
};
export const PATTERNS = ['fess', 'plain', 'pale', 'halves', 'chief', 'bend', 'cross', 'chevron', 'quarters', 'checks', 'saltire'];
const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (h, t, k) => '#' + hex2(h).map((v, i) => Math.round(v + (hex2(t)[i] - v) * k).toString(16).padStart(2, '0')).join('');
// icon pixels trimmed and centred in a 12x12 box
const iconCells = (name) => { const rows = ICONS[name] || ICONS.star, h = rows.length, ys = [...rows.keys()].filter((y) => rows[y].includes('#')), y0 = ys[0], hh = ys.at(-1) - y0 + 1, oy = Math.floor((12 - hh) / 2) - y0; const out = []; rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') out.push([x, y + oy]); })); return out; };
const iconRects = (name, ox, oy, col, d = 0) => iconCells(name).map(([x, y]) => `<rect x="${ox + x}" y="${oy + y}" width="1" height="1" fill="${col}"/>`).join('');
export const iconSvg = (name, w = 24) => `<svg width="${w}" height="${w}" viewBox="-1 -1 14 14" shape-rendering="crispEdges">${[[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => `<g transform="translate(${dx} ${dy})">${iconRects(name, 0, 0, '#07122b')}</g>`).join('')}${iconRects(name, 0, 0, '#fff')}</svg>`;
// ---- the crest: 24 x 28 pixel shield with a heraldic field, shading, a bright rim and an icon ----
const CWID = [20, 22, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 22, 22, 20, 18, 16, 14, 12, 10, 8, 6, 4, 2];
const inB = (p, x, y) => {   // is the pixel in the second colour of the pattern?
  const dx = x - 11.5, dy = y - 13.5;
  switch (p) {
    case 'plain': return false;
    case 'pale': return Math.abs(dx) < 3.2;
    case 'halves': return dx > 0;
    case 'chief': return y < 9;
    case 'bend': return Math.abs(dx - dy * 0.86) < 3.4;
    case 'cross': return Math.abs(dx) < 2.2 || Math.abs(dy + 1) < 2.2;
    case 'chevron': return Math.abs(dy - 2 - Math.abs(dx) * 0.7) < 2.8;
    case 'quarters': return (dx > 0) !== (dy > 0);
    case 'checks': return ((x >> 2) + (y >> 2)) % 2 === 1;
    case 'saltire': return Math.abs(dx - dy * 0.86) < 2 || Math.abs(dx + dy * 0.86) < 2;
    default: return y >= 15 && y <= 19;   // fess
  }
};
export const logoSvg = (l, w = 56) => {
  const A = l.shield, B = l.stripe, P = l.pattern || 'fess', cells = [];
  const wd = (y) => CWID[y] || 0, left = (y) => 12 - wd(y) / 2, inside = (x, y) => y >= 0 && y < 28 && x >= left(y) && x < left(y) + wd(y);
  for (let y = -1; y <= 28; y++) for (let x = -1; x <= 24; x++) {
    let col = null;
    if (inside(x, y)) {
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      let base = inB(P, x, y) ? B : A;
      if (edge) col = mix(base, '#ffffff', 0.5);
      else {
        const lx = x - left(y), rx = left(y) + wd(y) - 1 - x;
        col = lx <= 1 ? mix(base, '#ffffff', 0.22) : rx <= 1 ? mix(base, '#000000', 0.3) : y > 22 ? mix(base, '#000000', 0.18) : base;
      }
    } else if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1) || inside(x - 1, y - 1) || inside(x + 1, y + 1)) col = '#07122b';
    if (col) cells.push([x, y, col]);
  }
  const runs = []; cells.forEach(([x, y, col]) => { const r = runs.at(-1); if (r && r.y === y && r.col === col && r.x + r.w === x) r.w++; else runs.push({ x, y, w: 1, col }); });
  return `<svg class="clogo" width="${w}" height="${Math.round(w * 30 / 26)}" viewBox="-1 -1 26 30" shape-rendering="crispEdges">${runs.map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${r.col}"/>`).join('')}<g transform="translate(6 7)">${[[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => `<g transform="translate(${dx} ${dy})">${iconRects(l.icon, 0, 0, '#07122b')}</g>`).join('')}${iconRects(l.icon, 0, 0, '#fff')}</g></svg>`;
};
const DAYN = { 2: 'Tue', 4: 'Thu', 6: 'Sat' };
// the club league: table and last results; `only` = a club id (shows its table row and its matches)
const DIVN = { elite: 'ELITE LEAGUE', one: 'LEAGUE ONE', two: 'LEAGUE TWO' };
function leagueCard(esc, L, byId, only, myClub) {
  if (!L || !L.table) return '';
  const nm = (id) => (byId[id] ? esc(byId[id].name) : esc(id)), days = (L.days || [2, 4, 6]).map((d) => DAYN[d]).join(' · ');
  const last = (L.rounds || []).at(-1), mineDiv = only && (L.table.find((r) => r.id === only) || {}).div;
  const head = `<div class="hd">CLUB LEAGUE · SEASON ${L.season || 1} · club day ${Math.min(L.played || 0, L.seasonLen || 6)} of ${L.seasonLen || 6}</div><div class="muted small">Club days: ${days}. A new club plays its first match as soon as an opponent is ready, on any day. A season is 2 weeks, every club plays about 6 matches (a rest counts as one; a first match on a normal day can make it 7). The table is ordered by points per match (Avg), so a club that joined later is not punished. A club needs 3 matches to go up or down. The top ${L.move || 2} of a division go up, the bottom ${L.move || 2} go down (once it has ${L.minDiv || 6} clubs).</div>`;
  if (!L.table.length) return `<div class="card">${head}<p class="muted small">No club has played yet. A club with ${MIN} players joins the next club day.</p></div>`;
  let h = '';
  for (const div of ['elite', 'one', 'two']) {
    const rows = L.table.filter((r) => r.div === div); if (!rows.length || (only && mineDiv && div !== mineDiv)) continue;
    const big = rows.length >= (L.minDiv || 6), mv = L.move || 2;
    const cut = !only && rows.length > 16 ? rows.filter((r, i) => i < 14 || r.id === myClub) : rows, hid = rows.length - cut.length;
    h += `<div class="hd dv">${DIVN[div]} <span class="muted">· ${rows.length} clubs</span></div><table class="ctab"><tr><th></th><th class="tl">Club</th><th>P</th><th>W-D-L</th><th>GD</th><th>Pts</th><th>Avg</th></tr>${cut.map((r) => {
      const i = rows.indexOf(r), ua = L.upAvg ?? 2, da = L.downAvg ?? 0.6, cp = Math.max(1, Math.floor(rows.length / 2)), up = big && div !== 'elite' && i < cp && (r.avg ?? 0) >= ua && r.P >= 3, down = big && div !== 'two' && i >= rows.length - cp && (r.avg ?? 0) <= da && r.P >= 3;
      return `<tr class="${only === r.id ? 'me' : ''} ${up ? 'up' : down ? 'down' : ''}"><td>${i + 1}${up ? '▲' : down ? '▼' : ''}</td><td class="tl"><a href="#clubs/${r.id}">${nm(r.id)}</a></td><td>${r.P}</td><td>${r.W}-${r.D}-${r.L}</td><td>${r.GF - r.GA >= 0 ? '+' : ''}${r.GF - r.GA}</td><td><b>${r.Pts}</b></td><td class="muted">${(r.avg ?? 0).toFixed(2)}</td></tr>`; }).join('')}</table>${hid > 0 ? `<div class="muted small">… ${hid} more clubs (open your club to see its place)</div>` : ''}`;
  }
  const fx = last ? last.fixtures.filter((f) => !only || f.h === only || f.a === only).slice(0, only ? 10 : 8) : [];
  return `<div class="card">${head}${h}
    ${fx.length ? `<div class="hd" style="margin-top:10px">LAST CLUB DAY · ${esc(last.date)}</div>${fx.map((f) => `<div class="row"><span class="sp">${nm(f.h)}</span><b class="hd2">${f.score[0]} - ${f.score[1]}</b><span class="sp" style="text-align:right">${nm(f.a)}</span></div>`).join('')}` : ''}
    ${last && last.rest && (!only || last.rest === only) ? `<div class="muted small">${nm(last.rest)} rested (1 point).</div>` : ''}</div>`;
}
export function clubXI(members) {
  const want = { GK: 1, DEF: 4, MID: 4, FWD: 2 }, left = [...members].sort((a, b) => rating(b) - rating(a)), xi = [];
  for (const pos of ['GK', 'DEF', 'MID', 'FWD']) for (const p of left.filter((q) => q.pos === pos).slice(0, want[pos])) { xi.push({ p, slot: pos }); left.splice(left.indexOf(p), 1); }
  for (const pos of ['GK', 'DEF', 'MID', 'FWD']) { let n = xi.filter((x) => x.slot === pos).length; while (n < want[pos] && left.length && xi.length < 11) { xi.push({ p: left.shift(), slot: pos }); n++; } }
  return xi;
}
const ROWY = { GK: 90, DEF: 72, MID: 50, FWD: 26 };
const segBar = (n) => `<div class="seg">${Array.from({ length: MAX }, (_, i) => `<i class="${i < n ? 'on' + (i >= MIN ? ' sub' : '') : ''} ${i === MIN - 1 ? 'min' : ''}"></i>`).join('')}</div>`;
const randCode = (name) => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(4)); return `${(name.replace(/[^A-Za-z]/g, '').toUpperCase() + 'CLUB').slice(0, 4)}-${[...r].map((x) => a[x % a.length]).join('')}`; };
const codeKey = (id) => `pk_club_code_${id}`;

// c = { view, esc, ME, acct, acc, allPlayers, clubs, paint, lookOf, arg, reload, nav }
export function clubsPage(c) {
  const { view, esc, ME, acct, acc, allPlayers, clubs, paint, lookOf, nav } = c;
  const L = c.league, [id, joinCode] = (c.arg || '').split('/');
  const byId = Object.fromEntries(clubs.map((x) => [x.id, x]));
  const mine = ME && ME.club && byId[ME.club];
  const pending = (acct.orders || []).filter((o) => o.op === 'club');
  const signedIn = !!(c.owner && acct.user && ME);
  let busy = false;
  const send = async (k, extra, msg, btn) => {
    if (busy) return; busy = true; if (btn) { btn.textContent = '…'; btn.disabled = true; }
    try { const o = await acc.sendOrder(acct.user.uid, ME.handle, 'club', k, ME.ordersDone || [], extra); acct.orders = [...(acct.orders || []), o]; if (btn) { btn.textContent = '✔ SENT'; btn.classList.remove('red'); btn.classList.add('gr'); } const fm = view.querySelector('#cForm'); if (fm) fm.hidden = true; view.querySelector('#cmsg').innerHTML = `<div class="card okc"><b>✔ Order sent!</b> ${esc(msg)} The coach applies orders every few minutes, so it appears here in up to 10 minutes. No need to press anything again.</div>`; view.scrollTop = 0; scrollTo(0, 0); }
    catch (e) { busy = false; if (btn) { btn.disabled = false; btn.textContent = 'Try again'; } view.querySelector('#cmsg').innerHTML = `<div class="card errc">${esc(e.message || 'Order failed. Try again.')}</div>`; }
  };
  const need = () => !signedIn ? `<div class="card"><div class="hd">CLUBS</div><p>Claim your player first (tab <b>My player</b>), then you can found or join a club.</p><a class="kbtn red" href="#me">MY PLAYER</a></div>` : '';
  const founding = pending.filter((o) => o.k === 'create' && o.name).map((o) => o.name);
  const pend = pending.length ? `<div class="card okc">⏳ ${founding.length ? `<b>${esc(founding[0])}</b> is being founded.` : `${pending.length} club order${pending.length > 1 ? 's' : ''} on the way.`} The coach applies club orders every few minutes (up to 10). Come back then and your club is here.</div>` : '';

  // ---- one club ----
  if (id && byId[id]) {
    const k = byId[id], cap = ME && k.captain === ME.handle, inIt = mine && mine.id === k.id, code = localStorage.getItem(codeKey(k.id));
    const members = k.members.map((h) => allPlayers.find((p) => p.handle === h)).filter(Boolean);
    const order = { GK: 0, DEF: 1, MID: 2, FWD: 3 }; members.sort((a, b) => (b.handle === k.captain) - (a.handle === k.captain) || order[a.pos] - order[b.pos]);
    const hasGk = members.some((p) => p.pos === 'GK'), ready = members.length >= MIN && hasGk;
    view.innerHTML = `<a class="kbtn" href="#clubs" style="display:inline-block;margin-bottom:8px">◀ Clubs</a><div id="cmsg">${pend}</div>
      <div class="card"><div class="row">${logoSvg(k.logo, 64)}<div class="sp"><h2 style="margin:0">${esc(k.name)}</h2><div class="muted">Captain ${esc(k.captain)}</div>
        <span class="pill ${k.open ? 'g' : 'y'}">${k.open ? '🔓 OPEN' : '🔒 INVITE ONLY'}</span> ${ready ? '<span class="pill g">READY</span>' : '<span class="pill y">FORMING</span>'}</div></div>
        <div class="row" style="margin-top:8px"><b class="hd2">${members.length} / ${MAX} PLAYERS</b><span class="sp"></span><span class="muted">gold = ${MIN} needed</span></div>${segBar(members.length)}
        <div class="muted">${ready ? `✔ Enough players for the league · ${MAX - members.length} spots left` : members.length >= MIN ? 'The club needs a goalkeeper to play in the league. Until then members play for their nation.' : `${MIN - members.length} more players needed to play in the league. Until then members play for their nation.`}</div>
        <div style="margin-top:8px">${(inIt && k.open) || cap ? `<button class="kbtn sm gr" id="cInvite">📨 INVITE A FRIEND</button> ` : ''}${cap ? `<button class="kbtn sm" id="cOpen">${k.open ? '🔒 MAKE INVITE ONLY' : '🔓 MAKE OPEN'}</button> ${!k.open ? '<button class="kbtn sm" id="cCode">♻ NEW CODE</button>' : ''}` : ''}
        ${!inIt && signedIn && (!mine || mine.auto) && members.length < MAX ? `<button class="kbtn red" id="cJoin">JOIN THIS CLUB</button>` : ''}${inIt ? `<button class="kbtn sm ghost" id="cLeave" ${cap && members.length > 1 ? 'disabled title="Pass the armband first"' : ''}>LEAVE CLUB</button>${cap && members.length > 1 ? '<span class="muted"> pass the armband first</span>' : ''}` : ''}</div></div>
      <div class="card"><div class="hd">STARTING 11 · 4-4-2 · picked by the game</div><div class="cpitch"><div class="l pb"></div><div class="l pm"></div><div class="l cc"></div>${clubXI(members).length ? ['GK', 'DEF', 'MID', 'FWD'].map((pos) => { const row = clubXI(members).filter((x) => x.slot === pos); return row.map((x, i) => `<div class="pp real ${x.p.handle === (ME && ME.handle) ? 'mine' : ''}" data-h="${esc(x.p.handle)}" style="left:${(100 / row.length) * (i + 0.5)}%;top:${ROWY[pos]}%"><canvas data-px="${esc(x.p.handle)}"></canvas><span class="nm">${esc(x.p.handle)}</span>${x.p.handle === k.captain ? '<span class="cap2">©</span>' : ''}</div>`).join(''); }).join('') : ''}</div>${members.length < MIN ? `<p class="muted small">Only ${members.length} players so far: the line-up is complete from ${MIN}.</p>` : '<p class="muted small">The best by position. The others are subs. Tap a player to see the card.</p>'}</div>
      ${c.cm && c.cm(k.id) ? `<div class="card"><div class="hd">CLUB MATCH · tap to watch</div>${c.cm(k.id)}<div class="muted small">A match starts 30 minutes after both clubs have 11 players. The line-ups are frozen 5 minutes before kick-off.</div></div>` : ''}
      ${ready ? leagueCard(esc, L, byId, k.id, ME && ME.club) : ''}
      <div class="card"><div class="hd">ALL PLAYERS</div><div class="chips">${members.map((p) => `<div class="chip" data-h="${esc(p.handle)}"><canvas data-pc="${esc(p.handle)}"></canvas><span class="pos ${p.pos}">${p.pos}</span><b>${esc(p.handle)}</b>${p.patron ? ' <span class="gm">🎗</span>' : ''}${p.handle === k.captain ? '<span class="cap2">©</span>' : ''}${cap && p.handle !== ME.handle ? `<button class="xb" data-kick="${esc(p.handle)}" title="Drop from the club">✕</button><button class="xb gold" data-arm="${esc(p.handle)}" title="Pass the armband">©</button>` : ''}</div>`).join('')}</div>
        ${cap ? '<p class="muted small">✕ drops a player from the club · © passes the captain\'s armband.</p>' : ''}</div>`;
    view.querySelectorAll('canvas[data-px]').forEach((cv) => { const p = members.find((m) => m.handle === cv.dataset.px); if (p) paint(cv, lookOf(p)); });
    members.forEach((p) => { const cv = view.querySelector(`canvas[data-pc="${CSS.escape(p.handle)}"]`); if (cv) paint(cv, lookOf(p)); });
    view.querySelectorAll('.pp[data-h]').forEach((d) => d.onclick = () => (location.hash = `player/${d.dataset.h}`));
    view.querySelectorAll('.chip[data-h]').forEach((d) => d.onclick = (e) => { if (!e.target.closest('button')) location.hash = `player/${d.dataset.h}`; });
    const on = (sel, fn) => { const b = view.querySelector(sel); if (b) b.onclick = () => fn(b); };
    on('#cJoin', (b) => { if (k.open) return send('join', { club: k.id }, `You are joining ${k.name}.`, b); const cd = (joinCode || prompt('Invite code:') || '').trim().toUpperCase(); if (cd) send('join', { club: k.id, code: cd }, `You are joining ${k.name}.`, b); });
    on('#cLeave', (b) => confirm(`Leave ${k.name}? You can join another club after 7 days.`) && send('leave', {}, `You are leaving ${k.name}.`, b));
    on('#cOpen', (b) => { const open = !k.open, ex = { open }; if (!open && !code) { const nc = randCode(k.name); localStorage.setItem(codeKey(k.id), nc); ex.code = nc; } send('set', ex, open ? 'The club is now open.' : 'The club is now invite only.', b); });
    on('#cCode', (b) => { const nc = randCode(k.name); localStorage.setItem(codeKey(k.id), nc); send('set', { code: nc }, 'New invite code ready. The old links stop working.', b); });
    on('#cInvite', () => { const cd = localStorage.getItem(codeKey(k.id)); if (!k.open && !cd) return alert('Make a new code first (button NEW CODE).'); const link = `https://pixkicker.app/#clubs/${k.id}${k.open ? '' : '/' + cd}`, text = `Join my club ${k.name} on PIXKICKER! ⚽`;
      const done = () => { view.querySelector('#cmsg').innerHTML = `<div class="card okc"><b>✔ Invite link copied.</b> Send it to a friend: ${esc(link)}<br>${k.open ? 'The club is open, so anyone with the link can join.' : 'Only people with this link can join (it holds the secret code).'}</div>`; scrollTo(0, 0); };
      if (navigator.share) navigator.share({ title: k.name, text, url: link }).catch(() => {}); else (navigator.clipboard?.writeText(link) || Promise.reject()).then(done).catch(() => prompt('Copy the invite link:', link)); });
    view.querySelectorAll('[data-kick]').forEach((b) => b.onclick = () => confirm(`Drop ${b.dataset.kick} from ${k.name}?`) && send('kick', { target: b.dataset.kick }, `${b.dataset.kick} is dropped.`, b));
    view.querySelectorAll('[data-arm]').forEach((b) => b.onclick = () => confirm(`Pass the captain's armband to ${b.dataset.arm}? You stay in the club as a player.`) && send('armband', { target: b.dataset.arm }, `${b.dataset.arm} is the new captain.`, b));
    return;
  }
  // ---- list + create ----
  const q = (view.dataset.cq || '').toLowerCase();
  const shown = +view.dataset.cshow || 24;
  const all = [...clubs].filter((x) => !q || x.name.toLowerCase().includes(q)).sort((a, b) => (!!a.auto - !!b.auto) || (a.members.length >= MAX) - (b.members.length >= MAX) || b.members.length - a.members.length);   // clubs founded by players first
  const list = all.slice(0, shown);
  view.innerHTML = `<div id="cmsg">${pend}</div><h2>Clubs</h2>${need()}
    ${mine ? `<div class="card"><div class="hd">YOUR CLUB</div><div class="row">${logoSvg(mine.logo, 44)}<div class="sp"><b>${esc(mine.name)}</b><div class="muted">${mine.members.length} / ${MAX} players</div></div><a class="kbtn red sm" href="#clubs/${mine.id}">OPEN</a></div>${mine.auto ? '' : '<div class="muted small" style="margin-top:6px">Want another club? Open yours and tap LEAVE (once every 7 days), then press JOIN on an open club.</div>'}</div>` : ''}
    ${signedIn && (!mine || mine.auto) ? `<div class="card" style="border:2px dashed #ffd84a;text-align:center"><div class="hd" style="color:#ffd84a">${mine ? 'WANT YOUR OWN CLUB?' : 'NO CLUB YET?'}</div><div class="muted" style="margin-bottom:6px">${mine ? `The league placed you at ${esc(mine.name)}. Found your own club or join one of your friends, any time, no waiting.` : 'We put you in an open club with free spots that needs your position.'}</div>${mine ? '' : '<button class="kbtn red" id="cAuto">⚡ JOIN A CLUB FOR ME</button>'}<button class="kbtn" id="cNew">＋ CREATE A CLUB</button></div>
      <div class="card" id="cForm" hidden><div class="hd">CREATE YOUR CLUB</div><input id="cName" class="in" maxlength="18" placeholder="Club name (3-18 letters)" autocomplete="off">
        <div class="row" style="margin-top:8px"><div id="cPrev"></div><div class="sp"><div class="muted">SHIELD</div><div id="cSh"></div><div class="muted">STRIPE</div><div id="cSt"></div></div></div><div class="muted">PATTERN</div><div id="cPt"></div><div class="muted">ICON</div><div id="cIc"></div>
        <div class="hd" style="margin-top:8px">WHO CAN JOIN?</div><div class="tog"><button class="kbtn gr" id="cOp">🔓 OPEN</button><button class="kbtn ghost" id="cIn">🔒 INVITE ONLY</button></div>
        <button class="kbtn red" id="cGo" style="width:100%;margin-top:10px">CREATE CLUB</button><div class="muted small">You become the captain. Up to ${MAX} players, ${MIN} to play in the league.</div></div>` : ''}
    <input id="cSearch" class="in" placeholder="🔍 search clubs…" value="${esc(view.dataset.cq || '')}" style="margin:6px 0">
    ${c.cm && c.cm(null) ? `<div class="card"><div class="hd">CLUB MATCHES · tap to watch</div>${c.cm(null)}</div>` : ''}
    ${leagueCard(esc, L, byId, null, ME && ME.club)}
    ${list.map((x) => `<div class="card cl" data-c="${x.id}"><div class="row">${logoSvg(x.logo, 44)}<div class="sp"><b class="hd2">${esc(x.name)}</b><div class="muted">${x.members.length} / ${MAX} · ${x.open ? 'open' : '🔒 invite only'}${x.members.length >= MIN ? '' : ' · forming'}</div>${segBar(x.members.length).replace('class="seg"', 'class="seg mini"')}</div>${signedIn && (!mine || mine.auto) ? (x.members.length >= MAX ? '<span class="kbtn sm ghost">FULL</span>' : x.open ? `<button class="kbtn gr sm" data-join="${x.id}">JOIN</button>` : `<button class="kbtn sm" data-code="${x.id}">CODE</button>`) : '<span class="kbtn sm">VIEW</span>'}</div></div>`).join('') || '<p class="muted">No clubs yet. Be the first: create one!</p>'}
    ${all.length > shown ? `<button class="kbtn" id="cMore" style="width:100%">SHOW MORE CLUBS (${all.length - shown} left)</button>` : ''}
    <div class="card"><div class="hd">RULES</div><div class="muted">• one club at a time, your national team stays<br>• switch clubs once every 7 days<br>• the captain can drop players and pass the armband<br>• a club needs ${MIN} players to enter the league; max ${MAX}</div></div>`;
  const more = view.querySelector('#cMore'); if (more) more.onclick = () => { view.dataset.cshow = shown + 24; clubsPage(c); };
  view.querySelector('#cSearch').oninput = (e) => { view.dataset.cq = e.target.value; clubsPage(c); const i = view.querySelector('#cSearch'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); };
  view.querySelectorAll('.cl').forEach((d) => d.onclick = (e) => { if (!e.target.closest('button')) location.hash = `clubs/${d.dataset.c}`; });
  view.querySelectorAll('[data-join]').forEach((b) => b.onclick = () => send('join', { club: b.dataset.join }, 'You are joining the club.', b));
  view.querySelectorAll('[data-code]').forEach((b) => b.onclick = () => { const cd = (prompt('Invite code:') || '').trim().toUpperCase(); if (cd) send('join', { club: b.dataset.code, code: cd }, 'You are joining the club.', b); });
  const auto = view.querySelector('#cAuto'); if (auto) auto.onclick = () => send('auto', {}, 'We are looking for a club for you.', auto);
  const nw = view.querySelector('#cNew'); if (nw) {
    let sh = SHIELDS[0], st = STRIPES[0], ic = 'star', pt = 'fess', open = true;
    const prev = () => { view.querySelector('#cPrev').innerHTML = logoSvg({ shield: sh, stripe: st, icon: ic, pattern: pt }, 84); };
    const sw = (el, arr, cur, set) => { el.innerHTML = arr.map((v) => `<span class="sw ${v === cur() ? 'sel' : ''}" data-v="${v}" style="background:${v}"></span>`).join(''); el.querySelectorAll('.sw').forEach((s) => s.onclick = () => { set(s.dataset.v); paintAll(); }); };
    const paintAll = () => { sw(view.querySelector('#cSh'), SHIELDS, () => sh, (v) => (sh = v)); sw(view.querySelector('#cSt'), STRIPES, () => st, (v) => (st = v));
      view.querySelector('#cPt').innerHTML = PATTERNS.map((k) => `<span class="ic pt ${k === pt ? 'sel' : ''}" data-p="${k}">${logoSvg({ shield: sh, stripe: st, icon: ic, pattern: k }, 30)}</span>`).join(''); view.querySelectorAll('#cPt .pt').forEach((s) => s.onclick = () => { pt = s.dataset.p; paintAll(); });
      view.querySelector('#cIc').innerHTML = Object.keys(ICONS).map((k) => `<span class="ic ${k === ic ? 'sel' : ''}" data-i="${k}">${iconSvg(k, 26)}</span>`).join(''); view.querySelectorAll('#cIc .ic').forEach((s) => s.onclick = () => { ic = s.dataset.i; paintAll(); });
      view.querySelector('#cOp').classList.toggle('ghost', !open); view.querySelector('#cOp').classList.toggle('gr', open); view.querySelector('#cIn').classList.toggle('ghost', open); view.querySelector('#cIn').classList.toggle('gr', !open); prev(); };
    nw.onclick = () => { const f = view.querySelector('#cForm'); f.hidden = !f.hidden; paintAll(); };
    view.querySelector('#cOp').onclick = () => { open = true; paintAll(); }; view.querySelector('#cIn').onclick = () => { open = false; paintAll(); };
    view.querySelector('#cGo').onclick = (e) => { const name = view.querySelector('#cName').value.trim().replace(/\s+/g, ' ');
      if (!/^[A-Za-z0-9][A-Za-z0-9 ]{1,16}[A-Za-z0-9]$/.test(name)) return alert('The name needs 3-18 letters or numbers.'); const cid = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); if (clubs.some((x) => x.id === cid || x.name.toLowerCase() === name.toLowerCase())) return alert('A club with this name already exists. Pick another name.');
      const code = open ? '' : randCode(name); if (code) localStorage.setItem(codeKey(name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')), code);
      send('create', { name, shield: sh, stripe: st, icon: ic, pattern: pt, open, code }, `${name} is being founded.`, e.target); };
  }
  if (joinCode && id && !byId[id]) view.querySelector('#cmsg').innerHTML += '<div class="card errc">That club does not exist (anymore).</div>';
}
