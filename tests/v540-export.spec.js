/* v540 · op je eigen back-up van 4 dec: de slotregel staat niet meer op Plan, de som staat als controle "Spaargeld sluit".
 * Zonder MINDER_EXPORT skipt hij. Het rapport staat in de uitvoer (console.log, "V540 ...").
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-04.json TZ=Europe/Amsterdam npx playwright test tests/v540-export.spec.js --reporter=line
 * Toetst: geen "Spaarrekeningen €X =" op Plan of Grip; de som sluit binnen EUR 1 (de eigenschap van v534); vrij boven EUR 10 staat als
 * "EUR X niet toegewezen · Wijs toe ›" (een keer), daaronder niets; niet verklaard staat als melding als hij niet sluit; Je cijfers en
 * Diagnose dragen "Spaargeld sluit" met dezelfde uitkomst als de run-controle `spaarslot`. De back-up komt nooit in de repo. */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
const DAG = process.env.MINDER_DAG || '2026-12-04';
async function laad(page, d) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, DAG);
  await page.goto('/index.html');
}

test('v540 · 4 dec op je back-up: Plan zonder slotregel, Diagnose met "Spaargeld sluit"', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(300000);
  await laad(page, d);
  const R = await page.evaluate(async () => {
    const L = lagenData(), S = spaarSlot(L);
    go('vooruit'); render(); const e = document.querySelector('#s-vooruit');
    const plan = e.innerText, v = e.querySelector('[data-spaarvrij]'), n = e.querySelector('[data-spaarnietsluit]');
    go('maand'); render(); const grip = document.querySelector('#s-maand').innerText;
    runControles('test'); const u = (SET.controles.uitkomst || []).find((x) => x.id === 'spaarslot');
    openJeCijfers(); const c = document.querySelector('#jeCijfers [data-spaarsluit]'); const cij = c ? { st: c.dataset.spaarsluit, tekst: c.innerText } : null; closeSheet();
    await diagOpen(); const g = document.querySelector('#controleDiag [data-spaarsluit]'); const dg = g ? g.dataset.spaarsluit : null; closeSheet();
    return { L: { miss: L.saldoMiss || L.geenSpaar, saldo: S.saldo, b: S.beschermen, dl: S.doelen, vrij: S.vrij, nv: S.nietVerklaard, sluit: S.sluit },
      vrij: v ? v.innerText : null, nietsluit: n ? n.innerText : null, slotPlan: /Spaarrekeningen €[\d.,]+ =/.test(plan), slotGrip: /Spaarrekeningen €[\d.,]+ =/.test(grip),
      nToe: (plan.match(/niet toegewezen/g) || []).length, u: u && { status: u.status, tekst: u.tekst }, cij, dg }; });
  console.log('V540 SOM ' + JSON.stringify(R.L));
  console.log('V540 PLAN vrij: ' + JSON.stringify(R.vrij) + ' · niet sluit: ' + JSON.stringify(R.nietsluit));
  console.log('V540 CONTROLE ' + JSON.stringify(R.u) + ' · Je cijfers: ' + (R.cij && R.cij.st) + ' · Diagnose: ' + R.dg);
  if (R.cij) console.log('V540 JE CIJFERS\n' + R.cij.tekst);
  expect(R.L.miss, 'het spaarsaldo is bekend').toBe(false);
  expect(Math.abs(R.L.saldo - (R.L.b + R.L.dl + R.L.vrij + R.L.nv)), 'de som sluit (v534)').toBeLessThan(1);
  expect(R.slotPlan, 'geen slotregel op Plan').toBe(false); expect(R.slotGrip, 'geen slotregel op Grip').toBe(false);
  if (R.L.vrij > 10) { expect(R.vrij).toMatch(/niet toegewezen/); expect(R.vrij).toMatch(/Wijs toe ›/); expect(R.nToe).toBe(1); }
  else expect(R.vrij).toBe(null);
  if (R.L.sluit) expect(R.nietsluit).toBe(null); else expect(R.nietsluit).toMatch(/Je spaargeld sluit niet/);
  const st = R.L.sluit ? 'klopt' : 'wacht';
  expect(R.u && R.u.status).toBe(st); expect(R.cij && R.cij.st).toBe(st); expect(R.dg).toBe(st);
});
