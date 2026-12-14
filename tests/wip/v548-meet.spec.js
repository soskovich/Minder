/* v548 · deel 0: meting op je eigen back-up van 11 dec (_1), klok 14 dec. Zonder MINDER_EXPORT_11DEC1 skipt de test.
 *   WIP=1 MINDER_EXPORT_11DEC1=<pad> TZ=Europe/Amsterdam npx playwright test tests/wip/v548-meet.spec.js --reporter=line */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_11DEC1; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
test('v548 deel 0', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, '2026-12-14');
  await page.goto('/index.html');
  const r = await page.evaluate(() => {
    for (const v of SET.reserveringen) { if (v.naam === 'Advocaat kosten november 50%') v.dag = 21; if (v.naam === 'Advocaat kosten november') v.dag = 24; }
    SET.irregularIncome = [{ id: 'irvak', naam: 'Vakantiegeld', ym: '2026-12', dag: 21, amount: 1185 }]; SET.periodeKeuze = {};
    save(); try { runMemoVergeten(); } catch (_) {} render();
    const L = liqVooruit({});
    const sp = n26SavingsAccounts().map((a) => ({ a, naam: rekNaam(a), b: accBalance(a), res: a === resAccId() }));
    return { sal: L.sal, tot: L.tot, inleg: L.inleg.map((x) => ({ s: x.s, ks: x.keuzeStart, I: x.I })), keuze: SET.periodeKeuze, R: L.R.map((x) => [x.datum, x.naam, x.bedrag]),
      spaarRek: liqSpaarDoelRek(), spaarNaam: liqSpaarDoelRek() ? rekNaam(liqSpaarDoelRek()) : null, sp, doelen: liqSpaarDoelen(),
      krap: L.krap, delen: liqKrapDelen(L).map((x) => [x.soort, x.sal, x.krap.d, x.krap.betaal]), K: liqRekeningen(),
      periodes: L.sal.map((s) => { const P = periodeVan(s); return [s, P && P.start, P && P.eind, liqKeuzeStart(s)]; }),
      nf: (() => { const L2 = lagenData(); const nf = allocatePlan().find((p) => p.type === 'noodfonds'); return { stand: L2.beschermen, doel: L2.beschermenDoel, eta: nf && nf.eta, eta2: nf && nf.eta ? etaDatum(nf.eta) : null }; })() };
  });
  console.log('V548MEET ' + JSON.stringify(r, null, 1));
});
