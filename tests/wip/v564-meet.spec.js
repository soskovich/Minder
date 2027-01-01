/* v564: vraag 1 t/m 3 (Kiezen, inleg, vragen op Home en Grip). Alleen lezen, geen netwerk. MINDER_EXPORT_11DEC1=<back-up> DAG=2027-01-01 WIP=1 */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
for (const dag of (process.env.DAG || '2026-12-14,2027-01-01').split(',')) test('v564 meet ' + dag, async ({ page }) => {
  const p = process.env.MINDER_EXPORT_11DEC1; if (!p) { test.skip(); return; } const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  test.setTimeout(240000);
  await page.route(u => u.hostname !== 'localhost', r => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag); await page.goto('/index.html'); await page.waitForTimeout(1500);
  const R = await page.evaluate(() => { const o = {}; const t = (k, f) => { try { o[k] = f(); } catch (e) { o[k] = 'ERR ' + e.message; } };
    closeSheet(); go('dash'); t('home', () => document.querySelector('#homeVragen')?.innerText);
    go('maand'); closeSheet(); gripKiesTab('kiezen');
    t('krap', () => kiesKrap().map(k => ({ t: k.titel, w: k.waardoor, op: k.opties.map(x => x.tekst + ' | ' + x.effect) })));
    t('opbouw', () => { const P = betaalPlan(); return P.perRek.map(x => ({ naam: x.naam, laagst: x.laagst, dag: x.dag, nul: x.nul, Q: liqRekOpbouw(P.Lp, x), st: P.Lp.stappen.filter(y => y.d <= x.dag && (y.rek || {})[x.acc]).filter(y => y.soort !== 'potjes').map(y => [y.d, y.soort, y.naam, y.rek[x.acc]]) })); });
    t('marge', () => { const M = margeData(); return { aanvoer: M.aanvoer, inleg: M.inleg, lagen: M.lagen, marge: M.marge }; });
    t('pc', () => margePerioden ? 0 : 0);
    t('SV', () => SET.salVerdeling); t('per', () => periodeVan(vandaagYMD()));
    t('tel', () => { const T = gegevensTelling(gripCyc()); return { n: T.n, Q: T.Q.map(q => q.qkey), G: T.G.map(g => [g.id, g.naam]) }; });
    t('cv', () => gegevensTelling(gripCyc()).Q.map(q => q.qkey));
    return o; });
  for (const k in R) console.log('M ' + k + ': ' + JSON.stringify(R[k]));
});
