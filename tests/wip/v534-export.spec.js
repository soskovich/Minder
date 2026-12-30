/* v534 OP JOUW BACK-UP (komt nooit in de repo):
     MINDER_EXPORT=<back-up 2 dec> WIP=1 TZ=Europe/Amsterdam npx playwright test tests/wip/v534-export.spec.js
   Alleen de back-up van 2 dec NA het herstel (_2) is beschikbaar; "voor het herstel" (_1) is daaruit gereconstrueerd (v534-data.js: de
   terugboeking van EUR 86,47 eruit en beide opnames op aanvulling). Extra back-ups (29 nov, 1 dec) voor test e: MINDER_EXPORT_EXTRA met
   paden gescheiden door ':' en elk met zijn dag in de bestandsnaam (jjjj-mm-dd). */
const fs = require('fs');
const { test, expect } = require('../klok');
const { lees, voorHerstel, laad, OPN, INRICHTING } = require('./v534-data');
const SHOT = process.env.SHOT_DIR;
const r2 = (v) => Math.round(v * 100) / 100;
const slot = (page) => page.evaluate(() => { const L = lagenData(); return Object.assign(spaarSlot(L), { nf: +SET.nfToegewezen, ng: L.nietGedekt }); });
/* onafhankelijk uit de ruwe export: het saldo van de spaarrekeningen (manualBal/accmeta van de rekeningen waarop de opnames staan, plus Buffer Rust) */
function ruw(d) { const am = d.accmeta; const spaar = ['100110012859441123', '100110012252714323'];
  const saldo = r2(spaar.reduce((a, k) => a + (+am[k].balance || 0), 0));
  const best = Object.entries(d.set.uitDoel).filter(([, e]) => e.doel === INRICHTING).reduce((a, [, e]) => a + e.bedrag, 0);
  const basis = r2(+d.set.nfToegewezen + +d.set.nfAfgetrokken);   // de toewijzing zonder aanvullingen en verschuivingen
  return { saldo, best: r2(best), basis }; }

test('a: 2 dec voor het herstel: vrij EUR 1.739,55 zichtbaar, de som sluit, twee dubbel-vragen (EUR 826 en EUR 1.000)', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip(); const d = voorHerstel(raw), R = ruw(d);
  await laad(page, d, '2026-12-02');
  const s = await slot(page);
  console.log('a', JSON.stringify(s), JSON.stringify(R));
  expect(s.saldo).toBe(R.saldo); expect(s.saldo).toBe(4102.55);
  expect(s.beschermen).toBe(1103); expect(s.doelen).toBe(1260); expect(s.vrij).toBe(1739.55); expect(s.sluit).toBe(true);
  expect(Math.abs(s.saldo - (s.beschermen + s.doelen + s.vrij + s.nietVerklaard))).toBeLessThan(1);
  const P = await page.evaluate(() => { go('vooruit'); render(); return document.getElementById('planLagenKaart').innerText; });
  expect(P).toMatch(/Spaarrekeningen €4\.102,55 = noodfonds €1\.103 \+ doelen €1\.260 \+ vrij €1\.740/);
  expect(P).toMatch(/€1\.740 vrij · niet aan een laag toegewezen/);
  expect(P).not.toMatch(/op plan Noodfonds/);
  if (SHOT) { await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => document.getElementById('planLagenKaart').scrollIntoView()); await page.waitForTimeout(800); await page.screenshot({ path: SHOT + '/plan-voor.png' }); }
  const K = await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); openKiesKaart('kiesopndub2'); /* v558: administratie */ return { v: [...document.querySelectorAll('#kiesKaart [data-opndubbeldoel]')].map((e) => [e.dataset.opndubbeldoel, +e.dataset.opndubbelbedrag, +e.dataset.opndubbelsom]), t: (document.getElementById('gripOpnDubbelDoel') || {}).innerText || '' }; });
  expect(K.v).toEqual([[OPN.a, 826.12, 739.65], [OPN.b, 1000, 1000]]);
  expect(K.t).toMatch(/€826 van je spaarrekening \(30 nov\), en €740 ging naar 3 bestedingen uit Inrichting woning\. Dit telt nu dubbel\./);
  if (SHOT) { await page.evaluate(() => document.getElementById('gripOpnDubbelDoel').scrollIntoView()); await page.waitForTimeout(800); await page.screenshot({ path: SHOT + '/kiezen-dubbel.png' }); }
});

test('b: 2 dec, "Ja, uit Inrichting" voor beide: noodfonds EUR 2.929, vrij 0, laag Doelen EUR 1.173,55 en het gat van EUR 86 als "niet gedekt"', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip(); const d = voorHerstel(raw), R = ruw(d);
  await laad(page, d, '2026-12-02');
  await page.evaluate(([a, b]) => { opnameDubbelKies(a, 'ja'); opnameDubbelKies(b, 'ja'); }, [OPN.a, OPN.b]);
  const s = await slot(page);
  console.log('b', JSON.stringify(s));
  expect(r2(s.nf)).toBe(r2(R.basis - (93 + 20 + 250 + 36)));   // 2.929,12: alleen de drie aanvullingen van 27 nov en de verschuiving van EUR 36
  expect(s.beschermen).toBe(2929); expect(s.vrij).toBe(0); expect(s.doelen).toBe(1173.55); expect(s.sluit).toBe(true);
  const ng = s.ng.find((x) => x.id === INRICHTING); expect(Math.round(ng.bedrag)).toBe(86); expect(Math.round(ng.niveau)).toBe(1260);
  const P = await page.evaluate(() => { go('vooruit'); render(); return { t: document.getElementById('planLagenKaart').innerText, kop: +document.querySelector('[data-doelenkop]').dataset.doelenkop }; });
  expect(P.kop).toBe(s.doelen);
  expect(P.t).toMatch(/Inrichting woning €1\.260 · €86 niet gedekt door je saldo/);
  expect(P.t).toMatch(/Spaarrekeningen €4\.102,55 = noodfonds €2\.929 \+ doelen €1\.174 \+ vrij €0/);
  if (SHOT) { await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => document.getElementById('planLagenKaart').scrollIntoView()); await page.waitForTimeout(800); await page.screenshot({ path: SHOT + '/plan-na-ja.png' }); }
});

test('c: 2 dec, EUR 826 gesplitst (739,65 Inrichting + 86,47 aanvulling) en EUR 1.000 Inrichting: de som sluit, geen "niet gedekt"', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip(); const d = voorHerstel(raw), R = ruw(d);
  /* onafhankelijk: het Inrichting-deel is wat er met de opname van 30 nov besteed is = alle bestedingen uit Inrichting min Belkasmi */
  expect(r2(R.best - 1000)).toBe(739.65); expect(r2(826.12 - 739.65)).toBe(86.47);
  await laad(page, d, '2026-12-02');
  await page.evaluate(([a, b]) => { opnameDubbelKies(a, 'deels'); opnameDubbelKies(b, 'ja'); }, [OPN.a, OPN.b]);
  const s = await slot(page); const rec = await page.evaluate((a) => SET.opnameBron[a], OPN.a);
  console.log('c', JSON.stringify(s), JSON.stringify(rec));
  expect(rec.delen).toEqual([{ bron: INRICHTING, bedrag: 739.65 }, { bron: 'aanvulling', bedrag: 86.47 }]);
  expect(r2(s.nf)).toBe(r2(R.basis - (93 + 20 + 250 + 36 + 86.47)));   // 2.842,65
  expect(s.nf).toBe(2842.65); expect(s.beschermen).toBe(2843); expect(s.doelen).toBe(1259.55); expect(s.vrij).toBe(0);
  expect(Math.abs(s.saldo - (s.beschermen + s.doelen + s.vrij + s.nietVerklaard))).toBeLessThan(1);
  const h = await page.evaluate(() => { go('vooruit'); render(); return document.getElementById('planLagenKaart').innerHTML; });
  expect(h).not.toMatch(/data-nietgedekt=/);
  if (SHOT) { await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => document.getElementById('planLagenKaart').scrollIntoView()); await page.waitForTimeout(800); await page.screenshot({ path: SHOT + '/plan-na-gesplitst.png' }); }
});

test('e: EIGENSCHAP op elke back-up: de slotregel sluit binnen EUR 1, geen "op plan" bij gestort < 0', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip();
  const sets = [['2 dec (_2)', raw, '2026-12-02'], ['2 dec voor herstel', voorHerstel(raw), '2026-12-02']];
  for (const p of String(process.env.MINDER_EXPORT_EXTRA || '').split(':').filter(Boolean)) { const m = /(\d{4}-\d{2}-\d{2})/.exec(p); sets.push([p, JSON.parse(fs.readFileSync(p, 'utf8')), m ? m[1] : '2026-12-01']); }
  for (const [naam, d, dag] of sets) {
    const pg = await page.context().newPage(); await laad(pg, d, dag);
    const r = await pg.evaluate(() => { const L = lagenData(), S = spaarSlot(L), T = lagenTegelData(); return { S, fout: T.lagen.filter((l) => l.gestort < -0.004 && lagenKpi(l.k, L, T).label === 'op plan').map((l) => l.k) }; });
    console.log('e', naam, JSON.stringify(r));
    expect(Math.abs(r.S.saldo - (r.S.beschermen + r.S.doelen + r.S.vrij + r.S.nietVerklaard)), naam).toBeLessThan(1);
    expect(r.fout, naam).toEqual([]); await pg.close();
  }
});

test('f: 2 dec na herstel: Beschermen geen "op plan" naast een negatief bedrag; Doelen "besteed uit Inrichting", geen -EUR 1.101', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip();
  await laad(page, voorHerstel(raw), '2026-12-02');
  expect(await page.evaluate(() => lagenKpi('beschermen').label)).not.toBe('op plan');
  await page.evaluate(([a, b, i]) => { setOpnameBron(a, i); setOpnameBron(b, i); }, [OPN.a, OPN.b, INRICHTING]);
  const r = await page.evaluate(() => { go('vooruit'); render(); const P = document.getElementById('planLagenKaart').innerText; openGripLagen(); const L = document.querySelector('[data-lagenrij="doelen"]'); return { P, sheet: L.innerText, g: +L.dataset.gestort }; });
  console.log('f', JSON.stringify(r));
  expect(r.P).toMatch(/besteed uit Inrichting woning €1\.740/); expect(r.sheet).toMatch(/besteed uit Inrichting woning €1\.740/);
  expect(r.sheet).not.toMatch(/1\.101/); expect(r.g).toBe(638.53);
});

test('g: Verzorging (of de categorie zonder budget van blok 1) staat een keer op Kiezen', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip();
  await laad(page, raw, '2026-12-02');
  const r = await page.evaluate(() => { const V = maandVooruit(), rij = gripBudgetZonderRij(V), C = gripCyclusLees(); go('maand'); gripKiesTab('kiezen'); const t = document.getElementById('gripInhoud').innerText;
    return { rij, dubbel: rij ? C.kies.filter((x) => gripKiesCat(x) === rij.k).map((x) => x.naam) : [], n: rij ? (t.match(new RegExp(rij.naam.replace(/[&]/g, '.'), 'g')) || []).length : 0 }; });
  console.log('g', JSON.stringify(r));
  expect(r.dubbel).toEqual([]);
});

/* ===== C4/C6: een keuze in blok 2 blijft zichtbaar (ingeklapt) en staat onder "Al gekozen deze periode" ===== */
const blok2 = (page) => page.evaluate(() => { go('maand'); gripKiesTab('terugblik'); /* v558: Je gedrag daarna en Al gekozen staan in Terugblik */ const k = document.querySelector('#gripGedrag [data-gedrag="uiteten"]'), al = document.getElementById('gripAlGekozen');
  return { kaart: k ? k.innerText : null, gekozen: k ? k.dataset.gedraggekozen || null : null, knoppen: k ? k.querySelectorAll('[data-gedragoptie]').length : -1, al: al ? al.innerText : '' }; });
test('C6: de keuze van 2 dec (budget naar EUR 171) is opgeslagen en staat ingeklapt in blok 2 en onder Al gekozen', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip();
  expect(raw.set.budgetsNext.uiteten).toBe(171);
  expect(raw.set.potHerzienLog.some((x) => x.k === 'uiteten' && x.op === '2026-12-02' && x.naar === 171)).toBe(true);
  await laad(page, raw, '2026-12-02');
  const r = await blok2(page); console.log('C6', JSON.stringify(r));
  expect(r.gekozen).toBe('budget'); expect(r.knoppen).toBe(0);
  expect(r.kaart).toMatch(/Gekozen: budget naar €171 · geldt vanaf 24 dec/);
  expect(r.al).toMatch(/Uit eten & café: budget naar €171/);
});
test('C4: kies "budget naar EUR 171", herlaad: de kaart toont de gekozen regel zonder knoppen, Al gekozen noemt hem, en de toast zegt wat "uit het maandbudget" doet', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip(); const d = JSON.parse(JSON.stringify(raw));
  d.set.potHerzienLog = d.set.potHerzienLog.filter((x) => !(x.k === 'uiteten' && x.op === '2026-12-02')); delete d.set.budgetsNext.uiteten;
  await laad(page, d, '2026-12-02');
  const v = await blok2(page); expect(v.knoppen).toBeGreaterThan(0); expect(v.gekozen).toBe(null); const K0 = v.knoppen;
  await page.evaluate(() => { document.querySelector('#gripGedrag [data-gedrag="uiteten"] [data-gedragoptie="budget"]').click(); });
  await page.evaluate(() => { potHerzienKies('a'); }); await page.evaluate(() => { document.querySelector('[data-phbron="maand"], [data-phbron]').click(); });
  const bron = await page.evaluate(() => [...document.querySelectorAll('[data-phbron]')].map((e) => e.dataset.phbron + ':' + e.innerText));
  await page.evaluate(() => { const c = [...document.querySelectorAll('[data-phbron]')].find((e) => /maandbudget/.test(e.innerText)); c.click(); document.querySelector('[data-phbevestig]').click(); });
  const toast = await page.evaluate(() => document.getElementById('toast').innerText); console.log('C4 toast', toast, bron);
  expect(toast).toMatch(/uit het maandbudget: je totale budget gaat €11[67] omhoog, geen ander potje gaat omlaag · geldt vanaf 24 dec/);
  await page.reload();
  const r = await blok2(page); console.log('C4', JSON.stringify(r));
  expect(r.knoppen).toBe(0); expect(r.gekozen).toBe('budget');
  expect(r.kaart).toMatch(/Gekozen: budget naar €171 · geldt vanaf 24 dec/);
  expect(r.al).toMatch(/Uit eten & café: budget naar €171/);
  /* ongedaan maken zet het precies terug */
  await page.evaluate(() => document.querySelector('#gripGedrag [data-gedragongedaan]').click());
  const o = await page.evaluate(() => ({ next: (SET.budgetsNext || {}).uiteten, cur: SET.budgets.uiteten }));
  expect(o.next).toBe(undefined); expect(o.cur).toBe(55);
  expect((await blok2(page)).knoppen).toBe(K0);
});

/* ===== C5: Mee uit vorige periode, de opname-vraag (beantwoord) en Verhouding staan niet meer op Kiezen of Terugblik ===== */
test('C5: op 2 dec staan Mee, de beantwoorde opname-vragen en Verhouding niet op Kiezen of Terugblik, wel op hun nieuwe plek', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip();
  await laad(page, raw, '2026-12-02');
  const r = await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); const kz = document.getElementById('gripInhoud');
    const K = { mee: !!kz.querySelector('#gripMee'), opn: kz.querySelectorAll('#gripOpnDubbel [data-opnkeuze="ja"], #gripOpnDubbel [data-opnkeuze="nee"]').length, verh: !!kz.querySelector('#gripVerhouding'), t: kz.innerText };
    gripKiesTab('terugblik'); const tb = document.getElementById('gripInhoud'); const T = { mee: !!tb.querySelector('#gripMee'), regel: (tb.querySelector('[data-terugmee]') || {}).innerText || '', verh: !!tb.querySelector('#gripVerhouding'), opn: !!tb.querySelector('#gripOpnDubbel') };
    go('logboek'); const lb = !!document.querySelector('#s-logboek #gripVerhouding');
    go('set'); openSetSub('herkenning'); const inst = document.querySelectorAll('#setOpnDubbel [data-opnpaar]').length;
    return { K: { mee: K.mee, opn: K.opn, verh: K.verh, meeTekst: /Mee uit vorige periode/.test(K.t), opnTekst: /Is dit dezelfde opname/.test(K.t) }, T, lb, inst }; });
  console.log('C5', JSON.stringify(r));
  expect(r.K).toEqual({ mee: false, opn: 0, verh: false, meeTekst: false, opnTekst: false });
  expect(r.T.mee).toBe(false); expect(r.T.verh).toBe(false); expect(r.T.opn).toBe(false);
  expect(r.T.regel).toMatch(/^Mee uit vorige periode: /);
  expect(r.lb).toBe(true); expect(r.inst).toBe(7);
  /* een NIEUWE onbeantwoorde vraag blijft op Kiezen */
  const n = await page.evaluate(() => { const K = opnDubbelKandidaten().find((x) => x.keuze); opnDubbelTerug(K.sleutel); go('maand'); gripKiesTab('kiezen'); openKiesKaart('kiesopndub'); /* v558 */ return document.querySelectorAll('#kiesKaart #gripOpnDubbel [data-opnpaar]').length; });
  expect(n).toBe(1);
});

/* ===== C7: een opname met een doel als bron telt niet in "uit je spaargeld" ===== */
test('C7: "Niets meer uit je spaargeld" telt de EUR 1.000 met bron Inrichting niet mee', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip();
  await laad(page, raw, '2026-12-02');
  const r = await page.evaluate(() => { const S = gripSpaarOpnames('2026-12'); go('maand'); gripKiesTab('kiezen'); const t = document.getElementById('gripInhoud').innerText;
    return { uit: S.uitExact, ids: S.uitTx.map((x) => x.id), t: (t.match(/[^\n]*uit je spaarrekening[^\n]*/) || [''])[0], eruit: (t.match(/€[\d.]+ eruit/) || [''])[0] }; });
  console.log('C7', JSON.stringify(r));
  expect(r.ids).not.toContain('tc6f9v_100000'); expect(r.uit).toBe(0);
  expect(r.eruit).not.toBe('€1.000 eruit');
  /* met de bron weer op noodfonds telt hij wel */
  const r2 = await page.evaluate(() => { setOpnameBron('tc6f9v_100000', 'noodfonds'); return gripSpaarOpnames('2026-12').uitExact; });
  expect(r2).toBe(1000);
});

/* ===== C8: overboekingen van je spaarrekening zijn geen salarisverdeling ===== */
test('C8: Betaalrekening "binnen" telt alleen het salaris sinds de storting; Klarna EUR 599 (uit Inrichting) is geen maandlast', async ({ page }) => {
  const raw = lees(); if (!raw) test.skip();
  await laad(page, raw, '2026-12-02');
  const r = await page.evaluate(() => { const OV = overboekVerwacht().find((o) => o.naar === '521200806'); const P = rekVoorstel(); const B = P.rek.find((x) => x.acc === '521200806');
    return { binnen: OV.binnen, laten: B.laten, opzij: P.opzij, klarna: (B.vast || []).filter((x) => /klarna/i.test(x.naam)).map((x) => x.termijn), huur: (B.vast || []).filter((x) => /^huur$/i.test(x.naam)).map((x) => x.termijn) }; });
  console.log('C8', JSON.stringify(r));
  expect(r.binnen).toBe(1500);   // 1.750 afgesproken; de EUR 250 van Buffer Rust (27 nov) en 740 + 1.000 via Main van Instant Savings tellen niet
  expect(r.klarna.every((v) => v < 599)).toBe(true);
  expect(r.laten).toBeLessThan(4350); expect(r.huur).toEqual([1666]);
});
