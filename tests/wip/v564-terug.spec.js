/* v564: de open rij "Wat speelde er?" op het scherm (SHOT_DIR) */
const fs = require('fs'); const { test } = require('../klok'); const { pinDatum } = require('../vaste-dag');
test('terug', async ({ page }) => { const p = process.env.MINDER_EXPORT_11DEC1; if (!p) { test.skip(); return; } const d = JSON.parse(fs.readFileSync(p, 'utf8')); d.set.theme = 'prive'; d.set.vraagAan = true; await page.setViewportSize({ width: 360, height: 740 });
  await page.route(u => u.hostname !== 'localhost', r => r.abort()); const ls = {}; for (const k of ['tx', 'ovr', 'own', 'accmeta', 'plan', 'set']) ls['minder_' + k] = JSON.stringify(d[k]);
  await page.addInitScript((o) => { for (const k in o) localStorage.setItem(k, o[k]); }, ls); await pinDatum(page, '2027-01-01'); await page.goto('/index.html'); await page.waitForTimeout(1500);
  await page.evaluate(() => { closeSheet(); go('maand'); closeSheet(); gripKiesTab('terugblik'); closeSheet(); document.querySelector('[data-terugrij]').open = true; window.scrollTo(0, 60); }); await page.waitForTimeout(500); await page.screenshot({ path: process.env.SHOT_DIR + '/terug-open.png' }); });
