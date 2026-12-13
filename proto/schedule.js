// Live schedule: one kick-off every 30 minutes, each match runs 28 real minutes
// (2 x 12.5 min halves + 3 min half time). Shared by the viewer and the web.
export const HALF = 12.5 * 60, HTL = 3 * 60, LEN = 2 * HALF + HTL;   // seconds
export const FIRST_KO = 13 * 60, GAP = 30;                          // minutes after 00:00 UTC
export const EVENING = FIRST_KO + 16 * GAP;                          // 21:00 UTC: evening edition

export function clockMinute(el) {
  if (el < 0) return 0;
  if (el < HALF) return (45 * el) / HALF;
  if (el < HALF + HTL) return 45;
  return Math.min(90, 45 + (45 * (el - HALF - HTL)) / HALF);
}
export const isHalfTime = (el) => el >= HALF && el < HALF + HTL;

export function scoreAt(m, el) {
  const min = clockMinute(el), s = [0, 0];
  for (const e of m.events) if (e.type === 'goal' && e.minute <= min) s[e.team]++;
  return s;
}

// kick-off time (ms) of slot i on the day that starts at dayStartMs (00:00 UTC)
// From 2026-12-14 the matchday starts earlier: 21 matches, 10:30-20:30 UTC (11:30-21:30 CET); before that 16 matches from 13:00 UTC. The evening edition stays at 21:00 UTC.
export const NEW_FROM = Date.UTC(2026, 11, 14);
export const firstKo = (dayStartMs) => (dayStartMs >= NEW_FROM ? 10.5 * 60 : dayStartMs === Date.UTC(2026, 11, 13) ? 11 * 60 : FIRST_KO);   // 2026-12-13 (switch-over day): 11:00 UTC = 12:00 CET, 20 matches
export const matchesOn = (dayStartMs) => (1260 - firstKo(dayStartMs)) / GAP;
export const kickoff = (dayStartMs, i) => dayStartMs + (firstKo(dayStartMs) + GAP * i) * 60000;
export const hhmm = (ms) => new Date(ms).toISOString().slice(11, 16);
