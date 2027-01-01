/* v565: het scherm Kiezen. Op tests/v557-stand.js en tests/v558-stand.js (GECONSTRUEERD: verzonnen namen en bedragen, niets uit een back-up).
   1 waardoor (elke post, op de cent het tekort) · 2 niets vooraf aangevinkt, per optie een gevolg · 3 bevestigen boekt niets · 4 volgorde · 5 het noodfonds voor, tijdens en
   na de overboeking · 6 eerder gekozen verhuisd zonder dat er gegevens veranderen · 7 afspraken · 8 geen keuze open · 9 de marge in de kop · 10 maten */
const { test, expect } = require('./klok');
const S7 = require('./v557-stand'); const S = require('./v558-stand');
const { BET, LEEF, MAIN, SPAAR } = S7;
const NF = 3000;
/* een tekort dat alleen je noodfonds kan dekken: geen vrij spaargeld, geen doel, de andere rekeningen op nul */
const nood = async (page, over, o) => { await S7.boot(page, Object.assign({ over: Object.assign({ [BET]: -410, [LEEF]: 0, [MAIN]: 0 }, over), vrij: 0, res: [], rek: {} }, o || {}));
  await page.evaluate(({ NF, SPAAR }) => { SET.goals = []; SET.nfDoelVast = 6000; SET.nfToegewezen = NF; for (const a of n26SavingsAccounts()) SET.manualBal[a] = 0; SET.manualBal[SPAAR] = NF; if (resAccId()) SET.manualBal[resAccId()] = 0; save(); buildAccMeta(); runMemoVergeten(); }, { NF, SPAAR }); await S.tab(page, 'kiezen'); };
/* kiest altijd het tekort op de betaalrekening: een boeking verdeelt de potjes opnieuw over de rekeningen (bestaand gedrag), dus een andere rekening kan een paar euro onder nul zakken */
const kies = async (page, type) => { await page.evaluate((BET) => { const k = kiesKeuzes(gripCyc()).find((x) => x.acc === BET); if (k) kiesKies(k.id); }, BET); await page.locator(`[data-kiesfocus] [data-kiesoptie="${type}"] input`).check(); await page.click('[data-kiesbevestig]'); };
/* een boeking, met het saldo dat erbij hoort */
const boek = (page, acc, bedrag, dag) => page.evaluate(({ acc, bedrag, dag }) => { const t = { id: 'x', date: dag || vandaagYMD(), amount: bedrag, acc, name: 'Eigen overboeking', desc: 'Eigen overboeking ' + bedrag + acc, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'intern'; TX.push(t);
  SET.manualBal[acc] = Math.round((SET.manualBal[acc] + bedrag) * 100) / 100; save(); buildAccMeta(); runMemoVergeten(); window._gripCyc = null; go('maand'); gripKiesTab('kiezen'); }, { acc, bedrag, dag });
const stand = (page) => page.evaluate((BET) => { const N = kiesNoodfonds(), K = kiesKeuzes(gripCyc()).filter((k) => k.soort === 'krap'), x = betaalPlan().perRek.find((r) => r.acc === BET), o = kiesOverLijst()[0];
  return { geld: N.geld, wacht: N.wacht, vrij: N.vrij, krap: K.map((k) => k.acc).filter((a) => a === BET), laagst: x.laagst, stand: o ? o.S.stand : null, todo: document.querySelectorAll('[data-kiesover]').length }; }, BET);

test.describe('1. waardoor', () => {
  for (const over of [{ [BET]: -200.37, [LEEF]: 300, [MAIN]: 0 }, { [BET]: -55.5, [LEEF]: -120.25, [MAIN]: -3.4 }]) test(`elke post staat er en de som is op de cent het tekort (${Object.values(over).join(' / ')})`, async ({ page }) => {
    await S7.boot(page, { over }); await S.tab(page, 'kiezen');
    const r = await page.evaluate(() => kiesKeuzes(gripCyc()).filter((k) => k.acc).map((k) => { openKiesWaardoor(k.id); const q = [...document.querySelectorAll('[data-kwrij]')].map((e) => ({ k: e.dataset.kwrij, v: +e.dataset.kwbedrag, p: [...e.querySelectorAll('[data-kwpost]')].map((z) => +z.dataset.kwpost) })); const P = betaalPlan(); closeSheet();
      return { q, laagst: P.perRek.find((x) => x.acc === k.acc).laagst, bedrag: k.bedrag }; }));
    expect(r.length).toBeGreaterThan(0);
    for (const x of r) { const c = (v) => Math.round(v * 100), deel = x.q.filter((y) => y.k !== 'eind'); expect(x.q.some((y) => y.k === 'gat')).toBe(false); expect(deel.length).toBeGreaterThan(1);
      expect(deel.reduce((a, y) => a + c(y.v), 0)).toBe(c(x.laagst)); expect(c(x.q.find((y) => y.k === 'eind').v)).toBe(c(x.laagst)); expect(c(x.bedrag)).toBe(-c(x.laagst));
      for (const y of deel) if (y.k !== 'begin' && y.k !== 'potjes') expect(y.p.reduce((a, v) => a + c(v), 0), y.k).toBe(c(y.v)); }
  });
});

test('2. niets is aangevinkt, elke optie noemt haar gevolg in euro\'s, en de knop gaat pas aan na een keuze', async ({ page }) => {
  await nood(page);
  const r = await page.evaluate(() => ({ aan: document.querySelectorAll('input[name=kiesopt]:checked').length, uit: document.querySelector('[data-kiesbevestig]').disabled, o: [...document.querySelectorAll('[data-kiesoptie]')].map((e) => [e.querySelector('[data-kiesopttekst]').textContent, e.querySelector('[data-kieseffect]').textContent]) }));
  expect(r).toEqual({ aan: 0, uit: true, o: [['Vul €410 aan uit noodfonds', 'Je noodfonds daalt naar €2.590'], ['Laat het lopen', 'Je betaalrekening komt op −€410']] });
  await page.locator('input[name=kiesopt]').nth(1).check(); await expect(page.locator('[data-kiesbevestig]')).toBeEnabled(); expect(await page.evaluate(() => [!!SET.kiesOver, !!SET.kiesLaten])).toEqual([false, false]);
});

test('3. bevestigen legt alleen de keuze vast: geen boeking, geen ander saldo, geen betaalplan; het scherm zegt dat je zelf overboekt', async ({ page }) => {
  await nood(page); const meet = () => page.evaluate(() => JSON.stringify([TX.length, SET.manualBal, SET.nfToegewezen, SET.betaalPlan || null, SET.budgets, totalBalance().sum, Math.round(margeData().marge * 100)]));
  const voor = await meet(); await kies(page, 'overboeking'); expect(await meet()).toBe(voor);
  const t = (await page.locator('[data-kiesover]').innerText()).replace(/\s+/g, ' '); expect(t).toContain('Maak zelf €410 over'); expect(t).toMatch(/Van .+ naar .+, (uiterlijk \d+ \w+|vandaag nog)\. Minder boekt niets\./);
  await page.click('[data-kiesoverweg]'); expect(await page.evaluate(() => SET.kiesOver.length)).toBe(0); expect((await stand(page)).krap).toEqual([BET]);
});
test('3b. de bevestigde overboeking staat in Jouw stappen en niet in je vastgelegde betaalplan', async ({ page }) => {
  await nood(page); await kies(page, 'overboeking');
  const r = await page.evaluate(() => ({ st: bpStappen().map((s) => s.k.slice(0, 3)), vast: bpAanvullingen(betaalPlan()).length, open: betaalPlan().openA.length })); expect(r).toEqual({ st: ['ko:'], vast: 0, open: 1 });
});

test('4. de vroegste dag onder nul staat bovenaan, ook als een ander tekort groter is; bij dezelfde dag het grootste bedrag', async ({ page }) => {
  await S7.boot(page, { over: { [BET]: -60, [LEEF]: -900, [MAIN]: 0 } }); await S.tab(page, 'kiezen');
  const lees = () => page.evaluate(() => kiesKeuzes(gripCyc()).map((k) => ({ id: k.id, vanaf: k.vanaf || null, bedrag: k.bedrag || 0, eur: k.eur })));
  const L = await lees(), K = L.filter((k) => k.vanaf); expect(K.length).toBeGreaterThan(1); expect(L.slice(0, K.length)).toEqual(K);
  for (let i = 1; i < K.length; i++) expect(K[i - 1].vanaf < K[i].vanaf || (K[i - 1].vanaf === K[i].vanaf && K[i - 1].bedrag >= K[i].bedrag)).toBe(true);
  /* het geval dat de regel van de oude onderscheidt: het kleinste tekort eerst omdat het eerder valt, en bij een gelijke dag het grootste */
  const r = await page.evaluate(() => { const echt = window.kiesKrap, m = (id, vanaf, bedrag) => ({ id, soort: 'krap', src: [], titel: id, waardoor: '', vanaf, dag: vanaf, bedrag, eur: 1000 - bedrag, opties: [] }); window.kiesKrap = () => [m('groot-laat', '2027-01-20', 900), m('klein-vroeg', '2027-01-04', 50), m('midden-vroeg', '2027-01-04', 80)]; window._kiesMemo = null;
    const u = kiesKeuzes(gripCyc()).filter((k) => k.soort === 'krap').map((k) => k.id); window.kiesKrap = echt; window._kiesMemo = null; return u; });
  expect(r).toEqual(['midden-vroeg', 'klein-vroeg', 'groot-laat']);
});

test.describe('5. het noodfonds', () => {
  test('voor de keuze telt alleen het saldo; een keuze die niet bevestigd is gaat er niet af', async ({ page }) => {
    await nood(page, { [LEEF]: -100 }); expect(await stand(page)).toMatchObject({ geld: NF, wacht: 0, vrij: NF });
    await page.locator('[data-kiesfocus] [data-kiesoptie="overboeking"] input').check(); expect(await stand(page)).toMatchObject({ wacht: 0, vrij: NF });
    const e = await page.evaluate(() => kiesKeuzes(gripCyc()).filter((k) => k.soort === 'krap').map((k) => [Math.round(k.bedrag), k.opties[0].effect])); expect(e.length).toBe(2); for (const [b, t] of e) expect(t).toBe(`Je noodfonds daalt naar €${(NF - b).toLocaleString('nl-NL')}`);   // beide vanaf het hele noodfonds
  });
  test('bevestigd en niet gezien gaat eraf; de volgende keuze rekent met de rest', async ({ page }) => {
    await nood(page, { [LEEF]: -100 }); const b = 410; await kies(page, 'overboeking');
    const s = await stand(page); expect(s).toMatchObject({ geld: NF, wacht: b, vrij: NF - b, stand: 'nog', todo: 1 }); expect(s.krap).toEqual([]); expect(await page.evaluate(() => kiesKeuzes(gripCyc()).filter((k) => k.soort === 'krap').length)).toBe(1);
    expect(await page.locator('[data-kiesfocus] [data-kiesoptie="overboeking"] [data-kieseffect]').textContent()).toBe(`Je noodfonds daalt naar €${(NF - 510).toLocaleString('nl-NL')}`);
  });
  test('tijdens: de afschrijving is er, de bijschrijving nog niet: het noodfonds leest het saldo en gaat niet twee keer omlaag, het tekort komt niet terug', async ({ page }) => {
    await nood(page); await kies(page, 'overboeking'); await boek(page, SPAAR, -410); const s = await stand(page);
    expect(s).toMatchObject({ geld: NF - 410, wacht: 0, vrij: NF - 410, stand: 'onderweg', krap: [], todo: 1 }); expect(Math.abs(s.laagst)).toBeLessThan(0.5);
    expect(await page.locator('[data-kiesover]').innerText()).toContain('onderweg');
  });
  test('na: alleen het saldo telt, de stap is weg en staat bij eerder gekozen', async ({ page }) => {
    await nood(page); await kies(page, 'overboeking'); await boek(page, SPAAR, -410); await boek(page, BET, 410); const s = await stand(page);
    expect(s).toMatchObject({ geld: NF - 410, wacht: 0, vrij: NF - 410, stand: 'klaar', krap: [], todo: 0 }); expect(Math.abs(s.laagst)).toBeLessThan(0.5); expect(await page.locator('[data-kiesoverklaar]').count()).toBe(1);
    /* een latere uitgave is een nieuw tekort: de oude keuze dekt die niet nog eens */
    await boek(page, BET, -70); const n = await stand(page); expect(n.krap).toEqual([BET]); expect(n.laagst).toBeCloseTo(-70, 0);
  });
  test('een deel overgemaakt: alleen de rest staat nog open', async ({ page }) => {
    await nood(page); await kies(page, 'overboeking'); await boek(page, SPAAR, -150); await boek(page, BET, 150);
    expect(await stand(page)).toMatchObject({ geld: NF - 150, wacht: 260, vrij: NF - 410, stand: 'nog', krap: [] }); expect(await page.locator('[data-kiesover]').innerText()).toContain('Maak zelf nog €260 over');
  });
  test('een overboeking van voor je keuze telt niet als jouw overboeking', async ({ page }) => {
    await nood(page); await boek(page, SPAAR, -50); await boek(page, BET, 50); await kies(page, 'overboeking'); const o = await page.evaluate(() => [SET.kiesOver.reduce((t, x) => t + x.bedrag, 0), SET.kiesOver.flatMap((x) => x.delen).filter((d) => d.soort === 'nood').reduce((t, d) => t + d.bedrag, 0)]);
    expect(o[0]).toBe(360); expect(o[1]).toBeGreaterThan(0); expect(await stand(page)).toMatchObject({ geld: NF - 50, wacht: o[1], stand: 'nog' });
  });
  test('te laat zonder overboeking: het tekort komt terug en het bedrag gaat niet meer van je noodfonds af', async ({ page }) => {
    await nood(page); await kies(page, 'overboeking'); await page.evaluate(() => { SET.kiesOver[0].voor = rekDag(vandaagYMD(), -1); save(); runMemoVergeten(); window._gripCyc = null; renderMaand(); });
    expect(await stand(page)).toMatchObject({ wacht: 0, vrij: NF, stand: 'laat', krap: [BET], todo: 0 }); expect(await page.locator('[data-kiesoverlaat]').count()).toBe(1);
    await kies(page, 'overboeking'); expect(await page.evaluate(() => SET.kiesOver.length)).toBe(1);   // de nieuwe keuze vervangt de verlopen keuze
  });
  test('is je noodfonds te klein, dan zegt de optie wat er ontbreekt', async ({ page }) => {
    await nood(page); await page.evaluate((SPAAR) => { SET.nfToegewezen = 300; SET.manualBal[SPAAR] = 300; save(); buildAccMeta(); runMemoVergeten(); window._gripCyc = null; renderMaand(); }, SPAAR);
    const o = await page.evaluate(() => { const o = kiesKeuzes(gripCyc())[0].opties[0]; return [o.tekst, o.effect]; }); expect(o).toEqual(['Vul €300 aan uit noodfonds', 'Je noodfonds daalt naar €0 · je komt dan nog €110 tekort']);
  });
});

test('6. Al gekozen en Laten lopen staan op Kiezen en niet in Terugblik; er verandert geen gegeven', async ({ page }) => {
  await S.boot(page); await page.evaluate(() => { const P = eraEenheidNu(); SET.kiesLaten = { [P.start]: { 'pot:uiteten': { op: '2026-12-27', eur: 40, titel: 'Uit eten & café eindigt €40 boven je potje', gevolg: 'eindigt op ≈ €90' } } }; SET.budgetKlopLog = { [thisYM()]: [{ id: 'huur:huur', soort: 'laten', naam: 'oude huur uit je potje Huur', delta: null, op: '2026-12-26' }] }; save(); window._gripCyc = null; });
  const velden = () => page.evaluate(() => JSON.stringify([SET.kiesLaten, SET.budgetKlopLog, SET.afspraken, SET.potHerzienLog || null, SET.gedragKeuze || null])); const voor = await velden();
  await S.tab(page, 'kiezen'); const k = await page.evaluate(() => { const e = document.getElementById('gripKiesEerder'); return { al: e.querySelectorAll('#gripAlGekozen').length, l: e.querySelectorAll('#gripKiesLaten [data-kieslatenrij]').length, n: +e.dataset.kiesgekozenn, rij: e.querySelectorAll('[data-budklopgekozen="huur:huur"]').length, t: e.textContent }; });
  expect(k).toMatchObject({ al: 1, l: 1, rij: 1 }); expect(k.n).toBeGreaterThan(0); expect(k.t).toContain('1 potje laten lopen');
  await S.tab(page, 'terugblik'); expect(await page.evaluate(() => document.querySelectorAll('#gripInhoud #gripAlGekozen, #gripInhoud #gripKiesLaten').length)).toBe(0); expect(await velden()).toBe(voor);
});

test('7. een afspraak toont naam en gebruikt van het afgesproken bedrag, niet van het bedrag over de meetweken; niet op koers staat eerst en zegt met hoeveel', async ({ page }) => {
  await S.boot(page); await page.evaluate(() => { const af = (id, cat, bedrag) => ({ id, ts: 5, op: '2026-12-24', sinds: '2026-12', soort: 'gedrag', oorzaak: 'catalogus', key: 'cat|' + cat, cat, mech: 'apart geld', sterkte: 'sterk', titel: cat + ' eigen Space', meet: { soort: 'som', bedrag, start: '2026-12-24' }, eind: '2027-01-27', van: '2026-12', tot: '2027-01' });
    SET.afspraken = [af('a1', 'kleding' in CATS ? 'kleding' : 'zorg', 50), af('a2', 'vices', 40)]; save(); window._gripCyc = null; }); await S.tab(page, 'kiezen');
  const r = await page.evaluate(() => { const A = document.getElementById('gripAfsprakenPeriode'); return { kop: A.querySelector('.kv-kop').innerText.replace(/\s+/g, ' '), R: [...A.querySelectorAll('[data-afsprij]')].map((e) => ({ id: e.dataset.afsprij, st: e.dataset.afspstatus, t: e.querySelector('[data-afspgebruikt]').textContent, z: (e.querySelector('[data-afsprijzin]') || {}).textContent || '', M: (() => { const M = afspMeting(afsprakenLijst().find((a) => a.id === e.dataset.afsprij)); return [M.nu, M.per, M.lim]; })(), duur: (e.querySelector('.kv-in [data-afspduur]') || {}).textContent || '' })) }; });
  expect(r.kop).toBe('Je afspraken, 1 van 2 op koers week 1 van 5'); expect(r.R.map((x) => x.id)).toEqual(['a2', 'a1']); for (const x of r.R) { expect(x.M[2], 'invoer: het bedrag over de meetweken is een ander bedrag').not.toBe(x.M[1]); expect(x.t).toBe(`€${x.M[0]} van €${x.M[1]} · eigen Space`); expect(x.duur).toBe(`€${x.M[1]} per periode is €${x.M[2]} over de 5 weken die Minder meet.`); }
  expect(r.R.map((x) => x.M[1])).toEqual([40, 50]);
  expect(r.R[0].M[0]).toBeGreaterThan(r.R[0].M[1]); expect(r.R[0].z).toBe(`€${r.R[0].M[0] - r.R[0].M[1]} boven je afspraak`); expect(r.R[1].z).toBe('');
});

test('8. geen keuze open: een rustige melding, geen rood bedrag en geen knop; wat je nog moet doen blijft staan', async ({ page }) => {
  await nood(page); await page.evaluate(() => { const e = window.kiesKeuzes; window.kiesKeuzes = (C) => e(C).filter((k) => k.soort === 'krap'); }); await kies(page, 'overboeking');
  const r = await page.evaluate(() => ({ leeg: document.querySelector('[data-kiesleeg]').innerText, b: document.querySelectorAll('[data-kiestekort],[data-kiesbevestig],input[name=kiesopt]').length, todo: document.querySelectorAll('[data-kiesover]').length, n: document.querySelectorAll('[data-tabkeuzes]').length }));
  expect(r.leeg).toContain('Je hoeft nu niets te kiezen'); expect(r).toMatchObject({ b: 0, todo: 1, n: 0 });
});

test('9. de kop is de bestaande marge, en zegt alleen "zonder eenmalig geld" als dat waar is', async ({ page }) => {
  await nood(page); await page.evaluate(() => { const e = window.margeLopend; window.__echt = e; window.margeLopend = () => Object.assign({}, e(), { eenmMee: 0 }); renderMaand(); }); const lees = () => page.evaluate(() => [document.querySelector('[data-kiesmarge]').dataset.kiesmarge, document.querySelector('[data-kiesmarge]').textContent, Math.round(margeData().marge), Math.round(margeLopend().eenmMee)]);
  const a = await lees(); expect(+a[0]).toBe(a[2]); expect(a[3]).toBe(0); expect(a[1]).toMatch(/^(Tekort|Overschot) zonder eenmalig geld€/);
  await page.evaluate(() => { window.margeLopend = () => Object.assign({}, window.__echt(), { eenmMee: 500 }); renderMaand(); }); expect((await lees())[1]).not.toContain('zonder eenmalig');
});

test('7b. boven het afgesproken bedrag maar binnen de meetweken: op koers, en de rij zegt waarom; een aantal heet "1 van 4 keer"', async ({ page }) => {
  await S.boot(page); await page.evaluate(() => { SET.afspraken = [{ id: 'a1', ts: 5, op: '2026-12-24', sinds: '2026-12', soort: 'gedrag', oorzaak: 'catalogus', key: 'cat|zorg', cat: 'zorg', mech: 'apart geld', sterkte: 'sterk', titel: 'Zorg eigen Space', meet: { soort: 'som', bedrag: 50, start: '2026-12-24' }, eind: '2027-01-27', van: '2026-12', tot: '2027-01' }]; save(); });
  const r = await page.evaluate(() => { const a = SET.afspraken[0], M = afspMeting(a), e = window.afspMeting, rij = (o) => { window.afspMeting = () => Object.assign({}, M, o); const d = document.createElement('div'); d.innerHTML = kiesAfspRij(afspMeetItem(a)); window.afspMeting = e; return [d.querySelector('[data-afspgebruikt]').textContent, (d.querySelector('[data-afsprijzin]') || {}).textContent || '', d.querySelector('details').dataset.afspstatus]; };
    return { som: rij({ nu: 54, X: 54 }), n: rij({ som: false, nu: 1, per: 4, lim: 5, X: 1 }), lim: M.lim }; });
  expect(r.som).toEqual(['€54 van €50 · eigen Space', `binnen €${r.lim} over de 5 weken die Minder meet`, 'koers']); expect(r.n).toEqual(['1 van 4 keer · eigen Space', '', 'koers']);
});

for (const [w, h] of [[360, 640], [390, 844], [412, 915]]) test(`10. de maten op ${w}: niets loopt over, een lange naam duwt zijn lijn omlaag, de knop staat onder de inhoud`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await S.boot(page, { vices: true }); await page.evaluate(() => { CATS.vices.name = 'Uit eten en café met een heel lange naam erbij'; }); await S.tab(page, 'kiezen');
  const r = await page.evaluate(() => { const D = document.documentElement, K = document.getElementById('gripKoopbalk'), g = document.getElementById('gripInhoud').getBoundingClientRect(), R = [...document.querySelectorAll('#s-maand .kv-rij')]; return { b: D.scrollWidth, pos: getComputedStyle(K).position, onder: K.getBoundingClientRect().top >= g.bottom - 1, n: R.length,
    uit: R.filter((e) => [...e.querySelectorAll('.n,.w')].some((z) => z.getBoundingClientRect().bottom > e.getBoundingClientRect().bottom + 0.5 || z.getBoundingClientRect().right > innerWidth)).length, laag: [...R, ...document.querySelectorAll('.kv-opt,[data-kiesbevestig]')].filter((e) => e.getBoundingClientRect().height < 44).length }; });
  expect(r).toMatchObject({ b: w, pos: 'static', onder: true, uit: 0, laag: 0 }); expect(r.n).toBeGreaterThan(2);
});
