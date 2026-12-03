/* v536: schermafdrukken op 390px van de nagebouwde stand (alleen voor het rapport). */
const { test } = require('../klok');
const S = require('../v536-stand');
const UIT = process.env.SHOT_DIR || 'test-results/v536-shots';   // SHOT_DIR=<map> zet ze ergens anders
const toon = (page, tab, sel) => page.evaluate(({ tab, sel }) => { try { closeSheet(); } catch (_) {} go('maand'); window._gripTab = tab; renderMaand(); const e = document.querySelector(sel); if (e) e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }, { tab, sel });
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
test('1 blok 3 op ma 7 dec met de weekvraag', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-07', kas: false });
  await toon(page, 'kiezen', '#gripAfsprakenPeriode'); await page.screenshot({ path: UIT + '/1-blok3-weekvraag-7dec.png' });
});
test('2 de doorvraag', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-07', kas: false, mis: true });
  await page.evaluate(() => weekmAntw('af10m', 2, 'nietnodig'));
  await toon(page, 'kiezen', '[data-afspperiode="af10m"]'); await page.screenshot({ path: UIT + '/2-doorvraag.png' });
});
test('3 bijstelmoment op Zien en in blok 2', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-07', kas: false, mis: true });
  await toon(page, 'zien', '#gripOpvalt'); await page.screenshot({ path: UIT + '/3a-bijstel-zien.png' });
  await toon(page, 'kiezen', '#gripGedrag'); await page.screenshot({ path: UIT + '/3b-bijstel-blok2.png' });
});
test('4 halverwege op 14 dec', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-14', kas: false, mis: true });
  await toon(page, 'kiezen', '#gripAfsprakenPeriode'); await page.screenshot({ path: UIT + '/4-halverwege-14dec.png' });
});
test('5 de afsluitvraag op 23 dec', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-23', kas: false, mis: true });
  await toon(page, 'terugblik', '[data-terugafsluitvraag]'); await page.screenshot({ path: UIT + '/5-afsluiten-23dec.png' });
});
