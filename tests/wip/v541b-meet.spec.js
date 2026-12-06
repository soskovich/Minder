/* v541b · meting op een eigen back-up (MINDER_EXPORT_6DEC, MINDER_DAG). Alleen lezen. */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
test('v541b meet', async ({ page }) => {
  const p = process.env.MINDER_EXPORT_6DEC || process.env.MINDER_EXPORT; if (!p) { test.skip(); return; }
  test.setTimeout(300000);
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, process.env.MINDER_DAG || '2026-12-06');
  await page.goto('/index.html');
  const R = await page.evaluate(() => { const M = margeData();
    const vor = M.geboekt.filter((t) => vorautWeg(t)).map((t) => ({ d: t.date, a: t.amount, n: t.name, acc: t.acc }));
    let L = null; try { L = lagenTegelData().lagen.map((l) => ({ k: l.k, naam: l.naam, plan: l.plan, gestort: l.gestort })); } catch (e) { L = String(e); }
    let ink = null; try { ink = { vast: inkVast() }; } catch (e) {}
    let sal = null; try { sal = salSplitsing; } catch (e) {}
    openMarge(); const k = document.querySelector('[data-margekoppel]'); const kop = k ? k.innerText : null; const rest = document.querySelector('[data-margerest]'); const rt = rest ? rest.innerText : null; closeSheet();
    return { begin: M.begin, netto: M.netto, aanvoer: M.aanvoer, inleg: M.inleg, marge: M.marge, salaris: M.salaris, salTx: M.salTx.map((t) => ({ d: t.date, a: t.amount })), koppel: M.koppel, vor, L, ink, kop, rt }; });
  console.log('V541B ' + JSON.stringify(R, null, 1));
});
