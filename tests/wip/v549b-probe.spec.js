const { test, expect } = require('../klok'); const H = require('../v549-helpers');
test('probe', async ({ page }) => { if (!H.lees()) test.skip(); await H.laad(page, H.lees()); await H.naar(page, 'vooruit');
  const r = await page.evaluate(() => { const o = {}; for (const k of ['beschermen','reserveren','doelen','groeien']) { const e = document.querySelector(`#s-vooruit [data-laag="${k}"] [data-lagenkpi="${k}"]`); o[k] = e ? [e.dataset.lagenkpistand, e.innerText.replace(/\s+/g,' ').trim(), e.scrollWidth, e.clientWidth] : null; }
    o.sub = document.querySelector('#s-vooruit [data-laag="beschermen"] [data-laagsub]').innerText.replace(/\s+/g,' ').trim();
    o.kop = document.querySelector('#s-vooruit [data-laag="doelen"] .row').innerText.replace(/\s+/g,' ').trim(); return o; });
  console.log(JSON.stringify(r, null, 1)); });
