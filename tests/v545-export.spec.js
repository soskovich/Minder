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
  /* sinds punt 3 haalt de aanvulling van 27 nov de Tikkie van EUR 37 niet meer van het noodfonds af: toe 3.819,65 wordt 3.856,65 en vrijOud
     36,90 wordt 0 (zie de toets hieronder). Daarmee is er niets vrij om nog over te maken; de EUR 0,35 die de opname niet dekt is begrensd op 0. */
  expect([R.saldo, R.toe, R.inr, R.nogTerug, R.vrijOud]).toEqual([3856.55, 3856.65, 890.53, 0.1, 0]);
  expect([R.over, R.vrij]).toEqual([0, 0]);
  expect(R.som).toBe(355.02);
  expect(R.elders.map((x) => x[0]).sort()).toEqual(['c9ghkg_178', 'mocsfv_1178', 'ncohy3_5253', 'ptg09n_2672']);
  expect([R.mel, R.opvalt]).toEqual([0, 0]);
  expect([R.sluitVrij, R.sluitNv]).toEqual([0, 0]);
  expect(R.plan).not.toContain('niet toegewezen');
});

test('punt 3 · 11 dec: de Tikkie aan Naomi (EUR 37) gaat alleen van Inrichting af; het noodfonds krijgt EUR 37 terug, niets vrij, geen Wijs toe', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-11');
  const R = await page.evaluate(() => { const sav = new Set(n26SavingsAccounts()), r = nfAfRijen(sav).find((x) => x.id === '9hnfpe_25000'), A = spaarPlanAansl();
    const K = opnameKoppelingen().find((k) => k.t.id === '9hnfpe_25000');
    return { gekoppeld: K.bestedingen.map((b) => [b.t.id, b.bedrag, b.doel, !!b.achteraf]), c: r.c, gedekt: r.gedekt, af: SET.opnameBron['9hnfpe_25000'].af,
      nf: planMap()[PLAN_NF].gespaard, inr: planMap().gmvr79i5q.gespaard, nfAf: SET.nfAfgetrokken, vrij: A.vrij, vrijOud: A.vrijOud, nogTerug: A.nogTerug,
      plan: spaarSluitPlanRegel().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), dubbel: opnameDubbelVragen().length }; });
  console.log('V545 P3 ' + JSON.stringify(R));
  expect(R.gekoppeld).toEqual([['k7lkbe_3700', 37, 'gmvr79i5q', true]]);
  expect([R.c, R.gedekt, R.af]).toEqual([21300, 3700, 250]);
  expect([R.nf, R.nfAf, R.inr]).toEqual([2966.12, 362, 890.53]);   // was 2.929,12, 399 en 890,53
  expect([R.vrijOud, R.vrij, R.nogTerug]).toEqual([0, 0, 0.1]);     // was 36,90, 36,55 en 0
  expect(R.plan).toBe('');
  expect(R.dubbel).toBe(0);
});

test('punt 57 · 11 dec: twintig toevalsparen vallen weg, geen paar met beide kanten intern, Weekly Rule blijft; Betaalrekening en Leefgeld verschuiven, Marge niet', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-11');
  const R = await page.evaluate(() => { const P = rekParen(TX, new Set(rekBetaal())), V = rekVoorstel(), M = margeData();
    const ids = ['7wuv4m_1500', 'npxdbe_1500', 'mc1543_10000', 'ta3g6n_10000', '6y5ivu_5000', 'rur3fe_5000', '6ykopf_12500', '2c4wis_12500', 'u4mk40_15000', '26ci5w_15000',
      'v8xcr2_30000', 'opvgun_30000', '92hlf_25000', '2pmh10_25000', 'pc48g5_100000', '2bslxj_100000'];
    let gemengd = 0; for (const [id, u] of P) { const t = TX.find((x) => x.id === id); if (catOf(t) !== 'intern' || catOf(u) !== 'intern') gemengd++; }
    const rek = Object.fromEntries((V.rek || []).map((r) => [rekNaam(r.acc), r.laten]));
    return { n: P.size / 2, gemengd, toeval: ids.filter((id) => P.has(id)), weekly: P.has('r6krc8_2500') && P.get('r6krc8_2500').id === 'wqv41q_2500', rek, marge: M.marge, netto: M.netto }; });
  console.log('V545 57 ' + JSON.stringify(R));
  expect(R.n).toBe(145);   // was 165
  expect(R.gemengd).toBe(0);
  expect(R.toeval).toEqual([]);
  expect(R.weekly).toBe(true);
  expect([R.rek.Salarisrekening, R.rek.Betaalrekening, R.rek.Leefgeld]).toEqual([100, 3750, 1600]);   // voor v545: 100, 3750, 1650; v545: 100, 3800, 1600. v553a (deel 3): Betaalrekening 3.800 -> 3.750, want Klarna (EUR 44) is geen vaste last meer: hij was er alleen een door de aankoop van EUR 599,33 op 1 dec, die helemaal uit Inrichting kwam (het bedrag gaat per EUR 50). tests/v553a-export.spec.js noemt de post op deze back-up
  expect([R.marge, R.netto]).toEqual([696.62, -332.85]);
});
