// The scene of a goal starts later than the minute of the event says (the build-up and the slow motion come first), so a clip that starts at the event time
// misses it. This plays the match (invisibly) up to the goal and returns the match clock at which the goal scene really starts (a trick) or the score changes.
export async function sceneAt(date, h, { portrait = true } = {}) {
  const origin = Math.max(0, h.t - 14);
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:-9999px;top:0;width:540px;height:960px';
  f.src = `../proto/index.html?embed=1&rec=1&cmt=1&arch=${date}&m=${h.slot}&liveAt=${origin.toFixed(2)}&style=cute20&v=cute20${portrait ? '&portrait=1' : ''}`;
  document.body.appendChild(f); await new Promise((ok) => { f.onload = ok; });
  const x = f.contentWindow; for (let i = 0; i < 400 && !x.__tick; i++) await new Promise((r) => setTimeout(r, 50));
  const sum = () => { const s = x.__state().score; return s ? s[0] + s[1] : 0; }, s0 = sum();
  let out = null;
  for (let i = 0; i < 60 * 45 && !out; i++) { x.__tick(1 / 60); const S = x.__state(); if (S.actors.some((a) => a.trick)) out = { at: S.el, trick: true, origin }; else if (sum() !== s0) out = { at: S.el, trick: false, origin }; }
  f.remove(); return out;   // null: nothing found, the caller keeps the nominal time
}
