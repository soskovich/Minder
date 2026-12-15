const { test } = require('../klok'); const H = require('../v549-helpers');
test('dbg', async ({ page }) => { const d = H.lees(); await H.laad(page, d); await H.naar(page, process.env.PAG||'vooruit');
  console.log(await page.evaluate((s) => [...document.querySelectorAll('#s-' + s + ' *')].map(e => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.bottom > 700 && r.height > 0).map(([e, r]) => e.tagName + '.' + e.className + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom) + ' ' + (e.innerText || '').slice(0, 50)).join('\n'), process.env.PAG||'vooruit')); });
