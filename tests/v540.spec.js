/* v540: de slotregel van Plan naar Diagnose; op Plan alleen nog iets als er een handeling nodig is.
 *   TZ=Europe/Amsterdam npx playwright test tests/v540.spec.js
 * Stand: v540-stand (5 dec, GECONSTRUEERD): saldo EUR 3.920,47 = noodfonds 2.929 + doelen 905 + vrij 86,47, niet verklaard 0.
 * c: niet verklaard is sinds v534 op gegevens die de app kan maken per constructie nul (het plan begrenst elk doel op het saldo); de
 *    melding is het vangnet. De test maakt het pad met een omhulsel om lagenData() dat alleen nietVerklaard zet (GECONSTRUEERD). */
const { test, expect } = require('./klok');
const S = require('./v540-stand');

const plan = (page) => page.evaluate(() => { go('vooruit'); render(); const e = document.querySelector('#s-vooruit');
  const v = e.querySelector('[data-spaarvrij]'), n = e.querySelector('[data-spaarnietsluit]');
  return { tekst: e.innerText, vrij: v ? v.innerText : null, vrijWijs: !!(v && v.querySelector('[data-spaarvrijwijstoe]')), nietsluit: n ? n.innerText : null, slot: !!e.querySelector('[data-spaarslot]'), spRegel: !!e.querySelector('#spaarPlanRegel') }; });
const diag = (page) => page.evaluate(async () => { runControles('test'); const u = (SET.controles.uitkomst || []).find((x) => x.id === 'spaarslot');
  await diagOpen(); const d = document.querySelector('#controleDiag [data-spaarsluit]');
  const r = { status: d && d.dataset.spaarsluit, tekst: d ? d.innerText : '', rek: d ? d.querySelectorAll('[data-spaarsluitrek]').length : 0, u: u && { status: u.status, tekst: u.tekst } };
  closeSheet(); openJeCijfers(); const c = document.querySelector('#jeCijfers [data-spaarsluit]'); r.cijfers = c ? c.dataset.spaarsluit : null; closeSheet(); return r; });
const zetNv = (page, nv) => page.evaluate((nv) => { const o = window.lagenData; window.lagenData = function () { const L = o(); L.nietVerklaard = nv; return L; }; try { runMemoVergeten(); } catch (_) {} }, nv);

test('a · 5 dec: Plan "EUR 86 niet toegewezen · Wijs toe ›" en geen slotregel; Diagnose "Spaargeld sluit ✓" met de som', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page);
  const p = await plan(page);
  expect(p.vrij).toMatch(/€86 niet toegewezen/); expect(p.vrij).toMatch(/Wijs toe ›/); expect(p.vrijWijs).toBe(true);
  expect(p.tekst).not.toMatch(/Spaarrekeningen €[\d.,]+ =/);
  expect(p.slot).toBe(false); expect(p.nietsluit).toBe(null);
  expect(p.tekst.match(/niet toegewezen/g).length, 'vrij staat een keer op Plan').toBe(1);
  expect(p.spRegel, 'geen tweede regel met niet toegewezen').toBe(false);
  const d = await diag(page);
  expect(d.status).toBe('klopt'); expect(d.cijfers).toBe('klopt');
  expect(d.tekst).toMatch(/✓ Spaargeld sluit/);
  for (const r of [/Spaarrekeningen samen\s*€3\.920,47/, /noodfonds\s*€2\.929\n/, /doelen\s*€905\n/, /vrij\s*€86,47/, /niet verklaard\s*€0$/]) expect(d.tekst).toMatch(r);
  expect(d.rek, 'per rekening').toBeGreaterThan(0);
  expect(d.u).toEqual({ status: 'klopt', tekst: expect.stringMatching(/spaarrekeningen €3\.920,47 = noodfonds €2\.929 \+ doelen €905 \+ vrij €86,47 \+ niet verklaard €0/) });
  /* een tik op Wijs toe opent de toewijzing van v539, niets voorgeselecteerd */
  await page.click('#s-vooruit [data-spaarvrijwijstoe]');
  await expect(page.locator('#spaarToewijs')).toHaveCount(1);
  expect(await page.evaluate(() => [...document.querySelectorAll('#spaarToewijs [data-sptoeveld]')].every((i) => i.value === ''))).toBe(true);
});

test('b · na Wijs toe EUR 86 aan Inrichting staat er op Plan niets meer over de som; Diagnose blijft ✓', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page);
  await page.evaluate(() => openSpaarToewijs());
  await page.fill('#spaarToewijs [data-sptoeveld="iw"]', '86,47');
  await page.click('#spaarToewijs [data-sptoebevestig]');
  const p = await plan(page);
  expect(p.vrij).toBe(null); expect(p.nietsluit).toBe(null); expect(p.slot).toBe(false);
  expect(p.tekst).not.toMatch(/niet toegewezen|niet verklaard|Spaarrekeningen €/);
  const d = await diag(page);
  expect(d.status).toBe('klopt'); expect(d.tekst).toMatch(/doelen\s*€991,47\n/); expect(d.tekst).toMatch(/vrij\s*€0\n/);   // v543b: een toewijzing draagt zijn centen (foutenlijst 62)
});

test('c · niet verklaard boven EUR 1: melding op Plan met een tik naar de oorzaak; Diagnose ✗ met het verschil', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page);
  await zetNv(page, -48.5);
  const p = await plan(page);
  expect(p.nietsluit).toMatch(/Je spaargeld sluit niet: €49 niet verklaard/);
  expect(p.tekst).not.toMatch(/Spaarrekeningen €[\d.,]+ =/);
  await page.click('#s-vooruit [data-spaarnietsluit]');
  await expect(page.locator('#spaarSlotSheet')).toHaveCount(1);
  await page.evaluate(() => closeSheet());
  const d = await diag(page);
  expect(d.status).toBe('wacht'); expect(d.cijfers).toBe('wacht');
  expect(d.tekst).toMatch(/✗ Spaargeld sluit · €49 verschil/);
  expect(d.u.status).toBe('wacht');
  /* binnen EUR 1 sluit het: geen melding */
  await zetNv(page, -0.6);
  expect((await plan(page)).nietsluit).toBe(null);
});

test('d · vrij EUR 5 en vrij EUR 10: niets op Plan', async ({ page }) => {
  test.setTimeout(120000);
  for (const vrij of [5, 10]) {
    await S.boot(page, { vrij });
    expect(await page.evaluate(() => lagenData().vrij)).toBeCloseTo(vrij, 2);
    const p = await plan(page);
    expect(p.vrij, `vrij ${vrij}`).toBe(null); expect(p.nietsluit).toBe(null);
    expect(p.tekst).not.toMatch(/niet toegewezen|Spaarrekeningen €/);
  }
});

test('e · Grip draagt geen sluitregel', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page);
  const g = await page.evaluate(() => { go('maand'); render(); const t = [document.querySelector('#s-maand').innerText];
    for (const tab of ['zien', 'begrijpen', 'kiezen', 'terugblik']) { try { gripKiesTab(tab); } catch (_) {} t.push(document.querySelector('#s-maand').innerText); }
    return t.join('\n'); });
  expect(g).not.toMatch(/Spaarrekeningen €[\d.,]+ =|Spaargeld sluit/);
});

test('f · de bron: geen slotregel meer op Plan, en "Wijs toe" opent openSpaarToewijs', async ({ page }) => {
  await S.boot(page);
  const src = await page.evaluate(() => [String(planLagenKaart), String(spaarSluitPlanRegel)]);
  expect(src[0]).not.toMatch(/spaarSlotRegel/);
  expect(src[1]).toMatch(/openSpaarToewijs\(\)/); expect(src[1]).toMatch(/SPAAR_VRIJ_MELD/);
});
