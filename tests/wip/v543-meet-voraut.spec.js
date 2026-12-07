// v543 deel 0 punt 3: per functie het getal zonder en met de poort, op v538-stand (GECONSTRUEERD) met A/V/B op Leefgeld. Alleen lezen.
const { test } = require('../klok');
const S = require('../v538-stand');
test('meting', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-06' });
  const r = await page.evaluate(() => { const acc = OWN.find((a) => rekNaam(a) === 'Leefgeld');
    const mk = (id, a) => { const t = { id, date: '2026-12-05', amount: a, acc, name: 'Tango Purmerend', desc: 'BEA, Betaalpas Tango Purmerend ' + id, src: 'csv', refNums: [] }; categorize(t); t.id = id; TX.push(t); OVR[id] = 'vervoer'; };
    mk('A', -150); mk('V', 64.41); mk('B', -85.59); SET.vorautPaar = { A: { weg: ['A', 'V'], op: vandaagYMD(), bron: 'jij' } }; save(); buildAccMeta(); runMemoVergeten();
    const meet = () => { const nw = netWorthSeries(); return { rekSaldoOp: rekSaldoOp(acc, '2026-12-01'), aanslSomVanaf: aanslSomVanaf(acc, '2026-12-01') / 100,
      netWorthSeriesLaatste: JSON.stringify(nw[nw.length - 1]), totSalarisData_naSal: (totSalarisData(acc) || {}).naSal, periodeStandNu_uit: (periodeStandNu() || {}).uit }; };
    const met = meet(); const echt = window.vorautWegM; window.vorautWegM = () => false; save(); runMemoVergeten(); const zonder = meet(); window.vorautWegM = echt;
    return { rekening: rekNaam(acc), zonder_poort: zonder, met_poort: met }; });
  console.log(JSON.stringify(r, null, 1));
});
