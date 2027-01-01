/* v566: schermafdrukken. SHOT_DIR, WIP=1 */
const fs = require('fs'); const { test } = require('../klok'); const S = require('../v558-stand'), V = require('../v557-stand');
const UIT = process.env.SHOT_DIR || 'shots'; fs.mkdirSync(UIT, { recursive: true });
const groot = (page) => page.evaluate(() => { const E = [...document.querySelectorAll('.app-head,.app-head *,.screen.active,.screen.active *,.nav *')].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]); for (const [e, f] of E) e.style.fontSize = f * 1.3 + 'px'; });
for (const w of [360, 412]) for (const g of [0, 1]) test(`home ${w} ${g}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 360 ? 800 : 915 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
  await V.boot(page, {});
  for (const t of ['dash', 'maand', 'vooruit', 'ins']) {
    await page.evaluate((t) => { SET.theme = 'prive'; applyTheme(); closeSheet(); go(t); closeSheet(); window.scrollTo(0, 0); }, t);
    if (g) await groot(page);
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${UIT}/${t}-${w}${g ? '-groot' : ''}.png` });
  }
  await ctx.close();
});
