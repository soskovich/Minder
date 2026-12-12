/* onderhoud7 · op je eigen back-up van 8 dec. Zonder MINDER_EXPORT_8DEC skipt de test. De back-up staat nooit in de repo.
 *   MINDER_EXPORT_8DEC=C:/Users/Vincent/Downloads/minder-backup-2026-12-08_1.json TZ=Europe/Amsterdam npx playwright test tests/onderhoud7-export.spec.js --reporter=line */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const INR = 'gmvr79i5q';
const lees = () => { const p = process.env.MINDER_EXPORT_8DEC; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}

test('punt 68 · 8 dec: de EUR 63,45 dekt de vier aankopen van 7 en 8 dec, de EUR 1.000 van 2 dec alleen Hr A Belkasmi', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-08');
  const R = await page.evaluate((INR) => { const dt = (t) => String(t.date).slice(0, 10), A = spaarPlanAansl();
    const K = opnameKoppelingen().filter((k) => k.bestedingen.length).map((k) => [dt(k.t), k.bedrag, k.bestedingen.map((b) => [dt(b.t), opnTxNaam(b.t), b.bedrag]), Object.values(k.rest)]);
    /* de terugkerende overboekingen die in een keten van deze periode stonden: de EUR 25 van Main naar Leefgeld */
    const T = terugkerendeOverboekingen(), wk = telbareTx().filter((t) => dt(t) === '2026-12-04' && Math.round(t.amount * 100) === -2500);
    const wkSleutel = wk.length ? [...T].filter((k) => k.startsWith(wk[0].acc + '|') && k.endsWith('|2500')).map((k) => k.split('|').slice(0, 2).map(rekNaam)) : [];
    return { K, inr: planMap()[INR].gespaard, nogTerug: A.nogTerug, over: A.nogOverTeMaken, vrij: A.vrij, wkSleutel,
      dec3: telbareTx().filter((t) => dt(t) === '2026-12-03' && uitDoelBedrag(t) > 0).map((t) => [opnTxNaam(t), uitDoelBedrag(t), uitgaveNorm(t)]).sort((a, b) => a[1] - b[1]) }; }, INR);
  console.log('O7 68 ' + JSON.stringify(R));
  const k2 = R.K.find((k) => k[0] === '2026-12-02'), k8 = R.K.find((k) => k[0] === '2026-12-08'), k3 = R.K.find((k) => k[0] === '2026-12-03');
  expect(k2[2]).toEqual([['2026-12-02', 'Hr A Belkasmi via ING Be', 1000]]);
  expect(k8[2]).toEqual([['2026-12-08', 'Action 1408', 7.95], ['2026-12-08', 'Action 1408', 26.36], ['2026-12-07', 'Praxis 2040 Purmerend', 11.17], ['2026-12-07', 'Action 1408', 17.97]]);
  expect(k8[3]).toEqual([0]);   // samen EUR 63,45, rest 0
  /* v545 (punt 70) gemigreerd. Stond: alleen IKEA BV EUR 262,56 (de rest van de opname van 3 dec bleef op ABN en dekte niets op Leefgeld).
     Staat nu: IKEA plus de vier aankopen van 3 dec op Leefgeld, de laatste voor het deel dat past (26,37 van 26,72), samen EUR 355,02.
     Waarom: de rest van een opname uit een doel dekt sinds v545 ook aankopen uit hetzelfde doel op een andere eigen betaalrekening, binnen
     OPN_KETEN_DAGEN rond de opnamedag (gemeten door de gebruiker op deze back-up). */
  expect(k3[2]).toEqual([['2026-12-04', 'IKEA BV', 262.56], ['2026-12-03', 'Action 1408', 52.53], ['2026-12-03', 'Albert Heijn 1516', 1.78], ['2026-12-03', 'Action 1408', 11.78], ['2026-12-03', 'Action 1408', 26.37]]);
  expect(R.wkSleutel).toEqual([['Salarisrekening', 'Leefgeld']]);
  expect({ inr: R.inr, nogTerug: R.nogTerug, over: R.over, vrij: R.vrij }).toEqual({ inr: 956.53, nogTerug: 29.1, over: 0, vrij: 0 });
  /* de aankopen van 3 dec verliezen hun koppeling maar blijven uit Inrichting tellen (uit spaardoelen), nooit in je potjes */
  expect(R.dec3).toEqual([['Albert Heijn 1516', 1.78, 0], ['Action 1408', 11.78, 0], ['Action 1408', 26.72, 0], ['Action 1408', 52.53, 0]]);
});

test('punt 67 · 8 dec, dag 1–15 tegen 26 okt – 9 nov: de kaart, de verhoudingen en het Potjes-sheet', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-08');
  const R = await page.evaluate(() => { try { localStorage.setItem('minder_eruitOpen', '1'); } catch (_) {} go('ins'); renderIns(); const el = document.getElementById('insEruit'), T = periodeTegelData(); /* onderhoud8 (punt 73): opengeklapt */
    const rij = (k) => { const r = el.querySelector(`[data-eruitrij="${k}"]`); return r ? [+r.dataset.eruitbedrag, r.dataset.eruitvorig == null ? null : +r.dataset.eruitvorig, r.dataset.eruitdelta == null ? null : +r.dataset.eruitdelta] : null; };
    const out = { rijen: Object.fromEntries(['potjes', 'vast', 'uitinkomen', 'doel', 'eenmalig', 'totaal'].map((k) => [k, rij(k)])), kop2: !!el.querySelector('[data-eruitkop2]'),
      zin: el.querySelector('[data-eruitzin]').innerText, verh: Object.fromEntries([...el.querySelectorAll('[data-eruitverh]')].map((x) => [x.dataset.eruitverh, x.innerText])),
      vorig: [el.dataset.eruitvorigstart, el.dataset.eruitvorigtot], noemer: +el.querySelector('[data-eruitnoemer]').dataset.eruitnoemer, spaarNu: Math.round(n26SavingsAccounts().reduce((a, x) => a + accBalance(x), 0)), tempoUit: T.tempoUit, onder: el.querySelector('[data-eruitonder]').innerText };
    openEruitSoort('potjes'); const g = document.querySelector('[data-potgedrag]');
    out.sheet = { kop: g.children[1].innerText, kpi: [...g.querySelectorAll('[data-potkpi]')].map((x) => [x.dataset.potkpi, +x.dataset.delta]), dag: [+g.dataset.potdagvorig, +g.dataset.potdag], keer: [+g.dataset.potkeervorig, +g.dataset.potkeer],
      zin: g.querySelector('[data-potzin]').innerText, rijen: Object.fromEntries([...g.querySelectorAll('[data-potrij]')].map((x) => [x.dataset.potrij, x.innerText.split('\n').filter(Boolean).slice(1).join(' ')])),
      drijf: [...g.querySelectorAll('[data-potdrijver]')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()), check: (g.querySelector('[data-potindeling]') || {}).innerText || '',
      som: +document.getElementById('insEruitSheet').dataset.eruitsheetsom };
    closeSheet(); return out; });
  console.log('O7 67 ' + JSON.stringify(R));
  expect(R.vorig).toEqual(['2026-10-26', '2026-11-09']);
  /* v546 (punt 78): vaste lasten tegen het plan; Uit inkomen en Uitgegeven zonder vorige. AFGELEID, de back-up van 8 dec was bij v546 niet beschikbaar */
  expect(R.rijen).toEqual({ potjes: [758, 820, -62], vast: [417, null, null], uitinkomen: [1175, null, null], doel: [2159, 0, 2159], eenmalig: [0, 0, 0], totaal: [3334, null, null] });
  expect(R.kop2).toBe(false);   // onderhoud8 (punt 73): de regel "dag X van Y · vorige periode op dag X" is vervallen
  expect(R.zin).toBe('Het verschil komt uit Inrichting woning. Je potjes liggen €62 lager dan vorige periode op dag 15. Je vaste lasten lopen volgens plan.');   // v546 (punt 77)
  expect(Object.assign({}, R.verh, { vast: '' })).toEqual({ potjes: '15% van salaris · plan 44%', vast: '', doel: 'Inrichting woning · 56% van spaargeld 24 nov', eenmalig: '0% van korte liquiditeit' });
  expect(R.verh.vast).toMatch(/^8% van salaris · plan €1\.\d{3} \(20%\) · nog €/);   // v546 (punt 78): het plan met de posten die nog komen
  /* de noemer is het spaargeld aan het begin van 24 nov (voor de boekingen van die dag), niet het saldo van nu (EUR 3.857, ook 56%) */
  expect(R.noemer).toBe(3826); expect(R.spaarNu).toBe(3857);
  expect(R.onder).toBe('Potjes en spaardoelen: dag 1–15 tegen dag 1–15 vorige periode. Vaste lasten: tegen het plan, want ze vallen op hun eigen datum.');   // v546
  /* het sheet: dezelfde indeling als het tempo op de tegel, in beide vensters */
  expect(R.sheet.kop).toBe('dag 1–15 · 24 nov – 8 dec tegen 26 okt – 9 nov');
  expect(R.sheet.dag).toEqual([372, 411]); expect(R.sheet.dag[1]).toBe(R.tempoUit);
  expect(R.sheet.keer).toEqual([448, 347]);
  expect(R.sheet.kpi).toEqual([['dag', 39], ['keer', -101], ['totaal', -62]]);
  expect(R.sheet.som).toBe(758); expect(R.sheet.dag[1] + R.sheet.keer[1]).toBe(758);
  /* onderhoud8 (punt 71): AFGELEID uit de rijen hieronder (de back-up van 8 dec was bij onderhoud8 niet beschikbaar) */
  expect(R.sheet.zin).toBe('Je dagelijkse uitgaven liggen €39 hoger (+10%), vooral door Overig (+€63). In het totaal (−€62) valt dat weg door Belasting & boetes (−€146).');
  expect(R.sheet.rijen).toEqual({ boodschappen: '€156 €186 +€30', vices: '€147 €63 −€84', overig: '€29 €92 +€63', uiteten: '€40 €34 −€6', contant: '€0 €35 +€35',
    vervoer: '€110 €236 +€126', belasting: '€146 €0 −€146', e_kinderen: '€20 €100 +€80', shopping: '€91 €2 −€89', zorg: '€77 €0 −€77', bankkosten: '€4 €9 +€5' });
  expect(R.sheet.drijf.length).toBe(4);
  expect(R.sheet.drijf[1]).toBe('+€126 Vervoer & auto · Tango €86 · Tamoil €73 · Stparkeergelden Via Rive €50 tegen €19');
  expect(R.sheet.check).toBe('Indeling checken: Shell (€13,50) stond vorige keer bij Vices, nu bij Vervoer & auto.');
});

test('punt 66 · 8 dec: de Potjes-tegel zegt tempo: €411 van €730 tot vandaag, €319 onder tempo, groot €758', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-08');
  const r = await page.evaluate(() => { go('ins'); renderIns(); const k = document.getElementById('insMaand');
    openInsPotjesPeriode(); const sh = !!document.querySelector('#insPotjesSheet [data-inscontantinbegrepen]'); closeSheet();
    return { sub: k.querySelector('[data-instemposub]').innerText, status: k.querySelector('[data-instempotxt]').innerText, groot: k.querySelector('[data-insgetal]').innerText, sh }; });
  expect(r).toEqual({ sub: 'tempo: €411 van €730 tot vandaag', status: '€319 onder tempo', groot: '€758', sh: true });
});

test('punt 59 · 8 dec: geen "Andere patronen" op Begrijpen, en elk signaal met een staaf heeft daar zijn waarom ›', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-08');
  const r = await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('begrijpen'); const C = gripCyc(), met = gripStaafKeys();
    const sym = C.sym.filter((s) => s.k && met.has(s.k)).map((s) => s.id).sort();
    const links = [...document.querySelectorAll('#gripBegWaarom [data-begwaarom][onclick]')].map((e) => (e.getAttribute('onclick').match(/gripNaarSymptoom\('([^']+)'/) || [])[1]).sort();
    return { andere: !!document.getElementById('gripAnderePatronen'), tekst: document.getElementById('gripInhoud').innerText, sym, links }; });
  expect(r.andere).toBe(false); expect(r.tekst).not.toMatch(/Andere patronen/);
  expect(r.sym).toEqual(['pat:pot:boodschappen', 'sig:e_kinderen', 'sig:uiteten', 'sig:vices']);
  expect(r.links).toEqual(r.sym);   // Vices staat onder "3 kleine potjes" en had tot onderhoud7 alleen "Andere patronen"
});

test('punt 60 · 8 dec: het symptoom van een potje draagt geen "telt ook mee in"', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-08');
  const t = await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('begrijpen'); gripNaarSymptoom('sig:vices'); const e = document.getElementById('gripSymptoom'); return e ? e.innerText : null; });
  expect(t).toMatch(/Vices boven je potje/); expect(t).not.toMatch(/telt ook mee in/);
});

test('punt 65 · 8 dec: Doelen met plan EUR 0 en het label achter: geen "storting achter · €0 van €0", wel de regel besteed uit', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-08');
  const r = await page.evaluate(() => { const T = lagenTegelData(), tl = T.lagen.find((l) => l.k === 'doelen');
    /* de stand van het label "achter" zonder doel dat achter ligt (zo stond hij bij een netto onttrekking); het plan is echt EUR 0 */
    const echt = lagenKpi; window.lagenKpi = (k, L, TT) => { const K = echt(k, L, TT); if (K && k === 'doelen') { K.label = 'achter'; K.achterL = []; } return K; };
    const regel = lagenKpiRegel('doelen', lagenData(), T, lagenPeriode()); const zonder = (() => { const k2 = window.lagenKpi; window.lagenKpi = (k, L, TT) => { const K = k2(k, L, TT); if (K) K.besteed = []; return K; }; const x = lagenKpiRegel('doelen', lagenData(), T, lagenPeriode()); window.lagenKpi = k2; return x; })();
    window.lagenKpi = echt; return { plan: tl.plan, gestort: Math.round(tl.gestort), stand: (regel.match(/data-lagenkpistand="([^"]+)"/) || [])[1], regel: regel.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), zonder }; });
  expect(r.plan).toBe(0); expect(r.stand).toBe('achter');   // invoer: het label is werkelijk achter
  expect(r.regel).not.toMatch(/storting achter/); expect(r.regel).toMatch(/besteed uit Inrichting woning €2\.158/);
  expect(r.zonder).toBe('');
  expect(r.gestort).toBeGreaterThanOrEqual(0);   // invoer: niets netto eruit (bij een onttrekking blijft de regel, v539b)
});

for (const w of [360, 390]) {
  test(`punt 66/67 · 8 dec op ${w}px: geen tegel, geen getal en geen tabel loopt over de rand`, async ({ page }) => {
    const d = lees(); if (!d) { test.skip(); return; }
    test.setTimeout(180000);
    await page.setViewportSize({ width: w, height: 800 });
    await laad(page, d, '2026-12-08');
    const r = await page.evaluate(() => { try { localStorage.setItem('minder_eruitOpen', '1'); } catch (_) {} go('ins'); renderIns(); const over = (el) => el.scrollWidth - el.clientWidth;
      const tiles = [...document.querySelectorAll('#s-ins .ins-tg')], E = document.getElementById('insEruit');
      return { tiles: Math.max(...tiles.map(over)), sub: Math.max(...tiles.map((t) => over(t.querySelector('.ts')))), eruit: over(E), rijen: Math.max(...[...E.querySelectorAll('.ins-eruitt')].map(over)), body: document.body.scrollWidth - document.body.clientWidth }; });
    expect(r).toEqual({ tiles: 0, sub: 0, eruit: 0, rijen: 0, body: 0 });
  });
}
