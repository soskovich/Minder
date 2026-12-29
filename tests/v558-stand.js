/* v558: GECONSTRUEERD op tests/v555-stand.js (28 dec 2026, periode 24 dec – 24 jan; de drie afgesloten eenheden zijn oktober, november 1–23 en
   24 nov – 23 dec); verzonnen namen en bedragen, niets uit een back-up. Uit eten en Vices krijgen hun eigen boekingen:
   - Uit eten: 14×, 9× en 4× van EUR 12,50, waarvan bij "Burger Voorbeeld" 6, 4 en 2 (12 van 27 = 44%); o.dertig: 4, 4 en 1 (9 van 27 = 33%, tussen 30 en 40).
     Een van de betalingen per eenheid is een bezorgapp (Thuisbezorgd);
   - Vices: bij "Kiosk Voorbeeld" 12× in november 1–23 en 4× in de laatste periode, nu 0×; deze periode EUR 60 bij "Slijter Voorbeeld";
   - o.vices: de twee dubbele Vices-afspraken (apart zetten van 25 nov, en een winkelafspraak van 20 dec), met weekantwoorden van beide;
   - o.acht (ronde 2, een potje in euro's): Uit eten 10×, 8× en 4× voor EUR 134, 208 en 63 (gemiddeld 135), zonder winkel boven 40%;
   - o.vicesPotje: het potje Vices (standaard EUR 40);
   - o.opname: een opname van de spaarrekening zonder bron (een administratievraag). */
const S = require('./v555-stand');
const { BET, LEEF } = require('./v553a-stand');
const DAG = '2026-12-28';
async function boot(page, o) {
  o = o || {};
  await S.boot(page, o.dag || DAG, o);
  await page.evaluate(({ o, LEEF, BET }) => {
    for (let i = TX.length - 1; i >= 0; i--) if (TX[i].date >= '2026-10-01' && ['uiteten', 'vices'].includes(catOf(TX[i])) && !String(TX[i].name).startsWith('Bistro')) TX.splice(i, 1);
    let n = 0; const add = (d, a, naam, cat) => { const t = { id: 'v558' + (n++), date: d, amount: -a, acc: LEEF, name: naam, desc: 'BEA, Betaalpas ' + naam, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = cat; };
    const dagen = (van, k) => { const uit = []; for (let i = 0; i < k; i++) uit.push(rekDag(van, i % 20)); return uit; };
    const T = o.acht ? [2, 1, 1] : o.dertig ? [4, 4, 1] : [6, 4, 2];
    (o.acht ? [['2026-10-02', 10, 13.4], ['2026-11-02', 8, 26], ['2026-11-25', 4, 15.75]] : [['2026-10-02', 14, 12.5], ['2026-11-02', 9, 12.5], ['2026-11-25', 4, 12.5]]).forEach(([van, k, prijs], u) => dagen(van, k).forEach((d, i) => add(d, prijs, i < T[u] ? 'Burger Voorbeeld' : i === k - 1 ? 'Thuisbezorgd Voorbeeld' : 'Eetplek ' + 'ABCDEFGHIJKLMN'[i] + ' Voorbeeld', 'uiteten')));
    dagen('2026-11-02', 12).forEach((d) => add(d, 9, 'Kiosk Voorbeeld', 'vices')); dagen('2026-11-26', 4).forEach((d) => add(d, 9, 'Kiosk Voorbeeld', 'vices'));
    add('2026-12-26', 60, 'Slijter Voorbeeld', 'vices');
    SET.budgets = Object.assign({}, SET.budgets, { vices: o.vicesPotje || 40 }, o.acht ? { uiteten: o.acht } : {});
    if (o.vices) { SET.afspraken = (SET.afspraken || []).concat([
        { id: 'afoud', ts: 10, op: '2026-11-25', sinds: '2026-11', soort: 'gedrag', oorzaak: 'apart', cat: 'vices', wat: 'Je Vices-geld (€' + (o.vicesPotje || 40) + ' per periode) staat apart op een eigen rekening.', titel: 'Vices-geld apart zetten', bedrag: o.vicesPotje || 40, van: '2026-11', tot: '2026-12' },
        { id: 'afnieuw', ts: 20, op: '2026-12-20', sinds: '2026-12', soort: 'gedrag', oorzaak: 'gelegenheid', key: 'oorz:cat:vices', cat: 'vices', wat: 'Bij Kiosk Voorbeeld koop je alleen wat op je lijstje staat.', titel: 'Vices: een afspraak voor Kiosk Voorbeeld', van: '2026-12', tot: '2026-12' }]);
      SET.weekMetingVanaf = '2026-11-24'; SET.weekMeting = { '2026-11-24': { afoud: { 1: { antwoord: 'ja', op: '2026-11-30' } }, afnieuw: { 4: { antwoord: 'nee', op: '2026-12-21' } } } };
      SET.weekMetingLog = [{ soort: 'week', periode: '2026-11-24', afspraak: 'afoud', week: 1, antwoord: 'ja' }, { soort: 'week', periode: '2026-11-24', afspraak: 'afnieuw', week: 4, antwoord: 'nee' }]; }
    if (o.opname) { const s = [...n26SavingsAccounts()][0]; const paar = (a, b, id) => { const t = { id, date: '2026-12-27', amount: a, acc: b, name: 'Eigen overboeking', desc: 'Eigen overboeking', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'intern'; }; paar(-150, s, 'opn558a'); paar(150, BET, 'opn558b'); }
    TX.sort((a, b) => a.date.localeCompare(b.date)); save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
  }, { o, LEEF, BET });
}
/* de app opnieuw starten op deze gegevens (de samenvoeging bij het laden) */
async function herlaad(page) { await page.evaluate(() => save()); await page.waitForTimeout(150);
  const d = await page.evaluate(() => Object.assign({}, localStorage)); await page.addInitScript((d) => { for (const k in d) localStorage.setItem(k, d[k]); }, d); await page.reload(); await page.waitForFunction(() => typeof kiesKeuzes === 'function' && TX.length > 0); await page.evaluate(() => { try { closeSheet(); } catch (_) {} }); }
const tab = (page, t) => page.evaluate((t) => { try { runMemoVergeten(); } catch (_) {} window._gripCyc = null; go('maand'); try { closeSheet(); } catch (_) {} gripKiesTab(t); }, t);
module.exports = { boot, herlaad, tab, DAG, LEEF, BET };
