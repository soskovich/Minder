/* v542 · op je eigen back-ups van 4 en 6 dec: de voorautorisatie in de salarisverdeling, en de budgetbalk onder de drie tegels.
 * Zonder MINDER_EXPORT_6DEC (6 dec) of MINDER_EXPORT (4 dec) skipt de test. De back-ups komen nooit in de repo.
 *   MINDER_EXPORT_6DEC=C:/Users/Vincent/Downloads/minder-backup-2026-12-06.json MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-04.json TZ=Europe/Amsterdam npx playwright test tests/v542-export.spec.js --reporter=line
 * De verwachte waarden zijn de meting van de gebruiker op 715388d (budgetbalk) en op 715388d tegen 42f29d2 (deel 0):
 *   6 dec: budget 3.280, verwacht 3.160; vaste lasten +235, budget zonder uitgave −170, boven +237, onder −422, zonder 0 → chips −185, +235, −170;
 *          uit 1.074,96; dag 13 van 30; kop "€120 onder", groen. Leefgeld: rekAfgegaan 899,21 (schoon 258,88), al 398 (vervoer 185), verwachtSaldo −31,56.
 *   4 dec: budget 3.312, verwacht 3.134; vaste lasten +168, niet gebruikt −170, boven +266, onder −442 → chips −176, +168, −170; uit 945,23; "€178 onder", groen. */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const lees = (v) => { const p = process.env[v]; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}
const balk = (page) => page.evaluate(() => { const B = begBrug(maandVooruit()), st = (k) => { const x = B.stappen.find((s) => s.k === k); return x ? x.waarde : 0; };
  go('maand'); window._gripTab = 'zien'; renderMaand(); const e = document.querySelector('#gripBudgetBalk'), M = margeData();
  return { Bud: B.Bud, P: B.P, st: { vast: st('vast'), bzu: st('bzu'), boven: st('boven'), onder: st('onder'), zonder: st('zonder') },
    vs: +e.dataset.budgetbalk, bud: +e.dataset.bbbudget, verw: +e.dataset.bbverwacht, uit: +e.dataset.bbuit, dag: +e.dataset.bbdag, dagen: +e.dataset.bbdagen, kleur: e.dataset.bbkleur,
    kop: e.querySelector('[data-bbkop]').innerText, chips: [...e.querySelectorAll('[data-budgetchip]')].map((c) => [c.dataset.budgetchip, +c.dataset.bedrag]),
    onder: M.koppel ? M.koppel.onder : null, oud: !!document.querySelector('#gripZoDoorgaat'), zien: document.querySelector('#gripInhoud').innerText }; });
const bij = (a, b, t) => expect(Math.abs(a - b), `${a} tegen ${b}`).toBeLessThanOrEqual(t == null ? 1 : t);
const somChips = (R) => R.chips.reduce((a, c) => a + c[1], 0);

test('v542 · 6 dec: de voorautorisatie telt niet in de salarisverdeling, en de budgetbalk', async ({ page }) => {
  const d = lees('MINDER_EXPORT_6DEC'); if (!d) { test.skip(); return; }
  test.setTimeout(300000);
  await laad(page, d, process.env.MINDER_DAG_6DEC || '2026-12-06');
  /* punt 1: dezelfde meting als tests/wip/v542-meet.spec.js */
  const V = await page.evaluate(() => { const acc = OWN.find((a) => rekNaam(a) === 'Leefgeld'), SP = salPeriode();
    const R = rekVoorstelRuw(), r = R.rek.find((x) => x.acc === acc), pv = (r.potDelen || []).find((x) => x.k === 'vervoer');
    return { af: rekAfgegaan(acc, SP.cur.werkelijk, vandaagYMD(), new Set()), schoon: rekAfgegaan(acc, thisYM() + '-01', thisYM() + '-31', new Set(), true).v,
      al: (r.potDelen || []).reduce((a, x) => a + (+x.alPeriode || 0), 0), vervoer: pv ? pv.alPeriode : null, verwachtSaldo: r.verwachtSaldo,
      vor: TX.filter((t) => vorautWeg(t) && t.date >= SP.cur.start).length }; });
  console.log('V542 6DEC P1 ' + JSON.stringify(V));
  expect(V.vor).toBe(2);
  bij(V.af, 899.21, 0.01); bij(V.schoon, 258.88, 0.01); expect(V.al).toBe(398); expect(V.vervoer).toBe(185);
  /* v545 (punt 57) gemigreerd. Stond: verwachtSaldo -31,56. Staat nu: 7,61 (gemeten door de gebruiker op deze back-up: 7.614174914963506).
     Waarom: rekParen() telt alleen nog een paar waarvan beide kanten intern zijn, en daarmee valt EEN paar weg dat dit getal raakt:
     5 sep "From Buffer Rust to Leefgeld" +150 (Leefgeld, intern) tegen 7 sep "Naomie Jordan via Tikkie" -150 (Betaalrekening, overig).
     Als paar telde die Tikkie niet als uitgave op de Betaalrekening, dus het potje Overig stond vrijwel helemaal op Leefgeld; nu telt hij
     mee en schuift een deel van Overig naar de Betaalrekening, en Leefgeld verwacht minder uitgaven tot de storting. Nagerekend op de
     back-up van 11 dec afgekapt op 6 dec: met de oude regel min alleen dit paar is Leefgeld gelijk aan de nieuwe regel; elk ander weggevallen
     paar verandert niets. De voorautorisatie van Tango (5 dec, -150 en +64,41) blijft buiten de verdeling: vor 2 en vervoer 185 hierboven
     zijn ongewijzigd. */
  bij(V.verwachtSaldo, 7.61, 0.01);
  /* punt 2 */
  const R = await balk(page);
  console.log('V542 6DEC BALK ' + JSON.stringify(R));
  bij(R.Bud, 3280, 0); bij(R.P, 3160, 0);
  expect(R.st).toEqual({ vast: 235, bzu: -170, boven: 237, onder: -422, zonder: 0 });
  expect(R.bud).toBe(R.Bud); expect(R.verw).toBe(R.P);
  expect(R.chips).toEqual([['potjes', -185], ['vast', 235], ['bzu', -170]]);
  expect(somChips(R)).toBe(Math.round(R.vs)); bij(somChips(R), -120, 1);
  expect(R.kop).toBe('€120 onder'); expect(R.kleur).toBe('green');
  bij(R.uit, 1074.96, 0.01); expect(R.dag).toBe(13); expect(R.dagen).toBe(30);
  expect(Math.round(R.onder)).toBe(120);   // deel 3 van de koppelregel = de kop
  expect(R.oud).toBe(false); expect(R.zien).not.toMatch(/Als je zo doorgaat/);
  /* punt 3: Verzekeringen als vaste last (gemeten door de gebruiker met potAardSimuleer('verzekering','vast')): vaste lasten +235 → +65,
     budget zonder uitgave −170 → 0, boven/onder en verwacht 3.160 gelijk, marge 703 gelijk; daarna twee chips, potjes −185 en vaste lasten +65 */
  const Q = await page.evaluate(() => { const st = (B) => { const g = (x) => { const s = B.stappen.find((y) => y.k === x); return s ? s.waarde : 0; }; return { vast: g('vast'), bzu: g('bzu'), boven: g('boven'), onder: g('onder'), P: B.P }; };
    go('maand'); gripKiesTab('begrijpen'); const rij = document.querySelector('[data-begbzu="verzekering"]');
    const na = potAardSimuleer('verzekering', 'vast', () => ({ B: st(begBrug(maandVooruit())), marge: margeData().marge, chips: gripBudgetBalkData().chips.map((c) => [c.k, c.v]) }));
    return { klik: !!(rij && rij.getAttribute('onclick')), na }; });
  console.log('V542 6DEC P3 ' + JSON.stringify(Q));
  expect(Q.klik).toBe(true);
  expect(Q.na.B).toEqual({ vast: 65, bzu: 0, boven: 237, onder: -422, P: 3160 });
  bij(Q.na.marge, 703);
  expect(Q.na.chips).toEqual([['potjes', -185], ['vast', 65]]);
});

test('v542 · 4 dec: de budgetbalk', async ({ page }) => {
  const d = lees('MINDER_EXPORT'); if (!d) { test.skip(); return; }
  test.setTimeout(300000);
  await laad(page, d, process.env.MINDER_DAG || '2026-12-04');
  const R = await balk(page);
  console.log('V542 4DEC BALK ' + JSON.stringify(R));
  bij(R.Bud, 3312, 0); bij(R.P, 3134, 0);
  expect({ vast: R.st.vast, bzu: R.st.bzu, boven: R.st.boven, onder: R.st.onder }).toEqual({ vast: 168, bzu: -170, boven: 266, onder: -442 });
  expect(R.chips).toEqual([['potjes', -176], ['vast', 168], ['bzu', -170]]);
  expect(somChips(R)).toBe(Math.round(R.vs)); bij(somChips(R), -178, 1);
  expect(R.kop).toBe('€178 onder'); expect(R.kleur).toBe('green');
  bij(R.uit, 945.23, 0.01); expect(R.dag).toBe(11); expect(R.dagen).toBe(30);
  expect(Math.round(R.onder)).toBe(178);
  expect(R.oud).toBe(false);
});
