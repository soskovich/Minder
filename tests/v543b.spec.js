/* v543b: centen in de toewijzing (foutenlijst 62), "niet toegewezen" gesplitst in vrij en nog over te maken (63), en de lijst
 * "Gekozen" bij stortingen (61). Geconstrueerde standen; de back-up van 8 dec staat in v543b-export.spec.js. */
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const { kaalBron } = require('./bron-kaal');
const fs = require('fs'), path = require('path');
const BRON = kaalBron(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
const MAIN = 'NL01MAIN0000001111', LEEF = 'NL03LEEF0000003333', SAV = 'NL02SAVE0000002222', G = 'ginr';
/* Inrichting op "besteden" met 991 toegewezen en 991 op de spaarrekening; aankopen uit het doel van Leefgeld. */
function seed(o) {
  o = o || {};
  const tx = [{ id: 'i1', date: '2026-11-25', amount: 4000, acc: MAIN, name: 'Werkgever', desc: 'SALARIS LOON', src: 'csv', refNums: [] },
    { id: 's0', date: '2026-11-26', amount: 500, acc: SAV, name: 'From Main to Savings', desc: 'From Main to Savings', src: 'csv', refNums: [] },
    { id: 's0m', date: '2026-11-26', amount: -500, acc: MAIN, name: 'From Main to Savings', desc: 'From Main to Savings', src: 'csv', refNums: [] },
    { id: 'l0', date: '2026-11-26', amount: 200, acc: LEEF, name: 'From Main to Leefgeld', desc: 'From Main to Leefgeld', src: 'csv', refNums: [] },
    { id: 'l0m', date: '2026-11-26', amount: -200, acc: MAIN, name: 'From Main to Leefgeld', desc: 'From Main to Leefgeld', src: 'csv', refNums: [] }].concat(o.tx || []);
  const set = Object.assign({ limit: 70, mode: 'begeleid', autoIncome: false, income: 4000, budgets: { boodschappen: 400 },
    manualBal: Object.assign({ [MAIN]: 3000, [LEEF]: 200, [SAV]: 991 }, o.bal || {}), savingsAcc: { [SAV]: true }, nfToegewezen: 0, nfToegewezenMigrated: true, bufferNorm: 3,
    goals: [{ id: G, naam: 'Inrichting woning', doel: 5000, gespaard: o.gespaard != null ? o.gespaard : 991, besteden: true, streefdatum: '2027-06' }],
  }, o.set || {});
  return { minder_tx: JSON.stringify(tx.map(({ uit, ...t }) => Object.assign({ src: 'csv', refNums: [], desc: t.name + (uit ? ' UITDOEL' : '') }, t))), minder_ovr: '{}',
    minder_set: JSON.stringify(set), minder_own: JSON.stringify([MAIN, LEEF, SAV]), minder_accmeta: '{}', minder_plan: '{}' };
}
async function boot(page, o, dag) {
  await page.addInitScript((d) => { if (!sessionStorage.getItem('b')) { for (const k in d) localStorage.setItem(k, d[k]); sessionStorage.setItem('b', '1'); } }, seed(o));
  await pinDatum(page, dag || '2026-12-08');
  await page.goto('/index.html'); await page.waitForFunction(() => typeof spaarPlanAansl === 'function' && typeof TX !== 'undefined');
  /* categorize() herschrijft de id (txId), dus de markering "uit het doel" gaat op de omschrijving en wordt na de boot gezet */
  await page.evaluate(() => { SET.uitDoel = {}; for (const t of TX) if (/UITDOEL/.test(t.desc || '')) { OVR[t.id] = 'shopping'; SET.uitDoel[t.id] = { doel: 'ginr', bedrag: -t.amount }; } save(); });
}
const AANK = [{ id: 'a1', date: '2026-12-08', amount: -7.95, acc: LEEF, name: 'Action 1408', uit: true },
              { id: 'a2', date: '2026-12-08', amount: -26.36, acc: LEEF, name: 'Action 1408', uit: true }];

test.describe('1 - een toewijzing rekent in centen (foutenlijst 62)', () => {
  test('a - 991 − 34,31 = 956,69, niet 957, op elke plek van de keten', async ({ page }) => {
    await boot(page, { tx: AANK });
    const r = await page.evaluate(() => { const P = allocatePlan(), TK = planTekort(P), SE = planStandEind(P), A = spaarPlanAansl(P, SE), id = 'ginr';
      return { map: planMap()[id].gespaard, tk: TK.toe, se: SE.per[id].geld, toe: A.toe, doel: A.doelen.find((d) => d.id === id).toegewezen, vrijOud: A.vrij, vrijDoel: vrijDoel(id) }; });
    expect(r).toEqual({ map: 956.69, tk: 956.69, se: 956.69, toe: 956.69, doel: 956.69, vrijOud: 34.31, vrijDoel: 956.69 });
  });
  test('b - het noodfonds draagt zijn centen: 2.929,12 blijft 2.929,12', async ({ page }) => {
    await boot(page, { gespaard: 0, bal: { [SAV]: 3000 }, set: { nfToegewezen: 2929.12, nfDoelVast: 4000 } });
    const r = await page.evaluate(() => ({ nf: planMap()[PLAN_NF].gespaard, bij: nfGespaardBij(4000), vrij: spaarPlanAansl().vrij }));
    expect(r).toEqual({ nf: 2929.12, bij: 2929.12, vrij: 70.88 });
  });
  test('c - een schrijver bewaart centen: verdelen tot een doel telt op zonder afronding', async ({ page }) => {
    await boot(page, { gespaard: 100.5 });
    const g = await page.evaluate(() => { planToeZet('ginr', planToeVan('ginr') + 10.25); return SET.goals[0].gespaard; });
    expect(g).toBe(110.75);
  });
});
