/* v549 · MINDER COMPACT (foutenlijst 87). Op je eigen back-up van 15 dec, klok 15 dec, 390 x 844. Zonder MINDER_EXPORT_15DEC skipt de spec.
 * De back-up staat nooit in de repo.
 *   MINDER_EXPORT_15DEC=<pad> TZ=Europe/Amsterdam npx playwright test tests/v549.spec.js --reporter=line
 * De getallen per pagina zijn GEMETEN op main 68e60c7 met dezelfde back-up en dezelfde klok (deel 0, tests/wip/v549-meet.spec.js); de enige
 * bewuste wijziging is Uit inkomen op Inzichten (punt 2: EUR 2.647 werd EUR 2.646, de waarde van Grip). */
const { test, expect } = require('./klok');
const H = require('./v549-helpers');

/* elk getal dat op 68e60c7 op de pagina stond, en dat na de ronde nog in de DOM staat (zichtbaar of in een dichte sectie) */
const GETALLEN = {
  dash: ['€4.212', '€737', '-€8,98', '-€23,41', '-€537,33', '-€15,00', '-€26,99'],
  ins: ['€1.645', '€824', '€760', '€64', '€125', '€199', '€1.001', '€40', '€4.949', '51%', '65%', '+€311', '€2.302', '60%', '€5.727', '€5.216', '€412', '€99', '€2.646'],
  vooruit: ['€7.891', '38%', '0%', '10%', '52%', '€2.966', '€5.766', '€1.607', '€1.630', '€42', '€1.500', '€3.063', '€36', '€784', '€3.086', '€2.245', '€4.099', '€200', '€400'],
  maand: ['+€440', '€2.800', '€181', '+€23', '−€204', '€2.646', '€3.423', '€3.604', '€105', '€94', '€69', '€381', '€488', '€358', '€63', '€54', '€40', '€26', '€19', '€51', '€22'],
};
const PAG = ['dash', 'ins', 'vooruit', 'maand'];

test.describe('v549', () => {
  test.beforeEach(({}, ti) => { if (!H.lees()) ti.skip(); });

  test('a · elke pagina past op 390 x 844 boven de onderbalk (op Grip boven de koopbalk), met alle secties zoals standaard', async ({ page }) => {
    test.setTimeout(120000);
    await H.laad(page, H.lees());
    for (const s of PAG) { await H.naar(page, s); const r = await H.pas(page, s);
      console.log('V549 pas', s, JSON.stringify(r));
      expect(r.bodem, s).toBeLessThanOrEqual(r.grens);
      expect(r.scrollH, s).toBeLessThanOrEqual(r.clientH); }
  });

  test('b · elk getal van 68e60c7 staat nog in de DOM van zijn pagina', async ({ page }) => {
    test.setTimeout(120000);
    await H.laad(page, H.lees());
    for (const s of PAG) { await H.naar(page, s);
      const t = await page.evaluate((s) => document.getElementById('s-' + s).textContent.replace(/\s+/g, ' '), s);
      for (const g of GETALLEN[s]) expect(t, `${s} ${g}`).toContain(g); }
  });

  test('c · Wat nu opvalt: hooguit drie meldingen zichtbaar, "nog N" klopt en noemt de rest', async ({ page }) => {
    await H.laad(page, H.lees()); await H.naar(page, 'maand');
    const r = await page.evaluate(() => { const k = document.getElementById('gripOpvalt'), alle = [...k.querySelectorAll('[data-opvalt]')];
      const zicht = alle.filter((e) => { const d = e.closest('details'); return !(d && !d.open) && e.getBoundingClientRect().height > 0; });
      const nog = k.querySelector('[data-opvaltnog]');
      return { n: +k.dataset.opvaltn, alle: alle.length, zicht: zicht.length, nog: nog ? +nog.dataset.opvaltnog : 0, namen: nog ? nog.querySelector('[data-opvaltnamen]').textContent : '',
        verborgenNamen: alle.filter((e) => !zicht.includes(e)).map((e) => e.querySelector('span span').textContent) }; });
    expect(r.n).toBe(6); expect(r.alle).toBe(6);
    expect(r.zicht).toBe(3);
    expect(r.nog).toBe(r.n - 3);
    for (const nm of r.verborgenNamen) expect(r.namen).toContain(nm);
  });

  for (const w of [360, 390]) test(`d · ${w}px: geen bedrag breekt over twee regels`, async ({ page }) => {
    test.setTimeout(120000);
    await H.laad(page, H.lees(), w);
    for (const s of PAG) { await H.naar(page, s); expect(await H.breuken(page, s), s).toEqual([]); }
  });

  test('e · open of dicht blijft bewaard na herladen, en de standaard is dicht', async ({ page }) => {
    await H.laad(page, H.lees()); await H.naar(page, 'ins');
    const st = () => page.evaluate(() => ({ ink: document.getElementById('insInkomen').open, eruit: !!document.querySelector('#insEruit [data-eruitvak="uitinkomen"]') }));
    expect(await st()).toEqual({ ink: false, eruit: true });   // Uitgegeven staat open met de twee vakken, Binnen deze periode is dicht
    await page.locator('#insInkomen summary').click();
    expect((await st()).ink).toBe(true);
    await page.reload(); await page.waitForTimeout(300); await H.naar(page, 'ins');
    expect((await st()).ink).toBe(true);
    await page.locator('#insInkomen summary').click(); await page.reload(); await page.waitForTimeout(300); await H.naar(page, 'ins');
    expect((await st()).ink).toBe(false);
  });

  test('f · standaard dicht: Binnen deze periode, Deze periode ingelegd, nog N bij Wat nu opvalt', async ({ page }) => {
    await H.laad(page, H.lees());
    const open = async (s, sel) => { await H.naar(page, s); return page.evaluate((sel) => { const e = document.querySelector(sel); return e ? e.open : null; }, sel); };
    expect(await open('ins', '#insInkomen')).toBe(false);
    expect(await open('vooruit', '[data-vak="planingelegd"]')).toBe(false);
    expect(await open('maand', '[data-vak="opvaltnog"]')).toBe(false);
  });

  test('g · het icoon van Grip in de onderbalk is een stuur', async ({ page }) => {
    await H.laad(page, H.lees());
    const r = await page.evaluate(() => { const svg = document.querySelector('.nav a[data-go="maand"] svg'); return { icoon: svg.dataset.icoon, cirkels: svg.querySelectorAll('circle').length, rect: svg.querySelectorAll('rect').length }; });
    expect(r).toEqual({ icoon: 'stuur', cirkels: 2, rect: 0 });
  });

  test('h · Uit inkomen op Inzichten is hetzelfde bedrag als "uit" op Grip (punt 2: een keer afgerond, v271)', async ({ page }) => {
    await H.laad(page, H.lees());
    await H.naar(page, 'ins'); const ins = await page.evaluate(() => +document.querySelector('[data-eruitvak="uitinkomen"]').dataset.eruitvakbedrag);
    await H.naar(page, 'maand'); const grip = await page.evaluate(() => Math.round(+document.getElementById('gripBudgetBalk').dataset.bbuit));
    expect([ins, grip]).toEqual([2646, 2646]);
  });

  test('i · Plan en Grip geven per laag dezelfde status (de inleg van deze periode); Reserveren is op plan', async ({ page }) => {
    await H.laad(page, H.lees()); await H.naar(page, 'vooruit');
    const r = await page.evaluate(() => { const plan = Object.fromEntries([...document.querySelectorAll('#planLagenKaart [data-laagstatus]')].map((e) => [e.closest('[data-laag]').dataset.laag, e.dataset.laagstatus]));
      const G = lagenGripData(); const grip = Object.fromEntries(G.lagen.map((l) => [l.k, l.opPlan ? 'op plan' : l.stand === 'nognie' ? 'nog niet' : 'achter']));
      return { plan, grip, opplan: G.opPlan, n: G.n }; });
    for (const k of Object.keys(r.grip)) expect(r.plan[k], k).toBe(r.grip[k]);
    expect(r.plan.reserveren).toBe('op plan');
    expect(r.opplan).toBe(r.n);   // de tegel Lagen zegt 3/3 op plan
  });

  test('j · de saldobalk op Home telt in centen op tot het bankdeel van het totaal', async ({ page }) => {
    await H.laad(page, H.lees());
    const r = await page.evaluate(() => { const V = saldoVerdeling(); return { som: Math.round((V.betaal + V.spaar + V.reserveren) * 100) / 100, bank: Math.round((totalBalance().sum - (totalBalance().contant || 0)) * 100) / 100,
      leg: [...document.querySelectorAll('[data-saldoleg]')].map((e) => e.dataset.saldoleg) }; });
    expect(r.som).toBe(r.bank);
    expect(r.leg).toEqual(['betaal', 'spaar', 'reserveren']);
  });
});
