/* v539 · de aflos-scenario's van v538 staan niet meer op Plan maar in Grip › Fundament.
 * Op tests/v538-stand.js (4 dec, GECONSTRUEERD): Auto Lease is de enige dure schuld (10,5%), met een lopende inleg naar Peaks.
 *   TZ=Europe/Amsterdam npx playwright test tests/v539.spec.js
 * a: (v568) op Plan staat de dure schuld een keer, in de uitklap van Beschermen; de losse kaart van v538 bestaat niet.
 * b: in het Fundament-sheet opent een tik op de dure schuld het scenario-sheet; Terug gaat naar het Fundament-sheet.
 * c: "Ik kijk naar aflossen" heet zo, legt de keuze vast zoals in v537 en opent het scenario-sheet (niet Plan).
 * d: een afspraak uit het sheet (via Grip) werkt zoals in v538.
 * e: de woningvraag in de doel-editor blijft. */
const { test, expect } = require('./klok');
const S = require('./v538-stand');

test('a · op Plan geen losse kaart; de dure schuld staat in de uitklap van Beschermen (v568)', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, { woning: true });
  const r = await page.evaluate(() => { go('vooruit'); render(); const p = document.querySelector('#s-vooruit');
    return { kaart: !!document.getElementById('planFundament'), rij: p.querySelectorAll('[data-planfundschuld]').length, tik: p.innerHTML.split('openAflossen(').length - 1, inLaag: p.querySelectorAll('[data-planlaag="beschermen"] [data-fundschuld], [data-laagdetail="beschermen"] [data-fundschuld]').length, tekst: /dure schuld|wat extra aflossen doet/i.test(p.innerText), dure: dureSchulden().length, fn: typeof window.planFundamentKaart }; });
  expect(r.dure, 'de stand draagt een dure schuld').toBe(1);
  expect(r.kaart).toBe(false); expect(r.rij).toBe(0); expect(r.tik).toBeGreaterThan(0); expect(r.inLaag).toBe(1); expect(r.tekst, 'dicht tot je de laag opent').toBe(false);
  expect(r.fn, 'de kaartfunctie is weg').toBe('undefined');
});

test('b · Grip › Fundament › Auto Lease opent het scenario-sheet, Terug gaat terug', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  await page.evaluate(() => { go('maand'); openGripFundament(); });
  await expect(page.locator('#gripFundamentSheet [data-fundschuld="lease"] [data-fundschuldscenario]')).toHaveCount(1);
  await page.click('#gripFundamentSheet [data-fundschuld="lease"]');
  await expect(page.locator('#aflosSheet[data-aflosschuld="lease"]')).toHaveCount(1);
  expect(await page.evaluate(() => document.querySelectorAll('#aflosSheet [data-aflossc]').length)).toBeGreaterThan(1);
  expect(await page.evaluate(() => !!document.querySelector('#aflosSheet [data-aflosgekozen]')), 'niets voorgeselecteerd').toBe(false);
  await page.click('#aflosSheet [data-aflossc="C"]');
  await expect(page.locator('#aflosDetail[data-aflosdetail="C"]')).toHaveCount(1);
  await page.click('#aflosSheet [data-aflosterug]');
  await expect(page.locator('#gripFundamentSheet')).toHaveCount(1);
  expect(await page.evaluate(() => document.getElementById('sheetBg').classList.contains('show'))).toBe(true);
});

test('c · "Ik kijk naar aflossen" legt vast en opent het scenario-sheet, niet Plan', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  await page.evaluate(() => { go('maand'); openGripFundament(); });
  const knop = page.locator('[data-fundafwegingknop="aflossen"]');
  await expect(knop).toHaveCount(1);
  const t = await knop.innerText();
  expect(t).toMatch(/^Ik kijk naar aflossen\b/); expect(t).not.toMatch(/\(Plan\)/); expect(t).not.toMatch(/opent Plan/);
  await knop.click();
  const r = await page.evaluate(() => ({ scherm: document.querySelector('.screen.active') && document.querySelector('.screen.active').id, sheet: !!document.querySelector('#aflosSheet[data-aflosschuld="lease"]'), terug: !!document.querySelector('#aflosSheet [data-aflosterug]'), K: SET.fundamentAfweging[fundamentPeriodeStart()] }));
  expect(r.sheet, 'het scenario-sheet staat open').toBe(true);
  expect(r.terug, 'v568: de schuld staat op Plan, dus hier Sluiten').toBe(false);
  expect(r.scherm, 'niet naar Plan').not.toBe('s-vooruit');
  expect(r.K.keuze).toBe('aflossen'); expect(r.K.op).toBe('2026-12-04'); expect(r.K.schuld).toBe('lease');
  // daarna: gekozen, zonder "(Plan)"
  const g = await page.evaluate(() => { openGripFundament(); const e = document.querySelector('[data-fundafweging]'); return { st: e.getAttribute('data-fundafweging'), t: e.innerText }; });
  expect(g.st).toBe('gekozen'); expect(g.t).toMatch(/je kijkt naar aflossen\./); expect(g.t).not.toMatch(/\(Plan\)/);
});

test('d · een afspraak uit het sheet via Grip werkt zoals in v538', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  await page.evaluate(() => { go('maand'); openGripFundament(); });
  await page.click('#gripFundamentSheet [data-fundschuld="lease"]');
  await page.click('#aflosSheet [data-aflossc="E"]');
  await page.click('#aflosSheet [data-aflosafspreek="E"]');
  const r = await page.evaluate(() => SET.afspraken.filter((a) => a.soort === 'aflossen').map((a) => ({ vorm: a.vorm, k: afspraakKlasse(a), st: !!afspraakStand(a) })));
  expect(r.map((a) => a.vorm).sort()).toEqual(['eenmalig', 'vast']);
  for (const a of r) { expect(a.k).toBe('vanzelf'); expect(a.st).toBe(true); }
  // de lopende afspraak staat daarna in het sheet
  await page.evaluate(() => { openGripFundament(); });
  await page.click('#gripFundamentSheet [data-fundschuld="lease"]');
  await expect(page.locator('#aflosSheet [data-aflosafspraak="2"]')).toHaveCount(1);
});

test('e · de woningvraag in de doel-editor blijft', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  const h = await page.evaluate(() => { const g = SET.goals.find((x) => /Kosten Koper/.test(x.naam || '')); return typeof goalWoningBlok === 'function' && goalWoningBlok(g); });
  expect(String(h)).toMatch(/Is dit voor een woning\?/);
});
