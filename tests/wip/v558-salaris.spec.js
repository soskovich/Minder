/* v558 ronde 2, punt 4 (alleen meten, geen oordeel): over welk salaris de keuze "Zo verdeel je je salaris" gaat en waaruit het tekort bij Reserveringen bestaat.
 *   WIP=1 MINDER_EXPORT=<pad naar je back-up> [MINDER_DAG=2026-12-28] TZ=Europe/Amsterdam npx playwright test tests/wip/v558-salaris.spec.js --reporter=line
 * De back-up staat nooit in de repo; zonder MINDER_EXPORT slaat de test over. */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
test('de salariskeuze: salaris, periode en de posten achter Reserveringen', async ({ page }) => {
  const p = process.env.MINDER_EXPORT; test.skip(!p, 'geen MINDER_EXPORT'); const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  await page.route('**/sw.js', (r) => r.abort());
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []), minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) });
  await pinDatum(page, process.env.MINDER_DAG || '2026-12-28'); await page.goto('/index.html');
  const r = await page.evaluate(() => { const P = salVerdeelP(), D = salKaartData(P), K = salKaartStand(), x = kiesKeuzes(gripCyc()).find((y) => y.soort === 'salaris');
    return { keuze: x && x.titel, stand: K, salaris: salKaartSalDatum(P), alBinnen: !!P.nu, periode: [P.start, P.eind], oordeel: D && D.oordeel, reserveringen: { nodig: Math.round(P.reserveringen), jeAfspraak: D && D.resRij ? D.resRij.overboeking : (SET.salVerdeling || {}).reserveringen, opDeRekening: P.resStand }, posten: resPeriodeRijen(P).map((y) => `${y.naam}: €${y.perR} (doel €${y.doel}, vervalt ${y.dag}, ${y.periodes} periode(s); ${resRijWaarom(P, y, y.perR)})`) }; });
  console.log('V558 SALARIS ' + JSON.stringify(r, null, 1));
});
