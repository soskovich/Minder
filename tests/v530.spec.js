/* v530 · Lagen deel 1 (KPI's per laag op Plan, de opname-bron, toegezegd geld, de stand per periode).
 * Op de back-up van 29 nov, datum 2026-11-29. Zonder MINDER_EXPORT skipt elke test (zoals de export-specs).
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-11-29.json TZ=Europe/Amsterdam npx playwright test tests/v530.spec.js
 * Elk getal komt uit de back-up; de verwachte waarden rekent de spec onafhankelijk na uit de ruwe export of uit de
 * functies die niet onder test staan. De back-up zelf komt nooit in de repo. */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');

const HTML = () => fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function exportData() { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); }

async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: HTML() }));
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((x) => { if (!sessionStorage.getItem('rep')) { for (const k in x) localStorage.setItem(k, x[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag || '2026-11-29');
  await page.goto('/index.html');
}

/* ============ a · DEEL 0 als feiten ============ */
test('a · de opname-bron: het terugzet-record van november zegt Inrichting, opnameBron zegt noodfonds', async ({ page }) => {
  const d = exportData(); if (!d) { test.skip(); return; }
  await laad(page, d);
  const r = await page.evaluate(() => {
    const tz = (SET.terugzet || {})['2026-11'];
    const K = terugzetBronConflict();
    const sp = opnameBronSplit('2026-11');
    return { bron: tz && tz.bron, keuze: tz && tz.keuze, bedrag: tz && tz.bedrag, delen: tz && tz.delen,
      conflict: K && { bedrag: K.bedrag, deel: K.deel, goal: K.goalNaam, opnameNf: K.opnameNf },
      split: { noodfonds: sp.noodfonds, perDoel: sp.perDoel, heeftKeuze: sp.heeftKeuze },
      opnameBron: SET.opnameBron };
  });
  // het record noemt een DOEL als bron
  expect(r.bron[0].type).toBe('goal');
  expect(r.bron[0].naam).toBe('Inrichting woning');
  expect(r.bedrag).toBe(2174);
  expect(r.delen).toEqual([725, 725, 724]);
  // de opnames van november zeggen noodfonds (de drie grote: waarborg, huur, 500)
  expect(r.opnameBron.z5xvir_162000.bron).toBe('noodfonds');
  expect(r.opnameBron.wflcem_155480.bron).toBe('noodfonds');
  expect(r.opnameBron.kw6f6g_50000.bron).toBe('noodfonds');
  expect(r.split.noodfonds).toBeGreaterThan(3000);   // 3674,80
  expect(Object.keys(r.split.perDoel).length).toBe(0);
  // de tegenspraak wordt gezien, met de juiste vraag-getallen
  expect(r.conflict).toEqual({ bedrag: 2174, deel: 725, goal: 'Inrichting woning', opnameNf: true });
});

/* ============ b · de keuze ============ */
test('b · uit het noodfonds: lagenGestort zet de EUR 725 bij Beschermen, het totaal blijft gelijk, het record volgt de bron', async ({ page }) => {
  const d = exportData(); if (!d) { test.skip(); return; }
  await laad(page, d);
  const r = await page.evaluate(() => {
    const G = () => { const x = lagenGestort(); const by = {}; for (const l of x.lagen) by[l.k] = Math.round(l.gestort * 100) / 100;
      return { lagen: by, planTerug: x.planTerug, netto: x.netto, tot: Math.round(x.lagen.reduce((a, l) => a + l.gestort, 0) * 100) / 100 }; };
    const L = () => { const x = lagenData(); return { beschermen: x.beschermen, doelen: x.doelen }; };
    const T0 = planTekort().T;   // onafhankelijk: is er een tekort? (zo niet, verandert de stand niet)
    const voorG = G(), voorL = L(), voorNf = Math.round(+SET.nfToegewezen || 0);
    terugzetBronKies('2026-11', 'noodfonds');
    const naG = G(), naL = L(), naBron = (SET.terugzet['2026-11'].bron || [])[0];
    const log = (SET.terugzetBronLog || [])[0];
    const conflictNa = terugzetBronConflict();
    return { T0, voorG, naG, voorL, naL, voorNf, naNf: Math.round(+SET.nfToegewezen || 0), naBron, log, conflictNa };
  });
  // het terugzet-record volgt de gekozen bron (noodfonds), het oude record staat in de log
  expect(r.naBron.type).toBe('noodfonds');
  expect(r.log.van[0].naam).toBe('Inrichting woning');
  expect(r.log.naar[0].type).toBe('noodfonds');
  expect(r.conflictNa).toBe(null);   // de vraag verdwijnt
  // lagenGestort: de EUR 725 verschuift van Doelen naar Beschermen; het totaal en het netto blijven gelijk
  expect(r.voorG.lagen.doelen).toBe(725);
  expect(r.naG.lagen.doelen).toBe(0);
  expect(Math.round(r.naG.lagen.beschermen - r.voorG.lagen.beschermen)).toBe(725);
  expect(r.naG.planTerug).toBe(0);
  expect(Math.abs(r.naG.tot - r.voorG.tot)).toBeLessThan(1);
  expect(r.naG.netto).toBe(r.voorG.netto);
  // de STAND (lagenData): op deze back-up is er GEEN tekort (saldo > toegewezen), dus de stand verschuift niet mee.
  // "Inrichting gespaard stijgt / Beschermen daalt" is hier €0; dat effect leeft alleen bij een tekort (planTekort.T>0).
  expect(r.T0).toBe(0);
  expect(r.naL.beschermen).toBe(r.voorL.beschermen);
  expect(r.naL.doelen).toBe(r.voorL.doelen);
});

test('b2 · de andere twee keuzes, onafhankelijk nagerekend', async ({ browser }) => {
  const d = exportData(); if (!d) { test.skip(); return; }
  const meet = async (keuze) => {
    const ctx = await browser.newContext(); const page = await ctx.newPage(); await laad(page, d);
    const out = await page.evaluate((k) => {
      const LD = () => { const L = lagenData(); return { beschermen: L.beschermen, vrij: L.vrij }; };
      const voorNf = Math.round(+SET.nfToegewezen || 0), bedrag = Math.round(+SET.terugzet['2026-11'].bedrag || 0), voorL = LD();
      terugzetBronKies('2026-11', k);
      const x = lagenGestort(); const doelen = Math.round(x.lagen.find((l) => l.k === 'doelen').gestort * 100) / 100;
      return { voorNf, bedrag, naNf: Math.round(+SET.nfToegewezen || 0), keuze: SET.terugzet['2026-11'].keuze, bronType: SET.terugzet['2026-11'].bron[0].type, doelen, voorL, naL: LD() };
    }, keuze);
    await ctx.close(); return out;
  };
  const niet = await meet('nietterug'), doel = await meet('doel');
  // v530b: "niet terugzetten" verlaagt de toewijzing NIET meer. nfToegewezen draagt geen tijdstempel (zie terugzetBronKies),
  // dus de toewijzing kan van ná de opname zijn (variant C: 2927 is al ná de opnames) en nog eens aftrekken is dubbel.
  // De bron wordt noodfonds, keuze 'niet'; de stand blijft (geen keuze mag vrij spaargeld laten stijgen).
  expect(niet.keuze).toBe('niet');
  expect(niet.bronType).toBe('noodfonds');
  expect(niet.naNf).toBe(niet.voorNf);   // 2927 blijft 2927 (geen dubbele aftrek)
  expect(niet.naL.beschermen).toBe(niet.voorL.beschermen);   // noodfonds €2.927, onveranderd
  expect(niet.naL.vrij).toBe(niet.voorL.vrij);               // vrij spaargeld €140, stijgt niet
  expect(niet.doelen).toBe(0);   // de EUR 725 telt niet meer bij Doelen (stroom)
  // toch uit Inrichting: alles blijft zoals nu
  expect(doel.naNf).toBe(doel.voorNf);
  expect(doel.bronType).toBe('goal');
  expect(doel.doelen).toBe(725);
});

/* ============ c · toegezegd geld ============ */
test('c · toegezegd: vrij = gespaard − besteed − toegezegd; een betaling verschuift toegezegd en besteed, vrij blijft gelijk; een termijn in uitDoel telt één keer', async ({ page }) => {
  const d = exportData(); if (!d) { test.skip(); return; }
  const sab = JSON.parse(JSON.stringify(d));
  sab.set.debts = (sab.set.debts || []).concat([{ id: 'dklarna', naam: 'Klarna', start: 2406.81, rest: 2406.81, perMaand: 600, rente: 0, type: 'persoonlijk', restOp: '2026-10-01', doel: 'gmulntzrn' }]);
  sab.tx = (sab.tx || []).concat([{ date: '2026-11-05', amount: -600, acc: '521200806', src: 'psd2', desc: 'KLARNATESTBETALING termijn vervoer', name: 'KLARNATESTBETALING', id: 'ptest_60000' }]);
  await laad(page, sab);
  const r = await page.evaluate(() => {
    const D = 'gmulntzrn';   // Kosten Koper (gespaard 0, geen bestaande uitDoel)
    const rawG = Math.max(Math.round(+(SET.goals.find((g) => g.id === D) || {}).gespaard || 0), 0);
    const M = () => ({ gespaard: rawG, toegezegd: toegezegdDoel(D), besteed: besteedDoel(D), vrij: vrijDoel(D) });
    const pt = (TX || []).find((t) => /KLARNATESTBETALING/.test(t.desc || ''));
    // 1. schuld gekoppeld, geen betaling nog
    SET.schuldKoppel = SET.schuldKoppel || {};
    const stap1 = M();
    // 2. koppel de termijnbetaling (via schuldKoppel): verlaagt de restschuld
    SET.schuldKoppel[pt.id] = 'dklarna';
    const stap2 = M();
    // 3. markeer dezelfde termijn ook via uitDoel: hij telt ÉÉN keer (de dedup), niet dubbel
    SET.uitDoel = SET.uitDoel || {}; SET.uitDoel[pt.id] = { doel: D, bedrag: 600 };
    const stap3 = M();
    return { rawG, stap1, stap2, stap3, schuldStand: Math.round(schuldStand(SET.debts.find((x) => x.id === 'dklarna')).stand) };
  });
  // onafhankelijk nagerekend: gespaard 0, toegezegd = restschuld 2406,81 (geen betaling), vrij = 0 − 0 − 2407
  expect(r.rawG).toBe(0);
  expect(r.stap1.toegezegd).toBe(2407);
  expect(r.stap1.besteed).toBe(0);
  expect(r.stap1.vrij).toBe(-2407);
  // na de betaling van 600: toegezegd −600, besteed +600, vrij gelijk
  expect(r.stap2.toegezegd).toBe(1807);
  expect(r.stap2.besteed).toBe(600);
  expect(r.stap2.vrij).toBe(-2407);
  // de termijn ook in uitDoel: hij telt één keer (besteed blijft 600, niet 1200), vrij gelijk
  expect(r.stap3.besteed).toBe(600);
  expect(r.stap3.toegezegd).toBe(1807);
  expect(r.stap3.vrij).toBe(-2407);
});

/* ============ d · momentopname per periode ============ */
test('d · op 24 dec komt er precies één momentopname voor 24 nov – 23 dec; een tweede start maakt er geen tweede en wijzigt hem niet', async ({ page }) => {
  const d = exportData(); if (!d) { test.skip(); return; }
  await laad(page, d, '2026-12-24');
  const r = await page.evaluate(() => {
    const naBoot = JSON.parse(JSON.stringify(SET.lagenStand || {}));
    const tweede = lagenStandSnapshotMisschien();   // tweede start
    return { keys: Object.keys(naBoot), snap: naBoot['P:2026-11-24'], tweede, keysNa: Object.keys(SET.lagenStand || {}), snapNa: SET.lagenStand['P:2026-11-24'] };
  });
  expect(r.keys).toEqual(['P:2026-11-24']);   // precies één, voor de periode die net eindigde
  expect(r.snap.periode).toEqual({ start: '2026-11-24', eind: '2026-12-23', ym: '2026-11' });
  expect(r.snap.stand).toBeTruthy();
  expect(r.snap.doelen).toBeTruthy();
  // een tweede start maakt er geen tweede en wijzigt de bestaande niet
  expect(r.tweede).toBe(false);
  expect(r.keysNa).toEqual(['P:2026-11-24']);
  expect(JSON.stringify(r.snapNa)).toBe(JSON.stringify(r.snap));
});

test('d2 · geen momentopname zolang de periode nog loopt (29 nov)', async ({ page }) => {
  const d = exportData(); if (!d) { test.skip(); return; }
  await laad(page, d, '2026-11-29');
  const keys = await page.evaluate(() => Object.keys(SET.lagenStand || {}));
  expect(keys).toEqual([]);
});

/* ============ e · de KPI-regels op Plan ============ */
test('e · de vier KPI-regels staan op Plan; Doelen toont geen "voor je streefdatum" meer', async ({ page }) => {
  const d = exportData(); if (!d) { test.skip(); return; }
  await laad(page, d);
  const r = await page.evaluate(() => {
    go('vooruit'); renderVooruit();
    const regels = {};
    for (const k of ['beschermen', 'reserveren', 'doelen', 'groeien']) {
      const e = document.querySelector(`#s-vooruit [data-laag="${k}"] [data-lagenkpi="${k}"]`);
      regels[k] = e ? { stand: e.dataset.lagenkpistand, tekst: e.innerText.replace(/\s+/g, ' ').trim() } : null;
    }
    // de getallen onafhankelijk uit de functies die niet onder test staan
    const kpi = {};
    for (const k of ['beschermen', 'reserveren', 'doelen', 'groeien']) kpi[k] = lagenKpi(k);
    const planTekst = document.getElementById('s-vooruit').innerText;
    const subBesch = (() => { const e = document.querySelector('#s-vooruit [data-laag="beschermen"] [data-laagsub]'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; })();
    const kopDoelen = (() => { const e = document.querySelector('#s-vooruit [data-laag="doelen"] .row'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; })();
    openLagenKpi('reserveren'); const dekkingSheet = document.getElementById('sheet').innerText; closeSheet();
    return { dekkingSheet, regels, kpi, subBesch, kopDoelen, voorStreef: /voor je streefdatum/.test(planTekst), vdFlag: document.querySelectorAll('#s-vooruit [data-doelenvol], #s-vooruit [data-kpivol]').length };
  });
  // alle vier de regels staan er
  for (const k of ['beschermen', 'reserveren', 'doelen', 'groeien']) expect(r.regels[k], k).toBeTruthy();
  // de labels op deze back-up (onafhankelijk: lagenKpi()):
  // v530b (fix 2): de maat (1,0 maand · vol) staat alleen in de KPI-regel, met "Noodfonds ·" ervoor; de subregel noemt alleen de laag
  expect(r.regels.beschermen.stand).toBe('op plan');
  expect(r.regels.beschermen.tekst).toContain('Noodfonds · 1,0 van 2 maanden');
  expect(r.regels.beschermen.tekst).toContain('vol ≈ jan 2027');
  expect(r.subBesch).toBe('Noodfonds ›');   // de oude maat staat niet meer in de subregel
  expect(r.regels.reserveren.stand).toBe('op plan');
  expect(r.regels.reserveren.tekst).toContain('deze periode'); expect(r.regels.reserveren.tekst).not.toContain('gedekt');   // v557: de dekkingsgraad staat in het sheet achter de regel
  expect(r.dekkingSheet).toContain('133%');
  // v530b (fix 3): de kop van Doelen is "€vrij vrij van €gespaard"; de KPI-regel toont alleen per doel dat achter ligt (hier: niets, "op plan")
  expect(r.regels.doelen.stand).toBe('op plan');
  expect(r.kopDoelen).toContain('€2.860 vrij van €3.000');
  expect(r.kopDoelen).not.toContain('€18.000');   // niet het doelbedrag
  expect(r.regels.doelen.tekst).not.toContain('vrij van');   // de kop staat niet meer in de KPI-regel
  expect(r.regels.groeien.stand).toBe('nog niet');
  expect(r.regels.groeien.tekst).toContain('fundament draagt de inleg: ja');
  expect(r.regels.groeien.tekst).toContain('€0 van €300');
  // de vol-flag met "voor je streefdatum" is weg
  expect(r.voorStreef).toBe(false);
  expect(r.vdFlag).toBe(0);
});
