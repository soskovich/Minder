// v172: "gespaard" betekende twee dingen in dezelfde kolom. Bij het noodfonds kwam het uit
// spaarSaldo() (een gemeten rekeningsaldo), bij een spaardoel uit het handmatige veld op het
// goal-object. Daardoor konden ze samen meer claimen dan er stond zonder dat de gebruiker iets
// fout deed, en spaarOver() bestond alleen om dat te melden.
// Nu is elke voortgang in het plan een TOEGEWEZEN bedrag. De gemeten buffer blijft waar hij
// thuishoort: bufferMaanden() en de bufferregel op Maand lezen onverkort spaarSaldo().
// De service worker staat globaal uit via playwright.config.js.
const { test, expect } = require('./klok');
const { kaalBron, kaalUit } = require('./bron-kaal');

const MAIN = 'NL01MAIN0000001111';
const SAV = 'NL01SAVE0000004323';
const now = new Date();
const ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const MS = [2, 1, 0].map((k) => ym(new Date(now.getFullYear(), now.getMonth() - k, 1)));

function seed(o = {}) {
  const tx = []; let i = 0;
  const add = (m, d, a, n, ds, acc) => tx.push({ id: 'x' + (i++), date: `${m}-${d}`, amount: a,
    acc: acc || MAIN, name: n, desc: ds, typ: '', ref: '', src: 'csv', accName: '', refNums: [] });
  for (const m of MS) {
    add(m, '25', 3000, 'Werkgever', 'SALARIS LOON');
    add(m, '02', -1200, 'Woningcorporatie', 'SEPA INCASSO HUURBETALING');
    add(m, '05', -400, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN');
    if (!o.geenSpaar) add(m, '26', 100, 'Spaarpot', 'NAAR SPAREN', SAV);
  }
  const bal = { [MAIN]: 1500 };
  if (!o.geenSpaar) bal[SAV] = o.spaarSaldo != null ? o.spaarSaldo : 2000;
  const set = Object.assign({ bufferNorm: 3, mode: 'begeleid', autoIncome: false, income: 3000, limit: 70,
    manualBal: bal, budgets: { huur: 1200, boodschappen: 500 },
    savingMode: 'amount', savingAmount: 200,
    nfDoelVast: o.nfDoel != null ? o.nfDoel : 1500,
    nfToegewezenMigrated: 1,
  }, o.set || {});
  if (!o.geenSpaar) set.savingsEnds = ['4323'];
  if (o.nfToegewezen != null) set.nfToegewezen = o.nfToegewezen;
  if (o.goals) { set.goals = o.goals; set.planOrder = ['noodfonds'].concat(o.goals.map((g) => g.id)); }
  return { minder_tx: JSON.stringify(tx), minder_ovr: '{}', minder_set: JSON.stringify(set),
    minder_own: JSON.stringify(o.geenSpaar ? [MAIN] : [MAIN, SAV]), minder_accmeta: '{}', minder_plan: '{}' };
}
async function boot(page, payload) {
  await page.route('**/sw.js', (r) => r.abort());
  await page.addInitScript((d) => { for (const k in d) localStorage.setItem(k, d[k]); }, payload || seed());
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof spaarVrij === 'function');
}
const nfItem = (page) => page.evaluate(() => planItems().find((x) => x.type === 'noodfonds'));
const planTekst = (page) => page.evaluate(() => { const d = document.createElement('div');
  d.innerHTML = renderPlan(true); return d.innerText.replace(/\s+/g, ' '); });

test.describe('a · één betekenis in de kolom', () => {
  test('het noodfonds leest een toegewezen bedrag, niet je saldo', async ({ page }) => {
    await boot(page, seed({ nfToegewezen: 900, spaarSaldo: 2000 }));
    expect((await nfItem(page)).gespaard).toBe(900);   // niet 1500: het saldo geclamd op het doel
    expect(await page.evaluate(() => Math.round(spaarSaldo().cur))).toBe(2000);
    /* v173: planMap raadpleegt spaarSaldo() nog wel, maar alleen om vast te stellen of de
       toewijzing ooit is gemigreerd - nooit om de voortgang te berekenen. */
    const kaal = await kaalUit(page, 'planMap');
    expect(kaal).not.toMatch(/gespaard:[^,]*spaarSaldo/);
    expect(kaal).toContain('nfToegewezen');
  });

  test('een toewijzing kan het doel niet overschrijden', async ({ page }) => {
    await boot(page, seed({ nfToegewezen: 9999, nfDoel: 1500 }));
    expect((await nfItem(page)).gespaard).toBe(1500);
  });

  test('de rij zegt dat het een toewijzing is', async ({ page }) => {
    await boot(page, seed({ nfToegewezen: 900 }));
    /* v380: het woord "toegewezen" staat niet meer in de rij; [data-rijgeld] toont "€X / €Y" uit planStandEind(). De
       eigenschap blijft: de rij toont de toewijzing (900) en niet het saldo (2.000, geklemd 1.500). */
    const r = await page.evaluate(() => { openLaagDoelen(); const d = document.querySelector('#sheetBg.show #laagDoelen');   // onderhoud3: de rijen staan in de sheet van Doelen
      const nf = d.querySelector('.plan-item[data-id="noodfonds"]');
      return { geld: nf.querySelector('[data-rijgeld]').innerText.replace(/\s+/g, ' '), rij: nf.innerText };
    });
    expect(r.geld).toBe('€900 / €1.500');
    expect(r.rij).not.toContain('toegewezen');
  });
});

test.describe('b · spaarVrij telt alle items, zonder uitzondering', () => {
  test('saldo min alle toewijzingen', async ({ page }) => {
    await boot(page, seed({ spaarSaldo: 2000, nfToegewezen: 900,
      goals: [{ id: 'g1', naam: 'Reis', doel: 3000, gespaard: 400, allocMode: 'auto' }] }));
    const V = await page.evaluate(() => spaarVrij());
    expect(V.saved).toBe(2000);
    expect(V.toegewezen).toBe(1300);                  // 900 noodfonds + 400 doel
    expect(V.vrij).toBe(700);
  });

  test('geen speciaal geval meer voor het noodfonds', async ({ page }) => {
    await boot(page);
    const src = await page.evaluate(() => spaarVrij.toString());
    expect(src).toContain('nfToegewezen');
    expect(src).not.toMatch(/saved-doel-toegewezen/);  // het doel was de proxy, die is weg
  });

  test('onbekend saldo: geen melding', async ({ page }) => {
    await boot(page, seed({ geenSpaar: true }));
    const V = await page.evaluate(() => spaarVrij());
    expect(V.vrij).toBe(0);
    expect(V.saved).toBe(0);
    expect(V.toegewezen).toBe(0);
  });
});

test.describe('c · één oorzaak is weg, de andere niet', () => {
  /* Deze stond hier als 'spaarOver en zijn satellieten bestaan niet meer'. v172 haalde ze weg met
     de redenering dat de som het saldo alleen nog kan overschrijden als je zelf te veel toewijst.
     Die redenering keek alleen naar de invoerkant: een toewijzing ligt in model B stil en het
     SALDO beweegt, dus het verschil ontstaat ook zonder dat iemand iets doet. spaarOver() c.s. zijn
     in v217 teruggekomen, nu rekenend met de toegewezen bedragen. Wat wél definitief weg is, is
     spaarStil(): die bestond omdat vrij en over uit twee verschillende sommen kwamen en dus
     allebei positief konden zijn. Nu zijn ze hetzelfde verschil met een ander teken. */
  test('spaarStil is niet teruggekomen, want vrij en over zijn één verschil', async ({ page }) => {
    await boot(page);
    expect(await page.evaluate(() => typeof window.spaarStil)).toBe('undefined');
    for (const fn of ['spaarOver', 'spaarOverZet', 'spaarOverItems', 'spaarPlanRegel']) {   // v371: spaarOverAf() is de keuze in de sheet geworden; v472: spaarOverLine() is opgegaan in spaarPlanRegel()
      expect(await page.evaluate((f) => typeof window[f], fn), fn).toBe('function');
    }
  });

  test('de herkomst van beide helften is dezelfde som', async ({ page }) => {
    await boot(page, seed({ spaarSaldo: 2000, nfToegewezen: 1500 }));
    const r = await page.evaluate(() => ({ V: spaarVrij(), O: spaarOver() }));
    expect(r.O.saved).toBe(r.V.saved);
    expect(r.O.toegewezen).toBe(r.V.toegewezen);
    expect(Math.min(r.V.vrij, r.O.over)).toBe(0);
  });

  test('een hoger noodfonds-doel laat de toewijzing staan', async ({ page }) => {
    await boot(page, seed({ spaarSaldo: 2000, nfToegewezen: 1500, nfDoel: 1500,
      goals: [{ id: 'g1', naam: 'Reis', doel: 3000, gespaard: 500, allocMode: 'auto' }] }));
    const voor = await page.evaluate(() => ({ V: spaarVrij(),
      nf: planItems().find((x) => x.type === 'noodfonds').gespaard }));
    expect(voor.V.vrij).toBe(0);
    // vroeger schoof de voortgang mee omhoog en telde dezelfde euro bij twee doelen
    await page.evaluate(() => { SET.nfDoelVast = 2500; save(); });
    const na = await page.evaluate(() => ({ V: spaarVrij(),
      nf: planItems().find((x) => x.type === 'noodfonds').gespaard }));
    expect(na.nf).toBe(voor.nf);
    expect(na.V.toegewezen).toBe(voor.V.toegewezen);
  });
});

test.describe('d · de vrij-regel stuurt het handmatige cijfer bij', () => {
  test('hij staat er als eigen blok, met een tik die toewijst', async ({ page }) => {
    await boot(page, seed({ spaarSaldo: 2000, nfToegewezen: 500 }));
    /* v540b: spaarVrijLine() (het eigen blok met de teal rand) is van het scherm; vrij geld staat op Plan in de regel van v540,
       "EUR X niet toegewezen · Wijs toe ›" (spaarSluitPlanRegel(), uit spaarSlot()), en de tik opent de toewijzing (v539). */
    const h = await page.evaluate(() => renderPlan(true));
    expect(h).not.toContain('spaar-vrij');
    expect(h).toContain('data-spaarvrij');
    expect(h).toContain('openSpaarToewijs()');
    expect(await planTekst(page)).toMatch(/niet toegewezen\s*Wijs toe/);
  });

  test('toewijzen kan ook aan het noodfonds', async ({ page }) => {
    await boot(page, seed({ spaarSaldo: 2000, nfToegewezen: 500, nfDoel: 1500 }));
    expect(await page.evaluate(() => { const t = spaarVrijDoel(); return t && t.id; })).toBe('noodfonds');
    await page.evaluate(() => spaarVrijToe('noodfonds'));
    const r = await page.evaluate(() => ({ nf: SET.nfToegewezen, V: spaarVrij() }));
    expect(r.nf).toBe(1500);                          // aangevuld tot het doel, niet verder
    expect(r.V.vrij).toBe(500);                       // de rest blijft staan voor een volgend item
  });

  /* v187: de maandregel 'Aansluiting spaargeld' is vervallen. Hij zei hetzelfde als deze regel op
     Plan, en dat er geld zonder label staat is een administratief verschil, geen oordeel over je
     positie. Het feit en het bijsturen leven onveranderd door in spaarVrij() en spaarVrijLine(). */
  test('het feit staat nog op Plan, en niet meer op Maand', async ({ page }) => {
    await boot(page, seed({ spaarSaldo: 2000, nfToegewezen: 500 }));
    expect(await page.evaluate(() => maandRegels().some((x) => x.key === 'aansluiting'))).toBe(false);
    /* v540b: de regel op Plan is die van v540 (spaarSluitPlanRegel()) */
    const t = await page.evaluate(() => { const d = document.createElement('div');
      d.innerHTML = spaarSluitPlanRegel(); return d.innerText.replace(/\s+/g, ' '); });
    expect(t).toMatch(/niet toegewezen/);
    expect(t).not.toMatch(/claimen/);                 // de over-kant bestaat niet meer
    expect(t).toMatch(/Wijs toe/);                    // en het bijsturen zit er nog aan vast
  });
});

test.describe('e · de gemeten buffer blijft gemeten', () => {
  test('de sheet blijft het saldo tonen, de bufferregel leest de toewijzing', async ({ page }) => {
    await boot(page, seed({ spaarSaldo: 2000, nfToegewezen: 100 }));
    const r = await page.evaluate(() => ({
      buf: bufferMaanden(), spaar: noodfondsModel().spaar, teller: bufferTeller(),
      ess: Math.round(noodfondsModel().essCrisis),
      regel: maandRegels().find((x) => x.key === 'buffer'),
      src: bufferMaanden.toString(),
    }));
    /* v305: DEZE TEST PINDE DE OUDE BETEKENIS, en de gebruiker heeft hem met besluit 1 vervangen:
       de bufferregel leest sinds v305 juist WEL je toewijzing, zodat Plan en Grip hetzelfde getal
       tonen. Wat er van de oude eigenschap OVERBLIJFT is dat `noodfondsModel().spaar` nog steeds het
       gemeten saldo is, want de noodfonds-sheet toont daarmee je voortgang; die twee staan nu naast
       elkaar en dat is wat hier vastligt. */
    expect(r.spaar, 'de sheet blijft het gemeten saldo tonen').toBe(2000);
    expect(r.teller, 'de teller is de toewijzing').toBe(100);
    expect(r.buf, 'en de deling leest die teller').toBeCloseTo(100 / r.ess, 5);
    expect(r.regel.eenheid).toContain('toegewezen aan je noodfonds');
    expect(r.regel.eenheid, 'het oude label beloofde meer dan het getal draagt').not.toContain('op je rekening');
  });

  test('beleggenKlaar leunt niet op een toegewezen bedrag', async ({ page }) => {
    await boot(page, seed({ spaarSaldo: 2000, nfToegewezen: 0 }));
    const r = await page.evaluate(() => {
      const R = maandRegels();
      return { buffer: (R.find((x) => x.key === 'buffer') || {}).status, src: beleggenKlaar.toString() };
    });
    expect(['ok', 'let op', 'tekort']).toContain(r.buffer);
    expect(r.src, 'en hij leest die toewijzing via bufferTeller() en niet via een eigen veld')
      .not.toContain('nfToegewezen');
  });
});

test.describe('f · migratie', () => {
  test('eenmalig, en daarna loopt het cijfer stil', async ({ page }) => {
    const p = seed({ spaarSaldo: 2000, nfDoel: 1500 });
    const set = JSON.parse(p.minder_set);
    delete set.nfToegewezenMigrated; delete set.nfToegewezen;
    p.minder_set = JSON.stringify(set);
    await boot(page, p);
    const r = await page.evaluate(() => ({ toe: SET.nfToegewezen, vlag: SET.nfToegewezenMigrated }));
    expect(r.toe).toBe(1500);                         // min(saldo, doel)
    expect(r.vlag).toBe(1);
    await page.evaluate(() => { SET.manualBal['NL01SAVE0000004323'] = 9000; save(); migrateNfToegewezen(); });
    expect(await page.evaluate(() => SET.nfToegewezen)).toBe(1500);
  });

  test('zonder bekend spaarsaldo wacht de migratie', async ({ page }) => {
    const p = seed({ geenSpaar: true });
    const set = JSON.parse(p.minder_set);
    delete set.nfToegewezenMigrated; delete set.nfToegewezen;
    p.minder_set = JSON.stringify(set);
    await boot(page, p);
    const r = await page.evaluate(() => ({ toe: SET.nfToegewezen, vlag: SET.nfToegewezenMigrated }));
    expect(r.vlag).toBe(undefined);                   // vlag blijft uit, dus later alsnog
    expect(r.toe).toBe(undefined);
  });
});
