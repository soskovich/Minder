/* v547 · Kan ik dit betalen? (foutenlijst 80 en 82). Fixture v538-stand (4 dec, GECONSTRUEERD), met een reservering van EUR 1.500 op
 * 21 dec en een op 24 jan erbij; de getallen van het toestel toetst tests/v547-export.spec.js (MINDER_EXPORT_11DEC1). Elke test met een
 * sabotage staat in tools/v547-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v538-stand');

async function boot(page, o) {
  o = o || {};
  await S.boot(page, { dag: o.dag || '2026-12-14' });
  await page.evaluate(() => {
    SET.reserveringen = (SET.reserveringen || []).filter((v) => !/^v547/.test(v.id));
    SET.reserveringen.push({ id: 'v547a', naam: 'Advocaat', bedrag: 1500, vervalmaand: '2026-12', dag: 21, intervalM: 0, cat: '' });
    SET.reserveringen.push({ id: 'v547b', naam: 'Advocaat januari', bedrag: 1500, vervalmaand: '2027-01', dag: 24, intervalM: 0, cat: '' });
    save(); try { runMemoVergeten(); } catch (_) {} render();
  });
}
const liq = (page, o) => page.evaluate((o) => { const L = liqVooruit(o || {}); return { begin: L.begin, krap: L.krap, laatste: L.laatste, tot: L.tot, sal: L.sal, eerstOnder: L.eerstOnder,
  stappen: L.stappen, dagen: L.dagen, R: L.R.map((x) => [x.datum, x.naam, x.bedrag]) }; }, o || {});

test.describe('v547', () => {
  test('a · punt 1: de vervaldag van een reservering wordt bewaard en gelezen; leeg blijft zonder dag', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { openReservering('v547a'); const veld = document.querySelector('[data-resdatum]').value;
      document.querySelector('#rDatum').value = '2026-12-18'; saveReservering('v547a'); const a = resLijst().find((x) => x.id === 'v547a');
      openReservering(''); document.querySelector('#rNaam').value = 'Zonder dag'; document.querySelector('#rBedrag').value = '100'; document.querySelector('#rMaand').value = '2027-03'; saveReservering('');
      const z = resLijst().find((x) => x.naam === 'Zonder dag');
      return { veld, dag: a.dag, maand: a.vervalmaand, vd: resVervaldag(a, '2026-12').datum, zDag: 'dag' in z, zVd: resVervaldag(z, '2027-03') }; });
    expect(r.veld).toBe('2026-12-21');
    expect([r.dag, r.maand, r.vd]).toEqual([18, '2026-12', '2026-12-18']);
    expect(r.zDag).toBe(false); expect(r.zVd.bron).not.toBe('dag');
  });

  test('b · punt 2: eenmalig inkomen op zijn dag; zonder dag de laatste dag; 5 werkdagen later niet binnen = een melding', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const v = irrGeldig()[0]; const zonder = irrDatum(v);
      openIrregular(v.id); document.querySelector('#irDatum').value = '2026-12-04'; saveIrregular(v.id); const w = irrGeldig().find((x) => x.id === v.id);
      return { zonder, dag: w.dag, ym: w.ym, met: irrDatum(w), laat: irrLaat().map((x) => x.datum), opvalt: gripZienOpvaltItems({ kies: [], sym: [] }).filter((x) => x.soort === 'irrlaat').length }; });
    expect(r.zonder).toBe('2026-12-31');
    expect([r.dag, r.ym, r.met]).toEqual([4, '2026-12', '2026-12-04']);
    expect(r.laat).toEqual(['2026-12-04']); expect(r.opvalt).toBe(1);
    await page.evaluate(() => { irrGeldig()[0].dag = 10; save(); });
    expect(await page.evaluate(() => irrLaat().length)).toBe(0);   // 10 dec + 5 werkdagen = 17 dec, na vandaag (14 dec)
  });

  test('c · punt 3: elke dag is het begin plus de stappen tot en met die dag; reserveringen op hun vervaldag', async ({ page }) => {
    await boot(page);
    const L = await liq(page);
    expect(L.R).toEqual([['2026-12-21', 'Advocaat', 1500], ['2027-01-24', 'Advocaat januari', 1500]]);
    expect(L.tot).toBe('2027-01-27');
    let b = L.begin.betaal, t = L.begin.totaal;
    for (const d of L.dagen.slice(1)) { for (const x of L.stappen) if (x.d === d.d) { b += x.betaal; t += x.betaal + x.spaar; }
      expect(Math.abs(d.betaal - b)).toBeLessThan(0.02); expect(Math.abs(d.totaal - t)).toBeLessThan(0.02); }
    expect(L.stappen.filter((x) => x.soort === 'reservering').map((x) => [x.d, x.betaal])).toEqual([['2026-12-21', -1500], ['2027-01-24', -1500]]);
    expect(L.sal.length).toBeGreaterThan(0);
  });

  test('d · punt 3: Beschermen gaat van betaal naar spaar (totaal gelijk), Groeien gaat eruit (totaal lager)', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const L = liqVooruit({}), B = liqVooruit({ beschermen: true }), G = liqVooruit({ groeien: true });
      const i = L.inleg[0]; return { b: i.I.beschermen, g: i.I.groeien, tL: L.laatste.totaal, tB: B.laatste.totaal, tG: G.laatste.totaal, bL: L.laatste.betaal, bB: B.laatste.betaal, bG: G.laatste.betaal,
        gs: L.stappen.filter((x) => x.soort === 'groeien').map((x) => x.spaar) }; });
    expect(r.b).toBeGreaterThan(0); expect(r.g).toBeGreaterThan(0);
    expect(Math.abs(r.tB - r.tL)).toBeLessThan(0.02); expect(Math.abs(r.bB - r.bL - r.b)).toBeLessThan(0.02);
    expect(Math.abs(r.tG - r.tL - r.g)).toBeLessThan(0.02); expect(Math.abs(r.bG - r.bL - r.g)).toBeLessThan(0.02);
    expect(r.gs.every((v) => v === 0)).toBe(true);
  });

  test('e · punt 3: een vaste last die te laat is, is nog te betalen en valt morgen', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => { SET.vastVerwacht = (SET.vastVerwacht || []).concat([{ id: 'vvlaat', naam: 'Te laat', bedrag: 77, ritme: 1, eerste: '2026-12-10', laatste: '2027-06-01', cat: 'huur', acc: OWN[0], schatting: true, op: '2026-12-01' }]);
      save(); try { runMemoVergeten(); } catch (_) {} });
    const L = await liq(page);
    const s = L.stappen.find((x) => x.soort === 'vast' && x.naam === 'Te laat' && x.verwacht === '2026-12-10');
    expect(s).toBeTruthy(); expect([s.d, s.betaal, s.laat]).toEqual(['2026-12-15', -77, true]);
  });

  test('f · punt 6: geen optie voorgekozen, een vinkje verandert de laatste dag met het bedrag en Jouw stappen verschijnt', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { SET.periodeKeuze = {}; save(); openKanIkBetalen(); const sh = document.querySelector('#kanIkBetalen');
      const v = [...sh.querySelectorAll('[data-liqvink]')].map((x) => [x.dataset.liqvink, x.checked]), stap0 = !!sh.querySelector('[data-liqstappen]');
      /* v548: Beschermen is geen optie meer maar een cel in "Je inleg per salaris" (eerste salaris op EUR 0) */
      const start = liqKeuzeHuidig().start, o = sh.querySelector(`[data-liqcel="${start}|beschermen"]`), bed = +o.dataset.plan, k0 = +sh.dataset.liqkrapbetaal, L0 = liqVooruit({}).laatste.betaal;
      liqInlegKies(start, 'beschermen', '0'); const sh2 = document.querySelector('#kanIkBetalen');
      return { v, stap0, bed, k0, k1: +sh2.dataset.liqkrapbetaal, L0, L1: liqVooruit(liqKeuzeHuidig().opties).laatste.betaal, stap1: sh2.querySelectorAll('[data-liqstap]').length, aan: sh2.querySelector(`[data-liqcel="${start}|beschermen"]`).dataset.afwijk === '1' }; });
    expect(r.v.length).toBeGreaterThan(0); expect(r.v.every((x) => x[1] === false)).toBe(true); expect(r.stap0).toBe(false);
    expect(Math.abs(r.L1 - r.L0 - r.bed)).toBeLessThan(0.02);
    expect(r.k1).toBeGreaterThan(r.k0); expect(r.stap1).toBe(1); expect(r.aan).toBe(true);
  });

  test('g · punt 7: Beschermen overslaan zet de inleg Beschermen in plan, marge en salarisverdeling op EUR 0; terugdraaien zet hem terug', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const PW = lagenPeriode(), b = (G) => G.lagen.find((l) => l.k === 'beschermen').plan;
      const p0 = b(lagenTegelData()), m0 = margeData().inleg, P = rekVoorstel(), o0 = salKaartData(P).opzijAfspraak;
      SET.periodeKeuze = { [PW.perStart]: { opties: { beschermen: true }, op: vandaagYMD() }, [P.start]: { opties: { beschermen: true }, op: vandaagYMD() } }; save(); try { runMemoVergeten(); } catch (_) {}
      const p1 = b(lagenTegelData()), m1 = margeData().inleg, o1 = salKaartData(rekVoorstel()).opzijAfspraak;
      delete SET.periodeKeuze[PW.perStart]; delete SET.periodeKeuze[P.start]; save(); try { runMemoVergeten(); } catch (_) {}
      return { p0, p1, p2: b(lagenTegelData()), m0, m1, m2: margeData().inleg, o0, o1, o2: salKaartData(rekVoorstel()).opzijAfspraak }; });
    expect(r.p0).toBeGreaterThan(0); expect(r.p1).toBe(0); expect(r.p2).toBe(r.p0);
    expect(Math.abs(r.m0 - r.m1 - r.p0)).toBeLessThan(0.02); expect(r.m2).toBe(r.m0);
    if (r.o0 != null) { expect(r.o1).toBe(Math.max(r.o0 - r.p0, 0)); expect(r.o2).toBe(r.o0); }
  });

  /* v557 (gemigreerd): de melding "Over 7 dagen ... Bekijk je opties" is het oordeel op de kaart geworden: niet gedekt = het tekort met de post;
     met genoeg in Reserveren zijn beide betalingen te betalen (het geld in Reserveren is dan een bron van het plan) */
  test('h · punt 4: de kaart Reserveren noemt het tekort en zegt met genoeg in Reserveren dat je het kunt betalen', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const ra = resAccId(); if (!ra) return { ra: false };
      go('vooruit'); render(); const zin = () => (document.querySelector('[data-laag="reserveren"] .ls') || {}).textContent; SET.manualBal = Object.assign({}, SET.manualBal || {}, { [ra]: 0 }); save(); try { runMemoVergeten(); } catch (_) {} render(); const t0 = zin(), P0 = betaalPlan(), tek = Math.round(P0.tekortVan(P0.betalingen[0]));
      SET.manualBal = Object.assign({}, SET.manualBal || {}); SET.manualBal[ra] = 3000; SET.manualBalDatum = Object.assign({}, SET.manualBalDatum || {}); SET.manualBalDatum[ra] = vandaagYMD(); save(); try { runMemoVergeten(); } catch (_) {} render();
      return { ra: true, t0, tek, t1: zin(), rest: document.querySelectorAll('[data-restekort]').length, bron: betaalPlan().betalingen.some((b) => b.bronnen.some((x) => x.soort === 'reserveren')), oud: /Bekijk je opties/.test(document.body.textContent), psd2: psd2Rek(ra) }; });
    test.skip(!r.ra || r.psd2, 'geen reserveringsrekening met handmatig saldo in de fixture');
    expect(r.tek).toBeGreaterThan(0); expect(r.t0).toBe(`€${r.tek} tekort voor Advocaat op 21 dec`);
    expect(r.t1).toMatch(/^(Leefgeld komt €[\d.]+ tekort|1 betaling op 21 dec is gedekt|2 betalingen tot 24 jan zijn gedekt)$/); expect(r.rest).toBe(0);   /* v567: de post is gedekt; wat blijft is een rekening die zelf onder nul komt, en die stond er tot v567 naast */ expect(r.bron).toBe(true); expect(r.oud).toBe(false);
  });

  for (const w of [360, 390]) {
    test(`i · ${w}px: het sheet en de melding lopen niet over en geen bedrag breekt`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await boot(page);
      const r = await page.evaluate(() => { liqOptZet('beschermen', true); openKanIkBetalen(); const sh = document.querySelector('#sheet');
        const over = [...sh.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > sh.getBoundingClientRect().right + 1).map((e) => e.tagName + '.' + (e.className || '')).slice(0, 5);
        const breek = [...sh.querySelectorAll('[data-liqvak] div, [data-liqeindsamen] span, [data-liqoptie] b, [data-liqres] b')].filter((e) => /€/.test(e.textContent) && e.getClientRects().length > 1 && !/\s/.test(e.textContent.trim())).length;
        const bed = [...sh.querySelectorAll('span[style*="nowrap"], b')].filter((e) => /^[−+]?€[\d.]+$/.test(e.textContent.trim()) && e.getBoundingClientRect().height > 30).length;
        return { over, sw: sh.scrollWidth, cw: sh.clientWidth, breek, bed }; });
      expect(r.over).toEqual([]); expect(r.sw).toBeLessThanOrEqual(r.cw); expect(r.breek).toBe(0); expect(r.bed).toBe(0);
    });
  }
});
