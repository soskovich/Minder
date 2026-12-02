/* v535: de stand van 2 dec (v534-stand, na het handmatige herstel: beide opnames "Ja, uit Inrichting"), plus de keuzes van oktober en
   november zoals de gebruiker ze beschrijft (GECONSTRUEERD; de echte staan alleen op het toestel):
   - oktober: "buffer laten staan" (afspraak oorzaak opzij, vanzelf, 29 okt) en "Niets meer uit je spaargeld" (patroonkeuze, regel, 20 okt;
     de opname van 28 okt komt erna);
   - november (1–23): "Uit eten & café bij spanning: eerst 10 minuten" (afspraak gevoel, regel, 5 nov) en "Niets meer uit je spaargeld"
     (patroonkeuze, 28 nov; erna alleen de verhuisopname uit Inrichting van 30 nov). Uit eten & café: EUR 208 in november
   (60 + 78 + 70, op 5, 12 en 20 nov).
   o.bron gaat door naar v534-stand (standaard 'inrichting'); o.extra(SET) mag de keuzes aanvullen. */
const S = require('./v534-stand');
async function boot(page, o) {
  o = o || {};
  await S.boot(page, { dag: o.dag || '2026-12-02', bron: o.bron === undefined ? 'inrichting' : o.bron });
  await page.evaluate(({ zonder, BET }) => {
    if (zonder) return;
    SET.gripKeuze = Object.assign({}, SET.gripKeuze || {});
    const grens = (na) => ({ pid: 'spaargeld', optie: 'grens', titel: 'Niets meer uit je spaargeld', schuift: false, bewust: false, lat: [{ soort: 'onttrekking', na }], op: na,
      patroon: { id: 'spaargeld', soort: 'spaargeld', naam: 'Betaalrekening op', sig: [], bedrag: 0 } });
    SET.gripKeuze['2026-10'] = Object.assign({}, SET.gripKeuze['2026-10'] || {}, { spaargeld: grens('2026-10-20') });
    SET.gripKeuze['2026-11'] = Object.assign({}, SET.gripKeuze['2026-11'] || {}, { spaargeld: grens('2026-11-28') });
    const add = (d, a, n) => { const t = { id: 'v535ue' + d + Math.round(a * 100), date: d, amount: -a, acc: BET, name: n, desc: 'BEA, Betaalpas ' + n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'uiteten'; };
    add('2026-11-05', 60, 'Restaurant Lona'); add('2026-11-12', 78, 'Cafe De Tijd'); add('2026-11-20', 70, 'Restaurant Lona');
    SET.afspraken = (SET.afspraken || []).concat([
      { id: 'afbuf', ts: 1, op: '2026-10-29', sinds: '2026-10', soort: 'gedrag', oorzaak: 'opzij', key: 'oorz:pat:spaargeld', cat: '', wat: 'Je laat €300 op je betaalrekening staan tot je volgende salaris.', titel: 'Buffer laten staan', bedrag: 300, van: '2026-10', tot: '2026-10' },
      { id: 'af10m', ts: 2, op: '2026-11-05', sinds: '2026-11', soort: 'gedrag', oorzaak: 'gevoel', key: 'oorz:sig:uiteten', cat: 'uiteten', wat: 'Als je Uit eten & café wilt bij spanning, wacht je eerst 10 minuten en kies je dan opnieuw.', titel: 'Uit eten & café bij spanning: eerst 10 minuten', bedrag: 0, van: '2026-11', tot: '2026-11' },
    ]);
    save(); try { runMemoVergeten(); } catch (_) {} render();
  }, { zonder: !!o.zonder, BET: S.BET });
}
module.exports = { boot, MAIN: S.MAIN, SPAAR: S.SPAAR, BET: S.BET };
