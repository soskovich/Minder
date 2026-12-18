/* onderhoud 12b · punt 3: de kaartregel over opzij leest bij een tekort niet meer als "Opzij naar je spaarrekening €0" boven "Volgens Minder is er
   €1.044 uit je spaargeld nodig" (gemeten door de gebruiker op de back-up van 17 dec). Groot staat het bedrag van Minder (salVerdeelSaldo, de bron van
   v550), met het label naar de richting; je afspraak staat eronder als "je afspraak: €X · tik om aan te passen".
   Punt 2 (dezelfde bron in de Terugblik) toetst v501 a/a2; hier ook het woord in beide richtingen.
   Stand: tests/v523-stand.js (GECONSTRUEERD) op 17 dec, met de afspraak van 25 nov (opzij EUR 1.766). Tekort: saldi in de min zoals v550. */
const { test, expect } = require('./klok');
const S = require('./v523-stand');
const DAG = '2026-12-17';
const A = { MAIN: S.MAIN, BET: S.BET, LEEF: S.LEEF };

async function stand(page, tekort, opzijAfspraak, dag) {
  await S.boot(page, { dag: dag || DAG });
  await page.evaluate(({ MAIN, BET, LEEF, tekort, opzijAfspraak }) => {
    if (tekort) SET.manualBal = Object.assign({}, SET.manualBal, { [MAIN]: 0, [BET]: -3000, [LEEF]: -1000 });
    if (opzijAfspraak != null) SET.salVerdeling.opzij = opzijAfspraak;
    save(); window._rekV = null; try { runMemoVergeten(); } catch (_) {} window._gripCyc = null; render();
  }, Object.assign({ tekort, opzijAfspraak }, A));
}
const kaart = (page) => page.evaluate(() => {
  const P = rekVoorstel(), Z = Math.round(salAfspraakBedragen(P, {}).opzij);
  /* de opzij-regel zoals de kaart hem tekent (salKaartOpzijHtml leest salKaartData, dezelfde D als salVoorstelKaartHtml) */
  const box = document.createElement('div'); box.innerHTML = salKaartOpzijHtml(salKaartData(P)); document.body.appendChild(box);
  const t = (q) => ((box.querySelector(q) || {}).textContent || '').replace(/\s+/g, ' ').trim();
  const o = { Z, label: t('[data-salvopzijlabel]'), groot: t('[data-salvopzijbedrag]'), minderAttr: +box.querySelector('[data-salvopzijbedrag]').dataset.salvminderopzij,
    afspraak: t('[data-salvopzijafspraak]'), afsprAttr: +(box.querySelector('[data-salvopzijafspraak]') || { dataset: {} }).dataset.salvopzijafspraak,
    oud: /Volgens Minder|Opzij naar je spaarrekening/.test(box.textContent) && Z < 0, tik: (box.querySelector('[data-salvopzijafspraak]') || { getAttribute: () => '' }).getAttribute('onclick') || '' };
  box.remove(); return o; });
const e0 = (v) => '€' + Math.round(v).toLocaleString('nl-NL');

test.describe('onderhoud 12b', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });

  test('3a. bij een tekort: "Uit je spaargeld" met het bedrag van Minder groot, je afspraak van €0 eronder', async ({ page }) => {
    await stand(page, true, 0);
    const k = await kaart(page);
    expect(k.Z, 'invoer: er is een tekort').toBeLessThan(0);
    expect(k.label).toBe('Uit je spaargeld');
    expect(k.groot).toBe(e0(-k.Z)); expect(k.minderAttr).toBe(k.Z);
    expect(k.afsprAttr).toBe(0); expect(k.afspraak).toBe('je afspraak: €0 · tik om aan te passen');
    expect(k.tik).toContain('openSalVerdeling');
    expect(k.oud, 'geen tweede regel "Volgens Minder ..." meer').toBe(false);
    expect(k.groot).not.toMatch(/[−-]/);
  });

  test('3b. bij een overschot: "Opzij naar je spaarrekening" met het bedrag van Minder groot, je afspraak eronder', async ({ page }) => {
    await stand(page, false, null);
    const k = await kaart(page);
    expect(k.Z, 'invoer: er kan iets opzij').toBeGreaterThan(0);
    expect(k.label).toBe('Opzij naar je spaarrekening');
    expect(k.groot).toBe(e0(k.Z)); expect(k.minderAttr).toBe(k.Z);
    expect(k.afsprAttr).toBe(1766); expect(k.afspraak).toBe('je afspraak: €1.766 · tik om aan te passen');
    expect(k.Z, 'invoer: het bedrag van Minder wijkt af van de afspraak, anders toetst "groot is Minder" niets').not.toBe(1766);
  });

  test('2. de Terugblik draagt dezelfde woorden als de kaart, in beide richtingen, zonder minteken voor een woord', async ({ page }) => {
    for (const tekort of [true, false]) {
      await stand(page, tekort, null, '2026-12-23');   // moment 2: de laatste dag van de periode van de afspraak
      const r = await page.evaluate(() => { const M = salMoment2(); const Z = Math.round(salAfspraakBedragen(rekVoorstel(), {}).opzij);
        return { Z, volg: M ? M.opzijVolg : null, regel: salOpzijRegelTekst(Z) }; });
      expect(r.Z < 0, 'invoer: de richting van deze stand').toBe(tekort);
      expect(r.volg, 'moment 2 leest de bron van de kaart').toBe(r.Z);
      expect(r.regel).toBe(tekort ? 'Uit je spaargeld nodig: ' + e0(-r.Z) : 'Opzij naar je spaarrekening: ' + e0(r.Z));
    }
  });
});
