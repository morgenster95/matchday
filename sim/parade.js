// The parades: a diving header or a bicycle kick from a cross, a chip over the keeper. Not bought: decided from the goal itself
// (player + minute), the same way for the viewer and for the highlights, so what you see on the TV is what the highlight list says.
export const hashS = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export const PARADE = { header: 0.12, bicycle: 0.03, chip: 0.05 };   // share of all goals
export function paradeOf(e) {
  if (e.type !== 'goal' || e.pen) return null;
  if (e.trick) return e.trick;
  const r = (hashS(`${e.player}${e.minute}par`) % 1000) / 1000, cross = !!e.assist && e.assist !== e.player;   // a header or a bicycle kick needs somebody else to cross
  if (cross && r < PARADE.header) return 'header';
  if (cross && r < PARADE.header + PARADE.bicycle) return 'bicycle';
  if (r >= 0.15 && r < 0.15 + PARADE.chip) return 'chip';
  return null;
}
