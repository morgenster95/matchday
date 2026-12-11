// Records promo/reel.html?v=N at 30 fps: the page steps its match iframes itself (__frame(t) is awaited every frame).
// node prec2.cjs <v> <outdir> [t1,t2,...]  (with times: only those frames are saved, still every frame is stepped)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [v, out, only] = process.argv.slice(2); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${process.env.BASE || 'http://localhost:5190'}/promo/${v === '5' ? 'pick' : 'reel'}.html?v=${v}&voice=${process.env.VOICE || 'ryan'}`); await p.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  const R = await p.evaluate(() => window.REEL); const F = 30, n = Math.round(R.dur * F); fs.writeFileSync(out + '.reel.json', JSON.stringify(R));
  const times = only ? only.split(',').map(Number) : null;
  for (let i = 0; i < n; i++) {
    const t = i / F;
    await p.evaluate((t) => window.__frame(t), t);
    if (times && !times.some((x) => Math.abs(x - t) < 0.5 / F)) continue;
    await p.screenshot({ path: `${out}/${times ? 't' + t.toFixed(1) : String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  console.log('frames', fs.readdirSync(out).length, 'errors', errs); await b.close();
})();
