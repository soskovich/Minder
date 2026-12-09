/* onderhoud7: zes punten van de foutenlijst (68, 67, 66, 59, 60, 65). Geconstrueerde standen; de back-up van 8 dec staat in
 * onderhoud7-export.spec.js. */
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const { kaalBron } = require('./bron-kaal');
const fs = require('fs'), path = require('path');
const BRON = kaalBron(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
const MAIN = 'NL01MAIN0000001111', LEEF = 'NL03LEEF0000003333', SAV = 'NL02SAVE0000002222', G = 'ginr';

/* ===== punt 68 · een terugkerende eigen overboeking is geen schakel in opnameKeten() ===== */
function seed68(o) {
  o = o || {};
  const wk = (o.weekDagen || ['2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04']).flatMap((d, i) => [
    { id: 'w' + i + 'a', date: d, amount: -25, acc: MAIN, name: 'Week overboeking' }, { id: 'w' + i + 'b', date: d, amount: 25, acc: LEEF, name: 'Week overboeking' }]);
  const tx = [{ id: 'i1', date: '2026-11-25', amount: 4000, acc: MAIN, name: 'Werkgever', desc: 'SALARIS LOON' },
    { id: 'op1', date: '2026-12-02', amount: -1000, acc: SAV, name: 'From Savings to Main' }, { id: 'op2', date: '2026-12-02', amount: 1000, acc: MAIN, name: 'From Savings to Main' },
    { id: 'k1', date: '2026-12-02', amount: -1000, acc: MAIN, name: 'Meubelzaak', uit: true },
    { id: 'a1', date: '2026-12-07', amount: -17.97, acc: LEEF, name: 'Action 1408', uit: true },
    { id: 'ov1', date: '2026-12-08', amount: -17.97, acc: SAV, name: 'From Savings to Leefgeld' }, { id: 'ov2', date: '2026-12-08', amount: 17.97, acc: LEEF, name: 'From Savings to Leefgeld' }].concat(wk);
  const set = { limit: 70, mode: 'begeleid', autoIncome: false, income: 4000, budgets: { boodschappen: 400 },
    manualBal: { [MAIN]: 3000, [LEEF]: 200, [SAV]: 2000 }, savingsAcc: { [SAV]: true }, nfToegewezen: 0, nfToegewezenMigrated: true, bufferNorm: 3,
    goals: [{ id: G, naam: 'Inrichting woning', doel: 5000, gespaard: 3017.97, besteden: true, streefdatum: '2027-06' }] };
  return { minder_tx: JSON.stringify(tx.map(({ uit, ...t }) => Object.assign({ src: 'csv', refNums: [], desc: t.name + (uit ? ' UITDOEL' : '') }, t))), minder_ovr: '{}',
    minder_set: JSON.stringify(set), minder_own: JSON.stringify([MAIN, LEEF, SAV]), minder_accmeta: '{}', minder_plan: '{}' };
}
async function boot68(page, o) {
  await page.addInitScript((d) => { if (!sessionStorage.getItem('b')) { for (const k in d) localStorage.setItem(k, d[k]); sessionStorage.setItem('b', '1'); } }, seed68(o));
  await pinDatum(page, '2026-12-08');
  await page.goto('/index.html'); await page.waitForFunction(() => typeof opnameKoppelingen === 'function' && typeof TX !== 'undefined');
  await page.evaluate(() => { SET.uitDoel = {}; for (const t of TX) if (/UITDOEL/.test(t.desc || '')) { OVR[t.id] = 'shopping'; SET.uitDoel[t.id] = { doel: 'ginr', bedrag: -t.amount }; } save(); });
}
const koppel68 = (page) => page.evaluate(() => opnameKoppelingen().map((k) => [String(k.t.date).slice(0, 10), k.bedrag,
  k.bestedingen.map((b) => [String(b.t.date).slice(0, 10), b.bedrag, !!b.achteraf]), (k.keten.txs || []).length]));

test.describe('punt 68 - een terugkerende eigen overboeking is geen schakel', () => {
  test('a - de week-overboeking van EUR 25 komt vier keer terug, dus de aankoop hangt aan de overboeking van 8 dec', async ({ page }) => {
    await boot68(page);
    const r = await page.evaluate(() => [...terugkerendeOverboekingen()].map((k) => k.split('|')));
    expect(r).toEqual([['NL01MAIN0000001111', 'NL03LEEF0000003333', '2500']]);
    const K = await koppel68(page);
    /* 2 dec: alleen de landing op Main (een schakel), de meubels van Main; 8 dec: Action van 7 dec, achteraf, rest 0 */
    expect(K).toEqual([['2026-12-02', 1000, [['2026-12-02', 1000, false]], 1], ['2026-12-08', 17.97, [['2026-12-07', 17.97, true]], 1]]);
  });
  test('b - twee keer is geen terugkeer: dan is de overboeking wel een schakel (de keten van v534 blijft)', async ({ page }) => {
    await boot68(page, { weekDagen: ['2026-11-27', '2026-12-04'] });
    expect(await page.evaluate(() => terugkerendeOverboekingen().size)).toBe(0);
    const K = await koppel68(page);
    expect(K[0][2]).toEqual([['2026-12-02', 1000, false], ['2026-12-07', 17.97, false]]);
    expect(K[0][3]).toBe(2);
  });
  test('c - de sleutel is van, naar en bedrag; de naam doet niet mee', async () => {
    const f = BRON.slice(BRON.indexOf('function terugkerendeOverboekingen('), BRON.indexOf('function opnameKeten('));
    expect(f).toMatch(/y\.acc\+'\|'\+z\.acc\+'\|'\+c/);
    expect(f).not.toMatch(/\.name|\.desc|recurKey|Weekly/i);
    expect(BRON).toMatch(/const TERUG_OVERBOEK_MIN=3;/);
  });
});

module.exports = { MAIN, LEEF, SAV };
