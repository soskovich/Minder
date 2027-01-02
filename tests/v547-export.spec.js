/* v547 · Kan ik dit betalen? op je eigen back-up van 11 dec (de tweede, _1), klok 14 dec. Zonder MINDER_EXPORT_11DEC1 skipt de test.
 * De back-up staat nooit in de repo.
 *   MINDER_EXPORT_11DEC1=<pad> TZ=Europe/Amsterdam npx playwright test tests/v547-export.spec.js --reporter=line
 * De fixture zet de dag van de twee advocaat-reserveringen op 21 dec en 24 jan, en een eenmalig inkomen "Vakantiegeld" EUR 1.185 op 21 dec
 * (zoals gevraagd); de data van de back-up zelf blijft ongemoeid (de jan-post staat er met intervalM 12). */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_11DEC1; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
/* v557: de reeks zonder de stappen die v557 voor je eerste salaris toevoegde (je beleggingsinleg op zijn dag, een verwachte overboeking) */
const ZONDER = `window.zonderV557 = (L) => { const s1 = L.sal[0], af = L.stappen.filter((x) => x.d < s1 && (x.soort === 'groeien' || x.soort === 'verdeling'));
  return Object.assign({}, L, { dagen: L.dagen.map((x) => Object.assign({}, x, { betaal: Math.round((x.betaal - af.filter((y) => y.d <= x.d).reduce((a, y) => a + y.betaal, 0)) * 100) / 100,
    totaal: Math.round((x.totaal - af.filter((y) => y.d <= x.d).reduce((a, y) => a + y.betaal + y.spaar, 0)) * 100) / 100 })) }); };`;
async function laad(page, d, dag, w) {
  await page.route('**/sw.js', (r) => r.abort()); await page.addInitScript(ZONDER);
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  if (w) await page.setViewportSize({ width: w, height: 800 });
  await pinDatum(page, dag || '2026-12-14');
  await page.goto('/index.html');
  await page.evaluate(() => {
    for (const v of SET.reserveringen) { if (v.naam === 'Advocaat kosten november 50%') v.dag = 21; if (v.naam === 'Advocaat kosten november') v.dag = 24; }
    SET.irregularIncome = [{ id: 'irvak', naam: 'Vakantiegeld', ym: '2026-12', dag: 21, amount: 1185 }]; SET.periodeKeuze = {};
    save(); try { runMemoVergeten(); } catch (_) {} render(); });
}
const run = (page, o) => page.evaluate((o) => { const L = liqVooruit(o); const op = (d) => L.dagen.find((x) => x.d === d);
  return { begin: L.begin, sal: L.sal, tot: L.tot, krap: L.krap, d20jan: op('2027-01-20'), d25jan: op('2027-01-25'), laatste: L.laatste, eerstOnder: L.eerstOnder, R: L.R.map((x) => [x.datum, x.bedrag]),
    huur: L.stappen.filter((x) => x.naam === 'Huur').map((x) => [x.d, x.betaal]), adv: L.stappen.filter((x) => x.soort === 'reservering').map((x) => [x.d, x.betaal]),
    som: L.stappen.reduce((a, x) => { a[x.soort] = Math.round(((a[x.soort] || 0) + x.betaal) * 100) / 100; return a; }, {}) }; }, o || {});

test('v547 · liqVooruit op 14 dec: begin EUR 1.245,33 op betaal, salaris 21 dec en 21 jan, huur 25 dec, advocaat 21 dec en 24 jan', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const A = await run(page, {}), B = await run(page, { beschermen: true }), BG = await run(page, { beschermen: true, groeien: true });
  for (const [n, X] of [['geen', A], ['B', B], ['B+G', BG]]) console.log(`V547 ${n} krapste betaal ${X.krap.d} ${X.krap.betaal} · 20 jan ${X.d20jan.betaal}/${X.d20jan.totaal} · 25 jan totaal ${X.d25jan.totaal} · laatste ${X.laatste.d} ${X.laatste.totaal} · posten ${JSON.stringify(X.som)}`);
  expect(A.begin.betaal).toBe(1245.33);
  expect(A.sal).toEqual(['2026-12-21', '2027-01-21']);
  expect(A.huur[0]).toEqual(['2026-12-25', -1666]);
  expect(A.adv).toEqual([['2026-12-21', -1500], ['2027-01-24', -1500]]);
  expect(A.tot).toBe('2027-01-27');
  /* Beschermen verschuift EUR 1.630 van spaar naar betaal (totaal gelijk), Groeien EUR 200 blijft erin (totaal +200) */
  expect(Math.round((B.laatste.betaal - A.laatste.betaal) * 100) / 100).toBe(1630);
  expect(B.laatste.totaal).toBe(A.laatste.totaal);
  expect(Math.round((BG.laatste.totaal - B.laatste.totaal) * 100) / 100).toBe(200);
  expect(Math.round((B.krap.betaal - A.krap.betaal) * 100) / 100).toBe(1630);
});

/* v567 (gemigreerd): de zin is die van planLaagZin(), met het oordeel van reserverenOordeel(). v557 (gemigreerd): de opsomming met "Bekijk je opties" is het oordeel van reserverenOordeel() geworden */
test('v547 · de kaart Reserveren zegt of je de betalingen kunt betalen; draagt Reserveren ze, dan kan het', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(() => { go('vooruit'); render(); const m = document.querySelector('#planLagenKaart [data-laag="reserveren"] [data-laagzin]');
    const t0 = m ? m.textContent.replace(/\s+/g, ' ').trim() : null, stand = reserverenOordeel().tekort ? 'tekort' : 'geen';   /* v567 ronde 3: 'achter' is ook een rekening onder nul */ const ra = resAccId();
    /* Reserveren genoeg: het saldo van die rekening (gekoppeld) op de som van de reserveringen */
    ACCMETA[ra].balance = 3000; try { runMemoVergeten(); } catch (_) {} render();
    return { t0, stand, t1: document.querySelector('#planLagenKaart [data-laag="reserveren"] [data-laagzin]').textContent, oud: /Bekijk je opties|% gedekt/.test(document.querySelector('#planLagenKaart [data-laag="reserveren"]').textContent) }; });
  console.log('V547 melding ' + r.t0);
  expect(r.t0).toMatch(r.stand === 'tekort' ? /^€[\d.]+ tekort voor .+ op \d+ \w+$/ : /gedekt$|tekort$|over, uiterlijk|onderweg$/);
  expect(r.t1).not.toMatch(/tekort voor/); expect(r.oud).toBe(false);
});

/* v548 (gemigreerd): drie vakken (een per stuk tussen salarissen) in plaats van twee; Beschermen en Groeien zijn geen optie meer maar staan in
   "Je inleg per salaris" (liqOptZet('groeien') is de vorm van v547 en wordt een inlegbedrag 0 voor het eerste salaris); "Zelf regelen" staat
   alleen in Jouw stappen. */
test('v547 · het sheet: grafiek, drie vakken, opties zonder voorkeuze; Groeien op EUR 0 verandert de krapste dag met zijn bedrag en Jouw stappen verschijnt', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(() => { openKanIkBetalen(); const sh = document.querySelector('#kanIkBetalen');
    const o = { grafiek: !!sh.querySelector('[data-liqgrafiek] [data-liqbetaal]') && !!sh.querySelector('[data-liqgrafiek] [data-liqtotaal]') && !!sh.querySelector('[data-liqnul]') && !!sh.querySelector('[data-liqkrappunt]'),
      salLab: sh.querySelectorAll('[data-liqsalaris]').length, rood: !!sh.querySelector('[data-liqrood]'), vakken: sh.querySelectorAll('[data-liqvak]').length,
      opties: [...sh.querySelectorAll('[data-liqoptie]')].map((x) => [x.dataset.liqoptie, +x.dataset.bedrag, x.querySelector('input').checked]), k0: +sh.dataset.liqkrapbetaal,
      res: sh.querySelector('[data-liqresuitleg]').textContent, stappen0: sh.querySelectorAll('[data-liqstap]').length };
    liqOptZet('groeien', true); const sh2 = document.querySelector('#kanIkBetalen'); o.k1 = +sh2.dataset.liqkrapbetaal; o.stappen1 = sh2.querySelectorAll('[data-liqstap]').length;
    o.zelf = sh2.querySelector('[data-liqstap]').textContent; return o; });
  console.log('V547 opties ' + JSON.stringify(r.opties));
  expect(r.grafiek).toBe(true); expect(r.salLab).toBe(2); expect(r.rood).toBe(true); expect(r.vakken).toBe(3);
  expect(r.opties.map((x) => x[0])).toEqual(['terug', 'doel:gmvr79i5q', 'potjes', 'kas']);
  expect(r.opties.every((x) => x[2] === false)).toBe(true);
  /* v553 ronde 2 (gemigreerd): met een betaalplan dat de betalingen dekt zegt de zin waar de rest vandaan komt ("de rest dekt je plan
     hieronder") en niet meer "Er moet dus ... komen", dat als een tekort las naast "✓ gedekt"; is het plan niet gedekt, dan blijft de oude zin.
     De bedragen zijn ongewijzigd. */
  expect(['In Reserveren staat €42; de rest (€2.958) dekt je plan hieronder.', 'In Reserveren staat €42. Er moet dus €2.958 uit je salaris, je eenmalig inkomen of je spaargeld komen.']).toContain(r.res);
  expect(r.stappen0).toBe(0); expect(r.stappen1).toBe(1);
  expect(Math.round((r.k1 - r.k0) * 100) / 100).toBe(200);
  expect(r.zelf).toContain('Jij: Peaks · inleg december: uitzetten');
});

test('v547 · Beschermen overslaan: de salarisverdeling van de komende periode en (op 24 dec) het plan en de marge op EUR 0, terugdraaien zet ze terug', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const a = await page.evaluate(() => { const o0 = salKaartData(rekVoorstel()).opzijAfspraak; liqOptZet('beschermen', true); const o1 = salKaartData(rekVoorstel()).opzijAfspraak;
    const k = JSON.parse(JSON.stringify(SET.periodeKeuze)); liqOptZet('beschermen', false); return { o0, o1, o2: salKaartData(rekVoorstel()).opzijAfspraak, k, leeg: Object.keys(SET.periodeKeuze || {}).length }; });
  expect([a.o0, a.o1, a.o2]).toEqual([1630, 0, 1630]);
  /* v548: de vorm van v547 (opties.beschermen) is een inlegbedrag 0 in de periode van 24 dec */
  expect(a.k).toEqual({ '2026-12-24': { opties: {}, inleg: { beschermen: 0 }, op: '2026-12-14' } }); expect(a.leeg).toBe(0);
  /* op 24 dec is dat de lopende periode: plan en marge */
  const p = await page.context().newPage(); await laad(p, d, '2026-12-24');
  const b = await p.evaluate(() => { const pl = () => lagenTegelData().lagen.find((l) => l.k === 'beschermen').plan; const p0 = pl(), m0 = margeData().inleg;
    SET.periodeKeuze = { '2026-12-24': { opties: { beschermen: true }, op: '2026-12-14' } }; save(); try { runMemoVergeten(); } catch (_) {}
    const p1 = pl(), m1 = margeData().inleg; SET.periodeKeuze = {}; save(); try { runMemoVergeten(); } catch (_) {} return { p0, p1, p2: pl(), m0, m1, m2: margeData().inleg }; });
  expect([b.p0, b.p1, b.p2]).toEqual([1630, 0, 1630]);
  expect(Math.round((b.m0 - b.m1) * 100) / 100).toBe(1630); expect(b.m2).toBe(b.m0);
});

for (const w of [360, 390]) {
  test(`v547 · ${w}px: het sheet en de melding lopen niet over`, async ({ page }) => {
    const d = lees(); if (!d) { test.skip(); return; }
    test.setTimeout(240000);
    await laad(page, d, '2026-12-14', w);
    const r = await page.evaluate(() => { go('vooruit'); render(); planLaagKlap('reserveren'); const m = document.querySelector('[data-liqmelding]'); const kaart = document.querySelector('#planLagenKaart');
      const mOver = m.getBoundingClientRect().right > kaart.getBoundingClientRect().right + 1;
      liqOptZet('beschermen', true); liqOptZet('doel:gmvr79i5q', true); openKanIkBetalen(); const sh = document.querySelector('#sheet');
      const over = [...sh.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > sh.getBoundingClientRect().right + 1).length;
      const bed = [...sh.querySelectorAll('[data-liqvak] div, [data-liqeindsamen] span, [data-liqoptie] b, [data-liqres] b')].filter((e) => /^[−+]?€[\d.]+$/.test(e.textContent.trim()) && e.getClientRects().length > 1).length;
      return { mOver, over, sw: sh.scrollWidth, cw: sh.clientWidth, bed }; });
    expect(r.mOver).toBe(false); expect(r.over).toBe(0); expect(r.sw).toBeLessThanOrEqual(r.cw); expect(r.bed).toBe(0);
  });
}

test('v547 aanpassing 1 · het salaris in liqVooruit() bevat geen correctie: salaris EUR 5.216 plus de vaste vergoedingen (de laagste: okt EUR 287, niet nov EUR 412,05)', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(() => { const L = liqVooruit({}); return { SB: L.SB, sal: L.stappen.filter((x) => x.soort === 'salaris').map((x) => x.betaal), aann: (openKanIkBetalen(), document.querySelector('[data-liqaannames]').textContent) }; });
  console.log('V547 salaris ' + JSON.stringify(r.SB));
  expect([r.SB.salaris, r.SB.verg, r.SB.vergLaatste, r.SB.bedrag]).toEqual([5216, 287, 412.05, 5503]);
  expect(r.SB.vergUit.map((x) => [x.datum, x.verg])).toEqual([['2026-11-25', 412.05], ['2026-10-26', 287]]);
  expect(r.sal).toEqual([5503, 5503]);
  expect(r.aann).toContain('salaris €5.503 (je laatste netto salaris met €287 vaste vergoedingen)');
});

/* v557 (gemigreerd): voor je salaris telt nu ook je beleggingsinleg op zijn eigen dag en een overboeking die nog verwacht wordt; de vakken worden
   daarom vergeleken zonder die stappen. v548 (gemigreerd): drie vakken; "Tot 21 dec" komt op 19 dec onder nul (krapste dag 20 dec), dus de melding noemt nu 20 dec, de vroegste
   krappe dag (v547 aanpassing 2 noemde 20 jan: het eerste vak liep toen van vandaag tot 20 jan) */
test('v547 aanpassing 2 · drie vakken (tot 21 dec, tot 21 jan, daarna), de kaart Reserveren noemt de krappe rekening', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(() => { const L = liqVooruit({}), KD = liqVakken(zonderV557(L)); openKanIkBetalen(); const sh = document.querySelector('#kanIkBetalen');
    go('vooruit'); render(); planLaagKlap('reserveren'); const m = document.querySelector('[data-liqmelding]');
    return { KD: KD.map((x) => [liqVakKop(x), x.krap.d, x.onder && x.onder.d]), aann: sh.querySelector('[data-liqaannames]').textContent, mKrap: m.dataset.reskrap, krap: (reserverenOordeel().krap || {}).acc || '' }; });
  console.log('V547 vakken ' + JSON.stringify(r.KD));
  expect(r.KD).toEqual([['Tot 21 dec', '2026-12-20', '2026-12-19'], ['Tot 21 jan', '2027-01-20', '2026-12-30'], ['Daarna', '2027-01-27', '2027-01-24']]);
  expect(r.aann).toContain('inleg op de salarisdag naar je spaarrekening');
  /* v557: de kaart noemt de krapste rekening tot je salaris in plaats van de vroegste krappe dag van alle rekeningen samen */
  expect(r.mKrap).toBe(r.krap);
});
