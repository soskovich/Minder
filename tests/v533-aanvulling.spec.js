/* v533 (aanvulling, uit gebruik op 2 dec):
 * 1. Zien › "<post> nog niet gezien": een tik opent één vraag (Komt later / Al betaald met zoekveld / Gestopt), niet de toevoeg-vorm.
 * 2. Lagen-tegel en -sheet: een tekort bij een laag noemt de oorzaak in één regel (€1.189 · 4 opnames · 1 zonder bron) en een tik toont
 *    de opnames elk met hun bron; een opname zonder bron vraagt "Waar kwam dit uit?". De −€466 bij Beschermen ontstaat uit die opnames.
 * Op de back-up van 2 dec; zonder die back-up skipt elke test.
 *   MINDER_EXPORT_1202=C:/Users/Vincent/Downloads/minder-backup-2026-12-02.json TZ=Europe/Amsterdam npx playwright test tests/v533-aanvulling.spec.js
 */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const PAD = process.env.MINDER_EXPORT_1202 || 'C:/Users/Vincent/Downloads/minder-backup-2026-12-02.json';
const data = () => { try { return JSON.parse(fs.readFileSync(PAD, 'utf8')); } catch (_) { return null; } };
async function laad(page, d) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, '2026-12-02');
  await page.goto('/index.html');
}

test('1a · "nog niet gezien" opent één vraag (komt later / al betaald met zoekveld / gestopt), niet de toevoeg-vorm', async ({ page }) => {
  test.skip(true, 'back-up van 2 dec bestaat niet meer in die stand; gedrag getoetst in v533-gedrag.spec.js · onderhoud 11');
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const out = {};
    go('maand'); window._gripTab = 'zien'; renderMaand();
    const C = gripCyc(); const ng = gripZienOpvaltItems(C).find(x => x.soort === 'nietgezien');
    out.act = ng ? ng.act : null;
    out.opentNietGezien = /^openNietGezien\(/.test(ng ? ng.act : '');
    out.geenToevoeg = !/openVastVerwacht/.test(ng ? ng.act : '');
    // open de vraag
    eval(ng.act.replace(/&#39;|&#x27;/g, "'"));
    const sh = document.getElementById('nietGezien');
    out.sheet = !!sh;
    out.keuzes = sh ? [...sh.querySelectorAll('[data-ngkeuze]')].map(b => b.getAttribute('data-ngkeuze')) : [];
    out.voorgeselecteerd = sh ? [...sh.querySelectorAll('[data-ngkeuze].on,[data-ngkeuze][aria-pressed="true"]')].length : -1;
    // al betaald → zoekveld + kandidaten
    window._ng.stap = 'betaald'; renderNietGezien();
    const sh2 = document.getElementById('nietGezien');
    out.zoekveld = !!sh2.querySelector('[data-ngzoek]');
    out.kandidaten = [...sh2.querySelectorAll('[data-ngkandidaat]')].length;
    // het zoekveld filtert
    window._ng.zoek = 'zzzzzgeenmatch'; renderNietGezien();
    out.naFilter = [...document.querySelectorAll('[data-ngkandidaat]')].length;
    // komt later → datumveld
    window._ng.stap = 'later'; renderNietGezien();
    out.datumveld = !!document.querySelector('[data-nglaterdatum]');
    return out;
  });
  expect(r.opentNietGezien, 'de regel opent openNietGezien').toBe(true);
  expect(r.geenToevoeg, 'niet meer de toevoeg-vorm (openVastVerwacht)').toBe(true);
  expect(r.sheet, 'de vraag-sheet staat er').toBe(true);
  expect(r.keuzes, 'drie keuzes: al betaald, komt later, gestopt (volgorde van v555)').toEqual(['betaald', 'later', 'gestopt']);
  expect(r.voorgeselecteerd, 'niets voorgeselecteerd').toBe(0);
  expect(r.zoekveld, 'Al betaald heeft een zoekveld').toBe(true);
  expect(r.kandidaten, 'er zijn boekingen om uit te kiezen').toBeGreaterThan(0);
  expect(r.naFilter, 'het zoekveld filtert (geen match → leeg)').toBe(0);
  expect(r.datumveld, 'Komt later heeft een datumveld').toBe(true);
});

test('1b · de drie acties passen de verwachte vaste last aan en het signaal verdwijnt', async ({ page }) => {
  test.skip(true, 'back-up van 2 dec bestaat niet meer in die stand; gedrag getoetst in v533-gedrag.spec.js · onderhoud 11');
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const sig = () => { window._gripCyc = null; const C = gripCyc(); return gripZienOpvaltItems(C).some(x => x.soort === 'nietgezien'); };
    const vvKey = () => { const C = gripCyc(); const ng = gripZienOpvaltItems(C).find(x => x.soort === 'nietgezien'); return ng ? ng.key : null; };
    go('maand'); window._gripTab = 'zien'; renderMaand();
    const key = vvKey(), id = key.slice(6);
    const snap = JSON.stringify(SET.vastVerwacht || []);
    const uit = { key, signaalVooraf: sig() };
    // GESTOPT: de post verdwijnt uit vvLijst, signaal weg
    openNietGezien(key, '2026-11-26'); nietGezienGestopt();
    uit.gestopt = { inLijst: vvLijst().some(v => v.id === id), signaal: sig() };
    SET.vastVerwacht = JSON.parse(snap); _dataGen++; try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
    // KOMT LATER: eerste schuift, koppel/nee leeg, signaal weg
    openNietGezien(key, '2026-11-26'); window._ng.stap = 'later'; renderNietGezien();
    document.querySelector('[data-nglaterdatum]').value = '2027-03-15'; nietGezienLater();
    const y = vvLijst().find(v => v.id === id);
    uit.later = { eerste: y ? y.eerste : null, signaal: sig() };
    SET.vastVerwacht = JSON.parse(snap); _dataGen++; try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
    // AL BETAALD: koppel gezet aan een boeking, signaal weg
    openNietGezien(key, '2026-11-26'); window._ng.stap = 'betaald'; renderNietGezien();
    const kand = document.querySelector('[data-ngkandidaat]'); const tid = kand.getAttribute('data-ngkandidaat');
    nietGezienBetaald(tid);
    const z = vvLijst().find(v => v.id === id);
    uit.betaald = { koppel: !!(z && z.koppel && z.koppel.tx), tx: z && z.koppel ? z.koppel.tx : null, signaal: sig() };
    SET.vastVerwacht = JSON.parse(snap); save();
    return uit;
  });
  expect(r.signaalVooraf, 'vooraf staat het "nog niet gezien"-signaal er').toBe(true);
  expect(r.gestopt.inLijst, 'Gestopt haalt de verwachte vaste last weg').toBe(false);
  expect(r.gestopt.signaal, 'na Gestopt is het signaal weg').toBe(false);
  expect(r.later.eerste, 'Komt later zet de eerste datum vooruit').toBe('2027-03-15');
  expect(r.later.signaal, 'na Komt later (toekomst) is het signaal weg').toBe(false);
  expect(r.betaald.koppel, 'Al betaald koppelt een boeking').toBe(true);
  expect(r.betaald.signaal, 'na Al betaald is het signaal weg').toBe(false);
});

test('2a · Beschermen-tekort noemt de oorzaak (€1.189 · opnames · zonder bron), de −€466, en de detail-lijst met herkomst-vraag', async ({ page }) => {
  test.skip(true, 'back-up van 2 dec bestaat niet meer in die stand; gedrag getoetst in v533-gedrag.spec.js · onderhoud 11');
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const out = {};
    const G = lagenGestort(), T = lagenTegelData();
    // de oorzaak-regel
    out.oorzaak = lagenOorzaakRegel(G, 'beschermen');
    // de tekort-cel (−€466) in het Lagen-sheet
    const besch = T.lagen.find(l => l.k === 'beschermen');
    out.tekort = Math.round(besch.tekort); out.stand = besch.stand;
    // plan − (gestort + aanvulling) = tekort
    out.plan = besch.plan; out.gestort = Math.round(besch.gestort); out.voorStort = Math.round(besch.voorStort);
    // de per-laag opnames
    const O = lagenOpnamesVan(G, 'beschermen');
    out.eruit = O.eruit; out.n = O.n; out.zonderBron = O.zonderBron;
    out.bronnen = O.opnames.map(o => o.bron || 'zonder');
    // de sheet-rij draagt de oorzaak met een tik
    go('maand'); openGripLagen();
    const oor = document.querySelector('[data-lagenoorzaak="beschermen"]');
    out.sheetOorzaak = !!oor;
    out.sheetTik = oor ? /openLagenOpnames\('beschermen'\)/.test(oor.getAttribute('onclick')) : false;
    // de detail-lijst: elke opname met bron, de zonder-bron met de herkomst-vraag
    openLagenOpnames('beschermen');
    const det = document.getElementById('lagenOpnames');
    out.detailN = +det.getAttribute('data-lagenopnn');
    out.detailZb = +det.getAttribute('data-lagenopnzb');
    out.metVraag = [...det.querySelectorAll('[data-lagenopn]')].filter(x => x.querySelector('[data-lagenopnbron]')).length;
    out.herkomstOpentBron = (() => { const b = det.querySelector('[data-lagenopnbron]'); return b ? /openOpnameBron\(\)/.test(b.getAttribute('onclick')) : false; })();
    return out;
  });
  expect(r.oorzaak, 'de oorzaak-regel noemt het bedrag, de opnames en de zonder-bron').toBe('€1.189 uit je spaarrekening deze periode · 4 opnames · 1 zonder bron');
  expect(r.stand, 'Beschermen staat op tekort').toBe('tekort');
  expect(r.tekort, 'de −€466 bij Beschermen').toBe(466);
  expect(r.plan, 'plan €905').toBe(905);
  expect(r.voorStort, 'gestort + aanvulling = voorStort €439').toBe(439);
  expect(r.plan - r.voorStort, '€905 − €439 = €466').toBe(r.tekort);
  expect(r.eruit, 'de opnames tellen op tot €1.189').toBeCloseTo(1189.12, 1);
  expect(r.n, 'vier opnames trekken Beschermen omlaag').toBe(4);
  expect(r.zonderBron, 'één opname zonder bron').toBe(1);
  expect(r.bronnen.filter(b => b === 'zonder').length, 'de €826 van 30 nov is zonder bron').toBe(1);
  expect(r.sheetOorzaak, 'de Lagen-sheet-rij draagt de oorzaak').toBe(true);
  expect(r.sheetTik, 'een tik opent de opname-lijst').toBe(true);
  expect(r.detailN, 'de detail-lijst toont vier opnames').toBe(4);
  expect(r.detailZb, 'waarvan één zonder bron').toBe(1);
  expect(r.metVraag, 'de zonder-bron-opname draagt "Waar kwam dit uit?"').toBe(1);
  expect(r.herkomstOpentBron, '"Waar kwam dit uit?" opent de bron-keuze').toBe(true);
});

test('2b · geen bedrag zonder herkomst: de zonder-bron-opname telt in Beschermen tot je een bron kiest', async ({ page }) => {
  test.skip(true, 'back-up van 2 dec bestaat niet meer in die stand; gedrag getoetst in v533-gedrag.spec.js · onderhoud 11');
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const G = lagenGestort();
    const O = lagenOpnamesVan(G, 'beschermen');
    const zb = O.opnames.find(o => !o.bron);
    const out = { zbBedrag: zb ? Math.round(zb.bedrag) : null, eruitVooraf: G.eruitBesch };
    // kies een bron (een doel) voor de zonder-bron-opname → hij telt niet meer bij Beschermen
    const doel = (SET.goals || []).find(g => g && g.id);
    setOpnameBron(zb.id, doel.id);
    _dataGen++; try { runMemoVergeten(); } catch (_) {} window._rekV = null;
    const G2 = lagenGestort(); const O2 = lagenOpnamesVan(G2, 'beschermen');
    out.eruitNa = G2.eruitBesch; out.nNa = O2.n; out.zbNa = O2.zonderBron;
    // terug
    setOpnameBron(zb.id, '');
    return out;
  });
  expect(r.zbBedrag, 'de zonder-bron-opname is de €826 van 30 nov').toBe(826);
  // zolang hij geen bron heeft, telt hij in Beschermen (dat is wat de −€466 maakt)
  expect(r.eruitVooraf, 'vooraf telt de €826 in Beschermen (eruitBesch €1.189)').toBeCloseTo(1189.12, 1);
  // na het kiezen van een doel-bron telt hij niet meer bij Beschermen
  expect(r.eruitNa, 'na een doel-bron zakt eruitBesch met €826 naar €363').toBeCloseTo(363, 0);
  expect(r.nNa, 'nog 3 opnames bij Beschermen').toBe(3);
  expect(r.zbNa, 'geen opname zonder bron meer').toBe(0);
});
