// Highlights of a matchday: every match is known in advance (frozen squads + seed), so the best moments are picked from its event list
// and stored with the REAL time since kick-off, ready for the daily reel (the viewer can start at any second: ?liveAt=<seconds>).
const HALF = 12.5 * 60, HTL = 3 * 60;   // keep in step with proto/schedule.js
export const elapsedAt = (minute) => (minute <= 45 ? (minute / 45) * HALF : HALF + HTL + ((minute - 45) / 45) * HALF);

import { paradeOf } from '../sim/parade.js';

// points for how interesting a moment is (see docs: a real player in it counts most, then drama, then tricks)
export function highlightsOf(slots, top = 12) {
  const out = [];
  slots.forEach((s, slot) => {
    const r = s.result; if (!r) return;
    const real = new Set(r.xi.flat()), sc = [0, 0], by = {};
    for (const e of r.events) {
      let pts = 0, par = null; const why = [];
      const isReal = (h) => h && real.has(h);
      if (e.type === 'goal') {
        const before = sc[e.team] - sc[e.team ? 0 : 1]; sc[e.team]++;
        const after = sc[e.team] - sc[e.team ? 0 : 1]; by[e.player] = (by[e.player] || 0) + 1;
        pts += 10;
        par = paradeOf(e); if (par) { pts += 16; why.push(par === 'chip' ? 'chip over the keeper' : par === 'header' ? 'diving header' : 'bicycle kick'); }   // a parade is always among the best moments
        if (e.trick && !par) { pts += 6; why.push(e.trick); }
        if (by[e.player] === 3) { pts += 12; why.push('hat-trick'); } else if (by[e.player] === 2) pts += 2;
        if (before < 0 && after === 0) { pts += 5; why.push('equaliser'); }
        else if (before === 0 && after === 1) { pts += 3; why.push('go-ahead goal'); }
        else if (before < 0 && after > 0) { pts += 8; why.push('turnaround'); }
        if (e.minute >= 85) { pts += 4; why.push('late goal'); }
        if (after >= 3) { pts += 2; why.push('rout'); }
        if (e.pen) { pts += 3; why.push('penalty'); }
        if (isReal(e.player)) { pts += 9; why.push('real player scores'); }
        if (isReal(e.assist)) pts += 3;
      } else if (e.type === 'save') {
        pts += e.pen ? 9 : 2; if (e.pen) why.push('penalty saved');
        if (isReal(e.keeper)) { pts += 6; why.push('real keeper'); }
      } else if (e.type === 'miss') {
        pts += e.pen ? 6 : 1; if (e.pen) why.push('penalty missed'); if (isReal(e.player)) pts += 2;
      } else if (e.type === 'red') { pts += 8; why.push('red card'); if (isReal(e.player)) pts += 5; }
      else if (e.type === 'tackle') { pts += 1; if (isReal(e.player)) pts += 3; }
      else if (e.type === 'yellow') { pts += isReal(e.player) ? 2 : 0; }
      else continue;
      if (pts < 4) continue;
      out.push({ slot, h: s.h, a: s.a, minute: e.minute, t: Math.round(elapsedAt(e.minute)), type: e.type, team: e.team, player: e.player, assist: e.assist || null, victim: e.victim || null,
        trick: par || e.trick || null, pen: !!e.pen, score: [...sc], pts, why, real: isReal(e.player) || isReal(e.keeper) });
    }
    if (r.motm) { /* man of the match is in the match summary, not a clip */ }
  });
  // a little variety: at most 3 clips per match
  const per = {}; const picked = [];
  for (const h of out.sort((a, b) => b.pts - a.pts || a.slot - b.slot || a.minute - b.minute)) { if ((per[h.slot] = (per[h.slot] || 0) + 1) > 3) continue; picked.push(h); if (picked.length >= top) break; }
  return picked;
}
