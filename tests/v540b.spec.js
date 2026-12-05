/* v540b: spaarVrijLine() (v172) is van het scherm. Vrij geld staat op Plan alleen nog in de regel van v540 ("EUR X niet toegewezen ·
 * Wijs toe ›", spaarSluitPlanRegel(), uit spaarSlot()). Wat van spaarVrijLine overblijft is de reden bij een onbekend spaarsaldo
 * (spaarSaldoOnbekendRegel()); zonder herkende spaarrekening zegt de lagen-hero het al (v524).
 *   TZ=Europe/Amsterdam npx playwright test tests/v540b.spec.js
 * Stand: de vorm van de fixture van spaargeld-toegewezen, met spaarsaldo EUR 2.300 en noodfonds EUR 500 toegewezen, dus EUR 1.800 vrij
 * (niet EUR 2.000: dan is vrij EUR 1.500, en dat bedrag staat ook als noodfondsdoel "€500 / €1.500" op Plan), waarop
 * spaarVrijLine tot v540b verscheen; a meet dat op 034ebac (v540) en daarna dat het bedrag nu een keer op Plan staat. */
const path = require('path');
const { execSync } = require('child_process');
const { test, expect } = require('./klok');
const { kaalBron } = require('./bron-kaal');
const OUD = '034ebac';
const MAIN = 'NL01MAIN0000001111', SAV = 'NL01SAVE0000004323', SAV2 = 'NL01SAVE0000004324';
const now = new Date();
const ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const MS = [2, 1, 0].map((k) => ym(new Date(now.getFullYear(), now.getMonth() - k, 1)));
function seed(o = {}) {
  const tx = []; let i = 0;
  const add = (m, d, a, n, ds, acc) => tx.push({ id: 'x' + (i++), date: `${m}-${d}`, amount: a, acc: acc || MAIN, name: n, desc: ds, typ: '', ref: '', src: 'csv', accName: '', refNums: [] });
  for (const m of MS) { add(m, '25', 3000, 'Werkgever', 'SALARIS LOON'); add(m, '02', -1200, 'Woningcorporatie', 'SEPA INCASSO HUURBETALING');
    add(m, '05', -400, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN'); add(m, '26', 100, 'Spaarpot', 'NAAR SPAREN', SAV); if (o.tweede) add(m, '27', 50, 'Spaarpot 2', 'NAAR SPAREN', SAV2); }
  const bal = { [MAIN]: 1500 }; if (o.saldo !== null) bal[SAV] = o.saldo == null ? 2300 : o.saldo;
  const set = { bufferNorm: 3, mode: 'begeleid', autoIncome: false, income: 3000, limit: 70, manualBal: bal, budgets: { huur: 1200, boodschappen: 500 },
    savingMode: 'amount', savingAmount: 200, nfDoelVast: 1500, nfToegewezenMigrated: 1, nfToegewezen: 500, savingsEnds: o.geenSpaar ? [] : (o.tweede ? ['4323', '4324'] : ['4323']) };
  return { minder_tx: JSON.stringify(tx), minder_ovr: '{}', minder_set: JSON.stringify(set), minder_own: JSON.stringify(o.tweede ? [MAIN, SAV, SAV2] : [MAIN, SAV]), minder_accmeta: '{}', minder_plan: '{}' };
}
async function boot(page, payload, body) {
  await page.route('**/sw.js', (r) => r.abort());
  if (body) await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
  await page.addInitScript((d) => { for (const k in d) localStorage.setItem(k, d[k]); }, payload);
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof spaarVrij === 'function');
}
const plan = (page) => page.evaluate(() => { go('vooruit'); render(); const e = document.querySelector('#s-vooruit');
  return { tekst: e.innerText, oud: e.querySelectorAll('.spaar-vrij').length, nieuw: e.querySelectorAll('[data-spaarvrij]').length,
    onbekend: e.querySelectorAll('[data-spaaronbekend]').length, vrij: spaarVrij().vrij, slot: spaarSlot().vrij }; });
const tel = (t, s) => t.split(s).length - 1;

test('a · op een stand waar spaarVrijLine verscheen, staat het vrije bedrag nu een keer op Plan', async ({ page, browser }) => {
  test.setTimeout(120000);
  /* eerst de invoer: op 034ebac (v540) stond spaarVrijLine er, naast de regel van v540, dus EUR 1.800 meer dan een keer */
  const oud = await browser.newPage();
  const body = execSync(`git show ${OUD}:index.html`, { cwd: path.join(__dirname, '..'), maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
  await boot(oud, seed(), body);
  const o = await plan(oud); await oud.close();
  expect(o.vrij, 'de invoer: EUR 1.800 vrij').toBe(1800);
  expect(o.oud, 'op 034ebac stond spaarVrijLine er').toBe(1);
  /* spaarVrijLine en de regel van v540 noemden het allebei; de eis is meer dan een */
  expect(tel(o.tekst, '€1.800'), 'op 034ebac stond het bedrag meer dan een keer').toBeGreaterThan(1);
  /* nu */
  await boot(page, seed());
  const p = await plan(page);
  expect(p.slot, 'dezelfde berekening: spaarSlot()').toBe(1800);
  expect(p.oud, 'spaarVrijLine staat niet meer op Plan').toBe(0);
  expect(p.nieuw, 'de regel van v540').toBe(1);
  expect(tel(p.tekst, '€1.800'), 'het vrije bedrag staat een keer op Plan').toBe(1);
  expect(p.tekst).toMatch(/€1\.800 niet toegewezen\s*Wijs toe ›/);
  expect(p.tekst).not.toMatch(/aan geen enkel item in je plan is toegewezen|toewijzen aan|Verdeel volgens je plan/);
});

/* een spaarsaldo is onbekend (saldoMiss zonder geenSpaar) als een van je spaarrekeningen geen saldo heeft: twee spaarrekeningen, een
   zonder saldo. Zonder enig spaarsaldo herkent Minder geen spaarrekening (spaarSaldo().bron 'geen'), en dan zegt de hero het. */
test('b · een onbekend spaarsaldo houdt zijn reden, een keer; zonder herkende spaarrekening zegt de hero het', async ({ page }) => {
  await boot(page, seed({ tweede: true }));
  expect(await page.evaluate(() => { const L = lagenData(); return [L.saldoMiss, L.geenSpaar]; }), 'de invoer').toEqual([true, false]);
  let p = await plan(page);
  expect(p.onbekend).toBe(1); expect(p.nieuw).toBe(0);
  expect(tel(p.tekst, 'We weten niet wat er op je spaarrekening staat')).toBe(1);
  expect(p.tekst).toMatch(/wijs je spaarrekening aan ›/);
  await boot(page, seed({ geenSpaar: true, saldo: null }));
  p = await plan(page);
  expect(p.onbekend, 'geen tweede regel naast de hero').toBe(0);
  expect(p.tekst).toContain('Minder kent nog geen spaarrekening');
});

test('c · de bron: spaarVrijLine bestaat niet meer en Plan leest de vrij-regel van v540', async ({ page }) => {
  await boot(page, seed());
  expect(await page.evaluate(() => typeof window.spaarVrijLine)).toBe('undefined');
  const src = kaalBron(await page.evaluate(() => renderPlan.toString()));
  expect(src).not.toMatch(/spaarVrijLine/);
});
