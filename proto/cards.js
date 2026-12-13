// Player cards: collectible-card look for the web (our own design, pixel figure from the match).
// Tier follows the league the player plays in; rating = overall() rounded.
import { NATIONS, overall } from '../sim/match.js';
import { VARIANTS, buildSprite } from './styles.js';

export const TIERS = {
  cup:   { name: 'NATIONAL CUP', cls: 'bronze' },
  two:   { name: 'LEAGUE TWO',   cls: 'silver' },
  one:   { name: 'LEAGUE ONE',   cls: 'gold' },
  elite: { name: 'ELITE LEAGUE', cls: 'elite' },
};
const ROWS = { GK: [['GK', 'gk'], ['REF', 'ref'], ['DIS', 'dist'], ['SPD', 'pace']], else: [['SPD', 'pace'], ['SHO', 'shoot'], ['PAS', 'pass'], ['DEF', 'def']] };
export const rating = (p) => Math.round(overall(p));

export function cardHtml(p, { tier = 'cup', club = '', big = false, id = '' } = {}) {
  const T = TIERS[tier], n = NATIONS[p.nation];
  const rows = (ROWS[p.pos] || ROWS.else).map(([k, s]) => `<span><b>${p.stats[s] ?? p.stats.gk}</b>${k}</span>`).join('');
  const PL = { supporter: ['pat-s', 'PATRON'], sponsor: ['pat-c', 'SPONSOR'], founder: ['pat-f', 'FOUNDER'], chairman: ['pat-l', 'CHAIRMAN'] }[p.patron], pat = PL && p.perks?.frame !== 'off' ? PL : null;   // patron frame (cosmetic)
  return `<div class="pc ${T.cls} ${big ? 'big' : ''} ${pat ? pat[0] : ''}" ${id ? `id="${id}"` : ''}>
    <div class="pc-top"><b class="pc-r">${rating(p)}</b><i class="pc-pos">${p.pos}</i>
      <span class="pc-flag" style="--a:${n.kit.shirt};--b:${n.kit.shorts}"></span></div>
    <canvas class="pc-fig" data-card="${p.handle}"></canvas>
    <div class="pc-name">${p.handle}</div>
    <div class="pc-club">${club || n.name}</div>
    <div class="pc-st">${rows}</div>
    <div class="pc-tier">${T.name}</div>${pat ? `<span class="pc-pat">${pat[1]}</span>` : ''}
  </div>`;
}

// draws the Cute 20 figure into every card canvas inside root
export function paintCards(root, find, lookOf) {
  root.querySelectorAll('canvas[data-card]').forEach((cv) => {
    const p = find(cv.dataset.card); if (!p) return;
    const w = 22, h = 30; cv.width = w; cv.height = h; const c = cv.getContext('2d');
    for (const t of buildSprite(VARIANTS.G, lookOf(p), 'idle')) { c.fillStyle = t.c; c.fillRect(11 + t.x, h - 3 + t.y, 1, 1); }
  });
}

// League badges: crests drawn as SVG, each tier its own shape (roundel, shield, laurel shield, crowned crest).
const BADGE = {
  cup:   { a: '#c98a52', b: '#6a3f1e', e: '#f0c08a', label: 'CUP',   shape: 'round' },
  two:   { a: '#e4e9ee', b: '#6d7780', e: '#ffffff', label: 'II',    shape: 'shield' },
  one:   { a: '#f7dc7a', b: '#9a6a12', e: '#fff3b8', label: 'I',     shape: 'laurel' },
  elite: { a: '#9a5cf0', b: '#2a1060', e: '#ffd84a', label: 'ELITE', shape: 'crown' },
};
export function badgeSvg(k, { locked = false, size = 74 } = {}) {
  const B = BADGE[k];
  const g = `g${k}${Math.random().toString(36).slice(2, 6)}`;
  const shield = 'M10 8 H54 V34 Q54 52 32 60 Q10 52 10 34 Z';
  let body = '';
  if (B.shape === 'round') body = `<circle cx="32" cy="34" r="24" fill="url(#${g})" stroke="#1a0f06" stroke-width="3"/><circle cx="32" cy="34" r="19" fill="none" stroke="${B.e}" stroke-width="2" stroke-dasharray="3 3"/>`;
  else body = `<path d="${shield}" fill="url(#${g})" stroke="#111" stroke-width="3"/><path d="M15 13 H49 V34 Q49 48 32 55 Q15 48 15 34 Z" fill="none" stroke="${B.e}" stroke-width="1.5" opacity=".8"/>`;
  if (B.shape === 'laurel' || B.shape === 'crown') body = `<g fill="#3f8c3a" stroke="#123" stroke-width="1">${[0, 1, 2, 3].map((i) => `<ellipse cx="${7 - i * .5}" cy="${44 - i * 9}" rx="3" ry="5.5" transform="rotate(${-25 + i * 8} ${7 - i * .5} ${44 - i * 9})"/><ellipse cx="${57 + i * .5}" cy="${44 - i * 9}" rx="3" ry="5.5" transform="rotate(${25 - i * 8} ${57 + i * .5} ${44 - i * 9})"/>`).join('')}</g>` + body;
  if (B.shape === 'crown') body += `<path d="M20 9 L22 0 L27 5 L32 -2 L37 5 L42 0 L44 9 Z" fill="#ffd84a" stroke="#111" stroke-width="2"/>`;
  const star = (cx, cy, r, f) => `<path d="${[...Array(10)].map((_, i) => { const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * .45 : r; return (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1); }).join(' ')}Z" fill="${f}" stroke="#111" stroke-width="1.5"/>`;
  const ballAt = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" stroke="#111" stroke-width="1.5"/><path d="M${cx} ${cy - r * .7} l${r * .6} ${r * .45} -${r * .23} ${r * .65} h-${r * .74} L${cx - r * .6} ${cy - r * .25} Z" fill="#111"/>`;
  const mark = { cup: ballAt(32, 34, 11),
    two: `<text x="32" y="44" text-anchor="middle" font-family="Silkscreen, monospace" font-size="24" fill="#2a3138">II</text>`,
    one: `<text x="32" y="46" text-anchor="middle" font-family="Silkscreen, monospace" font-size="26" fill="#5a3a02">I</text>${star(32, 18, 5, '#fff3b8')}`,
    elite: star(32, 33, 13, '#ffd84a') }[k];
  const lock = locked ? `<g transform="translate(46 44)"><circle r="10" fill="#111"/><rect x="-5" y="-2" width="10" height="8" fill="#a39782"/><path d="M-3 -2 v-3 a3 3 0 0 1 6 0 v3" fill="none" stroke="#a39782" stroke-width="2"/></g>` : '';
  return `<svg viewBox="-2 -4 68 68" width="${size}" height="${size}" class="badge ${locked ? 'locked' : ''}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${B.a}"/><stop offset="1" stop-color="${B.b}"/></linearGradient></defs>${body}${mark}${lock}</svg>`;
}
