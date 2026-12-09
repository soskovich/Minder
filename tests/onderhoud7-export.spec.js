/* onderhoud7 · op je eigen back-up van 8 dec. Zonder MINDER_EXPORT_8DEC skipt de test. De back-up staat nooit in de repo.
 *   MINDER_EXPORT_8DEC=C:/Users/Vincent/Downloads/minder-backup-2026-12-08_1.json TZ=Europe/Amsterdam npx playwright test tests/onderhoud7-export.spec.js --reporter=line */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const INR = 'gmvr79i5q';
const lees = () => { const p = process.env.MINDER_EXPORT_8DEC; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}

test('punt 68 · 8 dec: de EUR 63,45 dekt de vier aankopen van 7 en 8 dec, de EUR 1.000 van 2 dec alleen Hr A Belkasmi', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-08');
  const R = await page.evaluate((INR) => { const dt = (t) => String(t.date).slice(0, 10), A = spaarPlanAansl();
    const K = opnameKoppelingen().filter((k) => k.bestedingen.length).map((k) => [dt(k.t), k.bedrag, k.bestedingen.map((b) => [dt(b.t), opnTxNaam(b.t), b.bedrag]), Object.values(k.rest)]);
    /* de terugkerende overboekingen die in een keten van deze periode stonden: de EUR 25 van Main naar Leefgeld */
    const T = terugkerendeOverboekingen(), wk = telbareTx().filter((t) => dt(t) === '2026-12-04' && Math.round(t.amount * 100) === -2500);
    const wkSleutel = wk.length ? [...T].filter((k) => k.startsWith(wk[0].acc + '|') && k.endsWith('|2500')).map((k) => k.split('|').slice(0, 2).map(rekNaam)) : [];
    return { K, inr: planMap()[INR].gespaard, nogTerug: A.nogTerug, over: A.nogOverTeMaken, vrij: A.vrij, wkSleutel,
      dec3: telbareTx().filter((t) => dt(t) === '2026-12-03' && uitDoelBedrag(t) > 0).map((t) => [opnTxNaam(t), uitDoelBedrag(t), uitgaveNorm(t)]).sort((a, b) => a[1] - b[1]) }; }, INR);
  console.log('O7 68 ' + JSON.stringify(R));
  const k2 = R.K.find((k) => k[0] === '2026-12-02'), k8 = R.K.find((k) => k[0] === '2026-12-08'), k3 = R.K.find((k) => k[0] === '2026-12-03');
  expect(k2[2]).toEqual([['2026-12-02', 'Hr A Belkasmi via ING Be', 1000]]);
  expect(k8[2]).toEqual([['2026-12-08', 'Action 1408', 7.95], ['2026-12-08', 'Action 1408', 26.36], ['2026-12-07', 'Praxis 2040 Purmerend', 11.17], ['2026-12-07', 'Action 1408', 17.97]]);
  expect(k8[3]).toEqual([0]);   // samen EUR 63,45, rest 0
  expect(k3[2]).toEqual([['2026-12-04', 'IKEA BV', 262.56]]);   // de rest van 3 dec op ABN dekt Leefgeld niet: punt 70, niet in deze ronde
  expect(R.wkSleutel).toEqual([['Salarisrekening', 'Leefgeld']]);
  expect({ inr: R.inr, nogTerug: R.nogTerug, over: R.over, vrij: R.vrij }).toEqual({ inr: 956.53, nogTerug: 29.1, over: 0, vrij: 0 });
  /* de aankopen van 3 dec verliezen hun koppeling maar blijven uit Inrichting tellen (uit spaardoelen), nooit in je potjes */
  expect(R.dec3).toEqual([['Albert Heijn 1516', 1.78, 0], ['Action 1408', 11.78, 0], ['Action 1408', 26.72, 0], ['Action 1408', 52.53, 0]]);
});
