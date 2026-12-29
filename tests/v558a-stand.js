/* v558a: DE STAND VAN 29 DEC NA EEN VROEG SALARIS, GECONSTRUEERD (verzonnen bedragen; niets uit een back-up). Op tests/v553a-stand.js (salaris
   EUR 6.000 op 21 dec, op die dag al over: Betaalrekening 4.000, Leefgeld 1.500, Reserveringen 250, spaarrekening 90) komen:
   - de afspraak van 25 dec voor DIT salaris (salYM 2026-12): precies die vier bedragen, blijft staan 860; de periode is bevestigd (o.bevestigd);
   - o.januari: 'los' = de vorm van voor v558a (de nieuwste afspraak is voor 25 jan, de vorige staat zonder salYM in vorige).
   Voor deel b (o.sorter): de overboeking naar Reserveringen heet Income Sorter en is EUR 309; Reserveringen kreeg in november niets. */
const S = require('./v553a-stand');
const { AL, MAIN, LEEF, BET, SPAAR, RES } = S;
const JAN = { bet: 1200, leef: 1100, opzij: 600, res: 700 };
async function boot(page, dag, o) {
  o = Object.assign({ bevestigd: true }, o || {});
  await S.boot(page, dag, o);
  await page.evaluate(({ o, AL, JAN, MAIN, LEEF, BET, RES }) => {
    const dec = { op: '2026-12-25', rek: { [MAIN]: 860, [BET]: AL.bet, [LEEF]: AL.leef }, opzij: AL.spaar, reserveringen: AL.res };
    SET.salVerdeling = Object.assign({}, SET.salVerdeling, dec, { salYM: '2026-12', start: '2026-12-21', eind: '2027-01-24' });
    if (o.januari === 'los') SET.salVerdeling = Object.assign({}, SET.salVerdeling, { op: '2026-12-29', salYM: '2027-01', start: '2027-01-25', eind: '2027-02-23', rek: { [MAIN]: 0, [BET]: JAN.bet, [LEEF]: JAN.leef }, opzij: JAN.opzij, reserveringen: JAN.res, vorige: dec });
    if (o.bevestigd) SET.periodeBevestigd = Object.assign({}, SET.periodeBevestigd, { '2026-12': '2026-12-25' });
    if (o.sorter != null) { delete SET.planInleg; SET.overboekActie = {}; }   // de stand eronder draagt al een inleg van EUR 280
    if (o.sorter != null) for (const t of TX) if (String(t.date).slice(0, 10) === '2026-12-21' && /RESERVERINGEN/.test(t.desc)) {
      if (o.sorter) { t.amount = Math.sign(t.amount) * 309; t.name = 'Income Sorter'; } else t.date = '2026-12-26'; }
    save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
  }, { o, AL, JAN, MAIN, LEEF, BET, RES });
}
module.exports = { boot, vers: S.vers, AL, JAN, MAIN, LEEF, BET, SPAAR, RES };
