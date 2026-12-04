/* v536: de lopende periode 24 nov – 23 dec, NAGEBOUWD op v535-stand (GECONSTRUEERD; de echte stand staat alleen op het toestel).
   Twee afspraken die deze periode per week gemeten worden:
   - "Uit eten & café bij spanning: eerst 10 minuten" (af10m, regel, gemaakt 5 nov voor november; hij loopt door tot het einde van de
     periode: een keuze eindigt op 23 dec, niet op de kalendermaand);
   - "Vices-geld apart zetten" (afvices, vanzelf, gemaakt 25 nov).
   o.mis: Uit eten boven de meetlat in week 1 (26 nov, EUR 30) en week 2 (2 dec, EUR 40); o.mis1: alleen in week 1.
   o.kas: false haalt de contant-telling en het potje Contant weg (geen contant-vraag in de weekmeting). */
const S = require('./v535-stand');
async function boot(page, o) {
  o = o || {};
  await S.boot(page, { dag: o.dag || '2026-12-07' });
  await page.evaluate(({ o, BET }) => {
    const add = (d, a, n) => { const t = { id: 'v536ue' + d + Math.round(a * 100), date: d, amount: -a, acc: BET, name: n, desc: 'BEA, Betaalpas ' + n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'uiteten'; };
    if (o.mis || o.mis1) add('2026-11-26', 30, 'Restaurant Lona');
    if (o.mis) add('2026-12-02', 40, 'Cafe De Tijd');
    SET.weekMetingVanaf = o.vanaf || '2026-11-24';   // v537 (deel 3b): de weekmeting bestond vanaf het begin van de periode (de stand van v536)
    SET.budgets = Object.assign({}, SET.budgets, { vices: Math.max(+((SET.budgets || {}).vices) || 0, 60) });
    SET.afspraken = (SET.afspraken || []).concat([
      { id: 'afvices', ts: 3, op: '2026-11-25', sinds: '2026-11', soort: 'gedrag', oorzaak: 'apart', cat: 'vices', wat: 'Je Vices-geld (€60 per periode) staat apart op een eigen rekening.', titel: 'Vices-geld apart zetten', bedrag: 60, van: '2026-11', tot: '2026-11' },
    ]);
    if (o.kas === false) { SET.contantHist = []; delete SET.contantTelling; if (SET.budgets) delete SET.budgets.contant; if (SET.budgetsNext) delete SET.budgetsNext.contant; }
    save(); try { runMemoVergeten(); } catch (_) {} render();
  }, { o, BET: S.BET });
}
module.exports = { boot, BET: S.BET, MAIN: S.MAIN, SPAAR: S.SPAAR };
