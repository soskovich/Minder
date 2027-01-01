/* v564: schermafdrukken voor en na op je back-up (alleen lokaal, nooit in de repo). SHOT_DIR, MINDER_EXPORT_11DEC1, DAG, WIP=1. Geen netwerk. */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const UIT = process.env.SHOT_DIR, dag = process.env.DAG || '2027-01-01';
for (const w of [360, 412]) test('shot ' + w, async ({ page }) => {
  const p = process.env.MINDER_EXPORT_11DEC1; if (!p || !UIT) { test.skip(); return; } const d = JSON.parse(fs.readFileSync(p, 'utf8')); fs.mkdirSync(UIT, { recursive: true });
  test.setTimeout(240000); await page.setViewportSize({ width: w, height: w === 360 ? 740 : 892 });
  await page.route(u => u.hostname !== 'localhost', r => r.abort());
  d.set.theme = 'prive'; d.set.vraagAan = true;
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag); await page.goto('/index.html'); await page.waitForTimeout(1500);
  const schoon = () => page.evaluate(() => { closeSheet(); document.querySelectorAll('#toast,.toast').forEach(t => { t.style.display = 'none'; }); });
  for (const [tab, n] of [['dash', 'home'], ['ins', 'inzichten'], ['vooruit', 'plan']]) { await page.evaluate(t => { closeSheet(); go(t); window.scrollTo(0, 0); }, tab); await page.waitForTimeout(400); await schoon(); await page.screenshot({ path: `${UIT}/${w}-${n}.png` }); }
  await page.evaluate(() => { closeSheet(); go('maand'); closeSheet(); });
  if (process.env.AFGESLOTEN) await page.evaluate(() => { try { const V = terugAfsluitVraag(); if (V) terugAfsluitJa(V.key); } catch (e) { console.log(e.message); } });
  for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) { await page.evaluate(t => { closeSheet(); gripKiesTab(t); }, t); await page.waitForTimeout(400); await schoon();
    for (const [i, f] of [[0, 0], [1, .5], [2, 1]]) { await page.evaluate(f => window.scrollTo(0, f * (document.documentElement.scrollHeight - innerHeight)), f); await page.waitForTimeout(150); await page.screenshot({ path: `${UIT}/${w}-grip-${t}-${i}.png` }); }
    await page.evaluate(() => { document.querySelectorAll('#gripInhoud details').forEach(x => { x.open = true; }); window.scrollTo(0, 0); }); await page.waitForTimeout(400); await schoon();
    await page.locator('#gripInhoud').screenshot({ path: `${UIT}/${w}-open-${t}.png` }).catch(() => {});
    await page.evaluate(() => { document.querySelectorAll('#gripInhoud details').forEach(x => { x.open = false; }); }); }
});
