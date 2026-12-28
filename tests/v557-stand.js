/* v557: kun je je komende betalingen betalen, per betaalrekening. Op v553-stand (GECONSTRUEERD, verzonnen namen en bedragen; de back-up van
   27 dec staat alleen bij de gebruiker). Klok 22 dec 2026, het volgende salaris 25 jan 2027.
   o.over = per rekening de laagste stand tot je salaris: het saldo wordt gezet op wat er tot dan van de rekening af gaat (bpRekeningen().nodig)
   plus dat bedrag. o.res = de reserveringen; standaard twee posten die helemaal uit het doel Inrichting woning betaald worden (o.vrij), zodat
   het plan niets van een betaalrekening haalt en de stand per rekening precies o.over is. */
const S = require('./v553-stand');
const { BET, LEEF, MAIN, RESV } = S;
const RES2 = [
  { id: 'v7a', naam: 'Kast (Inrichting woning)', bedrag: 446, vervalmaand: '2027-01', dag: 7, intervalM: 0, cat: 'shopping', doel: 'iw' },
  { id: 'v7b', naam: 'Lamp (Inrichting woning)', bedrag: 148, vervalmaand: '2027-01', dag: 14, intervalM: 0, cat: 'shopping', doel: 'iw' },
];
async function boot(page, o) {
  o = Object.assign({ over: { [BET]: -200, [LEEF]: 300, [MAIN]: 0 }, vrij: 600, res: RES2, rek: { v7a: BET, v7b: BET } }, o || {});
  await S.boot(page, { dag: o.dag || '2026-12-22', vrij: o.vrij });
  await page.evaluate(({ o }) => {
    SET.reserveringen = o.res; SET.bpRek = o.rek || {}; SET.irregularIncome = [];
    SET.manualBal = Object.assign({}, SET.manualBal, o.saldi || {});
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {}
    const R = bpRekeningen().rek; for (const r of R) { const d = o.over[r.acc]; if (d == null) continue; SET.manualBal[r.acc] = Math.round((r.nodig + d) * 100) / 100; }
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, { o });
}
module.exports = { boot, RES2, BET, LEEF, MAIN, RESV, SPAAR: S.SPAAR };
