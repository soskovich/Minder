/* v553a RONDE 2: WAT DE BACK-UPS VAN DE GEBRUIKER LIETEN ZIEN. (1) Een aankoop uit een doel verandert je vooruitblik niet: de reeks van liqVooruit() is
   dag voor dag gelijk aan die zonder die boekingen. (3) Grip past op 22 en 23 dec met de salariskaart en de potjevraag tegelijk, ook met "nog N" open.
   (4) De naam van een post hangt niet af van een doelbetaling. Plus de rij van de salarisrekening. Verzonnen namen en bedragen (tests/v553a-stand.js,
   tests/v523-stand.js). Sabotages: tools/v553a-2-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v553a-stand');
const S523 = require('./v523-stand');
const H = require('./v549-helpers');
const { BET, MAIN } = S;

/* `rest` zijn gewone betalingen van een partij, `doel` betalingen die helemaal uit een doel kwamen; `zonder` laat die laatste weg */
const zet = (page, { rest, doel, zonder }) => page.evaluate(({ rest, doel, zonder, BET }) => {
  SET.goals = [{ id: 'gtest', naam: 'Testdoel', doel: 5000, gespaard: 3000, streef: '2028-01' }]; SET.uitDoel = {}; SET.budgets.shopping = 376; const ids = [];
  const add = (d, a) => { const t = { id: '', date: d, amount: -a, acc: BET, name: 'Betaaldienst Voorbeeld', desc: 'SEPA INCASSO BETAALDIENST VOORBEELD', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'shopping'; return t.id; };
  for (const [d, a] of rest) add(d, a);
  if (!zonder) for (const [d, a] of doel) { const id = add(d, a); SET.uitDoel[id] = { doel: 'gtest', bedrag: a }; ids.push(id); }
  TX.sort((a, b) => a.date.localeCompare(b.date)); SET.periodeBudgetVast = {}; save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
  const L = liqVooruit({}), key = recurKey({ name: 'Betaaldienst Voorbeeld' }), s = recurringSchedule().find((x) => x.key === key);
  return { dagen: L.dagen.map((x) => [x.d, x.betaal]), schema: s ? s.amount : null, gedekt: ids.map((i) => uitgaveNorm(TX.find((t) => t.id === i))), vast: L.vast.filter((x) => /Betaaldienst/.test(x.naam)).map((x) => x.bedrag),
    split: (budgetVoorPeriode(periodeVan('2026-12-28')).split.shopping || {}).vast || 0,
    ml: monthLiquidity().fixDueItems.filter((x) => x.key === key).map((x) => x.amount) }; }, { rest, doel, zonder, BET });

const GEVAL = {
  'de post blijft over na de doelbetaling': { rest: [['2026-08-12', 44], ['2026-09-11', 44], ['2026-10-12', 44], ['2026-11-11', 44], ['2026-12-11', 44]], doel: [['2026-12-01', 599.33]] },
  'alleen de doelbetalingen maakten er een post van': { rest: [['2026-10-02', 44]], doel: [['2026-11-01', 210], ['2026-12-01', 599.33]] },
  /* de stand van de gebruiker: een gewone betaling 28 dagen voor de doelbetaling, dus "per vier weken EUR 599,33" en een vast deel dat het hele potje opat;
     de gewone betaling van 5 dec valt binnen VAST_CLUSTER_DAGEN van de doelbetaling, die het bedrag dus bepaalde */
  'de doelbetaling maakt er een post per vier weken van': { rest: [['2026-11-03', 44], ['2026-12-05', 44]], doel: [['2026-12-01', 599.33]] },
  /* hier is de termijn van deze periode zelf uit het doel betaald: hij is betaald en komt niet nog eens, dus de vooruitblik ligt dat ene bedrag hoger */
  'de termijn van deze periode kwam uit het doel': { rest: [['2026-08-16', 44], ['2026-09-15', 44], ['2026-10-15', 44], ['2026-11-14', 44]], doel: [['2026-12-01', 599.33]], hoger: 44 },
};
for (const naam in GEVAL) test(`punt 1 · de vooruitblik is dag voor dag gelijk aan die zonder de doelbetalingen (${naam})`, async ({ page }) => {
  const G = GEVAL[naam], hoger = G.hoger || 0;
  await S.boot(page, '2026-12-14'); const zonder = await zet(page, { ...G, zonder: true });
  await S.boot(page, '2026-12-14'); const met = await zet(page, G);
  expect(met.gedekt.every((v) => v === 0) && met.gedekt.length > 0, 'de invoer draagt doelbetalingen').toBe(true);
  expect(met.dagen[met.dagen.length - 1][0] > '2026-12-28', 'de reeks loopt in de volgende periode').toBe(true); expect(met.dagen.length).toBe(zonder.dagen.length);
  met.dagen.forEach((x, i) => { expect(x[1], `${x[0]}: niet lager door een doelbetaling`).toBeGreaterThanOrEqual(zonder.dagen[i][1]); expect(Math.round((x[1] - zonder.dagen[i][1]) * 100) / 100, x[0]).toBe(i ? hoger : 0); });
  expect(met.split, 'het vaste deel van het potje').toBe(zonder.split); expect(met.schema).toBe(zonder.schema);
});
test('punt 1 · de maand erna komt de doelbetaling niet terug als "nog te betalen" (de terugval op vorige maand)', async ({ page }) => {
  await S.boot(page, '2027-01-05'); const r = await zet(page, GEVAL['alleen de doelbetalingen maakten er een post van']);
  expect(r.schema).toBeNull(); expect(r.ml).toEqual([]);
  await S.boot(page, '2027-01-05'); const g = await zet(page, { rest: [['2026-12-01', 60]], doel: [] }); expect(g.ml, 'een gewone incasso van vorige maand komt er wel').toEqual([60]);
});

test('punt 1 · een termijn die uit een reservering is betaald, is betaald: niet nog eens "nog te betalen", en de post heet niet gestopt', async ({ page }) => {
  const rest = [['2026-08-10', 44], ['2026-09-09', 44], ['2026-10-09', 44], ['2026-11-08', 44]];
  await S.boot(page, '2026-12-28'); const open = await zet(page, { rest, doel: [] }); expect(open.ml, 'de invoer: zonder betaling in december staat hij open').toEqual([44]);
  await S.boot(page, '2026-12-28'); const r = await zet(page, { rest, doel: [['2026-12-09', 44]] }); expect(r.schema).toBe(44); expect(r.ml).toEqual([]);
  expect(await page.evaluate(() => postStatus(recurKey({ name: 'Betaaldienst Voorbeeld' })).status)).toBe('actief');
  /* een aankoop van een heel ander bedrag uit het doel is die termijn niet */
  await S.boot(page, '2026-12-28'); const a = await zet(page, { rest, doel: [['2026-12-01', 599.33]] }); expect(a.schema).toBe(44); expect(a.ml).toEqual([44]);
  expect(await page.evaluate(() => postStatus(recurKey({ name: 'Betaaldienst Voorbeeld' })).status)).toBe('verlopen');
});

test('punt 4 · de naam van een post is die van zijn eerste boeking, ook als die uit een doel kwam', async ({ page }) => {
  await S.boot(page, '2026-12-14');
  const r = await page.evaluate((BET) => { SET.goals = [{ id: 'gtest', naam: 'Testdoel', doel: 5000, gespaard: 3000, streef: '2028-01' }]; SET.uitDoel = {};
    [['2026-08-20', 'SportHuis'], ['2026-09-20', 'SPORTHUIS'], ['2026-10-20', 'SPORTHUIS'], ['2026-11-20', 'SPORTHUIS']].forEach(([d, n], i) => { const t = { id: '', date: d, amount: -40, acc: BET, name: n, desc: 'SEPA INCASSO ' + n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'sport'; if (!i) SET.uitDoel[t.id] = { doel: 'gtest', bedrag: 40 }; });
    TX.sort((a, b) => a.date.localeCompare(b.date)); save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null;
    const s = recurringSchedule().find((x) => x.key === 'SPORTHUIS'), v = rekVoorstel().vastAlle.find((x) => x.key === 'SPORTHUIS'); return [s && s.name, s && s.count, v && v.naam]; }, BET);
  expect(r).toEqual(['SportHuis', 3, 'SportHuis']);
});

for (const dag of ['2026-12-22', '2026-12-23']) for (const w of [390, 360]) test(`punt 3 · ${dag.slice(8)} dec, ${w}px: de salariskaart en de potjevraag passen samen, ook met "nog N" open`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 844 }); await S523.boot(page, { salDec: '2026-12-21', dag });
  /* v555 (deel 1): de vraag is een gewone melding, zichtbaar als rij of achter "nog N", en nooit een link in de kopregel */
  const meet = async () => { await page.evaluate(() => { runMemoVergeten(); window._rekV = null; window._gripCyc = null; go('maand'); window._gripTab = 'zien'; renderMaand(); }); await page.waitForTimeout(250);
    return { p: await H.pas(page, 'maand'), ...(await page.evaluate(() => { const o = document.getElementById('gripOpvalt'), knop = o.querySelector('[data-opvaltnogsheet], details[data-opvaltnog]'), nog = knop ? +knop.dataset.opvaltnog : 0;
      const zicht = [...o.querySelectorAll(':scope > .row[data-opvalt]')].filter((e) => e.offsetHeight > 20).length, kop = o.querySelector('[data-opvaltkop]').innerText;
      if (knop && knop.matches('[data-opvaltnogsheet]')) knop.click(); else if (knop) knop.open = true;
      const S = knop && knop.matches('[data-opvaltnogsheet]') ? document.getElementById('opvaltNogSheet') : null, v = o.querySelector('[data-opvaltsoort="vvpot"]') || (S && S.querySelector('[data-opvaltsoort="vvpot"]')), b = v && v.getBoundingClientRect();
      const u = { n: +o.dataset.opvaltn, zicht, nog, inNog: S ? S.querySelectorAll('[data-opvalt]').length : knop ? knop.querySelectorAll('[data-opvalt]').length : 0, sal: !!document.querySelector('#gripInhoud [data-salvmelding]'), kop, tekst: v ? v.innerText.replace(/\s+/g, ' ').trim() : null, inBeeld: !!b && b.right <= innerWidth && b.width > 20 && b.height > 20, breedte: document.documentElement.scrollWidth };
      if (!v || !S || !S.contains(v)) closeSheet(); return u; })) }; };
  /* drie andere meldingen, zodat de vraag de vierde is */
  await page.evaluate(() => { SET.irregularIncome = ['Bonus een', 'Bonus twee', 'Bonus drie'].map((naam, i) => ({ id: 'irr' + i, naam, ym: '2026-12', dag: 1 + i, amount: 100 + i })); save(); });
  const zonder = await meet(); expect(zonder.n, 'de invoer: genoeg andere meldingen').toBeGreaterThanOrEqual(3); expect(zonder.tekst).toBeNull();
  await page.evaluate((BET) => { SET.vastVerwacht = [{ id: 'vvx', naam: 'Woonlast', bedrag: 1600, ritme: 1, eerste: '2026-12-29', laatste: '', rest: null, cat: 'huur', acc: BET, schatting: true, op: '2026-12-01' }]; save(); }, S523.BET);
  const met = await meet();
  expect(await page.evaluate(() => document.querySelector('[data-opvaltkop]').textContent), 'de vraag telt mee in de kop').toContain('Wat nu opvalt · ' + met.n);
  expect(met.sal, 'de salariskaart staat er ook').toBe(true); expect(met.n).toBe(zonder.n + 1); expect(met.zicht + met.nog, 'elke melding staat er').toBe(met.n); expect(met.inNog).toBe(met.nog);
  expect(met.kop, 'geen vraag in de kopregel').not.toContain('past niet'); expect(met.tekst).toContain('Potje Huur past niet bij wat je verwacht'); expect(met.inBeeld).toBe(true); expect(met.breedte).toBeLessThanOrEqual(w);
  expect(met.p.bodem).toBeLessThanOrEqual(met.p.grens); expect(met.p.scrollH).toBeLessThanOrEqual(met.p.clientH);
  await page.evaluate(() => document.querySelector('#opvaltNogSheet [data-opvaltsoort="vvpot"], #gripOpvalt [data-opvaltsoort="vvpot"]').click()); expect(await page.evaluate(() => !!document.getElementById('vvPotVraag') && document.getElementById('sheetBg').classList.contains('show'))).toBe(true);
});

test('de rij van de salarisrekening zegt "blijft", zonder vinkje met een plus', async ({ page }) => {
  await S.boot(page, '2026-12-24');
  const r = await page.evaluate((MAIN) => { openPeriodeStart(); const e = document.querySelector(`[data-salvsheetrij="${MAIN}"]`); return { t: e.textContent.replace(/\s+/g, ' ').trim(), blijft: (e.querySelector('[data-salvblijft]') || {}).textContent, v: e.querySelector('[data-salvverschil]').textContent, st: e.dataset.st }; }, MAIN);
  expect(r.blijft).toMatch(/^blijft €[\d.]+$/); expect(r.v).toBe(''); expect(r.t).not.toContain('✓');
});
