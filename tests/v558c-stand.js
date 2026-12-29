/* v558c: MELDINGEN, GECONSTRUEERD op tests/v553a-stand.js (periode 24 dec – 24 jan, salaris van 21 dec al verdeeld; Reserveringen kreeg EUR 250);
   verzonnen namen en bedragen, niets uit een back-up. De periode is bevestigd en de inleg in Plan van de stand eronder is weg.
   - o.boete: een verwachte vaste last "Boetes cjib" van EUR 50 per maand vanaf 30 dec (dag X); met EUR 50 bij de winkel "Kantoorhandel Voorbeeld"
     (28 dec, jouw eigen regel zet hem in Boodschappen, een categorie met budget), bij "Centraal Justitieel Incassobureau" (31 dec) en bij de
     onbekende "Qwzx Voorbeeld" (31 dec); o.vroeg zet er EUR 50 aan "CJIB" op 26 dec (X-4) bij;
   - o.tel: EUR 68 aan "Odido Netherlands ." op 28 dec in "Telefonie Voorbeeld", een eigen categorie zonder budget;
   - o.actie: een overboek-actie van EUR 407 naar Reserveringen; de overboeking van 21 dec heet Income Sorter en is EUR 309;
     o.verdeling: een bevestigde verdeling voor 25 jan met zoveel naar Reserveringen; o.jan: dat salaris is binnen, met zo'n automatische overboeking;
   - o.toch: twee beleggingen, Peaks Een (EUR 100) en Peaks Twee (op pauze sinds 22 dec), met elk een boeking van EUR 100 op 28 dec (Twee alleen
     bij o.toch = 'pauze'); de inleg Groeien van deze periode staat op 0 bij o.toch = 'over'. */
const S = require('./v553a-stand');
const { MAIN, LEEF, BET, SPAAR, RES } = S;
async function boot(page, dag, o) {
  o = o || {};
  await S.boot(page, dag);
  await page.evaluate(({ dag, o, MAIN, LEEF, BET, RES }) => {
    let i = 0; const add = (acc, d, a, n, cat, ds) => { if (d > dag) return null; const t = { id: '', date: d, amount: a, acc, name: n, desc: (ds || 'BETALING') + ' ' + n + ' ' + (i++), typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    delete SET.planInleg; SET.overboekActie = {};
    if (o.boete) { SET.rules = (SET.rules || []).concat([{ kw: 'KANTOORHANDEL', cat: 'boodschappen' }]);
      add(BET, '2026-12-28', -50, 'Kantoorhandel Voorbeeld'); add(BET, '2026-12-31', -50, 'Centraal Justitieel Incassobureau'); add(BET, '2026-12-31', -50, 'Qwzx Voorbeeld'); if (o.vroeg) add(BET, '2026-12-26', -50, 'CJIB');
      SET.vastVerwacht = [{ id: 'vv558c', naam: 'Boetes cjib', bedrag: 50, ritme: 1, eerste: '2026-12-30', laatste: '', rest: null, cat: 'belasting', acc: BET, schatting: true, op: '2026-12-20' }]; }
    if (o.tel) { const k = eigenCatMaak('Telefonie Voorbeeld', 'vast'); add(BET, '2026-12-28', -68, 'Odido Netherlands .', k); window._telk = k; }
    if (o.actie) { for (const t of TX) if (String(t.date).slice(0, 10) === '2026-12-21' && /RESERVERINGEN/.test(t.desc)) { t.amount = Math.sign(t.amount) * 309; t.name = 'Income Sorter'; }
      SET.overboekActie = { res: { rekening: 'Reserveringen', totaal: 407, op: '2026-12-25', van: 309 } }; }
    if (o.verdeling) { const oud = SET.salVerdeling; SET.salVerdelingOud = { '2026-12': oud };
      SET.salVerdeling = Object.assign({}, oud, { op: '2026-12-29', salYM: '2027-01', start: '2027-01-25', eind: '2027-02-23', rek: { [MAIN]: 0, [BET]: 1474, [LEEF]: 1450 }, opzij: 628, reserveringen: o.verdeling }); }
    if (o.jan) { add(MAIN, '2027-01-25', 6000, 'Werkgever', null, 'SALARIS LOON'); add(MAIN, '2027-01-25', -o.jan, 'Income Sorter', 'intern'); add(RES, '2027-01-25', o.jan, 'Income Sorter', 'intern'); if (o.janLos) { add(MAIN, '2027-01-26', -o.janLos, 'Eigen overboeking', 'intern'); add(RES, '2027-01-26', o.janLos, 'Eigen overboeking', 'intern'); } }
    if (o.toch) { SET.assets = [{ id: 'p1', naam: 'Peaks Een', waarde: 1000, grow: true, per: 100, soort: 'beleggen' }, { id: 'p2', naam: 'Peaks Twee', waarde: 500, grow: true, per: 100, soort: 'beleggen', pauze: { open: true, op: '2026-12-22' } }];
      SET.bezitKoppel = {}; if (o.toch !== 'pauze') { const t = add(BET, '2026-12-28', -100, 'Stichting Voorbeeld Een', 'sparen'); if (t) SET.bezitKoppel[t.id] = 'p1'; }
      if (o.toch !== 'over') { const t = add(BET, '2026-12-28', -100, 'Stichting Voorbeeld Twee', 'sparen'); if (t) SET.bezitKoppel[t.id] = 'p2'; }
      if (o.toch !== 'pauze') periodeKeuzeSchrijf(periodeVan(dag).start, (K) => { K.inleg.groeien = 0; }); }
    periodeBevestigZet('2026-11'); periodeBevestigZet(periodeVan(dag).ym); try { closeSheet(); } catch (_) {}
    TX.sort((a, b) => a.date.localeCompare(b.date)); save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
  }, { dag, o, MAIN, LEEF, BET, RES });
}
module.exports = { boot, vers: S.vers, MAIN, LEEF, BET, SPAAR, RES };
