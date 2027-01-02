/* v568: Zien van Grip. GECONSTRUEERD op tests/v561-stand.js (periode 24 dec – 24 jan, klok 29 dec 2026, salaris van 21 dec al binnen); verzonnen namen en
   bedragen, niets uit een back-up.
   o.vg = vakantiegeld IN de salarisstorting van 21 dec (dus voor de periode); o.los = [[naam, bedrag], ...] losse stortingen op 28 dec, met o.losNaam als eigen naam;
   o.over = wat er precies over moet blijven (het salaris schuift tot het klopt; het eenmalige geld blijft staan); o.uitgaven = [[cat, bedrag, naam], ...] op 28 dec;
   o.bud = budgetten erbij; o.kas = contant opgenomen; o.uitleg = {cat: tekst}; o.laten = [cat] (echt via Kiezen: kiesLaat op de potjekeuze, anders rechtstreeks);
   o.peaks = zoveel beleggingen van 100 in de periode; o.afspSpace = de afspraak "eigen Space" voor dit potje;
   o.space = [[naam, bedrag], ...] van Leefgeld naar een Space; o.leen = uitgeleend; o.verg = reiskosten in het salaris; o.schuld = een dure schuld. */
const S = require('./v561-stand'); const { MAIN, LEEF, BET, SPAAR, RES } = S;
const DAG = '2026-12-29';
async function boot(page, o) {
  o = o || {}; await S.boot(page, o.dag || DAG, o.basis || {});
  await page.evaluate(({ o, MAIN, LEEF, BET }) => {
    const vers = () => { save(); try { applyOwnAccounts(); buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} delete SET.periodeBudgetVast; window._rekV = null; window._gripCyc = null; save(); };
    const add = (acc, d, a, n, cat, ds) => { const t = { id: '', date: d, amount: a, acc, name: n, desc: ds || ('BETALING ' + n + ' ' + d + ' ' + a), typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; SET.manualBal = SET.manualBal || {}; if (SET.manualBal[acc] != null) SET.manualBal[acc] = Math.round((SET.manualBal[acc] + a) * 100) / 100; return t; };
    const sal = () => TX.filter((t) => t.acc === MAIN && t.name === 'Werkgever' && String(t.date) >= '2026-12-15').sort((a, b) => a.date < b.date ? -1 : 1)[0];
    const salPlus = (b) => { const t = sal(), oud = t.id; t.amount = Math.round((t.amount + b) * 100) / 100; categorize(t); if (oud !== t.id) { for (const m of [OVR, SET.onregelmatig || {}]) if (m[oud] != null) { m[t.id] = m[oud]; delete m[oud]; } for (const a of Object.values(SET.irrAntw || {})) if (a && a.tx === oud) a.tx = t.id; } if (SET.manualBal && SET.manualBal[MAIN] != null) SET.manualBal[MAIN] = Math.round((SET.manualBal[MAIN] + b) * 100) / 100; return t; };
    SET.budgets = Object.assign({}, SET.budgets, o.bud || {}); SET.onregelmatig = SET.onregelmatig || {}; SET.irregularIncome = [];
    if (o.vg) { const t = salPlus(o.vg); SET.onregelmatig[t.id] = o.vg; SET.irregularIncome.push({ id: 'vg568', naam: 'Vakantiegeld', label: 'Vakantiegeld', amount: o.vg, ym: '2026-12' }); SET.irrAntw = Object.assign({}, SET.irrAntw, { vg568: { keuze: 'ja', tx: t.id, bedrag: o.vg } }); }
    for (const [n, b] of o.los || []) { const t = add(BET, '2026-12-28', b, n, 'inkomen'); SET.onregelmatig[t.id] = b; if (o.losNaam) { SET.irregularIncome.push({ id: 'l568', naam: o.losNaam, label: o.losNaam, amount: b, ym: '2026-12' }); SET.irrAntw = Object.assign({}, SET.irrAntw, { l568: { keuze: 'ja', tx: t.id, bedrag: b } }); } }
    for (const [c, b, n] of o.uitgaven || []) add(LEEF, '2026-12-28', -b, n || ('Winkel ' + c), c);
    if (o.kas) add(LEEF, '2026-12-28', -o.kas, 'Geldmaat Voorbeeldplein', null, 'GEA, BETAALPAS GELDMAAT VOORBEELDPLEIN');
    for (const [n, b] of o.space || []) add(LEEF, '2026-12-28', -b, 'From Leefgeld to ' + n, 'intern', 'From Leefgeld to ' + n);
    if (o.afspSpace) SET.afspraken = (SET.afspraken || []).concat([{ id: 'sp568', soort: 'gedrag', cat: o.afspSpace, item: 'space', key: 'gedrag|' + o.afspSpace + '|space', titel: 'Eigen Space voorbeeld', wat: 'Eigen Space', op: '2026-12-25', van: '2026-12', tot: '2027-01' }]);
    if (o.verg) { const t = salPlus(o.verg); SET.salSplit = { vast: t.amount - o.verg, key: recurKey(t), naam: 'Werkgever', vergAan: true, vergMax: o.verg + 50 }; }
    if (o.peaks) for (let i = 0; i < o.peaks; i++) { const t = add(BET, '2026-12-2' + (7 + i), -100, 'Fonds Voorbeeld', 'sparen', 'Inleg Fonds Voorbeeld nr ' + i); SET.bezitKoppel[t.id] = 'fv561'; }
    if (o.leen) { const t = add(BET, '2026-12-28', -o.leen, 'Kennis Voorbeeld'); markLoan(t.id, 'uit'); closeSheet(); }
    if (o.schuld) SET.debts = [{ id: 'ds568', naam: 'Autolening', start: 12000, rest: 9000, perMaand: 400, rente: 9, type: 'lening', restOp: '2026-12-20' }];
    vers(); if (o.na) (new Function(o.na))();
    if (o.over != null) for (let i = 0; i < 6; i++) { const M = margeData(), d = Math.round((o.over - M.over) * 100) / 100; if (Math.abs(d) < 0.005) break; salPlus(d); vers(); }
    for (const [c, t] of Object.entries(o.uitleg || {})) { const P = eraEenheidNu(); SET.opvaltOorzaak = SET.opvaltOorzaak || {}; SET.opvaltOorzaak[P.start + '|' + c] = { keuze: 'anders', tekst: t, genoemd: '', soort: 'geen', cat: c, periode: P.start, op: '2026-12-28' }; }
    for (const c of o.laten || []) { const P = eraEenheidNu(); SET.kiesLaten = SET.kiesLaten || {}; (SET.kiesLaten[P.start] = SET.kiesLaten[P.start] || {})['pot:' + c] = { op: '2026-12-28', eur: 0, bedrag: potVerwacht(c), titel: c, gevolg: '' }; }
    vers(); window._zienWaardoor = false; closeSheet(); go('maand'); closeSheet(); window.scrollTo(0, 0);
  }, { o, MAIN, LEEF, BET });
}
/* zet "verwacht eind" naar een bedrag en geef het sheet terug */
const wd = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#gripWaardoorIn [data-wd]')].map((e) => [e.dataset.wd, +e.dataset.v])));
const meldingen = (page) => page.evaluate(() => [...document.querySelectorAll('#gripOpvalt [data-opvalt]')].map((e) => [e.dataset.opvaltsoort, e.querySelector('[data-opvalttitel]').textContent, (e.querySelector('[data-opvaltsub]') || { textContent: '' }).textContent]));
module.exports = { boot, wd, meldingen, DAG, MAIN, LEEF, BET, SPAAR, RES };
