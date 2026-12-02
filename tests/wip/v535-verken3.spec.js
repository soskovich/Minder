const { test } = require('../klok');
const S = require('../v535-stand');
test('verken3', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-03' });
  console.log(await page.evaluate(() => { const PW = lagenPeriode(); let C=null; try{ C=salSplitCfg(); }catch(e){}
    const sav=[...n26SavingsAccounts()];
    const st = telbareTx().filter(t=>C && salSplitStorting(t,C)).map(t=>t.date);
    const dep = telbareTx().filter(t=>t.amount>0 && sav.includes(t.acc) && t.date>='2026-11-20').map(t=>[t.date,t.amount,t.name]);
    return JSON.stringify({PW:PW&&[PW.start,PW.eind], C:!!C, st, sav, dep, salAcc:(SET.salVerdeling||{}).salAcc}); }));
});
