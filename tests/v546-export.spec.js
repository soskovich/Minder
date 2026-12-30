/* v546 · op je eigen back-up van 11 dec. Zonder MINDER_EXPORT_11DEC1 skipt de test. De back-up staat nooit in de repo.
 *   MINDER_EXPORT_11DEC1=<pad> TZ=Europe/Amsterdam npx playwright test tests/v546-export.spec.js --reporter=line
 * De getallen zijn die van de back-up (gemaakt laat op 11 dec, met Nikki EUR 46,75 al geboekt): uit inkomen EUR 1.373, potjes EUR 910
 * tegen EUR 1.052 vorige (dag 1–18), vaste lasten EUR 463 betaald. Op het scherm van 11 dec stond EUR 1.278 / 861 / 417. */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_11DEC1; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}
const kaart = (open) => (o) => { localStorage.setItem('minder_eruitOpen', o ? '1' : '0'); const w = document.createElement('div'); w.innerHTML = insEruitGing(); const el = w.firstElementChild;
  const rij = (k) => { const r = el.querySelector(`[data-eruitrij="${k}"]`); return r ? { tekst: r.innerText || r.textContent, bedrag: +r.dataset.eruitbedrag, vorig: r.dataset.eruitvorig == null ? null : +r.dataset.eruitvorig, delta: r.dataset.eruitdelta == null ? null : +r.dataset.eruitdelta, plan: r.dataset.eruitplan == null ? null : +r.dataset.eruitplan, stand: r.dataset.eruitplanstand, sub: ((r.querySelector('[data-eruitverh]') || {}).textContent || '').replace(/\s+/g, ' ').trim() } : null; };
  const vak = (k) => { const v = el.querySelector(`[data-eruitvak="${k}"]`); return v ? [...v.children].map((c) => c.textContent).join(' ').replace(/\s+/g, ' ').trim() : null; };
  return { tekst: el.textContent.replace(/\s+/g, ' ').trim(), zin: ((el.querySelector('[data-eruitzin]') || {}).textContent || '').replace(/\s+/g, ' ').trim(), onder: ((el.querySelector('[data-eruitonder]') || {}).textContent || '').trim(),
    potjes: rij('potjes'), vast: rij('vast'), uitinkomen: rij('uitinkomen'), totaal: rij('totaal'), doel: rij('doel'), vakIn: vak('uitinkomen'), vakDoel: vak('doel'),
    vakInHtml: (el.querySelector('[data-eruitvak="uitinkomen"]') || {}).outerHTML || '', vakDoelHtml: (el.querySelector('[data-eruitvak="doel"]') || {}).outerHTML || '' }; };

test('punt 78 · 11 dec: vaste lasten tegen het plan, Hiltermann verwacht 11 dec is op plan; geen -EUR 674 meer, wel potjes -EUR 142 tegen vorige', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-11');
  const O = await page.evaluate(kaart(true), true), D = await page.evaluate(kaart(false), false);
  console.log('V546 78 ' + JSON.stringify({ vast: O.vast, ui: O.uitinkomen, tot: O.totaal, vakIn: D.vakIn, onder: O.onder }));
  expect([O.vast.bedrag, O.vast.vorig, O.vast.delta, O.vast.plan, O.vast.stand]).toEqual([463, null, null, 1041, 'op']);
  expect(O.vast.tekst).toContain('op plan');
  expect(O.vast.sub).toContain('9% van salaris');
  expect(O.vast.sub).toContain('plan €1.041 (20%)');
  expect(O.vast.sub).toContain('nog €577');
  /* v560 (deel d): de lijst staat alleen achter de tegel Vaste lasten; in Uitgegeven het aantal en de eerstvolgende */
  expect(O.vast.sub).toMatch(/in \d+ posten · eerstvolgende /);
  const tegel = await page.evaluate(() => { openInsVast(); const t = document.getElementById('sheet').textContent.replace(/\s+/g, ' '); closeSheet(); return t; });
  expect(tegel).toContain('Hiltermann'); expect(tegel).toContain('11 dec · verwacht'); expect(tegel).toContain('SportCity');
  expect([O.uitinkomen.bedrag, O.uitinkomen.vorig, O.uitinkomen.delta]).toEqual([1373, null, null]);
  expect([O.totaal.vorig, O.totaal.delta]).toEqual([null, null]);
  expect([O.potjes.bedrag, O.potjes.vorig, O.potjes.delta]).toEqual([910, 1052, -142]);
  expect(O.tekst).not.toContain('674');
  expect(D.vakIn).toContain('potjes −€142 tegen vorige');
  expect(O.onder).toBe('Potjes en spaardoelen: dag 1–18 tegen dag 1–18 vorige periode. Vaste lasten: tegen het plan, want ze vallen op hun eigen datum.');
});

test('punt 78 · 17 dec zonder betaling: EUR 537 achter · Hiltermann (16 dec, de derde werkdag, is nog op plan)', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-17');
  const O = await page.evaluate(kaart(true), true);
  console.log('V546 78b ' + JSON.stringify(O.vast));
  expect([O.vast.stand, O.vast.tekst.includes('€537 achter')]).toEqual(['achter', true]);
  expect(O.vast.sub).toContain('€537 achter · Ontvangsten Hiltermann L');
  const D16 = await page.evaluate(() => { const E = allesEruitGing(); return vastPlanStand(E).items.map((x) => [x.naam, x.datum, x.soort]); });
  expect(D16.find((x) => /Hiltermann/.test(x[0]))[2]).toBe('achter');
});

test('punt 78 · 16 dec: de derde werkdag na 11 dec telt nog als op plan', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-16');
  const O = await page.evaluate(kaart(true), true);
  expect(O.vast.stand).toBe('op');
  expect(O.vast.sub, 'v560: nog niet achter; de post zelf staat in het sheet achter de tegel').not.toContain('achter');
  expect(await page.evaluate(() => { openInsVast(); const t = document.getElementById('sheet').textContent; closeSheet(); return t; })).toContain('11 dec · nog niet gezien');
});

test('punt 77 · 11 dec: de zin noemt het potjesverschil van de tabel (EUR 910 tegen EUR 1.052: −EUR 142) en de vaste lasten tegen het plan, nooit EUR 2.519', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-11');
  const O = await page.evaluate(kaart(true), true);
  console.log('V546 77 ' + O.zin);
  expect(O.zin).toBe('Het verschil komt uit Inrichting woning. Je potjes liggen €142 lager dan vorige periode op dag 18. Je vaste lasten lopen volgens plan.');
  expect(O.potjes.delta).toBe(-142);
  expect(O.zin).not.toMatch(/2\.519|2\.614|Zonder spaardoel/);
});

test('punt 79 · 11 dec: dicht staat onder Uit inkomen "26% van je salaris · plan 66%" en onder Uit spaargeld "59% van je spaargeld op 24 nov", met een balkje', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-11');
  const D = await page.evaluate(kaart(false), false);
  console.log('V546 79 ' + JSON.stringify([D.vakIn, D.vakDoel]));
  /* op de back-up: 1.373 / 5.216 = 26%, (2.389 + 1.041) / 5.216 = 66%, 2.256 / 3.826 = 59%. Op het scherm van 11 dec was het 25%, 66%, 57%. */
  expect(D.vakIn).toBe('Uit inkomen €1.373 26% van je salaris · plan 66% potjes −€142 tegen vorige');
  expect(D.vakDoel).toBe('Uit spaargeld €2.256 59% van je spaargeld op 24 nov Inrichting woning');
  expect(D.vakInHtml).toContain('data-eruitvakbalk="26"');
  expect(D.vakInHtml).toContain('data-eruitvakplan="66"');
  expect(D.vakDoelHtml).toContain('data-eruitvakbalk="59"');
});

for (const w of [360, 390]) test(`punt 78/79 · ${w}px: geen bedrag of percentage breekt over twee regels, dicht en open, en de kaart loopt niet over`, async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await page.setViewportSize({ width: w, height: 800 });
  await laad(page, d, '2026-12-17');
  const meet = (open) => page.evaluate((open) => { localStorage.setItem('minder_eruitOpen', open ? '1' : '0'); go('ins'); renderIns(); const el = document.getElementById('insEruit');
    const breekt = [...el.querySelectorAll('span[style*="nowrap"], .ins-eruitvak .v')].filter((x) => x.getClientRects().length > 1 || x.getBoundingClientRect().height > 26).map((x) => x.textContent);
    return { breekt, over: el.scrollWidth - el.clientWidth }; }, open);
  for (const open of [false, true]) { const r = await meet(open); expect(r.breekt).toEqual([]); expect(r.over).toBeLessThanOrEqual(0); }
});

test('punt 81 · klok 24 dec: de huur van EUR 1.666 is het vaste deel van Huur, EUR 71 van Shurgard valt weg, en hij telt een keer', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-24');
  const R = await page.evaluate(() => { const PB = periodeBudget(), T = periodeTegelData(), V = maandVooruit(), h = V.vastePotjes.find((x) => x.k === 'huur');
    return { pb: [PB.start, PB.eind], huur: PB.vastDeel.huur, losHuur: PB.vasteLasten.filter((x) => x.cat === 'huur').length, vlSom: PB.vlSom, vast: PB.vast.totaal, potjes: T.potBud, contant: PB.contant, totaal: PB.totaal,
      vrij: 5216 - T.potBud - PB.vast.totaal - 1866, huurBud: h && h.bud, huurEind: h && h.eind }; });
  console.log('V546 81 ' + JSON.stringify(R));
  /* voor v546: huur 71, vaste lasten 679, potjes 2.822 (incl. contant 400), vrij -151. Na v546: huur 1.666, vaste lasten 2.274, potjes 2.822,
     vrij -1.746. Na v546b (punt 3, de lease van Hiltermann van 11 jan blijft in de vooruitblik): vaste lasten 2.811, potjes 2.284, vrij -1.745
     (de lease zat al in het potjesbudget van Vervoer, EUR 1.100: hij gaat van het variabele naar het vaste deel; EUR 1 is Travelcard, gestopt).
     Na v546c (jouw correctie gaat voor in de lopende periode): de EUR 1 van Travelcard blijft in het restant van Vervoer (onder de drempel van
     blok 1, dus geen correctie), vaste lasten 2.812, totaal 5.096, vrij -1.746. */
  expect(R.pb).toEqual(['2026-12-24', '2027-01-24']);
  expect([R.huur, R.losHuur, R.vlSom]).toEqual([1666, 0, 0]);
  /* v553a (deel 3): was 2.812 en 2.284. Klarna (EUR 44) is geen vaste last meer (alleen de aankoop uit een doel maakte er een post van). Hij komt NIET als
     verwachting in de potjes: het potjesbudget dat jij instelde blijft gelijk en is alleen niet meer voor EUR 44 gereserveerd als vast deel. Daarom
     vast -44, potjes +44, en het totaal en vrij blijven staan. */
  expect([R.vast, R.potjes, R.contant, R.totaal]).toEqual([2768, 2328, 400, 5096]);
  expect(R.vrij).toBe(-1746);
  expect([R.huurBud, R.huurEind]).toEqual([1666, 1666]);
});

/* v546b (punt 3): de lease van Hiltermann van 11 dec staat niet in deze back-up. Op 24 dec is hij verlopen; tot v546b viel daardoor ook de
   termijn van 11 jan uit de vooruitblik (Vervoer vast EUR 215, de vaste lasten 2.274). Nu blijft hij: in de lijst vaste lasten van de periode
   (11 jan, EUR 537), in het vaste deel van Vervoer (752 = 537 + 215) en in wat nog komt. postTelt() blijft verlopen: Let op vraagt er nog naar. */
test('punt 3 (v546b) · klok 24 dec: de lease van Hiltermann van 11 jan blijft in de vaste lasten, ook al is die van 11 dec niet gezien', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-24');
  const R = await page.evaluate(() => { const T = periodeTegelData(), PB = periodeBudget(), k = 'ONTVANGSTEN HILTERMA';
    return { st: postStatus(k).status, telt: postTelt(k), vl: (T.vastLijst || []).filter((x) => /hilter/i.test(x.naam || '')).map((x) => [x.datum, x.bedrag]),
      vervoer: PB.vastDeel.vervoer, inVoorstel: rekVoorstel().vastAlle.some((x) => x.key === k), vastNog: T.vastNog }; });
  console.log('V546B 3 ' + JSON.stringify(R));
  expect([R.st, R.telt]).toEqual(['verlopen', false]);
  expect(R.vl).toEqual([['2027-01-11', 537]]);
  expect([R.vervoer, R.inVoorstel], 'v546c: 537 + 215 + EUR 1 van Travelcard (gestopt, in de lopende periode blijft het restant)').toEqual([753, true]);
});

test('punt 81 · klok 11 dec: deze periode blijft Huur EUR 71, want Shurgard is op 1 dec betaald', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-11');
  const R = await page.evaluate(() => { const PB = periodeBudgetKern(), S0 = periodeBudgetOpStart(PB.start), AE = vastEindCat(rekVoorstel(), PB.start, PB.eind);
    return [PB.start, PB.vastDeel.huur, S0 && S0.vastDeel.huur, (AE.gestoptLoopt || {}).huur || 0]; });
  /* v546b: ook de vastlegging op de periodestart (zonder de betaling van 1 dec) houdt Huur 71: Shurgard loopt nog (gestoptLoopt) */
  expect(R).toEqual(['2026-11-24', 71, 71, 77]);
});

test('punt 83 · 11 dec: de huur in Verwacht vanaf een datum toont "t/m 1 jan 2029"; een datum in dit jaar blijft zonder jaartal', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-11');
  const t = await page.evaluate(() => vvSectie().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  console.log('V546 83 ' + t);
  expect(t).toContain('Huur €1.666 per maand · schatting · van Betaalrekening · vanaf 25 dec t/m 1 jan 2029 · volgende 25 dec');
  expect(t).toContain('vanaf 31 dec t/m 26 feb 2027');
});
