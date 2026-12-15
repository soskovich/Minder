const { test } = require('../klok'); const H = require('../v549-helpers');
test('probe2', async ({ page }) => { if (!H.lees()) test.skip(); await H.laad(page, H.lees()); await H.naar(page, 'maand');
  console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#gripBudgetBalk [data-budgetchip]')].map((e) => [e.innerText, e.title, e.dataset.bedrag])))); });
