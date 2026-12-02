/* v534: de stand van 2 dec van de gebruiker, NAGEBOUWD op onderhoud5-stand (GECONSTRUEERD; de boekingen staan alleen op het toestel en
   in zijn back-up, die nooit in de repo komt). De keten van de melding: op 30 nov EUR 826,12 van Instant Savings (SPAAR) naar de
   Salarisrekening (MAIN), daarvan EUR 740 door naar de Betaalrekening (BET), en daar drie bestedingen uit Inrichting (Leen Bakker 79,90,
   Beautystories 60,42 op 30 nov, Klarna 599,33 op 1 dec); op 2 dec EUR 1.000 van SPAAR naar MAIN, door naar BET, en Hr A Belkasmi 1.000
   uit Inrichting. Beide opnames staan op bron "aanvulling" (voor het herstel), Inrichting staat op besteden.
   o.bron: 'aanvulling' (standaard), 'inrichting' (beide "Ja, uit Inrichting"), of null (geen bron). */
const O5 = require('./onderhoud5-stand');
const { MAIN, SPAAR, BET } = O5;
async function boot(page, o) {
  o = o || {};
  await O5.boot(page, { dag: o.dag || '2026-12-02' });
  await page.evaluate(({ MAIN, SPAAR, BET, o }) => {
    const add = (acc, d, a, n, ds, cat) => { const t = { id: 'v534' + acc.slice(-4) + d + Math.round(Math.abs(a) * 100) + (a < 0 ? 'u' : 'i') + n.slice(0, 3), date: d, amount: a, acc, name: n, desc: ds || n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    const a = add(SPAAR, '2026-11-30', -826.12, 'Salarisrekening', 'From Instant Savings to Main'); add(MAIN, '2026-11-30', 826.12, 'Instant Savings', 'From Instant Savings to Main');
    add(MAIN, '2026-11-30', -740, 'Vincent Ernst Sumter', 'Overboeking eigen rekening'); add(BET, '2026-11-30', 740, 'Vincent Ernst Sumter', 'Overboeking eigen rekening');
    const b1 = add(BET, '2026-11-30', -79.90, 'Leen Bakker Nederland BV', 'BEA Leen Bakker', 'shopping');
    const b2 = add(BET, '2026-11-30', -60.42, 'Beautystories', 'iDEAL Beautystories', 'shopping');
    const b3 = add(BET, '2026-12-01', -599.33, 'Klarna Bank AB', 'Incasso Klarna', 'shopping');
    const b = add(SPAAR, '2026-12-02', -1000, 'Salarisrekening', 'From Instant Savings to Main'); add(MAIN, '2026-12-02', 1000, 'Instant Savings', 'From Instant Savings to Main');
    add(MAIN, '2026-12-02', -1000, 'Vincent Ernst Sumter', 'Overboeking eigen rekening'); add(BET, '2026-12-02', 1000, 'Vincent Ernst Sumter', 'Overboeking eigen rekening');
    const b4 = add(BET, '2026-12-02', -1000, 'Hr A Belkasmi via ING Be', 'iDEAL Hr A Belkasmi', 'shopping');
    SET.goals = SET.goals.map((g) => g.id === 'iw' ? Object.assign({}, g, { besteden: true }) : g);
    SET.uitDoel = { [b1.id]: { doel: 'iw', bedrag: 79.90 }, [b2.id]: { doel: 'iw', bedrag: 60.42 }, [b3.id]: { doel: 'iw', bedrag: 599.33 }, [b4.id]: { doel: 'iw', bedrag: 1000 } };
    SET.manualBal = Object.assign({}, SET.manualBal, { [SPAAR]: Math.round((2752.32 - 1826.12) * 100) / 100 });
    for (const k of Object.keys(SET.manualBalDatum || {})) SET.manualBalDatum[k] = '2026-12-02';
    const bron = o.bron === undefined ? 'aanvulling' : o.bron;
    if (bron === 'aanvulling') { SET.opnameBron[a.id] = { bron: 'aanvulling', af: 826.12 }; SET.opnameBron[b.id] = { bron: 'aanvulling', af: 1000 }; }
    else if (bron === 'inrichting') { SET.opnameBron[a.id] = { bron: 'iw' }; SET.opnameBron[b.id] = { bron: 'iw' }; }
    window.__v534 = { a: a.id, b: b.id, best: [b1.id, b2.id, b3.id, b4.id] };
    save(); try { buildAccMeta(); } catch (_) {} window._rekV = null; try { runMemoVergeten(); } catch (_) {}
    try { nfAanvulSync(); } catch (_) {} save(); render();
  }, { MAIN, SPAAR, BET, o });
}
module.exports = { boot, MAIN, SPAAR, BET };
