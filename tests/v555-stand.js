/* v555: GECONSTRUEERD op tests/v553a-stand.js (periode 24 dec – 24 jan, salaris op 21 dec, de vorige periode vanaf 24 nov); verzonnen namen en
   bedragen, niets uit een back-up. Erbij:
   - twee herkende vaste lasten via SEPA-incasso op de 27e, betaald in sep, okt en nov: "Zorgpolis Voorbeeld" EUR 164 en "Regeling Voorbeeld" EUR 66.
     27 dec 2026 is een ZONDAG na twee feestdagen: de verwachte dag plus twee bankwerkdagen is dinsdag 29 dec;
   - Boodschappen boven tempo, met een vergelijking: deze periode 1x Slagerij Voorbeeld en 1x Markt Voorbeeld, in dezelfde dagen van de vorige
     periode alleen Markt Voorbeeld (o.geenTempo: zonder);
   - de periode is bevestigd, dus geen kaart "Nieuwe periode" boven Wat nu opvalt;
   - o.vvpot: een verwachte vaste last vanaf 15 jan in een potje dat te laag is (de potjevraag);
   - o.over: een aankoop van EUR 29,04 uit het doel "Inrichting Voorbeeld" (besteden), betaald van Leefgeld, zonder overboeking van de
     spaarrekening (saldo 5.000 = noodfonds 4.000 + dit doel 1.000): de melding "maak EUR 29,04 over";
   - o.tempo2: ook Uit eten boven tempo, met een vergelijking;
   - o.actie: een te verhogen automatische overboeking naar Reserveringen (de melding in "Kloppen mijn gegevens?"). */
const S = require('./v553a-stand');
const { BET, LEEF } = S;
async function boot(page, dag, o) {
  o = o || {};
  await S.boot(page, dag);
  await page.evaluate(({ dag, o, BET, LEEF }) => {
    let i = 0; const add = (acc, d, a, n, ds, cat) => { if (d > dag) return; const t = { id: 'v555' + (i++), date: d, amount: -a, acc, name: n, desc: ds + ' ' + n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = cat; };
    for (const m of ['09', '10', '11']) { add(BET, `2026-${m}-27`, 164, 'Zorgpolis Voorbeeld', 'SEPA INCASSO', 'verzekering'); add(BET, `2026-${m}-27`, 66, 'Regeling Voorbeeld', 'SEPA INCASSO', 'verzekering'); }
    if (!o.geenTempo) { add(LEEF, '2026-11-25', 63, 'Markt Voorbeeld', 'BEA, Betaalpas', 'boodschappen'); add(LEEF, '2026-12-24', 130, 'Markt Voorbeeld', 'BEA, Betaalpas', 'boodschappen'); add(LEEF, '2026-12-26', 60, 'Slagerij Voorbeeld', 'BEA, Betaalpas', 'boodschappen'); }
    SET.potWekelijks = Object.assign({}, SET.potWekelijks, { boodschappen: true });
    if (o.vvpot) SET.vastVerwacht = (SET.vastVerwacht || []).concat([{ id: 'vv555', naam: 'Aanslag Voorbeeld', bedrag: 50, ritme: 1, eerste: '2027-01-15', laatste: '', rest: null, cat: 'belasting', acc: BET, schatting: true, op: '2026-12-01' }]);
    if (o.tempo2) { add(LEEF, '2026-11-25', 20, 'Bistro Voorbeeld', 'BEA, Betaalpas', 'uiteten'); add(LEEF, '2026-12-26', 70, 'Bistro Voorbeeld', 'BEA, Betaalpas', 'uiteten');
      SET.budgets = Object.assign({}, SET.budgets, { uiteten: 100 }); SET.potWekelijks = Object.assign({}, SET.potWekelijks, { uiteten: true }); }
    if (o.over) { add(LEEF, '2026-12-28', 29.04, 'Bouwmarkt Voorbeeld', 'BEA, Betaalpas', 'shopping'); const t = TX[TX.length - 1];
      SET.uitDoel = Object.assign({}, SET.uitDoel, { [t.id]: { doel: 'g555', bedrag: 29.04 } });
      SET.goals = (SET.goals || []).concat([{ id: 'g555', naam: 'Inrichting Voorbeeld', doel: 90000, gespaard: 1000, besteden: true, streefdatum: '2027-12' }]); }
    SET.overboekActie = o.actie ? { res: { rekening: 'Reserveringen', totaal: 298, op: '2026-12-25' } } : {};
    periodeBevestigZet('2026-11'); periodeBevestigZet(periodeVan(dag).ym); try { closeSheet(); } catch (_) {}
    TX.sort((a, b) => a.date.localeCompare(b.date)); save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
  }, { dag, o, BET, LEEF });
}
/* Grip › Zien tekenen, met de echte meting (gripZienPas) */
const zien = async (page) => { await page.evaluate(() => { try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null; go('maand'); window._gripTab = 'zien'; renderMaand(); closeSheet(); }); await page.waitForTimeout(250); };
/* wat je echt ziet: innerText van de zichtbare rijen, en of de tekst binnen de kaart valt */
const kaart = (page) => page.evaluate(() => { const o = document.getElementById('gripOpvalt'), z = [...o.querySelectorAll(':scope > [data-opvalt]')].filter((e) => e.offsetHeight > 0), nog = o.querySelector('[data-opvaltnog]');
  return { n: +o.dataset.opvaltn, kop: o.querySelector('[data-opvaltkop]').innerText.replace(/\s+/g, ' ').trim(), kopLinks: o.querySelectorAll('[data-opvaltkop] [role="button"]').length, zicht: z.map((e) => e.dataset.opvaltsoort), tekst: z.map((e) => e.innerText.replace(/\s+/g, ' ').trim()),
    nog: nog ? +nog.dataset.opvaltnog : 0, nogTekst: nog ? nog.innerText.replace(/\s+/g, ' ').trim() : '', verborgen: [...o.querySelectorAll('[data-opvaltr3],[data-opvaltnogrijen]')].filter((e) => getComputedStyle(e).display === 'none').length,
    krap: document.getElementById('gripInhoud').classList.contains('zien-krap'), kort: o.querySelectorAll('[data-opvaltkort]').length,
    verg: z.filter((e) => e.dataset.opvaltsoort === 'tempo').map((e) => { const v = e.querySelector('[data-opvaltverg]'); if (!v) return null; const b = v.getBoundingClientRect(), k = v.closest('[data-opvaltr3],[data-opvaltr2]').getBoundingClientRect(); return { t: v.innerText.replace(/\s+/g, ' '), in: b.width > 0 && b.right <= k.right + 1 }; }) }; });
module.exports = { boot, zien, kaart, BET, LEEF };
