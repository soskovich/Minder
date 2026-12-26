/* v554: losse meting (WIP=1). MAIN=1 meet main d055d9f, anders de werkkopie. Ruwe aanroepen per functie en de TaskDuration. */
const { test } = require('../klok');
const S = require('../v554-stand');
const fs = require('fs');
test('meet', async ({ page }) => {
  test.setTimeout(600000);
  await page.setViewportSize({ width: 390, height: 844 });
  const h = process.env.MAIN ? S.mainHtml() : null;
  await S.laad(page, '2026-12-24', h);
  console.log('TX', await page.evaluate(() => TX.length), 'tikkies', await page.evaluate(() => TX.filter(isTikkie).length), await page.evaluate(() => JSON.stringify(SET.reserveringen.map(r => [r.naam, r.partij, r.vanaf]))));
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  const td = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value;
  const ACT = { 'koud maand': () => { _dataGen++; go('maand'); }, 'save+maand': () => { save(); go('maand'); }, 'save+ins': () => { save(); go('ins'); }, 'save+vooruit': () => { save(); go('vooruit'); }, 'save+dash': () => { save(); go('dash'); }, 'save+periode': () => { save(); openPeriodeStart(); }, 'save+render': () => { save(); render(); } };
  for (const k in ACT) { const L = []; for (let i = 0; i < 4; i++) { await page.evaluate(() => { closeSheet(); }); const a = await td(); await page.evaluate(ACT[k]); L.push((await td()) - a); } console.log(k, L.map((x) => x.toFixed(3)).join(' ')); }
  const FN = (process.env.FN || 'catOf,cleanMerch,resPartijNorm,isTikkie,titleCase,uitReserveringBedrag,uitDoelBedrag,uitgaveNorm,verschuivingNaar,telbareTx,maandVooruit,maandVooruitKern,save').split(',');
  for (const k in ACT) { console.log(k, await page.evaluate(({ FN, f }) => { closeSheet(); const n = {}, oud = {}; for (const x of FN) { if (typeof window[x] !== 'function') continue; oud[x] = window[x]; n[x] = 0; window[x] = function () { n[x]++; return oud[x].apply(this, arguments); }; }
    let si = 0; const s0 = Storage.prototype.setItem; Storage.prototype.setItem = function () { si++; return s0.apply(this, arguments); };
    try { eval('(' + f + ')')(); } finally { for (const x in oud) window[x] = oud[x]; Storage.prototype.setItem = s0; } n.setItem = si; return JSON.stringify(n); }, { FN, f: ACT[k].toString() })); }
  if (process.env.PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await page.evaluate(() => save()); await cdp.send('Profiler.start'); await page.evaluate(process.env.PROF === 'maand' ? ACT['koud maand'] : ACT[process.env.PROF]); const { profile } = await cdp.send('Profiler.stop'); fs.writeFileSync(process.env.UIT, JSON.stringify(profile)); }
});
