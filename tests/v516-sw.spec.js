/* v516: DE ECHTE SERVICE WORKER, in de volle Chromium (de headless-variant weigert meldingen, gemeten). Een eigen bestand, want
   channel en serviceWorkers gelden per worker. De rest van v516 staat in v516.spec.js. */
const { test, expect } = require('./klok');
const fs = require('fs'); const path = require('path');
const K = require('./v516-stand');
test.use({ channel: 'chromium', serviceWorkers: 'allow', permissions: ['notifications'] });
/* ---- de echte service worker (volle Chromium: de headless-variant weigert meldingen) ---- */
  async function opnieuw(page, fn, arg) { for (let i = 0; i < 20; i++) { try { return await page.evaluate(fn, arg); } catch (e) { if (!/destroyed|navigat/i.test(e.message)) throw e; await page.waitForTimeout(250); } } }
  async function klaar(page) { await page.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 15000 }).catch(() => {});
    await page.waitForLoadState('load'); await page.waitForTimeout(300); await opnieuw(page, () => typeof meldTest === 'function'); await K.zaai(page); }

  test('v516 j: de testmelding toont de echte snapshot', async ({ page }) => {
    await K.boot(page, { metSw: true, set: { meldPotjes: { boodschappen: true } } }); await klaar(page);
    await opnieuw(page, () => meldAanZet(true));
    const r = await opnieuw(page, async () => { const ok = await meldTest(); const reg = await navigator.serviceWorker.ready;
      for (let i = 0; i < 40; i++) { const n = await reg.getNotifications({ tag: 'minder-test' }); if (n.length) return { ok, aan: SET.meldAan, titel: n[0].title, body: n[0].body, data: n[0].data }; await new Promise((x) => setTimeout(x, 100)); }
      return { ok, aan: SET.meldAan, geen: true }; });
    expect(r.aan).toBe(true);
    expect(r.titel).toBe('Testmelding · deze week nog €292 van €361');
    expect(r.body).toBe('Boodschappen: nog €230\nStand van vr 20 nov 12:00');
    expect(r.data).toEqual({ scherm: 'ins' });
  });

  test('v516 k: na de nieuwe sw.js staat alleen de cache van sw.js, en de app laadt offline', async ({ page, context }) => {
    const nieuw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
    const huidig = nieuw.match(/const CACHE='(minder-[a-z0-9]+)';/)[1];   // v519: uit sw.js zelf, zodat een ophoging de spec niet laat omvallen; onderhoud7: ook minder-onderhoud7
    expect(huidig).not.toBe('minder-v515');
    const oud = nieuw.replace(/const CACHE='minder-[a-z0-9]+';/, "const CACHE='minder-v515';");
    /* v567 (ronde 2): de test serveert sw.js zelf, eerst de oude en dan de nieuwe. Een context.route op sw.js bereikte het ophalen van het worker-script
       niet in elke omgeving (gemeten op de Linux-VM: direct de nieuwe cache, ook op main 084423e), en dan begon de test niet bij de oude versie. */
    const http = require('http'), wortel = path.join(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
    let sw = oud; const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(wortel, u === '/' ? '/index.html' : u);
      if (u === '/sw.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(sw); return; }
      fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
    await new Promise((x) => srv.listen(0, '127.0.0.1', x));
    try {
    await K.boot(page, { metSw: true, url: `http://localhost:${srv.address().port}/index.html` }); await klaar(page);
    expect(await opnieuw(page, () => caches.keys())).toEqual(['minder-v515']);
    sw = nieuw;
    await opnieuw(page, async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    let keys = [];
    for (let i = 0; i < 60; i++) { keys = await opnieuw(page, () => caches.keys()); if (!keys.includes('minder-v515')) break; await page.waitForTimeout(250); }
    expect(keys).toEqual([huidig]);
    await page.waitForTimeout(500); await page.waitForLoadState('load');
    await context.setOffline(true);
    await page.reload(); await page.waitForFunction(() => typeof renderIns === 'function', null, { timeout: 10000 });
    expect(await page.evaluate(() => document.getElementById('s-ins') != null)).toBe(true);
    await context.setOffline(false);
    } finally { srv.closeAllConnections(); srv.close(); }
  });

