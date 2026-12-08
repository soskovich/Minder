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
      return { map: planMap()[id].gespaard, tk: TK.toe, se: SE.per[id].geld, toe: A.toe, doel: A.doelen.find((d) => d.id === id).toegewezen, vrijOud: A.vrijOud, vrijDoel: vrijDoel(id) }; });
    expect(r).toEqual({ map: 956.69, tk: 956.69, se: 956.69, toe: 956.69, doel: 956.69, vrijOud: 34.31, vrijDoel: 956.69 });
  });
  test('b - het noodfonds draagt zijn centen: 2.929,12 blijft 2.929,12', async ({ page }) => {
    await boot(page, { gespaard: 0, bal: { [SAV]: 3000 }, set: { nfToegewezen: 2929.12, nfDoelVast: 4000 } });
    const r = await page.evaluate(() => ({ nf: planMap()[PLAN_NF].gespaard, bij: nfGespaardBij(4000), vrij: spaarPlanAansl().vrijOud }));
    expect(r).toEqual({ nf: 2929.12, bij: 2929.12, vrij: 70.88 });
  });
  test('c - een schrijver bewaart centen: verdelen tot een doel telt op zonder afronding', async ({ page }) => {
    await boot(page, { gespaard: 100.5 });
    const g = await page.evaluate(() => { planToeZet('ginr', planToeVan('ginr') + 10.25); return SET.goals[0].gespaard; });
    expect(g).toBe(110.75);
  });
});

/* De overboeking van je spaarrekening naar Leefgeld, op dag D+1, met het saldo dat erbij hoort */
const OVERB = (bedrag, dag) => [{ id: 'o1', date: dag, amount: -bedrag, acc: SAV, name: 'From Savings to Leefgeld' }, { id: 'o2', date: dag, amount: bedrag, acc: LEEF, name: 'From Savings to Leefgeld' }];
const stand = (page) => page.evaluate(() => { const A = spaarPlanAansl(), o = (A.overTeMakenPer || {}).ginr || null;
  go('maand'); window._gripTab = 'zien'; renderMaand();
  return { vrijOud: A.vrijOud, vrij: A.vrij, over: A.nogOverTeMaken, o: o && { bedrag: o.bedrag, rek: Object.keys(o.rek).map(rekNaam), n: o.aankopen.length },
    wijs: spaarToewijsData().vrij, pv: pvVrij(), regel: spaarSluitPlanRegel().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    mel: [...document.querySelectorAll('[data-opvaltsoort="overtemaken"]')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()) }; });

test.describe('2 - niet toegewezen in twee delen: vrij en nog over te maken (foutenlijst 63)', () => {
  test('a - aankoop uit het doel op D, nog geen overboeking: een melding met het bedrag en de rekening, en Wijs toe biedt het niet aan', async ({ page }) => {
    await boot(page, { tx: AANK, bal: { [SAV]: 991 } });
    const r = await stand(page);
    expect(r.vrijOud).toBe(34.31); expect(r.over).toBe(34.31); expect(r.vrij).toBe(0);
    expect(r.o.bedrag).toBe(34.31); expect(r.o.n).toBe(2); expect(r.o.rek.length).toBe(1);
    expect(r.wijs).toBe(0); expect(r.pv).toBe(0); expect(r.regel).not.toMatch(/niet toegewezen/);
    expect(r.mel.length).toBe(1); expect(r.mel[0]).toContain(`€34,31 aan Inrichting woning betaald van ${r.o.rek[0]}`); expect(r.mel[0]).toMatch(/maak €34,31 over van je spaarrekening/);
  });
  test('b - de overboeking op D+1 koppelt achteraf: niets meer over te maken, de melding is weg', async ({ page }) => {
    await boot(page, { tx: AANK.map((t) => Object.assign({}, t, { date: '2026-12-07' })).concat(OVERB(34.31, '2026-12-08')), bal: { [SAV]: 956.69 } });
    const r = await stand(page);
    expect(r.over).toBe(0); expect(r.o).toBe(null); expect(r.mel).toEqual([]);
    const K = await page.evaluate(() => opnameKoppelingen().filter((k) => k.bestedingen.length).map((k) => k.bestedingen.map((b) => [b.bedrag, !!b.achteraf])));
    expect(K).toEqual([[[26.36, true], [7.95, true]]]);
  });
  test('c - gedeeltelijk gedekt: het restbedrag', async ({ page }) => {
    await boot(page, { tx: AANK.map((t) => Object.assign({}, t, { date: '2026-12-07' })).concat(OVERB(20, '2026-12-08')), bal: { [SAV]: 971 } });
    const r = await stand(page);
    expect(r.over).toBe(14.31); expect(r.o.bedrag).toBe(14.31); expect(r.mel[0]).toMatch(/maak €14,31 over/);
  });
  test('d - nog over te maken EUR 4,99 geeft geen melding, en wel de regel in het sheet', async ({ page }) => {
    await boot(page, { tx: [{ id: 'a9', date: '2026-12-08', amount: -4.99, acc: LEEF, name: 'Action 1408', uit: true }], bal: { [SAV]: 991 } });
    const r = await stand(page);
    expect(r.over).toBe(4.99); expect(r.mel).toEqual([]);
    const sh = await page.evaluate(() => { openSpaarPlanAansl(); const e = document.querySelector('[data-spaardeel="overtemaken"]'); const t = e ? e.innerText.replace(/\s+/g, ' ') : ''; closeSheet(); return t; });
    expect(sh).toMatch(/Besteed uit Inrichting woning, nog over te maken €4,99/);
  });
  test('e - de som blijft gelijk, ook met echt vrij geld ernaast; Wijs toe en de Plan-regel bieden alleen het vrije deel', async ({ page }) => {
    await boot(page, { tx: AANK, bal: { [SAV]: 1091 } });
    const r = await stand(page);
    expect(r.vrijOud).toBe(134.31); expect(r.over).toBe(34.31); expect(r.vrij).toBe(100);
    expect(r.wijs).toBe(100); expect(r.pv).toBe(100); expect(r.regel).toMatch(/€100 niet toegewezen/);
  });
  test('f - meer rekeningen: de melding noemt ze, het sheet zegt per rekening wat er naartoe moet', async ({ page }) => {
    await boot(page, { tx: AANK.concat([{ id: 'a3', date: '2026-12-08', amount: -29, acc: MAIN, name: 'IKEA BV', uit: true }]), gespaard: 991, bal: { [SAV]: 991 } });
    const r = await stand(page);
    expect(r.over).toBe(63.31);
    const sh = await page.evaluate(() => { openOverTeMaken('ginr'); const t = document.querySelector('#overTeMaken').innerText.replace(/\s+/g, ' '); closeSheet(); return t; });
    expect(sh).toMatch(/€34,31 naar /); expect(sh).toMatch(/€29 naar /); expect(sh).toMatch(/Totaal €63,31/);
    expect(r.mel[0]).toMatch(/ en /);
  });
});

test.describe('3 - de lijst "Gekozen" bij stortingen (foutenlijst 61)', () => {
  test('a - een record zonder voor/na toont geen stand', async ({ page }) => {
    await boot(page);
    const t = await page.evaluate(() => [stortingLandtTekst(86, { naar: 'ginr', toe: 86 }, 0), stortingLandtTekst(86, { naar: 'ginr', toe: 86, voor: 905, na: 991 }, 0)]);
    expect(t[0]).toBe('€86 → Inrichting woning'); expect(t[0]).not.toMatch(/stand/);
    expect(t[1]).toBe('€86 → Inrichting woning, stand €905 → €991');
  });
  test('b - een keuze zonder toe zegt alleen "blijft vrij" als er vrij geld is', async ({ page }) => {
    await boot(page);
    const t = await page.evaluate(() => ({ nul: stortingLandtTekst(86.47, { naar: 'noodfonds' }, 0), vrij: stortingLandtTekst(86.47, { naar: 'noodfonds' }, 40),
      deel0: stortingLandtTekst(86, { naar: 'ginr', toe: 50, voor: 0, na: 50, reden: 'vrij' }, 0) }));
    expect(t.nul).toBe('€86 → Noodfonds gekozen, niet toegewezen'); expect(t.nul).not.toMatch(/vrij/);
    expect(t.vrij).toMatch(/blijft vrij/);
    expect(t.deel0).not.toMatch(/blijft vrij/);
  });
  test('c - "Gekozen" toont alleen een storting waar je nog iets moet doen', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const S = (k) => ({ id: 'x', bedrag: 86.47, datum: '2026-12-02', keuze: k });
      return { af: stortingTeDoen(S({ naar: 'ginr', toe: 86.47 }), 100), geenVrij: stortingTeDoen(S({ naar: 'noodfonds' }), 0), open: stortingTeDoen(S({ naar: 'noodfonds' }), 100),
        regelAf: stortingLandtRegel(S({ naar: 'ginr', toe: 86.47 }), 100), regelOpen: stortingLandtRegel(S({ naar: 'noodfonds' }), 100) }; });
    expect(r.af).toBe(false); expect(r.geenVrij).toBe(false); expect(r.open).toBe(true);
    expect(r.regelAf).toBe(''); expect(r.regelOpen).toMatch(/Wijs toe ›/);
  });
});
