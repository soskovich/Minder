/* v528c: een borg hoort niet bij Openstaand op Grip › Zien (tenzij zijn terugdatum verstreken is), en "Grote uitgaven zonder
   potje" in Begrijpen leest de vorige en de lopende SALARISPERIODE in plaats van de vorige en de lopende kalendermaand.
   MINDER_TEST_PORT=<poort> TZ=Europe/Amsterdam npx playwright test tests/v528c.spec.js
   Elk gedrag heeft een sabotage in index.html (tools/v528c-sab.json) die de bijbehorende test rood maakt (zie het rapport). */
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');

const MAIN = 'NL01MAIN0000001111';

/* ===== een salarisperiode-wereld (era vanaf 24 nov, korte maand nov 1–23), zoals v528.spec.js =====
   maandelijks salaris op de 24e; `build` voegt per test leningen (SET.loans) en benoem-boekingen toe. */
async function wereld(page, dag, build) {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('_v528ccleared')) { localStorage.clear(); sessionStorage.setItem('_v528ccleared', '1'); } } catch (_) {} });
  await pinDatum(page, dag);
  await page.goto('/index.html');
  await page.evaluate((o) => {
    TX.length = 0; for (const k in OVR) delete OVR[k];
    const add = (id, date, amount, name, desc, acc, cat) => { const t = { id, date, amount, acc: acc || o.MAIN, name, desc, typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] }; categorize(t); t.id = id; TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    for (const m of ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']) add('inc-' + m, m + '-24', 3000, 'Werkgever', 'SALARIS LOON', o.MAIN);
    SET.wekGekozen = true;
    if (o.build) new Function('add', 'o', 'SET', o.build)(add, o, SET);
    try { applyOwnAccounts(); } catch (_) {} save(); try { buildAccMeta(); } catch (_) {} window._rekV = null; try { runMemoVergeten(); } catch (_) {} render();
  }, { MAIN, build: build || null });
}

// ========================= BORG NIET OP GRIP =========================
/* vier uitgeleende posten op 27 nov: een lening (geen borg), een borg zonder terugdatum, een borg met een VERSTREKEN terugdatum
   (20 nov < 27 nov), en een borg met een terugdatum in de TOEKOMST (10 dec). Alleen de lening en de verstreken borg horen onder
   Openstaand; de twee andere borgen niet. */
const LENINGEN = `
  SET.loans = [
    { id: 'leen1', naam: 'Kayani', richting: 'uit', soort: 'lening', bedrag: 500, open: 500, datum: '2026-11-10', terug: '' },
    { id: 'borg-geen', naam: 'Pensioenfonds', richting: 'uit', soort: 'borg', bedrag: 1620, open: 1620, datum: '2026-11-16', terug: '' },
    { id: 'borg-verstreken', naam: 'Verhuurder', richting: 'uit', soort: 'borg', bedrag: 300, open: 300, datum: '2026-11-01', terug: '2026-11-20' },
    { id: 'borg-toekomst', naam: 'Nutsbedrijf', richting: 'uit', soort: 'borg', bedrag: 400, open: 400, datum: '2026-11-01', terug: '2026-12-10' },
  ];`;

test('een borg zonder terugdatum staat niet onder Openstaand, een lening wel', async ({ page }) => {
  await wereld(page, '2026-11-27', LENINGEN);
  const r = await page.evaluate(() => {
    const ids = gripOpenLeningen().map((x) => x.l.id);
    const kaart = gripOpenstaandKaart();
    const kaartIds = [...kaart.matchAll(/data-openlening="([^"]+)"/g)].map((m) => m[1]);
    return { ids, kaartIds, kaart };
  });
  expect(r.ids).toContain('leen1');            // een gewone lening staat er wel
  expect(r.kaartIds).toContain('leen1');
  expect(r.ids).not.toContain('borg-geen');    // een borg zonder terugdatum niet
  expect(r.kaartIds).not.toContain('borg-geen');
  expect(r.kaart).toMatch(/Uitgeleend · Kayani/);   // de lening leest "Uitgeleend · <naam>"
});

test('een borg met een verstreken terugdatum staat er wel ("Borg · <naam> · terug <datum> (verstreken)"), een met een toekomstige niet', async ({ page }) => {
  await wereld(page, '2026-11-27', LENINGEN);
  const r = await page.evaluate(() => {
    const ids = gripOpenLeningen().map((x) => x.l.id);
    const kaart = gripOpenstaandKaart();
    const kaartIds = [...kaart.matchAll(/data-openlening="([^"]+)"/g)].map((m) => m[1]);
    return { ids, kaartIds, kaart };
  });
  expect(r.ids).toContain('borg-verstreken');        // een verstreken borg hoort er wel
  expect(r.kaartIds).toContain('borg-verstreken');
  expect(r.ids).not.toContain('borg-toekomst');      // een toekomstige terugdatum is niet verstreken → niet getoond
  expect(r.kaartIds).not.toContain('borg-toekomst');
  expect(r.kaart).toMatch(/Borg · Verhuurder · terug 20 nov \(verstreken\)/);   // de verstreken borg leest "Borg · <naam> · terug <datum> (verstreken)"
});

// ========================= GROTE UITGAVEN ZONDER BUDGET PER PERIODE =========================
/* twee grote uitgaven zonder budget (onvoorzien = geenNorm, dus benoem-kandidaat): een van 9 okt (vorige kalendermaand, maar
   VÓÓR de vorige periode 1–23 nov) en een van 10 nov (in de korte maand 1–23 nov = de vorige periode van 24 nov – 23 dec). */
const BENOEM = `
  add('groot-okt', '2026-10-09', -159, 'Posh Clinic', 'BEA, BETAALPAS POSH CLINIC', o.MAIN, 'onvoorzien');
  add('groot-nov', '2026-11-10', -159, 'Posh Clinic', 'BEA, BETAALPAS POSH CLINIC', o.MAIN, 'onvoorzien');`;

test('een grote uitgave zonder budget uit de vorige kalendermaand maar vóór de vorige periode staat niet in Begrijpen', async ({ page }) => {
  await wereld(page, '2026-11-27', BENOEM);
  const r = await page.evaluate(() => {
    const P = periodeVan(vandaagYMD());
    const blok = benoemBegrijpenBlok();
    const ids = [...blok.matchAll(/data-benoemrij="([^"]+)"/g)].map((m) => m[1]);
    return { soort: P ? P.soort : null, start: P ? P.start : null, eind: P ? P.eind : null, ids };
  });
  expect(r.soort).toBe('periode');            // de era is actief (de vorige/lopende periode gelden)
  expect(r.start).toBe('2026-11-24');
  expect(r.ids).not.toContain('groot-okt');   // 9 okt valt in geen van beide periodes
  expect(r.ids).toContain('groot-nov');        // 10 nov wel (controle dat het blok überhaupt vult)
});

test('een grote uitgave zonder budget uit de korte maand (1–23 nov) staat wel in Begrijpen', async ({ page }) => {
  await wereld(page, '2026-11-27', BENOEM);
  const r = await page.evaluate(() => {
    const blok = benoemBegrijpenBlok();
    const ids = [...blok.matchAll(/data-benoemrij="([^"]+)"/g)].map((m) => m[1]);
    // de vorige periode = de korte maand 1–23 nov (de dag vóór de periodestart)
    const prev = periodeVan(rekDag(periodeVan(vandaagYMD()).start, -1));
    return { ids, prevStart: prev.start, prevEind: prev.eind, prevKort: prev.korteMaand };
  });
  expect(r.prevStart).toBe('2026-11-01');     // de vorige periode is de korte maand 1–23 nov
  expect(r.prevEind).toBe('2026-11-23');
  expect(r.prevKort).toBe(true);
  expect(r.ids).toContain('groot-nov');        // en de uitgave van 10 nov staat er
});

/* tegenproef pre-era: op 20 nov (vóór de eerste salarisperiode, pv = 24 nov) leest het blok de kalendermaanden [okt, nov], dus
   dan staat de uitgave van 9 okt er WEL. Zo is "leest periodes" te onderscheiden van "leest altijd kalendermaanden". */
test('pre-era (20 nov): het blok leest de kalendermaanden, dus 9 okt staat er wel', async ({ page }) => {
  await wereld(page, '2026-11-20', BENOEM);
  const r = await page.evaluate(() => {
    const P = periodeVan(vandaagYMD());
    const blok = benoemBegrijpenBlok();
    const ids = [...blok.matchAll(/data-benoemrij="([^"]+)"/g)].map((m) => m[1]);
    return { soort: P ? P.soort : null, ids };
  });
  expect(r.soort).toBe('maand');              // 20 nov < 24 nov → pre-era, kalendermaanden
  expect(r.ids).toContain('groot-okt');        // 9 okt valt in de vorige kalendermaand → staat er
  expect(r.ids).toContain('groot-nov');
});
