/* v364: DE BUDGETEDITOR HEEFT EEN INGANG OP GRIP, EN ALLEEN DAAR (keuze a van de gebruiker). "Budget aanpassen ›"
   staat rechts in de kop van Deze maand en opent de editor op de lopende maand, ook als Inzichten op een andere
   maand staat. De tik opent niet ook de sheet van de kop. Plan krijgt geen ingang. Fixture: deze-maand-stand.js.
   v387: de kaart Deze maand is weg; de link staat op Zien, rechts onder de bridge, en is nog steeds de enige.
   v428: de link verhuist naar Kiezen (Al gekozen deze maand), want alleen Kiezen verandert iets. Nog steeds de enige. */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const { boot } = require('./deze-maand-stand');

const naarGrip = async (page) => { await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); }); await page.waitForSelector('#gripAlGekozen [data-budgetlink]'); };

for (const w of [360, 390]) {
  test(`${w}px: de link staat zichtbaar in Kiezen, zonder overloop`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: w === 360 ? 640 : 844 });
    await boot(page); await naarGrip(page);
    const r = await page.evaluate(() => {
      const k = document.querySelector('#gripAlGekozen'), l = k.querySelector('[data-budgetlink]'); l.scrollIntoView({ block: 'center' });
      const kb = k.getBoundingClientRect(), lb = l.getBoundingClientRect();
      return { tekst: l.innerText, zicht: getComputedStyle(l).visibility, lb: [lb.left, lb.right, lb.top, lb.bottom], kb: [kb.left, kb.right],
        docW: document.documentElement.scrollWidth, winW: innerWidth, kaartOver: k.scrollWidth - k.clientWidth };
    });
    expect(r.tekst).toBe('Budget aanpassen ›');
    expect(r.zicht).toBe('visible');
    expect(r.lb[1] - r.lb[0]).toBeGreaterThan(40);
    expect(r.lb[0]).toBeGreaterThanOrEqual(r.kb[0]); expect(r.lb[1]).toBeLessThanOrEqual(r.kb[1]);
    expect(r.lb[3]).toBeLessThan(w === 360 ? 640 : 844);   // binnen het scherm
    expect(r.docW).toBeLessThanOrEqual(r.winW);
    expect(r.kaartOver).toBeLessThanOrEqual(0);
  });
}

test('de link opent de editor op de lopende maand, ook als Inzichten op een andere maand staat', async ({ page }) => {
  await boot(page); await naarGrip(page);
  const voor = await page.evaluate(() => { curMonth = months().find((x) => x !== thisYM()); return { cur: curMonth, nu: thisYM(), set: JSON.stringify(SET) }; });
  expect(voor.cur).not.toBe(voor.nu);   // de invoer draagt het geval: zonder link zou de editor de maand van Inzichten nemen
  await page.evaluate(() => document.querySelector('#gripAlGekozen [data-budgetlink]').click());
  const r = await page.evaluate(() => ({ m: window._budgetSheet, head: !!document.getElementById('budgetSheetHead'),
    vooruit: !!document.getElementById('gripVooruit'), set: JSON.stringify(SET) }));
  expect(r.m).toBe(voor.nu);
  expect(r.head).toBe(true);
  expect(r.vooruit).toBe(false);   // de tik opent niet ook de sheet van de kop
  expect(r.set).toBe(voor.set);    // openen schrijft niets
});

/* v387: de kop van de kaart is weg; zijn sheet opent vanuit de bridge (begin en eind, grip-brug-tik.spec.js). */

/* v543 (punt 55, gevraagd door de gebruiker): Plan draagt de link nu ook (en Begrijpen op Grip); Inzichten en Home niet. Nog steeds EEN plek in de bron. */
test('Inzichten en Home dragen de link niet; Plan wel, dezelfde link', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => go('vooruit'));
  expect(await page.evaluate(() => document.querySelectorAll('#s-vooruit [data-planbudgetlink] [data-budgetlink]').length)).toBe(1);
  for (const s of ['ins', 'dash']) {
    await page.evaluate((x) => go(x), s);
    expect(await page.evaluate(() => ({ l: document.querySelectorAll('[data-budgetlink]:not(#s-maand *):not(#s-vooruit *)').length,
      t: [...document.querySelectorAll('.screen.active, section.active')].map((e) => e.innerText).join(' ').includes('Budget aanpassen') }))).toEqual({ l: 0, t: false });
  }
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  expect(src.split('data-budgetlink').length - 1).toBe(2);   // v567: GRIP_BUDGETLINK op Kiezen, en de voet van Plan met dezelfde editor
});
