/* v542 · (1) de voorautorisatie telt niet in de salarisverdeling: rekAfgegaan(), rekVoorstelRuw() en overboekVerwacht() lezen vorautWeg(), de
 * poort van uitgegevenStand() en margeDataKern(); (2) de budgetbalk onder Marge · Lagen · Fundament vervangt "Als je zo doorgaat" op Zien.
 * Fixture v538-stand op 6 dec (GECONSTRUEERD); de getallen van het toestel toetst tests/v542-export.spec.js. Sabotages in tools/v542-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v538-stand');

/* Tango op Leefgeld: drie maanden historie (EUR 80, zodat vervoer daar een aandeel heeft en alPer niet inert is), dan op 5 dec A −150, V +64,41
   (de vrijgave) en B −85,59. drie=false: alleen B. vIntern: de vrijgave staat op intern (dan telt hij als binnenkomend in overboekVerwacht). */
async function stand(page, drie, vIntern) {
  await S.boot(page, { dag: '2026-12-06' });
  return page.evaluate(({ drie, vIntern }) => { const acc = OWN.find((a) => rekNaam(a) === 'Leefgeld');
    const mk = (id, d, a, cat) => { const t = { id, date: d, amount: a, acc, name: 'Tango Purmerend', desc: 'BEA, Betaalpas Tango Purmerend ' + id, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); t.id = id; TX.push(t); OVR[id] = cat || 'vervoer'; return t; };
    for (const d of ['2026-09-12', '2026-10-12', '2026-11-12']) mk('v542h' + d, d, -80);
    if (drie) { mk('v542A', '2026-12-05', -150); mk('v542V', '2026-12-05', 64.41, vIntern ? 'intern' : 'vervoer'); }
    mk('v542B', '2026-12-05', -85.59);
    if (drie) { SET.vorautPaar = Object.assign({}, SET.vorautPaar || {}); SET.vorautPaar.v542A = { weg: ['v542A', 'v542V'], op: vandaagYMD(), bron: 'jij', partij: 'tango' }; }
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {}
    const SP = salPeriode(), van = SP.cur.werkelijk, tot = vandaagYMD();
    const R = rekVoorstelRuw(), r = R.rek.find((x) => x.acc === acc), pv = (r.potDelen || []).find((x) => x.k === 'vervoer');
    const OV = overboekVerwacht().find((o) => o.naar === acc);
    return { acc, af: rekAfgegaan(acc, van, tot, new Set()), schoon: rekAfgegaan(acc, thisYM() + '-01', thisYM() + '-31', new Set(), true).v,
      alVervoer: pv ? pv.alPeriode : null, verwacht: r.verwacht, laten: r.laten, binnen: OV ? OV.binnen : null, nog: OV ? OV.nog : null,
      weg: drie ? [vorautWeg(TX.find((t) => t.id === 'v542A')), vorautWeg(TX.find((t) => t.id === 'v542V')), vorautWeg(TX.find((t) => t.id === 'v542B'))] : null }; }, { drie, vIntern });
}

test.describe('v542 · punt 1: voorautorisatie in de salarisverdeling', () => {
  test('a · rekAfgegaan: A, V en B met de vlag geven hetzelfde als alleen B (ook de buffer-vorm)', async ({ page }) => {
    const een = await stand(page, false), drie = await stand(page, true);
    expect(drie.weg).toEqual([true, true, false]);   // invoermeting
    expect(drie.af).toBeCloseTo(een.af, 2); expect(drie.schoon).toBeCloseTo(een.schoon, 2);
    expect(een.af).toBeGreaterThan(85);   // B telt wel
  });
  test('b · rekVoorstelRuw: wat er deze periode al in vervoer ging is alleen B (EUR 86), niet A + B', async ({ page }) => {
    const een = await stand(page, false), drie = await stand(page, true);
    expect(een.alVervoer).toBe(86);   // invoermeting: vervoer heeft een aandeel op Leefgeld
    expect(drie.alVervoer).toBe(een.alVervoer);
    expect(drie.verwacht).toBeCloseTo(een.verwacht, 2); expect(drie.laten).toBe(een.laten);
  });
  test('c · overboekVerwacht: een vrijgave op intern telt niet als binnenkomende overboeking', async ({ page }) => {
    const een = await stand(page, false, true), drie = await stand(page, true, true);
    expect(een.binnen).not.toBeNull();   // invoermeting: Leefgeld verwacht een overboeking
    expect(drie.binnen).toBeCloseTo(een.binnen, 2); expect(drie.nog).toBeCloseTo(een.nog, 2);
  });
});

/* een begBrug-vorm met alleen wat de balk leest */
const B = (o) => ({ Bud: o.Bud || 3280, P: o.P, verschil: o.P - (o.Bud || 3280), stappen: [{ k: 'vast', waarde: o.vast || 0 }, { k: 'bzu', waarde: o.bzu || 0 }, { k: 'boven', waarde: o.boven || 0 }, { k: 'onder', waarde: o.onder || 0 }, { k: 'zonder', waarde: o.zonder || 0 }] });

test.describe('v542 · punt 2: de budgetbalk', () => {
  test('d · op de getallen van 6 dec: kop, chips in volgorde, som = verschil, groen', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-06' });
    const D = await page.evaluate((b) => budgetBalkData(b, 1074.96, 13, 30, '2026-12-23'), B({ P: 3160, vast: 235, bzu: -170, boven: 237, onder: -422, zonder: 0 }));
    expect(D.kop).toBe('€120 onder'); expect(D.kleur).toBe('green');
    expect(D.chips.map((c) => [c.k, c.v])).toEqual([['potjes', -185], ['vast', 235], ['bzu', -170]]);
    expect(D.chips.map((c) => c.tekst)).toEqual(['−€185 minder uitgegeven aan potjes', '+€235 vaste lasten boven budget', '−€170 budget niet gebruikt']);
    expect(D.chips.map((c) => c.kleur)).toEqual(['green', 'amber', 'blue']);
    expect(D.chips.reduce((a, c) => a + c.v, 0)).toBe(-120);
  });
  test('e · de drie kleuren op de grens, en een chip van EUR 0,50 staat er niet', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-06' });
    const k = await page.evaluate((L) => L.map((b) => budgetBalkData(b, 0, 13, 30, '2026-12-23')).map((D) => ({ kleur: D.kleur, chips: D.chips.map((c) => c.k), kop: D.kop })), [
      B({ P: 3279, onder: -1 }), B({ P: 3279, boven: 1, bzu: -2 }), B({ P: 3281, vast: 1 }), B({ P: 3279.5, onder: -0.5 }), B({ P: 3200, vast: 0.5, onder: -80.5 }), B({ P: 3270, bzu: -10 })]);
    expect(k[0].kleur).toBe('green'); expect(k[1].kleur).toBe('blue'); expect(k[2].kleur).toBe('amber');
    expect(k[0].kop).toBe('€1 onder'); expect(k[2].kop).toBe('€1 boven'); expect(k[3].kop).toBe('op budget');
    expect(k[5].kleur).toBe('green');   // potjes precies 0 en onder budget: groen (de grens van blauw is potjes > 0)
    expect(k[3].chips).toEqual([]); expect(k[4].chips).toEqual(['potjes']);
  });
  test('f · in de app (v568: op Begrijpen): boven de tabs, uit = uitgegevenStand, dag van de periode, deel 3 van de koppelregel = de kop', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-06' });
    const r = await page.evaluate(() => { go('maand'); gripKiesTab('begrijpen'); const e = document.querySelector('#gripBudgetBalk'), T = periodeTegelData(), P = periodeVan(vandaagYMD());
      const U = uitgegevenStand({ start: P.start, eind: vandaagYMD() }), M = margeData(), B = begBrug(maandVooruit());
      const pos = (q) => document.querySelector(q).getBoundingClientRect().top;
      return { vs: +e.dataset.budgetbalk, bud: +e.dataset.bbbudget, verw: +e.dataset.bbverwacht, uit: +e.dataset.bbuit, dag: +e.dataset.bbdag, dagen: +e.dataset.bbdagen,
        stip: document.querySelector('[data-bbvandaag]').style.left, Utot: U.totaal, B: { Bud: B.Bud, P: B.P, vs: B.verschil }, onder: M.koppel.onder,
        volg: [document.querySelector('#gripMeters'), pos('#gripBudgetBalk'), pos('#gripTabs')], chips: [...e.querySelectorAll('[data-budgetchip]')].map((c) => c.dataset.budgetchip), T: !!T }; });
    expect(r.bud).toBe(r.B.Bud); expect(r.verw).toBe(r.B.P); expect(r.vs).toBe(r.B.vs);
    expect(Math.round(r.onder)).toBe(-Math.round(r.vs));
    expect(r.uit).toBeCloseTo(r.Utot, 2);
    expect(r.dag).toBe(13); expect(r.dagen).toBe(30); expect(r.stip).toBe('43.33%');   // 24 nov is dag 1; de kalendermaand zou 6 van 31 zijn
    expect(r.volg[0], 'v568: geen ringen meer in de periode').toBe(null); expect(r.volg[1]).toBeLessThan(r.volg[2]);
    expect(r.chips).toEqual(['potjes', 'vast', 'bzu']);
  });
  test('g · een tik op de balk opent Begrijpen (v568: vanaf Begrijpen zelf); "Als je zo doorgaat" staat niet meer op Zien; geen horizontaal scrollen op 360 en 390', async ({ page }) => {
    for (const w of [360, 390]) {
      await page.setViewportSize({ width: w, height: 800 });
      await S.boot(page, { dag: '2026-12-06' });
      const r = await page.evaluate(() => { go('maand'); window._gripTab = 'zien'; renderMaand();
        const zien = document.querySelector('#gripInhoud').innerText, oud = !!document.querySelector('#gripZoDoorgaat'); if (document.querySelector('#gripBudgetBalk')) throw new Error('v568: de budgetbalk staat niet op Zien'); gripKiesTab('begrijpen'); const e = document.querySelector('#gripBudgetBalk');
        const over = document.documentElement.scrollWidth > document.documentElement.clientWidth || e.scrollWidth > e.clientWidth;
        e.click(); return { zien, oud, over, tab: gripTab(), beg: !!document.querySelector('#gripInhoud [data-griptabinhoud], #gripInhoud') && document.querySelector('#gripInhoud').dataset.griptabinhoud, balkNa: !!document.querySelector('#gripBudgetBalk') }; });
      expect(r.oud).toBe(false); expect(r.zien).not.toMatch(/Als je zo doorgaat/);
      expect(r.over).toBe(false);
      expect(r.tab).toBe('begrijpen'); expect(r.beg).toBe('begrijpen'); expect(r.balkNa).toBe(true);
    }
  });
});

test.describe('v542 · punt 3: budget zonder uitgave naar een vaste last', () => {
  test('h · de regel per potje bij "budget zonder uitgave" opent het potje met "Is dit een vaste last?"; als vaste last valt de staaf weg en verwacht blijft', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-06' });
    const r = await page.evaluate(() => { go('maand'); gripKiesTab('begrijpen');
      const B0 = begBrug(maandVooruit()), k = (B0.bzuP[0] || {}).k;
      const rij = document.querySelector(`[data-begbzu="${k}"]`), tekst = rij ? rij.innerText : '';
      rij.click(); const sheet = !!document.querySelector('#sheet [data-potaardvraag="vast"]'), pot = window._gripPotje; closeSheet();
      const st = (B) => { const g = (x) => { const s = B.stappen.find((y) => y.k === x); return s ? s.waarde : 0; }; return { vast: g('vast'), bzu: g('bzu'), boven: g('boven'), onder: g('onder'), zonder: g('zonder'), P: B.P, Bud: B.Bud }; };
      const voor = st(B0), M0 = margeData().marge;
      const na = potAardSimuleer(k, 'vast', () => st(begBrug(maandVooruit())));
      const M1 = potAardSimuleer(k, 'vast', () => margeData().marge);
      openPotAard(k); document.querySelector('[data-potaardzet]').click();
      const chips = gripBudgetBalkData().chips.map((c) => c.k);
      return { k, tekst, sheet, pot, voor, na, M0, M1, chips }; });
    expect(r.k).toBeTruthy();   // invoermeting: er IS een potje zonder uitgave
    expect(r.tekst).toMatch(/Wordt dit als vaste last betaald\? Tik om het potje als vaste last te tellen\./);
    expect(r.pot).toBe(r.k); expect(r.sheet).toBe(true);
    expect(r.na.bzu).toBe(0); expect(r.na.vast).toBe(r.voor.vast + r.voor.bzu);
    expect([r.na.boven, r.na.onder, r.na.zonder, r.na.P, r.na.Bud]).toEqual([r.voor.boven, r.voor.onder, r.voor.zonder, r.voor.P, r.voor.Bud]);
    expect(r.M1).toBeCloseTo(r.M0, 2);
    expect(r.chips).not.toContain('bzu');
  });
});
