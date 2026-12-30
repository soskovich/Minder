/* v560: GECONSTRUEERD op tests/v558b-stand.js en v553a-stand.js (periode 24 dec – 24 jan, salaris van 21 dec al verdeeld), met verzonnen namen en bedragen;
   niets uit een back-up.
   - o.brug: vier betalingen op 27 en 28 dec: "Koerier Voorbeeld" 117 (door jou eenmalig, categorie zonder budget), "Gemeente Voorbeeld" 80 helemaal uit
     een reservering, "Keuken Voorbeeld" 200 uit het doel Verbouwing; de boodschappen van de stand eronder zijn de uitgave uit inkomen;
   - o.doel: het doel Verbouwing (op besteden) met op 28 dec twee betalingen (200 en 150) en een opname van EUR 366 van de spaarrekening met dat
     doel als bron, dus EUR 16 meer eruit dan besteed; o.weg: daarna verwijderd met de knop van de app; o.kwijt: verwijderd zoals voor v560 (geen archief);
   - o.vast: Opslag Voorbeeld (SEPA-incasso, drie maanden EUR 70, door jou gestopt) stort op 26 dec EUR 36,65 terug, en Muziek Voorbeeld schrijft op
     26 dec EUR 13,99 af;
   - o.laat: Kabel Voorbeeld, elke 6e EUR 50, in januari niet betaald: op klok 11 jan 5 dagen over zijn datum, en dat is de derde werkdag (nog op
     plan, wel "nog niet gezien"), net als 11 dec op 16 dec; o.naam: een post op de 30e van EUR 240 met die naam (lang of kort);
   - o.toch: twee beleggingen (Peaks Aap en Peaks Noot, EUR 100 per maand), een regel op de naam van de stichting voor Peaks Aap en op 29 dec twee
     boekingen met dezelfde machtiging en hetzelfde IBAN en een ander kenmerk; de inleg Groeien staat op 0; o.eerder: het kenmerk AAA kreeg in november
     al jouw keuze Peaks Noot. */
const B = require('./v558b-stand');
const { MAIN, LEEF, BET, SPAAR, RES } = B;
async function boot(page, dag, o) {
  o = o || {};
  await B.boot(page, dag, Object.assign({ later: null }, o));
  await page.evaluate(({ dag, o, LEEF, BET, SPAAR }) => {
    let i = 0; const add = (acc, d, a, n, cat, ds) => { if (d > dag) return null; const t = { id: '', date: d, amount: a, acc, name: n, desc: ds || ('BETALING ' + n + ' ' + (i++)), typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    delete SET.planInleg; if (o.toch || o.doel || o.brug) SET.overboekActie = {};
    if (o.brug) { const t = add(BET, '2026-12-28', -117, 'Koerier Voorbeeld', 'overig'); SET.eenmaligOk = Object.assign({}, SET.eenmaligOk, { [t.id]: { op: dag } });
      const g = add(BET, '2026-12-27', -80, 'Gemeente Voorbeeld', 'belasting'); SET.uitReservering = Object.assign({}, SET.uitReservering, { [g.id]: 80 });
      SET.goals = [{ id: 'gv560', naam: 'Verbouwing', doel: 3000, gespaard: 1200, besteden: true, streefdatum: '2027-12', allocMode: 'auto' }];
      const k = add(BET, '2026-12-27', -200, 'Keuken Voorbeeld', 'overig'); SET.uitDoel = Object.assign({}, SET.uitDoel, { [k.id]: { doel: 'gv560', bedrag: 200 } }); }
    if (o.doel) { SET.goals = [{ id: 'gv560', naam: 'Verbouwing', doel: 3000, gespaard: 350, besteden: true, streefdatum: '2027-12', allocMode: 'auto' }]; SET.uitDoel = SET.uitDoel || {};
      for (const [n, b] of [['Keuken Voorbeeld', 200], ['Verf Voorbeeld', 150]]) { const t = add(BET, '2026-12-28', -b, n, 'overig'); SET.uitDoel[t.id] = { doel: 'gv560', bedrag: b }; }
      const op = add(SPAAR, '2026-12-27', -366, 'Eigen overboeking', 'intern', 'OVERBOEKING VAN SPAARREKENING V560'); add(BET, '2026-12-27', 366, 'Eigen overboeking', 'intern', 'OVERBOEKING NAAR BETAALREKENING V560');
      SET.opnameBron = Object.assign({}, SET.opnameBron, { [op.id]: { bron: 'gv560', bedrag: 366 } }); }
    if (o.vast) { const inc = (d, a, n) => add(BET, d, a, n, 'huur', 'SEPA INCASSO ALGEMEEN DOORLOPEND ' + n.toUpperCase() + ' ' + d);
      for (const d of ['2026-09-10', '2026-10-10', '2026-11-10']) inc(d, -70, 'Opslag Voorbeeld');
      for (const d of ['2026-09-26', '2026-10-26', '2026-11-26', '2026-12-26']) add(BET, d, -13.99, 'Muziek Voorbeeld', 'abonnement', 'SEPA INCASSO ALGEMEEN DOORLOPEND MUZIEK VOORBEELD ' + d);
      const t = inc('2026-12-26', 36.65, 'Opslag Voorbeeld'), k = recurKey(t); SET.fixOvrM = Object.assign({}, SET.fixOvrM, { [k]: 'fixed' }); SET.postStatus = Object.assign({}, SET.postStatus, { [k]: { status: 'gestopt', op: '2026-12-01', laatste: '2026-11-10' } }); window._v560k = k; }
    for (const [n, dg, b] of [o.laat && ['Kabel Voorbeeld', '06', 50], o.naam && [o.naam, '30', 240]].filter(Boolean)) for (const m of ['09', '10', '11', '12']) add(BET, `2026-${m}-${dg}`, -b, n, 'abonnement', `SEPA INCASSO ALGEMEEN DOORLOPEND ${n.toUpperCase()} 2026-${m}`);
    if (o.toch) { SET.assets = [{ id: 'aap', naam: 'Peaks Aap', waarde: 1000, grow: true, per: 100, soort: 'beleggen' }, { id: 'noot', naam: 'Peaks Noot', waarde: 500, grow: true, per: 100, soort: 'beleggen' }]; SET.bezitKoppel = {}; SET.bezitRegels = [];
      const b = (d, k) => add(BET, d, -100, 'Stichting Derden Voorbeeld', 'sparen', `SEPA INCASSO NAAM: STICHTING DERDEN VOORBEELD MACHTIGING: M123 OMSCHRIJVING: INLEG IBAN: NL00TEST0123456789 KENMERK: ${k}`);
      if (o.eerder) SET.bezitKoppel[b('2026-11-29', 'AAA').id] = 'noot';
      const t = b('2026-12-29', 'AAA'); b('2026-12-29', 'BBB'); if (t) SET.bezitRegels = [{ id: 'r1', asset: 'aap', partij: bezitPartij(t), soort: 'partij', waarde: '' }];
      periodeKeuzeSchrijf(periodeVan(dag).start, (K) => { K.inleg.groeien = 0; }); }
    try { closeSheet(); } catch (_) {} TX.sort((a, b) => a.date.localeCompare(b.date)); save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
    if (o.doel && o.weg) deleteGoal('gv560'); if (o.doel && o.kwijt) { SET.goals = []; save(); }
  }, { dag, o, LEEF, BET, SPAAR });
}
module.exports = { boot, vers: B.vers, NU: B.NU, LATER: B.LATER, MAIN, LEEF, BET, SPAAR, RES };
