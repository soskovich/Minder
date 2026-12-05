/* v540: de stand van 5 dec (GECONSTRUEERD, de echte staat alleen op het toestel): v535-stand op 5 dec, met de losse storting van
   EUR 86,47 van Main naar Instant Savings, de toewijzingen zo gezet dat noodfonds EUR 2.929 en doelen (Inrichting) EUR 905 is, en het
   saldo van de spaarrekening zo dat er EUR 86,47 vrij staat: saldo EUR 3.920,47, niet verklaard EUR 0. */
const S = require('./v535-stand');
async function boot(page, o) {
  o = o || {};
  await S.boot(page, { dag: o.dag || '2026-12-05' });
  await page.evaluate(({ MAIN, SPAAR, vrij }) => {
    const add = (acc, a, n) => { const t = { id: 'v540st' + acc.slice(-4) + (a < 0 ? 'u' : 'i'), date: '2026-12-03', amount: a, acc, name: n, desc: 'From Main to Instant Savings', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); return t; };
    add(MAIN, -86.47, 'Instant Savings'); window.__st = add(SPAAR, 86.47, 'Salarisrekening').id;
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {}
    planToeZet(PLAN_NF, 2929); planToeZet('iw', 905); save(); try { runMemoVergeten(); } catch (_) {}
    /* het saldo zo dat saldo = noodfonds + doelen + vrij */
    const L = lagenData(); SET.manualBal[SPAAR] = Math.round((accBalance(SPAAR) + (L.beschermen + L.doelen + vrij) - L.saldo) * 100) / 100;
    save(); try { runMemoVergeten(); } catch (_) {} render();
  }, { MAIN: S.MAIN, SPAAR: S.SPAAR, vrij: o.vrij == null ? 86.47 : o.vrij });
}
module.exports = { boot, MAIN: S.MAIN, SPAAR: S.SPAAR, BET: S.BET };
