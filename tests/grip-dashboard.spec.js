/* v340: GRIP ALS KPI-DASHBOARD, MET DE MAAND IN DE TIJD.
   De stand van de gebruiker op 4 oktober 2026 (de fixture van maand-afsluiting.spec.js): EUR 37 in de
   reserveringspot tegen een boete van EUR 299 in november, de buffer boven zijn norm, een doel, en twee
   bezittingen die groeien. Het logboek van september is beantwoord, september is nog niet afgesloten.
   Grip heeft drie blokken (tegels, Deze maand, Komende 3 maanden) en een link naar het logboek; de
   maandafsluiting is een pop-up.
   v387: GRIP IS EEN REGELKRING (meters, tabs, Zien). De tegels, de kaart Deze maand en de link onderaan zijn weg; de
   regels staan in de sheet van de Beleggen-meter, de afspraken op Kiezen en het logboek op Terugblik. Wat deze spec
   over de regels, de vooruitblik, de pop-up en het logboek vasthoudt, blijft; wat alleen over de tegels ging is weg. */
/* v428: Let op bestaat niet meer; de handelingen staan in Kiezen onder Te kiezen (#gripTeKiezen, met data-letop), dus Grip
   opent hier op Kiezen. Alleen de plek is veranderd. */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const { boot, seed, RES, MAIN } = require('./bezit-koppeling.fixture');
const { pinDatum } = require('./vaste-dag');
const { LOG } = require('./grip-stand');

const SETX = (extra) => Object.assign({ budgetMonth: '2026-10', budgets: { boodschappen: 500, huur: 900, abonnement: 30 }, valtOpLog: LOG, maandGelezen: '2026-10-03' }, extra || {});
async function stand(page, extra, o) {
  return boot(page, Object.assign({ dag: '2026-10-04', set: SETX(extra) }, o || {}));
}
/* Een boot die de opslag maar een keer vult, zodat een herlaadbeurt een tweede keer OPENEN is en geen
   nieuwe stand. De klok kan tussendoor naar een andere dag. */
async function bootBlijvend(page, o) {
  await page.route('**/sw.js', (r) => r.abort());
  await pinDatum(page, o.dag);
  await page.addInitScript((d) => { if (!localStorage.getItem('minder_tx')) for (const k in d) localStorage.setItem(k, d[k]); }, seed(o));
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof renderMaand === 'function' && typeof TX !== 'undefined');
}
async function heropen(page, dag) { await pinDatum(page, dag); await page.reload(); await page.waitForFunction(() => typeof TX !== 'undefined' && TX.length > 0); }
const popupOpen = (page) => page.evaluate(() => !!document.getElementById('afsluitSheet') && $('#sheetBg').classList.contains('show'));
const grip = (page) => page.evaluate(() => {
  const s = document.getElementById('s-maand');
  return { tegels: [...s.querySelectorAll('[data-tegel]')].map((e) => ({ key: e.dataset.tegel, kleur: e.dataset.kleur, tekst: e.innerText.replace(/\s+/g, ' ').trim() })),
    blokken: [...s.children].filter((c) => c.id && c.offsetHeight > 0).map((c) => c.id),
    tekst: s.innerText.replace(/\s+/g, ' ') };
});
const OKT = [
  { id: 'o1', date: '2026-10-05', amount: -40, name: 'Albert Heijn', desc: 'BEA, BETAALPAS ALBERT HEIJN' },
  { id: 'o2', date: '2026-10-25', amount: 3000, name: 'Werkgever', desc: 'SALARIS LOON' },
];

test('a. de stand op 4 oktober: de regels en hun status, en de Beleggen-meter wacht op de reserveringen', async ({ page }) => {
  await stand(page);
  await page.evaluate(() => { closeSheet(); go('maand'); gripKiesTab('kiezen'); });
  const st = await page.evaluate(() => { const R = maandMetAfspraak(maandMetAccept(maandRegels())); return Object.fromEntries(R.map((r) => [r.key, r.status])); });
  expect(st).toMatchObject({ dekking: 'let op', buffer: 'ok', doel: 'ok' });
  /* v537: de pot staat bij Reserveren in de tegel Lagen; de buffer in Fundament */
  await page.click('[data-meter="lagen"]');
  expect(await page.locator('[data-lagenrij="reserveren"]').innerText()).toContain('pot €37');
  await page.evaluate(() => closeSheet());
  await page.click('[data-meter="fundament"]');
  expect(await page.locator('[data-fundamentvw="buffer"]').innerText()).toContain('op norm');
});

test('b. meters, tabs en Zien: wat van Grip verdween staat er niet meer', async ({ page }) => {
  await stand(page);
  await page.evaluate(() => { closeSheet(); go('maand'); gripKiesTab('kiezen'); });
  const g = await grip(page);
  /* v551b (ronde 2): op Kiezen (en Terugblik) staan de tegels en het budgetblok in een dichte kopregel (#gripKopRegel), op Zien als blokken */
  expect(g.blokken).toEqual(['gripKopRegel', 'gripTabs', 'gripInhoud', 'gripKoopbalk']);   // v434: de koopknop staat in een vaste balk
  for (const weg of ['Vraagt een beslissing', 'Vraagt aandacht', 'Staat goed', 'Voorwaarden voor beleggen', 'afsluiten', 'Wat je met overschrijdingen deed', 'Er is niets dat vastloopt', 'Vanaf november'])
    expect(g.tekst.toUpperCase()).not.toContain(weg.toUpperCase());
  const ids = await page.evaluate(() => ['afsluitKaart', 'afgeslotenRegel', 'valtOpGrip', 'afsprakenKaart', 'gripTegels', 'gripDezeMaand'].filter((i) => document.querySelector('#s-maand #' + i)));
  expect(ids).toEqual([]);
  await page.evaluate(() => gripKiesTab('terugblik'));
  expect((await grip(page)).tekst).toContain('Logboek ›');
});

/* v387: c (een rode tegel linksboven) is vervallen met de tegels. */

test('d. een regel in de sheet van de Beleggen-meter opent de bestaande sheet met uitleg, afspraak en handeling', async ({ page }) => {
  await stand(page);
  await page.evaluate(() => { closeSheet(); go('maand'); gripKiesTab('kiezen'); });
  await page.waitForTimeout(400);
  await page.click('[data-meter="lagen"]');   // v537: de ingang staat bij Reserveren in de sheet van de tegel Lagen
  await page.click('[data-lagenregel="dekking"]');
  const t = await page.evaluate(() => $('#sheet').innerText.replace(/\s+/g, ' '));
  expect(t).toContain('Dekking reserveringen');
  expect(t).toContain('€131 per maand tot november');
  expect(t).toContain('Ik stort €131 per maand tot november');
  expect(t).toContain('voorwaarden voor beleggen');
});

/* Een vaste last NA vandaag (dag 12) in de drie maanden ervoor: die staat in "vast nog" en mag niet nog
   eens in wat er gemiddeld bijkomt tellen. De huur valt op dag 2 en kan dat per constructie niet laten zien. */
const NETFLIX = ['2026-06', '2026-07', '2026-08', '2026-09'].map((m, i) => ({ id: 'n' + i, date: m + '-12', amount: -15.99, name: 'Netflix', desc: 'SEPA INCASSO NETFLIX INTERNATIONAL' }));
test('e. Deze maand: de vooruitblik met de lopende afspraak, en een tik opent de waterval', async ({ page }) => {
  await stand(page, null, { extraTx: NETFLIX });
  await page.evaluate(() => { closeSheet(); openMaandBeslis('dekking'); afspraakDekkingZet(); go('maand'); gripKiesTab('kiezen'); });
  const r = await page.evaluate(() => { const V = maandVooruit(); gripKiesTab('begrijpen'); const z = document.getElementById('gripGroepKaart').dataset.groepbrug;   // v428: de brug staat in Begrijpen
    gripKiesTab('kiezen'); const kz = document.querySelectorAll('#gripInhoud [data-afspraak]').length; go('logboek'); const k = document.querySelector('#logAfspraken');   // v390: de afspraken staan in het logboek
    return { kz, V: { uit: V.uit, vast: V.vast, rest: V.rest, projectie: V.projectie, band: V.band, budget: V.budget, variabel: V.variabel, huur: V.restCat.huur || 0, ah: V.restCat.boodschappen || 0 }, zien: +z, tekst: k.innerText.replace(/\s+/g, ' '), afspraak: k.querySelectorAll('[data-logafspraak]').length }; });
  expect(r.V.projectie).toBe(r.V.uit + r.V.vast + r.V.rest);
  // de huur is een vaste last en staat al in "vast nog": hij telt niet nog eens mee in wat er gemiddeld bijkomt
  expect(r.V.vast).toBeGreaterThanOrEqual(900);
  expect(r.V.huur).toBe(0);
  // invoermeting: Netflix is een herkende vaste last van na vandaag, en telt niet mee in wat er bijkomt
  const nf = await page.evaluate(() => ({ vast: TX.filter((t) => t.name === 'Netflix').every((t) => isFixed(t)), rest: maandVooruit().restCat.abonnement || 0, dag: daysElapsed(thisYM()).elapsed }));
  expect(nf.vast).toBe(true);
  expect(nf.dag).toBeLessThan(12);
  expect(nf.rest).toBe(0);
  // en de boodschappen na dag 4 (300 op dag 5 in elke maand) wel
  expect(r.V.ah).toBe(300);
  expect(r.V.band.min).toBeLessThanOrEqual(r.V.projectie);
  expect(r.V.band.max).toBeGreaterThanOrEqual(r.V.projectie);
  expect(r.V.band.maanden).toEqual(['2026-07', '2026-08', '2026-09']);
  // v349: de kaart draagt de uitkomst met het verschil met je budget, en de bridge eronder (deze-maand-bridge.spec.js)
  // v354: de kaart draagt het stuurgetal, variabel tegen je potjes; de totale uitkomst staat in de sheet
  // v357: de kop is weer de uitkomst tegen het budget, en de bridge loopt van het budget naar die uitkomst
  expect(r.zien).toBe(r.V.projectie);   // v387: Zien draagt de uitkomst; v428: de groepbrug in Begrijpen
  expect(r.tekst).toContain('€131 per maand naar je reserveringen tot november');
  expect(r.afspraak).toBe(1);
  expect(r.kz).toBe(0);
  await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); });
  await page.evaluate(() => openGripVooruit());
  // v352: de sheet draagt geen tweede bridge meer, alleen de band als regel (grip-deze-maand-sheet.spec.js)
  const w = await page.evaluate(() => { const g = document.getElementById('gripVooruit');
    return { stappen: g.querySelectorAll('[data-vstap],[data-brugstap]').length, proj: +g.dataset.projectie, band: g.querySelector('[data-bandregel]').innerText }; });
  expect(w.stappen).toBe(0);
  expect(w.proj).toBe(r.V.projectie);
  expect(w.band).toContain(`€${r.V.projectie.toLocaleString('nl-NL')}`);
});

test('f. zonder drie afgeronde maanden geen vooruitblik, en dat staat er', async ({ page }) => {
  await stand(page);
  await page.evaluate(() => { TX = TX.filter((t) => t.date >= '2026-08-01'); save(); closeSheet(); go('maand'); gripKiesTab('begrijpen'); });   // v428: de brug staat in Begrijpen
  const r = await page.evaluate(() => ({ V: maandVooruit().onbekend, t: document.getElementById('gripInhoud').innerText.replace(/\s+/g, ' ') }));
  expect(r.V).toBe(true);
  expect(r.t).toContain('laatste 3 afgeronde maanden');
  expect(r.t).not.toContain('Komt uit rond');
});

/* v365: de tijdlijn is vervallen. Wat hij droeg staat er nog: de boete in de lijst reserveringen (de tegel op Grip)
   en het potje dat stopt in de lijst potjes van volgende maand (de voetlink van de lijst van deze maand). */
test('g. zonder tijdlijn staan de boete en het potje dat stopt nog in hun eigen lijst', async ({ page }) => {
  await stand(page, { budgetsNext: { abonnement: 0 } });
  await page.evaluate(() => { closeSheet(); go('maand'); gripKiesTab('kiezen'); });
  expect(await page.locator('#gripTijdlijn').count()).toBe(0);
  await page.evaluate(() => openReserveringen());
  expect(await page.locator('#sheet').innerText()).toMatch(/Boetes cjib/i);
  await page.evaluate(() => { closeSheet(); openPotjesVerdeling(thisYM(), 'next'); });
  expect(await page.locator('#sheet').innerText()).toMatch(/Abonnementen[\s\S]*stopt/);
});

test('h. de pop-up verschijnt op 1 november, niet opnieuw na Later op dezelfde dag, wel de dag erna', async ({ page }) => {
  await bootBlijvend(page, { dag: '2026-10-20', set: SETX({ maandGelezen: '2026-10-20', afsluitPopup: { maand: '2026-09', dag: '2026-10-20' }, maandAfsluiting: { '2026-09': { op: '2026-10-04', punten: [], afspraken: [], open: [] } } }), extraTx: OKT });
  expect(await popupOpen(page)).toBe(false);                 // september is afgesloten
  await heropen(page, '2026-11-01');
  expect(await popupOpen(page)).toBe(true);
  expect(await page.evaluate(() => document.getElementById('afsluitSheet').dataset.maand)).toBe('2026-10');
  const tegels = await page.$$eval('[data-afsluittegel]', (L) => L.map((e) => e.dataset.afsluittegel));
  expect(tegels).toEqual(['boven', 'antwoord', 'totaal']);
  await page.click('[data-afsluitlater]');
  expect(await popupOpen(page)).toBe(false);
  await heropen(page, '2026-11-01');
  expect(await popupOpen(page)).toBe(false);
  await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); });
  expect(await popupOpen(page)).toBe(false);
  await heropen(page, '2026-11-02');
  expect(await popupOpen(page)).toBe(true);
});

test('i. na afsluiten verschijnt de pop-up nooit meer voor oktober, en oktober staat in het logboek', async ({ page }) => {
  await bootBlijvend(page, { dag: '2026-11-01', set: SETX({ maandGelezen: '2026-10-20', maandAfsluiting: { '2026-09': { op: '2026-10-04', punten: [], afspraken: [], open: [] } } }), extraTx: OKT });
  expect(await popupOpen(page)).toBe(true);
  await page.evaluate(() => maandAfsluiten('2026-10', true));
  expect(await popupOpen(page)).toBe(false);
  for (const dag of ['2026-11-01', '2026-11-02', '2026-11-29']) {
    await heropen(page, dag);
    expect(await popupOpen(page)).toBe(false);
    // ook geen stille poging: de sheet zou zichzelf sluiten, dus wat telt is dat er niets wordt geschreven
    expect(await page.evaluate(() => SET.afsluitPopup.dag)).toBe('2026-11-01');
    await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); });
    expect(await popupOpen(page)).toBe(false);
  }
  await page.evaluate(() => go('logboek'));
  const l = await page.evaluate(() => ({ maanden: [...document.querySelectorAll('[data-logmaand]')].map((e) => e.dataset.logmaand), open: !!document.querySelector('[data-logopen]') }));
  expect(l.maanden).toEqual(['2026-08', '2026-09', '2026-10']);
  expect(l.open).toBe(false);
});

test('j. de eerste keer dat Grip ooit opent geeft geen pop-up, ook niet bij een tweede bezoek die dag', async ({ page }) => {
  await stand(page, { maandGelezen: undefined });
  expect(await popupOpen(page)).toBe(false);
  await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); });
  expect(await popupOpen(page)).toBe(false);
  await page.evaluate(() => { go('dash'); go('maand'); gripKiesTab('kiezen'); });
  expect(await popupOpen(page)).toBe(false);
  expect(await page.evaluate(() => SET.afsluitPopup.dag)).toBe('2026-10-04');
});

test('k. het logboek: de open maand als regel, en eerdere maanden tegen de huidige potjes', async ({ page }) => {
  await stand(page);
  await page.evaluate(() => { closeSheet(); go('logboek'); });
  const l = await page.evaluate(() => ({ open: (document.querySelector('[data-logopen]') || {}).dataset, maanden: [...document.querySelectorAll('[data-logmaand]')].map((e) => [e.dataset.logmaand, e.innerText.replace(/\s+/g, ' ')]) }));
  expect(l.open.logopen).toBe('2026-09');
  expect(l.maanden.map((m) => m[0])).toEqual(['2026-06', '2026-07', '2026-08']);
  for (const m of l.maanden) expect(m[1]).toContain('tegen huidige potjes');
  await page.evaluate(() => openLogMaand('2026-08'));
  const s = await page.evaluate(() => document.getElementById('logMaand').innerText);
  expect(s).toContain('niet bewaard');
});

/* v387: l (de hoogte van de tegels en de kaart Deze maand) is vervallen met die blokken; dat Grip op 390x844 boven de
   menubalk past staat in grip-kring.spec.js. */

/* De handelingen. Uit eten heeft een potje van 150; in juli, augustus en september ging er na dag 4
   telkens 80 heen, en in oktober is er op dag 2 al 100 uit. Op tempo eindigt het dus op 180. */
const UIT = [
  ...['2026-07', '2026-08', '2026-09'].map((m, i) => ({ id: 'u' + i, date: m + '-20', amount: -80, name: 'Restaurant Lona', desc: 'BEA, BETAALPAS RESTAURANT LONA' })),
  { id: 'u9', date: '2026-10-02', amount: -100, name: 'Restaurant Lona', desc: 'BEA, BETAALPAS RESTAURANT LONA' },
];
const UITSET = { budgets: { boodschappen: 500, huur: 900, abonnement: 30, uiteten: 150 } };

test('m. wat je deze maand kunt doen: een grens met zijn effect in euro, en de som onderaan', async ({ page }) => {
  await stand(page, UITSET, { extraTx: UIT });
  await page.evaluate(() => { closeSheet(); go('maand'); gripKiesTab('kiezen'); });
  const V = await page.evaluate(() => { const V = maandVooruit(); return { h: V.handelingen, voor: V.voor.map((x) => x.k), proj: V.projectie, met: V.metGrenzen, p: V.potjes.find((x) => x.k === 'uiteten') }; });
  expect(V.p).toMatchObject({ uit: 100, rest: 80, eind: 180, bud: 150 });
  expect(V.voor).toEqual(['uiteten']);
  expect(V.h).toEqual([expect.objectContaining({ k: 'uiteten', grens: 50, effect: 30 })]);
  expect(V.met).toBe(V.proj - 30);
  const kaart = await page.evaluate(() => { gripKiesTab('begrijpen'); return dezeMaandZin(dezeMaandBrug(maandVooruit())) + ' ' + document.getElementById('gripInhoud').innerText.replace(/\s+/g, ' '); });
  /* v367: Uit eten eindigt EUR 30 boven een potje van EUR 150 (20 procent) en is geen uitschieter, dus de zin noemt hem
     niet; de handeling staat wel in de sheet. v387: de zin staat op Begrijpen, de bridge op Zien. */
  expect(kaart).toContain('Geen potje komt ver boven zijn bedrag uit');
  expect(kaart).not.toContain('loopt voor');
  // v349: de som met de grenzen staat in de sheet en niet meer op de kaart
  expect(kaart).not.toContain('Met een grens');
  await page.evaluate(() => openGripVooruit());
  const w = await page.evaluate(() => ({ t: document.getElementById('gripVooruit').innerText.replace(/\s+/g, ' ') }));
  expect(w.t).toContain('Uit eten & café: nog €50 tot 31 oktober −€30');
  expect(w.t).toContain('Grens op €50');
  expect(w.t).toContain(`Met deze grens rond €${(V.proj - 30).toLocaleString('nl-NL')}`);
});

test('n. een grens zet niets vanzelf: openen schrijft niets, bevestigen maakt een afspraak onder Deze maand', async ({ page }) => {
  await stand(page, UITSET, { extraTx: UIT });
  await page.evaluate(() => { closeSheet(); go('maand'); gripKiesTab('kiezen'); openGripVooruit(); });
  const voor = await page.evaluate(() => JSON.stringify(SET));
  await page.evaluate(() => openGrensRest('uiteten'));
  expect(await page.evaluate(() => JSON.stringify(SET))).toBe(voor);
  await page.click('#grensRest .btn');
  const a = await page.evaluate(() => afsprakenLopend().find((x) => x.soort === 'grens'));
  expect(a).toMatchObject({ cat: 'uiteten', bedrag: 150, van: '2026-10', tot: '2026-10' });
  const st = await page.evaluate((id) => afspraakStand(afsprakenLijst().find((x) => x.id === id)), a.id);
  expect(st.status).toBe('loopt');
  expect(a.wat).toBe('Grens Uit eten & café: nog €50 tot 31 oktober');   // v390: de afspraak zelf; ze staat in het logboek
  expect(await page.evaluate(() => { closeSheet(); go('logboek'); return document.getElementById('logAfspraken').innerText; })).toContain('Uit eten');
});

test('o. een signaal zonder eigen tegel wordt een regel onder Let op, en die opent de kaart die er was', async ({ page }) => {
  await stand(page, UITSET, { extraTx: [...UIT, { id: 'u10', date: '2026-10-03', amount: -90, name: 'Restaurant Lona', desc: 'BEA, BETAALPAS RESTAURANT LONA' }] });
  await page.evaluate(() => { closeSheet(); go('maand'); oorzaakKies('pat:pot:uiteten', 'gevoel'); oorzaakBevestig('pat:pot:uiteten'); gripKiesTab('kiezen'); });   // v429/v430: de gedragskeuzes staan er met een oorzaak
  /* v388: het potje is een signaal van het patroon "Uit eten & café boven je potje" in Begrijpen, en staat daarom niet
     meer onder Let op (verplaatsen is geen kopiëren); een tik op het signaal opent dezelfde kaart. */
  /* v408: wel een VERWIJZING naar dat patroon ("Uit eten & café · zit in patroon n ›"), zonder eigen handeling */
  /* v428: de verwijzing naar het patroon is een feit (Signalen op Zien); in Kiezen staan het patroon en de handeling van het potje */
  const L = await page.evaluate(() => ({ letop: [...document.querySelectorAll('#gripInhoud [data-letop]')].map((e) => e.dataset.letop),
    kies: [...document.querySelectorAll('#gripInhoud [data-kies]')].map((e) => e.dataset.kies), sym: gripCyc().sym.map((x) => x.id) }));
  expect(L.letop).not.toContain('patroon');
  expect(L.kies).toContain('pat:pot:uiteten');
  expect(L.kies.some((k) => k.startsWith('sig:'))).toBe(true);
  expect(L.sym).toContain('pat:pot:uiteten');
  expect(await page.evaluate(() => gripPatronen().map((p) => p.id))).toContain('pot:uiteten');
  await page.evaluate(() => openGripLetOp('sig', valtOpSignals(thisYM())[0].id));
  const t = await page.evaluate(() => document.getElementById('gripLetOpSheet').innerText);
  expect(t).toContain('Zo laten');
  // een keuze in de kaart laat het signaal vallen, en dan sluit de sheet
  await page.evaluate(() => valtOpZoLaten(valtOpSignals(thisYM())[0] ? valtOpSignals(thisYM())[0].id : Object.keys(SET.valtOpLog).find((k) => k.startsWith('2026-10'))));
  expect(await page.evaluate(() => !!document.getElementById('gripLetOpSheet') && $('#sheetBg').classList.contains('show'))).toBe(false);
  expect(await page.evaluate(() => !!document.getElementById('gripLetOp'))).toBe(false);
});

test('p. zonder Let op-signaal staat er geen Let op', async ({ page }) => {
  await stand(page);
  await page.evaluate(() => { closeSheet(); go('maand'); gripKiesTab('kiezen'); });
  expect(await page.evaluate(() => !!document.getElementById('gripLetOp'))).toBe(false);
});

test('q. een voorwaarde die niet te beoordelen is: de Beleggen-meter telt hem niet in de noemer en zegt onbekend', async ({ page }) => {
  await stand(page, { reserveringen: [] });
  await page.evaluate(() => { closeSheet(); go('maand'); gripKiesTab('kiezen'); });
  /* v537: de tegel Fundament is de buffer; reserveringen staan er niet in (ook niet als onbekend). beleggenKlaar() buiten Grip blijft onvolledig */
  const r = await page.evaluate(() => { const B = beleggenKlaar(maandRegels()); const F = fundamentData();
    return { volledig: B.volledig, n: F.n, keys: F.vw.map((v) => v.key), ring: document.querySelector('[data-meter="fundament"] .gm-ring').innerText.trim() }; });
  expect(r.volledig).toBe(false);
  expect(r.keys).toEqual(['buffer']);
  expect(r.n).toBe(1);
  expect(r.ring).toMatch(/^[\d,]+ van [\d,]+$/);
});

/* De band gaat alleen over het deel van de maand dat nog moet komen: per afgeronde maand de uitgaven na
   dezelfde dag, en daarvan het laagste en het hoogste. Hij wordt dus smaller naarmate de maand vordert,
   en is op de laatste dag nul. De fixture verschilt per maand op dag 10 en op dag 28, zodat de breedte
   op dag 4 en op dag 25 een andere is. */
const BAND = [['2026-07', -50, -100], ['2026-08', -150, -100], ['2026-09', -100, -300]].flatMap(([m, a, b], i) => [
  { id: 'bd' + i + 'a', date: m + '-10', amount: a, name: 'Restaurant Lona', desc: 'BEA, BETAALPAS RESTAURANT LONA' },
  { id: 'bd' + i + 'b', date: m + '-28', amount: b, name: 'Restaurant Lona', desc: 'BEA, BETAALPAS RESTAURANT LONA' }]);
for (const [dag, breed] of [['2026-10-04', 250], ['2026-10-25', 200], ['2026-10-31', 0]]) {
  test(`r. de band op ${dag} is ${breed} breed: alleen het deel van de maand dat nog komt`, async ({ page }) => {
    await stand(page, UITSET, { extraTx: BAND, dag });
    const V = await page.evaluate(() => { const V = maandVooruit(); return { min: V.band.min, max: V.band.max, el: V.el, dim: V.dim, rest: V.rest }; });
    expect(V.max - V.min).toBe(breed);
    if (breed === 0) { expect(V.el).toBe(V.dim); expect(V.rest).toBe(0); }
  });
}

/* Let op toont hooguit twee regels, de belangrijkste eerst, met daaronder "nog N ›" naar de rest. */
const DRIE = [
  ...UIT,
  { id: 'u10', date: '2026-10-03', amount: -90, name: 'Restaurant Lona', desc: 'BEA, BETAALPAS RESTAURANT LONA' },
  { id: 'z1', date: '2026-10-02', amount: -140, name: 'Zalando', desc: 'BEA, BETAALPAS ZALANDO' },
  { id: 'g1', date: '2026-10-03', amount: -100, name: 'Geldmaat', desc: 'GEA, BETAALPAS GELDMAAT KOESTRAAT' },
];
/* v428: Let op is geen kaart meer en heeft geen maximum ("nog N ›" en openGripLetOpLijst zijn vervallen); test s is daarmee
   vervallen. De volgorde van gripLetOpItems() blijft (test t), en Te kiezen toont alles (grip-v406.spec.js). */
test('t. een tekort gaat voor een let op, en daarbinnen houdt Let op de bestaande volgorde', async ({ page }) => {
  await stand(page);
  /* geconstrueerd: een structureel signaal op tekort naast twee potjes op let op. Op deze stand staat er
     geen; wat de test vasthoudt is de sortering en niet hoe vaak dit voorkomt. */
  const L = await page.evaluate(() => gripLetOpItems([{ structureel: true, key: 'overstreak', naam: 'Maanden boven je grens', status: 'tekort' }],
    [{ id: 'a', naam: 'A', over: 90 }, { id: 'b', naam: 'B', over: 40 }], []).map((x) => x.soort + ':' + (x.key || '')));
  /* v406: eerst wat je kunt doen (een potje boven zijn grens draagt een handeling, groep a, grootste bedrag eerst), dan
     de rest op status en de bestaande rang */
  expect(L).toEqual(['sig:a', 'sig:b', 'str:overstreak']);
  const L2 = await page.evaluate(() => gripLetOpItems([{ structureel: true, key: 'rente-x', naam: 'Rente', status: 'let op' }],
    [{ id: 'a', naam: 'A', over: 90 }], []).map((x) => x.soort));
  expect(L2).toEqual(['sig', 'str']);
  // het geval dat de sortering onderscheidt: een let op dat in de lijst VOOR een tekort komt
  const L3 = await page.evaluate(() => gripLetOpItems([{ structureel: true, key: 'rente-x', naam: 'Rente', status: 'let op' },
    { structureel: true, key: 'overstreak', naam: 'Maanden boven je grens', status: 'tekort' }], [], []).map((x) => x.key));
  expect(L3).toEqual(['overstreak', 'rente-x']);
});
