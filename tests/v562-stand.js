/* v562: een vaste last over zijn datum. GECONSTRUEERD op tests/v555-stand.js (periode 24 dec – 24 jan, verzonnen namen en bedragen, niets uit een
   back-up). Erbij: de verwachte vaste last "Huur Voorbeeld" (EUR 1.620, vanaf X = 29 dec, van de Betaalrekening) en een saldo van EUR 2.700.
   Zonder reserveringen (o.res houdt ze), zodat het betaalplan geen andere bron kiest en alleen de vaste last telt. In de stand zelf: de herkende
   incasso's Zorgpolis (EUR 164) en Regeling (EUR 66) van 27 dec, en Dela (EUR 160) van 30 dec, geen van drie betaald.
   o.betaald: de dag waarop de huur binnenkomt (naam "Huur Voorbeeld BV"); o.dela: de dag waarop Dela binnenkomt. */
const S = require('./v555-stand');
const { BET } = S;
const HUUR = 1620, SALDO = 2700, X = '2026-12-29';
async function boot(page, dag, o) {
  o = o || {};
  await page.setViewportSize({ width: 390, height: 844 });
  await S.boot(page, dag, { geenTempo: true });
  await page.evaluate(({ BET, HUUR, SALDO, X, o }) => {
    SET.vastVerwacht = [{ id: 'v562', naam: 'Huur Voorbeeld', bedrag: HUUR, ritme: 1, eerste: X, laatste: '', rest: null, cat: 'huur', acc: BET, schatting: true, op: '2026-12-01' }];
    if (!o.res) SET.reserveringen = [];
    let af = 0; const bij = (d, a, n, ds, cat) => { const t = { id: '', date: d, amount: -a, acc: BET, name: n, desc: ds + ' ' + n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = cat; af += a; };
    if (o.betaald) bij(o.betaald, HUUR, 'Huur Voorbeeld BV', 'OVERBOEKING', 'huur');
    if (o.dela) bij(o.dela, 160, 'Dela Uitvaartverzekering', 'SEPA INCASSO', 'verzekering');
    SET.manualBal = Object.assign({}, SET.manualBal, { [BET]: SALDO - af });
    TX.sort((a, b) => a.date.localeCompare(b.date)); save(); buildAccMeta(); runMemoVergeten(); window._rekV = null; window._gripCyc = null;
  }, { BET, HUUR, SALDO, X, o });
}
/* de sheet en rekLaagstePerRek naast elkaar, voor de Betaalrekening */
const lees = (page) => page.evaluate((BET) => {
  const D = totSalarisData(BET), R = rekLaagstePerRek().find((x) => x.acc === BET); openTotSalaris(BET); const el = document.getElementById('totSalaris');
  const u = { eind: D.eindExact, laagst: D.laagst, dag: D.laagstDag, rek: R.laagst, rekDag: R.dag, rij: D.vastRij.map((x) => [x.naam, x.date, x.bedrag, x.saldoNa, x.laat]), huur: D.vastRij.filter((x) => /Huur Voorbeeld/.test(x.naam)).map((x) => [x.date, x.bedrag, x.laat]),
    eersteTekst: (el.querySelector('[data-totvast]') || {}).innerText || '', laatN: el.querySelectorAll('[data-totlaat]').length, weg: [...el.querySelectorAll('[data-totvastweg]')].map((e) => e.innerText.trim()), knop: [...el.querySelectorAll('[data-totlaatpost]')].map((e) => e.dataset.totlaatpost) };
  closeSheet(); return u; }, BET);
module.exports = { boot, lees, BET, HUUR, SALDO, X };
