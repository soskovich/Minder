/* v568: schermafdrukken van Zien en de schermen erachter. SHOT_DIR, WIP=1. Verzonnen standen (v568-stand). */
const fs = require('fs'); const { test } = require('../klok'); const S = require('../v568-stand'), V6 = require('../v566-stand');
const UIT = process.env.SHOT_DIR || 'shots'; fs.mkdirSync(UIT, { recursive: true });
const K = { bud: { contant: 200 }, kas: 300, uitleg: { contant: 'Markt en parkeren in Voorbeeldstad' }, na: "SET.theme='prive';applyTheme();SET.vraagAan=true;SET.psd2Url='https://voorbeeld.invalid';SET.psd2Token='x';" };
const ST = { over: { vg: 900, over: 400, uitgaven: [['boodschappen', 150]], ...K }, tekort: { over: -250, ...K }, rustig: { over: 640, bud: { boodschappen: 3500, uiteten: 900 }, na: K.na }, groot: { over: 12345, los: [['Verkoop Voorbeeld', 15000]], ...K } };
for (const w of [360, 412]) for (const n of Object.keys(ST)) for (const g of n === 'over' ? [0, 1] : [0]) test(`zien ${w} ${n}${g ? ' grote letters' : ''}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 360 ? 800 : 915 }, deviceScaleFactor: 2 }); const page = await ctx.newPage(); const f = (x) => page.screenshot({ path: `${UIT}/zien-${w}-${n}${g ? '-groot' : ''}-${x}.png` });
  await S.boot(page, ST[n]); if (g) await V6.groot(page); await page.waitForTimeout(300); await f('dicht'); await page.evaluate(() => { const t = document.getElementById('gripWaardoorVak'); if (t.hidden) zienWaardoorTik(); window.scrollTo(0, 0); }); if (g) await V6.groot(page); await page.waitForTimeout(200); await f('waardoor');
  if (!g) { await page.evaluate(() => openOpvaltPot('contant')); await page.waitForTimeout(400); await f('contant'); await page.evaluate(() => openMarge()); await page.waitForTimeout(400); await f('kasstroom'); }
  await ctx.close(); });
