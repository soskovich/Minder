/* v536 (i) · op je eigen back-up van 2 dec, met de datum op ma 7 dec: de weekvraag en de stipjes voor "eerst 10 minuten" staan in
 * blok 3. Sinds onderhoud 12 toetst hij alleen dat; de vergelijking met main de06e05 is weg (zie het commentaar in de test).
 * Zonder MINDER_EXPORT skipt hij.
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-02.json TZ=Europe/Amsterdam npx playwright test tests/v536-export.spec.js
 * De back-up komt nooit in de repo. */
const fs = require('fs');
const { test, expect } = require('./klok');
/* v551 deel 2 ronde 5: Kiezen staat in dichte rijen (vak(), <details>); innerText leest een dichte rij niet. Eerst alles openklappen
   (tests/grip-open.js, zoals de 39 andere), de beweringen zijn gelijk gebleven. */
require('./grip-open').alles(test);
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
async function laad(page, d) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  /* onderhoud 11 (punt 69): de klok staat vast op 7 dec 17:40 (tot hier 12:00 via de standaard van pinDatum, en de vergelijking hing aan
     de tijd van de run: "Cijfers gecontroleerd · <tijd>" en de sync-regel). En beide pagina's lezen pas als de controle-run klaar is
     (!window._ctrlTimer, CLAUDE.md v461), zodat de getoonde run-tijd niet afhangt van hoe snel de run is. Geen bewering veranderd. */
  await pinDatum(page, '2026-12-07', '17:40');
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof runControles === 'function' && !window._ctrlTimer, null, { timeout: 30000 }).catch(() => {});
}
test('i · 7 dec op je back-up: de weekvraag en de stipjes voor "eerst 10 minuten"', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    go('maand'); window._gripTab = 'kiezen'; renderMaand();
    const rij = [...document.querySelectorAll('#gripAfsprakenPeriode [data-afspperiode]')].find((e) => /10 minuten/.test(e.innerText));
    if (!rij) return null;
    openWeekmSheet(); const w = document.querySelector(`#weekmSheet [data-weekmsheetafspraak="${rij.getAttribute('data-afspperiode')}"]`) || document.createElement('div');   // v558: de weekvragen staan in het sheet
    return { stips: [...rij.querySelectorAll('[data-afspstip]')].map((e) => e.getAttribute('data-afspstip')),
      vragen: [...w.querySelectorAll('[data-weekvraag]')].map((e) => ({ week: +e.getAttribute('data-weekvraag'), cls: [...e.querySelectorAll('[data-weekantw]')].map((b) => b.className) })),
      antw: [...rij.querySelectorAll('[data-weekantwoord]')].map((e) => [+e.getAttribute('data-weekantwoord'), e.getAttribute('data-weekstand')]) };
  });
  expect(r, '"eerst 10 minuten" staat in blok 3').not.toBeNull();
  expect(r.stips.length, 'vijf stipjes (wk 1–4 en 23 dec)').toBe(5);
  expect(r.stips[0], 'week 1 is gemeten').not.toBe('leeg');
  expect(r.stips[1], 'week 2 is gemeten').not.toBe('leeg');
  const w2 = r.vragen.find((v) => v.week === 2) || null, a2 = r.antw.find((x) => x[0] === 2) || null;
  expect(!!(w2 || a2), 'de weekvraag van week 2 (open, of al beantwoord)').toBe(true);
  if (w2) expect(new Set(w2.cls).size, 'zonder selectie').toBe(1);

  /* onderhoud 12 (punt 1, gevraagd door de gebruiker): de vergelijking "Home, Inzichten, Plan, Begrijpen en Zien byte-gelijk aan
     de06e05" is weggehaald. Die eiste dat de pagina's buiten het onderwerp van v536 nooit meer bewust veranderen, en brak bij elke
     ronde erna; ze was al zeven keer gemigreerd (v540b, v541, v542, v543, onderhoud 11). Op 2 dec gepind op 7 dec verschilde Home
     nog door 2ceab03 (onderhoud 11 punt 88: de regel "Niet bijgewerkt sinds ..." bovenaan Home en de syncblokken in een sheet) en
     368f9af (v549 Home: de saldolegenda "betaal ... spaar ... reserveren ..."). Weggehaalde beweringen: home, ins, plan, planNog,
     begrijpen en zien gelijk aan de06e05. Wat v536 bouwde (de weekvraag en de stipjes voor "eerst 10 minuten") staat hierboven. */
});
