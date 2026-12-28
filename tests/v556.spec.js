/* v556: de afsluit-pop-up gaat alleen over de laatst afgelopen eenheid (afsluitLaatste()), en blijft open tot je hem sluit.
   Stand: tests/v554-stand.js (GECONSTRUEERD, verzonnen namen), met een maandelijkse boeking terug tot apr 2025 zodat er twintig oude
   maanden zonder afsluiting zijn. Sabotages: tools/v556-sab.json. De echte service worker staat in v556-sw.spec.js. */
const { test, expect } = require('./klok');
const S = require('./v554-stand');
const { pinDatum } = require('./vaste-dag');
const P1 = 'P:2026-11-24';

/* laad de stand op een dag met een gegeven stand van de afsluitingen, en start de app daarna echt opnieuw */
async function start(page, dag, o) {
  o = o || {}; await page.setViewportSize({ width: 390, height: 844 });
  await S.laad(page, dag, null, 'dash');
  await page.evaluate((o) => {
    closeSheet();
    if (o.tot) TX = TX.filter((t) => t.date <= o.tot);
    if (o.oud) for (let i = 0; i < 9; i++) { const d = ymdVan(new Date(2025, 1 + i, 12, 12)), t = { id: '', date: d, amount: -20 - i, acc: OWN[0], name: 'Kiosk Oud', desc: 'BEA Kiosk Oud ' + i, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); }
    SET.maandAfsluiting = {}; for (const k of o.dicht || []) SET.maandAfsluiting[k] = { op: '2026-12-26' };
    delete SET.afsluitPopup; SET.maandGelezen = '2026-12-01'; save(); sessionStorage.clear();
  }, o);
  await herstart(page);
}
const herstart = async (page) => { await page.reload(); await page.waitForFunction(() => typeof TX !== 'undefined' && TX.length > 0); };
const stand = (page) => page.evaluate(() => { const a = document.getElementById('afsluitSheet'), z = document.getElementById('sheetBg');
  return { open: z.classList.contains('show') && !!a && a.getBoundingClientRect().height > 0, maand: a ? a.dataset.maand : null, laatste: afsluitMaand() }; });

test.describe('T1 · oude niet-afgesloten maanden zijn historie', () => {
  test('geen pop-up op drie opeenvolgende dagen, bij het starten en op Grip', async ({ page }) => {
    await start(page, '2026-12-28', { oud: true, dicht: ['2026-10', '2026-11', P1] });
    expect(await page.evaluate(() => afsluitMetBoekingen(afsluitEenheden()).length), 'de stand draagt twintig oude open maanden').toBeGreaterThanOrEqual(20);
    for (const dag of ['2026-12-28', '2026-12-29', '2026-12-30']) {
      await pinDatum(page, dag); await herstart(page);
      let s = await stand(page); expect(s, dag + ' start').toMatchObject({ open: false, laatste: null });
      await page.evaluate(() => go('maand')); s = await stand(page); expect(s.open, dag + ' Grip').toBe(false);
      expect(await page.evaluate(() => afsluitPopupMag())).toBe(false);
    }
  });
  test('ook een oudere eenheid binnen de 35 dagen krijgt geen pop-up als de laatste is afgesloten', async ({ page }) => {
    /* zonder dit geval vangt de grens van 35 dagen een terugval op: november (1-23) is op deze drie dagen 33 tot 35 dagen geleden */
    await start(page, '2026-12-26', { oud: true, dicht: ['2026-10', P1] });
    for (const dag of ['2026-12-26', '2026-12-27', '2026-12-28']) {
      await pinDatum(page, dag); await herstart(page);
      expect(await page.evaluate(() => { const L = afsluitEenheden(), U = L[L.length - 1]; return [U.key, salDagenTussen(U.eind, vandaagYMD()) <= 35]; })).toEqual(['2026-11', true]);
      expect(await stand(page), dag).toMatchObject({ open: false, laatste: null });
      await page.evaluate(() => go('maand')); expect((await stand(page)).open, dag + ' Grip').toBe(false);
    }
  });
  test('Terugblik toont ze als "niet afgesloten", zonder vraag, en een tik opent de eenheid', async ({ page }) => {
    await start(page, '2026-12-28', { oud: true, dicht: ['2026-10', '2026-11', P1] });
    const r = await page.evaluate(() => { go('maand'); gripKiesTab('terugblik'); const B = document.querySelector('[data-terugblik]'), L = [...B.querySelectorAll('[data-terugnietaf]')];
      return { vraag: !!B.querySelector('[data-terugafsluitvraag]'), n: L.length, keys: L.map((e) => e.dataset.terugnietaf), tekst: L.map((e) => e.textContent), kop: (B.querySelector('[data-terugnietafblok] div') || {}).textContent, log: logTijdlijnData().open }; });
    expect(r.vraag).toBe(false); expect(r.log).toBe(null);
    expect(r.n).toBeGreaterThanOrEqual(20); expect(r.keys).toContain('2026-07'); expect(r.keys).not.toContain(P1); expect(r.keys).not.toContain('2026-11');
    for (const t of r.tekst) expect(t).toMatch(/20\d\d.*niet afgesloten/);
    expect(r.kop).toBe('Niet afgesloten');   // geen telling
    await page.evaluate(() => document.querySelector('[data-terugnietaf="2026-07"]').click());
    expect(await stand(page)).toMatchObject({ open: true, maand: '2026-07' });
  });
});

test.describe('T2 · een pop-up voor de laatst afgelopen eenheid', () => {
  test('eind 5 dagen geleden: precies die periode, een keer per dag, en na afsluiten niet meer', async ({ page }) => {
    await start(page, '2026-12-28', { dicht: ['2026-11'] });
    expect(await page.evaluate(() => periodeVan('2026-11-24').eind)).toBe('2026-12-23');
    expect(await stand(page)).toMatchObject({ open: true, maand: P1 });
    await page.click('#afsluitSheet [data-afsluitlater]');
    await herstart(page); expect((await stand(page)).open, 'dezelfde dag niet nog een keer').toBe(false);
    await page.evaluate(() => go('maand')); expect((await stand(page)).open).toBe(false);
    await pinDatum(page, '2026-12-29'); await herstart(page);
    expect(await stand(page)).toMatchObject({ open: true, maand: P1 });
    await page.click('#afsluitSheet [data-afsluit="klaar"]');
    expect(await stand(page)).toMatchObject({ open: false, laatste: null });
    for (const dag of ['2026-12-30', '2026-12-31']) { await pinDatum(page, dag); await herstart(page); expect((await stand(page)).open, dag).toBe(false); }
  });
  test('eind 60 dagen geleden: geen pop-up en geen vraag', async ({ page }) => {
    /* historiePerioden() loopt altijd door tot vandaag, dus een laatste eenheid van 60 dagen geleden bestaat alleen als die lijst eerder
       stopt. De test maakt dat geval: de lijst eindigt bij november (1-23), 60 dagen voor 22 jan. */
    await start(page, '2027-01-20', {}); await pinDatum(page, '2027-01-22');
    const op = (dag) => page.evaluate((dag) => { closeSheet(); window._k0 = window._k0 || historiePeriodenKern; historiePeriodenKern = (tot) => window._k0(tot).filter((u) => u.soort === 'maand' && u.eind <= '2026-11-23'); _dataGen++; try { runMemoVergeten(); } catch (_) {}
      delete SET.afsluitPopup; save(); const L = afsluitEenheden(dag), U = L[L.length - 1];
      return { key: U.key, dagen: salDagenTussen(U.eind, vandaagYMD()), popup: afsluitPopupMisschien(), laatste: afsluitMaand(), vraag: !!terugAfsluitVraag() }; }, dag);
    expect(await op('2027-01-22')).toEqual({ key: '2026-11', dagen: 60, popup: false, laatste: null, vraag: false });
    await pinDatum(page, '2026-12-28'); expect(await op('2026-12-28'), 'de rand: 35 dagen wel').toEqual({ key: '2026-11', dagen: 35, popup: true, laatste: '2026-11', vraag: true });
    await pinDatum(page, '2026-12-29'); expect(await op('2026-12-29'), '36 dagen niet').toEqual({ key: '2026-11', dagen: 36, popup: false, laatste: null, vraag: false });
  });
  test('is de laatste eenheid leeg, dan nooit een oudere', async ({ page }) => {
    await start(page, '2026-12-28', { tot: '2026-11-23' });
    expect(['P:2026-11-24', null]).toContain(await page.evaluate(() => afsluitMaand()));
  });
  test('pop-up, logboek en de vraag op Terugblik lezen dezelfde eenheid', async ({ page }) => {
    await start(page, '2026-12-28', { dicht: ['2026-11'] });
    expect(await page.evaluate(() => [afsluitMaand(), logTijdlijnData().open, terugAfsluitVraag().key])).toEqual([P1, P1, P1]);
    await page.evaluate((k) => { SET.maandAfsluiting[k] = { op: '2026-12-28' }; save(); }, P1);
    expect(await page.evaluate(() => [afsluitMaand(), logTijdlijnData().open, terugAfsluitVraag()])).toEqual([null, null, null]);
  });
});

test.describe('T3 · hij blijft open tot je hem sluit', () => {
  test('na een sync, een render en drie seconden staat hij er nog', async ({ page }) => {
    await start(page, '2026-12-28', { dicht: ['2026-11'] });
    expect((await stand(page)).open).toBe(true);
    const bij = await page.evaluate(async () => {
      const a = OWN[0], n = TX.length; SET.psd2Accounts = { [a]: { uid: 'u1', hash: 'h1', label: 'Rekening', bank: 'N26', exp: '2027-06-01' } }; window.psd2Ready = () => true;
      window.psd2Api = async (p) => /balances/.test(p) ? { balances: [{ balance_type: 'XPCD', balance_amount: { amount: '100', currency: 'EUR' } }] }
        : { transactions: /PDNG/.test(p) ? [] : [{ credit_debit_indicator: 'DBIT', booking_date: '2026-12-27', transaction_amount: { amount: '12.30', currency: 'EUR' }, creditor: { name: 'Kiosk Nieuw' }, remittance_information: ['x'] }] };
      await psd2Refresh(true); render(); return TX.length - n; });
    expect(bij, 'de sync bracht een boeking binnen').toBe(1);
    await page.waitForTimeout(3000);
    expect(await stand(page)).toMatchObject({ open: true, maand: P1 });
    await page.evaluate(() => { go('ins'); go('maand'); });
    expect(await stand(page)).toMatchObject({ open: true, maand: P1 });
  });
  test('een herlaadbeurt (zoals de service worker doet) laat hem staan, op elk scherm; na sluiten niet', async ({ page }) => {
    for (const view of ['dash', 'maand']) {
      await start(page, '2026-12-28', { dicht: ['2026-11'] });
      await page.evaluate((v) => localStorage.setItem('minder_view', v), view);
      expect((await stand(page)).open).toBe(true);
      await herstart(page); expect(await stand(page), view).toMatchObject({ open: true, maand: P1 });
      await herstart(page); expect(await stand(page), view + ', tweede keer').toMatchObject({ open: true, maand: P1 });
      await page.click('#afsluitSheet [data-afsluitlater]');
      await herstart(page); expect((await stand(page)).open, view + ' na Later').toBe(false);
    }
  });
});
