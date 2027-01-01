/* v528: Home 7 boekingen, Inzichten "Alles wat eruit ging", Verschuivingen op het recente paar.
   MINDER_TEST_PORT=<poort> TZ=Europe/Amsterdam npx playwright test tests/v528.spec.js
   Elk gedrag heeft een sabotage in index.html die de bijbehorende test rood maakt (zie het rapport). */
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');

const MAIN = 'NL01MAIN0000001111', SPAAR = 'NL01SAVE0000004323';

/* ===== een salarisperiode-wereld (era vanaf 24 nov, korte maand nov 1–23) =====
   maandelijks salaris op de 24e, een vaste last (Spotify) op de 25e, boodschappen per maand en een AH-boeking op 25 nov
   (in het periodevenster 24–27). `build` is een stuk code dat per test extra boekingen toevoegt (via add en SET). */
async function era(page, dag, build, vp) {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('_v528cleared')) { localStorage.clear(); sessionStorage.setItem('_v528cleared', '1'); } } catch (_) {} });
  if (vp) await page.setViewportSize(vp);
  await pinDatum(page, dag);
  await page.goto('/index.html');
  await page.evaluate((o) => {
    TX.length = 0; for (const k in OVR) delete OVR[k];
    const add = (id, date, amount, name, desc, acc, cat) => { const t = { id, date, amount, acc: acc || o.MAIN, name, desc, typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] }; categorize(t); t.id = id; TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    const mnds = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
    for (const m of mnds) add('inc-' + m, m + '-24', 3000, 'Werkgever', 'SALARIS LOON', o.MAIN);
    for (const m of mnds) add('spot-' + m, m + '-25', -10, 'Spotify', 'SEPA Incasso Spotify AB ' + m, o.MAIN);   // vaste last
    const boods = { '2026-06': 120, '2026-07': 150, '2026-08': 180, '2026-09': 200, '2026-10': 250, '2026-11': 300 };
    for (const m of mnds) add('ah-' + m, m + '-08', -boods[m], 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', o.MAIN, 'boodschappen');
    add('ah-nov2', '2026-11-25', -40, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', o.MAIN, 'boodschappen');   // in het periodevenster 24–27 nov
    SET.budgets = { boodschappen: 400, abonnement: 15 };
    SET.wekGekozen = true;
    if (o.build) new Function('add', 'o', 'SET', o.build)(add, o, SET);
    try { applyOwnAccounts(); } catch (_) {} save(); try { buildAccMeta(); } catch (_) {} window._rekV = null; try { runMemoVergeten(); } catch (_) {} render();
  }, { MAIN, SPAAR, build: build || null });
}

/* ===== een Home-wereld: 7 echte boekingen plus eigen overboekingen, een kastelling en een dubbele opname ===== */
async function home(page, dag, vp) {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('_v528cleared')) { localStorage.clear(); sessionStorage.setItem('_v528cleared', '1'); } } catch (_) {} });
  if (vp) await page.setViewportSize(vp);
  await pinDatum(page, dag || '2026-11-27');
  await page.goto('/index.html');
  await page.evaluate((o) => {
    TX.length = 0; for (const k in OVR) delete OVR[k];
    const add = (id, date, amount, name, desc, acc, cat) => { const t = { id, date, amount, acc: acc == null ? o.MAIN : acc, name, desc, typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] }; categorize(t); t.id = id; TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    // historie zodat het salaris (Werkgever/SKF) herkend wordt
    for (const m of ['2026-08', '2026-09', '2026-10']) add('inc-' + m, m + '-24', 5727.10, 'SKF', 'SALARIS LOON', o.MAIN);
    // de 7 echte boekingen
    add('zk', '2026-11-27', -163.90, 'Zilveren Kruis Zorgverze', 'SEPA Incasso Zilveren Kruis', o.MAIN, 'verzekering');
    add('bd', '2026-11-27', -66.00, 'Belastingdienst', 'SEPA Belastingdienst', o.MAIN, 'vervoer');
    add('shell', '2026-11-26', -13.50, 'Shell Laarderhoogt', 'BEA, BETAALPAS SHELL', o.MAIN, 'vervoer');
    add('skf', '2026-11-25', 5727.10, 'SKF', 'SALARIS LOON', o.MAIN);   // inkomen, telt mee
    add('gm1', '2026-11-25', -250, 'Geldmaat GM Zwanebloem', 'GELDMAAT GM ZWANEBLOEM', o.MAIN);   // opname
    add('gm2', '2026-11-25', -250, 'Geldmaat Zwanebloem 9', 'GELDMAAT ZWANEBLOEM 9', o.MAIN);     // dubbele opname
    add('ah', '2026-11-25', -19.97, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', o.MAIN, 'boodschappen');
    add('kv', '2026-11-25', -8.99, 'Kruidvat', 'BEA, BETAALPAS KRUIDVAT', o.MAIN, 'zorg');
    // eruit: eigen overboekingen, een kastelling
    add('int1', '2026-11-27', 20, 'From Buffer Rust to Leefgeld', 'From Buffer Rust to Leefgeld', o.MAIN, 'intern');
    add('int2', '2026-11-25', -600, 'From Main to Leefgeld', 'From Main to Leefgeld', o.MAIN, 'intern');
    add('int3', '2026-11-25', -500, 'Income Sorter', 'Income Sorter', o.MAIN, 'intern');
    // de kastelling op vandaag, zodat hij ZONDER de filter in de top-7 valt (anders maskeert slice(0,7) de uitsluiting)
    { const kt = { id: 'cash_2026-11-27', date: '2026-11-27', amount: 215, acc: '', name: 'Kastelling · nog in je zak', desc: 'CONTANT TELLING 2026-11-27', typ: '', ref: '', src: 'contant', accName: '', refNums: [] }; categorize(kt); TX.push(kt); }
    SET.budgets = { boodschappen: 400 };
    SET.manualBal = { [o.MAIN]: 9054 }; SET.manualBalDatum = { [o.MAIN]: '2026-11-27' };   // een bekend saldo, zodat de hero de normale (lagere) saldoBlok toont
    try { applyOwnAccounts(); } catch (_) {} save(); try { buildAccMeta(); } catch (_) {} window._rekV = null; try { runMemoVergeten(); } catch (_) {} render();
  }, { MAIN });
}

/* ===== een schone salarisperiode-wereld voor de per30-omrekening (v528b) =====
   maandelijks salaris op de 24e (jun–nov), GEEN vaste last en GEEN boodschappen van zichzelf; `build` voegt per test precies
   die boeking toe die de test meet. In deze wereld is per30 aan (één salarisperiode, volleperiodes()<2) en is het standaardpaar
   okt → nov met november als korte maand 1–23. */
async function per30Wereld(page, dag, build, vp) {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('_v528cleared')) { localStorage.clear(); sessionStorage.setItem('_v528cleared', '1'); } } catch (_) {} });
  if (vp) await page.setViewportSize(vp);
  await pinDatum(page, dag);
  await page.goto('/index.html');
  await page.evaluate((o) => {
    TX.length = 0; for (const k in OVR) delete OVR[k];
    const add = (id, date, amount, name, desc, acc, cat) => { const t = { id, date, amount, acc: acc || o.MAIN, name, desc, typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] }; categorize(t); t.id = id; TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    for (const m of ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']) add('inc-' + m, m + '-24', 3000, 'Werkgever', 'SALARIS LOON', o.MAIN);
    SET.wekGekozen = true;
    if (o.build) new Function('add', 'o', 'SET', o.build)(add, o, SET);
    try { applyOwnAccounts(); } catch (_) {} save(); try { buildAccMeta(); } catch (_) {} window._rekV = null; try { runMemoVergeten(); } catch (_) {} render();
  }, { MAIN, build: build || null });
}

// ========================= HOME =========================
test('Home: de laatste 7 zonder eigen overboekingen, kastelling of gemarkeerde dubbele opname; inkomen telt mee', async ({ page }) => {
  await home(page, '2026-11-27');
  // eigen overboekingen en de kastelling tellen nooit mee, inkomen wel (los van de dubbele opname)
  const voor = await page.evaluate(() => { const k = homeRecentKandidaten();
    return { intern: k.some((t) => (CATS[catOf(t)] || {}).type === 'internal'), kas: k.some((t) => t.src === 'contant' && !t.acc), inkomen: k.some((t) => t.id === 'skf'),
      ids: k.map((t) => t.id) }; });
  expect(voor.intern).toBe(false); expect(voor.kas).toBe(false); expect(voor.inkomen).toBe(true);
  expect(voor.ids).not.toContain('int1'); expect(voor.ids).not.toContain('int2'); expect(voor.ids).not.toContain('int3');
  // na "Ja, dezelfde" op de dubbele opname: precies 7, de zeven verwachte namen, één Geldmaat, de gemarkeerde eruit
  const na = await page.evaluate(() => { const K = opnDubbelKandidaten().find((x) => !x.keuze); if (K) opnDubbelZet(K.sleutel, true);
    const weg = (opnDubbelKandidaten()[0] || {}).keuze ? opnDubbelKandidaten()[0].keuze.weg : null;
    const k = homeRecentKandidaten(); return { n: k.length, weg, ids: k.map((t) => t.id) }; });
  expect(na.n).toBe(7);
  expect(na.ids).toEqual(expect.arrayContaining(['zk', 'bd', 'shell', 'skf', 'ah', 'kv']));
  expect(na.ids.filter((id) => id === 'gm1' || id === 'gm2').length).toBe(1);
  expect(na.ids).not.toContain(na.weg);
});

/* v566: de vragen staan met hooguit drie rijen op Home; zonder vragen past Home als voorheen, met vragen houdt de lijst zijn minimum van drie rijen en scrolt de pagina */
const geenVragen = (page) => page.evaluate(() => { gegevensTelling = () => ({ S: [], Q: [], G: [], n: 0 }); save(); go('dash'); renderDash(); });
test('Home met drie vragen of meer: de recente lijst houdt precies drie rijen, de rest achter de knop', async ({ page }) => {
  await home(page, '2026-11-27', { width: 360, height: 700 });
  const r = await page.evaluate(() => { go('dash'); renderDash(); return { v: document.querySelectorAll('#homeVragen [data-vraagrij]').length, z: [...document.querySelectorAll('#homeRecent [data-recentrij]')].filter((e) => e.style.display !== 'none').length, t: document.querySelector('[data-recenttoggle]').textContent }; });
  expect(r).toEqual({ v: 3, z: 3, t: 'Nog 4 boekingen' });
});
for (const vp of [{ width: 360, height: 700 }, { width: 390, height: 844 }]) {
  test(`Home: ingeklapt past tussen de lijst en de navbalk op ${vp.width}×${vp.height}, zichtbaar + achter de knop = 7`, async ({ page }) => {
    await home(page, '2026-11-27', vp); await geenVragen(page);
    const r = await page.evaluate(() => { const list = document.getElementById('homeRecent'), nav = document.querySelector('.nav');
      const rows = [...list.querySelectorAll('[data-recentrij]')];
      const zicht = rows.filter((el) => el.style.display !== 'none').length;
      const tog = list.querySelector('[data-recenttoggle]');
      const verborgen = tog && tog.style.display !== 'none' ? +(tog.textContent.match(/\d+/) || [0])[0] : 0;
      return { totaal: rows.length, zicht, verborgen, togTekst: tog ? tog.textContent : '',
        listBottom: Math.round(list.getBoundingClientRect().bottom), navTop: Math.round(nav.getBoundingClientRect().top) }; });
    // de ingeklapte lijst valt boven de navigatiebalk (de navbalk is fixed en overlapt niets)
    expect(r.listBottom).toBeLessThanOrEqual(r.navTop + 1);
    expect(r.totaal).toBe(7);
    expect(r.zicht).toBeGreaterThanOrEqual(3);
    expect(r.zicht + r.verborgen).toBe(7);
  });
}

/* v528b: met de lijst DICHT scrolt Home niet (de echte maat, inclusief de opvulling onder de body). Minimaal 3 rijen. */
for (const vp of [{ width: 360, height: 700 }, { width: 390, height: 844 }]) {
  test(`Home: scrolt niet met de lijst dicht op ${vp.width}×${vp.height}`, async ({ page }) => {
    await home(page, '2026-11-27', vp); await geenVragen(page);
    const r = await page.evaluate(async () => {
      go('dash'); renderDash();
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const se = document.scrollingElement || document.documentElement, list = document.getElementById('homeRecent');
      const zicht = [...list.querySelectorAll('[data-recentrij]')].filter((el) => el.style.display !== 'none').length;
      return { open: !!SET.homeRecentOpen, scrollHeight: Math.round(se.scrollHeight), innerHeight: Math.round(window.innerHeight), zicht };
    });
    expect(r.open).toBe(false);                               // de lijst is dicht
    expect(r.scrollHeight).toBeLessThanOrEqual(r.innerHeight); // Home scrolt niet
    expect(r.zicht).toBeGreaterThanOrEqual(3);                 // minimaal 3 rijen
  });
}

test('Home: "Nog N boekingen ▾" opent de rest op zijn plek, en de keuze blijft na herladen', async ({ page }) => {
  await home(page, '2026-11-27', { width: 360, height: 700 });
  const voor = await page.evaluate(() => { const l = document.getElementById('homeRecent'); const rows = [...l.querySelectorAll('[data-recentrij]')];
    return { zicht: rows.filter((el) => el.style.display !== 'none').length, open: !!SET.homeRecentOpen }; });
  expect(voor.open).toBe(false);
  // klik de knop
  await page.click('#homeRecent [data-recenttoggle]');
  const open = await page.evaluate(() => { const l = document.getElementById('homeRecent'); const rows = [...l.querySelectorAll('[data-recentrij]')];
    const tog = l.querySelector('[data-recenttoggle]'); return { zicht: rows.filter((el) => el.style.display !== 'none').length, open: !!SET.homeRecentOpen, tog: tog.textContent, opgeslagen: JSON.parse(localStorage.getItem('minder_set') || '{}').homeRecentOpen }; });
  expect(open.zicht).toBe(7); expect(open.open).toBe(true); expect(open.tog).toMatch(/minder/); expect(open.opgeslagen).toBe(true);
  // herladen: nog steeds open
  await page.reload(); await page.evaluate(() => { go('dash'); renderDash(); });
  const na = await page.evaluate(() => { const l = document.getElementById('homeRecent'); const rows = [...l.querySelectorAll('[data-recentrij]')];
    return { zicht: rows.filter((el) => el.style.display !== 'none').length, open: !!SET.homeRecentOpen }; });
  expect(na.open).toBe(true); expect(na.zicht).toBe(7);
});

test('Home: geen los dagkopje onderaan de ingeklapte lijst', async ({ page }) => {
  await home(page, '2026-11-27', { width: 360, height: 700 });
  const r = await page.evaluate(() => { const l = document.getElementById('homeRecent');
    const zicht = [...l.querySelectorAll('[data-recentitem]')].filter((el) => el.style.display !== 'none');
    const laatste = zicht[zicht.length - 1];
    // elk zichtbaar dagkopje heeft minstens één zichtbare rij eronder (vóór het volgende kopje)
    const items = [...l.querySelectorAll('[data-recentitem]')]; let losse = 0;
    for (let i = 0; i < items.length; i++) { const el = items[i]; if (!el.hasAttribute('data-recenthead') || el.style.display === 'none') continue;
      let rij = false; for (let j = i + 1; j < items.length; j++) { const n = items[j]; if (n.hasAttribute('data-recenthead')) break; if (n.hasAttribute('data-recentrij') && n.style.display !== 'none') { rij = true; break; } } if (!rij) losse++; }
    return { laatsteKop: laatste ? laatste.hasAttribute('data-recenthead') : false, losse }; });
  expect(r.losse).toBe(0);
  expect(r.laatsteKop).toBe(false);
});

// ========================= INZICHTEN =========================
test('Inzichten · Alles wat eruit ging: som = onafhankelijke som, Potjes/Vaste = tegels', async ({ page }) => {
  await era(page, '2026-11-27');
  const r = await page.evaluate(() => {
    try { localStorage.setItem('minder_eruitOpen', '1'); } catch (_) {}   // onderhoud8 (punt 73): de tabel staat in de opengeklapte kaart
    go('ins'); renderIns();
    const T = periodeTegelData(), E = allesEruitGing();
    const som = Object.values(E.soort).reduce((a, v) => a + v, 0);
    let indep = 0; for (const t of telbareTx()) { const d = t.date.slice(0, 10); if (d < E.P.start || d > E.tot) continue; if (t.amount < 0 && isUitgave(t)) indep += -t.amount; }
    const el = document.getElementById('insEruit');
    return { potUit: T.potUit, vastBet: T.vastBet, soort: E.soort, totaal: E.totaal, som, indep: Math.round(indep),
      domTotaal: el ? +el.getAttribute('data-eruit') : null, domPotjes: el ? +el.getAttribute('data-eruitpotjes') : null, domVast: el ? +el.getAttribute('data-eruitvast') : null,
      kernGetoond: el ? [...el.querySelectorAll('[data-eruitrij]')].map((x) => x.getAttribute('data-eruitrij')) : [] };
  });
  expect(r.som).toBe(r.totaal);
  expect(r.totaal).toBe(r.indep);
  expect(r.soort.potjes).toBe(r.potUit);
  expect(r.soort.vast).toBe(r.vastBet);
  expect(r.domTotaal).toBe(r.totaal);
  expect(r.domPotjes).toBe(r.potUit);
  // de vier kern-soorten staan er altijd (gedempt bij 0). onderhoud7 (punt 67): de tabel draagt ook de subtotalen "Uit inkomen" en
  // "Totaal" (stond: alleen de soorten); die gaan voor deze vergelijking eruit, de volgorde van de soorten blijft.
  expect(r.kernGetoond.filter((k) => k !== 'uitinkomen' && k !== 'totaal').slice(0, 4)).toEqual(['potjes', 'vast', 'doel', 'eenmalig']);
});

test('Inzichten · Alles wat eruit ging: de Leen Bakker-aankoop uit een spaardoel verhoogt het totaal met 80 en laat Potjes ongemoeid', async ({ page }) => {
  const build = `
    SET.goals = [{ id: 'inr', naam: 'Inrichting woning', doel: 3000, gespaard: 3000, besteden: true }];
    add('leen', '2026-11-30', -79.90, 'Leen Bakker Nederland', 'BEA, BETAALPAS LEEN BAKKER', o.MAIN, 'boodschappen');
    SET.uitDoel = { leen: { doel: 'inr', bedrag: 79.90 } };`;
  await era(page, '2026-11-30', build);
  const r = await page.evaluate(() => {
    const E = allesEruitGing(), T = periodeTegelData();
    const som = Object.values(E.soort).reduce((a, v) => a + v, 0);
    let indep = 0; for (const t of telbareTx()) { const d = t.date.slice(0, 10); if (d < E.P.start || d > E.tot) continue; if (t.amount < 0 && isUitgave(t)) indep += -t.amount; }
    // het totaal zonder de doel-aftrek (de aankoop zou als norm in Potjes vallen): meet potjes
    return { soort: E.soort, totaal: E.totaal, indep: Math.round(indep), potUit: T.potUit, som, doelTx: E.doelTx.map((t) => t.id), perDoel: Object.keys(E.perDoel) };
  });
  expect(r.som).toBe(r.totaal);
  // Potjes blijft het potjes-getal (de aankoop uit het doel telt niet tegen je potjes)
  expect(r.soort.potjes).toBe(r.potUit);
  expect(r.soort.doel).toBe(80);                 // €79,90 afgerond
  expect(r.totaal).toBe(r.indep);                // de som sluit, met de aankoop erbij
  expect(r.totaal).toBe(r.soort.potjes + r.soort.vast + 80);
  expect(r.doelTx).toContain('leen');
  // de sheet toont de doel-stand
  const sheet = await page.evaluate(() => { openEruitSoort('doel'); const s = document.getElementById('insEruitSheet'); return s ? s.innerText : ''; });
  expect(sheet).toMatch(/Leen Bakker/); expect(sheet).toMatch(/Inrichting woning/); expect(sheet).toMatch(/2\.920 van €\s?3\.000/);
});

test('Inzichten · Alles wat eruit ging: een boeking met Eenmalig én spaardoel telt één keer, bij spaardoelen', async ({ page }) => {
  const build = `
    SET.goals = [{ id: 'inr', naam: 'Inrichting woning', doel: 3000, gespaard: 3000, besteden: true }];
    add('leen', '2026-11-25', -79.90, 'Leen Bakker Nederland', 'BEA, BETAALPAS LEEN BAKKER', o.MAIN, 'onvoorzien');
    SET.uitDoel = { leen: { doel: 'inr', bedrag: 79.90 } };
    SET.eenmaligOk = { leen: true };`;   // onvoorzien is geenNorm; met SET.eenmaligOk draagt hij het label eenmalig
  await era(page, '2026-11-27', build);
  const r = await page.evaluate(() => {
    const E = allesEruitGing();
    const som = Object.values(E.soort).reduce((a, v) => a + v, 0);
    let indep = 0; for (const t of telbareTx()) { const d = t.date.slice(0, 10); if (d < E.P.start || d > E.tot) continue; if (t.amount < 0 && isUitgave(t)) indep += -t.amount; }
    return { soort: E.soort, totaal: E.totaal, indep: Math.round(indep), som, eenmalig: E.soort.eenmalig, doel: E.soort.doel,
      doelTx: E.doelTx.map((t) => t.id) };
  });
  expect(r.doel).toBe(80);         // de aankoop telt bij spaardoelen
  expect(r.eenmalig).toBe(0);      // en NIET bij eenmalig
  expect(r.doelTx).toContain('leen');
  expect(r.som).toBe(r.totaal);
  expect(r.totaal).toBe(r.indep);  // en één keer in de onafhankelijke som
});

// ========================= VERSCHUIVINGEN =========================
/* onderhoud8 (punt 74): de kaart Verschuivingen staat niet meer op Inzichten. De rekensom verschuiving() blijft en wordt hier direct
   gelezen: het standaardpaar (het laatste afgeronde paar uit verschuivingParen) en de per-30-omrekening van v528b. */
const standaardPaar = () => { const P = verschuivingParen(), af = P.filter((p) => verschuivingAfgerond(p.b)); return af.length ? af[af.length - 1] : P[P.length - 1]; };
for (const dag of ['2026-11-27', '2026-11-29']) {
  test(`Verschuivingen: het standaardpaar is okt → nov op ${dag}, met november als 1–23 nov, en de kaart staat niet op Inzichten`, async ({ page }) => {
    await era(page, dag);
    const r = await page.evaluate((sp) => { const standaardPaar = eval(sp); go('ins'); renderIns();
      const p = standaardPaar(), V = verschuiving(p.a, p.b, false); return { paar: [p.a, p.b], bkort: V.bKort, kaart: !!document.getElementById('insVersch') }; }, '(' + standaardPaar.toString() + ')');
    expect(r.paar).toEqual(['2026-10', '2026-11']);
    expect(r.bkort).toBe('1–23 nov');
    expect(r.kaart).toBe(false);
  });
}

test('Verschuivingen: het standaardpaar is jul → aug op 15 sep 2026 (geen era, november niet relevant)', async ({ page }) => {
  await era(page, '2026-09-15');
  const r = await page.evaluate((sp) => { const standaardPaar = eval(sp); go('ins'); renderIns(); const p = standaardPaar(); return { paar: [p.a, p.b], kaart: !!document.getElementById('insVersch') }; }, '(' + standaardPaar.toString() + ')');
  expect(r.paar).toEqual(['2026-07', '2026-08']);
  expect(r.kaart).toBe(false);
});

/* v528b: een vaste last is één maandtermijn, geen dagbedrag. In de korte maand nov (1–23) wordt EUR 1.500 vaste last NIET
   per 30 dagen opgeschaald (dat zou EUR 1.957 zijn); de stap Vast vergelijkt de werkelijke bedragen. */
test('Verschuivingen: een vaste last van €1.500 in een korte maand van 23 dagen geeft €1.500, niet €1.957', async ({ page }) => {
  const build = `const h = add('huur-nov', '2026-11-15', -1500, 'Huur', 'SEPA Incasso Huur', o.MAIN, 'huur'); SET.fixOvrM = SET.fixOvrM || {}; SET.fixOvrM[recurKey(h)] = 'fixed';`;
  await per30Wereld(page, '2026-11-27', build);
  const r = await page.evaluate(() => { const V = verschuiving('2026-10', '2026-11', true), s = V.stappen.find((x) => x.k === '~vast');
    return { p30: V.per30, vast: s ? s.waarde : null, grootste: V.grootste && [V.grootste.label, V.grootste.waarde] }; });
  expect(r.p30).toBe(true);                    // de omrekening per 30 dagen staat aan
  expect(r.vast).toBe(1500);                   // en raakt de vaste last NIET (1500 × 30/23 ≈ 1957)
  expect(r.grootste).toEqual(['Vast', 1500]);
});

/* v528b (tegenproef): een variabel potje wordt WEL per 30 dagen omgerekend. EUR 230 in 23 dagen → EUR 300 (230 × 30/23). */
test('Verschuivingen: een potje wordt wel per 30 dagen omgerekend (€230 in 23 dagen → €300)', async ({ page }) => {
  const build = `add('boods-nov', '2026-11-15', -230, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', o.MAIN, 'boodschappen'); SET.budgets = { boodschappen: 400 };`;
  await per30Wereld(page, '2026-11-27', build);
  const r = await page.evaluate(() => { const V = verschuiving('2026-10', '2026-11', true), s = V.stappen.find((x) => x.k === 'boodschappen'); return { p30: V.per30, pot: s ? s.waarde : null }; });
  expect(r.p30).toBe(true);
  expect(r.pot).toBe(300);                     // variabele potjes schalen WEL mee
});
