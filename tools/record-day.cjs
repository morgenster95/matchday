// Records promo/day.html (a day cut-down) frame by frame at 30 fps, like tools/record-promo.cjs.
// node tools/record-day.cjs <date> <h|v> <outdir> [n]   -> <outdir>/00000.jpg ..., <outdir>.reel.json (dur, clips, every logged sound)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [date, fmt, out, n, only] = process.argv.slice(2); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const vp = fmt === 'v' ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };
  const b = await chromium.launch(); const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`${process.env.BASE || 'http://localhost:5190'}/promo/${process.env.PAGE || 'day'}.html?date=${date}&fmt=${fmt}${n ? '&n=' + n : ''}${process.env.EXTRA || ''}`); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  const R = await p.evaluate(() => window.REEL), F = 30, total = Math.round(R.dur * F);
  const times = only ? only.split(',').map(Number) : null;
  for (let i = 0; i < total; i++) {
    const t = i / F; await p.evaluate((t) => window.__frame(t), t);
    if (times && !times.some((x) => Math.abs(x - t) < 0.5 / F)) continue;
    await p.screenshot({ path: `${out}/${times ? 't' + t.toFixed(1) : String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 });
  }
  await p.evaluate(() => window.__flush()); const R2 = await p.evaluate(() => window.REEL); fs.writeFileSync(out + '.reel.json', JSON.stringify(R2));
  console.log('frames', fs.readdirSync(out).length, 'clips', R2.clips.length, 'dur', R2.dur, 'sounds', R2.sfx.length, 'errors', errs.slice(0, 5)); await b.close();
})();
