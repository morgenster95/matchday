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
const ROWS = { GK: [['GK', 'gk'], ['SPD', 'pace'], ['PAS', 'pass']], else: [['SPD', 'pace'], ['SHO', 'shoot'], ['PAS', 'pass'], ['DEF', 'def']] };
export const rating = (p) => Math.round(overall(p));

export function cardHtml(p, { tier = 'cup', club = '', big = false, id = '' } = {}) {
  const T = TIERS[tier], n = NATIONS[p.nation];
  const rows = (ROWS[p.pos] || ROWS.else).map(([k, s]) => `<span><b>${p.stats[s]}</b>${k}</span>`).join('');
  return `<div class="pc ${T.cls} ${big ? 'big' : ''}" ${id ? `id="${id}"` : ''}>
    <div class="pc-top"><b class="pc-r">${rating(p)}</b><i class="pc-pos">${p.pos}</i>
      <span class="pc-flag" style="--a:${n.kit.shirt};--b:${n.kit.shorts}"></span></div>
    <canvas class="pc-fig" data-card="${p.handle}"></canvas>
    <div class="pc-name">${p.handle}</div>
    <div class="pc-club">${club || n.name}</div>
    <div class="pc-st">${rows}</div>
    <div class="pc-tier">${T.name}</div>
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
