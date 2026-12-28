/* v532b · terugzetBronConflict per lopende periode (niet thisYM) + de vraag bij een opname zonder bron.
 * Op de back-up van 29 nov; zonder MINDER_EXPORT skipt elke test.
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-11-29.json TZ=Europe/Amsterdam npx playwright test tests/v532b.spec.js
 * a: de "Wat klopt?"-kaart leest de LOPENDE periode ('2026-11'), dus hij staat er ook op 1 dec (thisYM '2026-12'); met thisYM zou hij weg zijn.
 * b: een spaaropname zonder gekozen bron (sp.geen > 0) stelt ook de vraag (zonderBron), met "Kies de bron per opname ›". */
const fs = require('fs');
const { test, expect } = require('./klok');
/* v551 deel 2 ronde 5: Kiezen staat in dichte rijen (vak(), <details>); innerText leest een dichte rij niet. Eerst alles openklappen
   (tests/grip-open.js, zoals de 39 andere), de beweringen zijn gelijk gebleven. */
require('./grip-open').alles(test);
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}

test('a · de "Wat klopt?"-kaart leest de lopende periode, dus hij blijft staan op 1 dec', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d, '2026-12-01');
  const r = await page.evaluate(() => {
    const out = { thisYM: thisYM() };
    try { out.periodeYm = (eraEenheidNu() || {}).ym; } catch (_) {}
    // de default leest de periode-ym; met de kalendermaand (thisYM) is er geen conflict
    out.conflictDefault = !!terugzetBronConflict();
    out.conflictThisYM = !!terugzetBronConflict(thisYM());
    out.conflictPeriode = !!terugzetBronConflict(out.periodeYm);
    const K = terugzetBronConflict();
    out.ym = K ? K.ym : null;
    go('maand'); window._gripTab = 'kiezen'; renderMaand(); openKiesKaart('kiestzb');   // v558: administratie, achter Kloppen mijn gegevens
    const el = document.querySelector('#kiesKaart #gripTerugzetBron');
    out.kaart = !!el;
    out.tekst = el ? el.innerText.replace(/\s+/g, ' ').trim() : '';
    return out;
  });
  expect(r.thisYM, 'thisYM is december').toBe('2026-12');
  expect(r.periodeYm, 'de lopende salarisperiode is nog november').toBe('2026-11');
  // de vraag hoort bij de periode, niet bij de kalendermaand
  expect(r.conflictPeriode, 'conflict in de periode (2026-11)').toBe(true);
  expect(r.conflictThisYM, 'geen conflict in de kalendermaand (2026-12)').toBe(false);
  expect(r.conflictDefault, 'de default leest de periode, dus conflict').toBe(true);
  expect(r.ym, 'het record van de lopende periode').toBe('2026-11');
  expect(r.kaart, 'de "Wat klopt?"-kaart staat in Kiezen op 1 dec').toBe(true);
  expect(r.tekst).toMatch(/Wat klopt/i);
  expect(r.tekst).toMatch(/2\.174/);
});

test('b · een spaaropname zonder gekozen bron stelt ook de vraag (zonderBron), met "Kies de bron per opname"', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d, '2026-11-29');
  const r = await page.evaluate(() => {
    const out = {};
    // op de back-up zijn de opnames aan het noodfonds toegewezen (sp.geen = 0): dan geen zonderBron
    out.geenVoor = Math.round(opnameBronSplit('2026-11').geen);
    const K0 = terugzetBronConflict('2026-11');
    out.zonderVoor = K0 ? !!K0.zonderBron : null;
    // wis de bron van elke spaaropname van november → sp.geen > 0
    const sav = new Set(n26SavingsAccounts());
    for (const t of txOfMonth('2026-11')) if (isSpaarOpname(t, sav, true)) setOpnameBron(t.id, '');
    out.geenNa = Math.round(opnameBronSplit('2026-11').geen);
    const K = terugzetBronConflict('2026-11');
    out.conflict = !!K;
    out.zonderBron = K ? !!K.zonderBron : null;
    go('maand'); window._gripTab = 'kiezen'; renderMaand(); openKiesKaart('kiestzb');   // v558: administratie, achter Kloppen mijn gegevens
    const el = document.querySelector('#kiesKaart #gripTerugzetBron');
    out.kaart = !!el;
    out.kies = el ? !!el.querySelector('[data-tzbronkies]') : false;
    out.tekst = el ? el.innerText.replace(/\s+/g, ' ').trim() : '';
    return out;
  });
  // vooraf: de opnames dragen een bron (noodfonds), dus geen zonderBron
  expect(r.geenVoor, 'vooraf: elke opname heeft een bron').toBe(0);
  expect(r.zonderVoor, 'vooraf: de normale conflict-vraag, niet zonderBron').toBe(false);
  // na het wissen: een opname zonder bron → de vraag met zonderBron
  expect(r.geenNa, 'na het wissen staat er een opname zonder bron').toBeGreaterThan(0);
  expect(r.conflict, 'de vraag staat er ook zonder gekozen bron').toBe(true);
  expect(r.zonderBron, 'het is de zonderBron-variant').toBe(true);
  expect(r.kaart, 'de kaart staat in Kiezen').toBe(true);
  expect(r.kies, 'met "Kies de bron per opname"').toBe(true);
  expect(r.tekst).toMatch(/nog geen bron/i);
});
