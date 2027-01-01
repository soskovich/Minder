/* v535b: reparatie vóór push. Op v535-stand (GECONSTRUEERD naar de stand van 2 dec; de echte back-ups van 29 nov en 2 dec staan alleen bij de
   gebruiker, en tests/v532.spec.js en tests/wip/v535-export.spec.js meten daarop met MINDER_EXPORT).
   l: blok 1 draagt alleen correcties uit de staven (van/naar en effect); geen "Ook aan je budget"; geen item uit punt 1 op Kiezen.
   m: elk item uit punt 1 op zijn plek: gegevens op Zien, Vaste lasten gestegen bij de staaf, Na je salaris op Terugblik, de keuze over je
      spaargeld in het Lagen-sheet met het patroon en de bronregel.
   n: "Wat bij jou werkt" telt alleen afgesloten periodes: november (1–23) telt pas na "Ja, afsluiten", met de namen.
   o: oktober heeft één score op elke plek.
   p: Terugblik zonder "Afgehandeld" (dat staat in het Logboek), zonder het blok van een niet afgesloten periode; "Klopte de oorzaak?" alleen
      voor een afgesloten periode.
   q: stilstaand geld: een losse storting met een bestemming is bestemd; zonder bestemming vuurt het signaal wel.
   r: "Buffer laten staan" meet tot je volgende salaris en noemt elke opname.
   v535c s: geen stilstaand geld zolang een opname geen bron heeft of een dubbel-vraag openstaat.
   v535c t: de verhuismarkering is terug te draaien in het bron-sheet; r4: de markering verandert niets aan een venster waar hij niet in valt. */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const S = require('./v535-stand');

const kiezen = (page) => page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('kiezen'); const I = document.getElementById('gripInhoud');
  /* v558 (gemigreerd): wat op Kiezen staat zijn de keuzes (met de ids die erin opgingen, ook achter "nog N"); de correcties staan in de kaart achter hun keuze */
  const lijst = kiesKeuzes(gripCyc()), ids = [...I.querySelectorAll('.card')].map((k) => k.id || '(zonder id)'), t = I.innerText, kies = [...I.querySelectorAll('[data-kies]')].map((e) => e.dataset.kies).concat(lijst.flatMap((x) => [x.id].concat(x.src)));
  openKiesKaart('kiesbudget'); const B = document.getElementById('sheet'); const corr = lijst.map((x) => x.id).filter((x) => x.startsWith('corr:')).map((x) => x.slice(5));
  return { ids, kies, corr, kaart: !!B.querySelector('#kiesKaart #gripBudgetKloppen'),
    rijen: [...B.querySelectorAll('#gripBudgetKloppen [data-budkloprij]')].map((e) => ({ id: e.dataset.budkloprij, staaf: e.dataset.staaf || null, kies: e.hasAttribute('data-kies') })),
    ook: document.querySelectorAll('[data-budklopook]').length, t }; });

for (const dag of ['2026-11-29', '2026-12-02']) test(`l (${dag}): blok 1 is alleen correcties; geen item uit punt 1 staat nog op Kiezen`, async ({ page }) => {
  await S.boot(page, { dag });
  const K = await kiezen(page);
  const G = await page.evaluate(() => (gripBudgetCorrecties() || { correcties: [] }).correcties.map((c) => c.id));
  expect(K.ook).toBe(0); expect(K.t).not.toMatch(/Ook aan je budget/);
  expect(K.rijen.map((r) => r.id)).toEqual(G);   // precies de correcties, in hun volgorde
  for (const r of K.rijen) { expect(r.staaf, r.id).toBeTruthy(); expect(r.kies, r.id).toBe(false); }
  expect(K.kaart).toBe(G.length > 0); expect(K.corr.slice().sort()).toEqual(G.slice().sort()); expect(K.ids).not.toContain('gripBudgetKloppen');
  /* de items van punt 1 (de ids zoals gripCyclus ze maakt): nergens op Kiezen */
  const punt1 = /^(herz:|lo:zonderpot:|lo:lekcat:|lo:uit:|lo:str:|pat:spaargeld$|pat:beleggen$|fundament:|beleg:|vastpost:|vast:gestegen$|inkomen:|salm2:herzien$)/;
  expect(K.kies.filter((id) => punt1.test(id))).toEqual([]);
  /* v551 (deel 2): de kaarten staan in een kaart voor de hele tab (gripKiezenKaart), elk in een dichte rij */
  /* v558: en verder geen kaart; de keuzes en je afspraken staan in die ene kaart, administratie en Al gekozen elders */
  /* v565: de keuze, je afspraken en wat je al koos zijn drie stukken; een kaart met een naam is alleen die van Eerder gekozen */
  expect(K.ids.filter((x) => x !== '(zonder id)').every((x) => ['gripAlGekozen', 'gripKiesLaten'].includes(x))).toBe(true);
});

test('m: elk item uit punt 1 op zijn eigen plek', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const r = await page.evaluate(() => { go('maand'); closeSheet(); const C = gripCyc();
    openGegevensVragen('alle'); const geg = [...document.querySelectorAll('#gegevensSheet [data-gegevenskies]')].map((e) => e.dataset.gegevenskies); closeSheet();   /* v566 */
    gripKiesTab('begrijpen'); const vast = document.getElementById('gripBegWaarom') || document.createElement('div');
    gripKiesTab('terugblik'); const terug = { na: !!document.querySelector('#gripTerugSalaris [data-terugnasalaris]') };
    const lagen = document.createElement('div'); lagen.innerHTML = lagenSpaargeldRegel();
    return { plek: C.plek, geg, gegC: gegevensTelling(C).S.concat(gegevensTelling(C).G).map((x) => x.id) /* v558: met de administratie */, geg0: C.gegevens.map((x) => x.id), vast: !!vast.querySelector('[data-begvastgestegen]'), G3: !!(C.G3 && C.G3.stijg.length), terug, inkNa: C.sym.some((s) => s.id === 'inkomen:na'),
      lagen: lagen.textContent, pat: (gripPatronen().find((p) => p.id === 'spaargeld') || {}).naam || null }; });
  expect(r.geg.sort()).toEqual(r.gegC.sort());
  for (const id of r.geg0) expect(r.geg).toContain(id);
  expect(r.geg.length).toBeGreaterThan(3);
  expect(r.plek['lo:uit:']).toBe('gegevens');
  expect(r.vast).toBe(r.G3);
  expect(r.terug.na).toBe(r.inkNa); expect(r.inkNa, 'invoer: Na je salaris').toBe(true);
  if (r.pat) { expect(r.lagen).toContain(r.pat); expect(r.lagen).toContain('een opname met een doel als bron telt niet'); }
});

test('m2: een nieuwe vaste last (Nikki) staat als feit bij de staaf vaste lasten op Begrijpen, en niet op Kiezen', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const r = await page.evaluate((BET) => {
    for (const d of ['2026-09-03', '2026-10-03', '2026-11-03']) { const t = { id: 'v535bn' + d, date: d, amount: -47, acc: BET, name: 'NIKKI', desc: 'NIKKI incasso', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); }
    SET.fixOvrM = Object.assign({}, SET.fixOvrM || {}); SET.fixOvrM[recurKey(TX[TX.length - 1])] = 'fixed';
    save(); try { runMemoVergeten(); } catch (_) {} go('maand'); closeSheet(); const C = gripCyc();
    gripKiesTab('begrijpen'); const v = document.getElementById('gripBegWaarom');
    const post = v && v.querySelector('[data-begvastpost="NIKKI"]');
    gripKiesTab('kiezen'); const kies = [...document.querySelectorAll('#gripInhoud [data-kies]')].map((e) => e.dataset.kies);
    return { G3: (C.G3 && C.G3.stijg || []).length, plek: C.plek['vastpost:NIKKI'], staaf: !!(v && v.querySelector('[data-begvastgestegen]')), post: post && post.getAttribute('onclick'), kies }; }, S.BET);
  expect(r.G3, 'invoer: een stijging').toBeGreaterThan(0);
  expect(r.plek).toBe('begrijpen');
  expect(r.staaf).toBe(true); expect(r.post).toBe("openVastPostKeuze('NIKKI')");
  expect(r.kies.filter((k) => /^vast/.test(k))).toEqual([]);
});

test('n: "Wat bij jou werkt" verandert niet tot november (1–23) is afgesloten', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const lees = () => page.evaluate(() => { const T = bijJouWerkt(); return { vanzelf: [T.vanzelf.ok, T.vanzelf.n, T.vanzelf.ja, T.vanzelf.nee], regel: [T.regel.ok, T.regel.n, T.regel.ja, T.regel.nee.slice().sort()] }; });
  /* onafhankelijk afgeleid (de stand, tests/v535-stand.js): oktober draagt "Buffer laten staan" (vanzelf) en "Niets meer uit je spaargeld"
     (regel), beide ✗; november (1–23) draagt "Uit eten & café bij spanning: eerst 10 minuten" (regel, €208 tegen een potje van €55: ✗) en
     "Niets meer uit je spaargeld" (alleen een verhuisopname uit Inrichting erna: telt niet mee) */
  const voor = await lees();
  expect(voor).toEqual({ vanzelf: [0, 1, [], ['Buffer laten staan']], regel: [0, 1, [], ['Niets meer uit je spaargeld']] });
  /* een nieuwe uitgave in november verandert niets zolang november niet is afgesloten */
  await page.evaluate(({ BET }) => { const t = { id: 'v535bn1', date: '2026-11-21', amount: -40, acc: BET, name: 'Restaurant Lona', desc: 'BEA Restaurant Lona', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'uiteten'; save(); try { runMemoVergeten(); } catch (_) {} }, { BET: S.BET });
  expect(await lees()).toEqual(voor);
  await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('terugblik'); });
  await page.click('[data-terugafsluit="ja"]');
  const na = await lees();
  expect(na).toEqual({ vanzelf: [0, 1, [], ['Buffer laten staan']], regel: [0, 2, [], ['Niets meer uit je spaargeld', 'Uit eten & café bij spanning: eerst 10 minuten']] });
});

test('o: oktober heeft één score op elke plek', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const r = await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('terugblik');
    const maand = (document.querySelector('[data-teruglog="2026-10"]') || {}).dataset || {}, mee = (document.querySelector('[data-terugmee]') || {}).dataset || {};
    const t = document.getElementById('gripInhoud').innerText; openGripMee(); const sheet = (document.getElementById('gripMeeSheet') || {}).innerText || ''; closeSheet();
    return { maand: maand.eenheidscore, mee: mee.eenheidscore, meeEenheid: mee.terugmeeeenheid, t, sheet }; });
  expect(r.maand).toBe('0/2'); expect(r.mee).toBe('0/2'); expect(r.meeEenheid).toBe('2026-10');
  expect(r.t).not.toMatch(/0,5 van/); expect(r.sheet).not.toMatch(/0,5 van/);
  expect(r.t).toMatch(/Oktober\s*0 van 2 gelukt/); expect(r.t).toMatch(/Mee uit vorige periode: oktober 0 van 2 gelukt/);
});

test('p: Terugblik toont alleen afgesloten; Afgehandeld staat in het Logboek; Klopte de oorzaak? alleen voor een afgesloten periode', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const r = await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('terugblik'); const I = document.getElementById('gripInhoud');
    const nov = terugEenheden().find((u) => u.label && /november/i.test(u.label) && u.periode);
    const t = { a: { van: '2026-11', op: '2026-11-05' }, prev: '2026-11' };
    return { afg: !!I.querySelector('#gripAfgehandeld'), nietAf: /nog niet afgesloten/i.test(I.innerText) || !!I.querySelector('#gripTerugAfgesloten:not([data-terugafgesloten^="2026-10"])') && /nog niet afgesloten/i.test(I.querySelector('#gripTerugAfgesloten').innerText), novKey: nov && nov.key, tcNov: terugCheckAfgesloten(t), tcOkt: terugCheckAfgesloten({ a: { van: '2026-10', op: '2026-10-29' } }),
      logAfg: (() => { go('logboek'); const h = gripAfgehandeldTerugHtml(); return { h: !!h, in: !h || !!document.querySelector('#s-logboek #gripAfgehandeld') }; })() }; });
  expect(r.afg).toBe(false); expect(r.nietAf).toBe(false);
  expect(r.tcNov).toBe(false); expect(r.tcOkt).toBe(true);
  expect(r.logAfg.in).toBe(true);
  await page.evaluate((k) => { terugAfsluitJa(k); }, r.novKey);
  expect(await page.evaluate(() => terugCheckAfgesloten({ a: { van: '2026-11', op: '2026-11-05' }, prev: '2026-11' }))).toBe(true);
});

test('q: stilstaand geld · een losse storting met een bestemming is bestemd, zonder bestemming vuurt het signaal', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-03' });
  const r = await page.evaluate(({ MAIN, SPAAR }) => {
    SET.debts = [{ id: 'lease', naam: 'Auto Lease', type: 'financiallease', start: 20000, rest: 12000, restOp: '2026-11-01', perMaand: 537, rente: 10.5 }];
    const add = (acc, a, n) => { const t = { id: 'v535bq' + acc.slice(-4) + (a < 0 ? 'u' : 'i'), date: '2026-12-03', amount: a, acc, name: n, desc: 'From Main to Instant Savings', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); return t; };
    add(MAIN, -3428, 'Instant Savings'); const st = add(SPAAR, 3428, 'Salarisrekening');
    SET.manualBal[SPAAR] = Math.round((+SET.manualBal[SPAAR] + 3428) * 100) / 100;
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {}
    const rente = () => scoreNotifs({ negeerSnooze: true }).some((x) => String(x.key).startsWith('rente-'));
    const voor = { stil: stilstaandDelen().stil, sig: !!mentalAccountingSignal(), rente: rente() };
    stortingBestemmingZet(st.id, 'iw'); try { runMemoVergeten(); } catch (_) {}
    const D = stilstaandDelen();
    return { voor, na: { stil: D.stil, los: D.los, som: D.som, sig: !!mentalAccountingSignal(), rente: rente() } };
  }, { MAIN: S.MAIN, SPAAR: S.SPAAR });
  expect(r.voor.stil, 'invoer: zonder bestemming staat er geld stil').toBeGreaterThan(50);
  expect(r.voor.sig).toBe(true);
  /* v543 (gemigreerd): de keuze wijst de storting nu ook toe (stortingBestemmingZet -> spaarToeBij), dus hij staat in doelen en niet meer
     als losse aftrek; het gevolg voor stilstaand is hetzelfde (0) en het signaal zwijgt. Wat de keuze niet kon toewijzen zou als los aftrekken. */
  expect(r.na.stil).toBe(0); expect(r.na.los).toBe(0);
  expect(r.na.sig).toBe(false); expect(r.na.rente).toBe(false);
  expect(r.na.som).not.toContain('losse storting met een bestemming');
});

test('r: "Buffer laten staan" meet tot je volgende salaris en noemt elke opname', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const r = await page.evaluate(() => { const a = afsprakenLijst().find((x) => x.id === 'afbuf'); const S = afspraakStand(a); return { status: S.status, feit: S.feit, opn: S.opnames }; });
  expect(r.status).toBe('nietgezien');
  expect(r.opn.map((x) => [x.date, x.bedrag])).toEqual([['2026-11-05', 1620], ['2026-11-10', 1554.8]]);
  expect(r.feit).toBe('2× geld uit je spaargeld na 29 oktober tot je salaris van 24 november: 5 november €1.620, 10 november €1.555');
});

test('r2: de opnames voor de verhuizing (november 1–23, bron noodfonds) breken "Buffer laten staan" niet', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const r = await page.evaluate(({ SPAAR }) => {
    /* een opname van je spaarrekening in november 1–23 met een DOEL als bron is geen verhuiskandidaat (alleen het noodfonds) */
    const d = { id: 'v535bdoel', date: '2026-11-15', amount: -200, acc: SPAAR, name: 'Overboeking', desc: 'Overboeking naar eigen rekening', typ: '', ref: '', src: 'csv', accName: '', refNums: [] };
    categorize(d); TX.push(d); SET.opnameBron = SET.opnameBron || {}; SET.opnameBron[d.id] = { bron: 'iw' }; save(); try { runMemoVergeten(); } catch (_) {}
    const doelOpname = isSpaarOpname(d, new Set(n26SavingsAccounts()), false);
    const kand = verhuisKandidaten().map((t) => [t.date, Math.round(-t.amount * 100) / 100]);
    const zonder = afspraakStand(afsprakenLijst().find((x) => x.id === 'afbuf')).status;
    /* het zaad vuurt alleen bij de salarisbron SKF; de fixture heeft een andere, dus het blijft hier leeg. De vlag van de boot gaat eerst
       weg: bij de boot stonden de bronnen van de fixture er nog niet, dus een zaad zonder SKF-eis had daar per constructie niets gevonden */
    if (SET.kennis425) delete SET.kennis425.verhuis535b; SET.opnameVerhuis = {};
    const zaad = verhuisZaai(), leeg = Object.keys(SET.opnameVerhuis || {}).length;
    opnameVerhuisZet(verhuisKandidaten().map((t) => t.id), 'test'); save(); try { runMemoVergeten(); } catch (_) {}
    const S = afspraakStand(afsprakenLijst().find((x) => x.id === 'afbuf'));
    const T = bijJouWerkt();
    return { doelOpname, kand, zonder, zaad, leeg, status: S.status, feit: S.feit, opn: S.opnames, verhuis: (S.verhuis || []).map((x) => x.date), vanzelf: [T.vanzelf.ok, T.vanzelf.n] }; }, { SPAAR: S.SPAAR });
  expect(r.doelOpname, 'invoer: de opname met een doel als bron is een spaaropname').toBe(true);
  /* onafhankelijk: de stand draagt twee opnames van je spaarrekening in november 1–23, beide met het noodfonds als bron */
  expect(r.kand).toEqual([['2026-11-05', 1620], ['2026-11-10', 1554.8]]);
  expect(r.zonder).toBe('nietgezien');
  expect(r.zaad).toBe(false); expect(r.leeg).toBe(0);
  expect(r.status).toBe('gezien'); expect(r.opn).toEqual([]);
  expect(r.verhuis).toEqual(['2026-11-05', '2026-11-10']);
  expect(r.feit).toBe('geen geld uit je spaargeld nodig na 29 oktober tot je salaris van 24 november · telt niet mee: de verhuizing (5 november €1.620, 10 november €1.555)');
  expect(r.vanzelf).toEqual([1, 1]);
});

test('r3: een andere opname in het venster blijft een breuk, ook naast de verhuizing', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const r = await page.evaluate(() => {
    const L = verhuisKandidaten(); opnameVerhuisZet([L[0].id], 'test'); save(); try { runMemoVergeten(); } catch (_) {}
    const S = afspraakStand(afsprakenLijst().find((x) => x.id === 'afbuf')); return { status: S.status, opn: S.opnames.map((x) => x.date), feit: S.feit }; });
  expect(r.status).toBe('nietgezien'); expect(r.opn).toEqual(['2026-11-10']);
  expect(r.feit).toContain('telt niet mee: de verhuizing (5 november €1.620)');
});

test('s (v535c): geen stilstaand geld zolang een opname geen bron heeft of een dubbel-vraag openstaat', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-03' });
  const r = await page.evaluate(({ MAIN, SPAAR }) => {
    SET.debts = [{ id: 'lease', naam: 'Auto Lease', type: 'financiallease', start: 20000, rest: 12000, restOp: '2026-11-01', perMaand: 537, rente: 10.5 }];
    const ver = () => { save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} };
    const rente = () => scoreNotifs({ negeerSnooze: true }).some((x) => String(x.key).startsWith('rente-'));
    const st = () => { const D = stilstaandDelen(); return { wacht: !!D.wacht, stil: D.stil, reden: D.reden || '', zb: (D.zonderBron || []).map((x) => x.date), sig: !!mentalAccountingSignal(), rente: rente() }; };
    /* A: de stand van 2 dec op het toestel: de opnames van 30 nov en 2 dec staan op het noodfonds en de vraag "kwam dit uit Inrichting?" staat open */
    const twee = opnameLijstPerioden().filter((t) => opnameBronVan(t) === 'iw');
    for (const t of twee) SET.opnameBron[t.id] = { bron: 'noodfonds' }; ver();
    const vragen = opnameDubbelVragen().map((v) => [String(v.t.date), v.doelNaam]), A = st();
    /* B: beide bronnen Inrichting */
    for (const v of opnameDubbelVragen()) opnameDubbelKies(v.id, 'ja'); closeSheet(); ver(); const B = st();
    /* C: een losse storting zonder bestemming: het signaal werkt weer */
    const add = (acc, a, n) => { const t = { id: 'v535cs' + acc.slice(-4) + (a < 0 ? 'u' : 'i'), date: '2026-12-03', amount: a, acc, name: n, desc: 'From Main to Instant Savings', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); return t; };
    add(MAIN, -3428, 'Instant Savings'); add(SPAAR, 3428, 'Salarisrekening'); SET.manualBal[SPAAR] = Math.round((+SET.manualBal[SPAAR] + 3428) * 100) / 100; ver(); const C = st();
    /* D: dezelfde stand, maar de opname van 2 dec heeft geen bron meer */
    const t2 = twee.find((t) => String(t.date) === '2026-12-02'); delete SET.opnameBron[t2.id]; ver(); const D = st();
    return { vragen, A, B, C, D, n: twee.length }; }, { MAIN: S.MAIN, SPAAR: S.SPAAR });
  expect(r.n, 'invoer: twee opnames met Inrichting als bron').toBe(2);
  expect(r.vragen).toEqual([['2026-11-30', 'Inrichting'], ['2026-12-02', 'Inrichting']]);
  expect(r.A.wacht).toBe(true); expect(r.A.stil).toBe(null); expect(r.A.reden).toContain('2 vragen over een dubbele opname'); expect(r.A.sig).toBe(false); expect(r.A.rente).toBe(false);
  expect(r.B.wacht).toBe(false); expect(r.B.stil).toBeLessThanOrEqual(0); expect(r.B.sig).toBe(false); expect(r.B.rente).toBe(false);
  expect(r.C.wacht).toBe(false); expect(r.C.stil, 'invoer: met de storting staat er geld stil').toBeGreaterThan(50); expect(r.C.sig).toBe(true);
  expect(r.D.wacht).toBe(true); expect(r.D.zb).toEqual(['2026-12-02']); expect(r.D.reden).toContain('1 opname heeft nog geen bron'); expect(r.D.sig).toBe(false); expect(r.D.rente).toBe(false);
});

test('t (v535c): de verhuismarkering is terug te draaien in het bron-sheet, en dat staat in een log', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const r = await page.evaluate(() => {
    opnameVerhuisZet(verhuisKandidaten().map((t) => t.id), 'test'); save(); try { runMemoVergeten(); } catch (_) {}
    const status = () => afspraakStand(afsprakenLijst().find((x) => x.id === 'afbuf')).status;
    const voor = status(); openOpnameBron(); const sh = document.getElementById('opnameBron');
    const rijen = [...sh.querySelectorAll('[data-opnverhuis]')].map((e) => [e.dataset.opnverhuis, e.innerText.trim()]);
    const eerste = verhuisKandidaten()[0]; sh.querySelector(`[data-opnverhuis="${eerste.id}"] [data-opnverhuisterug]`).click();
    const na = { status: status(), nog: [...document.querySelectorAll('#opnameBron [data-opnverhuis]')].map((e) => e.dataset.opnverhuis), zaad: (SET.kennis425 || {}).verhuis535b || null };
    const log = (SET.opnameVerhuisLog || []).map((x) => [x.id, x.actie, x.datum, x.bedrag]);
    if (SET.kennis425) delete SET.kennis425.verhuis535b; const opnieuw = verhuisZaai();   // zonder SKF zaait hij niet; de markering komt niet vanzelf terug
    return { voor, rijen, eerste: eerste.id, tweede: verhuisKandidaten()[1].id, na, log, opnieuw, marks: Object.keys(SET.opnameVerhuis || {}) }; });
  expect(r.voor).toBe('gezien');
  expect(r.rijen.map((x) => x[0])).toEqual([r.eerste, r.tweede]);
  for (const x of r.rijen) expect(x[1]).toBe('telt niet mee: verhuizing · terugdraaien');
  expect(r.na.status).toBe('nietgezien'); expect(r.na.nog).toEqual([r.tweede]);
  expect(r.log).toEqual([[r.eerste, 'terug', '2026-11-05', 1620]]);
  expect(r.opnieuw).toBe(false); expect(r.marks).toEqual([r.tweede]);
});

test('r4 (v535c): de verhuismarkering verandert niets aan een venster waar hij niet in valt (de afspraak van 16 okt)', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-02' });
  const r = await page.evaluate(({ SPAAR }) => {
    const b = afsprakenLijst().find((x) => x.id === 'afbuf'), a = Object.assign({}, b, { id: 'afbuf16', op: '2026-10-16', van: '2026-10', tot: '2026-10' });
    SET.afspraken.push(a);
    for (const [d, v] of [['2026-10-17', 300], ['2026-10-21', 100], ['2026-10-23', 100]]) { const t = { id: 'v535cr4' + d, date: d, amount: -v, acc: SPAAR, name: 'Overboeking', desc: 'Overboeking naar eigen rekening', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); }
    save(); try { runMemoVergeten(); } catch (_) {}
    const meet = () => { const S = afspraakStand(SET.afspraken.find((x) => x.id === 'afbuf16')); return { status: S.status, feit: S.feit, opn: S.opnames.map((x) => [x.date, x.bedrag]), verhuis: S.verhuis }; };
    const voor = meet(); opnameVerhuisZet(verhuisKandidaten().map((t) => t.id), 'test'); save(); try { runMemoVergeten(); } catch (_) {}
    return { voor, na: meet(), marks: Object.keys(SET.opnameVerhuis).length }; }, { SPAAR: S.SPAAR });
  expect(r.marks, 'invoer: de verhuisopnames zijn gemarkeerd').toBe(2);
  expect(r.na.status).toBe('nietgezien');
  expect(r.na.opn).toEqual([['2026-10-17', 300], ['2026-10-21', 100], ['2026-10-23', 100]]);
  expect(r.na.verhuis).toEqual([]);
  expect(r.na).toEqual(r.voor);
});
