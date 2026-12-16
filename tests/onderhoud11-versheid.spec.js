/* onderhoud 11 (punt 88): BIJ EEN OUDE SYNC IS DE WAARSCHUWING EEN REGEL BOVENAAN HOME, EN HOME PAST OP 390 x 844.
 * Bij een sync van dagen oud stonden "Je data is N dagen oud" (renderReminder) en de kaart "niet bijgewerkt sinds ..." (homeRekKaart)
 * samen bovenaan, en Home liep tot 846 px tegen de onderbalk op 772 (v549c, de gepinde dagen). Nu is het een regel in de warn-vorm
 * ("Niet bijgewerkt sinds 11 dec · 8 dagen ›"); een tik opent de sheet met beide blokken ongewijzigd (de zin, Vernieuwen, elke rekening
 * met waarom, Opnieuw koppelen). GECONSTRUEERDE fixture: twee gekoppelde rekeningen, laatste geslaagde sync en laatste boeking 11 dec.
 * Gemeten voor de ronde: Home 818 px (15 dec) en 889 px (19 en 23 dec) tegen 772; erna 695 px. De fit op de echte back-up van 15 dec staat
 * in v549b-fit.spec.js (gepind op 19 en 23 dec). */
const { test, expect } = require('./klok');
const H = require('./v549-helpers');

const N26 = 'DE89370400440532013000', ABN = '521200806';
function seed() {
  const tx = []; const P = (d, a, n, acc) => tx.push({ id: 's' + tx.length, date: d, amount: a, acc: acc || N26, src: 'psd2', name: n, desc: n + ' PMNT', bankRef: '', typ: '', ref: '', accName: '', refNums: [] });
  for (const m of ['06', '07', '08', '09', '10', '11', '12']) { P(`2026-${m}-01`, 3000, 'Werkgever Bv'); for (let d = 2; d <= 27; d += 2) P(`2026-${m}-${String(d).padStart(2, '0')}`, -20, 'Albert Heijn'); P(`2026-${m}-05`, -40, 'Jumbo', ABN); }
  P('2026-12-11', -15, 'Bakker');   // de laatste boeking op de dag van de laatste geslaagde sync
  const ps = { [N26]: { uid: 'u1', iban: N26, label: 'Main ··3000', bank: 'N26', exp: '2027-03-03' }, [ABN]: { uid: 'u2', iban: 'NL00ABNA0' + ABN, label: 'Betaalrekening', bank: 'ABN AMRO', exp: '2027-03-08' } };
  const t = Date.parse('2026-12-11T08:00:00Z');
  return { tx: tx.filter((x) => x.date <= '2026-12-11'), own: [N26, ABN], accmeta: { [N26]: { balance: 1000, date: '2026-12-11', bank: 'N26' }, [ABN]: { balance: 500, date: '2026-12-11', bank: 'ABN AMRO' } },
    set: { psd2Accounts: ps, psd2Diag: { [N26]: { balGeland: true, txFout: '', _op: t, _veldOp: { balGeland: t } }, [ABN]: { balGeland: true, txFout: '', _op: t, _veldOp: { balGeland: t } } }, syncGelukt: { [N26]: t, [ABN]: t },
      psd2LastSync: 4102444800000, psd2Url: 'https://x.test', psd2Token: 't', limit: 70, budgets: { boodschappen: 400, vervoer: 100 } }, plan: {}, ovr: {} };
}
/* Grip doet hier niet mee: op deze kale stand (zonder plan, reserveringen of salarisverdeling) loopt Grip 13 px door, met of zonder
   deze ronde (de waarschuwing staat niet op Grip). De fit van Grip op de echte back-up toetst v549b-fit.spec.js. */
const PAG = { dash: 'Home', ins: 'Inzichten', vooruit: 'Plan' };
const regel = (page) => page.evaluate(() => { const e = document.querySelector('#s-dash [data-homeversheid]'); if (!e) return null; const r = e.getBoundingClientRect();
  return { tekst: e.innerText.replace(/\s+/g, ' ').trim(), dagen: e.dataset.dagen, eerste: document.getElementById('s-dash').firstElementChild === e, top: Math.round(r.top), h: Math.round(r.height),
    kleur: getComputedStyle(e, '::before').backgroundColor, warn: e.classList.contains('warn'), dicht: !!e.closest('details') }; });

for (const [dag, dagen] of [['2026-12-15', 4], ['2026-12-19', 8], ['2026-12-23', 12]]) {
  test(`${dag}: Home, Inzichten en Plan passen op 390 x 844, en de regel noemt ${dagen} dagen`, async ({ page }) => {
    await H.laad(page, seed(), 390, 844, null, dag);
    const fout = [];
    for (const s of Object.keys(PAG)) { await H.naar(page, s); const r = await H.pas(page, s);
      if (r.bodem > r.grens) fout.push(`${PAG[s]}: onderkant ${r.bodem} onder ${r.grens}`); if (r.scrollH > r.clientH) fout.push(`${PAG[s]}: scrollHeight ${r.scrollH}`); }
    expect(fout).toEqual([]);
    await H.naar(page, 'dash');
    const R = await regel(page);
    expect(R).not.toBeNull();
    expect(R.tekst).toBe(`Niet bijgewerkt sinds 11 dec · ${dagen} dagen ›`);
    expect(R.dagen).toBe(String(dagen));
    expect(R.eerste).toBe(true);          // bovenaan
    expect(R.warn).toBe(true);            // eigen kleur
    expect(R.dicht).toBe(false);          // niet dichtgeklapt
    expect(R.h).toBeGreaterThan(30);
    expect(R.h).toBeLessThanOrEqual(48);  // een regel
    /* de losse blokken staan niet meer op Home */
    expect(await page.evaluate(() => document.querySelectorAll('#s-dash [data-homerekkaart]').length)).toBe(0);
  });
}

test('de tik opent de uitleg met alles wat de twee regels zeiden, en de knop om te koppelen', async ({ page }) => {
  await H.laad(page, seed(), 390, 844, null, '2026-12-23');
  await H.naar(page, 'dash');
  await page.click('[data-homeversheid]');
  const r = await page.evaluate(() => { const s = document.querySelector('#sheet [data-versheidsheet]'); return s ? { t: s.innerText.replace(/\s+/g, ' '), knop: !!s.querySelector('[data-opnieuwkoppelen]'),
    rek: [...s.querySelectorAll('[data-reknietactueel]')].length, open: document.getElementById('sheetBg').classList.contains('show') } : null; });
  expect(r).not.toBeNull();
  expect(r.open).toBe(true);
  expect(r.t).toContain('Je data is 12 dagen oud.');                    // renderReminder
  expect(r.t).toContain('Vernieuw je bankkoppeling voor een actueel beeld.');
  expect(r.t).toContain('Vernieuwen ›');
  expect(r.t).toContain('niet bijgewerkt sinds 11 dec');              // homeRekKaart, per rekening
  expect(r.t).toContain('langer dan 24 uur geen geslaagde sync');
  expect(r.rek).toBe(2);
  expect(r.knop).toBe(true);
});

test('actueel: geen regel, Home onveranderd', async ({ page }) => {
  const s = seed(); const t = Date.parse('2026-12-11T10:00:00Z'); s.set.syncGelukt = { [N26]: t, [ABN]: t };
  await H.laad(page, s, 390, 844, null, '2026-12-11');
  await H.naar(page, 'dash');
  expect(await regel(page)).toBeNull();
  await page.evaluate(() => openVersheid());
  expect(await page.evaluate(() => document.getElementById('sheetBg').classList.contains('show'))).toBe(false);
});
