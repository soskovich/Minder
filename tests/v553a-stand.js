/* v553a: DE STAND NA EEN VROEG SALARIS DAT AL VERDEELD IS, GECONSTRUEERD (verzonnen namen en bedragen; niets uit een back-up). Op
   tests/v523-stand.js (Salarisrekening MAIN, Betaalrekening BET, Leefgeld LEEF, Reserveringen RES, spaarrekening SPAAR) komen:
   - het salaris van EUR 6.000 op ma 21 dec, drie dagen voor de start van de periode op do 24 dec;
   - op 21 dec de overboekingen: Betaalrekening 4.000, Leefgeld 1.500, Reserveringen 250 en de spaarrekening 90 (samen 5.840); op de
     Salarisrekening stond EUR 700 (o.voor), dus er blijft 860 staan (de rekening heeft er zelf 750 nodig);
   - een afspraak van 17 dec, dus van voor het salaris (o.afspraak: andere bedragen dan wat er werkelijk overging);
   - de saldi van de dag zelf. o.betSaldo / o.leefSaldo sturen hoeveel er nog bij moet; o.deels laat de Betaalrekening nog open. */
const S = require('./v523-stand');
const { MAIN, LEEF, BET, SPAAR, RES } = S;
const AL = { bet: 4000, leef: 1500, res: 250, spaar: 90 };
async function boot(page, dag, o) {
  o = Object.assign({ betSaldo: 6000, leefSaldo: 4000, voor: 700 }, o || {});
  await S.boot(page, { dag });
  await page.evaluate(({ dag, o, AL, MAIN, LEEF, BET, SPAAR, RES }) => {
    const add = (acc, d, a, n, ds, cat) => { const t = { id: 'v553a' + acc.slice(-4) + d + n.replace(/\W/g, '') + Math.round(Math.abs(a) * 100), date: d, amount: a, acc, name: n, desc: ds, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    const over = (naar, b, woord) => { add(MAIN, '2026-12-21', -b, 'Eigen overboeking', 'OVERBOEKING NAAR ' + woord, 'intern'); add(naar, '2026-12-21', b, 'Eigen overboeking', 'OVERBOEKING VAN SALARISREKENING ' + woord, 'intern'); };
    SET.manualBal[MAIN] = o.voor;
    let weg = 0;
    if (dag >= '2026-12-21') {
      add(MAIN, '2026-12-21', 6000, 'Werkgever', 'SALARIS LOON');
      if (!o.deels) { over(BET, AL.bet, 'BETAALREKENING'); weg += AL.bet; }
      over(LEEF, AL.leef, 'LEEFGELD'); over(RES, AL.res, 'RESERVERINGEN'); over(SPAAR, AL.spaar, 'SPAARREKENING'); weg += AL.leef + AL.res + AL.spaar;
      SET.manualBal[MAIN] += 6000 - weg;
    }
    SET.manualBal[BET] = o.betSaldo; SET.manualBal[LEEF] = o.leefSaldo; SET.manualBal[RES] = o.resSaldo != null ? o.resSaldo : 1000;
    for (const a of [MAIN, BET, LEEF, RES, SPAAR]) SET.manualBalDatum[a] = dag;
    const v = SET.salVerdeling;
    SET.salVerdeling = Object.assign({}, v, { op: '2026-12-17', ym: '2026-12', salYM: '2026-12', rek: { [MAIN]: 60, [BET]: 3800, [LEEF]: 1450 }, opzij: 80, reserveringen: 200, salaris: 5216, start: '2026-12-24', eind: '2027-01-24', dagen: 32, vorige: { rek: v.rek, opzij: v.opzij, reserveringen: v.reserveringen, op: v.op } });
    TX.sort((a, b) => a.date.localeCompare(b.date)); save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
  }, { dag, o, AL, MAIN, LEEF, BET, SPAAR, RES });
}
const vers = (page) => page.evaluate(() => { save(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null; });
module.exports = { boot, vers, AL, MAIN, LEEF, BET, SPAAR, RES };
