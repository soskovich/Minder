/* v537: schermafdrukken op 390px (tegels, Fundament-sheet, Lagen-sheet) op tests/v537-stand.js. Niet in de standaardrun.
 *   WIP=1 TZ=Europe/Amsterdam npx playwright test tests/wip/v537-shot.spec.js */
const { test } = require('../klok');
const S = require('../v537-stand');
const UIT = process.env.SHOT_DIR || 'shots';
test('v537 shots', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await S.boot(page, {});
  await page.evaluate(() => { SET.gripKeuze[thisYM()] = Object.assign({}, SET.gripKeuze[thisYM()] || {}, { spaargeld: Object.assign({}, SET.gripKeuze['2026-11'].spaargeld, { op: '2026-12-02' }) }); save(); try { closeSheet(); } catch (_) {} go('maand'); window._gripTab = 'zien'; renderMaand(); window.scrollTo(0, 0); });
  await page.waitForTimeout(300);
  await page.locator('#gripMeters').screenshot({ path: `${UIT}/v537-tegels.png` });
  await page.evaluate(() => openGripFundament()); await page.waitForTimeout(400);
  await page.locator('#sheet').screenshot({ path: `${UIT}/v537-fundament.png` });
  await page.evaluate(() => { closeSheet(); openGripLagen(); }); await page.waitForTimeout(400);
  await page.locator('#sheet').screenshot({ path: `${UIT}/v537-lagen.png` });
});
