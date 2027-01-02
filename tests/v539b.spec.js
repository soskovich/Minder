/* v539 (punt 5): "Je spaarrekening tegen je doelen" › "Wijs toe ›". Op v535-stand (3 dec, GECONSTRUEERD) met de losse storting van
 * EUR 86,47 van Main naar Instant Savings (de rest van de opname van 30 nov uit Inrichting).
 *   TZ=Europe/Amsterdam npx playwright test tests/v539b.spec.js
 * a: de knop staat bij "niet toegewezen"; de storting krijgt een bestemming in de sheet, niets voorgeselecteerd; na "Inrichting woning" is
 *    niet toegewezen EUR 0, telt de storting in lagenGestort bij Doelen, en staat "storting achter" bij Doelen niet meer.
 * b: per bestemming een leeg bedragveld; samen hooguit wat niet toegewezen is (anders staat Toewijzen uit met de reden). */
const { test, expect } = require('./klok');
const S = require('./v535-stand');

async function stand(page) {
  await S.boot(page, { dag: '2026-12-03' });
  await page.evaluate(({ MAIN, SPAAR }) => {
    const add = (acc, a, n) => { const t = { id: 'v535st' + acc.slice(-4) + (a < 0 ? 'u' : 'i'), date: '2026-12-03', amount: a, acc, name: n, desc: 'From Main to Instant Savings', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); return t; };
    add(MAIN, -86.47, 'Instant Savings'); window.__st = add(SPAAR, 86.47, 'Salarisrekening').id;
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {}
    /* het saldo van de spaarrekening na de storting zoals op het toestel: EUR 86,47 niet toegewezen (GECONSTRUEERD op de toewijzing) */
    const A = spaarPlanAansl(); SET.manualBal[SPAAR] = Math.round((accBalance(SPAAR) + A.toe + 86.47 - A.saldo) * 100) / 100;
    save(); try { runMemoVergeten(); } catch (_) {} render();
  }, { MAIN: S.MAIN, SPAAR: S.SPAAR });
}
const meet = (page) => page.evaluate(() => { const A = spaarPlanAansl(); const G = lagenGestort(); let lab = ''; try { lab = planLaagDetail('doelen', lagenData(), lagenTegelData(), null, lagenPeriode(), 0); } catch (_) {}
  go('vooruit'); render(); const plan = document.querySelector('#s-vooruit').innerText;
  return { vrij: A && A.vrij, doelen: G.lagen.find((l) => l.k === 'doelen').gestort, lab, plan }; });

test('a · de storting krijgt een bestemming; daarna niet toegewezen EUR 0 en geen "storting achter"', async ({ page }) => {
  test.setTimeout(120000);
  await stand(page);
  const voor = await meet(page);
  expect(voor.vrij, 'de storting staat als niet toegewezen').toBeCloseTo(86.47, 2);
  expect(voor.lab + ' ' + voor.plan, 'v560 (deel c): netto eruit bij een plan van nul').toMatch(/€\d+ opgenomen<span class="sub">geen storting gepland/);
  await page.evaluate(() => openSpaarPlanAansl());
  await expect(page.locator('#spaarPlanSheet [data-spaarwijstoe]')).toHaveCount(1);
  await page.click('#spaarPlanSheet [data-spaarwijstoe]');
  const chips = await page.evaluate(() => [...document.querySelectorAll(`#spaarToewijs [data-sptoestort="${window.__st}"] [data-sptoestortnaar]`)].map((b) => [b.dataset.sptoestortnaar, b.className, b.getAttribute('aria-pressed')]));
  expect(chips.map((c) => c[0])).toEqual(expect.arrayContaining(['noodfonds', 'iw', 'vrij']));
  for (const c of chips) expect([c[1], c[2]], 'niets voorgeselecteerd').toEqual(['btn sec', 'false']);
  expect(await page.evaluate(() => [...document.querySelectorAll('#spaarToewijs [data-sptoeveld]')].every((i) => i.value === '')), 'lege velden').toBe(true);
  expect(await page.evaluate(() => document.querySelector('#spaarToewijs [data-sptoebevestig]').disabled), 'zonder keuze uit').toBe(true);
  expect(await page.evaluate(() => JSON.stringify(SET.stortingBestemming || {})), 'openen schrijft niets').toBe('{}');
  await page.click(`#spaarToewijs [data-sptoestort] [data-sptoestortnaar="iw"]`);
  await page.click('#spaarToewijs [data-sptoebevestig]');
  const na = await meet(page);
  expect(na.vrij).toBeCloseTo(0, 2);
  expect(Math.round((na.doelen - voor.doelen) * 100) / 100, 'telt in lagenGestort bij Doelen').toBe(86.47);
  expect(na.lab + ' ' + na.plan).not.toMatch(/storting achter/);
  expect(await page.evaluate(() => SET.stortingBestemming[window.__st].naar)).toBe('iw');
  const r = await page.evaluate(() => { openSpaarPlanAansl(); return document.querySelector('#spaarPlanSheet [data-spaardeel="vrij"]').dataset.bedrag; });
  expect(+r).toBe(0);
});

test('b · per bestemming een bedrag, samen hooguit wat niet toegewezen is', async ({ page }) => {
  test.setTimeout(120000);
  await stand(page);
  await page.evaluate(() => openSpaarToewijs());
  const nf = await page.evaluate(() => planToeVan(PLAN_NF));
  await page.fill(`#spaarToewijs [data-sptoeveld="${await page.evaluate(() => PLAN_NF)}"]`, '100');
  expect(await page.evaluate(() => document.querySelector('#spaarToewijs [data-sptoebevestig]').disabled), 'boven 86,47 uit').toBe(true);
  expect(await page.evaluate(() => (document.querySelector('#sheet [data-voetreden]') || {}).innerText || '')).toMatch(/niet toegewezen/);
  await page.fill(`#spaarToewijs [data-sptoeveld="${await page.evaluate(() => PLAN_NF)}"]`, '50');
  await page.click('#spaarToewijs [data-sptoebevestig]');
  expect(await page.evaluate(() => planToeVan(PLAN_NF))).toBeCloseTo(nf + 50, 2);
  expect(await page.evaluate(() => spaarPlanAansl().vrij)).toBeCloseTo(36.47, 2);
});

/* v539 (aanvulling op punt 5): EUR 86,47 via het bedragveld aan Inrichting; Inrichting +86,47 (netto, het bestede deel blijft), niet
 * toegewezen EUR 0, de slotregel sluit, de toewijzing staat met datum in de log; meer dan niet toegewezen wordt geweigerd. */
test('c · Wijs toe aan Inrichting: +86,47, niet toegewezen 0, slotregel sluit, vastgelegd met datum', async ({ page }) => {
  test.setTimeout(120000);
  await stand(page);
  const voor = await page.evaluate(() => ({ iw: planToeVan('iw'), slot: spaarSlot(lagenData()), bruto: SET.goals.find((g) => g.id === 'iw').gespaard }));
  await page.evaluate(() => { openSpaarPlanAansl(); });
  await page.click('#spaarPlanSheet [data-spaarwijstoe]');
  await page.fill('#spaarToewijs [data-sptoeveld="iw"]', '86,47');
  await page.click('#spaarToewijs [data-sptoebevestig]');
  const na = await page.evaluate(() => { const S = spaarSlot(lagenData()); const L = (SET.planVerplaatsLog || []).slice(-1)[0];
    let lab = ''; try { lab = planLaagDetail('doelen', lagenData(), lagenTegelData(), null, lagenPeriode(), 0); } catch (_) {}
    return { iw: planToeVan('iw'), vrij: spaarPlanAansl().vrij, sluit: S.sluit, nv: S.nietVerklaard, slotVrij: S.vrij, L, lab }; });
  expect(Math.round((na.iw - voor.iw) * 100) / 100, 'Inrichting +86,47, het bestede deel blijft').toBe(86.47);
  expect(na.vrij).toBeCloseTo(0, 2);
  expect(na.sluit, 'de slotregel sluit').toBe(true);
  expect(na.L.van).toBe('__vrij'); expect(na.L.naar).toBe('iw'); expect(na.L.bedrag).toBe(86.47); expect(na.L.op).toBe('2026-12-03');
});

test('d · meer dan niet toegewezen wordt geweigerd, ook rechtstreeks', async ({ page }) => {
  test.setTimeout(120000);
  await stand(page);
  const r = await page.evaluate(() => { const iw = planToeVan('iw'), g = JSON.stringify(SET.goals); openSpaarToewijs(); window._spToe.bedrag.iw = '200';
    spaarToewijsZet(); return { gelijk: JSON.stringify(SET.goals) === g, iw: planToeVan('iw') === iw, uit: document.querySelector('#spaarToewijs [data-sptoebevestig]') }; });
  expect(r.gelijk, 'niets geschreven').toBe(true); expect(r.iw).toBe(true);
});

test('e · "niet toegewezen" is een bron in verplaats', async ({ page }) => {
  test.setTimeout(120000);
  await stand(page);
  await page.evaluate(() => { openSpaarPlanAansl(); });
  await page.click('#spaarPlanSheet [data-spaarvrijverplaats]');
  await expect(page.locator('#planVerplaats[data-pvvan="__vrij"]')).toHaveCount(1);
  const iw0 = await page.evaluate(() => planToeVan('iw'));
  await page.click('#planVerplaats [data-pvnaar="iw"]');
  await page.fill('#pvBedrag', '100');
  expect(await page.evaluate(() => document.querySelector('[data-pvbevestig]').disabled), 'boven 86,47 geweigerd').toBe(true);
  await page.fill('#pvBedrag', '86,47');
  await page.click('[data-pvbevestig]');
  const na = await page.evaluate(() => ({ iw: planToeVan('iw'), vrij: spaarPlanAansl().vrij, L: (SET.planVerplaatsLog || []).slice(-1)[0] }));
  expect(Math.round((na.iw - iw0) * 100) / 100).toBe(86.47); expect(na.vrij).toBeCloseTo(0, 2);
  expect(na.L.vanNaam).toBe('Niet toegewezen');
  // vanuit een doel is de bron te wisselen
  await stand(page);
  await page.evaluate(() => openPlanVerplaats(PLAN_NF));
  await page.click('#planVerplaats [data-pvvanvrij] span');
  await expect(page.locator('#planVerplaats[data-pvvan="__vrij"]')).toHaveCount(1);
});
