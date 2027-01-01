/* v541b · op je eigen back-up van 6 dec: geen voorautorisatie in de kasstroom, de koppelregel in drie delen, de inleg per laag.
 * Zonder MINDER_EXPORT_6DEC skipt hij. De back-up komt nooit in de repo.
 *   MINDER_EXPORT_6DEC=C:/Users/Vincent/Downloads/minder-backup-2026-12-06.json TZ=Europe/Amsterdam npx playwright test tests/v541b-export.spec.js --reporter=line
 * GEMETEN op 6 dec (de opdracht van v541b): begin 4.587,51, netto −226,51, aanvoer 2.568,51, marge 702,51, rest 1,41. Op 2a3d840 was het
 * marge 617 met "Rest −€84,18": de voorautorisatie van Tango (5 dec, −150 en +64,41 naast de betaling −85,59) telde mee in de kasstroom. */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT_6DEC; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
const DAG = process.env.MINDER_DAG_6DEC || '2026-12-06';
async function laad(page, d) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, DAG);
  await page.goto('/index.html');
}

test('v541b · 6 dec op je back-up: marge 703 zonder de voorautorisatie, de koppelregel in drie delen, de inleg per laag', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(300000);
  await laad(page, d);
  const R = await page.evaluate(() => { const M = margeData(), T = periodeTegelData();
    go('maand'); render(); const zd = document.querySelector('#gripBudgetBalk');   // v542: de budgetbalk (was #gripZoDoorgaat)
    go('ins'); render(); const ki = document.querySelector('#insInkomen');
    openMarge(); const s = document.querySelector('#margeSheet'), k = s.querySelector('[data-margekoppel]');
    s.querySelector('[data-margesom="inleg"]').click();
    const rijen = [...s.querySelectorAll('[data-margelaag]')].map((e) => ({ k: e.dataset.margelaag, plan: +e.dataset.plan }));
    const r = { begin: M.begin, netto: M.netto, aanvoer: M.aanvoer, inleg: M.inleg, marge: M.marge, salaris: M.salaris, K: M.koppel, kop: k.innerText,
      restRegel: !!s.querySelector('[data-margerest]'), rijen, vor: M.geboekt.filter((t) => vorautWeg(t)).length,
      kaart: ki ? { verg: +ki.dataset.inkverg, een: +ki.dataset.inkeenmalig } : { verg: T.ink.verg, een: T.ink.eenmalig },
      zdv: zd ? +zd.dataset.budgetbalk : null };
    closeSheet(); return r; });
  console.log('V541B ' + JSON.stringify({ begin: R.begin, netto: R.netto, aanvoer: R.aanvoer, marge: R.marge, K: R.K, kaart: R.kaart, rijen: R.rijen }));
  console.log('V541B KOPPEL ' + R.kop);
  const bij = (a, b, t) => expect(Math.abs(a - b), `${a} tegen ${b}`).toBeLessThanOrEqual(t == null ? 1 : t);
  /* 1 · de voorautorisatie telt niet */
  expect(R.vor).toBe(0);
  bij(R.marge, 703); bij(R.begin, 4587.51, 0.01); bij(R.netto, -226.51, 0.01); bij(R.aanvoer, 2568.51, 0.01);
  expect(Math.abs(R.K.rest)).toBeLessThan(2); expect(R.restRegel).toBe(false);
  /* 2 · drie delen: 70 + 511 + 120, plus de rest is de marge */
  expect(Math.abs(R.K.vastNa + R.K.extra + R.K.onder + R.K.rest - R.marge)).toBeLessThan(0.02);
  expect(Math.round(R.K.extra)).toBe(R.kaart.verg + R.kaart.een);
  expect(Math.round(R.K.onder)).toBe(-R.zdv);
  expect(R.kop).toBe('Waarom €703 over: €70 over uit je vaste salaris na budget en inleg, €511 uit vergoedingen en eenmalig, en €120 onder budget.');
  /* 3 · de inleg per laag, ook Beschermen */
  expect(R.rijen).toEqual([{ k: 'beschermen', plan: 1630 }, { k: 'reserveren', plan: 36 }, { k: 'doelen', plan: 0 }, { k: 'groeien', plan: 200 }]);
  bij(R.rijen.reduce((a, x) => a + x.plan, 0), R.inleg, 0.01);
});
