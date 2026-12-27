/* v553a RONDE 3. (1) HET VASTE DEEL VAN EEN POTJE VERANDERT DOOR v553a ALLEEN BIJ EEN PARTIJ DIE DOOR DEEL 3 UIT HET SCHEMA VIEL. Gemeld op een back-up: Vervoer
   824 -> 702. Naast main 46abe04 (git show) op dezelfde verzonnen boekingen (tests/v553a-stand.js): (a) vaste posten zonder enige betaling uit een doel of
   reservering, met een eerste boeking die anders geschreven is of een ander bedrag heeft; (b) een post van vorige maand die het schema niet kent (de terugval)
   en die (deels) uit een reservering of doel kwam. (2) Grip past op 22 en 23 dec, absoluut en niet alleen vergeleken met de stand zonder de potjevraag.
   Sabotages: tools/v553a-3-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v553a-stand');
const S523 = require('./v523-stand');
const H = require('./v549-helpers');
const { BET } = S;
const OUD = require('child_process').execSync('git show 46abe04:index.html', { maxBuffer: 1 << 26 }).toString();

/* boekingen {d, a, n, cat, res, doel}: n = de naam, res/doel = het deel uit een reservering of doel */
const meet = async (context, html, L, dag) => { const page = await context.newPage(); if (html) await page.route(/index\.html/, (r) => r.fulfill({ contentType: 'text/html', body: html })); await S.boot(page, dag || '2026-12-14');
  const r = await page.evaluate(({ L, BET }) => { SET.goals = [{ id: 'gtest', naam: 'Testdoel', doel: 5000, gespaard: 3000, streef: '2028-01' }]; SET.uitDoel = {}; SET.uitReservering = {}; SET.budgets.vervoer = 3000;
    for (const x of L) { const t = { id: '', date: x.d, amount: -x.a, acc: BET, name: x.n, desc: 'SEPA INCASSO ' + x.n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = x.cat || 'vervoer'; if (x.res) SET.uitReservering[t.id] = x.res; if (x.doel) SET.uitDoel[t.id] = { doel: 'gtest', bedrag: x.doel }; }
    TX.sort((a, b) => a.date.localeCompare(b.date)); SET.periodeBudgetVast = {}; save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
    const sp = budgetVoorPeriode(periodeVan('2026-12-28')).split, R = rekVoorstel();
    return { patroon: typeof patroonBedrag === 'function', vervoer: (sp.vervoer || {}).vast || 0, split: Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, v.vast])), dagen: liqVooruit({}).dagen.map((x) => [x.d, x.betaal]), laten: R.rek.map((x) => [rekNaam(x.acc), x.laten]),
      schema: recurringSchedule().filter((s) => s.type === 'fixed').map((s) => [s.key, s.name, s.amount, s.cat]), nog: monthLiquidity().fixDueItems.map((x) => [x.key, Math.round(x.amount), !!x.terugval]) }; }, { L, BET });
  await page.close(); return r; };
const naast = async (context, L, dag) => { const oud = await meet(context, OUD, L, dag), nu = await meet(context, null, L, dag); expect([oud.patroon, nu.patroon], 'de eerste pagina draait main').toEqual([false, true]); return { oud, nu }; };
const reeks = (n, a, D, o) => D.map((d, i) => ({ d, a: Array.isArray(a) ? a[i] : a, n: Array.isArray(n) ? n[i] || n[n.length - 1] : n, ...(o || {}) }));
const VAST = [...reeks(['Autolease Voorbeeld', 'AUTOLEASE VOORBEELD'], [512, 537, 537, 537], ['2026-08-11', '2026-09-11', '2026-10-12', '2026-11-11']), ...reeks(['Verzekeraar X 12', 'VERZEKERAAR X'], [9, 99, 99], ['2026-09-20', '2026-10-20', '2026-11-20']),
  ...reeks(['Wegendienst', 'WEGENDIENST'], [60, 66], ['2026-06-20', '2026-09-20'])];

test('punt 1 · vaste posten zonder doel of reservering, eerste boeking anders geschreven of een ander bedrag: alles gelijk aan main', async ({ context }) => {
  const { oud, nu } = await naast(context, VAST);
  expect(oud.schema.filter((s) => /AUTOLEASE|VERZEKERAAR|WEGEN/.test(s[0])).map((s) => [s[1], s[2]]).sort(), 'de invoer: drie posten, met de naam van de eerste en het bedrag van de laatste boeking').toEqual([['Autolease Voorbeeld', 537], ['Verzekeraar X 12', 99], ['Wegendienst', 66]]);
  expect(oud.vervoer, 'de invoer: Vervoer heeft een vast deel').toBeGreaterThan(600); expect({ ...nu, patroon: 0 }).toEqual({ ...oud, patroon: 0 });
});
/* een losse incasso van vorige maand die het schema niet kent telt een maand als "nog te betalen" (de terugval, v328) en dus in het vaste deel */
for (const [naam, extra] of [['helemaal uit een reservering', { res: 122 }], ['deels uit een reservering', { res: 80 }], ['helemaal uit een doel', { doel: 122 }], ['zonder dekking', {}]]) test(`punt 1 · een post van vorige maand buiten het schema, ${naam}: het vaste deel van Vervoer blijft dat van main`, async ({ context }) => {
  const L = [...VAST, ...reeks('Garage Voorbeeld', 122, ['2026-11-16'], extra)], { oud, nu } = await naast(context, L), zonder = await meet(context, null, VAST);
  expect(oud.nog.filter((x) => /GARAGE/.test(x[0])), 'de invoer: op main komt hij uit de terugval').toEqual([['GARAGE VOORBEELD', 122, true]]); expect(oud.vervoer - zonder.vervoer, 'de invoer: hij draagt EUR 122 van het vaste deel').toBe(122);
  expect(nu.vervoer).toBe(oud.vervoer); expect(nu.nog).toEqual(oud.nog); expect(nu.dagen).toEqual(oud.dagen); expect(nu.laten).toEqual(oud.laten);
});
test('punt 1 · alleen de partij die door deel 3 uit het schema valt verschuift: het andere potje blijft gelijk aan main', async ({ context }) => {
  const L = [...VAST, ...reeks('Garage Voorbeeld', 122, ['2026-11-16'], { res: 122 }), { d: '2026-11-03', a: 44, n: 'Betaaldienst', cat: 'shopping' }, { d: '2026-12-01', a: 599.33, n: 'Betaaldienst', cat: 'shopping', doel: 599.33 }, { d: '2026-12-05', a: 44, n: 'Betaaldienst', cat: 'shopping' }];
  const { oud, nu } = await naast(context, L); expect(nu.split.shopping || 0, 'de invoer: het potje met de doelaankoop verschuift').not.toBe(oud.split.shopping || 0);
  for (const k of new Set([...Object.keys(oud.split), ...Object.keys(nu.split)])) if (k !== 'shopping') expect(nu.split[k], k).toBe(oud.split[k]);
});

/* n andere meldingen naast de salariskaart van v551y en de potjevraag; de hoogtes per blok staan in de changelog */
for (const w of [390, 360]) for (const dag of ['2026-12-22', '2026-12-23']) test(`punt 2 · ${dag.slice(8)} dec, ${w} x 844: Zien past met de salariskaart, de potjevraag en 1 tot 3 andere meldingen`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 844 }); await S523.boot(page, { salDec: '2026-12-21', dag });
  for (const n of [1, 2, 3]) {
    await page.evaluate(({ n, BET }) => { SET.irregularIncome = ['Bonus een', 'Bonus twee', 'Bonus drie'].slice(0, n).map((naam, i) => ({ id: 'irr' + i, naam, ym: '2026-12', dag: 1 + i, amount: 100 + i }));
      SET.vastVerwacht = [{ id: 'vvx', naam: 'Woonlast', bedrag: 1600, ritme: 1, eerste: '2026-12-29', laatste: '', rest: null, cat: 'huur', acc: BET, schatting: true, op: '2026-12-01' }]; save(); runMemoVergeten(); window._rekV = null; window._gripCyc = null;
      go('maand'); window._gripTab = 'zien'; renderMaand(); const g = document.querySelector('#gripOpvalt [data-vak="opvaltnog"]'); if (g) g.open = true; }, { n, BET: S523.BET });
    await page.waitForTimeout(200); const p = await H.pas(page, 'maand');
    const r = await page.evaluate(() => { const h = (q) => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().height) : 0; }, k = document.querySelector('[data-salvbinnenkop]'), o = document.getElementById('gripOpvalt'), z = o.querySelector('[data-opvaltnogsheet]');
      return { tegels: h('#gripMeters'), budget: h('#gripBudgetBalk'), tabs: h('#gripTabs'), salaris: h('[data-salvmelding]'), opvalt: h('#gripOpvalt'), gegevens: h('#gripGegevens'), voet: h('#gripSlim'),
        krap: document.getElementById('gripInhoud').classList.contains('zien-krap'), kop: k.textContent.replace(/\s+/g, ' '), titel: k.title, kopAf: k.scrollWidth > k.clientWidth + 1, zichtbaar: k.innerText.replace(/\s+/g, ' '), rijen: [...o.querySelectorAll(':scope > .row[data-opvalt]')].filter((e) => e.offsetHeight > 20).length, kopVraag: /past niet/.test(o.querySelector('[data-opvaltkop]').innerText), n: +o.dataset.opvaltn, zicht: +o.dataset.opvaltzicht, nog: z ? +z.dataset.opvaltnog : 0, namen: z ? z.textContent : '' }; });
    console.log(`V553A3 ${dag} ${w} n=${n} bodem ${p.bodem}/${p.grens} ` + JSON.stringify(r));
    expect(p.bodem, `${n}: boven de koopbalk`).toBeLessThanOrEqual(p.grens); expect(p.scrollH).toBeLessThanOrEqual(p.clientH);
    /* v555 (deel 1): de potjevraag is een gewone melding; wat geteld wordt is een zichtbare rij of staat in "nog N" */
    expect([r.n, r.rijen + r.nog, r.zicht], 'geen melding verdwijnt').toEqual([n + 1, n + 1, r.rijen]); expect(r.kopVraag).toBe(false);
    expect(r.kop).toMatch(/^Salaris binnen · 21 dec · nog verwacht €[\d.]+ · Nu verdelen ›/); expect(r.titel).toMatch(/nog verwacht €/); expect(r.kopAf, 'de kop van de salariskaart kapt niet af').toBe(false); expect(r.zichtbaar).toMatch(/€[\d.]+ · Nu verdelen ›/);
    if (r.nog) { expect(r.namen).toMatch(/nog niet binnen|past niet/); const s = await page.evaluate(() => { document.querySelector('[data-opvaltnogsheet]').click(); const e = document.getElementById('opvaltNogSheet'), u = { n: e.querySelectorAll('[data-opvalt]').length, open: document.getElementById('sheetBg').classList.contains('show'), t: e.innerText, h: e.getBoundingClientRect().height }; closeSheet(); return u; }); expect([s.n, s.open]).toEqual([r.nog, true]); expect(s.t).toMatch(/verwacht op|Potje Huur past niet/); expect(s.h).toBeGreaterThan(60); }
  }
});
