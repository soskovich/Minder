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

/* Punt 2 (foutenlijst 45): de storting van EUR 86,47 op 3 dec (v535-stand, GECONSTRUEERD naar de vorm van het toestel). */
const S535 = require('./v535-stand');
async function stortStand(page, nfVol) {
  await S535.boot(page, { dag: '2026-12-03' });
  await page.evaluate(({ MAIN, SPAAR, nfVol }) => {
    const add = (acc, a, n) => { const t = { id: 'v535st' + acc.slice(-4) + (a < 0 ? 'u' : 'i'), date: '2026-12-03', amount: a, acc, name: n, desc: 'From Main to Instant Savings', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); return t; };
    add(MAIN, -86.47, 'Instant Savings'); window.__st = add(SPAAR, 86.47, 'Salarisrekening').id;
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {}
    if (nfVol) { SET.nfToegewezen = Math.round(planMap()[PLAN_NF].doel); save(); }
    const A = spaarPlanAansl(); SET.manualBal[SPAAR] = Math.round((accBalance(SPAAR) + A.toe + 86.47 - A.saldo) * 100) / 100;
    save(); try { runMemoVergeten(); } catch (_) {} render();
  }, { MAIN: S535.MAIN, SPAAR: S535.SPAAR, nfVol: !!nfVol });
}
const kaart = (page) => page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = stortingBestemmingKaart(); const r = d.querySelector(`[data-stortland="${window.__st}"]`);
  return { regel: r ? r.textContent : null, wijs: !!(r && r.querySelector('[data-stortlandwijs]')), vraag: !!d.querySelector(`[data-stortvraag="${window.__st}"]`) }; });

test.describe('2 - een storting met een bestemming zegt waar het geld landt', () => {
  test('a - deel 0: een keuze zonder toewijzing (de vorm van voor v543) laat de stand staan, en zegt dat nu', async ({ page }) => {
    test.setTimeout(120000);
    await stortStand(page);
    const r = await page.evaluate(() => { const voor = planToeVan(PLAN_NF);
      SET.stortingBestemming = { [window.__st]: { naar: 'noodfonds', op: '2026-12-03' } }; save(); try { runMemoVergeten(); } catch (_) {}
      return { voor, na: planToeVan(PLAN_NF), vrij: spaarPlanAansl().vrij }; });
    expect(r.na, 'de oude keuze verhoogde niets').toBe(r.voor);
    expect(r.vrij).toBeCloseTo(86.47, 2);
    const k = await kaart(page);
    expect(k.regel).toMatch(/€\s?86 → Noodfonds gekozen, maar niet toegewezen; het blijft vrij/);
    expect(k.wijs, 'met de ingang Wijs toe').toBe(true);
  });
  test('b - kiezen op Grip wijst toe: stand omhoog, niet toegewezen omlaag, en de regel noemt beide standen', async ({ page }) => {
    test.setTimeout(120000);
    await stortStand(page);
    const voor = await page.evaluate(() => ({ toe: +SET.nfToegewezen || 0, nf: planToeVan(PLAN_NF), vrij: spaarPlanAansl().vrij, keuze: JSON.stringify(SET.stortingBestemming || {}) }));
    expect(voor.keuze, 'niets voorgeselecteerd').toBe('{}');
    expect((await kaart(page)).vraag).toBe(true);
    await page.evaluate(() => stortingBestemmingZet(window.__st, 'noodfonds'));
    const na = await page.evaluate(() => ({ toe: +SET.nfToegewezen || 0, nf: planToeVan(PLAN_NF), vrij: spaarPlanAansl().vrij, k: SET.stortingBestemming[window.__st] }));
    expect(Math.round((na.toe - voor.toe) * 100) / 100).toBe(86.47);
    expect(na.k.toe).toBe(86.47);
    expect(na.vrij, 'alleen de afronding van planMap (hele euro) blijft over').toBeLessThan(1);
    /* v543b (foutenlijst 61): een storting die helemaal is toegewezen is afgehandeld en staat niet meer onder "Gekozen"; de zin waar
       het geld landde is dezelfde, en staat in de melding van keuzeKlaar() */
    const k = await kaart(page);
    expect(k.regel).toBe(null); expect(k.wijs).toBe(false);
    const zin = await page.evaluate(() => { const S = losseStortingen().find((x) => x.id === window.__st); return stortingLandtTekst(S.bedrag, S.keuze); });
    expect(zin).toContain('→ Noodfonds, stand');
    expect(zin).toContain(`${await page.evaluate((v) => euro0(v), voor.nf)} → ${await page.evaluate((v) => euro0(v), na.nf)}`);
  });
  test('c - noodfonds op zijn doel: niets stil, de regel zegt dat het vrij blijft en waarom', async ({ page }) => {
    test.setTimeout(120000);
    await stortStand(page, true);
    const nf0 = await page.evaluate(() => planToeVan(PLAN_NF));
    await page.evaluate(() => stortingBestemmingZet(window.__st, 'noodfonds'));
    expect(await page.evaluate(() => planToeVan(PLAN_NF))).toBe(nf0);
    const k = await kaart(page);
    expect(k.regel).toMatch(/Noodfonds zit op zijn doel; €\s?86 blijft vrij/);
    expect(k.wijs).toBe(true);
  });
  test('d - stilstaand telt een toegewezen storting niet twee keer', async ({ page }) => {
    test.setTimeout(120000);
    await stortStand(page);
    await page.evaluate(() => stortingBestemmingZet(window.__st, 'noodfonds'));
    /* invoer: er staat ook ander geld stil (EUR 2.000 erbij), anders is los per constructie 0 en meet dit niets */
    const r = await page.evaluate(({ SPAAR }) => { SET.manualBal[SPAAR] = +SET.manualBal[SPAAR] + 2000; save(); try { runMemoVergeten(); } catch (_) {} const D = stilstaandDelen(); return { stil: D.stil, los: D.los }; }, { SPAAR: S535.SPAAR });
    expect(r.stil, 'invoer: er staat geld stil').toBeGreaterThan(100);
    expect(r.los, 'de toegewezen storting gaat niet nog eens af').toBe(0);
  });
});

/* Punt 3 (foutenlijst 56): de zes lussen over TX laten de voorautorisatie weg. Stand v538 (GECONSTRUEERD, zoals v542): Tango op Leefgeld
   (of op de rekening die de functie leest) op 5 dec A −150, V +64,41 en B −85,59 met de vlag, tegen alleen B. */
const S538 = require('./v538-stand');
async function voraut(page, drie, opts) {
  opts = opts || {};
  await S538.boot(page, { dag: opts.dag || '2026-12-06' });
  return page.evaluate(({ drie, opRes }) => { const acc = opRes ? resAccId() : OWN.find((a) => rekNaam(a) === 'Leefgeld');
    const mk = (id, d, a, cat) => { const t = { id, date: d, amount: a, acc, name: 'Tango Purmerend', desc: 'BEA, Betaalpas Tango Purmerend ' + id, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); t.id = id; TX.push(t); OVR[id] = cat || 'vervoer'; return t; };
    if (drie) { mk('v543A', '2026-12-05', -150); mk('v543V', '2026-12-05', 64.41); }
    mk('v543B', '2026-12-05', -85.59);
    if (drie) { SET.vorautPaar = Object.assign({}, SET.vorautPaar || {}); SET.vorautPaar.v543A = { weg: ['v543A', 'v543V'], op: vandaagYMD(), bron: 'jij', partij: 'tango' }; }
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {}
    const o = { acc, weg: drie ? [vorautWeg(TX.find((t) => t.id === 'v543A')), vorautWeg(TX.find((t) => t.id === 'v543V'))] : null };
    o.saldoOp = rekSaldoOp(acc, '2026-12-01');
    o.aansl = aanslSomVanaf(acc, '2026-12-01');
    o.nw = JSON.stringify(netWorthSeries());   // de reeks ankert op nu: het verschil zit in de maanden ervoor
    let T = null; try { T = totSalarisData(acc); } catch (e) { T = { fout: String(e) }; } o.naSal = T ? T.naSal : null;
    const P = periodeStandNu(); o.uit = P ? P.uit : null;
    let M = null; try { M = salMoment2(); } catch (_) {} o.resW = M ? M.resW : null;
    return o; }, { drie, opRes: !!opts.opRes });
}
test.describe('3 - de voorautorisatie telt ook niet in de overige bronnen', () => {
  test('a - rekSaldoOp, aanslSomVanaf, netWorthSeries, totSalarisData en periodeStandNu: A, V en B met de vlag geven hetzelfde als alleen B', async ({ page }) => {
    test.setTimeout(120000);
    const een = await voraut(page, false), drie = await voraut(page, true);
    expect(drie.weg, 'invoermeting: A en V dragen de vlag').toEqual([true, true]);
    expect(een.saldoOp, 'invoermeting: een saldo').not.toBeNull();
    expect(drie.saldoOp).toBeCloseTo(een.saldoOp, 2);
    expect(drie.aansl).toBe(een.aansl);
    expect(drie.nw).toBe(een.nw);
    expect(een.naSal, 'invoermeting: na je salaris is te meten').not.toBeNull();
    expect(drie.naSal).toBe(een.naSal);
    expect(een.uit, 'invoermeting: periodeStandNu').not.toBeNull();
    expect(drie.uit).toBe(een.uit);
  });
  test('b - salMoment2 op de laatste dag: een voorautorisatie op je reserveringsrekening telt niet in wat erop kwam', async ({ page }) => {
    test.setTimeout(120000);
    const dag = await (async () => { await S538.boot(page, { dag: '2026-12-06' }); return page.evaluate(() => { const PV = salAfspraakPeriode(); return PV ? PV.eind : null; }); })();
    expect(dag, 'invoermeting: een afspraakperiode').not.toBeNull();
    const een = await voraut(page, false, { dag, opRes: true }), drie = await voraut(page, true, { dag, opRes: true });
    expect(een.resW, 'invoermeting: salMoment2 rekent').not.toBeNull();
    expect(drie.resW).toBe(een.resW);
  });
});

/* Punt 4 · 50: het voorvoegsel BEA/GEA/ECOM gaat er alleen als los woord met een scheidingsteken af. cleanMerch() deed dat sinds v535;
   de spiegel in sw.js (meldSleutel, v517) niet, dus daar werd "Beautystories" "UTYSTORIES" en vond een betaalmelding zijn potje niet. */
const vm = require('vm');
function swSleutel() { const ctx = { console, Date, URL, Promise, setTimeout, String, Math, Object, JSON, Map, Array, self: { addEventListener() {}, registration: {}, location: { origin: 'x' } } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), ctx); return ctx.meldSleutel; }
const NAMEN = ['BEA, Beautystories', 'Beautystories', 'BEAUTYSTORIES', 'BEA Beautystories', 'BEA,Beautystories', 'BEA, Betaalpas Albert Heijn 456', 'GEA, Geldmaat', 'ECOM Ecomarkt', 'Gearshop', 'Ecomondo BV'];
test.describe('4 · 50 - het BEA-voorvoegsel alleen als los woord', () => {
  test('a - txNaam en cleanMerch: Beautystories blijft heel, een echte BEA-boeking verliest zijn voorvoegsel', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate((N) => N.map((n) => txNaam({ name: n })), NAMEN);
    expect(r).toEqual(['Beautystories', 'Beautystories', 'Beautystories', 'Beautystories', 'Beautystories', 'Albert Heijn 456', 'Geldmaat', 'Ecomarkt', 'Gearshop', 'Ecomondo']);
  });
  test('b - de spiegel in sw.js geeft dezelfde sleutel als de app', async ({ page }) => {
    await boot(page);
    const app = await page.evaluate((N) => N.map((n) => cleanMerch(n).toUpperCase()), NAMEN);
    const sw = swSleutel();
    expect(NAMEN.map((n) => sw(n))).toEqual(app);
    expect(sw('BEA, Beautystories')).toBe('BEAUTYSTORIES');
  });
});

/* Punt 4 · 52: "Verdeel volgens je plan" in Wijs toe vult de bedragen voor zoals de waterval van Plan het vrije geld verdeelt
   (spaarVerdeelVoorstel, v319) en slaat niets op. Stand v535 op 3 dec met de storting van EUR 86,47 niet toegewezen. */
test.describe('4 · 52 - Verdeel volgens je plan in Wijs toe', () => {
  test('a - de knop vult voor volgens de verdeling van Plan, en schrijft niets', async ({ page }) => {
    test.setTimeout(120000);
    await stortStand(page);
    await page.evaluate(() => openSpaarToewijs());
    await expect(page.locator('#spaarToewijs [data-sptoeplan]')).toHaveCount(1);
    const voor = await page.evaluate(() => JSON.stringify([SET.nfToegewezen, SET.goals, SET.stortingBestemming || {}]));
    await page.click('#spaarToewijs [data-sptoeplan]');
    const r = await page.evaluate(() => { const V = spaarVerdeelVoorstel(null, spaarToewijsData().vrij); const bij = {}; for (const x of V.regels) bij[x.id] = x.bij;
      const veld = {}; document.querySelectorAll('#spaarToewijs [data-sptoeveld]').forEach((i) => { if (i.value) veld[i.dataset.sptoeveld] = numIn(i.value); });
      return { bij, veld, som: V.som, opgeslagen: JSON.stringify([SET.nfToegewezen, SET.goals, SET.stortingBestemming || {}]), knop: document.querySelector('#spaarToewijs [data-sptoebevestig]').disabled }; });
    expect(r.som, 'invoermeting: er valt iets te verdelen').toBeGreaterThan(0);
    expect(r.veld).toEqual(r.bij);
    expect(r.opgeslagen, 'de knop slaat niets op').toBe(voor);
    expect(r.knop, 'Toewijzen staat nu aan: opslaan is een eigen tik').toBe(false);
  });
});

/* Punt 4 · 55: een ingang naar de budgeteditor vanaf Begrijpen (Grip) en vanaf Plan; dezelfde link, dezelfde editor op de lopende maand. */
test.describe('4 · 55 - Budget aanpassen vanaf Begrijpen en Plan', () => {
  for (const [naam, open, sel] of [['Begrijpen', () => { go('maand'); gripKiesTab('begrijpen'); }, '[data-begbudgetlink] [data-budgetlink]'], ['Plan', () => go('vooruit'), '#s-vooruit [data-planbudgetlink] [data-budgetlink]']]) {
    test(`${naam}: de link opent de budgeteditor van de lopende maand`, async ({ page }) => {
      await boot(page);
      await page.evaluate(open);
      await expect(page.locator(sel)).toHaveCount(1);
      await page.evaluate(() => { window.__be = null; const o = window.openBudgetEditor; window.openBudgetEditor = (m) => { window.__be = m; return o(m); }; });
      await page.evaluate((s) => document.querySelector(s).click(), sel);
      expect(await page.evaluate(() => window.__be)).toBe(await page.evaluate(() => thisYM()));
    });
  }
});

/* Punt 4 · 58: tests/wip/v529-export.spec.js is weggehaald. Hij toetste "Als je zo doorgaat" (weg sinds v542) en legde Home, Inzichten, Plan
   en Vermogen naast 0ac682d (v528c), terwijl die schermen daarna in elke ronde bewust veranderden; zijn getallen hangen aan de back-up van
   29 nov. De export-specs van v535 tot en met v542 dekken dezelfde schermen op nieuwere back-ups. */
test('4 · 58 - v529-export is weg en geen spec verwijst er nog naar', async () => {
  expect(fs.existsSync(path.join(__dirname, 'wip', 'v529-export.spec.js'))).toBe(false);
  const dirs = [__dirname, path.join(__dirname, 'wip')];
  const verwijst = dirs.flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.js') && f !== 'v543.spec.js').filter((f) => fs.readFileSync(path.join(d, f), 'utf8').includes('v529-export')));
  expect(verwijst).toEqual([]);
});
