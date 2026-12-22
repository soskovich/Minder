/* v552 (punt 92): Wat nu opvalt met context. GECONSTRUEERD op v536-stand (periode 24 nov – 23 dec, vorige periode 24 okt – 23 nov); geen
   echte namen of bedragen. Klok 17 dec = dag 24, dus de vergelijking is 24 nov – 17 dec tegen 24 okt – 16 nov.
   - Vices (potje 94, van elke dag): vorige periode Kiosk De Hoek 11× (samen EUR 140) en Tabakszaak Oost EUR 60; deze periode Kiosk De Hoek
     5× (samen EUR 63, alle vijf voor 6 dec) en Tabakszaak Oost EUR 80. Samen EUR 143 tegen EUR 200: minder dan vorige keer, toch boven tempo.
     Op 20 nov (na dag 24 van de vorige periode) nog een Kiosk-boeking: die telt niet in de vergelijking.
     Afspraak 6 dec "Bij Kiosk De Hoek koop je alleen als je het vooraf had gepland" (o.geenAfspraak haalt hem weg, met de afspraak van v536).
   - Uit eten & café: deze periode ook Pizzeria Roma 2× EUR 45, dus meer dan vorige keer (EUR 160 tegen EUR 138).
   o.contant: een opname deze periode. o.antwoord: een eigen antwoord over Vices op 10 dec (de oorzaakvraag, kennis oorzaak|cat:vices). */
const S = require('./v536-stand');
async function boot(page, o) {
  o = o || {};
  await S.boot(page, { dag: o.dag || '2026-12-17', mis: true });
  await page.evaluate(({ o, BET }) => {
    let i = 0; const add = (d, a, n, cat) => { const t = { id: 'v552' + d + Math.round(a * 100) + '_' + (i++), date: d, amount: -a, acc: BET, name: n, desc: 'BEA, Betaalpas ' + n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = cat; };
    const vorigK = [12, 13, 12, 13, 12, 13, 12, 13, 13, 13, 14];   // samen 140
    ['2026-10-25', '2026-10-27', '2026-10-29', '2026-10-31', '2026-11-02', '2026-11-04', '2026-11-06', '2026-11-08', '2026-11-10', '2026-11-12', '2026-11-14'].forEach((d, j) => add(d, vorigK[j], 'Kiosk De Hoek', 'vices'));
    add('2026-11-03', 60, 'Tabakszaak Oost', 'vices');
    add('2026-11-20', 13, 'Kiosk De Hoek', 'vices');
    const nuK = [12, 13, 12, 13, 13];   // samen 63
    ['2026-11-25', '2026-11-28', '2026-12-01', '2026-12-03', '2026-12-05'].forEach((d, j) => add(d, nuK[j], 'Kiosk De Hoek', 'vices'));
    add('2026-12-09', 80, 'Tabakszaak Oost', 'vices');
    add('2026-12-08', 45, 'Pizzeria Roma', 'uiteten'); add('2026-12-12', 45, 'Pizzeria Roma', 'uiteten');
    SET.budgets = Object.assign({}, SET.budgets, { vices: 94 });
    SET.potWekelijks = Object.assign({}, SET.potWekelijks, { vices: true, uiteten: true });
    SET.afspraken = (SET.afspraken || []).concat([{ id: 'afkiosk', ts: 9, op: '2026-12-06', sinds: '2026-12', soort: 'gedrag', oorzaak: 'gelegenheid', cat: 'vices', wat: 'Bij Kiosk De Hoek koop je alleen als je het vooraf had gepland.', titel: 'Kiosk alleen gepland', tot: '2026-12' }]);
    /* o.rustig: de periode bevestigd en de overboekingen binnen (geen kaarten "Nieuwe periode" en "Salaris binnen" boven Wat nu opvalt) */
    if (o.rustig) { periodeBevestigZet('2026-11'); periodeBevestigZet(periodeVan('2026-12-17').ym);
      const ov = (naar, a) => { for (const [acc, amt] of [['NL01MAIN0000001111', -a], [naar, a]]) { const t = { id: 'v552ov' + acc + a, date: '2026-11-25', amount: amt, acc, name: 'Eigen rekening', desc: 'Overboeking eigen rekening', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'intern'; } };
      ov('NL01BETA0000005555', 1600); ov('NL01LEEF0000004444', 1700); }
    /* o.contant: een opname van EUR 100 op 2 dec (Contant telt in zijn delen, punt 6) */
    if (o.contant) { const t = { id: 'v552opn', date: '2026-12-02', amount: -100, acc: BET, name: 'Geldmaat Centrum', desc: 'GEA, BETAALPAS Geldmaat Centrum', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); }
    /* v552 ronde 2 (punt 1): o.drank: vorige periode ook Drankhandel Noord 2x EUR 42 (dag 1-24), deze periode 0x; dat is dan de grootste drijver
       (-84) en er is geen afspraak over. o.afspDrank: daarnaast een afspraak die Drankhandel Noord noemt (6 dec), terwijl daar ervoor en erna 0x
       betaald is. o.afspCat: een afspraak over de hele categorie (geen winkel in de tekst), gemaakt op 3 dec. */
    if (o.drank) { add('2026-10-30', 42, 'Drankhandel Noord', 'vices'); add('2026-11-07', 42, 'Drankhandel Noord', 'vices'); }
    if (o.afspDrank) SET.afspraken = SET.afspraken.concat([{ id: 'afdrank', ts: 10, op: '2026-12-06', sinds: '2026-12', soort: 'gedrag', oorzaak: 'gelegenheid', cat: 'vices', wat: 'Bij Drankhandel Noord koop je alleen als je het vooraf had gepland.', titel: 'Drankhandel alleen gepland', tot: '2026-12' }]);
    if (o.afspCat) SET.afspraken = SET.afspraken.concat([{ id: 'afcat', ts: 11, op: o.afspCatOp || '2026-12-03', sinds: '2026-12', soort: 'gedrag', oorzaak: 'gewoonte', cat: 'vices', wat: 'Vices hooguit 2 keer per week.', titel: 'Vices: hooguit 2× per week', tot: '2026-12' }]);
    /* o.zonderKiosk: zonder de afspraak op Kiosk De Hoek en zonder de categorie-afspraak "Vices-geld apart zetten" van v536 (25 nov) */
    if (o.zonderKiosk) SET.afspraken = SET.afspraken.filter((a) => a.id !== 'afkiosk' && a.id !== 'afvices');
    if (o.geenAfspraak) SET.afspraken = SET.afspraken.filter((a) => a.cat !== 'vices');
    if (o.antwoord) { SET.kennis = SET.kennis || {}; SET.kennis['oorzaak|cat:vices'] = { soort: 'oorzaak', partij: 'Vices', wat: 'Gewoonte · na het werk', aard: 'gewoonte', bron: 'jij', op: '2026-12-10' }; }
    save(); try { runMemoVergeten(); } catch (_) {} render();
  }, { o, BET: S.BET });
}
module.exports = { boot, BET: S.BET };
