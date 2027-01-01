/* v564: de regel "Spaardoel ... netto -€..." op 360 px (SHOT_DIR) */
const fs = require('fs'); const { test } = require('../klok'); const { pinDatum } = require('../vaste-dag');
test('min', async ({ page }) => { const p = process.env.MINDER_EXPORT_11DEC1; if (!p) { test.skip(); return; } const d = JSON.parse(fs.readFileSync(p, 'utf8')); d.set.theme = 'prive'; await page.setViewportSize({ width: 360, height: 740 });
  await page.route(u => u.hostname !== 'localhost', r => r.abort()); const ls = {}; for (const k of ['tx', 'ovr', 'own', 'accmeta', 'plan', 'set']) ls['minder_' + k] = JSON.stringify(d[k]);
  await page.addInitScript((o) => { for (const k in o) localStorage.setItem(k, o[k]); }, ls); await pinDatum(page, '2027-01-01'); await page.goto('/index.html'); await page.waitForTimeout(1500);
  await page.evaluate(() => { closeSheet(); go('maand'); closeSheet(); gripKiesTab('terugblik'); closeSheet(); document.querySelectorAll('[data-terugniet]').forEach(x => { x.open = true; }); document.querySelector('[data-terugspaardoel]').scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(400);
  const b = await page.locator('[data-terugspaardoel]').first().boundingBox(); await page.screenshot({ path: process.env.SHOT_DIR + '/min.png', clip: { x: 0, y: b.y - 8, width: 360, height: b.height + 16 } }); });
