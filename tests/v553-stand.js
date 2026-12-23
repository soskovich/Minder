/* v553: het betaalplan, op v538-stand (GECONSTRUEERD, verzonnen namen en bedragen; de echte back-up van 22 dec staat alleen bij de
   gebruiker). Klok 22 dec 2026; het salaris van januari kwam vroeg binnen op 21 dec, dus het volgende salaris is dat van 25 jan en de
   komende betalingen lopen tot en met 25 jan. Vier reserveringen in de vorm van de opdracht: een Klarna-termijn bij een inrichtingsdoel,
   een online bestelling en een winkelaankoop bij dezelfde winkel (twee partijen), en een post die je uit het salaris van die maand betaalt.
   o.zonderGeschiedenis: geen eerdere betalingen bij de winkel (de afschrijfrekening is dan onbekend). */
const S = require('./v538-stand');
const RESV = 'NL01RESV0000003333', LEEF = 'NL01LEEF0000004444', MAIN = S.MAIN, BET = S.BET, SPAAR = S.SPAAR;
async function boot(page, o) {
  o = o || {};
  await S.boot(page, { dag: o.dag || '2026-12-22' });
  await page.evaluate(({ o, RESV, LEEF, MAIN, BET }) => {
    const add = (acc, d, a, n, cat) => { const t = { id: 'v553' + acc.slice(-4) + d + Math.round(Math.abs(a) * 100) + n.slice(0, 4), date: d, amount: a, acc, name: n, desc: n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); if (cat) OVR[t.id] = cat; TX.push(t); return t; };
    if (!o.zonderGeschiedenis) {
      add(BET, '2026-10-01', -599.33, 'Klarna Bank AB', 'shopping');
      add(BET, '2026-12-04', -129.99, 'IKEA BV', 'shopping');
      add(LEEF, '2026-12-12', -34.5, 'IKEA', 'shopping');
      add(RESV, '2026-11-20', -250, 'Advocaat Smit', 'overig');
    }
    /* het salaris van januari, vroeg binnen op 21 dec */
    const sl = salBron().sl; const t = Object.assign({}, sl, { id: 'v553sal1221', date: '2026-12-21' }); categorize(t); t.id = 'v553sal1221'; TX.push(t);
    SET.resAcc = RESV;
    const g = SET.goals.find((x) => x.id === 'iw'); g.naam = 'Inrichting woning';
    save(); try { runMemoVergeten(); } catch (_) {}
    g.gespaard = Math.round((g.gespaard - vrijDoel('iw') + (o.vrij != null ? o.vrij : 463)) * 100) / 100;
    SET.reserveringen = [
      { id: 'kla', naam: 'Inrichting woning (Klarna)', bedrag: 550, vervalmaand: '2026-12', dag: 28, intervalM: 0, cat: 'shopping', partij: o.partij === false ? undefined : 'Klarna Bank AB' },
      { id: 'iko', naam: 'IKEA bestelling', bedrag: 446, vervalmaand: '2027-01', dag: 7, intervalM: 0, cat: 'shopping', partij: 'IKEA BV' },
      { id: 'ikw', naam: 'Ikea winkel', bedrag: 148, vervalmaand: '2027-01', dag: 14, intervalM: 0, cat: 'shopping', partij: 'IKEA' },
      { id: 'adv', naam: 'Advocaat', bedrag: 1464, vervalmaand: '2027-01', dag: 25, intervalM: 0, cat: '', uitSalaris: true },
    ];
    for (const r of SET.reserveringen) if (r.partij === undefined) delete r.partij;
    /* de stand op de dag voor het salaris per rekening (eind): het saldo wordt zo gezet dat totSalarisData().eind precies dat bedrag is.
       Standaard: Betaalrekening alleen zijn buffer (geen overschot), Leefgeld EUR 311 overschot boven de buffer, de salarisrekening EUR 222
       boven de buffer, en de twee rekeningen eromheen leeg */
    const doel = Object.assign({ [BET]: 'buf', [LEEF]: 311, [MAIN]: 222, [RESV]: 0, NL00RESV0000000077: 0 }, o.eind || {});
    SET.manualBal = Object.assign({}, SET.manualBal, { [RESV]: 0, NL00RESV0000000077: 0 });
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {}
    const R = bpRekeningen().rek;
    for (const r of R) { const d = doel[r.acc]; if (d == null) continue; const e = d === 'buf' ? r.buffer : (r.acc === RESV || r.acc === 'NL00RESV0000000077') ? 0 : r.buffer + d;
      SET.manualBal[r.acc] = Math.round((r.nodig + e) * 100) / 100; }
    Object.assign(SET.manualBal, o.saldi || {});
    /* o.extra: een verwacht eenmalig inkomen op 23 dec, zodat je betaalrekeningen in de projectie boven nul blijven (het plan zelf verandert niet) */
    if (o.extra) SET.irregularIncome = [{ id: 'v553ir', naam: 'Eenmalig', ym: '2026-12', dag: 23, amount: o.extra }];
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, { o, RESV, LEEF, MAIN, BET });
}
module.exports = { boot, RESV, LEEF, MAIN, BET, SPAAR };
