/* v563: de vier tabs op 360 en 412 px, in Prive en in Standaard (donker), zonder pop-up: schermafdruk, alle tekst (textContent en innerText) en
 * de maten van de menubalk. Draai hem op de vorige main (SHOT_DIR=voor) en op de tak (SHOT_DIR=na) en leg de tekst-*.json naast elkaar.
 *   SHOT_DIR=<map> WIP=1 TZ=Europe/Amsterdam npx playwright test tests/wip/visueel-shot.spec.js --workers=2 --fully-parallel */
const fs = require('fs');
const { test } = require('../klok');
const UIT = process.env.SHOT_DIR || 'shots';
fs.mkdirSync(UIT, { recursive: true });
for (const stand of ['v540', 'v527']) for (const w of [360, 412]) test(`tabs ${stand} ${w}`, async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: w, height: w === 360 ? 800 : 915 });
  await require(`../${stand}-stand`).boot(page, {});
  const uit = {};
  for (const thema of ['prive', 'standaard']) for (const [tab, naam] of [['dash', 'home'], ['ins', 'inzichten'], ['vooruit', 'plan'], ['maand', 'grip']]) {
    await page.evaluate(({ tab, thema }) => { SET.theme = thema; applyTheme(); closeSheet(); go(tab); closeSheet(); window.scrollTo(0, 0); }, { tab, thema });
    await page.waitForTimeout(400);
    await page.evaluate(() => { closeSheet(); const t = document.querySelector('#toast,.toast'); if (t) t.style.display = 'none'; });
    if (stand === 'v540') await page.screenshot({ path: `${UIT}/${thema}-${w}-${naam}.png` });
    uit[`${thema}-${naam}`] = await page.evaluate(() => {
      const s = document.querySelector('.screen.active'), lijst = document.getElementById('homeRecent'), ruim = (t) => t.replace(/\s+/g, ' ').trim();
      const rest = s.cloneNode(true), rl = rest.querySelector('#homeRecent'); if (rl) rl.remove();
      const serif = [...document.querySelectorAll('.app-head *,.screen.active *')].filter(e => e.getClientRects().length && /Georgia/.test(getComputedStyle(e).fontFamily) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())).map(e => ruim(e.textContent).slice(0, 50));
      return { tekst: ruim(rest.textContent), zichtbaar: ruim(s.innerText), nav: ruim(document.querySelector('.nav').textContent), kop: ruim(document.querySelector('.app-head').textContent),
        recent: lijst ? [...lijst.querySelectorAll('[data-recentrij]')].filter(e => e.getClientRects().length).length : null, recentTekst: lijst ? ruim(lijst.textContent) : null, serif, navHoogte: document.querySelector('.nav').offsetHeight, hoogte: document.documentElement.scrollHeight, breed: document.documentElement.scrollWidth,
        meta: document.querySelector('meta[name=theme-color]').content, navBg: getComputedStyle(document.querySelector('.nav')).backgroundColor };
    });
  }
  fs.writeFileSync(`${UIT}/tekst-${stand}-${w}.json`, JSON.stringify(uit, null, 1));
});
