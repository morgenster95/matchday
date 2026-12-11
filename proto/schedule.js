// Live schedule: one kick-off every 30 minutes, each match runs 28 real minutes
// (2 x 12.5 min halves + 3 min half time). Shared by the viewer and the web.
export const HALF = 12.5 * 60, HTL = 3 * 60, LEN = 2 * HALF + HTL;   // seconds
export const FIRST_KO = 13 * 60, GAP = 30;                          // minutes after 00:00 UTC
import { NATIONS } from '../sim/match.js';
export const MATCHES_A_DAY = Object.keys(NATIONS).length / 2;      // every nation plays once a day
export const EVENING = FIRST_KO + MATCHES_A_DAY * GAP;              // evening edition right after the last match (40 nations: 23:00 UTC)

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
export const kickoff = (dayStartMs, i) => dayStartMs + (FIRST_KO + GAP * i) * 60000;
export const hhmm = (ms) => new Date(ms).toISOString().slice(11, 16);
