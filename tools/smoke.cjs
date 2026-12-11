// Smoke test of the BUILT site (dist/): fails the deploy if the page throws, the match list is empty or the TV stays black.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const port = 5191, LIVE = process.env.SMOKE_URL;
(async () => {
  const srv = LIVE ? { kill() {} } : spawn('python3', ['-m', 'http.server', String(port), '-d', 'dist'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
  const b = await chromium.launch(); let bad = 0;
  for (const now of ['', '08:00', '13:10', '17:00', '22:00']) {
    const errs = [];
    const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
    p.on('pageerror', (e) => errs.push(e.message)); p.on('requestfailed', (r) => errs.push('request failed ' + r.url()));
    p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.goto(`${LIVE || 'http://localhost:' + port}/index.html${now ? '?now=' + now : ''}`); await p.waitForTimeout(4500);
    const rows = await p.locator('.row[data-s]').count();
    const fr = p.frames().find((f) => f !== p.mainFrame());
    let px = 0;
    if (fr) px = await fr.evaluate(() => { const c = document.querySelector('canvas'); if (!c) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 400) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n; }).catch(() => -2);
    const ok = !errs.length && rows > 0 && px > 50;
    console.log(`${ok ? 'OK  ' : 'FAIL'} now=${now || 'real'} rows=${rows} litPixels=${px} ${errs.slice(0, 3).join(' | ')}`);
    if (!ok) bad++;
    await p.close();
  }
  await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
})();
