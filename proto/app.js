// Web mockup in the MUD AND IRON layout: game screen on the left, panel on the right, bar at the bottom.
// Same data idea as Fronta (static site + data JSON + Firebase only for claim and player orders).
// Here everything comes from the demo world (proto/demo.js), nothing is saved.
import { NATIONS, upgradeCost, MAIN, PAY, pickXI } from '../sim/match.js';
import { DAY, EMPTY, LIVE, PRESEASON, DAYSTART, WORLD_DATA, teams, team, matches, results, allPlayers, table, scorers } from './demo.js';
import { drawText } from './font.js';
import { VARIANTS, buildSprite, HATS } from './styles.js';
import { startPreview } from './perkprev.js';
import { stadiumUrl, lockerScene, iconUrl, itemIcon, bootIcon, STAT_ICON } from './fut.js';
import { SHOP, applyOrder, trainable, POSITIONS, POS_NAME, isHat, previewPos, PERKS, canUse, MSG_RE } from '../engine/shop.js';
import * as acc from './account.js';
import { cardHtml, paintCards, rating, TIERS, badgeSvg } from './cards.js';
import { kickoff, hhmm, LEN, EVENING, clockMinute, isHalfTime, scoreAt } from './schedule.js';
import { clubsPage, logoSvg } from './clubs.js';

const $ = (s) => document.querySelector(s);
const VIEWER = new URL('./index.html', import.meta.url).href;   // match viewer next to this file
const view = $('#panel');
const q = new URLSearchParams(location.search);
const meHandle = (q.get('me') || (LIVE ? localStorage.getItem('pk_me') : '') || '').toLowerCase().replace('@', '');
const ME = LIVE ? allPlayers.find((p) => p.handle === meHandle) || null : EMPTY ? null : allPlayers.find((p) => p.handle === q.get('me')) || [...team('CZE').squad].sort((a, b) => b.goals - a.goals)[0];
const EMB = LIVE ? `#embed=1&world=1${EMPTY ? '&anon=1' : ''}${meHandle ? '&me=' + encodeURIComponent(meHandle) : ''}` : EMPTY ? '#embed=1&empty=1&anon=1' : '#embed=1';
const IG = 'https://www.instagram.com/pixkicker';
const PATREON = 'https://www.patreon.com/c/PIXKICKER';
const SOON = `<div class="welcome"><b>KICK-OFF SOON</b><p>Comment your country under any post on our Instagram. You get your own footballer and play for your nation every day.</p><a class="kbtn red" href="${IG}" target="_blank" rel="noopener">Open @pixkicker</a></div>`;
const kit = (c) => `<span class="kit" style="background:${NATIONS[c].kit.shirt};--sh:${NATIONS[c].kit.shorts}"></span>`;
const nm = (c) => NATIONS[c].name;
const cnt = (c) => (team(c).squad.length ? `<small>${team(c).squad.length} player${team(c).squad.length > 1 ? 's' : ''}</small>` : '<small>0 players</small>');
const formHtml = (f) => f.slice(-5).map((r) => `<span class="f ${r}">${r}</span>`).join('');
const sv = (p, k) => p.stats[k] ?? p.stats.gk;
const STATN = { pace: 'Pace', shoot: 'Shooting', pass: 'Passing', def: 'Defending', gk: 'Goalkeeping', ref: 'Reflexes', dist: 'Distribution' };

// logo + header
{
  $('#dayno').textContent = LIVE ? (DAY && !PRESEASON ? `MATCHDAY ${DAY}` : 'PRESEASON') : EMPTY ? 'PRESEASON' : `MATCHDAY ${DAY} · WINTER CUP`;
  $('#counts').innerHTML = `<b>${allPlayers.length.toLocaleString('en')}</b> players`;
  $('#nations').innerHTML = `${teams.filter((t) => t.squad.length).length} of ${teams.length} nations claimed`;
}

// ---------- live schedule ----------
// Demo clock: real time, but placed inside today's matchday (?now=HH:MM, default 16:47 UTC) so the page shows all three states.
const nowParam = q.get('now') || (EMPTY || LIVE ? new Date().toISOString().slice(11, 16) : '16:47');
// Times are shown in the viewer's own time zone, with the zone named (the game itself runs on UTC).
const lt = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
const TZ = (() => { try { return new Intl.DateTimeFormat('en-GB', { timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName').value; } catch { return 'UTC'; } })();
const ltz = (ms) => `${lt(ms)} ${TZ}`;
const atUTC = (h) => { const d = new Date(); d.setUTCHours(h, 0, 0, 0); return ltz(+d); };
const dayStart = LIVE ? DAYSTART : EMPTY ? Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) : Date.UTC(2026, 11, 10);
const offset = LIVE && !q.get('now') ? 0 : dayStart + (+nowParam.slice(0, 2) * 60 + +nowParam.slice(3)) * 60000 - Date.now();
const NOW = () => Date.now() + offset;
// prime time: matches with the most real players kick off last (evening in Europe, afternoon in the US)
const realN = (x) => team(x.h).squad.length + team(x.a).squad.length;
const slots = LIVE ? matches.map((x, i) => i) : matches.map((x, i) => i).sort((a, b) => realN(matches[a]) - realN(matches[b])); // live: the bot already ordered them
const ko = (slot) => kickoff(dayStart, slot);
const statusOf = (slot) => { if (PRESEASON) return 'ft'; if (!matches[slots[slot]].m) return 'next'; const el = (NOW() - ko(slot)) / 1000; return el < 0 ? 'next' : el < LEN ? 'live' : 'ft'; };
// live: a match reaches the page when the bot locks it (~10 min before kick-off); reload when one is due and missing
if (LIVE) setInterval(() => { if (slots.some((i, slot) => !matches[i].m && NOW() > ko(slot) - 4 * 60000)) location.reload(); }, 60000);
let hideScores = false;
const FIRSTDAY = `First matchday: ${new Date().getUTCHours() * 60 + new Date().getUTCMinutes() < 12 * 60 + 50 ? 'today' : 'tomorrow'} from ${atUTC(13)}`;

function finishedToday() { return slots.filter((i, slot) => statusOf(slot) === 'ft').map((i) => matches[i]); }

let onScreen = null;   // slot shown on the big screen
function show(slot) {
  const i = slots[slot], st = statusOf(slot);
  onScreen = slot;
  const x = matches[i], fm = st === 'next' && x.fm, th = fm && x.fmH ? x.fmH : x.h, ta = fm && x.fmA ? x.fmA : x.a;   // a recording shows the teams that really played it
  const src = (st === 'ft' || fm) ? `${VIEWER}${EMB}&m=${i}&style=cute20` : `${VIEWER}${EMB}&m=${i}&live=${ko(slot) - offset}&ko=${hhmm(ko(slot))}&style=cute20`;
  $('#screen').src = src;
  $('#onair').innerHTML = `${PRESEASON ? 'FRIENDLY' : fm ? esc(x.fmTag || 'REPLAY') : st === 'live' ? '<span class="live">● LIVE</span>' : st === 'ft' ? 'REPLAY' : 'NEXT'} · ${nm(th)} v ${nm(ta)}${fm && x.fmTag !== 'FRIENDLY' ? ` <span class="dim">· up next: ${x.h} v ${x.a} at ${ltz(ko(slot))}</span>` : ''}`;
  document.querySelectorAll('.row[data-s]').forEach((r) => r.classList.toggle('on', +r.dataset.s === slot));
  renderLineup(); badge();
  const ch = channels(), k = ch.indexOf(slot);
  $('#chName').textContent = `${st === 'live' ? 'LIVE' : 'REPLAY'} ${th}-${ta} · ${k + 1}/${ch.length}`;
}
// corner icon on the TV: red LIVE while the match on screen is on, grey REPLAY otherwise
function badge() {
  const b = $('#tvbadge'); if (!b || onScreen == null) return;
  const st = statusOf(onScreen), live = st === 'live';
  b.className = live ? 'live' : ''; b.textContent = live ? '● LIVE' : '▶ ' + (matches[slots[onScreen]].fm && st === 'next' ? (matches[slots[onScreen]].fmTag || 'REPLAY') : 'REPLAY');
}
function channels() {
  const live = [], ft = [];
  slots.forEach((i, slot) => { const st = statusOf(slot); if (st === 'live') live.push(slot); else if (st === 'ft') ft.push(slot); });
  if (!live.length && !ft.length) return slots.map((i, slot) => slot).filter((slot) => matches[slots[slot]].fm); // nothing locked yet: friendlies keep the TV running
  return [...live, ...ft.reverse()];
}
function zap(d) { const ch = channels(); if (!ch.length) return; const k = ch.indexOf(onScreen); show(ch[(k + d + ch.length) % ch.length]); }
// spoken commentary (ElevenLabs voice) is off until the viewer taps SOUND; the viewer iframe gets the switch by message
const sndOn = () => localStorage.getItem('pk_sound') === '1';
const sndPaint = () => { const b = $('#snd'); b.textContent = sndOn() ? 'SOUND ON' : 'SOUND OFF'; b.style.color = sndOn() ? '#f2d22e' : ''; };
const sndSend = () => $('#screen').contentWindow?.postMessage({ pkSound: sndOn() }, '*');
$('#snd').onclick = () => { localStorage.setItem('pk_sound', sndOn() ? '0' : '1'); sndPaint(); sndSend(); };
$('#screen').addEventListener('load', () => { sndSend(); setTimeout(sndSend, 400); setTimeout(sndSend, 1500); }); sndPaint();
// a tap anywhere on the page (or coming back to the tab) re-sends the switch, which also revives audio the browser has suspended
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (sndOn()) sndSend(); }, true);
addEventListener('visibilitychange', () => { if (!document.hidden && sndOn()) sndSend(); });
setInterval(() => { if (sndOn()) sndSend(); }, 20000);
$('#fsb').onclick = () => {
  const tv = document.querySelector('.tv');
  if (document.fullscreenElement || tv.classList.contains('fs')) { tv.classList.remove('fs'); document.fullscreenElement && document.exitFullscreen(); return; }
  if (tv.requestFullscreen) tv.requestFullscreen().catch(() => tv.classList.add('fs')); else tv.classList.add('fs');
};
addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('.tv').classList.remove('fs'); });
$('#chPrev').onclick = () => zap(-1);
$('#chNext').onclick = () => zap(1);
// ---------- club league matches: announced, countdown, watch on the big screen (the viewer gets ?club=<fixture id>) ----------
const clubFx = () => (WORLD_DATA?.clubLeague?.fixtures || []);
const clubById = (id) => (WORLD_DATA?.clubs || []).find((c) => c.id === id);
const clubRows = (only, max = 8) => {
  const now = NOW(), list = clubFx().filter((f) => !only || f.h === only || f.a === only).sort((x, y) => (+!!x.fin - +!!y.fin) || x.ko - y.ko).slice(0, max);
  return list.map((f) => {
    const H = clubById(f.h), A = clubById(f.a); if (!H || !A) return '';
    const el = (now - f.ko) / 1000, fin = f.fin || el >= LEN, live = !fin && el >= 0;
    const mins = Math.max(1, Math.ceil((f.ko - now) / 60000));
    const mid = fin ? (hideScores || !f.score ? 'FT' : `${f.score[0]}-${f.score[1]}`) : live ? '<span class="live">● LIVE</span>' : `${mins >= 60 ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm' : mins + ' min'}<small> · ${lt(f.ko)}</small>`;
    const mine = ME && (ME.club === f.h || ME.club === f.a);
    return `<div class="row cm ${live ? 'live' : fin ? 'ft' : 'next'}" data-watch="${esc(f.id)}"><span class="tm">${logoSvg(H.logo, 18)} ${esc(H.name)}</span><span class="sc">${mid}</span><span class="tm r">${esc(A.name)} ${logoSvg(A.logo, 18)}</span><span class="who">${mine ? '<b style="color:#f2d22e">★ YOUR CLUB</b>' : fin ? 'replay' : live ? 'watch live' : 'kick-off in your time'}</span></div>`;
  }).join('');
};
function watchClub(id) {
  const f = clubFx().find((x) => x.id === id), H = f && clubById(f.h), A = f && clubById(f.a); if (!f || !H || !A) return;
  if (!f.lock) { $('#onair').innerHTML = `CLUB MATCH · ${esc(H.name)} v ${esc(A.name)} <span class="dim">· the line-ups are frozen 5 min before kick-off, then the match is here</span>`; scrollTo(0, 0); return; }
  const el = (NOW() - f.ko) / 1000, fin = f.fin || el >= LEN;
  $('#screen').src = `${VIEWER}${EMB}&club=${encodeURIComponent(id)}&style=cute20${fin ? '' : `&live=${f.ko - offset}&ko=${hhmm(f.ko)}`}`;
  $('#onair').innerHTML = `${fin ? 'REPLAY' : el >= 0 ? '<span class="live">● LIVE</span>' : 'NEXT'} · CLUB MATCH · ${esc(H.name)} v ${esc(A.name)}`;
  $('#chName').textContent = `CLUB MATCH · ${H.name} v ${A.name}`; scrollTo(0, 0); view.scrollTop = 0;
}
view.addEventListener('click', (e) => { const r = e.target.closest('[data-watch]'); if (r) watchClub(r.dataset.watch); });
function matchRow(slot) {
  const i = slots[slot], x = matches[i], st = statusOf(slot), el = (NOW() - ko(slot)) / 1000;
  let mid;
  if (st === 'ft') mid = hideScores ? 'FT' : `${x.m.score[0]}-${x.m.score[1]}`;
  else if (st === 'live') { const sc = scoreAt(x.m, el); mid = `<span class="live">${hideScores ? '' : sc[0] + '-' + sc[1]} ${isHalfTime(el) ? 'HT' : Math.floor(clockMinute(el)) + "'"}</span>`; }
  else mid = lt(ko(slot));
  const real = realN(x);
  return `<div class="row ${st} ${slot === onScreen ? 'on' : ''}" data-s="${slot}">
    <span class="tm">${kit(x.h)} ${x.h}</span><span class="sc">${mid}</span><span class="tm r">${x.a} ${kit(x.a)}</span>
    <span class="who">${ME && (x.h === ME.nation || x.a === ME.nation) ? '<b style="color:#f2d22e">★ YOUR MATCH</b>' : real ? real + ' players' : ''}</span></div>`;
}
function matchesView() {
  const live = [], next = [], ft = [];
  slots.forEach((i, slot) => ({ live, next, ft })[statusOf(slot)].push(slot));
  let h = '';
  { const mine = ME && ME.club && clubFx().filter((f) => !f.fin && (f.h === ME.club || f.a === ME.club) && (NOW() - f.ko) / 1000 < LEN); if (mine && mine.length) h += `<div class="card okc"><b>🏟 YOUR CLUB PLAYS</b><div class="muted small">Kick-off ${lt(mine[0].ko)} ${TZ}. Tap the match to watch it on the big screen.</div>${clubRows(ME.club, 1)}</div>`; }
  if (EMPTY) h += SOON;
  else if (LIVE && !ME) h += `<div class="welcome"><b>GET YOUR OWN FOOTBALLER</b><p><b>New?</b> Comment your country under any post on our Instagram. Your player joins your nation and plays every day.</p><p><b>Already commented?</b> Find your player and tap <b>Claim</b> to train and shop. Claiming happens here on the site, not on Instagram.</p><a class="kbtn red" href="#me">Claim my player</a> <a class="kbtn" href="${IG}" target="_blank" rel="noopener">Open @pixkicker</a></div>`;
  else if (!LIVE && !localStorage.getItem('md_claimed')) h += `<div class="welcome"><b>CLAIM A FOOTBALLER</b><p>Play for your nation. One match a day, live from ${atUTC(13)} (your local time). Win coins, train, buy boots and hats.</p>
    <button class="kbtn red" id="wClaim">Claim a player</button></div>`;
  h += `<div class="mdhead"><div><b>MATCHDAY ${DAY}</b><small>${ft.length} / ${matches.length} completed</small></div><div class="nxt"><canvas class="sky" width="96" height="40"></canvas><span><small>NEXT EDITION</small><b>${atUTC(21)}</b></span></div></div>`;
  { const cr = clubRows(null, 6); if (cr) h += `<h3 class="hl">Club league <span class="dim">· times in ${TZ}</span></h3>${cr}`; }
  h += `<h3 class="hl">Live now</h3>${live.map(matchRow).join('') || '<p class="muted">No match on right now.</p>'}`;
  h += `<h3 class="hn">Up next <span class="dim">· times in ${TZ}</span></h3>${next.map(matchRow).join('') || `<p class="muted">${PRESEASON ? FIRSTDAY + '.' : `All matches played. Evening edition at ${atUTC(21)}.`}</p>`}`;
  h += `<h3 class="hf">${PRESEASON ? 'Preseason friendlies' : `Full time · ${ft.length} of ${matches.length}`}</h3>${[...ft].reverse().map(matchRow).join('')}`;
  h += `<p class="muted small">Matches with the most real players kick off last, in prime time.</p>
    <label class="muted small"><input type="checkbox" id="hide" ${hideScores ? 'checked' : ''}> hide scores (no spoilers)</label>`;
  view.innerHTML = h + '<div id="lineup"></div>';
  renderLineup(); view.querySelectorAll('canvas.sky').forEach(skyline);
  $('#wClaim') && ($('#wClaim').onclick = () => claim());
  $('#hide').onchange = (e) => { hideScores = e.target.checked; matchesView(); };
  view.querySelectorAll('.row[data-s]').forEach((r) => r.onclick = () => { location.hash = `match/${r.dataset.s}`; });
  clearTimeout(window.__mvT); window.__mvT = setTimeout(() => { if (curTab === 'matches') matchesView(); }, 15000);
  tick();
}

// night city for the "next edition" card (pixel art, drawn once)
function skyline(cv) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height; let r = 7; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d1f55'); g.addColorStop(1, '#3a2a86'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff'; for (let i = 0; i < 14; i++) c.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H * .5), 1, 1);
  c.fillStyle = '#fff3b8'; c.fillRect(W - 18, 5, 6, 6); c.fillStyle = '#0d1f55'; c.fillRect(W - 16, 4, 4, 4);   // moon
  c.fillStyle = '#17234f'; let x = 0; while (x < W) { const w = 6 + Math.floor(rnd() * 8), h = 10 + Math.floor(rnd() * 18); c.fillRect(x, H - h, w, h);
    c.fillStyle = '#ffd84a'; for (let yy = H - h + 2; yy < H - 2; yy += 4) for (let xx = x + 1; xx < x + w - 1; xx += 3) if (rnd() < .45) c.fillRect(xx, yy, 1, 2); c.fillStyle = '#17234f'; x += w + 1; }
  c.fillStyle = '#2a7a46'; c.fillRect(0, H - 3, W, 3);
}
function tick() {
  badge();
  const n = slots.findIndex((i, slot) => statusOf(slot) === 'next');
  if (PRESEASON) { $('#nextko').textContent = FIRSTDAY; return; }
  if (n < 0) { $('#nextko').textContent = `Evening edition at ${atUTC(21)}`; return; }
  const l = Math.ceil((ko(n) - NOW()) / 1000);
  if (l <= 0) { $('#nextko').textContent = 'Kick-off!'; return; }
  $('#nextko').textContent = `Next kick-off in ${Math.floor(l / 60)}m ${String(l % 60).padStart(2, '0')}s · ${lt(ko(n))} ${TZ}`;
}
setInterval(tick, 1000);

function liveTable() {
  const rows = teams.map((t) => ({ ...t, form: [...t.form], today: false }));
  const R = (c) => rows.find((r) => r.code === c);
  for (const x of (LIVE && (PRESEASON || WORLD_DATA?.today?.settled)) ? [] : finishedToday()) { // live: the evening edition already counted them
    if (LIVE && WORLD_DATA?.today?.slots?.some((q) => q.h === x.h && q.a === x.a && q.fin)) continue;   // counted right after the match
    const [g0, g1] = x.m.score;
    for (const [r, f, a] of [[R(x.h), g0, g1], [R(x.a), g1, g0]]) {
      r.P++; r.GF += f; r.GA += a; r.today = true;
      if (f > a) { r.W++; r.Pts += 3; r.form.push('W'); } else if (f === a) { r.D++; r.Pts++; r.form.push('D'); } else { r.L++; r.form.push('L'); }
    }
  }
  return rows.sort((x, y) => y.Pts - x.Pts || (y.GF - y.GA) - (x.GF - x.GA) || y.GF - x.GF);
}

// a player's club: small crest + name (empty without a club)
const ribbon = (p) => (p && p.patron ? ` <span class="gm" title="${p.patron === 'founder' ? 'Founder' : 'Patron'}">🎗</span>` : '');   // the ribbon next to a patron's name, everywhere his name is shown
const clubTag = (p) => { const k = p && p.club && (WORLD_DATA?.clubs || []).find((x) => x.id === p.club); return k ? ` <span class="ctag" title="${esc(k.name)}">${logoSvg(k.logo, 14)}<i>${esc(k.name)}</i></span>` : ''; };
function tableView() {
  let h = `<h2>Live table · ${finishedToday().length} of ${matches.length} today's matches in</h2><div class="card"><table>
    <tr><th>#</th><th class="n">Nation</th><th>Pl</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th><th>Form</th></tr>`;
  liveTable().forEach((t, i) => {
    h += `<tr class="${t.code === ME?.nation ? 'mine' : ''}"><td>${i + 1}</td><td class="n">${kit(t.code)} ${t.code}${t.today ? ' <small class="live">•</small>' : ''}</td>
      <td>${t.squad.length}</td><td>${t.P}</td><td>${t.W}</td><td>${t.D}</td><td>${t.L}</td>
      <td>${t.GF - t.GA > 0 ? '+' : ''}${t.GF - t.GA}</td><td><b>${t.Pts}</b></td><td>${formHtml(t.form)}</td></tr>`;
  });
  h += `</table><p class="dim">Pl = players who claimed this nation.</p></div><h2>Top scorers</h2><div class="card"><table>`;
  for (const p of scorers()) h += `<tr><td class="n">${kit(p.nation)} ${p.handle}${clubTag(p)}</td><td class="n dim">${p.pos}</td><td>${p.goals} goals</td><td class="dim">${p.assists} ast</td></tr>`;
  view.innerHTML = h + '</table></div>';
}

// another player's public card: stats, form, latest diary lines (opened from a squad or a lineup)
function statTiles(p) {   // real statistics, counted after every match
  const t = p.st || {}, n = (k) => t[k] || 0, per = p.apps ? (p.goals / p.apps).toFixed(2) : '0.00';
  const base = [['Apps', p.apps], ['Goals', p.goals], ['Assists', p.assists], ['Player of match', p.motm || 0]];
  const acc = t.passes ? Math.round(100 * (t.passOk || 0) / t.passes) + '%' : '-';
  let more;
  if (p.pos === 'GK') more = [['Saves', n('saves')], ['Save %', n('saves') + n('conceded') ? Math.round(100 * n('saves') / (n('saves') + n('conceded'))) + '%' : '-'], ['Clean sheets', n('cs')], ['Conceded', n('conceded')], ['Pass %', acc], ['Yellow / red', `${n('yellow')} / ${n('red')}`]];
  else if (p.pos === 'DEF') more = [['Clean sheets', n('cs')], ['Tackles', n('tackles')], ['Pass %', acc], ['Shots', n('shots')], ['Goals / game', per], ['Yellow / red', `${n('yellow')} / ${n('red')}`]];
  else more = [['Shots', n('shots')], ['On target', n('onTarget')], ['Goals / game', per], ['Hat-tricks', n('hat')], ['Tackles', n('tackles')], ['Pass %', acc], ['Offsides', n('offside')], ['Yellow / red', `${n('yellow')} / ${n('red')}`]];
  return `<div class="tiles">${[...base, ...more].map(([k, v]) => `<div class="tile"><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
}
function playerView(handle) {
  const p = allPlayers.find((x) => x.handle === handle);
  if (!p) { view.innerHTML = `<a class="kbtn" href="#nations">◀ Back</a><p class="muted">Player not found.</p>`; return; }
  if (ME && p.handle === ME.handle) { location.replace('#me'); return; }   // your own player: straight to your card with training and shop
  let h = `<a class="kbtn" href="${fromMatch != null ? '#match/' + fromMatch : '#nations/' + p.nation}" style="display:inline-block;margin-bottom:8px">◀ ${fromMatch != null ? 'Back to match' : esc(nm(p.nation))}</a><div class="mehead">${cardHtml(p, { tier: 'cup', big: true })}<div>
    <div class="badges">${p.perk === 'armband' ? '<span>Captain</span>' : ''}${p.claimed ? '<span>Claimed</span>' : ''}<span>${p.apps} apps</span><span>${p.goals} goals</span><span>${p.assists} assists</span>${p.patron ? `<span>🎗 ${LVN[p.patron] || 'PATRON'}</span>` : ''}</div>
    <div style="margin-top:8px">${clubTag(p) ? '<b>Club:</b>' + clubTag(p) : '<span class="dim small">No club yet</span>'}</div>
    ${p.injured ? '<p class="live">INJURED ' + p.injured + ' days</p>' : ''}<div style="margin-top:6px">${formHtml(p.form)}</div>
</div></div>`;
  h += `<h2>Season statistics</h2>${statTiles(p)}<h2>Skills</h2><div class="card">`;
  for (const k of trainable(p.pos)) h += statRow(k, sv(p, k), k === MAIN[p.pos]);
  h += `</div><div class="card plock supcard"><b>🎗 Founder Pass · $5 once</b><p class="dim small" style="margin:4px 0 8px">Goal celebrations, boot trails, a gold card frame and the 🎗 ribbon by your name. One payment, yours forever.</p><a class="kbtn patbtn small" href="${PATREON}" target="_blank" rel="noopener">GET THE FOUNDER PASS</a></div><h2>Diary</h2><div class="card diary">`;
  for (const e of [...p.diary].reverse().slice(0, 8)) h += `<p><b>Day ${e.day || 'one'}</b>${esc(e.text)}</p>`;
  view.innerHTML = h + '</div>';
  paintCards(view, () => p, lookOf);
}
// lineups of the match on the TV: the real players of both nations, click one to open the card
function renderLineup() {
  const el = $('#lineup'); if (!el || onScreen == null) return;
  const x = matches[slots[onScreen]], order = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
  const col = (c) => { const sq = [...team(c).squad].sort((a, b) => order[a.pos] - order[b.pos] || b.apps - a.apps);
    return `<div class="lcol"><div class="lh">${kit(c)}<b>${nm(c)}</b></div>${sq.map((p) => `<div class="lp ${p === ME ? 'mine' : ''}" data-h="${esc(p.handle)}"><span class="dim">${p.pos}</span> ${esc(p.handle)}${p.injured ? ' <span class="ai">INJ</span>' : ''}</div>`).join('') || '<div class="dim small">No real players. Computer team.</div>'}</div>`; };
  el.innerHTML = `<h3>Lineups · ${x.h} v ${x.a}</h3><div class="card lineup">${col(x.h)}${col(x.a)}</div><p class="muted small">Tap a player to see the card. The rest of each team is played by the computer.</p>`;
  el.querySelectorAll('.lp[data-h]').forEach((d) => d.onclick = () => (location.hash = `player/${d.dataset.h}`));
}
let fromMatch = null;
// match page: both squads (real players clickable), back to the list, button to watch it on the TV
const ROWY = { home: { GK: 7, DEF: 19, MID: 32, FWD: 44 }, away: { FWD: 56, MID: 68, DEF: 81, GK: 93 } };
// the goals of the match: who scored (real players by name, the computer's as 'player'), minute and assist; only what has happened by now
function goalsHtml(x, st, el) {
  if (!x.m || hideScores || !(st === 'ft' || st === 'live')) return '';
  const real = new Set(allPlayers.map((q) => q.handle)), who = (n, t) => (real.has(n) ? esc(n) + ribbon(allPlayers.find((q) => q.handle === n)) : `<i class="dim">${esc(nm(t ? x.a : x.h))} player</i>`);
  const gl = (x.m.events || []).filter((e) => e.type === 'goal' && (st === 'ft' || clockMinute(el) >= e.minute));
  if (!gl.length) return '';
  return `<h3>Goals</h3><div class="card">${gl.map((e) => `<div class="row" ${real.has(e.player) ? `data-h="${esc(e.player)}" style="cursor:pointer"` : ''}>${e.minute}' ⚽ ${who(e.player, e.team)}${e.assist ? ` <span class="muted">(assist ${who(e.assist, e.team)})</span>` : ''}</div>`).join('')}</div>`;
}
function pitchHtml(xiH, xiA, x) {
  const side = (xi, key) => {
    let h = '';
    for (const pos of ['GK', 'DEF', 'MID', 'FWD']) {
      const row = xi.filter((q) => q.pos === pos);
      row.forEach((q, k) => {
        const real = allPlayers.find((pl) => pl.handle === q.handle), left = (100 / row.length) * (k + 0.5);
        h += `<div class="pp ${real ? 'real' : 'cpu'} ${real && real === ME ? 'mine' : ''}" ${real ? `data-h="${esc(real.handle)}"` : ''} style="left:${left}%;top:${ROWY[key][pos]}%">
          <canvas data-pp="${real ? esc(real.handle) : ''}" data-n="${key === 'home' ? x.h : x.a}" data-pos="${pos}"></canvas>${real ? `<span class="nm">${esc(real.handle)}</span>` : ''}</div>`;
      });
    }
    return h;
  };
  return `<div class="pitch"><div class="pl-mid"></div><div class="pl-circ"></div><div class="pl-box t"></div><div class="pl-box b"></div>
    <div class="tname t">${kit(x.h)} ${esc(nm(x.h))}</div><div class="tname b">${kit(x.a)} ${esc(nm(x.a))}</div>${side(xiH, 'home')}${side(xiA, 'away')}</div>`;
}
// match page: the line-ups on a pitch like on TV (real players with their names, the rest are computer players), back to the list, button to watch
function matchView(slot) {
  const i = slots[slot], x = matches[i]; if (!x) return matchesView();
  fromMatch = slot;
  const st = statusOf(slot), el = (NOW() - ko(slot)) / 1000;
  const mid = st === 'ft' ? (hideScores ? 'FT' : `${x.m.score[0]}-${x.m.score[1]}`) : st === 'live' ? `<span class="live">${hideScores ? 'LIVE' : scoreAt(x.m, el).join('-') + ' LIVE'}</span>` : ltz(ko(slot));
  const xi = x.m ? x.m.xi : [pickXI(team(x.h).squad, x.h), pickXI(team(x.a).squad, x.a)];
  const inXI = new Set([...xi[0], ...xi[1]].map((q) => q.handle));
  const bench = [...team(x.h).squad, ...team(x.a).squad].filter((q) => !inXI.has(q.handle));
  const gl = (x.m && !hideScores ? x.m.events || [] : []).filter((e) => e.type === 'goal' && (st === 'ft' || (st === 'live' && clockMinute(el) >= e.minute))), gcount = (hd) => gl.filter((e) => e.player === hd).length;
  view.innerHTML = `<a class="kbtn" href="#matches" style="display:inline-block;margin-bottom:8px">◀ Matches</a>
    <h2>${esc(nm(x.h))} v ${esc(nm(x.a))}</h2><p class="muted">${mid}${x.m ? '' : ' · projected line-ups'}</p>
    ${st === 'next' ? '' : '<button class="kbtn red" id="watch" style="width:100%;margin-bottom:8px">▶ Watch on TV</button>'}
    ${pitchHtml(xi[0], xi[1], x)}
    <p class="muted small">Players with a name are real. Tap one to see the card. The rest are played by the computer.</p>
    ${goalsHtml(x, st, el)}
    ${bench.length ? `<h3>Reserves</h3><div class="card bench">${bench.map((q) => { const sm = (x.m?.subs || []).find((e) => e.on === q.handle), came = sm && (st === 'ft' || (st === 'live' && clockMinute(el) >= sm.minute)); return `<span class="lp2" data-h="${esc(q.handle)}">${esc(q.handle)}${ribbon(q)} <i class="dim">${came ? `on ${sm.minute}'` : q.pos}</i>${gcount(q.handle) ? ' ⚽'.repeat(gcount(q.handle)) : ''}</span>`; }).join('')}</div><p class="muted small">Real players on the bench come on during the match (a change every 15 match minutes), so everyone gets a game.</p>` : ''}`;
  view.querySelectorAll('canvas[data-pp]').forEach((cv) => {
    const real = allPlayers.find((pl) => pl.handle === cv.dataset.pp);
    paint(cv, lookOf(real || { handle: 'cpu' + cv.dataset.n + cv.dataset.pos + (cv.offsetLeft || ''), nation: cv.dataset.n, pos: cv.dataset.pos }));
  });
  view.querySelectorAll('[data-h]').forEach((d) => d.onclick = () => (location.hash = `player/${d.dataset.h}`));
  $('#watch') && ($('#watch').onclick = () => { location.hash = 'matches'; setTimeout(() => show(slot), 0); });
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
  if (!EMPTY && !LIVE) h += `<h2>Tactics vote for tomorrow</h2><div class="card"><div class="vote">
    <button class="btn ghost">ATTACK<span class="pct">41 %</span></button><button class="btn">BALANCED<span class="pct">38 %</span></button><button class="btn ghost">DEFEND<span class="pct">21 %</span></button></div>
    <p class="dim" style="margin:8px 0 0">Only players of ${nm(code)} can vote. Closes at kick-off.</p></div>`;
  h += `<h2>Squad · ${t.squad.length} players</h2><div class="card"><table><tr><th class="n">Player</th><th>Pos</th><th>Apps</th><th>Goals</th><th>Form</th></tr>`;
  const order = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
  for (const p of [...t.squad].sort((a, b) => order[a.pos] - order[b.pos] || b.apps - a.apps)) {
    h += `<tr class="${p === ME ? 'mine' : ''}" data-h="${esc(p.handle)}" style="cursor:pointer"><td class="n"><canvas class="mini" data-av="${p.handle}"></canvas>${p.handle}${ribbon(p)}${p.perk === 'armband' ? ' ©' : ''}${p.injured ? ' <span class="ai">INJURED</span>' : ''}</td>
      <td>${p.pos}</td><td>${p.apps}</td><td>${p.goals}</td><td>${formHtml(p.form)}</td></tr>`;
  }
  if (!t.squad.length) h += `<tr><td class="n dim" colspan="5">Nobody yet. Be the first footballer of ${nm(code)}!</td></tr>`;
  const join = LIVE ? (ME && ME.nation === code ? '' : `<a class="kbtn red" id="join" href="${IG}" target="_blank" rel="noopener" style="display:block;text-align:center">Comment "${nm(code)}" on Instagram to join</a>`) : `<button class="btn" id="join" style="width:100%">Play for ${nm(code)}</button>`;
  view.innerHTML = h + `</table></div>${join}`;
  if (!LIVE) $('#join').onclick = () => claim(code);
  view.querySelectorAll('tr[data-h]').forEach((r) => r.onclick = () => (location.hash = `player/${r.dataset.h}`));
  view.querySelectorAll('[data-av]').forEach((cv) => { const p = t.squad.find((x) => x.handle === cv.dataset.av); paint(cv, lookOf(p), 'idle', 1, 20, 30); });
}

// ---------- Cute 20 figures (the same code-drawn style as the match) ----------
const SKINS = ['#f1c7a0', '#dba27a', '#b87a50', '#8a5634', '#5e3a22'], HAIRC = ['#2a1d14', '#4a3020', '#c89a4a', '#111111', '#7a4a22', '#d8c090'];
const hsh = (s) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
const GK = { shirt: '#3fbf5a', shorts: '#222222', socks: '#3fbf5a' };
function lookOf(p) {
  const h = hsh(p.handle);
  if (!p.style) p.style = {};
  return { kit: p.pos === 'GK' ? GK : NATIONS[p.nation].kit, skin: SKINS[h % 5], hair: HAIRC[(h >>> 3) % 6], number: true,
    hairStyle: ['short', 'curly', 'long', 'buzz', 'mohawk', 'short', 'bald'][(h >>> 7) % 7], ...p.style };
}
function paint(cv, look, pose = 'idle', scale = 1, w = 24, h = 34) {
  cv.width = w; cv.height = h; const c = cv.getContext('2d');
  for (const t of buildSprite(VARIANTS.G, look, pose)) { c.fillStyle = t.c; c.fillRect(Math.floor(w / 2) + t.x, h - 3 + t.y, 1, 1); }
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(Math.floor(w / 2) - 5, h - 2, 11, 1);
}
function avatar(cv, p) { paint(cv, lookOf(p)); }
function heroArt(cv) {
  const W = 150, H = 40; cv.width = W; cv.height = H; const c = cv.getContext('2d');
  for (let x = 0; x < W; x += 10) { c.fillStyle = (x / 10) % 2 ? '#3d8c39' : '#357f33'; c.fillRect(x, 0, 10, H); }
  const list = [['BRA', 'curly', 'crown', 'idle'], ['CZE', 'short', 'headband', 'run1'], ['ENG', 'long', null, 'kick'], ['JPN', 'mohawk', 'cap', 'cheer'], ['ARG', 'buzz', 'beanie', 'idle'], ['NED', 'short', 'viking', 'run3']];
  list.forEach(([n, hs, hat, pose], i) => {
    const kit = (NATIONS[n] || NATIONS.ESP).kit;
    for (const t of buildSprite(VARIANTS.G, { kit, skin: SKINS[i % 5], hair: HAIRC[(i * 2) % 6], hairStyle: hs, hat, hatCol: ['#d63a3a', '#f2f2f2', '#2a55c9'][i % 3], number: true }, pose)) {
      c.fillStyle = t.c; c.fillRect(13 + i * 25 + t.x, H - 4 + t.y, 1, 1);
    }
  });
}
let pending = [];
// ---------- live: my player (find by name, claim with Google + code, then position, training and shop) ----------
const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
let acct = { known: false, user: null, claim: null, orders: [] };
async function loadAcct() {
  try {
    const user = await acct.user || await acc.currentUser();
    const claim = user ? await acc.myClaim(user.uid) : null;
    const orders = user && claim?.status === 'done' ? await acc.myOrders(user.uid) : [];
    acct = { known: true, user, claim, orders };
  } catch (e) { console.warn(e); acct = { known: true, user: null, claim: null, orders: [] }; }
  // signed in owner on a new device: open the own player straight away
  if (acct.claim?.status === 'done' && !ME && allPlayers.some((p) => p.handle === acct.claim.handle)) { localStorage.setItem('pk_me', acct.claim.handle); location.reload(); }
}
const isOwner = () => !!(ME && acct.claim?.status === 'done' && acct.claim.handle === ME.handle);
const waitingClaim = () => !!(ME && acct.claim?.status === 'pending' && acct.claim.handle === ME.handle);
// my player as it will be after the coach handles the waiting orders
function withOrders(p) {
  const v = JSON.parse(JSON.stringify(p)); v.owned = v.owned || []; v.style = v.style || {}; v.perks = v.perks || {};
  const waiting = acct.orders.filter((o) => !(p.ordersDone || []).includes(o.id));
  for (const o of waiting) applyOrder(v, o, DAY);
  return { v, waiting };
}
// the viewer (an iframe of this page) shows the owner's own pending perk orders at once
Object.defineProperty(window, '__myPerks', { get() { try { return ME && isOwner() ? withOrders(ME).v.perks || null : null; } catch (e) { return null; } } });
function say(t, bad) { const e = $('#accMsg'); if (e) { e.textContent = t; e.className = bad ? 'live small' : 'pending'; } }
async function doSignIn() {
  if (acc.inApp()) {
    navigator.clipboard?.writeText(location.origin + '/#me').catch(() => {});
    say('Google sign-in does not work inside Instagram. Tap ••• and "Open in browser" (link copied).', true); return null;
  }
  try { const u = await acc.signIn(); if (!u) return null; acct.user = u; await loadAcct(); return acct.user; } catch (e) { say('Sign-in failed. Try again.', true); return null; }
}
function inAppNote() {
  if (!acc.inApp()) return '';
  const android = /android/i.test(navigator.userAgent);
  return `<div class="card" style="border-color:#f2d22e"><b>Open in your browser to sign in</b><p class="dim" style="margin:6px 0">Google does not allow sign-in inside Instagram. Tap ••• (top right) and choose "Open in browser" or "Open in Safari/Chrome".</p>
    ${android ? `<a class="kbtn red" style="display:block;text-align:center" href="intent://${location.host}/#Intent;scheme=https;end">Open in Chrome</a>` : `<button class="kbtn red" id="cpLink" style="width:100%">Copy link</button>`}</div>`;
}
function claimBox() {
  if (!ME) return `<h2>Already claimed?</h2><div class="card"><p class="dim" style="margin:0 0 8px">Sign in with the Google account you used to claim your player.</p><button class="kbtn" id="accIn" style="width:100%">Sign in with Google</button><p id="accMsg" class="pending"></p></div>`;
  if (isOwner()) return '';
  if (waitingClaim()) return `<div class="card"><p class="dim" style="margin:0 0 6px">Almost there. Comment this code under any post of @pixkicker from <b>@${esc(ME.handle)}</b>. The bot confirms within 10 minutes.</p><div class="code">${esc(acct.claim.code)}</div>
    <div style="display:flex;gap:8px;margin-top:8px"><button class="kbtn" id="cpy" style="flex:1">Copy code</button><a class="kbtn red" style="flex:1;text-align:center" href="${IG}" target="_blank" rel="noopener">Open Instagram</a></div></div>`;
  if (ME.claimed) return `<div class="card"><p class="dim" style="margin:0">This player is claimed. Is it yours? <a href="#me" id="accIn" style="color:#f2d22e">Sign in with Google</a></p><p id="accMsg" class="pending"></p></div>`;
  return `<h2>Is this you? Claim your player</h2><div class="card">
    <div class="step"><span class="n">1</span><div>Sign in with Google <span class="dim">(so only you can control your player)</span></div></div>
    <div class="step"><span class="n">2</span><div>Comment the code you get under any post of @pixkicker, from the account <b>@${esc(ME.handle)}</b></div></div>
    <div class="step"><span class="n">3</span><div>The bot confirms within 10 minutes. Then you pick your position, train and shop here.</div></div>
    <div id="claimOut"><button class="kbtn red" id="claimGo" style="width:100%">Claim @${esc(ME.handle)}</button></div><p id="accMsg" class="pending"></p></div>`;
}
function showCode(code) {
  $('#claimOut').innerHTML = `<p class="dim" style="margin:0 0 6px">Comment this under any post of @pixkicker:</p><div class="code">${esc(code)}</div>
    <div style="display:flex;gap:8px;margin-top:8px"><button class="kbtn" id="cpy" style="flex:1">Copy code</button><a class="kbtn red" style="flex:1;text-align:center" href="${IG}" target="_blank" rel="noopener">Open Instagram</a></div>`;
  $('#cpy').onclick = () => { navigator.clipboard?.writeText(code).catch(() => {}); $('#cpy').textContent = 'Copied'; };
}
// ---------- game-style UI helpers: coin wallet, stat rows with icons, locker room ----------
document.documentElement.style.setProperty('--stad', `url(${stadiumUrl()})`);
const wallet = (n) => `<div class="wallet"><i class="coin big"></i><div><b>${n}</b><small>COINS</small></div></div>`;
const roadBtn = `<a class="road" href="#leagues"><i class="ico" style="background-image:url(${iconUrl('trophy')})"></i><span>Road to League Two</span><em>»</em></a>`;
const statRow = (k, val, main, btn, hit) => `<div class="fs ${val >= 75 ? 'hi' : val >= 30 ? '' : 'lo'} ${hit ? 'bump' : ''}"><i class="ico" style="background-image:url(${iconUrl(STAT_ICON[k] || 'ball')})"></i><span class="lb">${STATN[k]}${main ? '<i class="star">★</i>' : ''}</span><div class="seg">${Array.from({ length: 10 }, (_, n) => `<i class="${n < Math.round(val / 10) ? 'on' : ''}"></i>`).join('')}</div><b class="v">${val}${hit ? '<em class="plus">+1</em>' : ''}</b>${btn || ''}</div>`;
const upBtn = (k, cost, can, maxed) => `<button class="btn up ${can ? '' : 'poor'}" data-up="${k}" ${can && !maxed ? '' : 'disabled'}>${maxed ? 'MAX' : `+1 <span class="pr"><i class="coin"></i>${cost}</span>`}</button>`;
let lockTab = 'hat', lockSel = null;
// the locker: a room with your player (try items on, nothing is bought until you press the button), tabs, and a grid of items
function mountLocker(box, v, items, own, act) {
  const hatOf = (it) => isHat(it.id), list = () => items.filter((x) => hatOf(x) === (lockTab === 'hat'));
  const draw = () => {
    let sel = items.find((x) => x.id === lockSel); if (!sel || hatOf(sel) !== (lockTab === 'hat')) sel = list()[0]; lockSel = sel?.id;
    const wornOf = (it) => (hatOf(it) ? v.style?.hat === it.look.hat : v.style?.bootBody === it.look.bootBody);
    const has = (it) => own(it.id), locked = (it) => it.patron && !canUse(v, it.patron);
    const lab = (it) => locked(it) ? `🎗 ${it.patron.toUpperCase()} ONLY` : wornOf(it) ? 'TAKE OFF' : has(it) ? 'EQUIP' : it.patron ? 'GET · PATRON' : v.coins >= it.price ? `BUY · <i class="coin"></i>${it.price}` : `NEED ${it.price - v.coins} MORE COINS`;
    const can = (it) => !locked(it) && (wornOf(it) || has(it) || v.coins >= it.price);
    box.innerHTML = `<div class="room"><canvas class="scene"></canvas><canvas class="me"></canvas><span class="tag">PREVIEW</span>
        <div class="who"><b>${sel ? sel.name.toUpperCase() : ''}</b>${sel && !has(sel) && !sel.patron ? `<span><i class="coin"></i>${sel.price}</span>` : ''}</div></div>
      <button class="btn go ${sel && can(sel) ? '' : 'poor'}" ${sel && can(sel) ? '' : 'disabled'}>${sel ? lab(sel) : ''}</button>
      <div class="tabs"><button class="${lockTab === 'hat' ? 'on' : ''}" data-tab="hat">HEADWEAR</button><button class="${lockTab === 'boot' ? 'on' : ''}" data-tab="boot">BOOTS</button></div>
      <div class="grid">${list().map((it) => `<button class="cell r-${it.patron ? 'pat' : ''} ${it.id === lockSel ? 'sel' : ''} ${locked(it) ? 'locked' : ''}" data-sel="${it.id}">${wornOf(it) ? '<em class="eq"></em>' : ''}<canvas data-ic="${it.id}"></canvas><span class="nm">${it.name.toUpperCase()}</span><span class="pr">${locked(it) ? '🎗 ' + it.patron.toUpperCase() : has(it) ? 'OWNED' : it.patron ? 'PATRON' : `<i class="coin"></i>${it.price}`}</span></button>`).join('')}</div>
      <p class="note">Cosmetic only. Your stats stay the same.</p>`;
    lockerScene(box.querySelector('.scene'));
    const me = box.querySelector('.me'), look = { ...lookOf(v), ...(sel && !locked(sel) ? sel.look : {}) };   // the preview wears the selected item
    paint(me, look, sel && !hatOf(sel) ? 'kick' : 'idle', 1, 30, 38);
    box.querySelectorAll('[data-ic]').forEach((cv) => { const it = items.find((x) => x.id === cv.dataset.ic); (hatOf(it) ? itemIcon(cv, it, lookOf(v), true) : bootIcon(cv, it)); });
    box.querySelectorAll('[data-sel]').forEach((b) => b.onclick = () => { lockSel = b.dataset.sel; draw(); });
    box.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { lockTab = b.dataset.tab; lockSel = null; draw(); });
    box.querySelector('.go').onclick = (e) => { if (sel && can(sel)) act(sel, wornOf(sel), has(sel), e.currentTarget); };
  };
  draw();
}
const setHh = () => document.documentElement.style.setProperty('--hh', (document.querySelector('#hud')?.offsetHeight || 0) + 'px');
setHh(); addEventListener('resize', setHh); setTimeout(setHh, 1500);   // the wallet bar sticks just below the top bar
let bump = null;   // last order, to animate it after the page is redrawn
function ownerHtml(p) {
  const { v, waiting } = withOrders(p);
  let h = `<h2>Position</h2><div class="card"><div class="posrow">`;
  const changedToday = v.posDay === DAY;
  for (const k of POSITIONS) h += `<button class="btn ${k === v.pos ? '' : 'ghost'}" data-pos="${k}" ${k === v.pos || changedToday ? 'disabled' : ''}>${POS_NAME[k]}</button>`;
  h += `</div><p class="dim" style="margin:6px 0 0">${changedToday ? 'Position changed today. You can change it again tomorrow.' : 'One change a day. It counts from your next match that has not kicked off yet.'}</p></div>`;
  const bp = bump; bump = null;
  h += `<div class="wbar ${bp?.cost ? 'spent' : ''}">${wallet(v.coins)}${bp?.cost ? `<em class="minus">−${bp.cost}</em>` : ''}</div>`;
  h += `<h2>Train · spend coins</h2><div class="card">`;
  for (const s of trainable(v.pos)) {
    const cost = upgradeCost(sv(v, s)), hit = bp?.op === 'up' && bp.k === s;
    h += statRow(s, sv(v, s), s === MAIN[v.pos], upBtn(s, cost, v.coins >= cost, sv(v, s) >= 99), hit);
  }
  h += `<p class="dim" style="margin:6px 0 0">★ main stat for your position. Each point costs more than the last. Coins come from matches: playing, winning, goals and assists.</p></div>`;
  h += `<h2>Locker</h2><div class="card lk"><div id="lockBox"></div><p class="dim" style="margin:6px 0 0">Everyone sees your look in the matches and on your card.</p></div>`;
  h += patronBox(v);
  if (waiting.length) h += `<div class="pending">${waiting.length} order${waiting.length > 1 ? 's' : ''} sent. Your coach confirms within 10 minutes.</div>`;
  return { h, v };
}
const LVN = { supporter: 'SUPPORTER', sponsor: 'SPONSOR', founder: 'FOUNDER', chairman: 'CHAIRMAN' };
// patron perks: goal celebration, boot trail, card frame, LED message. Everything is looks only; the bot checks the level of every order.
function patronBox(v) {
  const pat = v.patron, perks = v.perks || {}, top = canUse(v, 'chairman');
  const first = (type) => perks[type] || PERKS[type][0].id;
  const row = (type, title) => `<div class="prow"><b>${title}</b><div class="pvbox"><canvas class="pv" data-kind="${type}:${first(type)}"></canvas><span class="tag">PREVIEW</span><div class="who"><b>${(PERKS[type].find((x) => x.id === first(type)) || {}).name || ''}</b></div></div><div class="chips">` +
    `<button class="chip ${!perks[type] ? 'on' : ''} ${pat ? '' : 'lock'}" data-perk="${type}:" ${pat ? '' : 'data-lock="1"'}>None</button>` +
    PERKS[type].map((x) => { const ok = canUse(v, x.lvl); return `<button class="chip ${perks[type] === x.id ? 'on' : ''} ${ok ? '' : 'lock'}" data-perk="${type}:${x.id}" ${ok ? '' : 'data-lock="1"'}>${ok ? '' : '🎗 '}${x.name}${ok ? '' : ' · ' + LVN[x.lvl]}</button>`; }).join('') + `</div><p class="dim small" style="margin:4px 0 0">Tap an option to see it. ${pat ? '' : 'Unlock with the Founder Pass.'}</p></div>`;
  let h = `<h2>🎗 Patron perks</h2><div class="card ${pat ? '' : 'plock'}">`;
  if (!pat) h += `<p class="dim" style="margin:0 0 8px">Founder Pass, $5 once and yours forever: every goal celebration and boot trail, gold boots, hats, a gold card frame and the 🎗 ribbon next to your name everywhere. Looks only, they never change a match. Tap an option to see a preview.</p><a class="kbtn patbtn" href="${PATREON}" target="_blank" rel="noopener">🎗 GET THE FOUNDER PASS</a><p class="dim small" style="margin:6px 0 8px">After you buy it, send your Instagram name to us in a private message on Patreon. We switch your perks on within a day.</p>`;
  else h += `<p style="margin:0 0 8px"><b>${LVN[pat]}</b> · thank you! Pick your looks. Only looks, nothing changes in the match.</p>${top || pat === 'founder' ? '' : `<a class="kbtn patbtn small" href="${PATREON}" target="_blank" rel="noopener">⬆ GET THE FOUNDER PASS</a>`}`;
  if (pat) h += `<div class="card" style="margin:0 0 10px;padding:10px 12px"><b>How it works</b><p class="dim small" style="margin:6px 0 0">Tap a look and it is saved at once. You see it in your own match view right away, everyone else within about 5 minutes.<br>The boot trail shows while you run on the pitch. The celebration shows when you score.<br>In a nation with many players everybody gets a turn, so you may play only part of a match. You can only be seen while you are on the pitch.</p></div>`;
  h += row('cel', 'Goal celebration') + row('trail', 'Boot trail');
  h += `<div class="prow"><b>Card frame</b><div class="chips"><button class="chip ${perks.frame !== 'off' ? 'on' : ''}" data-perk="frame:" ${pat ? '' : 'disabled'}>On</button><button class="chip ${perks.frame === 'off' ? 'on' : ''}" data-perk="frame:off" ${pat ? '' : 'disabled'}>Off</button></div></div>`;
  h += `<div class="prow"><b>Message on the LED boards</b>${top ? '' : '<p class="dim small" style="margin:4px 0">🎗 CHAIRMAN only: your own message scrolls on the stadium boards.</p>'}<input id="ledIn" maxlength="40" placeholder="${top ? 'up to 40 letters, numbers, . , ! ? - :' : 'for Chairman'}" value="${(perks.msg || '').replace(/"/g, '')}" ${top ? '' : 'disabled'} style="width:100%"><button class="kbtn" id="ledGo" ${top ? '' : 'disabled'} style="margin-top:6px">Send message</button>` +
    (perks.msg ? `<p class="dim small" style="margin:6px 0 0">${perks.msgOk ? 'Live on the boards.' : 'Waiting for approval. It shows up after the coach checks it.'}</p>` : '') + `</div></div>`;
  return h;
}
function liveMe() {
  if (!acct.known) { loadAcct().then(() => curTab === 'me' && liveMe()); }
  if (!ME) {
    view.innerHTML = `${EMPTY ? SOON : ''}<h2>Find your player</h2><div class="card"><p class="dim" style="margin:0 0 8px">Type your Instagram name, open your player, then tap Claim. No player yet? Comment your country under any post of @pixkicker.</p>
      <input id="meIn" list="handles" autocomplete="off" placeholder="your.instagram.name" style="width:100%"><button class="kbtn" id="meGo" style="width:100%;margin-top:8px">Show my player</button><p id="meErr" class="live small"></p></div>${inAppNote()}${claimBox()}<h2>🎗 Patron perks</h2><div class="card plock"><p class="dim" style="margin:0 0 8px">Claimed players can pick goal celebrations, boot trails and a card frame. Those are for patrons.</p><a class="kbtn patbtn" href="${PATREON}" target="_blank" rel="noopener">🎗 BECOME A PATRON</a></div>`;
    const go = () => { const v = $('#meIn').value.trim().toLowerCase().replace('@', ''); if (!allPlayers.some((p) => p.handle === v)) { $('#meErr').textContent = 'Not found yet. New players show up within 10 minutes.'; return; } localStorage.setItem('pk_me', v); location.hash = 'me'; location.reload(); };
    $('#cpLink') && ($('#cpLink').onclick = () => { navigator.clipboard?.writeText(location.origin + '/#me').catch(() => {}); $('#cpLink').textContent = 'Copied. Paste it in Safari'; });
    $('#meGo').onclick = go; $('#meIn').onkeydown = (e) => { if (e.key === 'Enter') go(); };
    $('#accIn') && ($('#accIn').onclick = async () => { const u = await doSignIn(); if (u && !acct.claim) say('No claimed player on this Google account yet. Find your player and tap Claim.'); });
    return;
  }
  const owner = isOwner();
  const { h: oh, v } = owner ? ownerHtml(ME) : { h: '', v: ME };
  const p = v;
  let h = `<div class="mehead">${cardHtml(p, { tier: 'cup', big: true })}<div>
      <div class="badges">${ME.claimed ? '<span>Claimed</span>' : ''}<span>${p.apps} apps</span><span>${p.goals} goals</span><span>${p.assists} assists</span></div>
      ${p.injured ? '<p class="live">INJURED ' + p.injured + ' days</p>' : ''}
      ${wallet(p.coins)}
      ${roadBtn}</div></div>`;
  h += inAppNote() + claimBox() + `<h2>Season statistics</h2>${statTiles(p)}` + oh;
  if (!owner) {
    h += `<h2>Stats</h2><div class="card">`;
    for (const s of trainable(p.pos)) h += statRow(s, sv(p, s), s === MAIN[p.pos]);
    h += `<p class="dim" style="margin:6px 0 0">${ME.claimed ? '★ main stat.' : '★ main stat. Your coins wait for you: claim your player to spend them on training, boots and hats.'}</p></div>`;
  }
  h += `<h2>Diary</h2><div class="card diary">`;
  for (const e of [...p.diary].reverse()) h += `<p><b>Day ${e.day || 'one'}</b>${esc(e.text)}</p>`;
  view.innerHTML = '<div class="fut">' + h + `</div><p class="muted small">Not you? <a href="#me" id="meOut" style="color:#f2d22e">Switch player</a>${acct.user ? ' · <a href="#me" id="accOut" style="color:#f2d22e">Sign out</a>' : ''}</p></div>`;
  paintCards(view, () => p, lookOf);
  $('#cpLink') && ($('#cpLink').onclick = () => { navigator.clipboard?.writeText(location.origin + '/#me').catch(() => {}); $('#cpLink').textContent = 'Copied. Paste it in Safari'; });
  $('#meOut').onclick = () => { localStorage.removeItem('pk_me'); location.reload(); };
  if ($('#cpy') && waitingClaim()) $('#cpy').onclick = () => { navigator.clipboard?.writeText(acct.claim.code).catch(() => {}); $('#cpy').textContent = 'Copied'; };
  $('#accOut') && ($('#accOut').onclick = async () => { await acc.signOut(); acct = { known: true, user: null, claim: null, orders: [] }; liveMe(); });
  $('#accIn') && ($('#accIn').onclick = async () => { const u = await doSignIn(); if (u) { if (isOwner()) liveMe(); else say(acct.claim?.status === 'done' ? `This Google account owns @${acct.claim.handle}.` : 'This Google account has not claimed this player.', true); } });
  $('#claimGo') && ($('#claimGo').onclick = async () => {
    const u = acct.user || await doSignIn(); if (!u) return;
    try {
      const r = await acc.startClaim(u.uid, ME.handle);
      if (r.other) say(`This Google account already owns @${r.other}. One player per account.`, true);
      else if (r.done) say('This player is already yours. It shows up here within 10 minutes.');
      else showCode(r.code);
    } catch (e) { console.warn(e); say('Could not start the claim. Try again.', true); }
  });
  let busy = false;
  const order = async (op, k, btn) => {
    if (busy) return; busy = true;
    view.querySelectorAll('button[data-up],button[data-buy],button[data-perk],#ledGo').forEach((b) => (b.disabled = true));   // no double clicks while the order is on its way
    if (btn) { btn.dataset.t = btn.textContent; btn.textContent = '…'; btn.classList.add('sending'); }
    try {
      const cost = op === 'up' ? upgradeCost(sv(v,k)) : op === 'buy' ? SHOP.find((x) => x.id === k)?.price : 0;
      const o = await acc.sendOrder(acct.user.uid, ME.handle, op, k, ME.ordersDone || []); acct.orders = [...acct.orders.filter((x) => !(ME.ordersDone || []).includes(x.id)), o];
      bump = { op, k, cost }; liveMe();
    } catch (e) { busy = false; view.querySelectorAll('button[data-up],button[data-buy],button[data-perk],#ledGo').forEach((b) => (b.disabled = false)); if (btn) { btn.textContent = btn.dataset.t; btn.classList.remove('sending'); } alert(e.message || 'Order failed. Try again.'); }
  };
  view.querySelectorAll('canvas.pv').forEach((cv) => startPreview(cv, lookOf(v)));
  view.querySelectorAll('[data-perk]:not([data-perk^=frame])').forEach((b) => b.addEventListener('click', () => { const cv = b.closest('.prow').querySelector('canvas.pv'); if (cv) { cv.dataset.kind = b.dataset.perk; const w = b.closest('.prow').querySelector('.who b'); if (w) w.textContent = b.dataset.perk.endsWith(':') ? 'NO EFFECT' : b.textContent.replace(/^🎗\s*/, '').split(' · ')[0]; } }));   // tap = preview
  view.querySelectorAll('[data-perk]').forEach((b) => b.onclick = () => { if (!b.dataset.lock) order('perk', b.dataset.perk, b); });
  $('#ledGo') && ($('#ledGo').onclick = () => { const t = $('#ledIn').value.trim(); if (!MSG_RE.test(t)) { alert("Use up to 40 letters, numbers and . , ! ? ' - : only."); return; } order('msg', t, $('#ledGo')); });
  view.querySelectorAll('[data-up]').forEach((b) => b.onclick = () => order('up', b.dataset.up, b));
  view.querySelectorAll('[data-pos]').forEach((b) => b.onclick = () => { if (confirm(`Play as a ${POS_NAME[b.dataset.pos].toLowerCase()} from your next match?\n\n${previewPos(ME, b.dataset.pos).text}`)) order('pos', b.dataset.pos); });
  $('#lockBox') && mountLocker($('#lockBox'), v, SHOP, (id) => v.owned.includes(id), (it, worn, has, btn) => { if (worn) order('off', isHat(it.id) ? 'hat' : 'boot'); else if (has) order('wear', it.id); else order('buy', it.id, btn); });

}
function meView() {
  if (LIVE) return liveMe();
  if (!ME) { view.innerHTML = SOON + '<p class="muted small">Your player card, training, coins, boots and hats will be here.</p>'; return; }
  const p = ME, main = MAIN[p.pos];
  const stats = p.pos === 'GK' ? ['gk', 'ref', 'dist', 'pace', 'pass'] : ['shoot', 'pass', 'pace', 'def'];
  let h = `<div class="mehead">${cardHtml(p, { tier: 'cup', big: true })}<div>
      <div class="badges">${p.perk === 'armband' ? '<span>Captain</span>' : ''}${p.perk === 'boots' ? '<span>Golden boots</span>' : ''}<span>${p.apps} apps</span><span>${p.goals} goals</span><span>${p.assists} assists</span></div>
      ${p.injured ? '<p class="live">INJURED ' + p.injured + ' days</p>' : ''}
      ${wallet(p.coins)}
      ${roadBtn}</div></div>`;
  h += `<h2>Season statistics</h2>${statTiles(p)}`;
  h += `<div class="wbar">${wallet(p.coins)}</div><h2>Train · spend coins</h2><div class="card">`;
  for (const s of stats) { const cost = upgradeCost(sv(p, s)); h += statRow(s, sv(p, s), s === main, upBtn(s, cost, p.coins >= cost, false)); }
  h += `<p class="dim" style="margin:6px 0 0">★ main stat for your position. Each point costs more than the last.</p>${pending.length ? `<div class="pending">Orders sent: ${pending.join(', ')}. Your coach will confirm within 10 minutes.</div>` : ''}</div>`;
  const owned = p.owned || (p.owned = new Set(['hat:headband']));
  h += `<h2>Locker</h2><div class="card lk"><div id="lockBox"></div><p class="dim" style="margin:6px 0 0">Everyone sees your look in the live matches, the highlights and on your card.</p></div>`;
  h += `<h2>Diary</h2><div class="card diary">`;
  for (const e of [...p.diary].reverse()) h += `<p><b>Day ${e.day}</b>${e.text}</p>`;
  view.innerHTML = '<div class="fut">' + h + '</div></div>';
  paintCards(view, () => p, lookOf);
  $('#lockBox') && mountLocker($('#lockBox'), p, SHOP.filter((x) => !x.patron), (id) => p.owned.has(id), (it, worn) => {
    const hat = isHat(it.id);
    if (!p.owned.has(it.id)) { if (p.coins < it.price) return; p.coins -= it.price; p.owned.add(it.id); pending.push(it.name); }
    if (worn) { if (hat) { delete p.style.hat; delete p.style.hatCol; } else { delete p.style.bootBody; delete p.style.boot; } }
    else p.style = { ...p.style, ...it.look };
    meView();
  });

  view.querySelectorAll('[data-up]').forEach((b) => b.onclick = () => {
    const s = b.dataset.up; const c = upgradeCost(sv(p,s));
    if (p.coins < c) return;
    p.stats[s] = sv(p,s) + 1; p.coins -= c; pending.push(`${STATN[s]} +1`); meView();
  });
}

// ---------- leagues: everyone starts in the national cup, activity unlocks club leagues ----------
const CLUBS = ['Harbour Rovers', 'Northgate FC', 'Red Mill United', 'Ironbridge Athletic', 'Kestrel Town', 'Saltmarsh City', 'Old Quarry FC', 'Lantern Albion',
  'Copperfield Wanderers', 'Riverside Sporting', 'Pinecrest FC', 'Blackwater Town'];
const PYR = [
  { k: 'elite', clubs: 8, need: 'Top 2 of League One' },
  { k: 'one', clubs: 16, need: 'Top 4 of League Two' },
  { k: 'two', clubs: 32, need: 'Rating 55 + 3 matches played' },
  { k: 'cup', clubs: teams.length, need: 'Everyone starts here. Claim a player.' },
];
const TASKS = [
  ['Comment TRAIN under the training post', '+15', 'daily'],
  ['Open your player on the web', '+5', 'daily'],
  ['Vote in the story poll', '+5', 'daily'],
  ['A friend claims a player with your link', '+50', 'both of you'],
];
// example cards for the higher tiers: demo players with boosted stats (what you become)
function sample(p, add) { const s = {}; for (const k in p.stats) s[k] = Math.min(99, p.stats[k] + ((k === 'gk' || k === 'ref' || k === 'dist') && p.pos !== 'GK' ? 0 : add)); return { ...p, stats: s }; }
function leaguesView() {
  const p = ME || { handle: 'you', nation: 'BRA', pos: 'FWD', apps: 0, stats: { pace: 44, shoot: 50, pass: 44, def: 44, gk: 20 } };
  const steps = [['Reach rating 55', rating(p), 55], ['Play 3 matches', Math.min(p.apps, 3), 3]];
  const done = steps.reduce((a, [, v, m]) => a + Math.min(1, v / m), 0) / steps.length;
  let h = `<a class="kbtn" href="#me" id="backBtn" style="display:inline-block;margin-bottom:8px">◀ Back</a><h3>Road to League Two</h3><div class="road">${cardHtml(p, { tier: 'cup' })}<div class="steps">`;
  for (const [t, v, m] of steps) h += `<div class="stp ${v >= m ? 'ok' : ''}"><span>${v >= m ? '✓' : '·'} ${t}</span><b>${Math.min(v, m)}/${m}</b><div class="bar"><i style="width:${Math.min(100, v / m * 100)}%"></i></div></div>`;
  h += `<p class="muted">${Math.round(done * 100)}% done. Then a League Two club picks you up.</p></div></div>`;
  // live game: only coins that really exist (paid right after each match); the demo keeps its sample tasks
  const REAL = [['Play your nation\'s match', `+${PAY.loss}-${PAY.win}`, `every day: loss ${PAY.loss}, draw ${PAY.draw}, win ${PAY.win}`], ['Score a goal', `+${PAY.goal}`, 'each'], ['Assist a goal', `+${PAY.assist}`, 'each'], ['Clean sheet (goalkeeper, defender)', `+${PAY.clean}`, 'no goals against'], ['Man of the match', `+${PAY.motm}`, 'best player']];
  h += `<h3>Earn coins</h3><div class="tasks">`;
  for (const [t, c, w] of (LIVE ? REAL : TASKS)) h += `<div class="task"><span>${t}<small>${w}</small></span><b>${c}</b></div>`;
  h += `</div><button class="kbtn" id="invite" style="width:100%;margin-top:6px">${LIVE ? 'Share PIXKICKER with a friend' : 'Copy my invite link'}</button>`;
  h += `<h3>The leagues · ${LIVE ? `Season ${WORLD_DATA?.season || 1} ends in ${31 - (WORLD_DATA?.round ?? -1) - 1} days` : 'Season 1 ends in 3 days'}</h3><div class="badges-row">`;
  [...PYR].reverse().forEach((L, i) => {
    const here = L.k === 'cup', locked = i > 1;
    h += `${i ? '<span class="arrow">›</span>' : ''}<div class="lg ${here ? 'here' : ''}">${badgeSvg(L.k, { locked })}<b>${TIERS[L.k].name}</b><span>${L.clubs} ${L.k === 'cup' ? 'nations' : 'clubs'}</span><small>${here ? 'YOU ARE HERE' : L.need}</small></div>`;
  });
  h += `</div><p class="muted small">Promotion and relegation every season. Inactive players drop back to the National Cup.</p>`;
  const fake = (handle, nation) => ({ handle, nation, pos: 'FWD', apps: 0, goals: 0, stats: { pace: 46, shoot: 54, pass: 46, def: 44, gk: 20 } });
  const stars = EMPTY || allPlayers.length < 4 ? [fake('your.name', 'BRA'), fake('you.10', 'ENG'), fake('you_9', 'JPN'), fake('you.gol', 'CZE')] : [...allPlayers].sort((a, b) => b.goals - a.goals);
  const ex = [[stars[0], 'elite', 30, CLUBS[0]], [stars[1], 'one', 20, CLUBS[1]], [stars[2], 'two', 9, CLUBS[2]], [stars[3], 'cup', 0, '']];
  const shown = ex.map(([q, t, add, club]) => [sample(q, add), t, club]);
  h += `<h3>Cards by league</h3><div class="gallery">${shown.map(([q, t, club]) => cardHtml(q, { tier: t, club })).join('')}</div>`;
  if (!EMPTY && !LIVE) h += `<h3>League Two · top clubs</h3><div class="card"><table class="tbl">`;
  if (!EMPTY && !LIVE) CLUBS.slice(2, 8).forEach((c, i) => h += `<tr><td>${i + 1}</td><td>${c}</td><td class="muted">${11 + (i * 7) % 9} players</td><td><b>${18 - i * 2}</b></td></tr>`);
  view.innerHTML = h + (EMPTY || LIVE ? '' : '</table></div>');
  const map = new Map(shown.map(([q]) => [q.handle, q])); map.set(p.handle, p);
  paintCards(view, (hd) => map.get(hd), lookOf);
  $('#invite').onclick = async (e) => {
    if (!LIVE) { e.target.textContent = 'Copied: pixkicker.app/r/' + p.handle; return; }
    const url = 'https://pixkicker.app', text = 'Play football for your country on Instagram: comment your country under @pixkicker and get your own pixel footballer.';
    try { if (navigator.share) { await navigator.share({ title: 'PIXKICKER', text, url }); return; } } catch (err) { if (err?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${text} ${url}`); e.target.textContent = 'Copied! Paste it to a friend'; } catch { e.target.textContent = url; }
  };
}

function claim(code = '') {
  if (LIVE && !EMPTY) { location.hash = 'me'; return; }   // live: the claim happens on the player's own page (find player, Google, code)
  if (EMPTY || LIVE) { window.open(IG, '_blank', 'noopener'); return; }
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
if (LIVE && !EMPTY) { $('#claimBtn').textContent = 'Claim my player'; $('#claimBtn2') && ($('#claimBtn2').textContent = 'Claim my player'); }
$('#claimBtn').onclick = () => claim();
$('#claimBtn2') && ($('#claimBtn2').onclick = () => claim());


// ---------- leaderboards: best individual players, by role ----------
const TOPS = {
  ALL: { name: 'All', boards: [['Goals', (p) => p.goals, ' goals'], ['Assists', (p) => p.assists, ' ast'], ['Player of match', (p) => p.motm || 0, ' awards'], ['Rating', (p) => p.rating ?? rating(p), '']] },
  FWD: { name: 'Strikers', boards: [['Goals', (p) => p.goals, ' goals'], ['Shots on target', (p) => (p.st || {}).onTarget || 0, ' on target'], ['Hat-tricks', (p) => (p.st || {}).hat || 0, ' hat-tricks']] },
  MID: { name: 'Midfielders', boards: [['Goals + assists', (p) => p.goals + p.assists, ' G+A'], ['Assists', (p) => p.assists, ' ast'], ['Passes', (p) => (p.st || {}).passOk || 0, ' passes']] },
  DEF: { name: 'Defenders', boards: [['Clean sheets', (p) => (p.st || {}).cs || 0, ' clean'], ['Tackles', (p) => (p.st || {}).tackles || 0, ' tackles']] },
  GK: { name: 'Goalkeepers', boards: [['Saves', (p) => (p.st || {}).saves || 0, ' saves'], ['Clean sheets', (p) => (p.st || {}).cs || 0, ' clean']] },
};
let topRole = 'ALL', topBoard = 0;
function topView() {
  const R = TOPS[topRole], B = R.boards[Math.min(topBoard, R.boards.length - 1)];
  const pool = allPlayers.filter((p) => (topRole === 'ALL' || p.pos === topRole) && (B[0] !== 'Rating' || p.apps > 0));   // a rating board only counts players who have played
  const rows = pool.map((p) => ({ p, v: B[1](p) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v || (b.p.apps || 0) - (a.p.apps || 0) || a.p.handle.localeCompare(b.p.handle)).slice(0, 20);
  const mine = ME ? pool.map((p) => ({ p, v: B[1](p) })).sort((a, b) => b.v - a.v).findIndex((x) => x.p.handle === ME.handle) : -1;
  let h = `<h2>Leaderboards</h2><div class="chips" style="margin-bottom:6px">${Object.entries(TOPS).map(([k, r]) => `<button class="chip ${k === topRole ? 'on' : ''}" data-role="${k}">${r.name}</button>`).join('')}</div>
    <div class="chips" style="margin-bottom:8px">${R.boards.map((b, i) => `<button class="chip ${i === topBoard ? 'on' : ''}" data-bd="${i}">${b[0]}</button>`).join('')}</div>
    <div class="card"><table class="lbt">`;
  rows.forEach((x, i) => {
    const m = ME && x.p.handle === ME.handle;
    h += `<tr class="${m ? 'mine' : ''}" data-h="${esc(x.p.handle)}"><td class="rk">${i + 1}</td><td class="n">${kit(x.p.nation)} ${esc(x.p.handle)}${clubTag(x.p)}${ribbon(x.p).replace(/^ /, ' ')}</td><td class="n dim">${x.p.pos}</td><td class="vv"><b>${x.v}</b><span class="dim">${B[2]}</span></td></tr>`;
  });
  if (!rows.length) h += `<tr><td class="dim">Nobody on this board yet. It fills up after the first matches.</td></tr>`;
  h += `</table>${mine >= 20 ? `<p class="dim small" style="margin:6px 0 0">You are number ${mine + 1} on this board.</p>` : ''}</div><p class="dim small">Best individual players in all of PIXKICKER, counted after every match.</p>`;
  view.innerHTML = h;
  view.querySelectorAll('[data-role]').forEach((b) => b.onclick = () => { topRole = b.dataset.role; topBoard = 0; topView(); });
  view.querySelectorAll('[data-bd]').forEach((b) => b.onclick = () => { topBoard = +b.dataset.bd; topView(); });
  view.querySelectorAll('tr[data-h]').forEach((r) => r.onclick = () => { location.hash = `player/${r.dataset.h}`; });
}

let curTab = 'matches';
function route() {
  const [tab, arg] = (location.hash.slice(1) || 'matches').split('/');
  curTab = tab;
  if (tab === 'matches' || tab === 'nations') fromMatch = null;
  document.querySelectorAll('#bar [data-tab]').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  ({ matches: matchesView, table: tableView, nations: () => nationsView(arg), player: () => playerView(arg), match: () => matchView(+arg), me: meView, leagues: leaguesView, top: topView, clubs: async () => { if (!acct.known) await loadAcct(); if (curTab === 'clubs') clubsPage({ view, esc, ME, acct, acc, allPlayers, clubs: WORLD_DATA?.clubs || [], league: WORLD_DATA?.clubLeague || null, cm: clubRows, paint, lookOf, arg, owner: isOwner() }); } }[tab] || matchesView)();
  view.scrollTop = 0; if (tab !== 'matches') scrollTo(0, 0);
  document.body.classList.toggle('sheet', tab !== 'matches');
}
addEventListener('hashchange', route);
{ const st = slots.map((i, slot) => statusOf(slot)); const l = st.indexOf('live');
  const mine = ME ? slots.findIndex((i) => matches[i].h === ME.nation || matches[i].a === ME.nation) : -1;   // your own match first (live, or its replay)
  show(mine >= 0 && st[mine] !== 'next' ? mine : l >= 0 ? l : Math.max(0, st.indexOf('next'))); }
// search: a player handle or a nation; jumps to the nation and puts its match of the day on the TV
$('#handles').innerHTML = [...Object.values(NATIONS).map((n) => n.name), ...allPlayers.map((p) => '@' + p.handle)].map((v) => `<option value="${v}">`).join('');
function find() {
  const v = $('#find').value.trim().toLowerCase().replace('@', ''); if (!v) return;
  const nat = Object.keys(NATIONS).find((c) => NATIONS[c].name.toLowerCase() === v || c.toLowerCase() === v);
  const p = nat ? null : allPlayers.find((x) => x.handle.toLowerCase() === v) || allPlayers.find((x) => x.handle.toLowerCase().includes(v));
  const code = nat || p?.nation;
  if (p) { $('#find').value = ''; location.hash = `player/${p.handle}`; return; }   // a player name opens the player directly
  if (!code) { $('#find').value = ''; $('#find').placeholder = 'Nobody found. Try another name'; return; }
  const slot = slots.findIndex((i) => matches[i].h === code || matches[i].a === code);
  if (slot >= 0 && statusOf(slot) !== 'next') show(slot);
  location.hash = `nations/${code}`;
}
$('#find').onkeydown = (e) => { if (e.key === 'Enter') find(); };
$('#findGo').onclick = find;
route();
if (q.get('claim')) claim('CZE');
