/* v550: de salarisverdeling rekent met wat er te verdelen is (salaris plus onregelmatig inkomen in de periode), het tekort telt "erbij nodig"
   en niet "nodig", een reservering kan uit het salaris van die maand, en de salarisdatum op de kaart is die van Grip.
   Stand: tests/v523-stand.js (GECONSTRUEERD) op 17 dec: het voorstel gaat over het salaris van 24 dec (periode 24 dec – 24 jan). Voor een tekort
   zetten de tests de saldi in de min (Betaalrekening −3.000, Leefgeld −1.000, Salarisrekening 0), in de vorm van de melding. */
const { test, expect } = require('./klok');
const S = require('./v523-stand');
const A = { MAIN: S.MAIN, BET: S.BET, LEEF: S.LEEF, RES: S.RES, SPAAR: S.SPAAR };

async function stand(page, o) {
  await S.boot(page, { dag: '2026-12-17' });
  await page.evaluate(({ MAIN, BET, LEEF, SPAAR, o }) => {
    /* v551y-3: de verdeling na binnenkomst geldt tot het volgende salaris of tot je hem afsluit. In de stand van v523 worden de overboekingen van
       het novembersalaris nooit gezien, dus zou het sheet op 17 dec nog over november gaan; hier is november afgesloten (de afspraak overgemaakt
       op 26 nov en de periode bevestigd), zodat het sheet over het salaris van 24 dec gaat, zoals deze spec meet */
    const add = (acc, d, a, n) => { const t = { id: 'v550' + acc.slice(-4) + d + Math.round(Math.abs(a) * 100) + (a < 0 ? 'u' : 'i'), date: d, amount: a, acc, name: n, desc: n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'intern'; };
    for (const [acc, b] of [[BET, 1600], [LEEF, 1700], [SPAAR, 1766]]) { add(MAIN, '2026-11-26', -b, 'Eigen overboeking'); add(acc, '2026-11-26', b, 'Eigen overboeking'); }
    TX.sort((x, y) => x.date.localeCompare(y.date)); SET.periodeBevestigd = Object.assign({}, SET.periodeBevestigd, { '2026-11': true }); buildAccMeta();
    if (o.tekort) SET.manualBal = Object.assign({}, SET.manualBal, { [MAIN]: 0, [BET]: -3000, [LEEF]: -1000 });
    if (o.salDatum) SET.salVerwachtDatum = Object.assign({}, SET.salVerwachtDatum, { '2026-12': o.salDatum });
    if (o.irr) SET.irregularIncome = o.irr;
    if (o.res) SET.reserveringen = (SET.reserveringen || []).concat(o.res);
    save(); window._rekV = null; try { runMemoVergeten(); } catch (_) {} window._gripCyc = null; render();
  }, Object.assign({ o: o || {} }, A));
}
/* de getallen van de verdeling: te verdelen, Σ erbij nodig, het tekort/opzij uit de ene bron, en wat kop, opzij-regel, Gevolg en kaart tonen */
const lees = (page) => page.evaluate(() => {
  const P = rekVoorstel(), Av = salAfspraakBedragen(P, {}), D = salKaartData(P);
  const erbij = P.rek.reduce((a, r) => { const U = rekUitlegRij(P, r, null); return a + (U.erbij == null ? Math.round(r.laten) : Math.max(U.erbij, 0)); }, 0);
  const nodig = P.rek.reduce((a, r) => a + Math.round(r.laten), 0);
  openSalVerdeling('salverdeling');
  const sh = document.getElementById('salVerdeling'), t = (q) => ((sh.querySelector(q) || {}).textContent || '').replace(/\s+/g, ' ').trim();
  const rij = {}; for (const r of P.rek) { const el = sh.querySelector(`[data-salvrek="${r.acc}"] [data-salvbedrag]`); rij[r.acc] = { groot: el ? el.textContent.trim() : '', sub: ((sh.querySelector(`[data-salvrekblok="${r.acc}"] [data-salvsaldo]`) || {}).textContent || '').trim() }; }
  const out = { start: P.start, eind: P.eind, salaris: Math.round(P.salaris), res: Math.round(P.reserveringen || 0), erbij, nodig, opzijP: Math.round(P.opzij),
    teVerdelen: Av.T.totaal, posten: Av.T.posten.map((x) => [x.naam, x.bedrag, x.datum]), opzij: Math.round(Av.opzij), B: Av.B, reden: Av.reden,
    feit: t('[data-salvfeit]'), route: t('[data-salvroute]'), opzijRegel: t('[data-salvopzij] span'), gevolgOpzij: t('[data-salvgevolgopzij]'), voetReden: t('[data-voetreden]'),
    rij, kaartOpzij: D.opzijMinder };
  closeSheet(); return out; });

test.describe('v550', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });
  test('0: invoer: november is afgesloten, dus het sheet gaat op 17 dec over het salaris van 24 dec', async ({ page }) => {
    await stand(page);
    expect(await page.evaluate(() => { const K = salKaartStand(); return [K && K.soort, salNaBinnenGeldt(), salVerdeelP().start]; })).toEqual(['volgend', false, '2026-12-24']);
  });

  test('1: een onregelmatige post op de salarisdag telt mee: te verdelen stijgt en het tekort daalt met precies dat bedrag', async ({ page }) => {
    await stand(page, { tekort: true });
    const zonder = await lees(page);
    expect(zonder.opzij).toBeLessThan(0);   // invoermeting: er is een tekort
    expect(zonder.teVerdelen).toBe(zonder.salaris);
    await stand(page, { tekort: true, irr: [{ id: 'irv', naam: 'Vakantiegeld', ym: '2026-12', dag: 24, amount: 900 }] });
    const met = await lees(page);
    expect(met.posten).toEqual([['Vakantiegeld', 900, '2026-12-24']]);
    expect(met.teVerdelen).toBe(zonder.teVerdelen + 900);
    expect(met.opzij).toBe(zonder.opzij + 900);
    expect(met.feit).toContain('Salaris €5.216 + Vakantiegeld €900 = €6.116 te verdelen');
    expect(met.route).toContain('Salaris €5.216 + Vakantiegeld €900 →');
    // P.opzij (Plan, de diagnose) verandert niet
    expect(met.opzijP).toBe(zonder.opzijP);
  });

  test('1b: een post in een andere periode of vóór de salarisdatum verandert niets', async ({ page }) => {
    await stand(page, { tekort: true });
    const zonder = await lees(page);
    await stand(page, { tekort: true, irr: [{ id: 'ira', naam: 'Bonus', ym: '2027-02', dag: 10, amount: 900 }, { id: 'irb', naam: 'Oud', ym: '2026-12', dag: 10, amount: 500 }] });
    const met = await lees(page);
    expect(met.posten).toEqual([]);
    expect(met.teVerdelen).toBe(zonder.teVerdelen);
    expect(met.opzij).toBe(zonder.opzij);
    expect(met.feit).not.toContain('te verdelen');
  });

  test('2: tekort = Σ erbij nodig − te verdelen, en kop = opzij-regel = Gevolg = kaart', async ({ page }) => {
    await stand(page, { tekort: true });
    const r = await lees(page);
    expect(r.erbij).not.toBe(r.nodig);   // invoermeting: erbij en nodig lopen uiteen (rekeningen in de min)
    expect(r.opzij).toBe(r.teVerdelen - r.erbij - r.res);
    const tk = -r.opzij, f = (v) => '€' + v.toLocaleString('nl-NL');
    expect(r.reden).toBe(`Je verdeelt ${f(tk)} meer dan je salaris`);
    expect(r.voetReden).toContain(f(tk));
    expect(r.opzijRegel).toBe(`Uit je spaargeld nodig: ${f(tk)}`);
    expect(r.gevolgOpzij).toBe(`Uit je spaargeld nodig: ${f(tk)}`);
    expect(r.kaartOpzij).toBe(r.opzij);
    expect(r.opzijRegel).not.toMatch(/−/);
  });

  test('2b: bij een overschot "Opzij naar je spaarrekening"', async ({ page }) => {
    await stand(page, {});
    const r = await lees(page);
    expect(r.opzij).toBeGreaterThan(0);
    expect(r.opzij).toBe(r.teVerdelen - r.erbij - r.res);
    expect(r.opzijRegel).toBe(`Opzij naar je spaarrekening: €${r.opzij.toLocaleString('nl-NL')}`);
    expect(r.gevolgOpzij).toBe(r.opzijRegel);
    expect(r.reden).toBe('');
  });

  test('2c: in de sheet staat per rekening wat je overmaakt groot, met nodig en de stand eronder', async ({ page }) => {
    await stand(page, { tekort: true });
    const r = await lees(page);
    const bet = r.rij[S.BET], U = await page.evaluate(({ BET }) => { const P = rekVoorstel(), x = rekUitlegRij(P, P.rek.find((y) => y.acc === BET), null); return { nodig: x.nodig, verwacht: x.verwacht, erbij: x.erbij }; }, A);
    expect(U.erbij).toBe(r.B[S.BET]);
    expect(bet.groot).toBe('€' + U.erbij.toLocaleString('nl-NL'));
    expect(bet.sub).toContain(`nodig tot 24 jan €${U.nodig.toLocaleString('nl-NL')}`);
    expect(bet.sub).toContain(`staat op 24 dec −€${Math.abs(U.verwacht).toLocaleString('nl-NL')}`);
  });

  test('3: "uit het salaris van die maand" aan: €0 in deze periode en €1.400 in de volgende; uit: zoals het was', async ({ page }) => {
    const post = { id: 'rnot', naam: 'Notaris', bedrag: 1400, vervalmaand: '2027-01', dag: 25, intervalM: 0 };
    await stand(page, { res: [post] });
    const uit = await page.evaluate(() => { const R = rekReserveringen('2026-12-24'), x = R.rijen.find((y) => y.id === 'rnot'); return { per: Math.round(x.per), periodes: x.periodes, tot: R.totaal }; });
    expect(uit.periodes).toBe(2);
    expect(uit.per).toBeGreaterThan(0);
    await stand(page, { res: [Object.assign({}, post, { uitSalaris: true })] });
    const aan = await page.evaluate(() => { const nu = rekReserveringen('2026-12-24'), volg = rekReserveringen('2027-01-25'), x = nu.rijen.find((y) => y.id === 'rnot'), y = volg.rijen.find((z) => z.id === 'rnot');
      const P = rekVoorstel(); openResPeriode(); const w = (document.querySelector('[data-reswaarom="rnot"]') || {}).textContent || ''; closeSheet();
      return { nu: Math.round(x.per), volg: Math.round(y.per), tot: nu.totaal, w }; });
    expect(aan.nu).toBe(0); expect(aan.volg).toBe(1400);
    expect(aan.tot).toBe(uit.tot - uit.per);
    expect(aan.w).toContain('deze periode niets opzij');
  });

  test('3b: de keuze in de editor staat standaard uit en wordt bewaard als je hem aanvinkt', async ({ page }) => {
    await stand(page, {});
    const r = await page.evaluate(() => { openReservering(''); const cb = document.getElementById('rUitSal'), standaard = cb.checked;
      document.getElementById('rNaam').value = 'Notaris'; document.getElementById('rBedrag').value = '1400'; document.getElementById('rDatum').value = '2027-01-25';
      cb.checked = true; const id = (resLijst().map((x) => x.id)); saveReservering(''); const n = resLijst().find((x) => x.naam === 'Notaris');
      openReservering(n.id); const terug = document.getElementById('rUitSal').checked; closeSheet(); return { standaard, uit: n.uitSalaris, terug }; });
    expect(r.standaard).toBe(false); expect(r.uit).toBe(true); expect(r.terug).toBe(true);
  });

  test('4: de salarisdatum op de kaart is die van Grip, en een post tussen salaris en periodestart maak je op die dag over', async ({ page }) => {
    await stand(page, { salDatum: '2026-12-20', res: [{ id: 'rnot21', naam: 'Notaris', bedrag: 1200, vervalmaand: '2026-12', dag: 21, intervalM: 0 }] });
    const r = await page.evaluate(({ MAIN }) => { const P = rekVoorstel(); go('maand'); try { gripKiesTab('zien'); } catch (_) {}
      openMarge(); const ge = document.querySelector('[data-margevolgendsalaris]'), grip = ge ? ge.dataset.margevolgendsalaris : null; closeSheet();   // v568: de datum staat op Grip in Je kasstroom
      openSalVerdeling('salverdeling'); const sub = ((document.querySelector(`[data-salvrekblok="${MAIN}"] [data-salvsaldo]`) || {}).textContent || '');
      window._salv.resHoe = true; renderSalVerdeling(); const w = (document.querySelector('[data-salvreswaarom="rnot21"]') || {}).textContent || ''; closeSheet();
      const x = resPeriodeRijen(P).find((y) => y.id === 'rnot21');
      return { kaart: salKaartSalDatum(P), grip, start: P.start, sub, w, per: x.perR }; }, A);
    expect(r.start).toBe('2026-12-24');   // de periode blijft
    expect(r.kaart).toBe('2026-12-21');   // 20 dec is een zondag: de maandag erna
    expect(r.grip).toBe(r.kaart);
    expect(r.sub).toContain('je salaris komt hier binnen op 21 dec');
    expect(r.w).toBe(`€${r.per.toLocaleString('nl-NL')} op 21 dec overmaken (vervalt 21 dec)`);
  });

  test('4b: met de salarisdatum 21 dec telt een post op 21 dec mee bij het salaris van 24 dec', async ({ page }) => {
    await stand(page, { salDatum: '2026-12-20', irr: [{ id: 'irv', naam: 'Vakantiegeld', ym: '2026-12', dag: 21, amount: 900 }] });
    const r = await lees(page);
    expect(r.posten).toEqual([['Vakantiegeld', 900, '2026-12-21']]);
    expect(r.teVerdelen).toBe(r.salaris + 900);
  });
});
