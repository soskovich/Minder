const { test } = require('../klok'); const H = require('../v549-helpers');
test('probe', async ({ page }) => { const d = H.lees(); test.setTimeout(200000);
  for (const w of [390, 360]) { const p = await page.context().newPage(); await H.laad(p, d, w, 844);
  for (const s of (process.env.PAG||'dash').split(',')) { await H.naar(p, s); console.log(w, s, JSON.stringify(await H.pas(p, s)), JSON.stringify(await H.breuken(p, s)));
    if (process.env.SHOT) await p.screenshot({ path: `/tmp/claude-0/s/521269883482/scratchpad/${s}-${w}.png`, fullPage: true }); } await p.close(); } });
