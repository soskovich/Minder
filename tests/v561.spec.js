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
    expect(o.k).toEqual({ salaris: 5000, vast: 1120, uit: 4200, inleg: 1100, eenmalig: 250, marge: -1670, eenmink: 2400, reserves: 80, doeluitinkomen: 80 });
    expect(o.doel).toContain('Verbouwing'); expect(o.doel).toContain('€600');
  });

  test('T1 b · zonder afspraak is de inleg gemeten, en dat staat erbij', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(({ SPAAR, BET }) => { SET.salVerdelingOud = {}; SET.salVerdeling = Object.assign({}, SET.salVerdeling, { salYM: '2026-12' }); const af = { id: '', date: '2026-09-25', amount: -350, acc: BET, name: 'Eigen overboeking', desc: 'OVERBOEKING V561 AF', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(af); OVR[af.id] = 'intern'; TX.push(af); const t = { id: '', date: '2026-09-25', amount: 350, acc: SPAAR, name: 'Eigen overboeking', desc: 'OVERBOEKING V561', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'intern'; TX.push(t); save(); buildAccMeta();
      const x = margePerioden().find((y) => y.start === '2026-09-24'); openMarge(); return { x, t: document.querySelector('[data-margeopbouw="2026-09-24"] [data-opbouw="inleg"]').textContent }; }, { SPAAR: S.SPAAR, BET: S.BET });
    expect(r.x.inlegBron).toBe('gemeten'); expect(r.x.inleg).toBe(450); expect(r.x.marge).toBe(5000 - 1120 - 1300 - 450);   /* 350 gestort en 100 belegd */ expect(r.t).toContain('gemeten');
  });

  test('T2 · de laatste staaf is margeData() en het getal bovenaan Zien (v568), en de opbouw telt daar precies op uit', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { go('maand'); const tegel = Math.round(margeData().marge); if (+document.querySelector('#gripTop').dataset.over !== Math.round(margeData().over)) throw new Error('Zien toont niet margeData().over'); openMarge();   // v568: bovenaan Zien staat over (met eenmalig geld), de staaf is zonder
      const L = [...document.querySelectorAll('[data-margestaaf]')], e = L[L.length - 1], o = {}; document.querySelectorAll(`[data-margeopbouw="${e.dataset.margestaaf}"] [data-opbouw]`).forEach((x) => { o[x.dataset.opbouw] = +x.dataset.bedrag; });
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
      return { leeg, voor: voor.marge, vast, na: na.marge, later: nov().marge, live: margePeriodeKern(vorigePeriode(periodeVan(vandaagYMD()))).marge, nogEens: margeVastLeg('2026-11-24') }; });
    expect(r.leeg).toBe(true); expect(r.voor).toBe(1280); expect(r.na).toBe(1280);
    expect(r.live, 'de herindeling verandert de som wel').toBe(1280 + 1300);
    expect(r.later).toBe(1280); expect(r.vast, 'alleen de periode die je afsluit').toEqual(['2026-11-24']); expect(r.nogEens).toBe(false);
  });

  test('T6 · zonder bewaarde verdeling is de inleg gemeten, en een ander plan verandert een voorbije periode niet', async ({ page }) => {
    await S.boot(page, null, { gemeten: true });
    const r = await page.evaluate(() => { const af = () => margePerioden().filter((x) => !x.loopt).map((x) => ({ start: x.start, bron: x.inlegBron, inleg: x.inleg, marge: x.marge })), voor = af();
      SET.salVerdeling.opzij = 1500; SET.salVerdeling.reserveringen = 900; SET.salVerdeling.vorige.opzij = 250; SET.assets[0].per = 400; SET.savingAmount = 77; save(); buildAccMeta(); return { voor, na: af() }; });
    for (const s in S.GEM) expect(r.voor.find((x) => x.start === s), s).toEqual({ start: s, bron: 'gemeten', inleg: S.GEM[s], marge: PER[s].salaris - PER[s].vast - PER[s].uit - S.GEM[s] });
    expect(r.na).toEqual(r.voor);
  });
  /* ronde 3: de gemeten inleg is wat er netto uit je inkomen naar je lagen ging. r = [rekening, dag, bedrag, naam, categorie]; basis: november in o.gemeten (GEM) */
  const NOV = '2026-11-24', M0 = PER[NOV].salaris - PER[NOV].vast - PER[NOV].uit - S.GEM[NOV];
  const stroom = (page, R, extra) => page.evaluate(({ R, extra, NOV, BET }) => { R.forEach(([acc, d, a, n, cat], i) => { const t = { id: '', date: d, amount: a, acc, name: n, desc: n.toUpperCase() + ' R3 ' + i, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); if (cat) OVR[t.id] = cat; TX.push(t); });
    if (extra === 'uitgave') { const t = { id: '', date: '2026-12-04', amount: -800, acc: BET, name: 'Badkamer Voorbeeld', desc: 'BETALING BADKAMER R3', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'overig'; SET.uitDoel[t.id] = { doel: 'gv561', bedrag: 800 }; TX.push(t); }
    save(); applyOwnAccounts(); buildAccMeta(); save(); const x = margePerioden().find((y) => y.start === NOV); openMarge(); const o = {}; document.querySelectorAll(`[data-margeopbouw="${NOV}"] [data-opbouw]`).forEach((e) => { o[e.dataset.opbouw] = +e.dataset.bedrag; });
    return { inleg: x.inleg, eenm: x.eenmInk, uit: x.uit, reserves: x.reserves, marge: x.marge, A: x.aansluiting, door: x.inlegDoor, o, som: o.salaris - o.vast - o.uit - o.inleg + (o.inlegdoor || 0) - o.eenmalig }; }, { R, extra, NOV, BET: S.BET });
  /* in o.gemeten komen de stortingen van de verdeling van een rekening die niet in de gegevens staat; voor de aansluiting krijgen ze hun andere kant */
  const dicht = (page) => page.evaluate(({ MAIN }) => { for (const t of TX.filter((x) => x.name === 'Income Sorter')) { const k = { id: '', date: t.date, amount: -t.amount, acc: MAIN, name: 'Income Sorter', desc: 'SORTER AF ' + t.id, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(k); OVR[k.id] = 'intern'; TX.push(k); } save(); }, { MAIN: S.MAIN });
  const over = (van, naar, d, a, n) => [[van, d, -a, n || 'Eigen overboeking', 'intern'], [naar, d, a, n || 'Eigen overboeking', 'intern']];

  test('T10 a · storting van je betaalrekening telt, van spaar naar spaar niet, ook niet een dag later of met alleen de naam', async ({ page }) => {
    await S.boot(page, null, { gemeten: true });
    const r = await stroom(page, [...over(S.BET, S.SPAAR, '2026-11-26', 500), ...over(S.SPAAR, S.RES, '2026-11-27', 3000), [S.SPAAR, '2026-11-30', -900, 'Eigen overboeking', 'intern'], [S.RES, '2026-12-01', 900, 'Eigen overboeking', 'intern'], [S.SPAAR, '2026-12-02', 3840, 'From Buffer Oud to Spaarpot', 'intern']]);
    expect(r.inleg).toBe(S.GEM[NOV] + 500); expect(r.marge).toBe(M0 - 500); expect(r.eenm).toBe(0); expect(r.som).toBeCloseTo(r.marge, 2);
  });
  test('T10 b · een opname die dezelfde periode terugkomt telt niet, en netto negatief is de inleg nul', async ({ page }) => {
    await S.boot(page, null, { gemeten: true });
    const heen = [...over(S.SPAAR, S.BET, '2026-12-01', 700), ...over(S.BET, S.SPAAR, '2026-12-10', 700)];
    const a = await stroom(page, heen); expect(a.inleg).toBe(S.GEM[NOV]); expect(a.marge).toBe(M0);
    const b = await stroom(page, over(S.SPAAR, S.BET, '2026-12-12', 5000)); expect(b.inleg).toBe(0); expect(b.marge).toBe(M0 + S.GEM[NOV]); expect(b.reserves).toBe(0);
  });
  test('T11 b · geld van een rekening die Minder niet kent, doorgezet naar spaar: eenmalig inkomen en inleg, de marge blijft gelijk', async ({ page }) => {
    await S.boot(page, null, { gemeten: true });
    const r = await stroom(page, [[S.BET, '2026-12-02', 2500, 'Rekening Elders', 'intern'], ...over(S.BET, S.SPAAR, '2026-12-02', 2500)]);
    expect(r.eenm).toBe(2500); expect(r.inleg).toBe(S.GEM[NOV] + 2500); expect(r.marge).toBe(M0); expect(r.o.inlegdoor).toBe(2500); expect(r.som).toBeCloseTo(r.marge, 2);
  });
  test('T11 c · ook van je holding, via een andere rekening of in delen; wat je niet doorzet is alleen eenmalig inkomen', async ({ page }) => {
    await S.boot(page, null, { gemeten: true });
    await page.evaluate(() => { kennisZet('holding|' + recurKey({ name: 'Holding Voorbeeld', desc: '' }), { soort: 'holding', partij: 'Holding Voorbeeld' }); });
    /* de holding betaalt op Leefgeld, dezelfde dag gaat hetzelfde bedrag van Betaal naar spaar: dat is geen paar */
    const a = await stroom(page, [[S.LEEF, '2026-12-02', 2500, 'Holding Voorbeeld', 'intern'], ...over(S.BET, S.SPAAR, '2026-12-02', 2500)]);
    expect({ e: a.eenm, i: a.inleg, m: a.marge }).toEqual({ e: 2500, i: S.GEM[NOV] + 2500, m: M0 });
    const b = await stroom(page, [[S.LEEF, '2026-12-08', 1000, 'Holding Voorbeeld', 'intern'], ...over(S.LEEF, S.SPAAR, '2026-12-09', 640)]);
    expect({ e: b.eenm, i: b.inleg, m: b.marge }).toEqual({ e: 3500, i: S.GEM[NOV] + 3140, m: M0 });
    /* evenveel van de holding als er toevallig van een andere eigen rekening ging: toch van buiten */
    const c = await stroom(page, [[S.LEEF, '2026-12-14', 1800, 'Holding Voorbeeld', 'intern'], [S.BET, '2026-12-14', -1800, 'Eigen overboeking', 'intern']]);
    expect(c.eenm).toBe(5300);
  });
  /* ronde 4 vervangt de keuze van ronde 3: de inleg volgt je laag-rekeningen, dus elke opname verlaagt hem, ook een die je uit een doel besteedde. De
     uitgave staat dan bij je reserves. Zonder het doel is het een gewone uitgave en drukt zij wel op de marge. */
  test('T12 c · een opname verlaagt de inleg, ook als je er iets uit een doel mee betaalde; de aansluiting klopt in beide gevallen', async ({ page }) => {
    await S.boot(page, null, { gemeten: true }); await dicht(page);
    const r = await stroom(page, [...over(S.BET, S.SPAAR, '2026-11-26', 1000), ...over(S.SPAAR, S.BET, '2026-12-03', 800)], 'uitgave');
    expect({ i: r.inleg, res: r.reserves, uit: r.uit, m: r.marge }).toEqual({ i: S.GEM[NOV] + 200, res: 800, uit: PER[NOV].uit, m: M0 - 200 });
    expect(r.A).toMatchObject({ sluit: true, verschil: 0, uitInkomen: 0 });
    const g = await page.evaluate((NOV) => { SET.uitDoel = {}; save(); const x = margePerioden().find((y) => y.start === NOV); return { i: x.inleg, res: x.reserves, uit: x.uit, m: x.marge, v: x.aansluiting.verschil }; }, NOV);
    expect(g).toEqual({ i: S.GEM[NOV] + 200, res: 0, uit: PER[NOV].uit + 800, m: M0 - 1000, v: 0 });
  });

  /* ===== ronde 4 ===== */
  test('T13 a · een betaling van een laag-rekening verlaagt de inleg niet, een overboeking met een andere categorie wel', async ({ page }) => {
    await S.boot(page, null, { gemeten: true }); await dicht(page);
    const stort = over(S.BET, S.SPAAR, '2026-11-26', 1000), direct = [S.SPAAR, '2026-12-03', -500, 'Loodgieter Voorbeeld', 'overig'];
    /* 300 naar een eigen rekening, aan beide kanten op Overig; en 200 naar iemand anders (persoonlijk, zonder budget) */
    const anders = [[S.SPAAR, '2026-12-05', -300, 'Eigen overboeking', 'overig'], [S.BET, '2026-12-05', 300, 'Eigen overboeking', 'overig']], pers = [S.SPAAR, '2026-12-07', -200, 'Iemand Voorbeeld', 'persoonlijk'];
    const r = await stroom(page, [...stort, direct, ...anders]);
    expect(r.A.dLaag).toBe(500 + 1000 - 500 - 300);   /* 500: wat er in deze stand al via de verdeling bijkwam */
    expect(r.inleg - 100, 'dLaag + de rechtstreekse betaling (en 100 beleggen)').toBe(r.A.dLaag + 500);
    expect({ i: r.inleg, res: r.reserves, uit: r.uit, m: r.marge }).toEqual({ i: S.GEM[NOV] + 700, res: 500, uit: PER[NOV].uit, m: M0 - 700 });
    expect(r.A).toMatchObject({ sluit: true, verschil: 0, resBetaal: 0 });
    expect(await page.evaluate((NOV) => document.querySelector(`[data-margeopbouw="${NOV}"] [data-reservepost="rek"]`).textContent, NOV)).toContain('direct van je spaarrekening');
    const p = await stroom(page, [pers]);
    expect(p.inleg).toBe(S.GEM[NOV] + 500); expect(p.A).toMatchObject({ sluit: false, verschil: -200 }); expect(p.A.posten.map((x) => [x.naam, x.bedrag])).toEqual([['Iemand Voorbeeld', -200]]);
    /* een opgenomen categorie aan een kant alleen: de bijschrijving staat op Eigen rekening */
    const q = await stroom(page, [[S.SPAAR, '2026-12-09', -150, 'Naar betaal', 'overig'], [S.BET, '2026-12-10', 150, 'Van spaar', 'intern']]);
    expect(q.inleg).toBe(S.GEM[NOV] + 350); expect(q.uit).toBe(PER[NOV].uit); expect(q.eenm).toBe(0);
  });

  test('T14 b · het eenmalige deel van je salaris, binnen een week naar spaar: de marge is gelijk aan een periode zonder allebei', async ({ page }) => {
    await S.boot(page, null, { gemeten: true }); await dicht(page);
    await page.evaluate(({ MAIN }) => { const s = TX.find((t) => t.acc === MAIN && t.name === 'Werkgever' && t.date.slice(0, 7) === '2026-11'); s.amount += 2000; categorize(s); SET.onregelmatig = {}; SET.salEenmalig = {}; save(); window.__sal = s.id; }, { MAIN: S.MAIN });
    const open = await stroom(page, over(S.MAIN, S.SPAAR, '2026-11-27', 2000));
    expect(open.door, 'zonder antwoord geen bron').toBe(0);
    await page.evaluate(() => { const s = TX.find((t) => t.name === 'Werkgever' && t.date.slice(0, 7) === '2026-11'); margeSalAntw(s.id, 2000); });
    const r = await stroom(page, []);
    expect({ e: r.eenm, i: r.inleg, door: r.o.inlegdoor, m: r.marge }).toEqual({ e: 2000, i: S.GEM[NOV] + 2000, door: 2000, m: M0 }); expect(r.som).toBeCloseTo(r.marge, 2); expect(r.A.verschil).toBe(0);
    /* na een week niet meer; de verdeling van je salaris zelf (Income Sorter) is geen eenmalig geld */
    const l = await page.evaluate(({ NOV }) => { for (const t of TX) if (Math.abs(t.amount) === 2000) t.date = '2026-12-10'; save(); const x = margePerioden().find((y) => y.start === NOV); return x.inlegDoor; }, { NOV }); expect(l).toBe(0);
  });
  test('T14 b · een storting groter dan het eenmalige deel telt voor dat deel; en een antwoord na het afsluiten telt ook', async ({ page }) => {
    await S.boot(page, null, { gemeten: true }); await dicht(page);
    await page.evaluate(({ MAIN }) => { const s = TX.find((t) => t.acc === MAIN && t.name === 'Werkgever' && t.date.slice(0, 7) === '2026-11'); s.amount += 2000; categorize(s); SET.onregelmatig = {}; SET.salEenmalig = {}; save(); }, { MAIN: S.MAIN });
    await stroom(page, over(S.MAIN, S.SPAAR, '2026-11-27', 2600));
    const r = await page.evaluate(({ NOV }) => { periodeAfsluiten('P:' + NOV); const voor = margePerioden().find((y) => y.start === NOV), v = { vast: !!voor.vast_, m: voor.marge, vraag: voor.salVraag.length }; const s = TX.find((t) => t.name === 'Werkgever' && t.date.slice(0, 7) === '2026-11'); margeSalAntw(s.id, 2000); const x = margePerioden().find((y) => y.start === NOV); return { v, m: x.marge, door: x.inlegDoor, e: x.eenmInk, vast: !!x.vast_ }; }, { NOV });
    expect(r.v).toEqual({ vast: true, m: M0 + 2000 - 2600, vraag: 1 }); expect(r).toMatchObject({ m: M0 - 600, door: 2000, e: 2000, vast: true });
  });

  /* T15: sep, okt en nov, elke periode met salaris, vaste lasten, potjes, 800 inleg in twee delen, een doeluitgave vanaf betaal en een betaling van spaar */
  const T15 = [['2026-09', 412.35, 250.5], ['2026-10', 300.1, 75.25], ['2026-11', 120.99, 333.33]];
  const t15 = (page) => page.evaluate(({ T15, BET, MAIN, SPAAR, RES }) => { let i = 0; const add = (acc, d, a, n, cat) => { const t = { id: '', date: d, amount: a, acc, name: n, desc: n.toUpperCase() + ' R4 ' + i++, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = cat; TX.push(t); return t; };
    for (const [m, doel, spaar] of T15) { const d = m + '-27'; add(MAIN, d, -700, 'Eigen overboeking', 'intern'); add(SPAAR, d, 700, 'Eigen overboeking', 'intern'); add(MAIN, d, -100, 'Eigen overboeking', 'intern'); add(RES, d, 100, 'Eigen overboeking', 'intern');
      const k = add(BET, m + '-28', -doel, 'Tegels Voorbeeld', 'overig'); SET.uitDoel[k.id] = { doel: 'gv561', bedrag: doel }; add(SPAAR, m + '-29', -spaar, 'Dakdekker Voorbeeld', 'overig'); }
    save(); applyOwnAccounts(); buildAccMeta(); save(); openMarge(); return margePerioden().filter((x) => x.start >= '2026-09').map((x) => x.loopt ? { loopt: true, A: x.aansluiting } : { start: x.start, A: x.aansluiting, inleg: x.inleg, bron: x.inlegBron, reserves: x.reserves, marge: x.marge, niet: !!document.querySelector(`[data-margestaaf="${x.start}"][data-sluitniet]`), aansl: document.querySelector(`[data-margeopbouw="${x.start}"] [data-margeaansl]`).textContent, di: +(document.querySelector(`[data-margeopbouw="${x.start}"] [data-opbouw="doeluitinkomen"]`) || { dataset: {} }).dataset.bedrag }); }, { T15, BET: S.BET, MAIN: S.MAIN, SPAAR: S.SPAAR, RES: S.RES });
  test('T15 c · de aansluiting sluit per periode op de cent, met een doeluitgave vanaf betaal en een betaling van spaar', async ({ page }) => {
    await S.boot(page, null, { gemeten: true }); await dicht(page);
    const R = await t15(page); expect(R.length).toBe(4); expect(R[3].A || null).toBeNull();
    for (const [k, [m, doel, spaar]] of T15.entries()) { const x = R[k], P = PER[x.start], oud = { '2026-09': 700 + 200 + 50, '2026-10': 0, '2026-11': 400 + 100 }[m], res = P.reserves;
      expect(x.start.slice(0, 7)).toBe(m); expect(x.bron).toBe('gemeten');
      /* met de hand: wat er op Main, Betaal en Leefgeld bij- en afging */
      const betaal = P.salaris + P.eenmInk - P.vast - P.uit - P.eenmalig - 100 - res - oud - 800 - doel;
      expect(x.A.dBetaal, m).toBeCloseTo(betaal, 2); expect(x.A.verwacht, m).toBeCloseTo(betaal, 2); expect(x.A.verschil, m).toBe(0); expect(x.A.sluit).toBe(true); expect(x.A.posten).toEqual([]);
      expect(x.inleg, 'de betaling van spaar verlaagt de inleg niet').toBeCloseTo(800 + 100 + oud, 2); expect(x.A.dLaag).toBeCloseTo(800 + oud + (m === '2026-09' ? 3 : 0) - spaar, 2); expect(x.reserves).toBeCloseTo(res + doel + spaar, 2);
      expect(x.niet).toBe(false); expect(x.aansl).toContain('Sluit aan'); expect(x.di, 'uit je doel, betaald uit inkomen').toBeCloseTo(doel + res, 2); expect(x.A.resSoort, 'de betaling van spaar telt hier niet').toBe(m === '2026-10' ? 'doel of reservering' : 'doel'); }
  });
  test('T15 c · een boeking die nergens in de opbouw staat: "sluit niet aan" met die boeking, en een stippellijn-staaf', async ({ page }) => {
    await S.boot(page, null, { gemeten: true }); await dicht(page); await t15(page);
    const A = await page.evaluate(({ BET }) => { for (const [d, a, n] of [['2026-12-02', -900, 'Rekening Onbekend'], ['2026-12-03', -40, 'Rekening Klein'], ['2026-10-05', -20, 'Rekening Mini']]) { const t = { id: '', date: d, amount: a, acc: BET, name: n, desc: n.toUpperCase(), typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'intern'; TX.push(t); } save(); openMarge();
      const x = margePerioden().find((y) => y.start === '2026-11-24'), s = margePerioden().find((y) => y.start === '2026-09-24'), e = document.querySelector('[data-margeopbouw="2026-11-24"] [data-margeaansl]'), L = document.querySelector('[data-margeaanslposten="2026-11-24"]'), dicht = L.style.display; e.click();
      return { v: x.aansluiting.verschil, m: x.marge, s: [s.aansluiting.verschil, s.aansluiting.sluit], t: e.textContent, dicht, open: L.style.display, L: [...L.querySelectorAll('[data-aanslpost]')].map((y) => +y.dataset.aanslpost), niet: [...document.querySelectorAll('[data-margestaaf][data-sluitniet]')].map((y) => y.dataset.margestaaf), rand: getComputedStyle(document.querySelector('[data-margestaaf="2026-11-24"] [data-staafmarge]')).outlineStyle, leg: !!document.querySelector('[data-legendaniet]') }; }, { BET: S.BET });
    expect(A.v).toBe(-940); expect(A.t).toContain('sluit niet aan · €940 verschil ›'); expect(A.dicht).toBe('none'); expect(A.open).toBe(''); expect(A.L).toEqual([-900, -40]);
    expect(A.niet).toEqual(['2026-11-24']); expect(A.rand).toBe('dotted'); expect(A.leg).toBe(true); expect(A.s, 'onder de grens van 25').toEqual([-20, true]);
  });
  test('T15 c · contant: een opname en een telling, en rente op spaar, houden de aansluiting op nul', async ({ page }) => {
    await S.boot(page, null, { gemeten: true }); await dicht(page);
    const r = await stroom(page, [[S.BET, '2026-12-01', -250, 'Geldmaat Voorbeeld', ''], [S.SPAAR, '2026-12-01', 4.2, 'Rente Voorbeeld', 'rente'], [S.SPAAR, '2026-12-02', -60, 'Geldmaat Voorbeeld', '']]);
    expect(r.A.verschil).toBe(0); expect(r.inleg).toBe(S.GEM[NOV] - 60);
    /* met een potje Contant en een telling van 100: van de 310 is er 210 uitgegeven, 100 zit nog in je portemonnee */
    await page.evaluate(() => { SET.budgets[CONTANT_CAT] = 300; SET.contantHist = [{ datum: '2026-12-23', stand: 100, op: 1 }]; save(); });
    const k = await stroom(page, []); expect(k.A.contant).toBe(-100); expect(k.A.verschil).toBe(0);
  });
  test('de run draagt de aansluiting als controle', async ({ page }) => {
    await S.boot(page, null, { gemeten: true }); await dicht(page); await t15(page);
    const c = () => page.evaluate(() => { runControles('test'); const u = SET.controles.uitkomst.find((x) => x.id === 'margeaansl'); return { s: u.status, b: u.bedrag, t: u.tekst }; });
    expect(await c()).toMatchObject({ s: 'klopt', b: 0 });
    await page.evaluate(({ BET }) => { const t = { id: '', date: '2026-12-02', amount: -900, acc: BET, name: 'Rekening Onbekend', desc: 'ONB', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'intern'; TX.push(t); save(); }, { BET: S.BET });
    expect(await c()).toMatchObject({ s: 'wacht', b: 900 });
  });

  test('T6 b · een verdeling die je vervangt blijft bij zijn eigen salaris staan', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { SET.salVerdelingOud = {}; SET.salVerdeling = Object.assign({}, SET.salVerdeling, { salYM: '2026-11', opzij: 640, reserveringen: 60 }); delete SET.salVerdeling.vorige;
      const inleg = () => margePerioden().find((x) => x.start === '2026-11-24').inleg, voor = inleg();
      for (const ym of ['2026-12', '2027-01']) { salAfspraakBewaar(ym); SET.salVerdeling = Object.assign({}, SET.salVerdeling, { salYM: ym, opzij: 10, reserveringen: 5 }); save(); } return { voor, na: inleg(), k: Object.keys(SET.salVerdelingOud).sort() }; });
    expect(r).toEqual({ voor: 800, na: 800, k: ['2026-11', '2026-12'] });
  });

  test('T7 · opstarten legt niets vast, ook niet met een eerder afgesloten periode; afsluiten wel', async ({ page }) => {
    await S.boot(page);
    await page.evaluate(() => { SET.maandAfsluiting = { 'P:2026-10-26': { op: '2026-11-25', start: '2026-10-26', eind: '2026-11-23' } }; SET.margeVast561 = '2026-12-29'; });
    await S.herlaad(page);
    const r = await page.evaluate(() => { const n = margePerioden().length, voor = SET.margeVast || null; periodeAfsluiten('P:2026-11-24'); return { n, voor, na: Object.keys(SET.margeVast || {}) }; });
    expect(r.n).toBeGreaterThan(2); expect(r.voor).toBe(null); expect(r.na).toEqual(['2026-11-24']);
  });
  test('T7 b · eenmalig: een vastlegging zonder afsluiting, of van een andere dag, gaat weg; die van het afsluiten zelf blijft', async ({ page }) => {
    await S.boot(page);
    await page.evaluate(() => { const v = (s, op) => ({ start: s, marge: 1, reserves: 0, salaris: 1, vast: 0, uit: 0, eenmalig: 0, inleg: 0, op }); delete SET.margeVast561;
      SET.margeVast = { '2026-08-24': v('2026-08-24', '2026-12-29'), '2026-10-26': v('2026-10-26', '2026-12-29'), '2026-11-24': v('2026-11-24', '2026-12-28') };
      SET.maandAfsluiting = { 'P:2026-10-26': { op: '2026-11-25' }, 'P:2026-11-24': { op: '2026-12-28' } }; });
    await S.herlaad(page);
    expect(await page.evaluate(() => ({ k: Object.keys(SET.margeVast), okt: margePerioden().find((x) => x.start === '2026-10-26').marge, nogEens: margeVastMigreer() }))).toEqual({ k: ['2026-11-24'], okt: PER['2026-10-26'].marge, nogEens: false });
  });

  /* het salaris van 21 dec (de periode begint 24 dec) wordt 6.450; met een vast salaris van 5.000 ligt dat er 1.450 boven */
  const vroeg = (page, cfg) => page.evaluate((cfg) => { const s = TX.find((t) => t.name === 'Werkgever' && t.date.slice(0, 10) === '2026-12-21'); SET.manualBal[s.acc] += 6450 - s.amount; s.amount = 6450; categorize(s); if (cfg) SET.salSplit = { vast: 5000, key: recurKey(s), naam: 'Werkgever', marge: 0, vergAan: true, vergMax: 300 }; else delete SET.salSplit; delete SET.salSplitAntw; save(); buildAccMeta(); window._rekV = null; return s.id; }, cfg);
  for (const cfg of [true, false]) test(`T8 · salaris is de boeking min het bevestigde eenmalige deel; zonder antwoord een vraag zonder voorstel (${cfg ? 'met' : 'zonder'} vast salaris)`, async ({ page }) => {
    await S.boot(page); const id = await vroeg(page, cfg);
    const kijk = () => page.evaluate(() => { openMarge(); const x = margePerioden().slice(-1)[0]; return { sal: x.salaris, eenm: x.eenmInk, marge: x.marge, md: margeData().marge, vragen: [...document.querySelectorAll('[data-margesalvraag]')].map((e) => [e.dataset.margesalvraag, e.innerText.replace(/\s+/g, ' ').trim()]) }; });
    const voor = await kijk(); expect(voor.sal, 'de boeking, niet je vaste salaris').toBe(6450); expect(voor.eenm).toBe(0); expect(voor.marge).toBe(voor.md);
    expect(voor.vragen).toEqual([[id, '€6.450 salaris · zat hier iets eenmaligs in? bedrag ›']]);
    await page.locator('[data-margesalvraag]').click();
    expect(await page.locator('#margeSalVeld').inputValue()).toBe(''); expect(await page.locator('#margeSalSheet').innerText()).not.toMatch(/1\.450|1450/);
    await page.locator('[data-margesalzet]').click(); expect(await page.locator('#margeSalSheet').count(), 'een leeg veld legt niets vast').toBe(1);
    await page.locator('#margeSalVeld').fill('1.150,00'); await page.locator('[data-margesalzet]').click();
    const na = await kijk(); expect(na.sal).toBe(5300); expect(na.eenm).toBe(1150); expect(na.vragen).toEqual([]); expect(na.marge).toBe(na.md); expect(na.marge).toBeCloseTo(voor.marge - 1150, 2);
    await S.herlaad(page); expect((await kijk()).vragen, 'het antwoord is bewaard').toEqual([]);
  });
  test('T8 b · "niets eenmaligs" is ook een antwoord; na het afsluiten verandert je antwoord alleen salaris en eenmalig', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { const s = TX.find((t) => t.name === 'Werkgever' && t.date.slice(0, 7) === '2026-11'); s.amount += 900; categorize(s); SET.salSplit = { vast: 5000, key: recurKey(s), naam: 'Werkgever', marge: 0 }; save();
      const nov = () => { const x = margePerioden().find((y) => y.start === '2026-11-24'); return [x.salaris, x.eenmInk, x.marge, x.salVraag.length]; }, a = nov(); periodeAfsluiten('P:2026-11-24'); margeSalAntw(s.id, '900'); const b = nov(); margeSalAntw(s.id, 0); return { a, b, c: nov() }; });
    expect(r).toEqual({ a: [5900, 0, 2180, 1], b: [5000, 900, 1280, 0], c: [5900, 0, 2180, 0] });
  });

  test('T9 · de opbouw noemt de drie grootste vaste posten, en samen met de rest zijn ze de regel', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(({ BET }) => { let i = 0; for (const [n, a] of [['Lease Voorbeeld', -430], ['Krant Voorbeeld', -15]]) { const t = { id: '', date: '2026-11-2' + (6 + i++), amount: a, acc: BET, name: n, desc: 'SEPA INCASSO ALGEMEEN DOORLOPEND ' + n.toUpperCase(), typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'sport'; SET.fixOvrM = Object.assign({}, SET.fixOvrM, { [recurKey(t)]: 'fixed' }); TX.push(t); } save(); buildAccMeta(); openMarge();
      const e = document.querySelector('[data-margeopbouw="2026-11-24"] [data-opbouw="vast"]'); return { t: e.querySelector('[data-margevastposten]').textContent.replace(/\s+/g, ' '), som: [...e.querySelectorAll('[data-vastpost]')].reduce((a, x) => a + +x.dataset.bedrag, 0) + +e.querySelector('[data-vastrest]').dataset.vastrest, vast: +e.dataset.bedrag, loopt: document.querySelectorAll('[data-margeopbouw="2026-12-24"] [data-vastpost]').length }; }, { BET: S.BET });
    expect(r.t).toBe('Huur Voorbeeld €1.000, Lease Voorbeeld €430, Sportclub Voorbeeld €120, 1 andere €15'); expect(r.som).toBe(r.vast); expect(r.vast).toBe(1565); expect(r.loopt).toBeGreaterThan(0);
  });

  test('T4 · "Hoe vast ben je?" telt alleen de voorbije periodes; met een periode "nog te weinig perioden"', async ({ page }) => {
    await S.boot(page, null, { zes: true });
    await sheet(page);
    const r = await page.evaluate(() => { const e = document.querySelector('[data-vastheid]'); return { p: +e.dataset.vastheid, n: +e.dataset.n, g: +e.dataset.gemiddeld, t: e.parentElement.innerText.replace(/\s+/g, ' ').trim() }; });
    const V = Object.values(PER).map((x) => x.marge), g = Math.round(V.reduce((a, x) => a + x, 0) / V.length);
    expect(r).toEqual({ p: 4, n: 5, g, t: `Hoe vast ben je? 4 van de 5 perioden met een overschot · gemiddeld €${g.toLocaleString('nl-NL')} over` });
  });
  test('T4 b · met een voorbije periode staat er geen gemiddelde', async ({ page }) => {
    await S.boot(page, null, { een: true });
    await sheet(page);
    const r = await page.evaluate(() => ({ n: document.querySelectorAll('[data-margestaaf]').length, t: document.querySelector('[data-vastheid]').parentElement.innerText.replace(/\s+/g, ' ').trim() }));
    expect(r).toEqual({ n: 2, t: 'Hoe vast ben je? nog te weinig perioden' });
  });

  /* v568: de tegel is weg; de vorige periode staat in Je kasstroom, dat je opent vanuit Waardoor op Zien */
  test('b · "Bekijk je kasstroom" op Zien opent het sheet met de vorige periode', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { go('maand'); gripKiesTab('zien'); document.querySelector('#gripWaardoor').click(); document.querySelector('#gripWaardoorVak [onclick*="openMarge"]').click(); return { open: !!document.querySelector('#margePerioden'), v: document.querySelector('[data-margeperiode="2026-11-24"] [data-margeb]').innerText }; });
    expect(r).toEqual({ v: '€1.280 over', open: true });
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
    const tegel = await page.evaluate(`(${f})('#gripTop [data-gripover], #gripTop .gt-voet span')`);   // v568: bovenaan Zien
    expect(tegel).toHaveLength(3); for (const x of tegel) { expect(x.regels, x.t).toBe(1); expect(x.buiten).toBe(false); }
    const T = await page.evaluate(() => { const e = document.querySelector('#gripTop'); return e.scrollWidth <= e.clientWidth; }); expect(T).toBe(true);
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
