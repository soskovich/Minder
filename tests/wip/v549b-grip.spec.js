const { test } = require('../klok'); const H = require('../v549-helpers');
for (const dag of ['2026-11-29','2026-12-11','2026-12-15'])
test('grip ' + dag, async ({ page }) => { if (!H.lees()) test.skip(); await H.laad(page, H.lees(), 390, 844, null, dag);
  for (const s of ['dash','ins','vooruit','maand']) { await H.naar(page, s); const r = await H.pas(page, s); console.log('PAS', dag, s, JSON.stringify(r)); }
  const blok = await page.evaluate(() => [...document.getElementById('gripInhoud').children].map((e) => (e.id || e.className || e.tagName).toString().slice(0,30) + ':' + Math.round(e.getBoundingClientRect().height)).join(' | '));
  const kop = await page.evaluate(() => { const g = document.getElementById('gripInhoud'); return Math.round(g.getBoundingClientRect().top); });
  console.log('BLOK', dag, kop, blok);
  await page.screenshot({ path: `/tmp/claude-0/s/521269883482/scratchpad/g-${dag}.png` });
});
