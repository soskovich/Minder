/* v538: de stand van 4 dec, NAGEBOUWD op v535-stand (GECONSTRUEERD; de echte boekingen en schulden staan alleen in de back-up van de
   gebruiker, die nooit in de repo komt). De lease zoals de gebruiker hem noemt: rest EUR 12.018,88 na de termijn van november (16 nov,
   gekoppeld), EUR 537,33 per maand, 10,5%, geen slottermijn; de termijn van december is nog niet gezien, dus de eerste termijn is
   december 2026. Vakantiegeld EUR 1.185 verwacht in december (SET.irregularIncome), een lopende inleg naar Peaks (Kayani) van EUR 200 per
   periode (gekoppeld in oktober en november), en Kosten Koper (zonder antwoord op "voor een woning?").
   o.vakantie=false: zonder eenmalig inkomen. o.inleg=false: zonder beleggingsinleg. o.woning=true/false: het antwoord op Kosten Koper.
   o.nfDoel: het doel van het noodfonds (een hoog doel = nooit vol in de projectie). */
const S = require('./v535-stand');
async function boot(page, o) {
  o = o || {};
  await S.boot(page, { dag: o.dag || '2026-12-04' });
  await page.evaluate(({ o, BET }) => {
    const add = (d, a, n, ds) => { const t = { id: 'v538' + d + Math.round(Math.abs(a) * 100) + n.slice(0, 3), date: d, amount: a, acc: BET, name: n, desc: ds || n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); return t; };
    SET.debts = [{ id: 'lease', naam: 'Auto Lease', rest: 12018.88, restOp: '2026-11-16', perMaand: 537.33, rente: 10.5, soort: 'lease' },
      { id: 'duo', naam: 'DUO', rest: 9000, restOp: '2026-10-01', perMaand: 80, rente: 0 }];
    SET.schuldKoppel = {};
    for (const d of ['2026-10-16', '2026-11-16']) { const t = add(d, -537.33, 'Hiltermann Lease', 'Incasso Hiltermann Lease'); SET.schuldKoppel[t.id] = 'lease'; }
    SET.irregularIncome = o.vakantie === false ? [] : [{ id: 'irVak', naam: 'Vakantiegeld', ym: '2026-12', amount: 1185 }];
    SET.assets = (SET.assets || []).filter((a) => a.id !== 'kay');
    if (o.inleg !== false) {
      SET.assets.push({ id: 'kay', naam: 'Peaks (Kayani)', waarde: 620, waardeOp: '2026-10-01', grow: true, per: 200, voorwaarden: true });
      SET.bezitKoppel = SET.bezitKoppel || {};
      for (const d of ['2026-10-03', '2026-11-03']) { const t = add(d, -200, 'Stichting Peaks', 'Peaks inleg Kayani'); OVR[t.id] = 'sparen'; SET.bezitKoppel[t.id] = 'kay'; }
    }
    SET.goals = (SET.goals || []).filter((g) => g.id !== 'kk');
    const kk = { id: 'kk', naam: 'Kosten Koper', doel: 10000, gespaard: 0, streefdatum: '2027-10', startDatum: '2026-11-01', startStand: 0 };
    if (o.woning === true || o.woning === false) kk.woning = o.woning;
    SET.goals.push(kk);
    if (o.nfDoel != null) { SET.nfDoelVast = o.nfDoel; }
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, { o, BET: S.BET });
}
module.exports = { boot, MAIN: S.MAIN, SPAAR: S.SPAAR, BET: S.BET };
