/* v548 · Kan ik dit betalen? per salaris, op je eigen back-up van 11 dec (de tweede, _1), klok 14 dec. Zonder MINDER_EXPORT_11DEC1 skipt de test.
 * De back-up staat nooit in de repo.
 *   MINDER_EXPORT_11DEC1=<pad> TZ=Europe/Amsterdam npx playwright test tests/v548-export.spec.js --reporter=line
 * Fixture zoals v547-export: de advocaat-reserveringen op 21 dec en 24 jan, eenmalig "Vakantiegeld" EUR 1.185 op 21 dec. */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_11DEC1; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
const DEC = '2026-12-24', JAN = '2027-01-25';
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
/* de vakken en de reeks bij de bewaarde keuze */
const stand = (page) => page.evaluate(() => { const L = zonderV557(liqVooruit(liqKeuzeHuidig().opties));
  return { vak: liqVakken(L).map((v) => [liqVakKop(v), v.krap.d, v.krap.betaal, v.onder ? v.onder.d : null]), dagen: L.dagen.map((x) => [x.d, x.betaal, x.totaal]) }; });
const verschil = (A, B, f) => { for (let i = 0; i < A.dagen.length; i++) { const [d, ba, ta] = A.dagen[i], [, bb, tb] = B.dagen[i];
  expect([d, Math.round((bb - ba) * 100) / 100, Math.round((tb - ta) * 100) / 100]).toEqual([d, f(d), 0]); } };

test('v548 · de vier combinaties: de vakken, en elk verschil is precies het gekozen bedrag vanaf zijn salaris', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const A = await stand(page);
  await page.evaluate((k) => liqInlegZet(k, 'beschermen', 0), DEC); const B = await stand(page);
  await page.evaluate((k) => liqInlegZet(k, 'beschermen', 0), JAN); const C = await stand(page);
  await page.evaluate((k) => { liqInlegZet(k, 'beschermen', 300); liqOptZet('terug', true, { bedrag: 300, dag: '2027-01-15' }); }, JAN); const D = await stand(page);
  for (const [n, X] of [['plan', A], ['21 dec 0', B], ['21 dec en 21 jan 0', C], ['21 dec 0, 21 jan 300, terug 300 op 15 jan', D]]) console.log(`V548 ${n}: ${X.vak.map((v) => `${v[0]} ${v[2]} (krapst ${v[1]}${v[3] ? ', onder nul vanaf ' + v[3] : ''})`).join(' | ')}`);
  /* v553a (deel 3, ronde 2 punt 1): was -2307,18 en -2784,02. OORZAAK: de aankoop van EUR 599,33 (1 dec, helemaal uit een doel) maakte van de betaaldienst
     een post per vier weken van EUR 599,33, dus op 29 dec "nog te betalen". potVastDelen() trok dat, geklemd op het potje, als vast deel af: een heel potje
     van EUR 376 telde vanaf 24 dec in geen enkele periode als uitgave, terwijl de lijst vaste lasten er maar EUR 44 voor droeg. Nu telt het potje weer (en de
     post van EUR 44 niet): 376 x 28/32 - 44 = EUR 285 lager op 20 jan, en 376 + 376 x 3/30 - 44 = EUR 369,60 lager op 27 jan. Nagebouwd in
     tests/v553a-2.spec.js; op deze back-up legt tests/v553a-export.spec.js de oorzaak vast.
     NAGEREKEND (ronde 3; dagbedragen op centen gerond): 2307,18 + 28 x 11,75 - 44 = 2592,18 en 2784,02 + 376 + 3 x 12,53 - 44 = 3153,61. Zo ook B, C en D: het
     getal van main min 285,00 of 369,59. */
  expect(A.vak.map((v) => [v[0], v[1], v[2], v[3]])).toEqual([['Tot 21 dec', '2026-12-20', -319.69, '2026-12-19'], ['Tot 21 jan', '2027-01-20', -2592.18, '2026-12-30'], ['Daarna', '2027-01-27', -3153.61, '2027-01-24']]);
  verschil(A, B, (x) => (x >= '2026-12-21' ? 1630 : 0));
  verschil(A, C, (x) => (x >= '2027-01-21' ? 3260 : x >= '2026-12-21' ? 1630 : 0));
  verschil(A, D, (x) => (x >= '2027-01-21' ? 1630 + 1330 + 300 : x >= '2027-01-15' ? 1630 + 300 : x >= '2026-12-21' ? 1630 : 0));
  expect(B.vak.map((v) => v[2])).toEqual([-319.69, -962.18, -1523.61]);   // elk EUR 285 en EUR 369,59 lager, zie hierboven
  expect(C.vak.map((v) => v[2])).toEqual([-319.69, -962.18, 106.39]);
  expect(D.vak.map((v) => v[2])).toEqual([-319.69, -662.18, 106.39]);
  const k = await page.evaluate(() => JSON.parse(JSON.stringify(SET.periodeKeuze)));
  expect(k).toEqual({ [DEC]: { opties: { terug: { bedrag: 300, dag: '2027-01-15' } }, inleg: { beschermen: 0 }, op: '2026-12-14' }, [JAN]: { opties: {}, inleg: { beschermen: 300 }, op: '2026-12-14' } });
});

test('v548 · de opbouw van elk vak telt op tot het vak, uit de stappen van liqVooruit()', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(([dec, jan]) => { liqInlegZet(dec, 'beschermen', 0); liqInlegZet(jan, 'beschermen', 300); liqOptZet('terug', true, { bedrag: 300, dag: '2027-01-15' });
    openKanIkBetalen(); const uit = [];
    /* v557 ronde 2: het geld van je reserverings- of spaarrekening voor betalingen in dit vak die van een betaalrekening afgaan, tot en met de krapste dag */
    const R = rekBetaal(), bron = (D) => Math.round(betaalPlan().betalingen.filter((b) => !b.later && (!b.afschrijf || R.includes(b.afschrijf)) && b.datum >= D.van && b.datum <= D.krapdag)
      .reduce((a, b) => a + b.bronnen.filter((x) => x.soort !== 'salaris' && !R.includes(x.acc)).reduce((c, x) => c + x.bedrag, 0), 0) * 100) / 100;
    for (const v of liqVakken(liqVooruit(liqKeuzeHuidig().opties))) { liqVakKies(v.i); const ob = document.querySelector(`[data-liqopbouw="${v.i}"]`);
      uit.push({ vak: +document.querySelector(`[data-liqvak="${v.i}"]`).dataset.krapbetaal, rijen: [...ob.querySelectorAll('[data-liqopbouwrij]')].map((x) => [x.dataset.liqopbouwrij, +x.dataset.bedrag]),
        eind: +ob.querySelector('[data-liqopbouweind]').dataset.bedrag, tekst: ob.innerText.replace(/\n/g, ' | '), bron: bron(document.querySelector(`[data-liqvak="${v.i}"]`).dataset) }); }
    return uit; }, [DEC, JAN]);
  for (const v of r) { console.log('V548 opbouw ' + v.tekst); const som = v.rijen.reduce((a, x) => a + x[1], 0); expect(Math.round(som * 100) / 100).toBe(v.eind); expect(v.eind).toBe(v.vak); }
  /* v557 ronde 2 (gemigreerd): de rij "plan". Sinds v557 is het geld in Reserveren de laatste bron van het betaalplan (tot v557 was het geen bron). De rij
     reservering haalt de hele betaling van je betaalrekening; het deel dat Reserveren (of spaargeld) draagt komt daar op dezelfde dag als overboeking bij.
     Dat zijn twee kanten van een betaling en geen dubbeltelling: de rij is precies de som van die bronnen, en de rijen tellen op tot het vak (hierboven). */
  const plan = r[1].rijen.find((x) => x[0] === 'plan'); expect(plan ? plan[1] : 0).toBeCloseTo(r[1].bron, 2);
  expect(r[1].rijen.map((x) => x[0]).filter((k) => k !== 'plan')).toEqual(['begin', 'salaris', 'eenmalig', 'terug', 'reservering', 'inleg', 'groeien', 'vast', 'potjes']);
  expect(r[1].tekst).toContain('Vaste lasten (');
});

test('v548 · de keuze per salaris landt in de periode van dat salaris: 14 dec de salarisverdeling, 24 dec het plan en de marge; terugdraaien zet ze terug', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const a = await page.evaluate(([dec, jan]) => { const o = () => salKaartData(rekVoorstel()).opzijAfspraak; const o0 = o();
    liqInlegZet(jan, 'beschermen', 300); const o1 = o(); liqInlegZet(dec, 'beschermen', 750); const o2 = o();
    openKanIkBetalen(); liqSectie('stappen'); const st = [...document.querySelectorAll('[data-liqstap]')].map((x) => x.querySelector('.small').textContent);
    document.querySelector(`[data-liqstap="inleg:${dec}:beschermen"] [data-liqterug]`).click(); const o3 = o();
    liqInlegZet(jan, 'beschermen', 'plan'); return { o0, o1, o2, o3, st, leeg: Object.keys(SET.periodeKeuze || {}).length }; }, [DEC, JAN]);
  console.log('V548 stappen ' + JSON.stringify(a.st));
  expect([a.o0, a.o1, a.o2, a.o3]).toEqual([1630, 1630, 750, 1630]); expect(a.leeg).toBe(0);
  expect(a.st).toEqual(['1. Jij: N26 · overboeking naar je noodfonds van 21 dec: naar €750', '1. Jij: N26 · overboeking naar je noodfonds van 21 jan: naar €300'.replace('1.', '2.')]);
  const p = await page.context().newPage(); await laad(p, d, '2026-12-24');
  const b = await p.evaluate(([dec, jan]) => { const pl = () => lagenTegelData().lagen.find((l) => l.k === 'beschermen').plan; const p0 = pl(), m0 = margeData().inleg;
    SET.periodeKeuze = { [jan]: { opties: {}, inleg: { beschermen: 300 }, op: '2026-12-14' } }; save(); try { runMemoVergeten(); } catch (_) {} const pJ = pl();
    SET.periodeKeuze = { [dec]: { opties: {}, inleg: { beschermen: 300 }, op: '2026-12-14' } }; save(); try { runMemoVergeten(); } catch (_) {}
    const p1 = pl(), m1 = margeData().inleg; SET.periodeKeuze = {}; save(); try { runMemoVergeten(); } catch (_) {} return { p0, pJ, p1, p2: pl(), m0, m1, m2: margeData().inleg }; }, [DEC, JAN]);
  expect([b.p0, b.pJ, b.p1, b.p2]).toEqual([1630, 1630, 300, 1630]);
  expect(Math.round((b.m0 - b.m1) * 100) / 100).toBe(1330); expect(b.m2).toBe(b.m0);
});

test('v548 · Noodfonds na 21 jan en de koppen van de secties', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(([dec, jan]) => { const t = () => document.querySelector('[data-liqnoodfondsna]').textContent, s = (k) => document.querySelector(`[data-liqsectie="${k}"] [data-liqsectiestatus]`).textContent;
    openKanIkBetalen(); const t0 = t(), s0 = [s('inleg'), s('opties')];
    liqInlegZet(dec, 'beschermen', 0); liqInlegZet(jan, 'beschermen', 300); liqOptZet('terug', true, { bedrag: 300, dag: '2027-01-15' });
    return { t0, s0, t1: t(), s1: [s('inleg'), s('opties')], badge: document.querySelector('[data-liqbadge]').textContent }; }, [DEC, JAN]);
  expect(r.t0).toBe('Noodfonds na 21 jan €5.766 van €5.766 · vol ≈ jan 2027');
  expect(r.t1).toBe('Noodfonds na 21 jan €3.266 van €5.766 · vol ≈ mrt 2027');
  expect(r.s0).toEqual(['volgens plan', 'niets gekozen']); expect(r.s1).toEqual(['2 aangepast', '1 gekozen']); expect(r.badge).toBe('3');
});

for (const w of [360, 390]) {
  test(`v548 · ${w}px: niets loopt over, de vakken blijven bovenaan, geen bedrag breekt`, async ({ page }) => {
    const d = lees(); if (!d) { test.skip(); return; }
    test.setTimeout(240000);
    await laad(page, d, '2026-12-14', w);
    const r = await page.evaluate(([dec, jan]) => { liqInlegZet(dec, 'beschermen', 0); liqInlegZet(jan, 'beschermen', 300); liqOptZet('terug', true, { bedrag: 300, dag: '2027-01-15' });
      openKanIkBetalen(); liqSectie('opties'); liqSectie('stappen'); liqVakKies(1); const sh = document.querySelector('#sheet'), rr = sh.getBoundingClientRect();
      const over = [...sh.querySelectorAll('*')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > rr.right + 1).map((e) => e.tagName).slice(0, 5);
      const breek = [...sh.querySelectorAll('span[style*="nowrap"], b')].filter((e) => /^[−+]?€[\d.]+$/.test(e.textContent.trim()) && e.getBoundingClientRect().height > 28).length;
      const vak = sh.querySelector('[data-liqvakken]'); sh.scrollTop = sh.scrollHeight; const top1 = vak.getBoundingClientRect().top;
      return { over, sw: sh.scrollWidth, cw: sh.clientWidth, breek, top1, sheetTop: rr.top, scroll: sh.scrollTop, hoog: document.querySelector('[data-liqgrafiek]').getBoundingClientRect().height }; }, [DEC, JAN]);
    console.log(`V548 ${w}px grafiek ${Math.round(r.hoog)} px, scroll ${r.scroll}`);
    expect(r.over).toEqual([]); expect(r.sw).toBeLessThanOrEqual(r.cw); expect(r.breek).toBe(0);
    expect(r.scroll).toBeGreaterThan(100); expect(Math.abs(r.top1 - r.sheetTop)).toBeLessThan(3);
  });
}
