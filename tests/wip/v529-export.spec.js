/* v529 OP JOUW EXPORT (de back-up staat niet in de repo, dus dit draait alleen bij jou):
     MINDER_EXPORT=<pad naar je back-up van 29 nov> WIP=1 TZ=Europe/Amsterdam npx playwright test tests/wip/v529-export.spec.js

   Test a (de getallen, 29 nov): DEEL 0, Zien en Begrijpen.
     DEEL 0: het periodebudget blijft EUR 3.651; het vaste deel van het potje Huur is EUR 371 = Shurgard EUR 71 (betaling in de
       periode) + restant EUR 300 (Nathaniel/HUURWONINGEN, gestopt: budget zonder een post erachter).
     ZIEN · Wat nu opvalt: Vices (EUR 26 van EUR 94, tempo EUR 19) en CJIB (EUR 50, verwacht 26 nov). GEEN Betaalrekening op (dat
       patroon is geankerd op de vorige salarisstorting, de ~20 dagen zijn deze periode nog niet bereikt), geen Contant, geen Uit eten.
     ZIEN · Als je zo doorgaat: EUR 511 onder budget, budget EUR 3.651 · verwacht EUR 3.140; EUR 485 door je budget · EUR 26 door je
       uitgaven; totaal saldo op 23 dec ≈ EUR 7.028, ondergrens EUR 6.461.
     BEGRIJPEN: de staven vast −286 · bzu −185 · boven +275 · onder −381 · zonder +66 = −511; door budget −485 · door uitgaven −26.
   Test b (de repetitie): Home, Inzichten, Plan, Vermogen en het periodebudget-TOTAAL zijn op 25, 27 en 29 nov gelijk aan 0ac682d
     (v528c) op dezelfde export: v529 raakt alleen Grip (Zien en Begrijpen) en de VERDELING vast/potjes, niet het totaal, en op de
     back-up is die verdeling byte-voor-byte gelijk aan het oude vaste deel (vastEindCat.eind = de forecast-eind). Grip zelf is nieuw
     en wordt niet vergeleken. SABOTAGE: CONTANT=0 zet het potje Contant (alleen aan de huidige kant) op 0; dan wordt b rood. */
const fs = require('fs');
const { execSync } = require('child_process');
const { test, expect } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const MAIN_HTML = () => execSync('git show 0ac682d:index.html', { cwd: __dirname + '/../..', maxBuffer: 64 * 1024 * 1024 }).toString();
async function laad(page, html, data, dag, contant) {
  await page.route('**/sw.js', (r) => r.abort());
  if (html) await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  const ls = { minder_tx: JSON.stringify(data.tx || []), minder_ovr: JSON.stringify(data.ovr || {}), minder_own: JSON.stringify(data.own || []),
    minder_accmeta: JSON.stringify(data.accmeta || {}), minder_plan: JSON.stringify(data.plan || {}), minder_set: JSON.stringify(data.set || {}) };
  await page.addInitScript((d) => { if (!sessionStorage.getItem('rep')) { for (const k in d) localStorage.setItem(k, d[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
  if (contant != null) await page.evaluate((c) => { SET.budgets = Object.assign({}, SET.budgets, { contant: c }); save(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; }, contant);
}
const data = () => { const pad = process.env.MINDER_EXPORT; if (!pad) return null; return JSON.parse(fs.readFileSync(pad, 'utf8')); };

test('a: deel 0, Zien en Begrijpen op 29 nov', async ({ page }) => {
  const d = data(); if (!d) test.skip();
  await laad(page, null, d, '2026-11-29');
  const r = await page.evaluate(() => {
    const o = {};
    // DEEL 0
    const PB = periodeBudget();
    o.d0 = { totaal: Math.round(PB.totaal), vastHuur: Math.round(+PB.vast.deel.huur || 0) };
    // BEGRIJPEN (de brug)
    const B = begBrug(maandVooruit());
    o.beg = { verschil: B.verschil, doorBudget: B.doorBudget, doorUitgaven: B.doorUitgaven, Bud: B.Bud, P: B.P,
      staven: Object.fromEntries(B.stappen.filter(s => s.soort === 'overig').map(s => [s.k, s.waarde])) };
    // ZIEN · Wat nu opvalt
    window._gripTab = 'zien'; go('maand'); renderMaand();
    o.opvalt = [...document.querySelectorAll('#gripOpvalt [data-opvalt]')].map(e => ({ soort: e.getAttribute('data-opvaltsoort'), tekst: e.innerText.replace(/\s+/g, ' ').trim() }));
    const zd = document.getElementById('gripZoDoorgaat');
    o.zodoorgaat = zd ? { vs: +zd.getAttribute('data-zodoorgaat'), saldo: +zd.querySelector('[data-zdsaldo]').getAttribute('data-zdsaldo'), onder: +zd.querySelector('[data-zdsaldo]').getAttribute('data-zdonder'), tekst: zd.innerText.replace(/\s+/g, ' ').trim() } : null;
    return o;
  });
  console.log('V529 a', JSON.stringify(r, null, 1));
  // DEEL 0
  expect(r.d0.totaal).toBe(3651);
  expect(r.d0.vastHuur).toBe(371);
  // BEGRIJPEN
  expect(r.beg.Bud).toBe(3651);
  expect(r.beg.P).toBe(3140);
  expect(r.beg.verschil).toBe(-511);
  expect(r.beg.doorBudget).toBe(-485);
  expect(r.beg.doorUitgaven).toBe(-26);
  expect(r.beg.staven).toEqual({ vast: -286, bzu: -185, boven: 275, onder: -381, zonder: 66 });
  // de staven tellen op tot het verschil
  expect(Object.values(r.beg.staven).reduce((a, v) => a + v, 0)).toBe(-511);
  // ZIEN · Wat nu opvalt = Vices + CJIB, en niets anders
  expect(r.opvalt.map(x => x.soort)).toEqual(['tempo', 'nietgezien']);
  expect(r.opvalt.some(x => /Vices/i.test(x.tekst) && /€26/.test(x.tekst) && /€19/.test(x.tekst))).toBe(true);
  expect(r.opvalt.some(x => /cjib/i.test(x.tekst) && /€50/.test(x.tekst) && /26 nov/.test(x.tekst))).toBe(true);
  expect(r.opvalt.some(x => x.soort === 'spaargeld')).toBe(false);
  expect(r.opvalt.some(x => /Contant/i.test(x.tekst))).toBe(false);
  expect(r.opvalt.some(x => /Uit eten/i.test(x.tekst))).toBe(false);
  // ZIEN · Als je zo doorgaat
  expect(r.zodoorgaat.vs).toBe(-511);
  expect(r.zodoorgaat.saldo).toBe(7028);
  expect(r.zodoorgaat.onder).toBe(6461);
  expect(r.zodoorgaat.tekst).toMatch(/€511 onder budget/);
  expect(r.zodoorgaat.tekst).toMatch(/budget €3\.651 · verwacht €3\.140/);
  expect(r.zodoorgaat.tekst).toMatch(/€485 door je budget · €26 door je uitgaven/);
});

test('b: de repetitie: Home, Inzichten, Plan, Vermogen en het periodebudget-totaal gelijk aan 0ac682d (25, 27 en 29 nov)', async ({ browser }) => {
  const d = data(); if (!d) test.skip();
  test.setTimeout(400000);
  const contant = process.env.CONTANT != null ? +process.env.CONTANT : null;
  const meet = async (html, c) => { const out = {};
    for (const dag of ['2026-11-25', '2026-11-27', '2026-11-29']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage();
      await laad(page, html, d, dag, c);
      out[dag] = await page.evaluate(() => { const re = /-?€\s?[\d.]+(?:,\d{2})?/g, lees = (id) => (document.getElementById(id).innerText.match(re) || []), u = {};
        go('dash'); renderDash(); u.home = (document.getElementById('s-dash').innerText.match(re) || []);
        go('ins'); renderIns(); u.ins = lees('s-ins');
        go('vooruit'); renderVooruit(); u.plan = lees('s-vooruit');
        go('vermogen'); renderVermogen(); u.verm = lees('s-vermogen');
        let pbTot = null; try { const PB = periodeBudget(); pbTot = PB ? Math.round(PB.totaal) : null; } catch (_) {}
        u.pbTot = pbTot; u.safe = safeToSpend().safe;
        return u; });
      await ctx.close(); }
    return out; };
  const oud = await meet(MAIN_HTML(), null), nu = await meet(null, contant);
  for (const dag of Object.keys(oud)) {
    console.log('V529 b', dag, JSON.stringify({ pbTotOud: oud[dag].pbTot, pbTotNu: nu[dag].pbTot, safeOud: oud[dag].safe, safeNu: nu[dag].safe }));
    for (const k of ['home', 'ins', 'plan', 'verm', 'pbTot']) expect(JSON.stringify(nu[dag][k]), `${dag} ${k}`).toBe(JSON.stringify(oud[dag][k]));
  }
});
