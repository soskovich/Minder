/* v541b · de Marge zonder voorautorisatie, de koppelregel in drie delen, de inleg per laag in het Marge-sheet zelf.
 * Fixture v538-stand (4 dec, GECONSTRUEERD); de getallen van het toestel toetst tests/v541b-export.spec.js (MINDER_EXPORT_6DEC).
 * Sabotages in tools/v541b-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v538-stand');

async function boot(page) { await S.boot(page);
  await page.evaluate(() => { window.__bal = (acc, d) => { if (SET.manualBal && SET.manualBal[acc] != null) SET.manualBal[acc] = +SET.manualBal[acc] + d; else ACCMETA[acc].balance = (+ACCMETA[acc].balance || 0) + d; };
    window.__acc = (niet) => OWN.filter((a) => rekActief(a)).find((a) => a !== niet && accBalance(a) != null); }); }
/* het vaste salaris EUR 5.000 met vergoedingen tot EUR 300: de storting van EUR 5.216 is EUR 5.000 salaris en EUR 216 vergoedingen */
const vast5000 = (page) => page.evaluate(() => { const B = salBron(); SET.salSplit = { vast: 5000, key: B.key, naam: 'Werkgever', vergAan: true, vergMax: 300, marge: 0 }; save(); render(); });

test.describe('v541b', () => {
  test('a · voorautorisatie: A −150, V +64,41 en B −85,59 met de vlag geven dezelfde marge als alleen B', async ({ page }) => {
    const meet = async (drie) => { await boot(page);
      return page.evaluate((drie) => { const acc = __acc(resAccId());
        const mk = (id, a) => { const t = { id, date: '2026-12-02', amount: a, acc, name: 'Tango Purmerend', desc: 'BEA, Betaalpas Tango Purmerend', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); t.id = id; TX.push(t); OVR[id] = 'vervoer'; return t; };
        if (drie) { mk('v541bA', -150); mk('v541bV', 64.41); }
        mk('v541bB', -85.59); __bal(acc, -85.59);   // het saldo van de bank draagt alleen de betaling
        if (drie) { SET.vorautPaar = Object.assign({}, SET.vorautPaar || {}); SET.vorautPaar.v541bA = { weg: ['v541bA', 'v541bV'], op: vandaagYMD(), bron: 'jij', partij: 'tango' }; }
        save(); render(); const M = margeData();
        return { marge: M.marge, begin: M.begin, netto: M.netto, rest: M.koppel.rest, weg: [vorautWeg(TX.find((x) => x.id === 'v541bA')), vorautWeg(TX.find((x) => x.id === 'v541bB'))], inGeboekt: M.geboekt.filter((t) => /^v541b/.test(t.id)).map((t) => t.id) }; }, drie); };
    const een = await meet(false), drie = await meet(true);
    expect(drie.weg).toEqual([true, false]);   // invoermeting: A draagt de vlag, B niet
    expect(drie.inGeboekt).toEqual(['v541bB']);
    expect(Math.abs(drie.marge - een.marge)).toBeLessThan(0.01);
    expect(Math.abs(drie.begin - een.begin)).toBeLessThan(0.01);
    expect(Math.abs(drie.rest - een.rest)).toBeLessThan(0.01);
  });

  test('b · de koppelregel in drie delen: vast − budget − inleg, salaris − vast (= vergoedingen en eenmalig van Inzichten), budget − projectie; samen met de rest de marge', async ({ page }) => {
    await boot(page); await vast5000(page);
    const r = await page.evaluate(() => { const M = margeData(), K = M.koppel, T = periodeTegelData();
      go('maand'); gripKiesTab('begrijpen'); const z = document.querySelector('#gripBudgetBalk');   /* v568: op Begrijpen */   // v542: de budgetbalk (was #gripZoDoorgaat)
     
      openMarge(); const k = document.querySelector('[data-margekoppel]');
      return { M: { marge: M.marge, salaris: M.salaris, inleg: M.inleg }, K, ink: T.ink, vast: inkVast(), tekst: k.innerText, delen: [...k.querySelectorAll('[data-koppeldeel]')].map((e) => e.dataset.koppeldeel), zdv: z ? +z.dataset.budgetbalk : null }; });
    const K = r.K;
    expect(r.vast).toBe(5000); expect(K.extra).toBe(216);   // invoermeting: de storting draagt EUR 216 boven het vaste salaris
    expect(K.vastNa).toBeCloseTo(5000 - K.budget - r.M.inleg, 2);
    expect(Math.round(K.extra)).toBe(r.ink.verg + r.ink.eenmalig);
    expect(Math.round(K.onder)).toBe(-r.zdv);
    expect(Math.abs(K.vastNa + K.extra + K.onder + K.rest - r.M.marge)).toBeLessThan(0.02);
    expect(Math.abs(K.vastNa + K.extra - K.buiten)).toBeLessThan(0.02);
    expect(r.delen).toEqual(['vast', 'extra', 'onder']);
    expect(r.tekst).toMatch(/^Waarom €[\d.]+ (over|tekort): €[\d.]+ (over|tekort) uit je vaste salaris na budget en inleg, €216 uit vergoedingen en eenmalig, en €[\d.]+ onder budget\.$/);
  });

  test('c · een deel van EUR 0 valt weg uit de zin; zonder vast salaris is deel 2 nul', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const M = margeData(); openMarge(); const k = document.querySelector('[data-margekoppel]');
      return { extra: M.koppel.extra, vast: M.koppel.vast, sal: M.salaris, tekst: k.innerText, delen: [...k.querySelectorAll('[data-koppeldeel]')].map((e) => e.dataset.koppeldeel) }; });
    expect(r.vast).toBe(r.sal); expect(r.extra).toBe(0);
    expect(r.delen).toEqual(['vast', 'onder']);
    expect(r.tekst).not.toMatch(/vergoedingen en eenmalig/);
    expect(r.tekst).toMatch(/tekort uit je vaste salaris na budget en inleg en €[\d.]+ onder budget\.$/);
    const zin = await page.evaluate(() => { const M = margeData(); const K = Object.assign({}, M.koppel, { onder: 0.3 }); const b = document.createElement('div');
      b.innerHTML = margeSheetHtml(Object.assign({}, M, { koppel: K })); return [...b.querySelectorAll('[data-koppeldeel]')].map((e) => e.dataset.koppeldeel); });
    expect(zin).toEqual(['vast']);
  });

  test('d · de inleg per laag klapt open in het Marge-sheet: dicht bij openen, vier lagen met Beschermen, som = inleg, geen link naar Lagen', async ({ page }) => {
    for (const w of [360, 390]) {
      await page.setViewportSize({ width: w, height: 800 });
      await boot(page);
      const r = await page.evaluate(() => { const M = margeData(); openMarge(); const s = document.querySelector('#margeSheet'), sh = document.querySelector('#sheet'), box = s.querySelector('[data-margeinleglagen]');
        const dicht = box.style.display === 'none' && box.offsetHeight === 0;
        s.querySelector('[data-margesom="inleg"]').click();
        const open = box.offsetHeight > 0, rijen = [...box.querySelectorAll('[data-margelaag]')].map((e) => ({ k: e.dataset.margelaag, plan: +e.dataset.plan, gestort: +e.dataset.gestort, t: e.innerText }));
        s.querySelector('[data-margesom="inleg"]').click(); const weer = box.offsetHeight === 0;
        return { dicht, open, weer, rijen, inleg: M.inleg, lagen: M.lagen, link: !!s.querySelector('[data-margenaarlagen]'), over: sh.scrollWidth > sh.clientWidth + 1 }; });
      expect(r.dicht).toBe(true); expect(r.open).toBe(true); expect(r.weer).toBe(true);
      expect(r.rijen.map((x) => x.k)).toEqual(['beschermen', 'reserveren', 'doelen', 'groeien']);
      expect(Math.abs(r.rijen.reduce((a, x) => a + x.plan, 0) - r.inleg)).toBeLessThan(0.01);
      expect(r.rijen.find((x) => x.k === 'beschermen').plan).toBeGreaterThan(0);
      for (const x of r.rijen) { const L = r.lagen.find((l) => l.k === x.k); expect(x.gestort).toBe(L.gestort); expect(x.t).toMatch(/gestort/); }
      expect(r.link).toBe(false); expect(r.over).toBe(false);
    }
  });
});
