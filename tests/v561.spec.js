/* v561: de marge per salarisperiode (a, b, c) en de staaf vaste lasten per post (d). Fixture tests/v561-stand.js (GECONSTRUEERD); de regels van elke
   voorbije periode staan daar uitgeschreven (PER), niet nagerekend door de app. Sabotages: tools/v561-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v561-stand');
const { PER } = S;
const lijst = (page) => page.evaluate(() => margePerioden());
const sheet = (page) => page.evaluate(() => { go('maand'); try { closeSheet(); } catch (_) {} openMarge(); });

test.describe('v561', () => {
  test('T1 a · de marge per periode is de formule; de uitgave uit het doel staat bij je reserves, de nabetaling apart', async ({ page }) => {
    await S.boot(page);
    const R = await lijst(page), af = R.filter((x) => !x.loopt);
    for (const s of ['2026-08-24', '2026-09-24', '2026-10-26', '2026-11-24']) { const x = af.find((y) => y.start === s); expect(x, s).toBeTruthy();
      expect({ salaris: x.salaris, eenmInk: x.eenmInk, vast: x.vast, uit: x.uit, eenmalig: x.eenmalig, inleg: x.inleg, marge: x.marge, reserves: x.reserves }, s).toEqual(PER[s]);
      expect(x.marge).toBe(PER[s].salaris - PER[s].vast - PER[s].uit - PER[s].inleg - PER[s].eenmalig); }
    expect(af.find((x) => x.start === '2026-09-24').posten).toEqual([{ naam: 'Verbouwing', soort: 'doel', n: 1, bedrag: 600 }]);
    expect(af.find((x) => x.start === '2026-10-26').posten).toEqual([{ naam: 'Gemeente Voorbeeld', soort: 'res', n: 1, bedrag: 80 }]);
    // en zo staat het in de opbouw
    await sheet(page);
    const o = await page.evaluate(() => { const e = document.querySelector('[data-margeopbouw="2026-10-26"]'), k = {}; e.querySelectorAll('[data-opbouw]').forEach((x) => { k[x.dataset.opbouw] = +x.dataset.bedrag; }); const d = e.style.display; document.querySelector('[data-margeperiode="2026-10-26"]').click();
      return { k, d, open: e.style.display, doel: document.querySelector('[data-margeopbouw="2026-09-24"] [data-reservepost="doel"]').textContent }; });
    expect(o.d).toBe('none'); expect(o.open).toBe('');
    expect(o.k).toEqual({ salaris: 5000, vast: 1120, uit: 4200, inleg: 1100, eenmalig: 250, marge: -1670, eenmink: 2400, reserves: 80 });
    expect(o.doel).toContain('Verbouwing'); expect(o.doel).toContain('€600');
  });

  test('T1 b · zonder afspraak is de inleg gemeten, en dat staat erbij', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(({ SPAAR }) => { SET.salVerdelingOud = {}; SET.salVerdeling = Object.assign({}, SET.salVerdeling, { salYM: '2026-12' }); const t = { id: '', date: '2026-09-25', amount: 350, acc: SPAAR, name: 'Eigen overboeking', desc: 'OVERBOEKING V561', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'intern'; TX.push(t); save(); buildAccMeta();
      const x = margePerioden().find((y) => y.start === '2026-09-24'); openMarge(); return { x, t: document.querySelector('[data-margeopbouw="2026-09-24"] [data-opbouw="inleg"]').textContent }; }, { SPAAR: S.SPAAR });
    expect(r.x.inlegBron).toBe('gemeten'); expect(r.x.inleg).toBe(350); expect(r.x.marge).toBe(5000 - 1120 - 1300 - 350); expect(r.t).toContain('gemeten');
  });

  test('T2 · de laatste staaf is margeData() en het getal van de tegel, en de opbouw telt daar precies op uit', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { go('maand'); const tegel = +document.querySelector('[data-meter="marge"]').dataset.marge; openMarge(); const L = [...document.querySelectorAll('[data-margestaaf]')], e = L[L.length - 1], o = {}; document.querySelectorAll(`[data-margeopbouw="${e.dataset.margestaaf}"] [data-opbouw]`).forEach((x) => { o[x.dataset.opbouw] = +x.dataset.bedrag; });
      return { tegel, staaf: +e.dataset.marge, loopt: 'loopt' in e.dataset, md: margeData().marge, o, n: L.filter((x) => 'loopt' in x.dataset).length }; });
    expect(r.loopt).toBe(true); expect(r.n).toBe(1); expect(r.staaf).toBe(r.md); expect(Math.round(r.staaf)).toBe(r.tegel);
    expect(r.o.salaris + (r.o.eenmaligmee || 0) - r.o.vast - r.o.uit - r.o.inleg - r.o.eenmalig).toBeCloseTo(r.md, 2); expect(r.o.inleg).toBeGreaterThan(0);
  });

  test('T2 b · eenmalig inkomen van een vroeg salaris staat apart; een uitgave uit een doel met het label eenmalig drukt ook lopend niet op de marge', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(({ BET }) => { 
      const s = TX.find((t) => t.name === 'Werkgever' && t.date.slice(0, 10) === '2026-12-21'); s.amount += 1000; categorize(s); SET.salSplit = { vast: 6000, key: recurKey(s), naam: 'Werkgever', marge: 0 }; SET.salSplitAntw = { [s.id]: { verg: 0, eenmalig: 1000 } }; SET.manualBal[s.acc] += 1000;
      const k = { id: '', date: '2026-12-28', amount: -300, acc: BET, name: 'Verf Voorbeeld', desc: 'BETALING VERF V561', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(k); OVR[k.id] = 'overig'; TX.push(k); SET.uitDoel[k.id] = { doel: 'gv561', bedrag: 300 }; SET.eenmaligOk[k.id] = { op: '2026-12-29' }; SET.manualBal[BET] -= 300; save(); buildAccMeta(); window._rekV = null;
      const x = margePerioden().slice(-1)[0]; return { x, uitDoel: margeData().uitDoel }; }, { BET: S.BET });
    expect(r.uitDoel).toBe(300); expect(r.x.reserves).toBe(300); expect(r.x.eenmalig).toBe(0); expect(r.x.eenmInk).toBe(1000); expect(r.x.vroeg).toBe('2026-12-21');
  });

  test('T3 · na het afsluiten blijft de marge gelijk, ook als een boeking daarna anders wordt ingedeeld', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { const nov = () => margePerioden().find((x) => x.start === '2026-11-24'), voor = nov(); const leeg = !SET.margeVast;
      periodeAfsluiten('P:2026-11-24'); const vast = Object.keys(SET.margeVast || {}).sort(), na = nov();
      const t = TX.find((x) => x.name === 'Winkel Voorbeeld 11'); OVR[t.id] = 'intern'; save(); render();
      return { leeg, voor: voor.marge, vast, na: na.marge, later: nov().marge, live: margePeriodeKern(vorigePeriode(periodeVan(vandaagYMD()))).marge, nogEens: margeVastLeg() }; });
    expect(r.leeg).toBe(true); expect(r.voor).toBe(1280); expect(r.na).toBe(1280);
    expect(r.live, 'de herindeling verandert de som wel').toBe(1280 + 1300);
    expect(r.later).toBe(1280); expect(r.vast).toContain('2026-11-24'); expect(r.vast).toContain('2026-08-24'); expect(r.vast).not.toContain('2026-12-24'); expect(r.nogEens).toBe(false);
  });

  test('T4 · "Hoe vast ben je?" telt alleen de voorbije periodes; met een periode "nog te weinig perioden"', async ({ page }) => {
    await S.boot(page, null, { zes: true });
    await sheet(page);
    const r = await page.evaluate(() => { const e = document.querySelector('[data-vastheid]'); return { p: +e.dataset.vastheid, n: +e.dataset.n, g: +e.dataset.gemiddeld, t: e.parentElement.innerText.replace(/\s+/g, ' ').trim() }; });
    const V = Object.values(PER).map((x) => x.marge), g = Math.round(V.reduce((a, x) => a + x, 0) / V.length);
    expect(r).toEqual({ p: 4, n: 5, g, t: `Hoe vast ben je? 4 van de 5 perioden positief · gemiddeld +€${g.toLocaleString('nl-NL')}` });
  });
  test('T4 b · met een voorbije periode staat er geen gemiddelde', async ({ page }) => {
    await S.boot(page, null, { een: true });
    await sheet(page);
    const r = await page.evaluate(() => ({ n: document.querySelectorAll('[data-margestaaf]').length, t: document.querySelector('[data-vastheid]').parentElement.innerText.replace(/\s+/g, ' ').trim() }));
    expect(r).toEqual({ n: 2, t: 'Hoe vast ben je? nog te weinig perioden' });
  });

  test('b · de tegel noemt de vorige periode en een tik opent het sheet', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { go('maand'); const t = document.querySelector('[data-meter="marge"]'), v = t.querySelector('[data-margevorige]').innerText.replace(/\s+/g, ' '); t.click(); return { v, open: !!document.querySelector('#margePerioden') }; });
    expect(r).toEqual({ v: 'vorige periode +€1.280', open: true });
  });

  test('T5 · per post verwacht tegen budget; alleen een gestopte post zonder opvolger heet "oude … (gestopt)"', async ({ page }) => {
    await S.boot(page, null, { brug: true });
    const r = await page.evaluate(() => { const V = maandVooruit(), B = begBrug(V), d = document.createElement('div'); d.innerHTML = gripBegrijpenWaarom(V); const e = d.querySelector('[data-begrow="vast"]'), rij = (q) => { const x = e.querySelector(q); return x ? x.textContent.replace(/\s+/g, ' ').trim() : null; };
      const pp = V.vastePotjes.find((x) => x.k === 'huur');
      return { t: e.textContent, abo: rij('[data-begvastpostd="abonnement"]'), polis: rij('[data-begvastrest="verzekering"]'), huur: rij('[data-begvastpostd="huur"],[data-begvastrest="huur"]'), terug: rij('[data-begvastterug="huur"]'), klein: rij('[data-begvastoverig]'),
        rest: B.restRegels.map((x) => x.naam), som: B.restSom + B.vastPost.reduce((a, x) => a + x.d, 0) + B.terugLos.reduce((a, x) => a + x.d, 0) + B.vastKlein, staaf: B.gVast.d, huurRuw: pp.eindR, huurDet: B.vastDet.find((x) => x.k === 'huur'), vak: d.textContent }; });
    expect(r.rest).toEqual(['oude verzekeringen (gestopt)']);
    expect(r.t.match(/oude /g)).toHaveLength(1);
    expect(r.abo).toBe('Abonnementenverwacht €60 · budget €100−€40');
    expect(r.polis).toContain('verwacht €0 · budget €90'); expect(r.polis).toContain('−€90');
    /* Huur: het potje verrekende de terugbetaling van de gestopte opslag (1.540 − 28,40), en leek daardoor goedkoper; nu 1.540 tegen 1.540 */
    expect(r.huurRuw).toBeCloseTo(1511.6, 2); expect(r.huurDet).toMatchObject({ fc: 1540, bud: 1540, d: 0 }); expect(r.huur).toBe(null);
    expect(r.terug).toContain('Terugbetaling Opslag Voorbeeld'); expect(r.terug).toContain('−€28'); expect(r.klein).toMatch(/^overige · /);
    expect(r.som).toBe(r.staaf); expect(r.staaf).toBeLessThan(0);
  });

  test('T5 b · verschillen onder EUR 5 staan samen als "overige"', async ({ page }) => {
    await S.boot(page, null, { brug: true });
    const r = await page.evaluate(() => { SET.budgets.sport = 122; SET.potAard.sport = 'vast'; delete SET.periodeBudgetVast; save(); const B = begBrug(maandVooruit()), d = document.createElement('div'); d.innerHTML = begStaafDetail(B, maandVooruit()); return { s: B.vastDet.find((x) => x.k === 'sport').d, los: B.vastPost.map((x) => x.k), t: d.querySelector('[data-begvastoverig]').textContent }; });
    expect(r.s).toBe(-2); expect(r.los).toEqual(['abonnement']); expect(r.t).toBe('overige · −€2');
  });

  for (const [w, h] of [[393, 740], [360, 700]]) test(`pasvorm ${w}x${h} · tegel en sheet met zes perioden: geen bedrag over twee regels`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await S.boot(page, null, { zes: true });
    /* een bedrag van vijf cijfers in een voorbije periode is het breedste geval */
    await page.evaluate(() => { const P = margePeriode(vorigePeriode(periodeVan(vandaagYMD()))); SET.margeVast = { [P.start]: Object.assign({}, P, { marge: -23456, reserves: 12345 }) }; save(); go('maand'); });
    const f = `(sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length).map((e) => { const r = document.createRange(); r.selectNodeContents(e); const L = [...r.getClientRects()], b = e.getBoundingClientRect(); return { t: e.textContent, regels: new Set(L.map((x) => Math.round(x.top))).size, buiten: b.right > innerWidth + 0.5 || b.left < -0.5, breed: r.getBoundingClientRect().width }; })`;
    const tegel = await page.evaluate(`(${f})('[data-meter="marge"] .gm-v, [data-margevorige] b')`);
    expect(tegel).toHaveLength(2); for (const x of tegel) { expect(x.regels, x.t).toBe(1); expect(x.buiten).toBe(false); }
    const T = await page.evaluate(() => { const e = document.querySelector('[data-meter="marge"]'); return e.scrollWidth <= e.clientWidth; }); expect(T).toBe(true);
    await page.evaluate(() => { openMarge(); document.querySelectorAll('#margePerioden [data-margeperiode]').forEach((e) => e.click()); });
    const r = await page.evaluate(`(${f})('#margePerioden [data-margeb]')`), kol = await page.evaluate(() => { const K = [...document.querySelectorAll('[data-margestaaf]')]; return { n: K.length, past: K.every((k) => [...k.querySelectorAll('[data-margeb]')].every((e) => e.scrollWidth <= k.clientWidth + 1)), sheet: document.querySelector('#sheet').scrollWidth <= document.querySelector('#sheet').clientWidth }; });
    expect(kol).toEqual({ n: 6, past: true, sheet: true }); expect(r.length).toBeGreaterThan(40);
    for (const x of r) { expect(x.regels, x.t).toBe(1); expect(x.buiten, x.t).toBe(false); }
  });

  test('de periodes worden een keer per datastand gerekend (sleutel _dataGen), en het tekenen schrijft niets', async ({ page }) => {
    await S.boot(page, null, { zes: true });
    const r = await page.evaluate(() => { let n = 0; const o = margePeriodeKern; margePeriodeKern = (P) => { n++; return o(P); }; save(); maandVooruit(); const oud = JSON.parse(JSON.stringify(SET)); openMarge(); const een = n, gelijk = Object.keys(SET).filter((k) => JSON.stringify(SET[k]) !== JSON.stringify(oud[k])); closeSheet(); openMarge(); renderMaand(); openMarge(); const drie = n; save(); openMarge(); return { een, drie, na: n, gelijk }; });
    expect(r).toEqual({ een: 5, drie: 5, na: 10, gelijk: [] });
  });
});
