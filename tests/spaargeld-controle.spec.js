// v126: de aansluiting tussen je spaarsaldo en je doelen hing volledig aan de aanwezigheid van een
// noodfonds-item. De regels werden binnen de plan-rij gerenderd en begonnen met een type-guard, dus
// zonder noodfondsitem, of zodra het gepauzeerd, bereikt of uit het plan was, verdween de controle
// geruisloos - precies wanneer je buffer op peil is en alles naar je doelen gaat. Nu op planniveau.
// v172: spaarOverLine is met spaarOver() vervallen, want de oorzaak (twee herkomsten in dezelfde
// kolom) bestaat niet meer. Wat overblijft is de vrij-regel, en die is nu het enige mechanisme dat
// je handmatige toewijzingen bijstuurt - dus juist deze invariant telt zwaarder dan eerst.
// v540b: spaarVrijLine() is van het scherm. Vrij geld staat op Plan alleen nog in de regel van v540 ("EUR X niet toegewezen ·
// Wijs toe ›", spaarSluitPlanRegel(), uit spaarSlot()), en een onbekend spaarsaldo heeft een eigen regel (spaarSaldoOnbekendRegel()).
// Deze spec leest die twee; de detectie (spaarVrij()) en het toewijzen (spaarVrijToe()) blijven onveranderd getoetst.
// De service worker staat globaal uit via playwright.config.js.
const { test, expect } = require('./klok');

const now = new Date();
const ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const CUR = ym(now);
const MAIN = 'NL01MAIN0000001111';
const SAV = 'NL01SAVE0000004323';

// spaarsaldo 8000 (via de gemarkeerde spaarrekening), doelen en noodfonds instelbaar
function seedSp(set = {}) {
  const tx = [
    { id: 'i1', date: `${CUR}-01`, amount: 3000, acc: MAIN, name: 'Werkgever', desc: 'SALARIS LOON',
      typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] },
    { id: 's1', date: `${CUR}-02`, amount: 100, acc: SAV, name: 'Spaarpot', desc: 'NAAR SPAREN',
      typ: '', ref: '', src: 'csv', accName: 'Spaar', refNums: [] },
  ];
  return {
    minder_tx: JSON.stringify(tx), minder_ovr: '{}',
    minder_set: JSON.stringify(Object.assign({
      limit: 70, hideInternal: true, mode: 'begeleid', autoIncome: false, income: 3000,
      savingMode: 'amount', savingAmount: 300, vooruitDoelOpen: true,
      manualBal: { [MAIN]: 1000, [SAV]: 8000 },
      // v172: het noodfonds draagt een toegewezen bedrag; de migratie staat uit in de fixture
      nfToegewezen: 0, nfToegewezenMigrated: 1,
      goals: [{ id: 'g1', naam: 'Aankoop', doel: 9000, gespaard: 3000, allocMode: 'fixed', perMaand: 100 }],
    }, set)),
    minder_own: JSON.stringify([MAIN, SAV]), minder_accmeta: '{}', minder_plan: '{}',
  };
}

async function boot(page, payload) {
  await page.route('**/sw.js', (r) => r.abort());
  await page.addInitScript((d) => { for (const k in d) localStorage.setItem(k, d[k]); }, payload || seedSp());
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof TX !== 'undefined' && typeof spaarSluitPlanRegel === 'function');
}

/* v540b: wat Plan over vrij geld zegt, zoals het op het scherm staat */
const vrijRegel = (page) => page.evaluate(() => { go('vooruit'); render(); const e = document.querySelector('#s-vooruit');
  return [...e.querySelectorAll('[data-spaarvrij], [data-spaaronbekend], [data-geenspaar]')].map((x) => x.innerText).join(' ').replace(/\s+/g, ' ').trim(); });

test.describe('a · geen guard op het noodfonds', () => {
  test('de regel neemt het plan aan, geen item', async ({ page }) => {
    await boot(page);
    const src = await page.evaluate(() => spaarSluitPlanRegel.toString());
    expect(src).not.toMatch(/type!=='noodfonds'/);
  });

  test('zonder noodfonds-doel rekent spaarVrij gewoon door', async ({ page }) => {
    await boot(page, seedSp({ nfDoelVast: 0, savingMode: 'amount', savingAmount: 0 }));
    const V = await page.evaluate(() => spaarVrij());
    expect(V.saved).toBe(8000);
    expect(V.vrij).toBeGreaterThan(0);
    expect(await vrijRegel(page)).not.toBe('');
  });

  test('met een noodfonds-doel telt die toewijzing mee', async ({ page }) => {
    await boot(page, seedSp({ nfDoelVast: 4000, nfToegewezen: 4000 }));
    const V = await page.evaluate(() => spaarVrij());
    expect(V.toegewezen).toBe(7000);         // 4000 noodfonds + 3000 doel
    expect(V.vrij).toBe(1000);
  });
});

test.describe('b · de regel staat op planniveau', () => {
  for (const [naam, set] of [
    ['zonder noodfondsitem in het plan', { planOrder: ['g1'] }],
    ['een gepauzeerd noodfonds', { planPaused: { noodfonds: 1 } }],
    ['een bereikt noodfonds', { nfDoelVast: 500, nfToegewezen: 500 }],
  ]) {
    test(`${naam}: de melding blijft staan`, async ({ page }) => {
      await boot(page, seedSp(set));
      const V = await page.evaluate(() => spaarVrij());
      expect(V.vrij, naam).toBeGreaterThan(0);
      expect(await vrijRegel(page), naam).not.toBe('');
    });
  }

  /* onderhoud3 (punt 1): de rijen staan in de sheet van de laag Doelen; de regel blijft een plan-brede regel op Plan zelf,
     boven de lagen, en staat niet in de sheet (een regel op een plek). */
  test('de regel staat op Plan boven de lagen, en niet in de doelenlijst', async ({ page }) => {
    await boot(page);
    const h = await page.evaluate(() => renderPlan(true));
    /* v540b: de regel van v540 staat in "Per laag · stand", onder de hero; spaarVrijLine (boven de hero) is van het scherm */
    const iVrij = h.indexOf('data-spaarvrij=');
    const iHero = h.indexOf('planLagenHero');
    expect(iVrij).toBeGreaterThan(-1);
    expect(iHero).toBeGreaterThan(-1);
    expect(iVrij).toBeGreaterThan(iHero);
    expect(h).not.toContain('spaar-vrij');
    expect(h).not.toContain('plan-item');
    const sheet = await page.evaluate(() => { openLaagDoelen(); return document.querySelector('#sheetBg.show #laagDoelen').innerHTML; });
    expect(sheet).toContain('plan-item');
    expect(sheet).not.toContain('data-spaarvrij');
  });
});

test.describe('c · de tekst', () => {
  test('hij zegt wat er aan de hand is en wat je kunt doen', async ({ page }) => {
    await boot(page);
    const t = await vrijRegel(page);
    expect(t).toMatch(/€[\d.]+/);
    expect(t).toMatch(/niet toegewezen/);
    expect(t).toMatch(/Wijs toe/);
  });

  /* v540b: de regel van v540 is in elke modus dezelfde korte regel (geen aparte vorm voor Rustig meer) */
  test('rustig zegt hetzelfde, met dezelfde tik', async ({ page }) => {
    await boot(page, seedSp({ mode: 'rustig' }));
    const t = await vrijRegel(page);
    expect(t).toMatch(/niet toegewezen/);
    expect(t).toMatch(/Wijs toe/);
  });

  test('geen uitroeptekens of em-dashes', async ({ page }) => {
    await boot(page);
    expect(await vrijRegel(page)).not.toMatch(/[!—]/);
  });
});

test.describe('d · randgevallen', () => {
  test('geen enkel doel: het hele saldo is vrij, met een tik naar een nieuw doel', async ({ page }) => {
    await boot(page, seedSp({ goals: [], planOrder: [], nfDoelVast: 0, savingAmount: 0 }));
    const V = await page.evaluate(() => spaarVrij());
    expect(V.vrij).toBe(8000);
    /* v540b: de regel noemt het bedrag met "Wijs toe" (openSpaarToewijs(), v539); spaarVrijLine bood hier "voeg een doel toe" */
    expect(await vrijRegel(page)).toMatch(/€8\.000 niet toegewezen/);
  });

  test('onbekend saldo: geen bedrag, wel de reden en een volgende stap', async ({ page }) => {
    await boot(page, seedSp({ savingsEnds: [], manualBal: { [MAIN]: 1000 } }));
    const V = await page.evaluate(() => spaarVrij());
    expect(V.saved).toBe(0);
    expect(V.vrij).toBe(0);
    /* v540b: zonder herkende spaarrekening zegt de lagen-hero het (v524), met een bekende maar onbekend saldo de regel
       spaarSaldoOnbekendRegel(); in beide gevallen geen bedrag, wel de reden en de volgende stap */
    const t = await vrijRegel(page);
    expect(t).toMatch(/Minder kent nog geen spaarrekening|We weten niet wat er op je spaarrekening staat/);
    expect(t).toMatch(/wijs je spaarrekening aan/i);
    expect(t).not.toMatch(/€/);
  });
});

test.describe('e · oplossen', () => {
  test('spaarVrijToe werkt ook zonder noodfonds', async ({ page }) => {
    await boot(page, seedSp({ nfDoelVast: 0, savingAmount: 0, planOrder: ['g1'] }));
    const voor = await page.evaluate(() => spaarVrij().vrij);
    expect(voor).toBeGreaterThan(0);
    await page.evaluate(() => spaarVrijToe('g1'));
    const r = await page.evaluate(() => ({ g: SET.goals[0].gespaard, vrij: spaarVrij().vrij }));
    expect(r.g).toBeGreaterThan(3000);
    expect(r.vrij).toBeLessThan(voor);
  });

  test('nooit meer dan het item nog nodig heeft', async ({ page }) => {
    await boot(page, seedSp({ nfDoelVast: 0, savingAmount: 0, planOrder: ['g1'],
      goals: [{ id: 'g1', naam: 'Aankoop', doel: 4000, gespaard: 3000, allocMode: 'fixed', perMaand: 100 }] }));
    await page.evaluate(() => spaarVrijToe('g1'));
    const r = await page.evaluate(() => ({ g: SET.goals[0].gespaard, vrij: spaarVrij().vrij }));
    expect(r.g).toBe(4000);                  // aangevuld tot het doel
    expect(r.vrij).toBe(4000);               // de rest blijft staan
  });
});
