/* v537: de stand van 4 dec, NAGEBOUWD op v535-stand (GECONSTRUEERD; de echte boekingen en schulden staan alleen in de back-up van de
   gebruiker, die nooit in de repo komt). Erbij de schulden zoals de gebruiker ze noemt: Auto Lease (rest EUR 12.872 per 11 okt, EUR 537,33
   per maand, 10,5%, geen slottermijn), Klarna (0%) en DUO (0%); twee gekoppelde lease-termijnen (16 okt en 16 nov) en een in deze periode
   (1 dec), en een lopende inleg naar Peaks (Kayani) van EUR 100 per maand (oktober, november, december).
   o.dure=false: zonder de lease. o.inleg=false: zonder de inleg. */
const S = require('./v535-stand');
async function boot(page, o) {
  o = o || {};
  await S.boot(page, { dag: o.dag || '2026-12-04' });
  await page.evaluate(({ o, BET }) => {
    const add = (d, a, n, ds) => { const t = { id: 'v537' + d + Math.round(Math.abs(a) * 100) + n.slice(0, 3), date: d, amount: a, acc: BET, name: n, desc: ds || n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); return t; };
    SET.debts = [];
    if (o.dure !== false) SET.debts.push({ id: 'lease', naam: 'Auto Lease', rest: 12872, restOp: '2026-10-11', perMaand: 537.33, rente: 10.5, soort: 'lease' });
    SET.debts.push({ id: 'klarna', naam: 'Klarna', rest: 599.33, restOp: '2026-12-01', perMaand: 50, rente: 0 });
    SET.debts.push({ id: 'duo', naam: 'DUO', rest: 9000, restOp: '2026-10-01', perMaand: 80, rente: 0 });
    SET.schuldKoppel = SET.schuldKoppel || {};
    if (o.dure !== false) for (const d of ['2026-10-16', '2026-11-16', '2026-12-01']) { const t = add(d, -537.33, 'Hiltermann Lease', 'Incasso Hiltermann Lease'); SET.schuldKoppel[t.id] = 'lease'; }
    SET.assets = (SET.assets || []).filter((a) => a.id !== 'kay');
    if (o.inleg !== false) {
      SET.assets.push({ id: 'kay', naam: 'Peaks (Kayani)', waarde: 620, waardeOp: '2026-10-01', grow: true, per: 100, voorwaarden: true });
      SET.bezitKoppel = SET.bezitKoppel || {};
      for (const d of ['2026-10-03', '2026-11-03', '2026-12-03']) { const t = add(d, -100, 'Stichting Peaks', 'Peaks inleg Kayani'); OVR[t.id] = 'sparen'; SET.bezitKoppel[t.id] = 'kay'; }
    }
    if (o.grens != null) SET.dureSchuldGrens = o.grens;
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, { o, BET: S.BET });
}
module.exports = { boot, MAIN: S.MAIN, SPAAR: S.SPAAR, BET: S.BET };
