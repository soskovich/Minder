/* v543b · op je eigen back-up van 8 dec (na de overboeking van EUR 63,45 van Buffer Rust naar Leefgeld). Zonder MINDER_EXPORT_8DEC skipt de test.
 *   MINDER_EXPORT_8DEC=C:/Users/Vincent/Downloads/minder-backup-2026-12-08_1.json TZ=Europe/Amsterdam npx playwright test tests/v543b-export.spec.js --reporter=line
 * 7 dec wordt uit dezelfde back-up nagebouwd: zonder de boekingen van 8 dec, Buffer Rust EUR 63,45 hoger (187,00) en Inrichting zonder de
 * Wijs toe van EUR 29 van 7 dec (planVerplaatsLog pvmxdodo8u0: gespaard 3115 -> 3086). Dat is de stand na de aankopen en voor de overboeking. */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const INR = 'gmvr79i5q', BUFRUST = '100110012252714323';
const lees = () => { const p = process.env.MINDER_EXPORT_8DEC; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
function op7dec(d) { d = JSON.parse(JSON.stringify(d));
  d.tx = d.tx.filter((t) => String(t.date) < '2026-12-08');
  d.accmeta[BUFRUST] = Object.assign({}, d.accmeta[BUFRUST], { balance: 187.00, date: '2026-12-07' });
  const g = d.set.goals.find((x) => x.id === INR); g.gespaard = 3086;
  d.set.planVerplaatsLog = (d.set.planVerplaatsLog || []).filter((r) => r.id !== 'pvmxdodo8u0');
  return d; }
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}
const meet = (page) => page.evaluate((INR) => { const A = spaarPlanAansl(), o = (A.overTeMakenPer || {})[INR] || null, T = spaarToewijsData();
  go('maand'); window._gripTab = 'zien'; renderMaand();
  const mel = [...document.querySelectorAll('[data-opvaltsoort="overtemaken"]')].map((e) => e.innerText.replace(/\s+/g, ' ').trim());
  return { saldo: A.saldo, toe: A.toe, vrijOud: A.vrijOud, vrij: A.vrij, over: A.nogOverTeMaken, nogTerug: A.nogTerug, inr: planMap()[INR].gespaard, nf: planMap()[PLAN_NF].gespaard,
    o: o && { bedrag: o.bedrag, rek: Object.keys(o.rek).map(rekNaam), aankopen: o.aankopen.map((x) => [x.t.date, opnTxNaam(x.t), x.bedrag, x.deel]) },
    wijsToe: T.vrij, planRegel: (spaarSluitPlanRegel() || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), mel }; }, INR);

test('v543b · 7 dec na de aankopen, voor de overboeking: nog over te maken, Wijs toe zonder dat bedrag, en een melding', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, op7dec(d), '2026-12-07');
  const R = await meet(page); console.log('V543B 7DEC ' + JSON.stringify(R));
  expect(R.saldo).toBe(3920); expect(R.inr).toBe(961.84); expect(R.nf).toBe(2929.12);
  expect(R.vrijOud).toBe(29.04);   // 3.920,00 − (2.929,12 + 961,84): het saldo boven de toewijzingen, in centen
  expect(R.over).toBe(29.04); expect(R.vrij).toBe(0);
  expect(Math.round((R.vrij + R.over) * 100) / 100).toBe(R.vrijOud);   // de som blijft gelijk
  expect(R.o.bedrag).toBe(29.04); expect(R.o.rek).toEqual(['Leefgeld']);
  /* nieuwste eerst, tot het oude vrij. onderhoud7 (punt 68): Action van 7 dec hing tot onderhoud7 via de terugkerende EUR 25 van Main naar
     Leefgeld aan de opname van 2 dec (stond: Praxis 11,17 heel en Action 3 dec 17,87 deel). Die overboeking is geen schakel meer, dus Action van
     7 dec is de nieuwste aankoop zonder dekking en komt eerst; Praxis vult de rest. Het totaal (EUR 29,04) blijft. */
  expect(R.o.aankopen).toEqual([['2026-12-07', 'Action 1408', 17.97, false], ['2026-12-07', 'Praxis 2040 Purmerend', 11.07, true]]);
  expect(R.wijsToe).toBe(0); expect(R.planRegel).not.toMatch(/niet toegewezen/);
  expect(R.mel.length).toBe(1); expect(R.mel[0]).toMatch(/€29,04 aan Inrichting woning betaald van Leefgeld/); expect(R.mel[0]).toMatch(/maak €29,04 over van je spaarrekening/);
});
test('v543b · 8 dec na de overboeking: niets meer over te maken, geen melding', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-08');
  const R = await meet(page); console.log('V543B 8DEC ' + JSON.stringify(R));
  expect(R.saldo).toBe(3856.55); expect(R.inr).toBe(956.53); expect(R.nf).toBe(2929.12);
  expect(R.over).toBe(0); expect(R.o).toBe(null); expect(R.mel).toEqual([]);
  expect(R.nogTerug).toBe(29.1);   // de Wijs toe van 7 dec (EUR 29) staat nog in je gegevens; die zet je zelf terug met verplaats
  const K = await page.evaluate(() => { const K = opnameKoppelingen().find((k) => k.t.date === '2026-12-08' && k.bedrag === 63.45);
    return K ? K.bestedingen.map((b) => [b.t.date, b.bedrag, !!b.achteraf]) : null; });
  /* De pas achteraf koppelt Praxis en Action van 7 dec aan de overboeking van 8 dec: samen EUR 63,45, rest 0. onderhoud7 (punt 68): tot
     onderhoud7 hing Action EUR 17,97 aan de opname van 2 dec via de terugkerende EUR 25 van Main naar Leefgeld (4 dec); die is geen schakel meer. */
  expect(K).toEqual([['2026-12-08', 7.95, false], ['2026-12-08', 26.36, false], ['2026-12-07', 11.17, true], ['2026-12-07', 17.97, true]]);
});
test('v543b · 8 dec: de stortingen van 2 en 4 dec staan niet onder "Gekozen", en de EUR 86,47 is niet toe te wijzen', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-08');
  const R = await page.evaluate(() => { const L = losseStortingen(), vrij = stortingVrijNu();
    return { vrij, los: L.map((S) => [S.id, S.bedrag, S.keuze ? (S.keuze.toe == null ? null : S.keuze.toe) : 'open', stortingTeDoen(S, vrij), stortingLandtTekst(S.bedrag, S.keuze, vrij)]),
      kaart: stortingBestemmingKaart() }; });
  console.log('V543B 8DEC STORT ' + JSON.stringify(R));
  expect(R.vrij).toBe(0);
  for (const s of R.los) { expect(s[3]).toBe(false); expect(s[4]).not.toMatch(/€0 → €0/); expect(s[4]).not.toMatch(/blijft vrij/); }
  expect(R.kaart).not.toMatch(/Gekozen/);
});
