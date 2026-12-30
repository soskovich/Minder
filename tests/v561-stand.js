/* v561: GECONSTRUEERD op tests/v558b-stand.js (periode 24 dec – 24 jan, salaris van 21 dec al binnen), met verzonnen namen en bedragen; niets uit een
   back-up. Alle boekingen van 24 aug (o.zes: 24 jul) t/m 23 dec behalve het salaris zijn vervangen door EXPLICIETE boekingen, zodat elke regel van de marge
   met de hand na te rekenen is (PER hieronder). Elke periode: salaris 5.000, vast 1.120 (Huur Voorbeeld 1.000 en Sportclub Voorbeeld 120, SEPA-incasso), een
   afspraak (opzij 800, reserveringen 200) en een geboekte belegging van 100, dus een inleg van 1.100. o.gemeten: geen bewaarde verdeling, wel boekingen (GEM).
   - sep: "Keuken Voorbeeld" 600 uit het doel Verbouwing (uit je reserves) naast 1.300 uit inkomen;
   - okt: het salaris komt op ma 26 okt en is 7.400, waarvan 2.400 nabetaling (SET.onregelmatig); "Garage Voorbeeld" 250 eenmalig zonder dekking, "Gemeente Voorbeeld" 80 uit een
     reservering, 4.200 uit inkomen;
   - o.een: alleen november als voorbije periode; o.brug: de potjes voor de staaf vaste lasten (zie onder). */
const B = require('./v558b-stand');
const { MAIN, LEEF, BET, SPAAR, RES } = B;
const INLEG = 1100, VAST = 1120;
const PER = {
  '2026-07-24': { salaris: 5000, eenmInk: 0, vast: VAST, uit: 700, eenmalig: 0, inleg: INLEG, marge: 2080, reserves: 0 },
  '2026-08-24': { salaris: 5000, eenmInk: 0, vast: VAST, uit: 900, eenmalig: 0, inleg: INLEG, marge: 1880, reserves: 0 },
  '2026-09-24': { salaris: 5000, eenmInk: 0, vast: VAST, uit: 1300, eenmalig: 0, inleg: INLEG, marge: 1480, reserves: 600 },
  '2026-10-26': { salaris: 5000, eenmInk: 2400, vast: VAST, uit: 4200, eenmalig: 250, inleg: INLEG, marge: -1670, reserves: 80 },
  '2026-11-24': { salaris: 5000, eenmInk: 0, vast: VAST, uit: 1500, eenmalig: 0, inleg: INLEG, marge: 1280, reserves: 0 },
};
async function boot(page, dag, o) {
  o = o || {};
  await B.boot(page, dag || '2026-12-29', Object.assign({ later: null }, o));
  await page.evaluate(({ o, PER, MAIN, LEEF, BET, SPAAR, RES }) => {
    const van = o.een ? '2026-11-24' : o.zes ? '2026-07-24' : '2026-08-24', dg = (t) => String(t.date).slice(0, 10), isSal = (t) => t.acc === MAIN && t.name === 'Werkgever' && t.amount > 0;
    /* een salaris per maand (de stand eronder draagt er in de zomer twee) */
    const gezien = new Set();
    for (let i = TX.length - 1; i >= 0; i--) { const t = TX[i], d = dg(t);
      if (isSal(t)) { if (gezien.has(d) || (o.een && d < van)) TX.splice(i, 1); else gezien.add(d); continue; }
      if ((d <= '2026-12-20' || (d <= '2026-12-23' && catOf(t) !== 'intern')) && (o.een || d >= van)) TX.splice(i, 1); }
    let i = 0; const add = (acc, d, a, n, cat, ds) => { const t = { id: '', date: d, amount: a, acc, name: n, desc: ds || ('BETALING ' + n + ' ' + d + ' ' + (i++)), typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    const inc = (d, a, n, cat) => add(BET, d, a, n, cat, 'SEPA INCASSO ALGEMEEN DOORLOPEND ' + n.toUpperCase() + ' ' + d);
    const plus = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ymdVan(x); };
    SET.budgets = { boodschappen: 900, huur: 1000, sport: 120, uiteten: 200 }; SET.budgetsNext = null; SET.budgetPlan = {}; SET.budgetHist = {}; SET.onregelmatig = {}; SET.uitDoel = {}; SET.uitReservering = {}; SET.eenmaligOk = {}; SET.salVerdelingOud = {};
    SET.goals = [{ id: 'gv561', naam: 'Verbouwing', doel: 3000, gespaard: 1200, besteden: true, streefdatum: '2027-12', allocMode: 'auto' }];
    SET.assets = [{ id: 'fv561', naam: 'Fonds Voorbeeld', waarde: 1000, grow: true, per: 100, soort: 'beleggen' }]; SET.bezitKoppel = {}; SET.bezitRegels = []; SET.periodeKeuze = {}; SET.vastVerwacht = [];
    for (const s of Object.keys(PER)) { if (s < van) continue; const P = PER[s], ym = s.slice(0, 7);
      const sal = TX.find((t) => isSal(t) && dg(t).slice(0, 7) === ym); sal.date = sal.date.slice(0, 8) + (ym === '2026-10' ? '26' : sal.date.slice(8)); sal.amount = P.salaris + P.eenmInk; categorize(sal); if (P.eenmInk) SET.onregelmatig[sal.id] = P.eenmInk;
      inc(plus(s, 7), -1000, 'Huur Voorbeeld', 'huur'); inc(plus(s, 9), -120, 'Sportclub Voorbeeld', 'sport');
      add(LEEF, plus(s, 5), -(P.uit - 200), 'Winkel Voorbeeld ' + ym.slice(5), 'boodschappen'); add(LEEF, plus(s, 12), -200, 'Eetcafe Voorbeeld ' + ym.slice(5), 'uiteten');
      const bl = add(BET, plus(s, 10), -100, 'Fonds Voorbeeld', 'sparen'); SET.bezitKoppel[bl.id] = 'fv561';
      if (ym === '2026-09') { const k = add(BET, plus(s, 6), -600, 'Keuken Voorbeeld', 'overig'); SET.uitDoel[k.id] = { doel: 'gv561', bedrag: 600 }; }
      if (ym === '2026-10') { const g = add(BET, plus(s, 6), -80, 'Gemeente Voorbeeld', 'belasting'); SET.uitReservering[g.id] = 80; const e = add(BET, plus(s, 8), -250, 'Garage Voorbeeld', 'overig'); SET.eenmaligOk[e.id] = { op: plus(s, 9) }; }
      SET.salVerdelingOud[ym] = { op: s, salYM: ym, rek: { [MAIN]: 200, [BET]: 1800, [LEEF]: 1900 }, opzij: 800, reserveringen: 200, salAcc: MAIN, resAcc: RES }; }
    if (o.gemeten) {
      /* september: 700 en 200 via een automatische regel, 50 los; 3 rente en 150 van spaar naar reserveringen tellen niet. november: 400 en 100 */
      add(SPAAR, '2026-09-25', 700, 'Income Sorter', 'intern'); add(RES, '2026-09-25', 200, 'Income Sorter', 'intern'); add(BET, '2026-10-02', -50, 'Eigen overboeking', 'intern'); add(SPAAR, '2026-10-02', 50, 'Eigen overboeking', 'intern');
      add(SPAAR, '2026-10-03', 3, 'Rente Voorbeeld', 'rente'); add(SPAAR, '2026-10-05', -150, 'Eigen overboeking', 'intern'); add(RES, '2026-10-05', 150, 'Eigen overboeking', 'intern');
      add(SPAAR, '2026-11-25', 400, 'Income Sorter', 'intern'); add(RES, '2026-11-25', 100, 'Income Sorter', 'intern');
      SET.salVerdelingOud = {}; SET.salVerdeling = Object.assign({}, SET.salVerdeling, { salYM: '2027-01', start: '2027-01-25', opzij: 628, reserveringen: 400, vorige: { op: '2026-12-25', rek: { [MAIN]: 700 }, opzij: 98, reserveringen: 359 } }); }
    for (const t of TX) if (dg(t) >= '2026-12-21' && t.name === 'Stichting Peaks') OVR[t.id] = 'intern';
    if (o.brug) {
      /* Abonnementen (op vast, potje 100): Krant Oud (55) gestopt, Krant Nieuw (60) loopt sinds 5 dec: een opvolger, dus geen restant.
         Verzekeringen (op vast, potje 90): Polis Oud (80) gestopt, zonder opvolger. Huur (potje 1.540): Opslag Voorbeeld gestopt met EUR 28,40 terug,
         en Woning Voorbeeld als verwachte vaste last van 1.540 vanaf 4 jan. */
      SET.budgets = Object.assign({}, SET.budgets, { abonnement: 100, verzekering: 90, huur: 1540, sport: 122 }); SET.potAard = Object.assign({}, SET.potAard, { abonnement: 'vast', verzekering: 'vast', huur: 'vast' });
      const stop = (n, cat, a, ds) => { let k = ''; for (const d of ds) k = recurKey(inc(d, -a, n, cat)); SET.postStatus = Object.assign({}, SET.postStatus, { [k]: { status: 'gestopt', op: '2026-12-10', laatste: ds[ds.length - 1] } }); return k; };
      stop('Krant Oud', 'abonnement', 55, ['2026-09-28', '2026-10-28', '2026-11-28']); for (const d of ['2026-12-05', '2026-12-26']) inc(d, -60, 'Krant Nieuw', 'abonnement');
      stop('Polis Oud', 'verzekering', 80, ['2026-09-11', '2026-10-11', '2026-11-11']);
      const kh = recurKey(TX.find((t) => t.name === 'Huur Voorbeeld')); SET.postStatus[kh] = { status: 'gestopt', op: '2026-12-10', laatste: '2026-12-01' };
      const ko = stop('Opslag Voorbeeld', 'huur', 70, ['2026-09-10', '2026-10-10', '2026-11-10']); const r = inc('2026-12-26', 28.4, 'Opslag Voorbeeld', 'huur'); SET.fixOvrM = Object.assign({}, SET.fixOvrM, { [ko]: 'fixed', [recurKey(r)]: 'fixed', [recurKey({ name: 'Krant Nieuw', desc: '' })]: 'fixed' });
      SET.vastVerwacht = [{ id: 'wv561', naam: 'Woning Voorbeeld', bedrag: 1540, ritme: 1, eerste: '2027-01-04', acc: BET, cat: 'huur' }]; for (const k of Object.keys(SET.kennis || {})) if (k.startsWith('woning|')) delete SET.kennis[k];
    }
    delete SET.periodeBudgetVast; delete SET.margeVast; SET.maandAfsluiting = {}; try { closeSheet(); } catch (_) {} TX.sort((a, b) => a.date.localeCompare(b.date)); save(); applyOwnAccounts(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null; save();
  }, { o, PER, MAIN, LEEF, BET, SPAAR, RES });
}
/* opnieuw openen met wat er nu in de opslag staat (de stand eronder zet zijn eigen opslag bij elke start, dit script komt daarna) */
async function herlaad(page) { const d = await page.evaluate(() => { save(); return Object.assign({}, localStorage); });
  await page.addInitScript((x) => { if (sessionStorage.getItem('v561her') === x.n) return; sessionStorage.setItem('v561her', x.n); for (const k in x.d) localStorage.setItem(k, x.d[k]); }, { d, n: String(Object.keys(d).length) + '|' + JSON.stringify(d).length });
  await page.reload(); await page.waitForFunction(() => typeof TX !== 'undefined' && TX.length > 0); }
/* gemeten inleg in o.gemeten: 700 + 200 + 50 + 100 beleggen, en 400 + 100 + 100 */
const GEM = { '2026-09-24': 1050, '2026-11-24': 600 };
module.exports = { boot, herlaad, GEM, PER, vers: B.vers, MAIN, LEEF, BET, SPAAR, RES };
