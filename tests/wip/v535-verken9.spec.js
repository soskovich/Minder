const { test } = require('../klok');
const G = require('../grip-kring-stand');
test('v9', async ({ page }) => {
  await G.boot(page, {}); await page.evaluate(() => go('maand'));
  const a = await page.evaluate(() => { closeSheet(); gripKiesTab('terugblik'); return document.getElementById('gripInhoud').innerText; });
  const b = await page.evaluate(() => { SET.gripOpzij = { '2026-09': { opzij: 1000 } };
      const t = { id: 'stsep', date: '2026-09-20', amount: 1000, acc: 'NL01SPAR0000002222', name: 'Inleg', desc: 'OVERBOEKING VAN MAIN', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); save(); gripKiesTab('terugblik');
      const t1 = document.getElementById('gripInhoud').innerText; const r = [...document.querySelectorAll('[data-teruglog]')].map(e => e.dataset.teruglog + ': ' + e.innerText); go('logboek'); const lb = (document.querySelector('[data-logterug="2026-09"]') || {}).innerText; return { t1, r, lb }; });
  console.log('A====\n' + a + '\nB====\n' + JSON.stringify(b, null, 1));
});
