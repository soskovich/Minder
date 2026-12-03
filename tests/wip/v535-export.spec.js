/* v535 op de echte back-up (MINDER_EXPORT, nooit in de repo). Deel 0 van het rapport: wat Terugblik toont, de eenheden en
   SET.maandAfsluiting, per keuze sinds september de soort, de meetlat, de uitkomst en de meting, en de telling van "Wat bij jou werkt".
   Daarna de schermafdrukken op 390px op 2 dec (Terugblik voor en na het afsluiten van november (1–23), blok 2, Lagen en Fundament).
     MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-02.json WIP=1 TZ=Europe/Amsterdam npx playwright test tests/wip/v535-export.spec.js
   Zonder MINDER_EXPORT skipt elke test. De verwachtingen van de opdracht staan als asserties; een afwijking is een meting, geen fout van
   de test: lees dan de tabel in de uitvoer. */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('../klok');
const D = require('./v534-data');
const UIT = path.join(__dirname, '..', '..', 'test-results', 'v535-export');

test.describe.configure({ mode: 'serial' });

test('deel 0: eenheden, afsluitingen, keuzes per eenheid en de telling (2 dec)', async ({ page }) => {
  const d = D.lees(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await D.laad(page, d, '2026-12-02');
  const r = await page.evaluate(() => {
    const E = terugEenheden();
    const rijen = []; for (const U of E) for (const k of terugKeuzes(U, E)) rijen.push({ eenheid: U.label, key: U.key, naam: k.naam, soort: k.klasse, uitkomst: k.s, meting: k.gebeurde, waarom: k.waarom, meetlat: k.meetlat });
    const T = bijJouWerkt();
    return { eenheden: E.map((u) => ({ key: u.key, label: u.label, periode: u.periode, afgesloten: terugAfgesloten(u) })), afsluiting: Object.keys(SET.maandAfsluiting || {}),
      rijen, telling: { vanzelf: [T.vanzelf.ok, T.vanzelf.n, T.vanzelf.ja, T.vanzelf.nee], regel: [T.regel.ok, T.regel.n, T.regel.ja, T.regel.nee], eerst: T.eerst },
      kiezen: gripCyc().kies.map((x) => x.id) };
  });
  console.log('EENHEDEN', JSON.stringify(r.eenheden));
  console.log('AFGESLOTEN', JSON.stringify(r.afsluiting));
  console.log('KEUZES (eenheid | naam | soort | uitkomst | meting | waarom)');
  for (const x of r.rijen) console.log(`  ${x.eenheid} | ${x.naam} | ${x.soort} | ${x.uitkomst} | ${x.meting} | ${x.waarom}`);
  console.log('TELLING', JSON.stringify(r.telling));
  console.log('KIEZEN', JSON.stringify(r.kiezen));
  /* de verwachtingen uit de opdracht */
  expect(r.eenheden.find((u) => u.key === '2026-11').afgesloten).toBe(false);
  /* v535b (punt 2): november (1–23) is nog niet afgesloten, dus telt hij niet; tests/v535b-export.spec.js c leidt de namen los af */
  expect([...r.telling.vanzelf[2], ...r.telling.vanzelf[3], ...r.telling.regel[2], ...r.telling.regel[3]].some((n) => /10 minuten/.test(n))).toBe(false);
  const nov = r.rijen.find((x) => x.key === '2026-11' && /spaargeld/i.test(x.naam));
  expect(nov && nov.uitkomst).toBe('nietmee');
  const tien = r.rijen.find((x) => /10 minuten/.test(x.naam));
  expect(tien && tien.uitkomst).toBe('nee');
  expect(tien.meting).toMatch(/€208/); expect(tien.meting).toMatch(/€54/);
});

test('schermafdrukken op 390px (2 dec)', async ({ page }) => {
  const d = D.lees(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  fs.mkdirSync(UIT, { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await D.laad(page, d, '2026-12-02');
  const shot = async (naam) => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(UIT, naam + '.png'), fullPage: true }); };
  await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('terugblik'); }); await shot('1-terugblik-voor');
  await page.evaluate(() => { terugAfsluitJa('2026-11'); closeSheet(); gripKiesTab('terugblik'); }); await shot('2-terugblik-na');
  await page.evaluate(() => { document.querySelector('[data-bijjouwerkt]').scrollIntoView(); }); await shot('3-wat-bij-jou-werkt');
  await page.evaluate(() => { gripKiesTab('kiezen'); const g = document.getElementById('gripGedrag'); if (g) g.scrollIntoView(); }); await shot('4-blok2');
  await page.evaluate(() => openGripLagen()); await shot('5-lagen');
  await page.evaluate(() => { closeSheet(); openGripFundament(); }); await shot('6-fundament');
  console.log('schermafdrukken in', UIT);
});

/* deel 4e op de back-up van 3 dec (MINDER_EXPORT_3DEC): na "Inrichting" staat Doelen deze periode op EUR 725 en Beschermen op EUR 905. */
test('deel 4e: de losse storting van EUR 86,47 naar Inrichting (3 dec)', async ({ page }) => {
  const p = process.env.MINDER_EXPORT_3DEC; if (!p) { test.skip(); return; }
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  await D.laad(page, d, '2026-12-03');
  const r = await page.evaluate(() => { const L = losseStortingen(); const S = L.find((x) => Math.abs(x.bedrag - 86.47) < 0.01);
    const voor = lagenGestort().lagen.map((l) => [l.k, l.gestort]); if (S) stortingBestemmingZet(S.id, S.hint ? S.hint.doel : null);
    const G = lagenGestort(); return { S: S && { bedrag: S.bedrag, hint: S.hint }, voor, na: G.lagen.map((l) => [l.k, l.gestort, l.plan]) }; });
  console.log(JSON.stringify(r));
  expect(r.S && r.S.hint && r.S.hint.naam).toBe('Inrichting');
  const na = Object.fromEntries(r.na.map(([k, g]) => [k, Math.round(g)]));
  expect(na.doelen).toBe(725); expect(na.beschermen).toBe(905);
});
