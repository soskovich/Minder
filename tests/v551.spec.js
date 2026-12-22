/* v551 deel 1: Kiezen noemt geen oud bedrag. Het voorstel "Zo verdeel je je salaris" in Kiezen, Al gekozen en de afspraaktekst lezen dezelfde
   bron als de kaart (salAfspraakBedragen: per rekening wat je overmaakt, de reserveringen, en "uit spaargeld" of "opzij"). Tot v551 noemde Kiezen
   per rekening "laten staan" (r.laten) en P.opzij, de som van voor v550 (gemeten door de gebruiker op de back-up van 17 dec: "opzij -€2.743" naast
   "Uit je spaargeld nodig: €1.794" op de kaart).
   Standen: tests/v523-stand.js (GECONSTRUEERD, 17 dec, tekort zoals v550) en tests/v432-stand.js (de oorzaak "salaris opgedeeld" in Kiezen). */
const { test, expect } = require('./klok');
const S = require('./v523-stand');
const S432 = require('./v432-stand');
const A = { MAIN: S.MAIN, BET: S.BET, LEEF: S.LEEF, SPAAR: S.SPAAR };
const e0 = (v) => '€' + Math.round(v).toLocaleString('nl-NL');

async function stand(page, o) {
  await S.boot(page, { dag: o.dag || '2026-12-17' });
  await page.evaluate(({ MAIN, BET, LEEF, SPAAR, o }) => {
    /* v551y-3: november afgesloten (de afspraak overgemaakt op 26 nov en de periode bevestigd), anders gaat de salarisverdeling op 17 dec nog over
       het novembersalaris, waarvan de overboekingen in de stand van v523 nooit gezien worden (zie v550) */
    const add = (acc, d, a, n) => { const t = { id: 'v551' + acc.slice(-4) + d + Math.round(Math.abs(a) * 100) + (a < 0 ? 'u' : 'i'), date: d, amount: a, acc, name: n, desc: n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'intern'; };
    for (const [acc, b] of [[BET, 1600], [LEEF, 1700], [SPAAR, 1766]]) { add(MAIN, '2026-11-26', -b, 'Eigen overboeking'); add(acc, '2026-11-26', b, 'Eigen overboeking'); }
    TX.sort((x, y) => x.date.localeCompare(y.date)); SET.periodeBevestigd = Object.assign({}, SET.periodeBevestigd, { '2026-11': true }); buildAccMeta();
    if (o.tekort) SET.manualBal = Object.assign({}, SET.manualBal, { [MAIN]: 0, [BET]: -3000, [LEEF]: -1000 });
    if (o.res) SET.reserveringen = (SET.reserveringen || []).concat(o.res);
    save(); window._rekV = null; try { runMemoVergeten(); } catch (_) {} window._gripCyc = null; render();
  }, Object.assign({ o }, A));
}
/* de vier lezers naast elkaar: het voorstel (de korte vorm die Kiezen leest), de kaart, het Gevolg in het sheet, en het getal zelf */
const vier = (page) => page.evaluate(() => {
  const P = rekVoorstel(), Av = salAfspraakBedragen(P, {}), kort = salVoorstelKort(P), D = salKaartData(P);
  openSalVerdeling('salverdeling'); const g = document.querySelector('#salVerdeling [data-salvgevolgopzij]'); const sheet = g ? +g.dataset.salvgevolgopzij : null; closeSheet();
  return { Z: Math.round(Av.opzij), res: Math.round(Av.res), kort, kaart: D.opzijMinder, sheet, B: Object.fromEntries(P.rek.map((r) => [r.naam, Math.round(+Av.B[r.acc] || 0)])) };
});
const post = { id: 'rnot', naam: 'Notaris', bedrag: 1400, vervalmaand: '2027-01', dag: 25, intervalM: 0 };

test.describe('v551 deel 1 · Kiezen leest de bron van de kaart', () => {
  for (const uitSal of [false, true]) {
    test(`a. voorstel = kaart = sheet, bij een tekort, "uit het salaris van die maand" ${uitSal ? 'aan' : 'uit'}`, async ({ page }) => {
      await stand(page, { tekort: true, res: [Object.assign({}, post, uitSal ? { uitSalaris: true } : {})] });
      const r = await vier(page);
      expect(await page.evaluate(() => salNaBinnenGeldt()), 'invoer: november is afgesloten').toBe(false);
      expect(r.Z, 'invoer: er is een tekort').toBeLessThan(0);
      expect(r.kaart).toBe(r.Z); expect(r.sheet).toBe(r.Z);
      expect(r.kort.endsWith(`uit spaargeld ${e0(-r.Z)}`)).toBe(true);
      expect(r.kort).not.toMatch(/-€|−€/);
      for (const [naam, b] of Object.entries(r.B)) if (b > 0) expect(r.kort).toContain(`${naam} ${e0(b)}`);
      if (r.res > 0) expect(r.kort).toContain(`Reserveringen ${e0(r.res)}`);
    });
  }
  test('a2. de keuze "uit het salaris van die maand" verschuift het voorstel en de kaart samen', async ({ page }) => {
    await stand(page, { tekort: true, res: [post] });
    const uit = await vier(page);
    await stand(page, { tekort: true, res: [Object.assign({}, post, { uitSalaris: true })] });
    const aan = await vier(page);
    expect(aan.Z, 'invoer: de keuze verandert het getal').not.toBe(uit.Z);
    expect(aan.kaart).toBe(aan.Z);
    expect(aan.kort).toContain(aan.Z < 0 ? `uit spaargeld ${e0(-aan.Z)}` : `opzij ${e0(aan.Z)}`);
  });
  test('a3. de Terugblik (moment 2) noemt hetzelfde bedrag als het voorstel', async ({ page }) => {
    for (const tekort of [true, false]) {
      await stand(page, { tekort, dag: '2026-12-23' });
      const r = await page.evaluate(() => { const M = salMoment2(), P = rekVoorstel(), Z = Math.round(salAfspraakBedragen(P, {}).opzij); return { Z, volg: M ? M.opzijVolg : null, kort: salVoorstelKort(P) }; });
      expect(r.volg).toBe(r.Z);
      expect(r.kort).toContain(r.Z < 0 ? `uit spaargeld ${e0(-r.Z)}` : `opzij ${e0(r.Z)}`);
    }
  });
  test('b. Kiezen: de reden van "Zo verdeel je je salaris" is de korte vorm van de kaart, niet "laten staan" en P.opzij', async ({ page }) => {
    await S432.boot(page);
    const r = await page.evaluate(() => { go('maand'); oorzaakKies('pat:spaargeld', 'opgedeeld'); oorzaakBevestig('pat:spaargeld');
      const k = gripCyclusLees().kies.find((x) => x.id === 'oorz:pat:spaargeld:salverdeling'); const P = rekVoorstel();
      return { reden: k ? k.reden : null, kort: salVoorstelKort(P), oud: P.rek.map((r) => `${r.naam} ${euro0(r.laten)}`).join(', ') + ', opzij ' + euro0(P.opzij), Z: Math.round(salAfspraakBedragen(P, {}).opzij), P0: Math.round(P.opzij) };
    });
    expect(r.reden).toBeTruthy();
    expect(r.Z, 'invoer: de bron van de kaart wijkt af van P.opzij, anders toetst dit niets').not.toBe(r.P0);
    expect(r.reden.endsWith(r.kort)).toBe(true);
    expect(r.reden).not.toContain(r.oud);
    expect(r.reden).not.toMatch(/opzij -€|opzij −€/);
  });
  test('c. Al gekozen: een afspraak met een tekort heet "uit spaargeld", en de live vergelijking leest de bron van de kaart', async ({ page }) => {
    await S432.boot(page);
    const r = await page.evaluate(() => { go('maand'); oorzaakKies('pat:spaargeld', 'opgedeeld'); oorzaakBevestig('pat:spaargeld'); openSalVerdeling('pat:spaargeld');
      salVerdelingZet('pat:spaargeld'); SET.salVerdeling.opzij = -2743; save(); window._gripCyc = null; window._gripTab = 'kiezen'; renderMaand();
      const row = document.querySelector('[data-salvgekozen]'), afw = document.querySelector('[data-salvafwijk]');
      return { txt: row ? row.textContent : '', live: afw ? +afw.dataset.salvafwijklive : null, Z: Math.round(salAfspraakBedragen(rekVoorstel(), {}).opzij), wat: (SET.afspraken || []).filter((a) => a.oorzaak === 'salverdeling').map((a) => a.wat) };
    });
    expect(r.txt).toContain('uit spaargeld €2.743');
    expect(r.txt).not.toMatch(/opzij -€/);
    expect(r.live).toBe(r.Z);
    for (const w of r.wat) expect(w).not.toMatch(/opzij -€/);
  });
  test('d. een oude afspraaktekst met "opzij -€" leest na het laden als "uit spaargeld", het bedrag blijft', async ({ page }) => {
    await S432.boot(page, { set: { afspraken: [{ id: 'a1', soort: 'gedrag', oorzaak: 'salverdeling', key: 'oorz:x', cat: '', wat: 'Salarisrekening €100, Betaalrekening €3.900, Leefgeld €1.700, opzij -€2.743.', titel: 'Zo verdeel je je salaris', van: '2026-10', tot: '2026-10', op: '2026-10-16' }] } });
    /* de boot zet SET na het laden; daarom hier de migratie zelf, en apart dat load() hem aanroept */
    const w = await page.evaluate(() => { salAfspraakWat551(); return (SET.afspraken.find((a) => a.id === 'a1') || {}).wat; });
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
    expect(src).toMatch(/try\{ if\(salAfspraakWat551\(\)\) localStorage\.setItem\('minder_set'/);
    expect(w).toBe('Salarisrekening €100, Betaalrekening €3.900, Leefgeld €1.700, uit spaargeld €2.743.');
  });
});

/* v551 (deel 2, ronde 3): onder Open is de toelichting van "Zo verdeel je je salaris" EEN regel ("uit spaargeld €X · tik voor de bedragen");
   de bedragen per rekening staan na een tik in de sheet. De reden zelf (de korte vorm van de kaart) blijft in de cyclus en in de title. */
test('d. Open: de salaris-toelichting is een regel, de bedragen per rekening na een tik', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await S432.boot(page);
  const r = await page.evaluate(() => { go('maand'); oorzaakKies('pat:spaargeld', 'opgedeeld'); oorzaakBevestig('pat:spaargeld'); window._gripTab = 'kiezen'; renderMaand();
    const e = document.querySelector('#gripKiesOpen [data-kiessalkort]'); const Z = Math.round(salAfspraakBedragen(rekVoorstel(), {}).opzij);
    const k = gripCyclusLees().kies.find((x) => x.id === 'oorz:pat:spaargeld:salverdeling');
    return { tekst: e ? e.textContent : null, h: e ? Math.round(e.getBoundingClientRect().height) : null, title: e ? e.getAttribute('title') : '', Z, reden: k ? k.reden : '',
      rek: rekVoorstel().rek.map((x) => x.naam) }; });
  expect(r.tekst).toBe(`${r.Z < 0 ? 'uit spaargeld ' + e0(-r.Z) : 'opzij ' + e0(r.Z)} · tik voor de bedragen`);
  expect(r.h, 'EEN regel').toBeLessThanOrEqual(20);
  for (const n of r.rek) expect(r.tekst).not.toContain(n);
  expect(r.title).toBe(r.reden);
  await page.click('#gripKiesOpen [data-kiessalkort]');
  const s = await page.evaluate(() => ({ open: document.getElementById('sheetBg').classList.contains('show'), t: (document.getElementById('salVerdeling') || {}).textContent || '' }));
  expect(s.open).toBe(true);
  for (const n of r.rek) expect(s.t).toContain(n);
});
