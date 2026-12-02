const { test } = require('../klok');
const S = require('../v535-stand');
test('verken4', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-03' });
  console.log(await page.evaluate(({ BET }) => {
    const add = (d, a, n) => { const t = { id: 'ab' + d + a, date: d, amount: -a, acc: BET, name: n, desc: n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'abonnement'; };
    add('2026-11-26', 14, 'Netflix'); add('2026-12-02', 5, 'Icloud'); delete SET.budgets.abonnement; delete (SET.budgetsNext||{}).abonnement; save();
    const lees = () => { const L = gripLetOpItems(maandMetAfspraak(maandMetAccept(maandRegels()).concat(maandStructureel())), valtOpSignals(thisYM()), []).filter(x => x.key === 'abonnement').map(x => x.naam + ' | ' + x.sub);
      let Lk = null; try { Lk = lekSignaal(thisYM(), budgetFlaggedCats(thisYM())); } catch (e) {} return { L, kind: Lk && Lk.kind, cat: Lk && Lk.cat, budgets: (SET.budgets||{}).abonnement, next: (SET.budgetsNext||{}).abonnement, potMaand: potHuidigeMaand(), thisYM: thisYM(), dec: Math.round(catSpendMap(thisYM()).abonnement||0) }; };
    const a = lees(); setCatBudget('abonnement', '14'); const b = lees();
    return JSON.stringify({ zonderPotje: a, naPotje14: b });
  }, { BET: S.BET }));
});
