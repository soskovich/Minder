/* v564: geen tekst in de kier onder de knop "Vraag", een minteken blijft bij zijn bedrag, en Terugblik toont elke afspraak een keer. Geen getal. */
const { test, expect } = require('./klok');
const S = require('./v540-stand');
const grip = (page, tab) => page.evaluate((tab) => { SET.theme = 'prive'; applyTheme(); closeSheet(); go('maand'); closeSheet(); gripKiesTab(tab); closeSheet(); }, tab);

for (const w of [360, 412]) test(`a · ${w}px: tussen de balk "Vraag" en de menubalk is geen kier`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 740 });
  await S.boot(page, {});
  for (const tab of ['begrijpen', 'terugblik']) {   // v565 en v568: op Kiezen en Zien staat de knop onder de inhoud (tests/v565.spec.js 10)
    await grip(page, tab);
    const r = await page.evaluate(() => { const b = document.getElementById('gripKoopbalk'), n = document.querySelector('.nav'), c = getComputedStyle(b, '::after'), B = b.getBoundingClientRect(), N = n.getBoundingClientRect();
      return { kier: N.top - B.bottom, na: parseFloat(c.height), kleur: c.backgroundColor, bg: getComputedStyle(document.documentElement).backgroundColor, boven: +getComputedStyle(n).zIndex > +getComputedStyle(b).zIndex, schaduw: getComputedStyle(n).boxShadow }; });
    expect(r.kier, tab).toBeGreaterThan(0);   // invoermeting: de kier die er was (72,5 px hoog, gerekend met 73)
    expect(r.na, tab).toBeGreaterThan(r.kier); expect(r.kleur, tab).toBe(r.bg); expect(r.boven, tab).toBe(true); expect(r.schaduw, tab).toBe('none');
  }
});

test('b · een minteken en zijn bedrag breken nooit uiteen, ook niet in later getekende tekst', async ({ page }) => {
  await S.boot(page, {});
  const r = await page.evaluate(async () => {
    const regels = (n, a, b) => { const g = document.createRange(); g.setStart(n, a); g.setEnd(n, b); return new Set([...g.getClientRects()].filter((x) => x.width).map((x) => Math.round(x.top))).size; };
    const uit = {};
    for (const t of ['-€12', '−€1.234,50', '+€12']) {
      const e = document.createElement('div'); e.style.cssText = 'width:1px'; e.innerHTML = `saldo ${t} eind`; document.body.append(e);
      const ruw = [...e.childNodes].find((n) => n.nodeType === 3 && n.data.includes('€')), i = ruw.data.indexOf(t), voor = regels(ruw, i, i + t.length);
      await new Promise((k) => setTimeout(k, 0));
      const s = e.querySelector('bedrag-heel'); uit[t] = { voor, na: regels(s.firstChild, 0, t.length), tekst: e.textContent }; e.remove();
    }
    const f = document.createElement('div'); f.style.cssText = 'display:flex;gap:20px'; f.innerHTML = 'over −€12 nu'; document.body.append(f); await new Promise((k) => setTimeout(k, 0));
    uit.flex = f.childNodes.length; uit.flexTekst = f.textContent; f.remove(); return uit;
  });
  for (const t of ['-€12', '−€1.234,50', '+€12']) { expect(r[t].voor, t).toBeGreaterThan(1); expect(r[t].na, t).toBe(1); expect(r[t].tekst).toBe(`saldo ${t} eind`); }
  expect(r.flex).toBe(1); expect(r.flexTekst).toBe('over −€12 nu');
});

for (const w of [360, 412]) test(`c · ${w}px: Terugblik toont een afspraak een keer, met een eigen veld en twee gelijke knoppen`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 });
  await S.boot(page, {});
  await page.evaluate(() => { const E = terugEenheden(), U = E.filter((u) => u.periode).pop(); SET.maandAfsluiting = SET.maandAfsluiting || {}; SET.maandAfsluiting[U.key] = { op: vandaagYMD(), punten: [], afspraken: [], open: [] };
    window.__k = [{ id: 'x1', klasse: 'regel', naam: 'Uit eten bij spanning: eerst tien minuten wachten', s: 'nee', gebeurde: 'Uit eten €208 van €180', waarom: 'boven je meetlat van €180' }, { id: 'x2', klasse: 'vanzelf', naam: 'Zorg: een afspraak', s: 'ok', gebeurde: 'Zorg €0 van €46', waarom: 'binnen je meetlat' }];
    const oud = terugKeuzes; terugKeuzes = (u, e) => (u.key === U.key ? window.__k.map((x) => ({ ...x })) : []); save(); });
  await grip(page, 'terugblik');
  await page.evaluate(() => document.querySelectorAll('[data-terugblik] details').forEach((d) => { d.open = true; }));
  const r = await page.evaluate(() => { const T = document.querySelector('[data-terugblik]'), tel = (t) => T.innerText.split(t).length - 1, d = T.querySelector('[data-terugrij="x1"]'), v = d.querySelector('[data-terugspeelveld]'), [a, b] = [...d.querySelectorAll('.terug-knoppen .btn')].map((x) => x.getBoundingClientRect()), c = getComputedStyle(v), kop = d.querySelector('summary .kz-een');
    return { namen: window.__k.map((k) => tel(k.naam)), meting: tel('€208 van'), speelde: d.innerText.split('Wat speelde er?').length - 1, kopPast: kop.scrollWidth <= kop.clientWidth, a: [a.width, a.height, a.top], b: [b.width, b.height, b.top], hoog: v.offsetHeight, rond: parseFloat(c.borderRadius), rand: c.borderTopStyle, letter: c.fontFamily === getComputedStyle(document.body).fontFamily, breed: T.scrollWidth <= T.clientWidth }; });
  expect(r.namen).toEqual([1, 1]); expect(r.meting).toBe(1); expect(r.speelde).toBe(1); expect(r.kopPast).toBe(true);
  expect(r.a).toEqual(r.b); expect(r.a[1]).toBeGreaterThanOrEqual(44);
  expect(r.hoog).toBeGreaterThanOrEqual(44); expect(r.rond).toBe(12); expect(r.rand).toBe('solid'); expect(r.letter).toBe(true); expect(r.breed).toBe(true);
  /* bewaren werkt, en het antwoord staat er daarna */
  await page.locator('[data-terugspeelveld="x1"]').fill('drukke week'); await page.locator('[data-terugrij="x1"] .terug-knoppen .btn').first().click();
  expect(await page.evaluate(() => SET.terugSpeelde.x1.tekst)).toBe('drukke week');
  await expect(page.locator('[data-terugrij="x1"] [data-terugspeeldeantw]')).toContainText('drukke week');
});
