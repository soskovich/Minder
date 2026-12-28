/* v556: WAT DE AFSLUIT-POP-UP SLOOT, met de echte service worker: hij neemt de pagina kort na het starten over, controllerchange herlaadt,
   en tot v556 was de pop-up dan weg (al "vandaag gezien"). Een eigen bestand: channel en serviceWorkers gelden per worker. */
const { test, expect } = require('./klok');
const S = require('./v554-stand');
const { pinDatum } = require('./vaste-dag');
test.use({ channel: 'chromium', serviceWorkers: 'allow' });
test('de pop-up staat er nog nadat een nieuwe service worker de pagina herlaadt', async ({ page }) => {
  const D = Object.assign({}, await S.dump(page)), set = JSON.parse(D.minder_set);
  D.minder_tx = JSON.stringify(JSON.parse(D.minder_tx).filter((t) => t.date <= '2026-12-28'));
  set.maandAfsluiting = { '2026-11': { op: '2026-11-25' } }; delete set.afsluitPopup; set.maandGelezen = '2026-12-27';
  D.minder_set = JSON.stringify(set); D.minder_view = 'dash';
  await pinDatum(page, '2026-12-28');
  await page.goto('/manifest.webmanifest');
  await page.evaluate((o) => { localStorage.clear(); sessionStorage.clear(); for (const k in o) localStorage.setItem(k, o[k]); }, D);
  let n = 0; page.on('framenavigated', (f) => { if (f === page.mainFrame()) n++; });
  await page.goto('/index.html');
  await expect.poll(() => n, { timeout: 15000, message: 'de service worker herlaadt de pagina' }).toBeGreaterThanOrEqual(2);
  await page.waitForLoadState('load'); await page.waitForFunction(() => typeof TX !== 'undefined' && TX.length > 0);
  await page.waitForTimeout(3000);
  expect(await page.evaluate(() => ({ sw: !!navigator.serviceWorker.controller, open: document.getElementById('sheetBg').classList.contains('show'), maand: (document.getElementById('afsluitSheet') || { dataset: {} }).dataset.maand })))
    .toEqual({ sw: true, open: true, maand: 'P:2026-11-24' });
});
