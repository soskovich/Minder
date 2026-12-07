// v543 (onderhoud 6): de ene bedrag-parser, de storting met bestemming, voorautorisatie in de rest, en vier kleine punten.
const { test, expect } = require('./klok');
const { kaalBron } = require('./bron-kaal');
const fs = require('fs'), path = require('path');
const BRON = kaalBron(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
const MAIN='NL01MAIN0000001111', SAV='NL02SAVE0000002222';
function seed(extra){ const tx=[{id:'i1',date:'2026-10-25',amount:4000,acc:MAIN,name:'Werkgever',desc:'SALARIS LOON',src:'csv',refNums:[]}];
  const set=Object.assign({limit:70,mode:'begeleid',autoIncome:false,income:4000,manualBal:{[MAIN]:3000,[SAV]:5000},budgets:{boodschappen:400},savingsAcc:[SAV],
    debts:[{id:'d1',naam:'Lening',rest:5000,perMaand:100,rente:3,type:'lening'}],goals:[{id:'g1',naam:'Auto',doel:15000,gespaard:0,streef:'2027-10'}],nfToegewezen:0}, extra||{});
  return {minder_tx:JSON.stringify(tx),minder_ovr:'{}',minder_set:JSON.stringify(set),minder_own:JSON.stringify([MAIN,SAV]),minder_accmeta:'{}',minder_plan:'{}'}; }
async function boot(page, extra){ await page.addInitScript(d=>{for(const k in d)localStorage.setItem(k,d[k]);},seed(extra));
  await page.goto('/index.html'); await page.waitForFunction(()=>typeof bedragIn==='function'&&typeof TX!=='undefined'); }

test.describe('1 - de ene bedrag-parser', () => {
  test('a - bedragIn leest de vormen uit de opdracht, en null bij leeg of geen bedrag', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => ['12,50','12.50','1.234,50','1234,5','1.234','12.500.000','3.5','€ 12,50','','  ','abc','12x','1,2,3',',','.'].map(s=>[s,bedragIn(s)]));
    expect(Object.fromEntries(r)).toEqual({'12,50':12.5,'12.50':12.5,'1.234,50':1234.5,'1234,5':1234.5,'1.234':1234,'12.500.000':12500000,'3.5':3.5,'€ 12,50':12.5,
      '':null,'  ':null,'abc':null,'12x':null,'1,2,3':null,',':null,'.':null});
    // numIn leest bedragIn met 0 als terugval; een JS-getal gaat ongemoeid door
    expect(await page.evaluate(() => [numIn('abc'), numIn('1.234'), bedragIn(12.345)])).toEqual([0, 1234, 12.345]);
  });
  test('b - numIn rekent niets zelf: hij leest bedragIn', async ({ page }) => {
    const i = BRON.indexOf('const numIn='); expect(i).toBeGreaterThan(0);
    const src = BRON.slice(i, BRON.indexOf('\n', i));
    expect(src).toContain('bedragIn(');
    expect(src).not.toContain('parseFloat');
  });
  for (const [inv, verw] of [['12,50', 12.5], ['1.234', 1234]]) {
    test(`c - "${inv}" komt in elk genoemd veld binnen als ${verw}`, async ({ page }) => {
      await boot(page);
      const r = await page.evaluate((v) => { const zet=(id,x)=>{document.getElementById(id).value=x;}; const o={};
        openIrregular(); zet('irNaam','Vakantiegeld'); zet('irMaand','2026-12'); zet('irBedrag',v); saveIrregular(''); o.eenmalig=SET.irregularIncome.slice(-1)[0].amount;
        setCatBudget('uiteten', v); o.budget=SET.budgets.uiteten;
        openDebt('d1'); zet('dRest', v); saveDebt('d1'); o.schuld=SET.debts[0].rest;
        contantTellen(); zet('contInput', v); contantOpslaan(); o.contant=contantVerwacht();
        openSpaarToewijs(); spaarToewijsVeld('g1', v); o.wijstoe=spaarToewijsData().som;
        return o; }, inv);
      expect(r).toEqual({ eenmalig: verw, budget: verw, schuld: verw, contant: verw, wijstoe: verw });
    });
  }
  test('d - "abc" slaat niets op en zegt waarom', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const zet=(id,x)=>{document.getElementById(id).value=x;}; const o={};
      const n0=(SET.irregularIncome||[]).length;
      openIrregular(); zet('irNaam','X'); zet('irMaand','2026-12'); zet('irBedrag','abc'); saveIrregular(''); o.eenmalig=(SET.irregularIncome||[]).length-n0;
      setCatBudget('boodschappen','abc'); o.budget=SET.budgets.boodschappen; o.next=(SET.budgetsNext||{}).boodschappen;
      openDebt('d1'); zet('dRest','abc'); saveDebt('d1'); o.schuld=SET.debts[0].rest;
      openSpaarToewijs(); spaarToewijsVeld('g1','abc'); o.reden=spaarToewijsReden(spaarToewijsData());
      o.toast=(document.getElementById('toast')||{}).textContent||'';
      return o; });
    expect(r.eenmalig).toBe(0); expect(r.budget).toBe(400); expect(r.next).toBeUndefined(); expect(r.schuld).toBe(5000);
    expect(r.reden).toContain('is geen bedrag');
  });
});
