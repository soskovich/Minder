/* v567: schermafdrukken van Plan. SHOT_DIR, WIP=1. Verzonnen standen (v557-stand, v558-stand). */
const fs = require('fs'); const { test } = require('../klok'); const P = require('../v567-stand');
const UIT = process.env.SHOT_DIR || 'shots'; fs.mkdirSync(UIT, { recursive: true });
for (const w of [360, 412]) for (const [n, o] of Object.entries(P.STANDEN)) test(`plan ${w} ${n}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 360 ? 800 : 915 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
  await P.boot(page, o); const zin = await P.zinnen(page); console.log(n, w, JSON.stringify(zin));
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300); await page.screenshot({ path: `${UIT}/plan-${w}-${n}.png` });
  for (const k of (o.open || [])) { await page.evaluate((k) => { window._planLaag = null; planLaagKlap(k); }, k); await page.waitForTimeout(150); await page.screenshot({ path: `${UIT}/plan-${w}-${n}-${k}.png`, fullPage: !!o.vol }); }
  await ctx.close();
});
/* dezelfde stand met de letters van de telefoon op 130% */
for (const w of [360, 412]) test(`plan ${w} grote letters`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 360 ? 800 : 915 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
  await P.boot(page, P.STANDEN.tekort); await page.evaluate(() => { window._planLaag = null; planLaagKlap('reserveren'); window.scrollTo(0, 0); }); await P.groot(page); await page.waitForTimeout(300);
  await page.screenshot({ path: `${UIT}/plan-${w}-groot.png`, fullPage: true }); await ctx.close();
});
