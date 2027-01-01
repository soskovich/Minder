/* v541 · op je eigen back-up van 4 dec: de Marge-tegel, de kasstroom, de koppelregel en "Als je zo doorgaat" zonder "Totaal saldo op".
 * Zonder MINDER_EXPORT skipt hij. De back-up komt nooit in de repo.
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-04.json TZ=Europe/Amsterdam npx playwright test tests/v541-export.spec.js --reporter=line
 * De verwachte waarden zijn de meting van de gebruiker met het meetblok (28f144e, besluit 1 gecorrigeerd): begin 4.614, netto −200,
 * aanvoer 2.595, inleg 1.866, marge 729, eind 4.414, ondergrens 3.801, tot op EUR 1. De ondergrens is periodeStandEind().onder
 * (3.801); de 3.806 uit het meetblok was een rekenfout in de opdracht (nacontrole van de gebruiker op 3ec7d87). Sabotages in tools/v541-sab.json.
 * De koppelregel zegt "€178 onder budget, en €549 van je inkomen": €178 is "Als je zo doorgaat" (budget 3.312, verwacht 3.134). De 293/436
 * uit de opdracht van 3ec7d87 kwamen uit het meetblok met budget 3.427 en waren fout (export-run van de gebruiker op 7961872). */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
const DAG = process.env.MINDER_DAG || '2026-12-04';
async function laad(page, d) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, DAG);
  await page.goto('/index.html');
}

test('v541 · 4 dec op je back-up: de marge, de kasstroom en de koppelregel', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(300000);
  await laad(page, d);
  const R = await page.evaluate(() => { const M = margeData();
    go('maand'); render(); const t = document.querySelector('#gripMeters [data-meter="marge"]'), zd = document.querySelector('#gripBudgetBalk');   // v542: de budgetbalk (was #gripZoDoorgaat)
    openMarge(); const k = document.querySelector('[data-margekoppel]'); const kop = k ? k.innerText : null; closeSheet();
    return { begin: M.begin, netto: M.netto, aanvoer: M.aanvoer, inleg: M.inleg, marge: M.marge, eind: M.eind, onder: M.onder, stand: M.stand, potGemeten: M.potGemeten,
      opn: M.opnTx.map((x) => ({ d: String(x.date).slice(0, 10), a: x.amount })), koppel: M.koppel, salaris: M.salaris,
      tegel: t ? { v: +t.dataset.marge, st: t.dataset.margestand, tekst: t.innerText } : null, budgetTegel: !!document.querySelector('#gripMeters [data-meter="budget"]'),
      zd: zd ? zd.innerText : '', zdv: zd ? +zd.dataset.budgetbalk : null, kop }; });
  console.log('V541 ' + JSON.stringify({ begin: R.begin, netto: R.netto, aanvoer: R.aanvoer, inleg: R.inleg, marge: R.marge, eind: R.eind, onder: R.onder, pot: R.potGemeten, stand: R.stand, koppel: R.koppel }));
  console.log('V541 KOPPEL ' + R.kop);
  const bij = (a, b) => expect(Math.abs(a - b), `${a} tegen ${b}`).toBeLessThanOrEqual(1);
  bij(R.begin, 4614); bij(R.netto, -200); bij(R.aanvoer, 2595); bij(R.inleg, 1866); bij(R.marge, 729); bij(R.eind, 4414); bij(R.onder, 3801);
  /* besluit 1: de twee opnames van 25 nov (2 x 250) zijn een verschuiving naar contant, geen uitstroom */
  expect(R.opn.filter((x) => x.d === '2026-11-25' && Math.abs(x.a + 250) < 0.01).length).toBe(2);
  bij(R.potGemeten, 526.68);
  /* de tegel */
  expect(R.budgetTegel).toBe(false); expect(R.tegel.v).toBe(Math.round(R.marge)); expect(R.tegel.st).toBe('rustig'); expect(R.tegel.tekst).toMatch(/dit hou je over na alles, ook je inleg/);
  /* de koppelregel: marge = (salaris − budget − inleg) + (budget − projectie) + rest, met de rest binnen EUR 2 */
  const K = R.koppel;
  expect(Math.abs(K.rest), 'de rest van de koppelregel').toBeLessThanOrEqual(2);
  expect(Math.abs(R.marge - (K.buiten + K.onder + K.rest))).toBeLessThan(0.02);
  expect(Math.abs(K.buiten - (R.salaris - K.budget - R.inleg))).toBeLessThan(0.02);
  /* v541b: de koppelregel in drie delen (vast 5.216 − budget 3.312 − inleg 1.866 = 38; salaris 5.727 − vast = 511; onder budget 178).
     GEREKEND uit de meting van 7961872 (buiten 549 = salaris − budget − inleg), niet op de back-up van 4 dec gedraaid */
  expect(R.kop).toMatch(/^Waarom €729 over: €38 over uit je vaste salaris na budget en inleg, €511 uit vergoedingen en eenmalig, en €178 onder budget\.$/);
  expect(Math.abs(K.vastNa + K.extra - K.buiten)).toBeLessThan(0.02);
  /* het bedrag onder budget in de koppelregel is dat van "Als je zo doorgaat" (dezelfde begBrug, hetzelfde budget) */
  const kopOnder = +(R.kop.match(/€([\d.]+) onder budget\.$/) || [])[1].replace(/\./g, '');
  expect(kopOnder).toBe(-R.zdv); expect(Math.round(K.onder)).toBe(-R.zdv); expect(R.zd).toMatch(/€178 onder/);   // v542: de kop van de budgetbalk zegt "€178 onder"
  /* "Als je zo doorgaat" zonder "Totaal saldo op" */
  expect(R.zd).not.toMatch(/Totaal saldo op/); expect(R.zd).toMatch(/€[\d.]+ (onder|boven)|op budget/);
});
