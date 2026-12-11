/* v545: de rest van een opname uit een doel dekt ook aankopen op een andere eigen betaalrekening (foutenlijst 70), en rekParen()
 * telt alleen een paar waarvan beide kanten intern zijn (foutenlijst 57). Geconstrueerde standen; de back-up van 11 dec staat in
 * v545-export.spec.js. */
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const { kaalBron } = require('./bron-kaal');
const fs = require('fs'), path = require('path');
const BRON = kaalBron(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
const MAIN = 'NL01MAIN0000001111', LEEF = 'NL03LEEF0000003333', ABN = 'NL04ABNA0000004444', SAV = 'NL02SAVE0000002222', G = 'ginr';
function seed(o) {
  o = o || {};
  const tx = [{ id: 'i1', date: '2026-11-25', amount: 4000, acc: MAIN, name: 'Werkgever', desc: 'SALARIS LOON' },
    { id: 'l0', date: '2026-11-26', amount: 300, acc: LEEF, name: 'From Main to Leefgeld' }, { id: 'l0m', date: '2026-11-26', amount: -300, acc: MAIN, name: 'From Main to Leefgeld' },
    { id: 'b0', date: '2026-11-26', amount: 300, acc: ABN, name: 'Eigen overboeking ABN' }, { id: 'b0m', date: '2026-11-26', amount: -300, acc: MAIN, name: 'Eigen overboeking ABN' }].concat(o.tx || []);
  const set = Object.assign({ limit: 70, mode: 'begeleid', autoIncome: false, income: 4000, budgets: { boodschappen: 400 },
    manualBal: { [MAIN]: 3000, [LEEF]: 200, [ABN]: 300, [SAV]: o.sav != null ? o.sav : 1000 }, savingsAcc: { [SAV]: true }, nfToegewezen: 0, nfToegewezenMigrated: true, bufferNorm: 3,
    goals: [{ id: G, naam: 'Inrichting woning', doel: 5000, gespaard: o.gespaard != null ? o.gespaard : 1000, besteden: true, streefdatum: '2027-06' }] }, o.set || {});
  return { minder_tx: JSON.stringify(tx.map(({ uit, ovr, ...t }) => Object.assign({ src: 'csv', refNums: [], desc: t.name + (uit ? ' UITDOEL' : '') + (ovr ? ' OVR' + ovr : '') }, t))), minder_ovr: '{}',
    minder_set: JSON.stringify(set), minder_own: JSON.stringify([MAIN, LEEF, ABN, SAV]), minder_accmeta: '{}', minder_plan: '{}' };
}
async function boot(page, o, dag) {
  await page.addInitScript((d) => { if (!sessionStorage.getItem('b')) { for (const k in d) localStorage.setItem(k, d[k]); sessionStorage.setItem('b', '1'); } }, seed(o));
  await pinDatum(page, dag || '2026-12-08');
  await page.goto('/index.html'); await page.waitForFunction(() => typeof spaarPlanAansl === 'function' && typeof TX !== 'undefined');
  /* categorize() herschrijft de id, dus markering, bron en categorie gaan op de omschrijving en worden na de boot gezet */
  await page.evaluate(() => { SET.uitDoel = {}; SET.opnameBron = {};
    for (const t of TX) { const d = t.desc || ''; if (/UITDOEL/.test(d)) { OVR[t.id] = 'shopping'; SET.uitDoel[t.id] = { doel: 'ginr', bedrag: -t.amount }; }
      if (/^Opname /.test(t.name) && t.amount < 0) SET.opnameBron[t.id] = { bron: 'ginr' };
      const m = d.match(/ OVR(\w+)/); if (m) OVR[t.id] = m[1]; }
    save(); });
}
/* de opname van 3 dec zoals op het toestel: EUR 355,02 uit Inrichting, via Main naar ABN; IKEA op ABN, vier aankopen op Leefgeld */
const OPN = [{ id: 'o1', date: '2026-12-03', amount: -355.02, acc: SAV, name: 'Opname Inrichting' }, { id: 'o2', date: '2026-12-03', amount: 355.02, acc: MAIN, name: 'From Savings to Main' },
  { id: 'o3', date: '2026-12-03', amount: -355.02, acc: MAIN, name: 'Naar ABN' }, { id: 'o4', date: '2026-12-04', amount: 355.02, acc: ABN, name: 'Van Main' },
  { id: 'k1', date: '2026-12-04', amount: -262.56, acc: ABN, name: 'IKEA BV', uit: true },
  { id: 'k2', date: '2026-12-03', amount: -52.53, acc: LEEF, name: 'Action 1408', uit: true }, { id: 'k3', date: '2026-12-03', amount: -1.78, acc: LEEF, name: 'Albert Heijn', uit: true },
  { id: 'k4', date: '2026-12-03', amount: -11.78, acc: LEEF, name: 'Action 1408', uit: true }, { id: 'k5', date: '2026-12-03', amount: -26.72, acc: LEEF, name: 'Action 1408', uit: true }];
const stand = (page) => page.evaluate(() => { const A = spaarPlanAansl(), K = opnameKoppelingen().find((K) => K.t.name === 'Opname Inrichting');
  return { vrijOud: A.vrijOud, vrij: A.vrij, over: A.nogOverTeMaken, mel: overTeMakenMeldingen().map((m) => m.bedrag),
    som: K && K.som, elders: K ? K.bestedingen.filter((b) => b.elders).map((b) => [b.t.name, b.bedrag, !!b.deel]) : null,
    zelfde: K ? K.bestedingen.filter((b) => !b.elders).map((b) => [b.t.name, b.bedrag]) : null }; });

test.describe('punt 70 - de rest van een opname dekt ook op een andere eigen betaalrekening', () => {
  test('a - EUR 355,02 dekt IKEA en de vier aankopen op Leefgeld tot de rest op is; EUR 0,35 blijft over, geen melding', async ({ page }) => {
    await boot(page, { tx: OPN, sav: 1000, gespaard: 1355.02 - 50 });
    const r = await stand(page);
    expect(r.zelfde).toEqual([['IKEA BV', 262.56]]);   // eerst dezelfde rekening
    expect(r.som).toBe(355.02);
    expect(r.elders.map((x) => x[1]).reduce((a, b) => a + b, 0)).toBeCloseTo(92.46, 2);
    expect(r.elders.filter((x) => x[2]).length).toBe(1);
    expect(r.over).toBe(0.35);
    expect(r.mel).toEqual([]);
  });
  test('b - een aankoop buiten het venster dekt de rest niet', async ({ page }) => {
    const tx = OPN.slice(0, 5).concat([{ id: 'k6', date: '2026-12-07', amount: -40, acc: LEEF, name: 'Te laat', uit: true }]);
    await boot(page, { tx, sav: 1100, gespaard: 1305 });
    const r = await stand(page);
    expect(r.elders).toEqual([]);
    expect(r.over).toBe(40);
  });
  test('c - wat terugging naar de spaarrekening is geen rest', async ({ page }) => {
    const tx = OPN.slice(0, 5).concat([{ id: 't1', date: '2026-12-04', amount: -92.46, acc: ABN, name: 'Terug naar spaar' }, { id: 't2', date: '2026-12-04', amount: 92.46, acc: SAV, name: 'Terug naar spaar' },
      { id: 'k2', date: '2026-12-03', amount: -52.53, acc: LEEF, name: 'Action 1408', uit: true }]);
    await boot(page, { tx, sav: 1100, gespaard: 1305 });
    const r = await stand(page);
    expect(r.elders).toEqual([]);
    expect(r.over).toBe(52.53);
  });
  test('d - een aankoop wordt nooit door twee opnames gedekt', async ({ page }) => {
    const tx = OPN.concat([{ id: 'p1', date: '2026-12-03', amount: -100, acc: SAV, name: 'Opname Inrichting 2' }, { id: 'p2', date: '2026-12-03', amount: 100, acc: ABN, name: 'Van spaar' }]);
    await boot(page, { tx, sav: 1000, gespaard: 1305 });
    const r = await page.evaluate(() => { SET.opnameBron = SET.opnameBron || {}; for (const t of TX) if (t.name === 'Opname Inrichting 2') SET.opnameBron[t.id] = { bron: 'ginr' }; save();
      const per = {}; for (const K of opnameKoppelingen()) for (const b of K.bestedingen) per[b.t.id] = Math.round(((per[b.t.id] || 0) + b.bedrag) * 100) / 100;
      return TX.filter((t) => (SET.uitDoel || {})[t.id]).map((t) => [-t.amount, per[t.id] || 0]); });
    for (const [bedrag, gedekt] of r) expect(gedekt).toBeLessThanOrEqual(bedrag + 0.001);
  });
  test('e - de pas leest alleen een opname met dat doel als bron, en een betaalrekening (bron)', () => {
    const s = BRON.slice(BRON.indexOf('terugGebruikt=new Set()'), BRON.indexOf('for(const K of uit){ K.som=Math.round'));
    expect(s).toContain("d.bron!=='noodfonds'");
    expect(s).toContain('BRs.has(x.acc)');
    expect(s).toContain('gekoppeld.get(x.id)');
  });
});

test.describe('punt 57 - rekParen telt alleen een paar waarvan beide kanten intern zijn', () => {
  const TXP = [{ id: 'w1', date: '2026-12-04', amount: -25, acc: MAIN, name: 'Weekly Rule', ovr: 'intern' }, { id: 'w2', date: '2026-12-04', amount: 25, acc: LEEF, name: 'Weekly Rule', ovr: 'intern' },
    { id: 'tc', date: '2026-12-03', amount: 125, acc: ABN, name: 'TRAVELCARD', ovr: 'uitgeleend' }, { id: 'sh', date: '2026-12-05', amount: -125, acc: LEEF, name: 'BCK*ShellExpress', ovr: 'vervoer' },
    { id: 'bk', date: '2026-12-02', amount: -1000, acc: ABN, name: 'Hr A Belkasmi', ovr: 'overig' }, { id: 'im', date: '2026-12-02', amount: 1000, acc: MAIN, name: 'From Instant Savings to Main', ovr: 'intern' }];
  test('a - Weekly Rule blijft een paar; Travelcard/Shell en Belkasmi/From Instant Savings niet', async ({ page }) => {
    await boot(page, { tx: TXP });
    const r = await page.evaluate(() => { const P = rekParen(TX, new Set(rekBetaal())), naam = (id) => { const t = TX.find((x) => x.id === id); return t.name; };
      const uit = []; for (const [id, u] of P) uit.push(naam(id) + '>' + u.name); return { uit: uit.sort(), cat: TX.filter((t) => /Weekly|TRAVEL|Shell|Belkasmi|Instant/.test(t.name)).map((t) => t.name + ':' + catOf(t)).sort() }; });
    expect(r.cat).toEqual(['BCK*ShellExpress:vervoer', 'From Instant Savings to Main:intern', 'Hr A Belkasmi:overig', 'TRAVELCARD:uitgeleend', 'Weekly Rule:intern', 'Weekly Rule:intern']);
    expect(r.uit.filter((x) => !/^From Main to Leefgeld/.test(x))).toEqual(['Weekly Rule>Weekly Rule', 'Weekly Rule>Weekly Rule']);   // het paar van de seed (26 nov) staat er ook
  });
  test('b - de toets is catOf(t)===\'intern\' aan beide kanten, zonder IBAN of omschrijving (bron)', () => {
    const s = BRON.slice(BRON.indexOf('function rekParen('), BRON.indexOf('function rekOntvanger('));
    expect(s).toContain("catOf(t)==='intern'");
    expect(s).not.toContain('refNums');
  });
});
