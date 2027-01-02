/* v567: Plan als rustige lijst. Op tests/v567-stand.js (GECONSTRUEERD: verzonnen namen en bedragen, niets uit een back-up). */
const { test, expect } = require('./klok'); const P = require('./v567-stand'); const { BET, RESV } = P;
require('./grip-tegels').probe(test);   // v568: in de periode staan er geen ringen op Zien
const S = P.STANDEN, rij = (page, k) => page.locator(`#planLagenKaart [data-laag="${k}"]`);
const open = (page, k) => page.locator(`[data-laagregel="${k}"]`).click();

test('1 · Plan opent met elke laag dicht, hooguit een laag staat open, en na terugkomen is alles weer dicht', async ({ page }) => {
  await P.boot(page, S.rustig); const st = () => page.evaluate(() => [...document.querySelectorAll('#planLagenKaart [data-laag]')].filter((e) => e.querySelector('.ldet').offsetHeight > 0).map((e) => e.dataset.laag));
  expect(await st()).toEqual([]); await open(page, 'doelen'); expect(await st()).toEqual(['doelen']); await open(page, 'beschermen'); expect(await st()).toEqual(['beschermen']);
  expect(await page.locator('[data-laagregel="beschermen"]').getAttribute('aria-expanded')).toBe('true'); expect(await page.locator('[data-laagregel="doelen"]').getAttribute('aria-expanded')).toBe('false');
  await page.evaluate(() => renderVooruit()); expect(await st()).toEqual(['beschermen']);   /* opnieuw tekenen klapt niets dicht */
  await open(page, 'beschermen'); expect(await st()).toEqual([]); await open(page, 'groeien'); await page.evaluate(() => { go('dash'); go('vooruit'); }); expect(await st()).toEqual([]);
});
test('2 · dicht toont een laag kleur, naam, bedrag en een zin, zonder percentage of statuslabel; de bedragen tellen op tot de kop', async ({ page }) => {
  await P.boot(page, S.veel); const t = await page.evaluate(() => document.getElementById('s-vooruit').innerText); expect(t).not.toMatch(/%/); await expect(page.locator('#planLagenKaart .chip,#planLagenKaart .badge,#planLagenKaart [data-laagflag]')).toHaveCount(0);
  const r = await page.evaluate(() => { const h = document.getElementById('planLagenHero').dataset, c = (x) => Math.round(+x * 100); return { som: c(h.laagbeschermen) + c(h.laagreserveren) + c(h.laagdoelen) + c(h.laaggroeien) + c(h.laagvrij), kop: c(h.lagenkop), rijen: [...document.querySelectorAll('.lregel')].map((e) => [e.querySelector('.ln').textContent, e.querySelector('.lb').textContent, e.querySelectorAll('.ls').length, getComputedStyle(e.querySelector('.kb')).backgroundColor]), seg: [...document.querySelectorAll('[data-lagenseg]')].map((e) => getComputedStyle(e).backgroundColor) }; });
  expect(Math.abs(r.som - r.kop)).toBeLessThan(100); expect(r.rijen.map((x) => x[0])).toEqual(['Beschermen', 'Reserveren', 'Doelen', 'Groeien']); expect(r.rijen.every((x) => x[2] === 1 && /^€[\d.]+$/.test(x[1]))).toBe(true); expect(r.rijen[0][1]).toBe('€31.250');
  expect(r.rijen.map((x) => x[3])).toEqual(r.seg.slice(0, 4)); expect(new Set(r.seg).size).toBe(r.seg.length);
});
test('3 · de zin per stand: zonder tekort, tekort, lege laag en afgerond doel', async ({ page }) => {
  const W = { rustig: ['Op plan, vol rond januari 2027', '2 betalingen tot 14 jan zijn gedekt', '2 doelen op plan', '€200 minder ingelegd dan gepland'], tekort: [0, 'Betaalrekening komt €424 tekort', 'Inrichting woning vol rond maart 2027', 0], leeg: [0, 'Geen komende posten', 'Nog geen doelen', 'Nog geen beleggingen'], afgerond: ['Op plan, vol rond augustus 2028', 0, 'Verbouwing is afgerond', 'Nog niet ingelegd, €300 gepland'] };
  for (const n of Object.keys(W)) { await P.boot(page, S[n]); const z = await P.zinnen(page); ['beschermen', 'reserveren', 'doelen', 'groeien'].forEach((k, i) => { if (W[n][i]) expect(z[k][0], n + ' ' + k).toBe(W[n][i]); }); }
});
test('4 · de volgorde van de tabel, en alleen een tekort krijgt de waarschuwingskleur', async ({ page }) => {
  await P.boot(page, S.rustig);
  const r = await page.evaluate(() => { const L0 = lagenData(), T0 = lagenTegelData(), PW = lagenPeriode(), TL = planTijdlijnData(), uit = {};
    const zin = (n, k, dL, dl) => { const L = Object.assign({}, L0, dL || {}), T = Object.assign({}, T0, { lagen: T0.lagen.map((l) => l.k === k ? Object.assign({}, l, dl || {}) : l) }); const z = planLaagZin(k, L, T, TL, PW); uit[n] = [z.t, z.let]; };
    const ng = [{ id: 'nf', type: 'noodfonds', naam: 'je noodfonds', bedrag: 120, geld: 0, niveau: 120 }], ac = { stand: 'deels', plan: 200, gestort: 120, voorStort: 120, later: false, erin: 120 };
    zin('b-onbekend', 'beschermen', { saldoMiss: true, nietGedekt: ng }); zin('b-nietgedekt', 'beschermen', { nietGedekt: ng, beschermenDoel: 1 }); zin('b-vol', 'beschermen', { nietGedekt: [], beschermenDoel: L0.beschermen }, { gestort: -16, voorStort: -16 }); zin('b-opgenomen', 'beschermen', { nietGedekt: [] }, { plan: 200, gestort: -16, voorStort: -16 }); zin('b-achter', 'beschermen', { nietGedekt: [] }, ac);
    zin('r-onbekend', 'reserveren', { resMiss: true }); zin('g-geen', 'groeien', { belItems: [] }); zin('g-achter', 'groeien', {}, ac); zin('g-plan', 'groeien', {}, { stand: 'gehaald', plan: 200, gestort: 200, voorStort: 200, later: false, erin: 200 });
    const gs = { saldoMiss: false, nietGedekt: [{ id: 'iw', type: 'goal', naam: 'Verbouwing', bedrag: 86, geld: 0, niveau: 86 }] }; zin('d-nietgedekt', 'doelen', gs); return uit; });
  const st = { 'b-onbekend': ['Stand onbekend, je spaarsaldo ontbreekt', false], 'b-nietgedekt': ['€120 niet gedekt door je spaarsaldo', true], 'b-vol': ['Vol', false], 'b-opgenomen': ['€16 opgenomen deze periode', false], 'b-achter': ['€80 minder ingelegd dan gepland', false],
    'r-onbekend': ['Saldo onbekend', false], 'g-geen': ['Nog geen beleggingen', false], 'g-achter': ['€80 minder ingelegd dan gepland', false], 'g-plan': ['Op plan, €200 ingelegd', false], 'd-nietgedekt': ['Verbouwing: €86 niet gedekt door je spaarsaldo', true] };
  for (const k in st) expect(r[k], k).toEqual(st[k]);
  const kleur = (k) => page.evaluate((k) => { const e = document.querySelector(`[data-laag="${k}"] .ls`), p = document.createElement('i'); p.style.color = 'var(--amber)'; document.body.append(p); const a = getComputedStyle(p).color, c = getComputedStyle(e).color; p.remove(); return c === a; }, k);
  expect(await kleur('groeien')).toBe(false); await P.boot(page, S.tekort); expect(await kleur('reserveren')).toBe(true); expect(await kleur('groeien')).toBe(false);
});
test('5 · Reserveren toont wat er netto bij kwam, met het plan klein eronder', async ({ page }) => {
  await P.boot(page, S.netto); await open(page, 'reserveren'); const e = page.locator('[data-resnetto]'); expect(await e.getAttribute('data-resnetto')).toBe('350.25'); await expect(e).toContainText('Netto €350 ingelegd'); await expect(rij(page, 'reserveren')).not.toContainText('Gestort');
  const r = await page.evaluate((RESV) => { const PW = lagenPeriode(), a = lagenGestortOp(RESV, PW); return { a, N: reserverenNetto(PW) }; }, RESV); expect(r.a).toBeCloseTo(500.5, 2); expect(r.N).toEqual({ gestort: 500.5, eraf: 150.25, netto: 350.25 });
  const t = await page.evaluate(() => { const T = lagenTegelData(), l = T.lagen.find((x) => x.k === 'reserveren'), o = l.plan; const t0 = lagenTegelData; l.plan = 359; const h = planLaagDetail('reserveren', lagenData(), T, null, lagenPeriode(), 0); l.plan = o; const d = document.createElement('div'); d.innerHTML = h; return d.querySelector('[data-resnetto] .sub').textContent; }); expect(t).toBe('€359 gepland');
});
test('6 · de knop draagt tekst en bedrag van Kiezen, opent daar die keuze en boekt niets', async ({ page }) => {
  await P.boot(page, S.tekort); await open(page, 'reserveren'); const k = page.locator('[data-resknop]'); await expect(k).toHaveText('Vul €424 aan uit noodfonds');
  const foto = () => page.evaluate(() => JSON.stringify([TX.length, SET.kiesOver || [], SET.kiesLaten || {}, SET.nfToegewezen, SET.manualBal])); const voor = await foto(), tekst = await k.textContent(), id = await k.getAttribute('data-resknop');
  await k.click(); expect(await foto()).toBe(voor);
  const r = await page.evaluate(() => ({ grip: document.getElementById('s-maand').classList.contains('active'), tab: window._gripTab, id: (document.querySelector('[data-kiesfocus]') || { dataset: {} }).dataset.kiesfocus, aan: document.querySelectorAll('[data-kiesfocus] input:checked').length, t: document.querySelector('[data-kiesfocus]').textContent }));
  expect(r.grip).toBe(true); expect(r.tab).toBe('kiezen'); expect(r.t).toContain(tekst); expect(r.aan).toBe(0); expect(r.t).toContain('€424'); expect(id).toContain(BET);
});
test('7 · is de keuze gemaakt, dan staat er wat je koos in plaats van de knop', async ({ page }) => {
  await P.boot(page, S.gekozen); await open(page, 'reserveren'); await expect(page.locator('[data-resknop]')).toHaveCount(0); await expect(page.locator('[data-resgekozen="nog"]')).toContainText('Gekozen: €424 uit noodfonds'); await expect(page.locator('[data-resgekozen="nog"]')).toContainText('maak zelf €424 over, uiterlijk'); expect((await P.zinnen(page)).reserveren[0]).toMatch(/^Maak zelf €424 over, uiterlijk \d+ jan$/);
  await P.boot(page, S.laten); await open(page, 'reserveren'); await expect(page.locator('[data-resknop]')).toHaveCount(0); await expect(page.locator('[data-reslaten]')).toContainText('Je laat dit lopen'); expect((await P.zinnen(page)).reserveren.slice(0, 2)).toEqual(['Betaalrekening komt €424 tekort', 1]);   /* het tekort zelf blijft zichtbaar */
});
test('8 · er is niets weg: aandeel, noodfonds, buffer, doelen, besteed en inleg staan in de uitklap, met de ingang naar het bestaande scherm', async ({ page }) => {
  await P.boot(page, S.rustig);
  const r = await page.evaluate(() => { const q = (k, s) => document.querySelector(`[data-laag="${k}"] .ldet ${s}`), L = lagenData(), PC = lagenPct(L); return { pct: LAAG_VOLG.map((k) => +q(k, '[data-laagpct]').dataset.laagpct), PC: LAAG_VOLG.map((k) => PC[k]), nf: q('beschermen', '[data-laagdoel]').textContent, buf: q('beschermen', '[data-lagenkpitekst]').textContent, doelen: document.querySelectorAll('[data-laagdoelrij]').length, goals: SET.goals.length, best: !!q('doelen', '[data-lagenbesteed]'), vrij: q('doelen', '[data-laagvrijdoel]').textContent, bel: q('groeien', '[data-laagbelegging]').textContent, kpi: ['beschermen', 'reserveren', 'doelen', 'groeien'].map((k) => !!q(k, '[data-lagenkpi]')) }; });
  expect(r.pct).toEqual(r.PC); expect(r.pct.reduce((a, b) => a + b, 0)).toBe(100); expect(r.nf).toMatch(/€2\.927 van €6\.000/); expect(r.buf).toMatch(/3,4 van 2 maanden/); expect(r.doelen).toBe(r.goals); expect(r.best).toBe(true); expect(r.vrij).toMatch(/€600 van/); expect(r.bel).toMatch(/€1\.020.*€200 per periode/); expect(r.kpi).toEqual([true, true, true, true]);
  for (const [k, id] of [['beschermen', 'laagBeschermen'], ['doelen', 'laagDoelen']]) { await open(page, k); await page.click(`[data-laagalles="${k}"]`); expect(await page.evaluate((id) => !!document.querySelector('#sheetBg.show') && !!document.querySelector('#sheet #' + id), id), k).toBe(true); await page.evaluate(() => closeSheet()); }
  for (const k of ['reserveren', 'groeien']) { await open(page, k); await page.click(`[data-laagalles="${k}"]`); expect(await page.evaluate(() => !!document.querySelector('#sheetBg.show')), k).toBe(true); await page.evaluate(() => closeSheet()); }
});
test('9 · spaargeld zonder bestemming staat er pas boven 10 euro', async ({ page }) => {
  await P.boot(page, { vrij: 9.5 }); await expect(page.locator('[data-spaarvrij]')).toHaveCount(0); await P.boot(page, { vrij: 25 }); await expect(page.locator('#s-vooruit [data-spaarvrij]')).toContainText('€25 niet toegewezen');
});
test('10 · de kop heeft dezelfde opbouw als Home en de voet heeft twee rustige delen', async ({ page }) => {
  await P.boot(page, S.rustig); const maat = (s) => page.evaluate((s) => { const e = document.querySelector(s), b = e.getBoundingClientRect(), c = getComputedStyle(e); return [Math.round(b.left), c.fontSize, c.fontFamily, Math.round(b.top)]; }, s);
  const plan = await maat('[data-lagenkoptekst]'); await page.evaluate(() => go('dash')); const home = await maat('[data-totaalsaldo]'); expect(plan.slice(0, 3)).toEqual(home.slice(0, 3)); expect(Math.abs(plan[3] - home[3])).toBeLessThanOrEqual(2);
  await page.evaluate(() => go('vooruit')); await expect(page.locator('[data-planvoet]')).toHaveText('Datums zijn een schattingBudget aanpassen'); await page.click('[data-planvoet] [data-budgetlink]'); expect(await page.evaluate(() => document.getElementById('sheetBg').classList.contains('show'))).toBe(true); await page.evaluate(() => closeSheet());
  await page.click('[data-planinstel]'); expect(await page.evaluate(() => document.getElementById('sheetBg').classList.contains('show'))).toBe(true);
});
test('11 · meer toegewezen dan er staat: een waarschuwing met het bedrag; een negatief totaal staat rood met het minteken bij het bedrag', async ({ page }) => {
  await P.boot(page, S.min); expect((await P.zinnen(page)).doelen).toEqual(['Inrichting woning: €472 niet gedekt door je spaarsaldo', 1, 'nietgedekt']); await expect(page.locator('[data-laag="doelen"] [data-nietgedekt]')).toHaveCount(1);
  const r = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = planLagenHero(Object.assign({}, lagenData(), { kop: -12345 })); document.getElementById('s-vooruit').prepend(d); const e = d.querySelector('[data-lagenkoptekst]'); return [e.textContent, e.style.color]; }); expect(r).toEqual(['-€12.345', 'var(--red)']);
});
for (const w of [360, 412]) for (const g of [0, 1]) test(`12 · ${w}px${g ? ' met grote letters' : ''}: niets over elkaar, niets buiten het scherm, elk bedrag op een regel`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 });
  for (const n of ['tekort', 'gekozen', 'veel', 'afgerond', 'min']) { await P.boot(page, S[n]); for (const k of [null, 'beschermen', 'reserveren', 'doelen', 'groeien']) { await page.evaluate((k) => { const t = document.getElementById('toast'); if (t) t.remove(); window._planLaag = null; renderVooruit(); if (k) planLaagKlap(k); }, k); if (g) await P.groot(page);
    const b = await P.botsing(page, '#s-vooruit'); expect(b.n).toBeGreaterThan(10); expect(b.uit, `${n} ${k}`).toEqual([]);
    expect(await page.evaluate(() => [...document.querySelectorAll('#s-vooruit .lb,#s-vooruit .hoofdbedrag')].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1; }).length), `${n} ${k}`).toBe(0); } }
});
/* de tegenhanger van v530 e en van v549b-fit zonder back-up */
test('13 · per laag een zin op de regel en de maten in de uitklap, gelijk aan de functies erachter', async ({ page }) => {
  const E = require('./v530-plan'); for (const n of ['rustig', 'netto', 'afgerond', 'leeg']) { await P.boot(page, S[n]); const r = await E.lees(page); E.toets(expect, r); if (n === 'rustig') { expect(r.lagen.beschermen.buffer).toBe('3,4 van 2 maanden'); expect(r.lagen.beschermen.vol).toContain('januari 2027'); expect(r.lagen.doelen.K.achter + r.lagen.doelen.K.gespaard).toBeGreaterThan(0); } }
});
test('14 · Plan met elke laag dicht past op een scherm van 390 x 844', async ({ page }) => {
  const H = require('./v549-helpers'); await page.setViewportSize({ width: 390, height: 844 });
  for (const o of [S.rustig, S.tekort, S.gekozen, S.min, { vrij: 574 }]) { await P.boot(page, o); await H.naar(page, 'vooruit'); const r = await H.pas(page, 'vooruit'); expect(r.bodem).toBeLessThanOrEqual(r.grens); expect(r.scrollH).toBeLessThanOrEqual(r.clientH); }
});
test('15 · Groeien zegt wat er gestort is, ook zonder vaste inleg; "Geen inleg" alleen bij 0 euro', async ({ page }) => {
  const W = [[{ stort: 1 }, 0, '€200 ingelegd'], [{ per: 100, over: 1, stort: 1 }, 0, '€200 ingelegd'], [{ per: 100, over: 1, stort: 1, pauze: 2 }, 0, '€200 ingelegd, inleg staat op pauze'], [{ per: 100, over: 1, stort: 1, pauze: 1 }, 0, '€200 ingelegd'],
    [{ per: 100, stort: 1 }, 200, 'Op plan, €200 ingelegd'], [{ per: 100, over: 1 }, 0, 'Geen inleg in deze periode'], [{}, 0, 'Geen vaste inleg']];
  for (const [g, plan, zin] of W) { await P.boot(page, { groei: g }); const n = JSON.stringify(g), l = await page.evaluate(() => { const x = lagenTegelData().lagen.find((y) => y.k === 'groeien'); return [x.plan, x.gestort]; }); expect(l, n).toEqual([plan, g.stort ? 200 : 0]); expect((await P.zinnen(page)).groeien.slice(0, 2), n).toEqual([zin, 0]); }
  const d = await page.evaluate(() => { const L = lagenData(), T = lagenTegelData(), PW = lagenPeriode(); SET.assets[0].per = 300; T.lagen = T.lagen.map((l) => l.k === 'groeien' ? Object.assign({}, l, { stand: 'nognie', plan: 300, gestort: 100, voorStort: 100 }) : l); return planLaagZin('groeien', L, T, planTijdlijnData(), PW).t; }); expect(d).toBe('€100 van €300 ingelegd');
});
/* ronde 3: de synthetische tegenhanger van v549 i. De inleg op Reserveren is gehaald (o.netto), maar een post is op zijn betaaldag niet gedekt. */
const status = (page) => page.evaluate(() => { closeSheet(); go('vooruit'); renderVooruit(); const O = reserverenOordeel(), plan = Object.fromEntries([...document.querySelectorAll('#planLagenKaart [data-laag]')].map((e) => [e.dataset.laag, [e.dataset.laagstatus, e.querySelector('.ls').textContent, e.querySelector('.ls').classList.contains('let')]]));
  go('maand'); gripKiesTab('zien'); const G = lagenGripData(), l = G.lagen.find((x) => x.k === 'reserveren'), m = __tegels().querySelector('[data-meter="lagen"]'), s = m.querySelector('[data-lagensub]'), g = m.querySelector('[data-lagengroot]'); openGripLagen(); const o = document.querySelector('[data-lagenoordeel="reserveren"]');
  return { O: O.stand, plan, inleg: l.stand, res: l.opPlan, n: G.opPlan, anders: G.lagen.filter((x) => x.k !== 'reserveren' && x.opPlan).length, tegel: [+s.dataset.lagenopplan, s.textContent, g.dataset.lagenachter, +g.dataset.lagengroot], sheet: o.textContent, kop: +document.getElementById('gripLagenSheet').dataset.lagengehaald }; });
test('16 · de status van Reserveren volgt de zin: een tekort op de betaaldag of een rekening onder nul is achter, op Plan en in de tegel Lagen', async ({ page }) => {
  await P.boot(page, { netto: 1 }); const goed = await status(page); expect(goed.inleg).toBe('gehaald'); expect([goed.O, goed.plan.reserveren[0], goed.res]).toEqual(['op plan', 'op plan', true]); expect(goed.n).toBe(goed.anders + 1); expect(goed.tegel[0]).toBe(goed.n);
  await P.boot(page, { netto: 1, advies: 9000 }); const r = await status(page), b = r.tegel[3].toLocaleString('nl-NL');
  expect(r.inleg, 'invoermeting: de inleg is op plan').toBe('gehaald'); expect([r.O, r.plan.reserveren[0], r.plan.reserveren[2]]).toEqual(['achter', 'achter', true]); expect(r.plan.reserveren[1]).toMatch(/^€[\d.]+ tekort voor Advies voorbeeld op 12 jan$/);
  expect(r.res).toBe(false); expect(r.n).toBe(r.anders); expect(r.tegel.slice(0, 3)).toEqual([r.n, `Reserveren achter · ${r.n}/3 op plan`, 'reserveren']); expect(r.kop).toBe(r.n); expect(r.plan.reserveren[1]).toContain(`€${b} tekort`); expect(r.sheet).toBe(r.plan.reserveren[1]);
  /* een laag die zonder tekort achterloopt is rustig van kleur en toch achter */
  expect(r.plan.groeien).toEqual(['achter', '€200 minder ingelegd dan gepland', false]);
  /* komt het moment van de inleg nog, dan gaat het tekort toch voor en heet het niet "nog niet" */
  const nn = await page.evaluate(() => { const e = window.lagenTegelData, T = e(); window.lagenTegelData = () => Object.assign({}, T, { lagen: T.lagen.map((l) => l.k === 'reserveren' ? Object.assign({}, l, { stand: 'nognie', plan: 50, voorStort: 0, gestort: 0 }) : l) }); closeSheet(); renderMaand(); const t = __tegels().querySelector('[data-lagensub]').textContent; window.lagenTegelData = e; return t; }); expect(nn).toMatch(/^Reserveren achter/);
  await P.boot(page, S.tekort); const k = await status(page); expect(k.plan.reserveren.slice(0, 2)).toEqual(['achter', 'Betaalrekening komt €424 tekort']); expect([k.O, k.res, k.n, k.tegel[3]]).toEqual(['achter', false, k.anders, 424]);
});
