/* v553b: BELEGGINGSINLEG PAUZEREN. Op tests/v553-stand.js (GECONSTRUEERD, verzonnen namen en bedragen), klok 26 dec 2026 in de periode
   24 dec – 24 jan. Drie beleggingen met inleg van dezelfde Betaalrekening, in de vorm van de melding:
   - Alfa: EUR 100 per maand, met gekoppelde boekingen op de 30e (okt, nov), dus de volgende termijn is 30 dec;
   - Beta: EUR 200 per maand op de 1e, rekening gekozen en gestart in november (geen boeking);
   - Gamma: EUR 50 per maand op de 1e, idem (alleen met o.gamma).
   Beta is de inleg die gepauzeerd wordt: zijn termijn op 1 jan valt in de lopende periode. */
const S = require('./v553-stand');
const { BET } = S;
const DAG = '2026-12-26';
async function boot(page, o) {
  o = o || {};
  await page.setViewportSize({ width: o.w || 390, height: 844 });
  await S.boot(page, { dag: o.dag || DAG });
  await page.evaluate(({ BET, o }) => {
    const add = (d, a) => { const t = { id: 'v553b' + d, date: d, amount: a, acc: BET, name: 'Belegger Alfa', desc: 'SEPA Overboeking Belegger Alfa inleg ' + d, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); t.id = 'v553b' + d; TX.push(t); OVR[t.id] = 'sparen'; return t; };
    SET.assets = [
      { id: 'alfa', naam: 'Alfa', waarde: 1000, waardeOp: '2026-07-01', grow: true, rend: 5, per: 100, voorwaarden: false },
      { id: 'beta', naam: 'Beta (pensioen)', waarde: 500, waardeOp: '2026-07-01', grow: true, rend: 5, per: 200, perVanaf: '2026-11', perAcc: BET, voorwaarden: false },
    ];
    if (o.gamma) SET.assets.push({ id: 'gamma', naam: 'Gamma', waarde: 300, waardeOp: '2026-07-01', grow: true, rend: 5, per: 50, perVanaf: '2026-11', perAcc: BET, voorwaarden: false });
    SET.bezitKoppel = Object.assign({}, SET.bezitKoppel);
    for (const d of ['2026-10-30', '2026-11-30']) SET.bezitKoppel[add(d, -100).id] = 'alfa';
    TX.sort((a, b) => a.date.localeCompare(b.date));
    if (o.pauze !== undefined) SET.assets.find((a) => a.id === 'beta').pauze = o.pauze;
    save(); buildAccMeta(); runMemoVergeten(); render();
  }, { BET, o });
}
/* elke lezer van de inleg, uit de functies van de app */
const meet = (page) => page.evaluate((BET) => {
  rekenIn(); try {
    const P = rekVoorstel(), D = totSalarisData(BET), M = margeData(), T = lagenTegelData(), L = liqVooruit({}), B = betaalPlan();
    const lg = T.lagen.find((l) => l.k === 'groeien'), r = P.rekAlle.find((x) => x.acc === BET);
    return { totBel: Math.round(D.belExact * 100) / 100, totEind: Math.round((D.eindExact - D.planExact) * 100) / 100,   // v562: zonder de stappen van het betaalplan, dat bij meer geld een andere bron kiest
      stil: totBelegStil(BET, D.eindDag),
      marge: M.marge, lagen: lg.plan, periode: [T.PW.perStart, T.PW.perEind], belS: r.belS, laten: r.laten, opzij: P.opzij, start: P.start, eind: P.eind,
      groei: L.inleg.map((x) => [x.s, x.I.groeien]), groeiStap: L.stappen ? L.stappen.filter((x) => x.soort === 'groeien').map((x) => [x.d, x.betaal]) : null,
      vakken: liqVakken(L).map((v) => [v.van, v.tot, v.laag || v.bedrag, v.krap && v.krap.betaal]), krap: L.krap && L.krap.betaal, plan: B && B.laag,
      reis: fireInputs().belegdItems.map((x) => [x.naam, x.per]), planTekst: planLaagDetail('groeien', lagenData(), lagenTegelData(), null, lagenPeriode(), 0).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ') };
  } finally { rekenUit(); }
}, BET);
module.exports = { boot, meet, BET, DAG };
