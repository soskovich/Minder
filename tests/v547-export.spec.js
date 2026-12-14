/* v547 · Kan ik dit betalen? op je eigen back-up van 11 dec (de tweede, _1), klok 14 dec. Zonder MINDER_EXPORT_11DEC1 skipt de test.
 * De back-up staat nooit in de repo.
 *   MINDER_EXPORT_11DEC1=<pad> TZ=Europe/Amsterdam npx playwright test tests/v547-export.spec.js --reporter=line
 * De fixture zet de dag van de twee advocaat-reserveringen op 21 dec en 24 jan, en een eenmalig inkomen "Vakantiegeld" EUR 1.185 op 21 dec
 * (zoals gevraagd); de data van de back-up zelf blijft ongemoeid (de jan-post staat er met intervalM 12). */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_11DEC1; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, dag, w) {
  await page.route('**/sw.js', (r) => r.abort());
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

test('v547 · de melding staat bij Reserveren en verdwijnt als Reserveren de reserveringen draagt', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(() => { go('vooruit'); render(); const m = document.querySelector('#planLagenKaart [data-laag="reserveren"] [data-liqmelding]');
    const t0 = m ? m.textContent.replace(/\s+/g, ' ').trim() : null; const ra = resAccId();
    /* Reserveren genoeg: het saldo van die rekening (gekoppeld) op de som van de reserveringen */
    ACCMETA[ra].balance = 3000; try { runMemoVergeten(); } catch (_) {} render();
    return { t0, m1: !!document.querySelector('[data-liqmelding]') }; });
  console.log('V547 melding ' + r.t0);
  expect(r.t0).toMatch(/^● Over 7 dagen €1\.500 \(en nog €1\.500 op 24 jan\), Reserveren heeft €42\. Je kunt het betalen; op je betaalrekeningen wordt het krap rond /);
  expect(r.m1).toBe(false);
});

test('v547 · het sheet: grafiek, twee vakken, opties zonder voorkeuze; een vinkje verandert de krapste dag met zijn bedrag en Jouw stappen verschijnt', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(() => { openKanIkBetalen(); const sh = document.querySelector('#kanIkBetalen');
    const o = { grafiek: !!sh.querySelector('[data-liqgrafiek] [data-liqbetaal]') && !!sh.querySelector('[data-liqgrafiek] [data-liqtotaal]') && !!sh.querySelector('[data-liqnul]') && !!sh.querySelector('[data-liqkrappunt]'),
      salLab: sh.querySelectorAll('[data-liqsalaris]').length, rood: !!sh.querySelector('[data-liqrood]'), vakken: [!!sh.querySelector('[data-liqvakkrap]'), !!sh.querySelector('[data-liqvakeind]')],
      opties: [...sh.querySelectorAll('[data-liqoptie]')].map((x) => [x.dataset.liqoptie, +x.dataset.bedrag, x.querySelector('input').checked]), k0: +sh.dataset.liqkrapbetaal,
      res: sh.querySelector('[data-liqresuitleg]').textContent, stappen0: !!sh.querySelector('[data-liqstappen]') };
    liqOptZet('groeien', true); const sh2 = document.querySelector('#kanIkBetalen'); o.k1 = +sh2.dataset.liqkrapbetaal; o.stappen1 = sh2.querySelectorAll('[data-liqstap]').length;
    o.zelf = sh2.querySelector('[data-liqoptie="groeien"] [data-liqzelf]').textContent; return o; });
  console.log('V547 opties ' + JSON.stringify(r.opties));
  expect(r.grafiek).toBe(true); expect(r.salLab).toBe(2); expect(r.rood).toBe(true); expect(r.vakken).toEqual([true, true]);
  expect(r.opties.map((x) => x[0])).toEqual(['beschermen', 'groeien', 'doel:gmvr79i5q', 'potjes', 'kas']);
  expect(r.opties.every((x) => x[2] === false)).toBe(true);
  expect(r.opties.find((x) => x[0] === 'beschermen')[1]).toBe(1630);
  expect(r.res).toBe('In Reserveren staat €42. Er moet dus €2.958 uit je salaris, je eenmalig inkomen of je spaargeld komen.');
  expect(r.stappen0).toBe(false); expect(r.stappen1).toBe(1);
  expect(Math.round((r.k1 - r.k0) * 100) / 100).toBe(200);
  expect(r.zelf).toBe('Zelf regelen: Peaks > inleg van december pauzeren');
});

test('v547 · Beschermen overslaan: de salarisverdeling van de komende periode en (op 24 dec) het plan en de marge op EUR 0, terugdraaien zet ze terug', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const a = await page.evaluate(() => { const o0 = salKaartData(rekVoorstel()).opzijAfspraak; liqOptZet('beschermen', true); const o1 = salKaartData(rekVoorstel()).opzijAfspraak;
    const k = JSON.parse(JSON.stringify(SET.periodeKeuze)); liqOptZet('beschermen', false); return { o0, o1, o2: salKaartData(rekVoorstel()).opzijAfspraak, k, leeg: Object.keys(SET.periodeKeuze || {}).length }; });
  expect([a.o0, a.o1, a.o2]).toEqual([1630, 0, 1630]);
  expect(a.k).toEqual({ '2026-12-24': { opties: { beschermen: true }, op: '2026-12-14' } }); expect(a.leeg).toBe(0);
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
    const r = await page.evaluate(() => { go('vooruit'); render(); const m = document.querySelector('[data-liqmelding]'); const kaart = document.querySelector('#planLagenKaart');
      const mOver = m.getBoundingClientRect().right > kaart.getBoundingClientRect().right + 1;
      liqOptZet('beschermen', true); liqOptZet('doel:gmvr79i5q', true); openKanIkBetalen(); const sh = document.querySelector('#sheet');
      const over = [...sh.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > sh.getBoundingClientRect().right + 1).length;
      const bed = [...sh.querySelectorAll('[data-liqvakkrap] div, [data-liqvakeind] div, [data-liqoptie] b, [data-liqres] b')].filter((e) => /^[−+]?€[\d.]+$/.test(e.textContent.trim()) && e.getClientRects().length > 1).length;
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

test('v547 aanpassing 2 · de krapste dag valt na het salaris van 21 jan: twee vakken (vóór en daarna), de melding noemt de vroegste krappe dag', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(() => { const L = liqVooruit({}), KD = liqKrapDelen(L); openKanIkBetalen(); const sh = document.querySelector('#kanIkBetalen');
    const vak = (k) => { const v = sh.querySelector(`[data-liqvakkrap="${k}"]`); return v ? v.innerText.replace(/\s+/g, ' ').trim() : null; };
    go('vooruit'); render(); const m = document.querySelector('[data-liqmelding]');
    return { KD: KD.map((x) => [x.soort, x.sal, x.krap.d, x.krap.betaal]), voor: vak('voor'), na: vak('na'), een: !!sh.querySelector('[data-liqvakkrap=""]'),
      aann: sh.querySelector('[data-liqaannames]').textContent, melding: m.textContent, mKrap: m.dataset.liqkrap }; });
  console.log('V547 delen ' + JSON.stringify(r.KD) + ' · ' + r.voor + ' | ' + r.na);
  expect(r.KD.map((x) => [x[0], x[1], x[2]])).toEqual([['voor', '2027-01-21', '2027-01-20'], ['na', '2027-01-21', '2027-01-27']]);
  expect(r.voor).toMatch(/^Vóór je salaris van 21 jan −€[\d.]+ krapste dag 20 jan · haal voor 19 dec geld van je spaarrekening$/);
  expect(r.na).toMatch(/^Daarna −€[\d.]+ krapste dag 27 jan · haal voor 2[1-7] jan geld van je spaarrekening$/);
  expect(r.een).toBe(false);
  expect(r.aann).toContain('Je inleg gaat op de salarisdag naar je spaarrekening');
  expect(r.mKrap).toBe('2027-01-20'); expect(r.melding).toContain('wordt het krap rond 20 jan');
});
