/* v545 · op je eigen back-up van 11 dec. Zonder MINDER_EXPORT_11DEC skipt de test. De back-up staat nooit in de repo.
 *   MINDER_EXPORT_11DEC=C:/Users/Vincent/Downloads/minder-backup-2026-12-11.json TZ=Europe/Amsterdam npx playwright test tests/v545-export.spec.js --reporter=line */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_11DEC; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}

test('punt 70 · 11 dec: EUR 355,02 dekt IKEA en de vier aankopen van 3 dec op Leefgeld; EUR 0,35 nog over te maken, geen melding', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-11');
  const R = await page.evaluate(() => { const A = spaarPlanAansl(), S = spaarSluitData(), K = opnameKoppelingen().find((K) => K.t.id === 'kqqwwy_35502');
    go('maand'); window._gripTab = 'zien'; renderMaand();
    return { saldo: A.saldo, toe: A.toe, inr: A.doelen.find((x) => x.id === 'gmvr79i5q').toegewezen, nogTerug: A.nogTerug, over: A.nogOverTeMaken, vrij: A.vrij, vrijOud: A.vrijOud,
      som: K.som, elders: K.bestedingen.filter((b) => b.elders).map((b) => [b.t.id, b.bedrag]), mel: overTeMakenMeldingen().length,
      opvalt: document.querySelectorAll('[data-opvaltsoort="overtemaken"]').length, sluitVrij: S.vrij, sluitNv: S.nietVerklaard,
      plan: spaarSluitPlanRegel().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }; });
  console.log('V545 70 ' + JSON.stringify(R));
  expect([R.saldo, R.toe, R.inr, R.nogTerug, R.vrijOud]).toEqual([3856.55, 3819.65, 890.53, 0, 36.9]);
  expect([R.over, R.vrij]).toEqual([0.35, 36.55]);
  expect(R.som).toBe(355.02);
  expect(R.elders.map((x) => x[0]).sort()).toEqual(['c9ghkg_178', 'mocsfv_1178', 'ncohy3_5253', 'ptg09n_2672']);
  expect([R.mel, R.opvalt]).toEqual([0, 0]);
  /* Spaargeld sluit blijft de stand; het vrije deel (de Tikkie aan Naomi, die twee keer van een toewijzing afgaat) staat nu op Plan */
  expect([R.sluitVrij, R.sluitNv]).toEqual([36.9, 0]);
  expect(R.plan).toContain('niet toegewezen');
});
