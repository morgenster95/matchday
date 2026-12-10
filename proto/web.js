// Web mockup: same layout idea as Fronta (static site + data JSON + Firebase only for claim and player orders).
// Here everything comes from the demo world (proto/demo.js), nothing is saved.
import { NATIONS, upgradeCost, MAIN } from '../sim/match.js';
import { DAY, teams, team, matches, results, allPlayers, table, scorers } from './demo.js';
import { drawText } from './font.js';
import { kickoff, hhmm, LEN, EVENING, clockMinute, isHalfTime, scoreAt } from './schedule.js';

const $ = (s) => document.querySelector(s);
const view = $('#view');
const q = new URLSearchParams(location.search);
const ME = allPlayers.find((p) => p.handle === q.get('me')) || [...team('CZE').squad].sort((a, b) => b.goals - a.goals)[0];
const kit = (c) => `<span class="kit" style="background:${NATIONS[c].kit.shirt};--sh:${NATIONS[c].kit.shorts}"></span>`;
const nm = (c) => NATIONS[c].name;
const cnt = (c) => (team(c).squad.length ? `<small>${team(c).squad.length} player${team(c).squad.length > 1 ? 's' : ''}</small>` : '<span class="ai">AI</span>');
const formHtml = (f) => f.slice(-5).map((r) => `<span class="f ${r}">${r}</span>`).join('');
const STATN = { pace: 'Pace', shoot: 'Shooting', pass: 'Passing', def: 'Defending', gk: 'Goalkeeping' };

// logo + header
{
  const c = $('#logo').getContext('2d');
  drawText(c, 'MATCHDAY', 2, 3, '#f2d22e', 2, '#3a2a00');
  $('#dayno').innerHTML = `DAY ${DAY} · <span class="live">● LIVE</span>`;
  $('#counts').textContent = `${allPlayers.length} players · ${teams.filter((t) => t.squad.length).length}/${teams.length} nations`;
}

// ---------- live schedule ----------
// Demo clock: real time, but placed inside today's matchday (?now=HH:MM, default 16:47 UTC) so the page shows all three states.
const nowParam = q.get('now') || '16:47';
const dayStart = Date.UTC(2026, 11, 10);
const offset = dayStart + (+nowParam.slice(0, 2) * 60 + +nowParam.slice(3)) * 60000 - Date.now();
const NOW = () => Date.now() + offset;
// prime time: matches with the most real players kick off last (evening in Europe, afternoon in the US)
const realN = (x) => team(x.h).squad.length + team(x.a).squad.length;
const slots = matches.map((x, i) => i).sort((a, b) => realN(matches[a]) - realN(matches[b]));
const ko = (slot) => kickoff(dayStart, slot);
const statusOf = (slot) => { const el = (NOW() - ko(slot)) / 1000; return el < 0 ? 'next' : el < LEN ? 'live' : 'ft'; };
let hideScores = false;

function finishedToday() { return slots.filter((i, slot) => statusOf(slot) === 'ft').map((i) => matches[i]); }

function matchesView() {
  const liveSlot = slots.findIndex((i, slot) => statusOf(slot) === 'live');
  const nextSlot = slots.findIndex((i, slot) => statusOf(slot) === 'next');
  const showSlot = liveSlot >= 0 ? liveSlot : nextSlot;
  let h = '';
  if (showSlot >= 0) {
    const i = slots[showSlot], x = matches[i];
    h += `<div class="card featured"><iframe id="player" src="./index.html?embed=1&m=${i}&live=${ko(showSlot) - offset}&ko=${hhmm(ko(showSlot))}"></iframe>
      <div class="cap"><span>${liveSlot >= 0 ? '<span class="live">● LIVE</span>' : 'NEXT'} ${nm(x.h)} v ${nm(x.a)}</span><span id="capR"></span></div></div>`;
  }
  const ft = finishedToday().length;
  h += `<div class="ctl" style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:14px 0 6px">Matchday ${DAY} · ${ft}/16 played</h2>
    <label class="dim"><input type="checkbox" id="hide" ${hideScores ? 'checked' : ''}> hide scores</label></div>`;
  slots.forEach((i, slot) => {
    const x = matches[i], st = statusOf(slot), el = (NOW() - ko(slot)) / 1000;
    let mid;
    if (st === 'ft') mid = hideScores ? '<small>FT</small>' : `${x.m.score[0]} - ${x.m.score[1]}<br><small>FT</small>`;
    else if (st === 'live') { const s = scoreAt(x.m, el); mid = `<span class="live">${hideScores ? '' : s[0] + ' - ' + s[1]}</span><br><small class="live">● ${isHalfTime(el) ? 'HT' : Math.floor(clockMinute(el)) + "'"}</small>`; }
    else mid = `${hhmm(ko(slot))}<br><small>UTC</small>`;
    const btn = st === 'next' ? '' : `<button data-w="${slot}">${st === 'live' ? '▶ Live' : '▶ Replay'}</button>`;
    h += `<div class="card match ${st}"><div class="t">${kit(x.h)}<div>${nm(x.h)}<br>${cnt(x.h)}</div></div>
      <div class="sc">${mid}${btn ? '<br>' + btn : ''}</div><div class="t r"><div>${nm(x.a)}<br>${cnt(x.a)}</div>${kit(x.a)}</div></div>`;
  });
  h += `<div class="card"><b>Evening edition · ${hhmm(dayStart + EVENING * 60000)} UTC</b>
    <p class="dim" style="margin:4px 0 0">When the last match ends: final table, coins for every player, diary entries, the Matchday Gazette and the highlights video of all goals.</p></div>`;
  view.innerHTML = h;
  const cap = () => {
    const el = document.getElementById('capR'); if (!el || showSlot < 0) return;
    const e = (NOW() - ko(showSlot)) / 1000;
    if (e < 0) { const l = Math.ceil(-e); el.textContent = `kick-off in ${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`; }
    else el.textContent = isHalfTime(e) ? 'half time' : `${Math.floor(clockMinute(e))}'`;
  };
  cap(); clearInterval(window.__capT); window.__capT = setInterval(cap, 1000);
  $('#hide').onchange = (e) => { hideScores = e.target.checked; matchesView(); };
  view.querySelectorAll('[data-w]').forEach((b) => b.onclick = () => {
    const slot = +b.dataset.w, i = slots[slot];
    $('#player') && ($('#player').src = statusOf(slot) === 'live' ? `./index.html?embed=1&m=${i}&live=${ko(slot) - offset}&ko=${hhmm(ko(slot))}` : `./index.html?embed=1&m=${i}`);
    scrollTo({ top: 0, behavior: 'smooth' });
  });
}

function liveTable() {
  const rows = teams.map((t) => ({ ...t, form: [...t.form], today: false }));
  const R = (c) => rows.find((r) => r.code === c);
  for (const x of finishedToday()) {
    const [g0, g1] = x.m.score;
    for (const [r, f, a] of [[R(x.h), g0, g1], [R(x.a), g1, g0]]) {
      r.P++; r.GF += f; r.GA += a; r.today = true;
      if (f > a) { r.W++; r.Pts += 3; r.form.push('W'); } else if (f === a) { r.D++; r.Pts++; r.form.push('D'); } else { r.L++; r.form.push('L'); }
    }
  }
  return rows.sort((x, y) => y.Pts - x.Pts || (y.GF - y.GA) - (x.GF - x.GA) || y.GF - x.GF);
}

function tableView() {
  let h = `<h2>Live table · ${finishedToday().length} of 16 today's matches in</h2><div class="card"><table>
    <tr><th>#</th><th class="n">Nation</th><th>Pl</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th><th>Form</th></tr>`;
  liveTable().forEach((t, i) => {
    h += `<tr class="${t.code === ME.nation ? 'mine' : ''}"><td>${i + 1}</td><td class="n">${kit(t.code)} ${t.code}${t.today ? ' <small class="live">•</small>' : ''}</td>
      <td>${t.squad.length || '<span class="ai">AI</span>'}</td><td>${t.P}</td><td>${t.W}</td><td>${t.D}</td><td>${t.L}</td>
      <td>${t.GF - t.GA > 0 ? '+' : ''}${t.GF - t.GA}</td><td><b>${t.Pts}</b></td><td>${formHtml(t.form)}</td></tr>`;
  });
  h += `</table><p class="dim">Pl = real players claimed. AI = nobody has claimed this nation yet.</p></div><h2>Top scorers</h2><div class="card"><table>`;
  for (const p of scorers()) h += `<tr><td class="n">${kit(p.nation)} ${p.handle}</td><td class="n dim">${p.pos}</td><td>${p.goals} goals</td><td class="dim">${p.assists} ast</td></tr>`;
  view.innerHTML = h + '</table></div>';
}

function nationsView(code) {
  if (!code) {
    let h = `<h2>Nations</h2><div class="grid2">`;
    for (const t of [...teams].sort((a, b) => b.squad.length - a.squad.length)) {
      h += `<div class="card nation" data-n="${t.code}">${kit(t.code)}<b>${nm(t.code)}</b>${cnt(t.code)}</div>`;
    }
    view.innerHTML = h + '</div>';
    view.querySelectorAll('[data-n]').forEach((d) => d.onclick = () => (location.hash = `nations/${d.dataset.n}`));
    return;
  }
  const t = team(code), pos = table().indexOf(t) + 1;
  let h = `<div class="card"><div style="display:flex;align-items:center;gap:10px">${kit(code)}<h3 style="margin:0;flex:1">${nm(code)}</h3>
    <span class="dim">${pos}. place · ${t.Pts} pts</span></div><div style="margin-top:6px">${formHtml(t.form)}</div></div>`;
  h += `<h2>Tactics vote for tomorrow</h2><div class="card"><div class="vote">
    <button class="btn ghost">ATTACK<span class="pct">41 %</span></button><button class="btn">BALANCED<span class="pct">38 %</span></button><button class="btn ghost">DEFEND<span class="pct">21 %</span></button></div>
    <p class="dim" style="margin:8px 0 0">Only players of ${nm(code)} can vote. Closes at kick-off.</p></div>`;
  h += `<h2>Squad · ${t.squad.length} players</h2><div class="card"><table><tr><th class="n">Player</th><th>Pos</th><th>Apps</th><th>Goals</th><th>Form</th></tr>`;
  const order = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
  for (const p of [...t.squad].sort((a, b) => order[a.pos] - order[b.pos] || b.apps - a.apps)) {
    h += `<tr class="${p === ME ? 'mine' : ''}"><td class="n">${p.handle}${p.perk === 'armband' ? ' ©' : ''}${p.injured ? ' <span class="ai">INJURED</span>' : ''}</td>
      <td>${p.pos}</td><td>${p.apps}</td><td>${p.goals}</td><td>${formHtml(p.form)}</td></tr>`;
  }
  if (!t.squad.length) h += `<tr><td class="n dim" colspan="5">Nobody yet. Be the first footballer of ${nm(code)}!</td></tr>`;
  view.innerHTML = h + `</table></div><button class="btn" id="join" style="width:100%">Play for ${nm(code)}</button>`;
  $('#join').onclick = () => claim(code);
}

function avatar(cv, p) {
  const c = cv.getContext('2d'); cv.width = 12; cv.height = 16;
  const k = p.pos === 'GK' ? { shirt: '#3fbf5a', shorts: '#222', socks: '#3fbf5a' } : NATIONS[p.nation].kit;
  const skins = ['#f1c7a0', '#dba27a', '#b87a50', '#8a5634'], hairs = ['#2a1d14', '#c89a4a', '#111', '#7a4a22'];
  const hsh = [...p.handle].reduce((a, ch) => a * 31 + ch.charCodeAt(0) >>> 0, 7);
  const P = (x, y, col, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const sk = skins[hsh % 4], hr = hairs[(hsh >> 4) % 4];
  P(4, 1, hr, 4, 1); P(4, 2, sk, 4, 3); P(3, 2, hr, 1, 2); P(5, 3, '#2a1a12'); P(7, 3, '#2a1a12');
  P(3, 5, k.shirt, 6, 5); P(2, 6, k.shirt, 1, 2); P(9, 6, k.shirt, 1, 2); P(2, 8, sk); P(9, 8, sk);
  if (p.perk === 'armband') P(2, 6, '#f2d22e', 1, 1);
  P(3, 10, k.shorts, 6, 2); P(4, 12, k.socks, 1, 3); P(7, 12, k.socks, 1, 3); P(4, 15, '#1a1a1a'); P(7, 15, '#1a1a1a');
  P(9, 14, '#fff', 2, 2); P(10, 14, '#222');
}

let pending = [];
function meView() {
  const p = ME, main = MAIN[p.pos];
  const stats = p.pos === 'GK' ? ['gk', 'pace', 'pass'] : ['shoot', 'pass', 'pace', 'def'];
  let h = `<div class="card pcard"><canvas id="av"></canvas><div>
      <h3>${p.handle}</h3><div class="dim">${kit(p.nation)} ${nm(p.nation)} · ${p.pos}${p.injured ? ' · <span class="ai">INJURED ' + p.injured + ' d</span>' : ''}</div>
      <div class="badges" style="margin:6px 0">${p.perk === 'armband' ? '<span>© Captain armband</span>' : ''}${p.perk === 'boots' ? '<span>Golden boots</span>' : ''}<span>${p.apps} apps</span><span>${p.goals} goals</span><span>${p.assists} assists</span></div>
      <div class="coins">${p.coins} <small class="dim">coins</small></div></div></div>`;
  h += `<h2>Train · spend coins</h2><div class="card">`;
  for (const s of stats) {
    const cost = upgradeCost(p.stats[s]);
    h += `<div class="stat"><span>${STATN[s]}${s === main ? ' ★' : ''}</span><div class="bar"><i style="width:${p.stats[s]}%"></i></div>
      <b>${p.stats[s]}</b><button class="btn" data-up="${s}" ${p.coins < cost ? 'disabled' : ''}>+1 · ${cost}</button></div>`;
  }
  h += `<p class="dim" style="margin:6px 0 0">★ main stat for your position. Each point costs more than the last.</p>${pending.length ? `<div class="pending">Orders sent: ${pending.join(', ')}. Your coach will confirm within 10 minutes.</div>` : ''}</div>`;
  h += `<h2>Diary</h2><div class="card diary">`;
  for (const e of [...p.diary].reverse()) h += `<p><b>Day ${e.day}</b>${e.text}</p>`;
  view.innerHTML = h + '</div>';
  avatar($('#av'), p);
  view.querySelectorAll('[data-up]').forEach((b) => b.onclick = () => {
    const s = b.dataset.up; const c = upgradeCost(p.stats[s]);
    if (p.coins < c) return;
    p.coins -= c; p.stats[s]++; pending.push(`${STATN[s]} +1`); meView();
  });
}

function claim(code = '') {
  const m = $('#modal');
  const opts = Object.entries(NATIONS).map(([c, n]) => `<option value="${c}" ${c === code ? 'selected' : ''}>${n.name}</option>`).join('');
  m.innerHTML = `<div class="sheet"><h3 style="margin:0 0 4px">Claim your footballer</h3><p class="dim" style="margin:0">Free. One player per Instagram account.</p>
    <div class="step"><span class="n">1</span><div>Pick your nation and position<br><select>${opts}</select> <select><option>Forward</option><option>Midfielder</option><option>Defender</option><option>Goalkeeper</option></select></div></div>
    <div class="step"><span class="n">2</span><div>Sign in with Google <span class="dim">(so only you can train your player)</span></div></div>
    <div class="step"><span class="n">3</span><div>Comment this code under any post of our Instagram:<div class="code">KICKOFF-7K2Q</div><span class="dim">The bot links your comment to your player within 5 minutes and replies.</span></div></div>
    <button class="btn" style="width:100%">Sign in with Google</button> <p class="dim" style="text-align:center;margin:10px 0 0">Or just comment <b>CLAIM Czechia striker</b> under the pinned post.</p>
    <p style="text-align:center;margin:8px 0 0"><button class="btn ghost" id="closeM">Close</button></p></div>`;
  m.hidden = false;
  $('#closeM').onclick = () => (m.hidden = true);
}
$('#claimBtn').onclick = () => claim();

function route() {
  const [tab, arg] = (location.hash.slice(1) || 'matches').split('/');
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  ({ matches: matchesView, table: tableView, nations: () => nationsView(arg), me: meView }[tab] || matchesView)();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();
if (q.get('claim')) claim('CZE');
