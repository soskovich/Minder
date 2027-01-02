/* v534: je spaargeld sluit (noodfonds + doelen + vrij = saldo spaarrekeningen), een euro telt een keer, en labels die kloppen.
   Op v534-stand (GECONSTRUEERD naar de stand van 2 dec: EUR 826,12 en EUR 1.000 van Instant Savings, via de Salarisrekening naar de
   Betaalrekening, en daar EUR 739,65 en EUR 1.000 aan bestedingen uit Inrichting). De tests op de echte back-up staan in
   tests/wip/v534-export.spec.js (MINDER_EXPORT). */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const S = require('./v534-stand');
const slot = (page) => page.evaluate(() => { const L = lagenData(); return Object.assign(spaarSlot(L), { nf: +SET.nfToegewezen, ng: L.nietGedekt }); });
const planKaart = (page) => page.evaluate(() => { go('vooruit'); render(); const k = document.getElementById('planLagenKaart'); return { t: document.getElementById('s-vooruit').innerText, d: k.textContent.replace(/\s+/g, ' ') }; });
const kiezen = (page) => page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); return document.getElementById('gripInhoud').innerText; });
const r2 = (v) => Math.round(v * 100) / 100;

test('a: voor het herstel sluit de slotregel met vrij EUR 1.740 zichtbaar, en Kloppen mijn gegevens stelt twee dubbel-vragen', async ({ page }) => {
  await S.boot(page);
  const s = await slot(page);
  expect(s.sluit).toBe(true);
  expect(Math.abs(s.saldo - (s.beschermen + s.doelen + s.vrij + s.nietVerklaard))).toBeLessThan(1);
  expect(s.vrij).toBeGreaterThan(1739); expect(s.vrij).toBeLessThan(1741);
  const P = await planKaart(page);
  /* v540: de som staat niet meer op Plan maar als controle "Spaargeld sluit" (Je cijfers, Diagnose); op Plan staat het vrije geld als handeling */
  expect(P.t).not.toMatch(/Spaarrekeningen €[\d.,]+ =/);
  expect(P.t).toMatch(/€1\.740 niet toegewezen\s*Wijs toe ›/);
  const som = await page.evaluate(() => { openJeCijfers(); const e = document.querySelector('#jeCijfers [data-spaarsluit]'); const t = e ? e.innerText : ''; closeSheet(); return t; });
  expect(som).toMatch(/✓ Spaargeld sluit/); expect(som).toMatch(/Spaarrekeningen samen\s*€4\.101/); expect(som).toMatch(/noodfonds\s*€1\.100,88/); expect(som).toMatch(/doelen\s*€1\.260/); expect(som).toMatch(/vrij\s*€1\.739,77/);   // v543b: in centen, de controle toont euroC
  /* Beschermen staat niet op "op plan" naast een negatief bedrag of een storting onder het plan */
  const lab = await page.evaluate(() => { const T = lagenTegelData(); const b = T.lagen.find((l) => l.k === 'beschermen'); return { label: lagenKpi('beschermen').label, gestort: b.gestort, plan: b.plan }; });
  expect(lab.gestort).toBeLessThan(lab.plan);
  expect(lab.label).not.toBe('op plan');
  /* v558: de dubbel-vraag is administratie; de kaart staat achter Kloppen mijn gegevens */
  await kiezen(page);
  expect(await page.evaluate(() => [document.querySelectorAll('#gripInhoud [data-opndubbeldoel]').length, gegevensTelling(gripCyc()).G.filter((x) => x.id === 'adm:kiesopndub2').length])).toEqual([0, 1]);
  const K = await page.evaluate(() => { openKiesKaart('kiesopndub2'); return document.getElementById('kiesKaart').innerText; });
  const vr = await page.evaluate(() => [...document.querySelectorAll('[data-opndubbeldoel]')].map((e) => [+e.dataset.opndubbelbedrag, +e.dataset.opndubbelsom]));
  expect(vr).toEqual([[826.12, 739.65], [1000, 1000]]);
  expect(K).toMatch(/€826 van je spaarrekening \(30 nov\), en €740 ging naar 3 bestedingen uit Inrichting\. Dit telt nu dubbel\. Kwam deze opname uit Inrichting\?/);
  /* niets voorgeselecteerd: drie gelijke knoppen bij de eerste, twee bij de tweede (geen rest om te splitsen) */
  const kn = await page.evaluate(() => [...document.querySelectorAll('[data-opndubbeldoel]')].map((e) => [...e.querySelectorAll('[data-opndubbelkies]')].map((b) => b.className + '|' + (b.getAttribute('aria-pressed') || ''))));
  expect(kn[0]).toEqual(['btn sec|', 'btn sec|', 'btn sec|']); expect(kn[1]).toEqual(['btn sec|', 'btn sec|']);
});

test('b: "Ja, uit Inrichting" voor beide: noodfonds terug, vrij 0, en de Doelen-kop is de laag met het gat als "niet gedekt"', async ({ page }) => {
  await S.boot(page);
  const v = await slot(page);
  await kiezen(page);
  await page.evaluate(() => { opnameDubbelKies(window.__v534.a, 'ja'); opnameDubbelKies(window.__v534.b, 'ja'); });
  const s = await slot(page);
  expect(r2(s.nf - v.nf)).toBe(1826.12);   // beide aanvullingen eraf
  expect(s.vrij).toBe(0); expect(s.sluit).toBe(true);
  expect(Math.abs(s.saldo - (s.beschermen + s.doelen + s.vrij + s.nietVerklaard))).toBeLessThan(1);
  expect(await page.evaluate(() => opnameDubbelVragen().length)).toBe(0);
  const P = await planKaart(page);
  const kop = await page.evaluate(() => +document.querySelector('[data-doelenkop]').dataset.doelenkop);
  expect(kop).toBe(s.doelen);
  expect(P.t).toMatch(/Doelen\n€1\.174\nInrichting: €86 niet gedekt door je spaarsaldo/); expect(P.d).toMatch(/Vrij in je doelen€1\.174 van €3\.000/);   // v567: naam, bedrag en een zin; de rest in de uitklap
  expect(P.d).toMatch(/Inrichting, niet gedekt€86 van €1\.260/);
  /* kop + niet gedekt = het doel-niveau (vrijDoel) */
  const ng = s.ng.find((x) => x.id === 'iw');
  expect(Math.round(ng.geld + ng.bedrag)).toBe(1260);
});

test('c: gesplitst (EUR 739,65 Inrichting + EUR 86,47 aanvulling) en EUR 1.000 Inrichting: de som sluit en niets is meer "niet gedekt"', async ({ page }) => {
  await S.boot(page);
  await kiezen(page);
  await page.evaluate(() => { opnameDubbelKies(window.__v534.a, 'deels'); opnameDubbelKies(window.__v534.b, 'ja'); });
  const s = await slot(page);
  const rec = await page.evaluate(() => SET.opnameBron[window.__v534.a]);
  expect(rec.delen).toEqual([{ bron: 'iw', bedrag: 739.65 }, { bron: 'aanvulling', bedrag: 86.47 }]);
  /* onafhankelijk nagerekend: basis 3.326 + 1.766 storting-niets; noodfonds = basis - (93 + 20 + 250 + 36 + 86,47) */
  const basis = await page.evaluate(() => +SET.nfToegewezen + +SET.nfAfgetrokken);
  expect(r2(s.nf)).toBe(r2(basis - (93 + 20 + 250 + 36 + 86.47)));
  expect(s.sluit).toBe(true); expect(Math.abs(s.saldo - (s.beschermen + s.doelen + s.vrij + s.nietVerklaard))).toBeLessThan(1);
  const P = await planKaart(page);
  expect(P.d).toMatch(/Doelen€/); expect(P.d).not.toMatch(/niet gedekt/);
  expect(await page.evaluate(() => opnameDubbelVragen().length)).toBe(0);
  /* en t.o.v. "Ja" voor beide is het noodfonds EUR 86,47 lager */
  const nfJa = await page.evaluate(() => { const o = JSON.parse(JSON.stringify(SET.opnameBron)); setOpnameBron(window.__v534.a, 'iw'); const v = +SET.nfToegewezen; SET.opnameBron = o; nfAanvulSync(); save(); return v; });
  expect(r2(nfJa - s.nf)).toBe(86.47);
});

test('c2: splitsen weigert delen die niet optellen tot het opnamebedrag', async ({ page }) => {
  await S.boot(page);
  const r = await page.evaluate(() => { const id = window.__v534.a, voor = JSON.stringify(SET.opnameBron[id]);
    const ok1 = setOpnameDelen(id, [{ bron: 'iw', bedrag: 700 }, { bron: 'aanvulling', bedrag: 100 }]);
    const na1 = JSON.stringify(SET.opnameBron[id]);
    const ok2 = setOpnameDelen(id, [{ bron: 'iw', bedrag: 726.12 }, { bron: 'aanvulling', bedrag: 100 }]);
    return { ok1, gelijk: voor === na1, ok2, delen: SET.opnameBron[id].delen, som: opnameDelen(TX.find((t) => t.id === id)).reduce((a, d) => a + Math.round(d.bedrag * 100), 0) }; });
  expect(r.ok1).toBe(false); expect(r.gelijk).toBe(true);
  expect(r.ok2).toBe(true); expect(r.som).toBe(82612);
});

test('c3: het bron-sheet noemt per opname wat er naar een besteding uit een doel ging, en een splitsing', async ({ page }) => {
  await S.boot(page);
  await page.evaluate(() => openOpnameBron());
  const t = await page.evaluate(() => document.querySelector(`[data-opnamerij="${window.__v534.a}"]`).innerText);
  expect(t).toMatch(/€740 hiervan: besteding uit Inrichting/);
  await page.evaluate(() => { setOpnameDelen(window.__v534.a, [{ bron: 'iw', bedrag: 739.65 }, { bron: 'aanvulling', bedrag: 86.47 }]); openOpnameBron(); });
  const t2 = await page.evaluate(() => document.querySelector(`[data-opnamerij="${window.__v534.a}"]`).innerText);
  expect(t2).toMatch(/Gesplitst: €739,65 Inrichting \+ €86,47 aanvulling/);
});

test('d: een nieuwe besteding uit Inrichting een dag na een nieuwe opname: de koppelvraag, zonder selectie', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-05' });
  const r = await page.evaluate(({ MAIN, SPAAR }) => {
    const add = (acc, d, a, n, cat) => { const t = { id: 'd534' + acc.slice(-4) + d + Math.round(Math.abs(a) * 100) + (a < 0 ? 'u' : 'i'), date: d, amount: a, acc, name: n, desc: n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    const o = add(SPAAR, '2026-12-03', -200, 'Salarisrekening'); add(MAIN, '2026-12-03', 200, 'Instant Savings');
    const b = add(MAIN, '2026-12-04', -200, 'Kwantum', 'shopping');
    save(); buildAccMeta(); render();
    zetUitDoel(b.id, 'iw', 200); openSheet(b.id);
    const el = document.querySelector('[data-uitdoelkoppel]');
    return { o: o.id, b: b.id, er: !!el, tekst: el ? el.innerText : '', knoppen: el ? [...el.querySelectorAll('button')].map((x) => x.className + '|' + (x.getAttribute('aria-pressed') || '')) : [], bron: (SET.opnameBron || {})[o.id] || null };
  }, { MAIN: S.MAIN, SPAAR: S.SPAAR });
  expect(r.er).toBe(true);
  expect(r.tekst).toMatch(/Kwam dit geld van je opname van 3 dec \(€200\)\?/);
  expect(r.knoppen).toEqual(['btn sec|', 'btn sec|']);
  expect(r.bron).toBe(null);   // niets vanzelf
  await page.evaluate(() => document.querySelector('[data-uitdoelkoppelkies="ja"]').click());
  expect(await page.evaluate((id) => SET.opnameBron[id], r.o)).toEqual({ bron: 'iw' });
});

test('d2: "Nee" op de koppelvraag wordt onthouden en de vraag verdwijnt', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-05' });
  const r = await page.evaluate(({ MAIN, SPAAR }) => {
    const add = (acc, d, a, n, cat) => { const t = { id: 'e534' + acc.slice(-4) + d + Math.round(Math.abs(a) * 100) + (a < 0 ? 'u' : 'i'), date: d, amount: a, acc, name: n, desc: n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    add(SPAAR, '2026-12-03', -200, 'Salarisrekening'); add(MAIN, '2026-12-03', 200, 'Instant Savings');
    const b = add(MAIN, '2026-12-04', -200, 'Kwantum', 'shopping'); save(); buildAccMeta();
    zetUitDoel(b.id, 'iw', 200); openSheet(b.id); document.querySelector('[data-uitdoelkoppelkies="nee"]').click();
    return { er: !!document.querySelector('[data-uitdoelkoppel]'), nee: (SET.uitDoelKoppelNee || {})[b.id] || null };
  }, { MAIN: S.MAIN, SPAAR: S.SPAAR });
  expect(r.er).toBe(false); expect(r.nee).toBeTruthy();
});

test('e: EIGENSCHAP: op elke stand sluit de slotregel binnen EUR 1, en geen "op plan" bij gestort < 0', async ({ page }) => {
  const standen = [['v534 voor', () => S.boot(page)], ['v534 na', () => S.boot(page, { bron: 'inrichting' })], ['v534 zonder bron', () => S.boot(page, { bron: null })],
    ['onderhoud5', () => require('./onderhoud5-stand').boot(page)], ['onderhoud4', () => require('./onderhoud4-stand').boot(page)],
    ['periode 26 nov', () => require('./periode-stand').boot(page, '2026-11-26')], ['periode 23 dec', () => require('./periode-stand').boot(page, '2026-12-23')]];
  for (const [naam, boot] of standen) {
    await boot();
    const r = await page.evaluate(() => { const L = lagenData(); const S = spaarSlot(L); let T = null; try { T = lagenTegelData(); } catch (_) {}
      const fout = ((T && T.lagen) || []).filter((l) => l.gestort < -0.004 && lagenKpi(l.k, L, T).label === 'op plan').map((l) => l.k);
      return { miss: L.saldoMiss || L.geenSpaar, d: Math.abs(S.saldo - (S.beschermen + S.doelen + S.vrij + S.nietVerklaard)), fout }; });
    if (!r.miss) expect(r.d, naam).toBeLessThan(1);
    expect(r.fout, naam).toEqual([]);
  }
});

test('f: Doelen toont "besteed uit Inrichting" en geen negatief gestort; Beschermen geen "op plan" naast een negatief bedrag', async ({ page }) => {
  await S.boot(page, { bron: 'inrichting' });
  const P = await planKaart(page);
  expect(P.d).toMatch(/Besteed uit Inrichting€1\.740/);
  await page.evaluate(() => openGripLagen());
  const sh = await page.evaluate(() => { const r = document.querySelector('[data-lagenrij="doelen"]'); return { t: r.innerText, g: +r.dataset.gestort }; });
  expect(sh.t).toMatch(/besteed uit Inrichting €1\.740 · geen tekort/);
  expect(sh.g).toBeGreaterThan(-100);   // tot v534: -1.826 (725 - 1.826 op het toestel)
  expect(sh.t).not.toMatch(/−€1\.826|-€1\.826/);
  /* voor het herstel: Beschermen negatief gestort, label niet "op plan" */
  await S.boot(page);
  const P2 = await planKaart(page);
  const besch = await page.evaluate(() => document.querySelector('[data-lagenkpi="beschermen"]').dataset.lagenkpistand);
  expect(besch).not.toBe('op plan');
  expect(P2.t).not.toMatch(/op plan Noodfonds/);
});

test('g: een categorie zonder budget staat een keer op Kiezen: blok 1 neemt hem op (elke vorm)', async ({ page }) => {
  await S.boot(page);
  /* het geval: Zorg zonder budget, in drie maanden en in deze periode, zodat blok 1 hem als correctie draagt EN Te kiezen er een keuze over had */
  const r = await page.evaluate(({ BET }) => {
    for (const d of ['2026-09-10', '2026-10-10', '2026-11-10', '2026-11-28']) { const t = { id: 'g534' + d, date: d, amount: -65, acc: BET, name: 'Kruidvat', desc: 'BEA Kruidvat', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'zorg'; }
    delete SET.budgets.zorg; save(); buildAccMeta(); window._rekV = null; runMemoVergeten(); render();
    const V = maandVooruit(), rij = gripBudgetZonderRij(V), C = gripCyclusLees();
    go('maand'); gripKiesTab('kiezen');
    /* v558: een correctie is een keuze (corr:zonder); de kaart staat erachter. Zorg staat in precies een keuze */
    const kz = kiesKeuzes(gripCyc()).filter((x) => /Zorg & apotheek/.test(x.titel)).map((x) => x.id); openKiesKaart('kiesbudget');
    const blok1 = (document.querySelector('#kiesKaart #gripBudgetKloppen') || {}).innerText || '', te = [...document.querySelectorAll('#gripInhoud [data-kiesid], #gripInhoud .row')].map((e) => e.innerText).join('\n');
    const t = document.getElementById('gripInhoud').innerText, na = t.slice(t.indexOf('TE KIEZEN'));
    closeSheet();
    return { kz, rij: rij && rij.k, blok1Zorg: /Zorg & apotheek/.test(blok1), teKiezenZorg: [...document.querySelectorAll('#gripInhoud [data-kies]')].filter((e) => /Zorg & apotheek/.test(e.innerText)).length, kies: C.kies.filter((x) => gripKiesCat(x) === 'zorg' && !gripKiesEigen(x)).map((x) => x.naam), eigen: C.kies.filter((x) => gripKiesCat(x) === 'zorg' && gripKiesEigen(x)).length };
  }, { BET: S.BET });
  expect(r.rij).toBe('zorg'); expect(r.blok1Zorg).toBe(true);
  /* nazorg: de lek-ingang (de enige route naar het gesprek) en "eenmalig · categorie klopt?" vragen iets anders en blijven; de rest gaat op in blok 1 */
  expect(r.kies).toEqual([]); expect(r.teKiezenZorg).toBe(0); expect(r.kz.length, r.kz.join()).toBe(1);
});

test('C7: een opname met bron Inrichting telt niet in "uit je spaargeld", met bron aanvulling of zonder bron wel', async ({ page }) => {
  await S.boot(page, { bron: 'inrichting' });
  const doel = await page.evaluate(() => gripSpaarOpnames('2026-12').uitTx.map((t) => t.id));
  expect(doel).not.toContain(await page.evaluate(() => window.__v534.b));
  const nf = await page.evaluate(() => { setOpnameBron(window.__v534.b, 'noodfonds'); return gripSpaarOpnames('2026-12').uitTx.map((t) => t.id); });
  expect(nf).toContain(await page.evaluate(() => window.__v534.b));
  const geen = await page.evaluate(() => { delete SET.opnameBron[window.__v534.b]; save(); return gripSpaarOpnames('2026-12').uitTx.map((t) => t.id); });
  expect(geen).toContain(await page.evaluate(() => window.__v534.b));
});

test('C8: de doorboekingen van een spaaropname (Main naar Betaalrekening) zijn geen salarisverdeling', async ({ page }) => {
  await S.boot(page);
  const r = await page.evaluate(() => { const K = spaarKetenIds(); return TX.filter((t) => t.amount > 0 && /Overboeking eigen/.test(t.desc)).map((t) => [t.date, t.amount, K.has(t.id)]); });
  expect(r).toEqual([['2026-11-30', 740, true], ['2026-12-02', 1000, true]]);
});
