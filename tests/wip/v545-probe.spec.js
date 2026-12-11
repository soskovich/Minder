/* v545 deel 0: losse meting op de back-up (MINDER_EXPORT_11DEC). PROBE=pad naar een js-bestand met een functie-body die een object teruggeeft. */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
test('probe', async ({ page }) => {
  const p = process.env.MINDER_EXPORT_11DEC; if (!p) { test.skip(); return; }
  test.setTimeout(240000);
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  await page.route('**/sw.js', (r) => r.abort());
  const tot = process.env.TOT; if (tot) d.tx = (d.tx || []).filter((t) => String(t.date).slice(0, 10) <= tot);
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, process.env.DAG || '2026-12-11');
  await page.goto('/index.html');
  const src = fs.readFileSync(process.env.PROBE, 'utf8');
  const R = await page.evaluate((s) => (new Function(s))(), src);
  fs.writeFileSync(process.env.UIT || '/tmp/probe-uit.json', JSON.stringify(R, null, 1));
});
