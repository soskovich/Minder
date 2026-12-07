// v543 deel 0: per bedragveld "12,50", "1.234" en "abc" invullen en lezen wat er opgeslagen wordt.
const { test, expect } = require('../klok');
const MAIN='NL01MAIN0000001111', SAV='NL02SAVE0000002222';
function seed(){ const tx=[{id:'i1',date:'2026-10-25',amount:4000,acc:MAIN,name:'Werkgever',desc:'SALARIS LOON',src:'csv',refNums:[]}];
 const set={limit:70,mode:'begeleid',autoIncome:false,income:4000,manualBal:{[MAIN]:3000,[SAV]:5000},budgets:{boodschappen:400},savingsAcc:[SAV],
  debts:[{id:'d1',naam:'Lening',rest:5000,perMaand:100,rente:3,type:'lening'}],goals:[{id:'g1',naam:'Auto',doel:15000,gespaard:0,streef:'2027-10'}],nfToegewezen:0};
 return {minder_tx:JSON.stringify(tx),minder_ovr:'{}',minder_set:JSON.stringify(set),minder_own:JSON.stringify([MAIN,SAV]),minder_accmeta:'{}',minder_plan:'{}'}; }
test('meting', async ({page})=>{
 await page.addInitScript(d=>{for(const k in d)localStorage.setItem(k,d[k]);},seed());
 await page.goto('/index.html'); await page.waitForFunction(()=>typeof numIn==='function');
 const r=await page.evaluate(()=>{ const out={};
  for(const s of ['12,50','12.50','1.234,50','1234,5','1.234','','abc']) out['numIn '+JSON.stringify(s)]=numIn(s);
  const zet=(id,v)=>{const e=document.getElementById(id); e.value=v;};
  for(const v of ['12,50','1.234']){
   openIrregular(); zet('irNaam','X'); zet('irMaand','2026-12'); zet('irBedrag',v); saveIrregular(''); out['irregular '+v]=(SET.irregularIncome||[]).slice(-1)[0]?.amount;
   setCatBudget('uiteten',v); out['budget nieuw '+v]=SET.budgets.uiteten; delete SET.budgets.uiteten;
   openDebt('d1'); zet('dRest',v); saveDebt('d1'); out['schuld rest '+v]=SET.debts[0].rest;
  }
  return out; });
 console.log(JSON.stringify(r,null,1));
});
