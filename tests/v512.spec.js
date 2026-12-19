/* v512: de foutenlijst uit de generale repetitie (Bekijk als 23, 24 en 26 nov, data t/m 5 nov), op een eigen tak. Fixture:
   periode-stand op 4 nov (Salarisrekening MAIN met het salaris op de 24e, Betaalrekening BET met Hiltermann op de 12e, Leefgeld LEEF,
   de woning via Tikkie "na mijn salaris", een potje Contant). GECONSTRUEERD, niet gemeten: de bedragen van het toestel staan alleen
   daar. */
const { test, expect } = require('./klok');
const S = require('./periode-stand');
const { MAIN, LEEF, BET } = S;
const DAGEN = ['2026-11-23', '2026-11-24', '2026-11-26'];

const boot = page => S.boot(page, '2026-11-04');
const bekijk = (page, d) => page.evaluate(d => { if (window._voorbeeld) voorbeeldStop(); window._vbVT = null; voorbeeldStart(d); voorbeeldSalarisZet(true); window._gripCyc = null; }, d);
const add = (page, rij) => page.evaluate(rij => { for (const [acc, d, a, n, ds, cat] of rij) { const t = { id: 'v512' + acc.slice(-4) + d + n.replace(/\W/g, '') + Math.round(Math.abs(a) * 100), date: d, amount: a, acc, name: n, desc: ds, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; }
  TX.sort((x, y) => x.date.localeCompare(y.date)); save(); try { buildAccMeta(); } catch (_) {} window._rekV = null; try { runMemoVergeten(); } catch (_) {} }, rij);

/* ===== a. EEN VERWACHTE VASTE LAST IS GEEN POTJE-SIGNAAL ===== */
async function cjib(page) {
  await boot(page);
  await page.evaluate(() => { SET.vastVerwacht = [{ id: 'vvcjib', naam: 'CJIB Boetes', bedrag: 50, ritme: 1, eerste: '2026-11-01', rest: 250, cat: 'belasting', schatting: false, op: '2026-10-20' }];
    SET.budgets = Object.assign({}, SET.budgets, { belasting: 20 });
    /* de afgeronde maanden hadden een ruim potje, zodat alleen de CJIB-boeking van november een signaal kan geven */
    for (const ym of ['2026-08', '2026-09', '2026-10']) SET.budgetHist = Object.assign({}, SET.budgetHist, { [ym]: Object.assign({}, (SET.budgetHist || {})[ym] || {}, { belasting: 1000 }) });
    save(); runMemoVergeten(); });
  await add(page, [[BET, '2026-11-02', -50, 'Boetes cjib', 'SEPA Incasso CJIB Boetes betalingsregeling', 'belasting']]);
}
/* alles wat een potje-signaal over Belasting & boetes zou kunnen dragen: de overschrijding (valtOpSignals), de patronen (insPatronen,
   ook "nieuw deze maand"), het label bij een signaal (gripPatroonInfo) en de symptomen op Grip (gripCyclus), plus de norm zelf */
const signalen = page => page.evaluate(() => { window._gripCyc = null; const m = thisYM();
  const V = (valtOpSignals(m) || []).filter(s => s.potjeId === 'belasting').length;
  const P = insPatronen('alle').filter(p => p.k === 'belasting').map(p => p.soort);
  const L = Object.keys(gripPatroonInfo().lab).filter(k => k === 'belasting').length;
  const C = gripCyclus(); const sym = C.sym.filter(s => s.k === 'belasting').map(s => s.naam);
  const tx = TX.find(t => t.name === 'Boetes cjib');
  return { V, P, L, sym, norm: Math.round(catSpendMap(m).belasting || 0), vast: isFixed(tx), vv: vvBoeking(tx) }; });

test('v512 a: de CJIB-afschrijving bij een verwachte vaste last geeft geen potje-signaal, op 4, 23, 24 en 26 nov', async ({ page }) => {
  await cjib(page);
  /* invoer: de boeking is de kandidaat van de verwachte vaste last (de vraag "Is dit CJIB Boetes?") */
  const kand = await page.evaluate(() => { const t = vvKandidaat(vvLijst()[0]); return t && t.name; });
  expect(kand).toBe('Boetes cjib');
  const leeg = { V: 0, P: [], L: 0, sym: [], norm: 0, vast: true, vv: true };
  expect(await signalen(page), '4 nov').toEqual(leeg);
  for (const d of DAGEN) { await bekijk(page, d); expect(await signalen(page), d).toEqual(leeg); }
});

test('v512 a2: na "Ja, dit is hem" ook geen signaal; na "Nee, iets anders" telt de boeking gewoon in het potje', async ({ page }) => {
  await cjib(page);
  const ja = await page.evaluate(() => { const t = TX.find(x => x.name === 'Boetes cjib'); vvKoppel('vvcjib', t.id, true); runMemoVergeten(); return true; });
  expect(ja).toBe(true);
  expect((await signalen(page)).sym).toEqual([]);
  expect((await signalen(page)).norm).toBe(0);
  await cjib(page);
  await page.evaluate(() => { const t = TX.find(x => x.name === 'Boetes cjib'); vvKoppel('vvcjib', t.id, false); runMemoVergeten(); });
  const nee = await signalen(page);
  /* de tegenproef: zonder de verwachte vaste last is dit wel een potje-signaal, dus de test kan rood worden */
  expect(nee.vast).toBe(false); expect(nee.norm).toBe(50);
  expect(nee.V + nee.P.length + nee.sym.length, 'na Nee is het een gewone uitgave in het potje').toBeGreaterThan(0);
});

/* ===== b. EEN VASTE LAST STAAT IN BUDGET EN VERWACHTING OP DEZELFDE PLEK ===== */
const vastStap = page => page.evaluate(() => { window._gripCyc = null; const V = maandVooruit(), PB = V.PB, B = brugIndeling(V), M = gripMeterBudget();
  const vg = B.groepen.find(g => g.k === 'vast');
  const vp = {}; for (const x of V.vastePotjes) vp[x.k] = x.bud;
  const P = rekVoorstel(), VL = (P.vastCur || P.vast || []).map(x => ({ naam: x.naam, cat: x.cat }));
  return { pbVast: PB.vast.totaal, pbDeel: PB.vast.deel, brugVastB: vg.b, vp, VL, potHuur: (PB.potjes.perDag.huur || 0) + (PB.potjes.perKeer.huur || 0),
    nettoCent: Math.round(M.netto * 100), budget: PB.totaal, vastNaam: V.vastePotjes.map(x => x.k) }; });

test('v512 b: de huur (EUR 300, potje Huur) en de lease staan in budget en verwachting allebei bij vast; het netto blijft gelijk', async ({ page }) => {
  await boot(page);
  /* het netto van d46a6f1 (v511) op dezelfde fixture, in centen, GEMETEN met deze test op die commit */
  const NETTO = { '2026-11-24': -77100, '2026-11-26': -79200 };
  for (const d of ['2026-11-24', '2026-11-26']) { await bekijk(page, d); const r = await vastStap(page);
    /* invoer: de woning (Huur, EUR 300) en de lease (Vervoer) zijn vaste lasten van de periode in een categorie met een potje */
    expect(r.VL.some(x => x.cat === 'huur' && /Cathalina/.test(x.naam)), d).toBe(true);
    expect(r.VL.some(x => x.cat === 'vervoer' && /Hiltermann/.test(x.naam)), d).toBe(true);
    expect(r.pbDeel.huur, d + ': de huur zit in het vaste deel van het budget').toBeGreaterThanOrEqual(300);
    expect(r.potHuur, d + ': geen deel van Huur bij de potjes').toBe(0);
    /* per categorie: het vaste deel van het budget is het budget van de stap vast in de verwachting */
    for (const k of ['huur', 'vervoer']) expect(r.vp[k], d + ' ' + k).toBe(r.pbDeel[k]);
    expect(r.pbDeel.vervoer, d + ': de lease een keer (EUR 537), niet de kalendermaand').toBe(537);
    expect(r.brugVastB, d + ': de stap vast in de brug is het vaste budget').toBe(r.pbVast);
    expect(r.nettoCent, d + ': netto gelijk aan v511').toBe(NETTO[d]); }
});

/* ===== c. EEN KASTELLING-CORRECTIE HOORT BIJ DE MAAND VAN DE OPNAME ===== */
for (const variant of ['eerste telling', 'na een telling op 25 okt']) {
  test(`v512 c (${variant}): opname EUR 500 op 28 okt, telling +EUR 500 op 1 nov: november niet onder nul, oktober blijft, de regel noemt 28 okt`, async ({ page }) => {
    await S.boot(page, '2026-11-01');
    const voor = await page.evaluate(({ LEEF, v }) => {
      if (v) { SET.contantHist = [{ datum: '2026-10-25', stand: 0, op: Date.parse('2026-10-25T12:00'), bron: 'moment2' }]; SET.contant = { stand: 0, datum: '2026-10-25', op: Date.parse('2026-10-25T12:00') }; }
      const t = { id: 'opn28', date: '2026-10-28', amount: -500, acc: LEEF, name: 'Geldmaat', desc: 'GEA, BETAALPAS GELDMAAT ZWANEBLOEM', typ: '', ref: '', src: 'csv', accName: '', refNums: [] };
      categorize(t); TX.push(t); TX.sort((a, b) => a.date.localeCompare(b.date)); save(); buildAccMeta(); runMemoVergeten();
      const okt = contantMaanden(['2026-10', '2026-11'])[0].uitgegeven; const H = verhoudingSalarisData(); const r = H.R.find(x => x.ym === '2026-10');
      return { okt, oktRij: r && r.potjes, oktU: Math.round(uitgegevenStand({ m: '2026-10' }).cent.potjes) }; }, { LEEF, v: variant !== 'eerste telling' });
    expect(voor.okt, 'invoer: oktober telt de opname als uitgegeven').toBe(500);
    await page.evaluate(() => { contantOpslaan(500); runMemoVergeten(); });
    const na = await page.evaluate(() => { const k = TX.find(x => x.src === 'contant'); const CM = contantMaanden(['2026-10', '2026-11']);
      const U = uitgegevenStand({ m: '2026-11' }); const H = verhoudingSalarisData(); const r = H.R.find(x => x.ym === '2026-10');
      go('ins'); const el = document.querySelector('[data-kascorrectie]');
      return { k: k && [k.name, k.amount].join(':'), okt: CM[0].uitgegeven, nov: CM[1].uitgegeven, oktRij: r && r.potjes, oktU: Math.round(uitgegevenStand({ m: '2026-10' }).cent.potjes),
        potjes: U.cent.potjes, corr: U.kasCorrectie && U.kasCorrectie.bedrag, datums: U.kasCorrectie && U.kasCorrectie.datums, regel: el && el.innerText }; });
    expect(na.k, 'invoer: de telling boekt +EUR 500 nog in je zak').toBe('Kastelling · nog in je zak:500');
    expect(na.okt, 'oktober (afgesloten) verandert niet').toBe(voor.okt);
    expect(na.oktRij, 'de rij oktober in Verhouding met je salaris verandert niet').toBe(voor.oktRij);
    expect(na.oktU).toBe(voor.oktU);
    expect(na.nov, 'november gaat niet onder nul').toBeGreaterThanOrEqual(0);
    expect(na.potjes, 'potjes november niet onder nul').toBeGreaterThanOrEqual(0);
    expect(na.corr, 'de correctie is een eigen regel van EUR 500').toBe(500);
    expect(na.datums).toEqual(['2026-10-28']);
    expect(na.regel, 'de regel op Inzichten noemt de opnamedatum').toContain('correctie opname 28 okt');
    /* de overgangsmaand in de tabel (Bekijk als 24 nov): november (1–23) niet onder nul, de correctie staat eronder */
    await bekijk(page, '2026-11-24');
    const tab = await page.evaluate(() => { const H = verhoudingSalarisData(); const r = H.R.find(x => x.U && x.U.korteMaand);
      const div = document.createElement('div'); div.innerHTML = verhoudingSalarisHtml(); const c = div.querySelector('[data-verhoudingcorrectie]');
      return { potjes: r && r.potjes, corr: c && c.textContent }; });
    expect(tab.potjes, 'november (1–23) in de tabel').toBeGreaterThanOrEqual(0);
    expect(tab.corr).toContain('28 okt');
  });
}

/* ===== d. EENMALIG IN KIEZEN OOK OVER DE PERIODEGRENS ===== */
test('v512 d: een eenmalig bedrag van 20 nov staat op 26 nov en 1 dec in de kaart en in Kiezen, of na "klopt, al verdeeld" in geen van beide', async ({ page }) => {
  await boot(page);
  await add(page, [[MAIN, '2026-11-20', 700, 'SKF', 'BONUS SKF NOVEMBER', 'inkomen']]);
  const id = await page.evaluate(() => { const t = TX.find(x => x.name === 'SKF' && x.amount === 700); SET.onregelmatig = Object.assign({}, SET.onregelmatig, { [t.id]: 700 }); save(); runMemoVergeten(); return t.id; });
  const beide = () => page.evaluate(id => { window._gripCyc = null; const div = document.createElement('div'); div.innerHTML = onregKaart();
    const kaart = !!div.querySelector(`[data-onreg="${id}"]`), lijst = onregBinnen().some(b => b.id === id);
    const kies = gripCyclus().kiesAlle.find(x => x.id === 'inkomen:eenmalig:' + id);
    return { kaart, lijst, kies: !!kies, naam: kies && kies.naam }; }, id);
  for (const d of ['2026-11-26', '2026-12-01']) { await bekijk(page, d); const r = await beide();
    expect(r.lijst, d + ': invoer, het bedrag staat in onregBinnen').toBe(true);
    expect(r.kaart, d + ': de kaart').toBe(true);
    expect(r.kies, d + ': Kiezen').toBe(true);
    expect(r.naam, d).toMatch(/^Eenmalig €700 /); }
  await page.evaluate(id => { if (window._voorbeeld) voorbeeldStop(); eenmaligVerdeeldZet(id, true); }, id);
  for (const d of ['2026-11-26', '2026-12-01']) { await bekijk(page, d); const r = await beide();
    expect(r, d + ': na "klopt, al verdeeld" in geen van beide').toEqual({ kaart: false, lijst: false, kies: false, naam: undefined }); }
});

/* ===== e. LABELS VAN EEN AFGESLOTEN MAAND ===== */
test('v512 e: de terugblik op oktober heet op 23, 24 en 26 nov "Spaardoel oktober"; kalendermaand staat in de uitleg', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => { SET.gripOpzij = Object.assign({}, SET.gripOpzij, { '2026-10': { opzij: 2554 } }); save(); runMemoVergeten(); });
  const okt = () => page.evaluate(() => { const P0 = eraEenheidNu(); let T;
    if (P0) { const u = periodeHistorie(P0, 12).find(x => x.ym === '2026-10' && x.soort === 'maand'); T = gripTerugblik('2026-10', u); } else T = gripTerugblik('2026-10');
    const x = T.items.find(i => i.id === 'spaardoel'); return { naam: x.naam, sub: x.sub, uitleg: x.uitleg, era: !!P0 }; });
  const uit = [];
  for (const d of DAGEN) { await bekijk(page, d); uit.push(await okt()); }
  /* invoer: 24 en 26 nov liggen in de era, 23 nov niet (anders kan het label per constructie niet verschillen) */
  expect(uit.map(u => u.era)).toEqual([false, true, true]);
  for (const u of uit) expect(u.naam).toBe('Spaardoel oktober');
  for (const u of uit) { expect(u.uitleg).toContain('kalendermaand'); expect(u.sub).toBe(uit[0].sub); }
});

/* ===== g. BEDRAG MET KOMMA ===== */
test('v512 g: "12,50" en "1.250,00" (en "12.50") in Bestemming, kastelling en potjes geven 12,50 en 1.250,00', async ({ page }) => {
  await boot(page);
  await add(page, [[MAIN, '2026-11-02', 1300, 'SKF', 'BONUS SKF NOVEMBER', 'inkomen']]);
  const r = await page.evaluate(() => { const out = {};
    const t = TX.find(x => x.name === 'SKF' && x.amount === 1300); SET.onregelmatig = Object.assign({}, SET.onregelmatig, { [t.id]: 1300 }); save(); runMemoVergeten();
    /* Bestemming (het eenmalige bedrag): het veld zoals je het intikt */
    onregVeld(t.id, 'sparen', '12,50'); out.best1 = onregState(t.id).delen.sparen;
    onregVeld(t.id, 'sparen', '12.50'); out.best2 = onregState(t.id).delen.sparen;
    onregVeld(t.id, 'sparen', '1.250,00'); out.best3 = onregState(t.id).delen.sparen;
    onregVeld(t.id, 'inhalen', '50'); onregZet(t.id); out.bestOpgeslagen = (SET.onregBestemming || {})[t.id] && SET.onregBestemming[t.id].delen.sparen;
    /* potjes: de budgeteditor (een nieuw potje) en het potje-formulier */
    setCatBudget('cadeaus', '12,50'); out.pot1 = SET.budgets.cadeaus;
    setCatBudget('vakantie', '1.250,00'); out.pot2 = SET.budgets.vakantie;
    potPlanZet('vakantie', thisYM(), numIn('12.50')); out.pot3 = SET.budgets.vakantie;
    /* kastelling */
    contantOpslaan('12,50'); out.kas1 = SET.contant.stand;
    contantOpslaan('1.250,00'); out.kas2 = SET.contant.stand;
    return out; });
  expect(r).toEqual({ best1: 12.5, best2: 12.5, best3: 1250, bestOpgeslagen: 1250, pot1: 12.5, pot2: 1250, pot3: 12.5, kas1: 12.5, kas2: 1250 });
  /* Bestemming voor wat over is (op 23 nov, moment 2) */
  await bekijk(page, '2026-11-23');
  const w = await page.evaluate(() => { const W = watOverPeriode(); if (!W.ok) return null; watOverVeld('sparen', '12,50'); const a = watOverState(W).delen.sparen; watOverVeld('sparen', '1.250,00'); return [a, watOverState(W).delen.sparen]; });
  expect(w, 'invoer: op 23 nov is er een bestemming voor wat over is').not.toBeNull();
  expect(w).toEqual([12.5, 1250]);
});

/* ===== f. SNELHEID VAN GRIP: EEN BEREKENING PER STAND, GEDEELD DOOR DE VIER TABS ===== */
/* v512-grip-getallen.json: alle bedragen en percentages op Grip per tab op 24 en 26 nov, GEMETEN met deze fixture op 9458a86 (punt 1
   t/m 5 en 7 erin, punt 6 nog niet), met een koude render per tab. Punt 2 verandert op deze fixture het vaste deel van Vervoer (de
   lease een keer), dus d46a6f1 zelf is hier geen ijkpunt: punt 6 mag geen enkel getal verschuiven tegen de stand ervoor. */
const IJK = require('./v512-grip-getallen.json');
test('v512 f: een tabwissel rekent geen rekVoorstelRuw en geen gripCyclus, en alle getallen op Grip blijven in centen gelijk', async ({ page }) => {
  await boot(page);
  for (const d of ['2026-11-24', '2026-11-26']) { await bekijk(page, d);
    const r = await page.evaluate(() => { go('maand');
      /* een koude render (zoals na een sync): hooguit een keer rekVoorstelRuw */
      _dataGen++; window._gripCyc = null; window._gripTab = 'zien'; perfReset(); PERF.on = true; renderMaand(); PERF.on = false;
      const koud = { rv: PERF.n.rekVoorstelRuw || 0, gc: PERF.n.gripCyclus || 0 };
      /* v525: de kaarten van de salarisverdeling (de vorm die v525 verandert) staan buiten de telling; de zien-ijk is opnieuw gemeten op
         d8c90b9 met dezelfde uitsluiting (tests/wip-meting, gelijk aan v525), de andere drie tabs zijn ongewijzigd */
      const getallen = () => { const c = document.getElementById('s-maand').cloneNode(true); for (const x of c.querySelectorAll('#salVoorstelKaart,[data-gripkoptekst],[data-salvmelding],[data-salvvolgend],[data-salmoment1],[data-meter="lagen"],[data-meter="fundament"],[data-meter="doelen"],[data-meter="beleggen"],[data-nietgebruikt],[data-meternuverwacht],[data-kies="lagen:res"],[data-kies^="fundament:"]')) x.remove(); document.body.appendChild(c); const t = c.innerText; c.remove(); return t.match(/-?€\s?[\d.]+(,\d+)?|\d+%/g) || []; };
      const tabs = {}, wissel = {};
      for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) { if (t === 'zien') { gripKiesTab('kiezen'); }
        const g0 = _dataGen; perfReset(); PERF.on = true; gripKiesTab(t); PERF.on = false;
        wissel[t] = { rv: PERF.n.rekVoorstelRuw || 0, gc: PERF.n.gripCyclus || 0, dg: _dataGen - g0 }; tabs[t] = getallen(); }
      /* v527: de ijk van 9458a86 is voor Grip niet meer de maat (de vooruitblik kent de vaste lasten die nog komen, de stand staat in Begrijpen);
         wat deze test vasthoudt is dat een tabwissel dezelfde getallen geeft als een koude render van dezelfde tab */
      const koudTabs = {}; for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) { _dataGen++; window._gripCyc = null; window._gripTab = t; renderMaand(); koudTabs[t] = getallen(); }
      return { koud, wissel, tabs, koudTabs }; });
    expect(r.koud.rv, d + ': koud hooguit een keer').toBeLessThanOrEqual(1);
    expect(r.koud.gc, d + ': koud rekent de cyclus').toBe(1);
    for (const t in r.wissel) expect(r.wissel[t], d + ' ' + t + ': een tabwissel rekent niets opnieuw').toEqual({ rv: 0, gc: 0, dg: 0 });
    for (const t in r.tabs) { expect(r.tabs[t], d + ' ' + t + ': dezelfde getallen als koud').toEqual(r.koudTabs[t]); if (JSON.stringify(r.tabs[t]) !== JSON.stringify(IJK[d][t])) console.log('v527', d, t, JSON.stringify({ ijk: IJK[d][t], nu: r.tabs[t] })); } }
  /* de sleutel per naam (recurKey) komt nu uit een memo: hij is per boeking de sleutel van v511 (de naam zonder cijfers, 20 tekens) */
  const fout = await page.evaluate(() => TX.filter(t => recurKey(t) !== (t.name || '').toUpperCase().replace(/[0-9]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20)).length);
  expect(fout).toBe(0);
});
