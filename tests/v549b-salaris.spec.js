/* v549b (punt 1) · DE SALARISKAARTEN OP ZIEN ZIJN EEN REGEL MET DE KERN; een tik klapt de hele kaart open, en alles wat er stond staat in de
   geopende kaart (de inhoud staat altijd in de DOM). Stand: tests/v523-stand.js (GECONSTRUEERD), met de boekingen van v525 erbij. */
const { test, expect } = require('./klok');
const S = require('./v523-stand');
const A = { MAIN: S.MAIN, BET: S.BET, LEEF: S.LEEF, SPAAR: S.SPAAR, RES: S.RES };
const zet = (page, o) => page.evaluate(({ A, o }) => {
  const { MAIN } = A;
  const add = (acc, d, a, n) => { const t = { id: 'v549b' + acc.slice(-4) + d + n.replace(/\W/g, '') + Math.round(Math.abs(a) * 100), date: d, amount: a, acc, name: n, desc: 'OVERBOEKING ' + n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'intern'; return t; };
  for (const x of (o.in || [])) { add(MAIN, x.d, -x.b, 'Naar ' + x.n); add(A[x.acc], x.d, x.b, x.n); }
  if (o.rek) SET.salVerdeling = Object.assign({}, SET.salVerdeling, { rek: Object.fromEntries(Object.entries(o.rek).map(([k, v]) => [A[k], v])) });
  if (o.main != null) SET.manualBal = Object.assign({}, SET.manualBal, { [MAIN]: o.main });
  if (o.bevestig) { SET.periodeBevestigd = Object.assign({}, SET.periodeBevestigd, { [o.bevestig]: { op: vandaagYMD() } }); }
  TX.sort((a, b) => a.date.localeCompare(b.date)); save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._salTek = null; window._salk = {};
}, { A, o });
const lees = (page, sel) => page.evaluate((sel) => { go('maand'); gripKiesTab('zien'); try { closeSheet(); } catch (_) {}
  const k = document.querySelector(sel); if (!k) return null; const d = k.querySelector('details');
  return { open: !!(d && d.open), kop: (k.querySelector('summary') || {}).textContent || '', zicht: k.innerText, dom: k.textContent, h: k.offsetHeight }; }, sel);

test.describe('v549b · salariskaarten op Zien', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });

  test('a: "Salaris binnen" is dicht een regel met wat er nog verwacht wordt; open staat alles van de kaart', async ({ page }) => {
    await S.boot(page, { dag: '2026-11-26' });
    await zet(page, { main: 11, rek: { MAIN: 0, BET: 1750, LEEF: 1715 }, in: [{ acc: 'BET', d: '2026-11-25', b: 1500, n: 'Betaalrekening' }, { acc: 'LEEF', d: '2026-11-25', b: 1500, n: 'Income Sorter' }, { acc: 'LEEF', d: '2026-11-26', b: 220, n: 'From Main to Leefgeld' }, { acc: 'SPAAR', d: '2026-11-25', b: 2500, n: 'Spaarrekening' }] });
    const r = await lees(page, '[data-salvmelding]');
    expect(r).not.toBeNull();
    expect(r.open).toBe(false);
    expect(r.kop).toMatch(/^Salaris binnen · 25 nov · (nog verwacht €[\d.]+|overboekingen binnen)/);
    /* dicht: de rijen staan niet in beeld, wel in de DOM */
    expect(r.zicht).not.toContain('afspraak €1.750');
    for (const t of ['afspraak €1.750', 'afspraak €1.766', 'Minder verplaatst niets', 'Betaalrekening', 'Leefgeld', 'Opzij']) expect(r.dom).toContain(t);
    expect(r.h).toBeLessThan(70);
    await page.locator('[data-salvmelding] summary').click();
    const o = await page.evaluate(() => { const k = document.querySelector('[data-salvmelding]'); return { open: k.querySelector('details').open, zicht: k.innerText }; });
    expect(o.open).toBe(true);
    for (const t of ['afspraak €1.750', 'afspraak €1.766', 'Minder verplaatst niets']) expect(o.zicht).toContain(t);
  });

  test('b: "Je salarisverdeling" is dicht een regel met de rekeningen die te weinig krijgen; open staat het oordeel en elke rij', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-18' });
    await zet(page, { bevestig: '2026-11', rek: { MAIN: 150, BET: 500, LEEF: 1700 }, in: [{ acc: 'BET', d: '2026-11-25', b: 500, n: 'Betaalrekening' }, { acc: 'LEEF', d: '2026-11-25', b: 1700, n: 'Leefgeld' }, { acc: 'SPAAR', d: '2026-11-25', b: 1766, n: 'Spaarrekening' }] });
    const r = await lees(page, '#salVoorstelKaart');
    expect(r).not.toBeNull();
    expect(r.open).toBe(false);
    expect(r.kop).toMatch(/^Je salarisverdeling · 24 dec – 24 jan · te weinig: Betaalrekening, Reserveringen/);
    expect(r.zicht).not.toContain('De rest is gedekt');
    for (const t of ['Te weinig: Betaalrekening', 'De rest is gedekt', 'Opzij naar je spaarrekening', 'Zo is het gerekend']) expect(r.dom).toContain(t);
    expect(r.h).toBeLessThan(80);
    await page.locator('#salVoorstelKaart summary').click();
    const o = await page.evaluate(() => { const k = document.getElementById('salVoorstelKaart'); return { open: k.querySelector('details').open, zicht: k.innerText, h: k.offsetHeight }; });
    expect(o.open).toBe(true);
    for (const t of ['Te weinig: Betaalrekening', 'De rest is gedekt', 'Opzij naar je spaarrekening']) expect(o.zicht).toContain(t);
    expect(o.h).toBeGreaterThan(r.h + 200);
  });
});
