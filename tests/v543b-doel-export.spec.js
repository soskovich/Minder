/* v543b commit 0 · op je back-up van 8 dec (MINDER_EXPORT_8DEC). Zonder die back-up skipt de test.
 *   MINDER_EXPORT_8DEC=C:/Users/Vincent/Downloads/minder-backup-2026-12-08_1.json TZ=Europe/Amsterdam npx playwright test tests/v543b-doel-export.spec.js --reporter=line */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const INR = 'gmvr79i5q';
async function laad(page) { const p = process.env.MINDER_EXPORT_8DEC; if (!p) return false; const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, '2026-12-08'); await page.goto('/index.html'); return true; }

test('v543b · 8 dec: Inrichting ongewijzigd opslaan houdt de stand op €956,53 en besteden aan', async ({ page }) => {
  test.setTimeout(180000); if (!(await laad(page))) { test.skip(); return; }
  const r = await page.evaluate((id) => { const voor = { netto: planToeVan(id), bruto: SET.goals.find((g) => g.id === id).gespaard };
    openGoal(id); const veld = document.getElementById('gNu').value; saveGoal(id); const g = SET.goals.find((x) => x.id === id);
    return { voor, veld, netto: planToeVan(id), bruto: g.gespaard, besteden: g.besteden, startDatum: g.startDatum }; }, INR);
  console.log('V543B DOEL ' + JSON.stringify(r));
  expect(r.voor).toEqual({ netto: 956.53, bruto: 3115 });
  expect(r.veld).toBe('956,53');   // tot v543b stond hier het bruto veld, 3115
  expect(r.netto).toBe(956.53); expect(r.bruto).toBe(3115); expect(r.besteden).toBe(true); expect(r.startDatum).toBe('2026-12-06');
});
test('v543b · 8 dec: verplaats €29 van Inrichting naar niet toegewezen', async ({ page }) => {
  test.setTimeout(180000); if (!(await laad(page))) { test.skip(); return; }
  const r = await page.evaluate((id) => { const A0 = spaarPlanAansl(); openPlanVerplaats(id);
    const kan = !!document.querySelector(`#planVerplaats [data-pvnaar="${PV_VRIJ}"]`); planVerplaatsNaar(PV_VRIJ); planVerplaatsBedrag('29');
    const gev = [...document.querySelectorAll('#planVerplaats [data-pvgevolg]')].map((e) => [e.dataset.pvgevolg, e.innerText.replace(/\s+/g, ' ')]);
    planVerplaatsZet(); const A1 = spaarPlanAansl(), L = SET.planVerplaatsLog.slice(-1)[0];
    return { kan, gev, inr: planToeVan(id), vrij0: A0.vrij, vrij1: A1.vrij, nog0: A0.nogTerug, nog1: A1.nogTerug, naar: L.naar, bedrag: L.bedrag }; }, INR);
  console.log('V543B VERPLAATS ' + JSON.stringify(r));
  expect(r.kan).toBe(true); expect(r.inr).toBe(927.53); expect(r.naar).toBe('__vrij'); expect(r.bedrag).toBe(29);
  /* GEMETEN: de €29 staat niet meer op je spaarrekening (de overboeking van 8 dec ging eruit), dus niet toegewezen blijft €0 en
     "nog terug" daalt met €29: wat je vrijmaakt lost eerst het verschil op */
  expect(r.vrij0).toBe(0); expect(r.vrij1).toBe(0); expect(Math.abs((r.nog0 - r.nog1) - 29)).toBeLessThan(0.5);
  expect(r.gev.find((g) => g[0] === INR)[1]).toMatch(/€956,53 → €927,53/);
  expect(r.gev.find((g) => g[0] === 'nogterug')).toBeTruthy();
});
