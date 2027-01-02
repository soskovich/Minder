/* v380 (deel 2): Plan is een dashboard. Bovenaan de kop met het geld tegen de doelen, wat er deze maand opzij gaat en
   wanneer alles vol is; een schakelaar Lijst / Tijdlijn; per doel een rijvorm zonder rekensom; de rekensom in een
   detailsheet; de instellingen achter "verdeling ⚙". Fixture: de stand van het toestel (plan-toestel-stand.js). */
const { test, expect } = require('./klok');
const T = require('./plan-toestel-stand');
const tekst = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);

test.describe('a · de kop', () => {
  test.beforeEach(async ({ page }) => { await T.boot(page, 'nu'); await page.evaluate(() => go('vooruit')); });

  /* v524: de kop is de lagen-hero (het totaal van de vier lagen), niet meer "gespaard van je doelen 13%". Bindt op lagenData(). */
  test('de kop is de lagen-hero: elk laag-attribuut komt uit lagenData(), de oude geld-kop is weg', async ({ page }) => {
    const r = await page.evaluate(() => { const e = document.getElementById('planLagenHero'); const L = lagenData();
      return { attrs: { kop: +e.dataset.lagenkop, b: +e.dataset.laagbeschermen, rs: +e.dataset.laagreserveren, d: +e.dataset.laagdoelen, g: +e.dataset.laaggroeien, vrij: +e.dataset.laagvrij },
        L: { kop: L.kop, b: L.beschermen, rs: L.reserveren, d: L.doelen, g: L.groeien, vrij: L.vrij }, kpi: !!document.getElementById('planKpi'), hassub: /Je geld in lagen/.test(e.innerText), seg: e.querySelectorAll('[data-lagenbalk] i').length }; });
    expect(r.kpi).toBe(false);                                   // de oude "gespaard van doelen" kop bestaat niet meer
    for (const k of ['kop', 'b', 'rs', 'd', 'g', 'vrij']) expect(Math.round(r.attrs[k])).toBe(Math.round(r.L[k]));
    expect(r.hassub).toBe(true);
    expect(r.seg).toBeGreaterThanOrEqual(1);
  });

  /* v440: de tegel "Deze maand opzij" (inleg + terug) en de terug-chip zijn vervallen; de kop toont nu "Opzij deze periode"
     (opzijPeriode: netto naar je spaarrekening tegen het doel uit Kiezen). Dat getest in v440.spec.js. */

  /* v530: lagenDoelenVolFlag ("alles vol <maand>") verliet Plan (telt toegezegd niet mee). planKpiData() blijft (de Grip-tegel
     Lagen leest hem, ongewijzigd); op de laag Doelen staat nu de KPI-regel "EUR vrij van EUR gespaard". */
  test('de vol-flag is weg van de laag Doelen; planKpiData blijft (Grip-tegel) en de kop toont vrij van gespaard (v567: in de uitklap)', async ({ page }) => {
    const r = await page.evaluate(() => { const K = planKpiData();
      return { kpivol: document.querySelectorAll('[data-laag="doelen"] [data-kpivol], [data-laag="doelen"] [data-doelenvol]').length,
        allesVolType: typeof K.allesVol,
        kop: (document.querySelector('[data-laag="doelen"] [data-laagvrijdoel]') || {}).textContent || '',
        kpiregel: (document.querySelector('[data-laag="doelen"] [data-lagenkpi]') || {}).textContent || '' }; });
    expect(r.kpivol).toBe(0);
    expect(r.allesVolType).not.toBe('undefined');
    expect(r.kop).toMatch(/^Vrij in je doelen€[\d.]+ van €/);   // v530b (fix 3): "vrij van gespaard" staat op de kop van de laag, niet meer in de KPI-regel
    expect(r.kpiregel).not.toMatch(/vrij van/);   // de KPI-regel toont alleen per doel dat achter ligt (of "op plan")
  });

  /* v524: het aggregaat "nog te gaan" verliet de kop met het geld-tegen-doelen; de hero toont alleen het lagen-totaal. */
  test('de kop toont het lagen-totaal en nergens "te gaan"', async ({ page }) => {
    expect(await page.evaluate(() => !!document.getElementById('planLagenHero').dataset.lagenkop)).toBe(true);
    expect(await page.evaluate(() => /te gaan/.test(document.getElementById('s-vooruit').innerText))).toBe(false);
  });

  test('geen instelregels in de kop: geen "Te verdelen", geen verdeling-regel, geen gekozen-regel', async ({ page }) => {
    const r = await page.evaluate(() => { const t = document.getElementById('s-vooruit').innerText;
      return { kop: /Te verdelen/.test(t), vd: !!document.querySelector('[data-verdelingregel]'), gek: !!document.getElementById('terugzetGekozen'), best: /Bestemmingen/.test(t) }; });
    expect(r).toEqual({ kop: false, vd: false, gek: false, best: false });
  });
});

test.describe('b · de chip alleen bij terug', () => {
  test('zonder opname en zonder keuze staat er geen chip', async ({ page }) => {
    const O = require('./opschonen-stand');
    await O.boot(page, { zonderOpname: true });
    await page.evaluate(() => go('vooruit'));
    expect(await page.locator('[data-kpiterug]').count()).toBe(0);
    expect(await page.evaluate(() => planStandEind() && Object.values(planStandEind().per).reduce((a, x) => a + x.tb, 0))).toBe(0);
    /* hier haalt Inrichting (streef mrt 2027, na Kosten Koper) zijn datum niet; sinds v502 noemt de tegel eerst dat alles vol een
       maand na de laatste streefdatum ligt (planSchema()), en de waarschuwing per doel blijft in de rij en de tijdlijn */
    expect(await page.evaluate(() => { const P = allocatePlan(), TL = planTijdlijnData(P), K = planKpiData(P, null, TL); return planSchema(P, TL, K).tekst.replace(/<[^>]+>/g, ''); })).toBe('1 maand na je streefdatum (mei 2027)');   // v530: planSchema uit de functie (op-schema-flag weg van Plan)
    expect(await page.evaluate(() => Object.values(planTijdlijnData().per).some((x) => x.warn))).toBe(true);
  });
  test('op de stand van het toestel staat alles op schema', async ({ page }) => {
    await T.boot(page, 'nu'); await page.evaluate(() => go('vooruit'));
    expect(await page.evaluate(() => { const P = allocatePlan(), TL = planTijdlijnData(P), K = planKpiData(P, null, TL); return planSchema(P, TL, K).tekst; })).toBe('in de maand van je streefdatum (jun 2027)');   // v502/v530: in maanden, uit de functie
    expect(await page.evaluate(() => Object.values(planTijdlijnData().per).some((x) => x.warn))).toBe(false);
  });
});

test.describe('c · de rijen', () => {
  test.beforeEach(async ({ page }) => { await T.boot(page, 'nu'); await page.evaluate(() => { go('vooruit'); if (!document.querySelector('#sheetBg.show #laagDoelen')) openLaagDoelen(); }); });

  test('elke rij heeft dezelfde onderdelen, en geen rekensom', async ({ page }) => {
    const r = await page.evaluate(() => [...document.querySelectorAll('#planLijst .plan-item[data-id]')].map((e) => ({
      id: e.dataset.id, delen: ['[data-rijnr]', '[data-rijnaam]', '[data-planstatus]', '[data-rijbalk]', '[data-rijgeld]', '[data-rijvol]', '[data-rijsub]'].map((s) => e.querySelectorAll(s).length),
      som: /=|\+ €|in geld|terug \+|toegewezen/.test(e.innerText), kind: e.children.length })));
    expect(r.length).toBe(3);
    for (const x of r) { expect(x.delen).toEqual([1, 1, 1, 1, 1, 1, 1]); expect(x.som).toBe(false); }
    expect(new Set(r.map((x) => x.kind)).size).toBe(1);
  });

  test('een rijvorm: er staat geen tweede rij-klasse of geldregel', async ({ page }) => {
    const r = await page.evaluate(() => ({ geldregel: document.querySelectorAll('[data-geldregel]').length, rij: document.querySelectorAll('#planLijst > div:not([data-doelacties])').length, item: document.querySelectorAll('#planLijst > .plan-item.plan-rij2').length }));
    expect(r.geldregel).toBe(0); expect(r.rij).toBe(r.item);
  });

  /* v524 (punt 1): "+EUR X deze maand" is weg uit de rij-sub; wat er deze periode bijkwam staat alleen in blok 2. De sub draagt
     nog een plan-feit, en data-rijdezemaand houdt het bedrag als attribuut (de som over de doelen is wat de laag Doelen kreeg). */
  test('noodfonds: bijna vol, EUR 2.850 / EUR 4.000, vol dec 2026, geen "deze maand" meer in de sub (v524)', async ({ page }) => {
    expect(await tekst(page, '[data-id="noodfonds"] [data-planstatus]')).toBe('bijna vol');
    expect(await tekst(page, '[data-id="noodfonds"] [data-rijgeld]')).toBe('€2.850 / €4.000');
    expect(await tekst(page, '[data-id="noodfonds"] [data-rijvol]')).toBe('vol dec 2026 ›');
    expect(await tekst(page, '[data-id="noodfonds"] [data-rijsub]')).not.toMatch(/deze maand/);
    expect(await page.evaluate(() => +document.querySelector('[data-id="noodfonds"] [data-rijdezemaand]').dataset.rijdezemaand)).toBe(1050);   // het bedrag blijft als attribuut
  });

  test('inrichting: nu actief, geen "deze maand" in de sub; kosten koper wacht vanaf november met haalbaarheid', async ({ page }) => {
    expect(await tekst(page, '[data-id="iw"] [data-planstatus]')).toBe('nu actief');
    expect(await tekst(page, '[data-id="iw"] [data-rijsub]')).not.toMatch(/deze maand/);
    expect(await tekst(page, '[data-id="iw"] [data-rijsub]')).toMatch(/^streef mrt 2027 · (haalbaar|niet haalbaar)$/);
    expect(await page.evaluate(() => +document.querySelector('[data-id="iw"] [data-rijdezemaand]').dataset.rijdezemaand)).toBe(1838);
    expect(await tekst(page, '[data-id="kk"] [data-planstatus]')).toBe('vanaf nov');
    expect(await tekst(page, '[data-id="kk"] [data-rijsub]')).toMatch(/^streef jun 2027 · (haalbaar|niet haalbaar)$/);
  });

  test('de balk: het geld dicht, wat deze maand bijkomt gearceerd', async ({ page }) => {
    const r = await page.evaluate(() => { const e = document.querySelector('[data-id="noodfonds"]'); return { g: +e.querySelector('[data-geldvat]').dataset.pct, b: +e.querySelector('[data-bijvat]').dataset.pct }; });
    expect(r.g).toBeCloseTo(2850.2 / 4000 * 100, 1); expect(r.b).toBeCloseTo(1050 / 4000 * 100, 1);
  });

  test('weg: de inlegbalk, de volgorde-zin, het controletotaal, blijft over EUR 0', async ({ page }) => {
    const r = await page.evaluate(() => ({ seg: document.querySelectorAll('[data-seg]').length, volg: !!document.querySelector('[data-planvolgorde]'), toe: !!document.getElementById('planToeMaand'), vrij: !!document.getElementById('planVrij'), t: document.getElementById('s-vooruit').innerText }));
    expect(r.seg).toBe(0); expect(r.volg).toBe(false); expect(r.toe).toBe(false); expect(r.vrij).toBe(false);
    expect(r.t).not.toMatch(/Volgorde:|Toegewezen deze maand|Blijft over/);
  });

  test('het controletotaal blijft als functie: EUR 2.888 van EUR 2.888', async ({ page }) => {
    expect(await page.evaluate(() => planToeMaand())).toEqual({ toegewezen: 2888, teVerdelen: 2888 });
  });
});

test.describe('d · de detailsheet', () => {
  test.beforeEach(async ({ page }) => { await T.boot(page, 'nu'); await page.evaluate(() => { go('vooruit'); if (!document.querySelector('#sheetBg.show #laagDoelen')) openLaagDoelen(); }); });
  const lees = (page) => page.evaluate(() => { const ops = [...document.querySelectorAll('#planDoelSheet [data-op]')];
    const v = (k) => { const e = ops.find((o) => o.dataset.op === k); return e ? +e.dataset.bedrag : null; };
    const eind = document.querySelector('#planDoelSheet [data-op="eind"]');
    return { geld: v('geld'), terug: v('terug'), inleg: v('inleg'), later: v('later'), eind: +eind.dataset.bedrag, vol: eind.dataset.vol, eindTekst: eind.innerText.replace(/\s+/g, ' ').trim(),
      nog: document.querySelector('#planDoelSheet [data-nognodig]') ? +document.querySelector('#planDoelSheet [data-nognodig]').dataset.nognodig : null,
      eindvol: document.querySelector('#planDoelSheet [data-eindvol]') ? document.querySelector('#planDoelSheet [data-eindvol]').innerText.trim() : null,
      later_t: document.querySelector('#planDoelSheet [data-op="later"]') ? document.querySelector('#planDoelSheet [data-op="later"]').innerText.replace(/\s+/g, ' ').trim() : null,
      kop: document.querySelector('#planDoelSheet .small.muted').innerText.trim(), t: document.getElementById('planDoelSheet').innerText }; });

  test('noodfonds: de som van de regels is de eindregel, geen vol, de rode rest en de B-regels', async ({ page }) => {
    await page.locator('[data-id="noodfonds"]').click();
    const r = await lees(page);
    expect(Math.round(r.geld)).toBe(2850); expect(r.terug).toBe(688); expect(r.inleg).toBe(362);
    expect(Math.round((r.geld + r.terug + r.inleg) * 100) / 100).toBe(r.eind);
    expect(r.eindTekst).toBe('Eind oktober €3.900');
    expect(r.vol).toBe('0'); expect(r.eindTekst).not.toContain('vol');
    expect(Math.round(r.nog)).toBe(100);
    expect(r.later_t).toBe('+ nog terug na oktober €100 (nov €50, dec €50)');
    expect(r.eindvol).toBe('vol dec 2026 (met het laatste terugzetdeel)');
    expect(r.kop).toBe('doel €4.000 · eerste in de volgorde');
    expect(r.t).toContain('Terug naar je noodfonds'); expect(r.t).toContain('opnames in oktober ›');
    expect(r.t).toContain('Doel aanpassen'); expect(r.t).toContain('Pauzeren');
  });

  test('inrichting: geen terugregel, en de som haalt het doel niet: rode rest', async ({ page }) => {
    await page.locator('[data-id="iw"]').click();
    const r = await lees(page);
    expect(r.terug).toBeNull(); expect(r.later).toBeNull();
    expect(r.geld + r.inleg).toBe(r.eind); expect(r.eind).toBe(1838);
    expect(r.vol).toBe('0'); expect(r.nog).toBe(1162);
  });

  test('alles terug in een keer: de som haalt het doel, "vol" en geen rode regel', async ({ page }) => {
    await T.boot(page, 'gister'); await page.evaluate(() => { go('vooruit'); if (!document.querySelector('#sheetBg.show #laagDoelen')) openLaagDoelen(); });
    await page.locator('[data-id="noodfonds"]').click();
    const r = await lees(page);
    expect(r.eind).toBe(4000); expect(r.vol).toBe('1'); expect(r.eindTekst).toContain('· vol'); expect(r.nog).toBeNull();
    await page.evaluate(() => openLaagDoelen());
    expect(await tekst(page, '[data-id="noodfonds"] [data-planstatus]')).toBe('vol in okt');
  });

  test('doel aanpassen opent de bestaande editor', async ({ page }) => {
    await page.locator('[data-id="iw"]').click();
    await page.locator('[data-doelaanpassen]').click();
    expect(await page.evaluate(() => window._goalEdit)).toBe('iw');
  });
});

test.describe('e · lijst en tijdlijn', () => {
  test.beforeEach(async ({ page }) => { await T.boot(page, 'nu'); await page.evaluate(() => { go('vooruit'); if (!document.querySelector('#sheetBg.show #laagDoelen')) openLaagDoelen(); }); });

  test('standaard lijst; tijdlijn wordt onthouden (in SET, dus per gebruiker en in de back-up)', async ({ page }) => {
    expect(await page.locator('#planLijst').count()).toBe(1);
    await page.locator('[data-planweergave="tijdlijn"]').click();
    expect(await page.locator('#planTijdlijnInline').count()).toBe(1);
    expect(await page.locator('#planLijst').count()).toBe(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('minder_set')).planWeergave)).toBe('tijdlijn');
    await page.evaluate(() => { go('dash'); go('vooruit'); openLaagDoelen(); });
    expect(await page.locator('#planTijdlijnInline').count()).toBe(1);
  });

  test('de tijdlijn-datums zijn de vol-datums uit de lijst', async ({ page }) => {
    await page.locator('[data-planweergave="tijdlijn"]').click();
    const tl = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#planTijdlijnInline [data-tlrij]')].map((e) => [e.dataset.tlrij, e.dataset.tlvol])));
    await page.locator('[data-planweergave="lijst"]').click();
    for (const id of Object.keys(tl)) {
      const lijst = await tekst(page, `[data-id="${id}"] [data-rijvol]`);
      const lbl = await page.evaluate((m) => etaDatum(+m), tl[id]);
      expect(lijst).toBe(`vol ${lbl} ›`);
    }
    expect(Object.keys(tl).length).toBe(3);
  });
});

test.describe('f · verdeling ⚙', () => {
  test('toont de huidige keuzes gemarkeerd', async ({ page }) => {
    await T.boot(page, 'nu'); await page.evaluate(() => go('vooruit'));
    await page.locator('[data-planinstel]').click();
    const r = await page.evaluate(() => ({ terug: [...document.querySelectorAll('[data-instelterug]')].map((e) => e.dataset.instelterug + e.dataset.gekozen),
      verdeel: [...document.querySelectorAll('[data-instelverdeel]')].map((e) => e.dataset.instelverdeel + e.dataset.gekozen), gat: document.querySelectorAll('[data-instelgat]').length }));
    expect(r.terug).toEqual(['alles1', 'drie0', 'niet0']);
    expect(r.verdeel).toEqual(['volgorde1', 'zelf0']);
    expect(r.gat).toBe(2);
  });

  test('een andere keuze loopt via de bestaande flow, en openen schrijft niets', async ({ page }) => {
    await T.boot(page, 'nu'); await page.evaluate(() => go('vooruit'));
    const voor = await page.evaluate(() => { schermBoekhouding(); boekSchrijf(); return localStorage.getItem('minder_set'); });   // v554: eerst de uitgestelde boekhouding van het tekenen
    await page.locator('[data-planinstel]').click();
    await page.locator('[data-instelverdeel="zelf"]').click();
    expect(await page.locator('#verdelingSheet').count()).toBe(1);
    expect(await page.evaluate(() => localStorage.getItem('minder_set'))).toBe(voor);
  });
});
