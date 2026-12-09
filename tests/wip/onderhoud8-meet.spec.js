/* onderhoud8 deel 0 · meting op je back-up van 9 dec. Zonder MINDER_EXPORT_9DEC skipt de test.
 *   WIP=1 MINDER_EXPORT_9DEC=<pad> TZ=Europe/Amsterdam npx playwright test tests/wip/onderhoud8-meet.spec.js --reporter=line */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_9DEC; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}
test('deel 0 · 9 dec', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-09');
  const R = await page.evaluate(() => {
    const meet = () => { const T = periodeTegelData(), E = allesEruitGing(), C = eruitVergelijk(E), nu = potjesIndeling(E), vo = potjesIndeling(C.W);
      return { tempo: T.tempo, tempoUit: T.tempoUit, tempoBud: T.tempoBud, dagRij: T.dagRij.map((x) => [x.k, x.bud, x.uit]), keerRij: T.keerRij.map((x) => [x.k, x.bud, x.uit]),
        pbVast: !!(SET.periodeBudgetVast || {})['2026-11-24'], pbVastPerDag: ((SET.periodeBudgetVast || {})['2026-11-24'] || {}).pb ? SET.periodeBudgetVast['2026-11-24'].pb.potjes.perDag : null,
        pbVastPerKeer: ((SET.periodeBudgetVast || {})['2026-11-24'] || {}).pb ? SET.periodeBudgetVast['2026-11-24'].pb.potjes.perKeer : null,
        sheet: { dagNu: nu.G.dag, dagVo: vo.G.dag, keerNu: nu.G.keer, keerVo: vo.G.keer, eenmNu: nu.G.eenmalig, eenmVo: vo.G.eenmalig, dagKeys: Object.keys(nu.dag), keerKeys: Object.keys(nu.keer) },
        vorig: [C.W.start, C.W.tot], soortOverig: potSoortEffectief('overig'), wek: (SET.potWekelijks || {}).overig }; };
    const voor = meet();
    const oud = JSON.parse(JSON.stringify(SET.potWekelijks || {})); const _save = window.save; window.save = () => {};
    SET.potWekelijks = Object.assign({}, oud, { overig: false }); try { telbaarVergeten(); } catch (_) {}
    const na = meet(); SET.potWekelijks = oud; window.save = _save;
    /* 0b: eenmalig in de potjes, vorige periode */
    const E = allesEruitGing(), C = eruitVergelijk(E), eenm = (W) => (W.U.tx.potjes || []).filter((t) => eenmaligLabel(t)).map((t) => ({ date: t.date, naam: txNaam(t), desc: t.desc, amount: t.amount, cat: catOf(t),
      norm: uitgaveNorm(t), geenNormTx: geenNormTx(t), geenNormCat: geenNorm(catOf(t)), label: eenmaligLabel(t), kennis: Object.entries(SET.kennis || {}).filter(([k, v]) => v && v.tx && [].concat(v.tx).includes(t.id)).map(([k, v]) => [k, v.soort, v.aard, v.wat]), eenmOk: (SET.eenmaligOk || {})[t.id], uitDoel: uitDoelVan(t), id: t.id }));
    return { voor, na, eenmVo: eenm(C.W), eenmNu: eenm(E), Ucent: C.W.U.cent };
  });
  console.log('O8 0 ' + JSON.stringify(R, null, 1));
});
