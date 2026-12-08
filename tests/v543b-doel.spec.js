/* v543b commit 0 (foutenlijst 64): de doel-editor bewaart elk veld van het oude doel, rekent in centen, toont bij besteden de netto
 * stand, en verplaats kent "niet toegewezen" ook als bestemming. Geconstrueerde standen; de back-up van 8 dec staat in v543b-doel-export. */
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const MAIN = 'NL01MAIN0000001111', LEEF = 'NL03LEEF0000003333', SAV = 'NL02SAVE0000002222';
function seed(o) { o = o || {};
  const tx = [{ id: 'i1', date: '2026-11-25', amount: 4000, acc: MAIN, name: 'Werkgever', desc: 'SALARIS LOON' },
    { id: 's0', date: '2026-11-26', amount: 500, acc: SAV, name: 'From Main to Savings' }, { id: 's0m', date: '2026-11-26', amount: -500, acc: MAIN, name: 'From Main to Savings' },
    { id: 'l0', date: '2026-11-26', amount: 200, acc: LEEF, name: 'From Main to Leefgeld' }, { id: 'l0m', date: '2026-11-26', amount: -200, acc: MAIN, name: 'From Main to Leefgeld' }].concat(o.tx || []);
  const set = Object.assign({ limit: 70, mode: 'begeleid', autoIncome: false, income: 4000, budgets: { boodschappen: 400 },
    manualBal: { [MAIN]: 3000, [LEEF]: 200, [SAV]: o.sav != null ? o.sav : 991 }, savingsAcc: { [SAV]: true }, nfToegewezen: 0, nfToegewezenMigrated: true, bufferNorm: 3,
    goals: [{ id: 'ginr', naam: 'Inrichting woning', doel: 5000, gespaard: o.gespaard != null ? o.gespaard : 991, besteden: true, streefdatum: '2027-06', startDatum: '2026-10-01', startStand: 100.5, woning: true }] }, o.set || {});
  return { minder_tx: JSON.stringify(tx.map(({ uit, ...t }) => Object.assign({ src: 'csv', refNums: [], desc: t.name + (uit ? ' UITDOEL' : '') }, t))), minder_ovr: '{}',
    minder_set: JSON.stringify(set), minder_own: JSON.stringify([MAIN, LEEF, SAV]), minder_accmeta: '{}', minder_plan: '{}' }; }
async function boot(page, o) {
  await page.addInitScript((d) => { if (!sessionStorage.getItem('b')) { for (const k in d) localStorage.setItem(k, d[k]); sessionStorage.setItem('b', '1'); } }, seed(o));
  await pinDatum(page, '2026-12-08');
  await page.goto('/index.html'); await page.waitForFunction(() => typeof saveGoal === 'function' && typeof TX !== 'undefined');
  await page.evaluate(() => { SET.uitDoel = {}; for (const t of TX) if (/UITDOEL/.test(t.desc || '')) { OVR[t.id] = 'shopping'; SET.uitDoel[t.id] = { doel: 'ginr', bedrag: -t.amount }; } save(); });
}
const AANK = [{ id: 'a1', date: '2026-12-08', amount: -7.95, acc: LEEF, name: 'Action 1408', uit: true }, { id: 'a2', date: '2026-12-08', amount: -26.36, acc: LEEF, name: 'Action 1408', uit: true }];
const bewaar = (page) => page.evaluate(() => { openGoal('ginr'); const veld = document.getElementById('gNu').value; saveGoal('ginr'); const g = SET.goals[0];
  return { veld, netto: planToeVan('ginr'), bruto: g.gespaard, besteden: g.besteden, startDatum: g.startDatum, startStand: g.startStand, woning: g.woning }; });

test('a - ongewijzigd opslaan bewaart besteden en elk ander veld, en de netto stand blijft', async ({ page }) => {
  await boot(page, { tx: AANK });
  const r = await bewaar(page);
  expect(r).toEqual({ veld: '956,69', netto: 956.69, bruto: 991, besteden: true, startDatum: '2026-10-01', startStand: 100.5, woning: true });
});
test('b - "Al gespaard" in centen: netto 900,25 intikken geeft bruto 900,25 + besteed', async ({ page }) => {
  await boot(page, { tx: AANK });
  const r = await page.evaluate(() => { openGoal('ginr'); document.getElementById('gNu').value = '900,25'; saveGoal('ginr'); return { netto: planToeVan('ginr'), bruto: SET.goals[0].gespaard }; });
  expect(r).toEqual({ netto: 900.25, bruto: 934.56 });
});
test('c - een nieuw doel begint in centen', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => { openGoal(); const z = (i, v) => { document.getElementById(i).value = v; }; z('gNaam', 'Fiets'); z('gDoel', '800'); z('gNu', '12,34'); z('gDatum', '2027-05');
    saveGoal(); const g = SET.goals.find((x) => x.naam === 'Fiets'); return { gespaard: g.gespaard, startStand: g.startStand }; });
  expect(r).toEqual({ gespaard: 12.34, startStand: 12.34 });
});
test('d - verplaats naar niet toegewezen: alleen de bron daalt, niets voorgekozen, gevolg en log', async ({ page }) => {
  await boot(page, { gespaard: 991, sav: 1020 });
  const r = await page.evaluate(() => { openPlanVerplaats('ginr');
    const opties = [...document.querySelectorAll('#planVerplaats [data-pvnaar]')].map((e) => [e.dataset.pvnaar, e.dataset.gekozen]);
    planVerplaatsNaar(PV_VRIJ); planVerplaatsBedrag('29');
    const gev = [...document.querySelectorAll('#planVerplaats [data-pvgevolg]')].map((e) => [e.dataset.pvgevolg, e.innerText.replace(/\s+/g, ' ')]);
    const vrij0 = pvVrij(); planVerplaatsZet(); const L = SET.planVerplaatsLog.slice(-1)[0];
    return { opties, gev, vrij0, vrij1: pvVrij(), inr: planToeVan('ginr'), log: { van: L.van, naar: L.naar, bedrag: L.bedrag, voor: L.voor, na: L.na } }; });
  expect(r.opties).toContainEqual(['__vrij', '0']); expect(r.opties.every((o) => o[1] === '0')).toBe(true);
  expect(r.gev.find((g) => g[0] === 'ginr')[1]).toMatch(/€991 → €962/);
  expect(r.gev.find((g) => g[0] === '__vrij')[1]).toMatch(/Niet toegewezen €29 → €58/);
  expect(r.inr).toBe(962); expect(r.vrij0).toBe(29); expect(r.vrij1).toBe(58);
  expect(r.log).toEqual({ van: 'ginr', naar: '__vrij', bedrag: 29, voor: { van: 991, naar: 29 }, na: { van: 962, naar: 58 } });
});
test('e - meer dan er bij de bron staat kan niet', async ({ page }) => {
  await boot(page, { gespaard: 50, sav: 1020 });
  const r = await page.evaluate(() => { openPlanVerplaats('ginr'); planVerplaatsNaar(PV_VRIJ); planVerplaatsBedrag('60'); return planVerplaatsReden(window._pv); });
  expect(r).toMatch(/Er staat €50 bij Inrichting woning/);
});
