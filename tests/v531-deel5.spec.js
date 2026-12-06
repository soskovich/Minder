/* v531 · DEEL 5 (drie kleine punten uit de controle van v529) + de label-regel van deel 1/5b.
 * Op de back-up van 29 nov, datum 2026-11-29. Zonder MINDER_EXPORT skipt elke test.
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-11-29.json TZ=Europe/Amsterdam npx playwright test tests/v531-deel5.spec.js
 * 5a: Zien "Waar het vandaan komt" draagt een richting bij beide bedragen.
 * 5b/deel 1: de restant-post in de staaf vaste lasten heet "oude huur (gestopt)", niet "Ml Macnack"/"Nathaniel".
 * 5c: de staaflabels op Begrijpen zijn niet afgekapt op 360px (ze breken over meer regels). */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');

const HTML = () => fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function exportData() { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); }

async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: HTML() }));
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((x) => { if (!sessionStorage.getItem('rep')) { for (const k in x) localStorage.setItem(k, x[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag || '2026-11-29');
  await page.goto('/index.html');
}

test('5b/deel 1 · de restant in de staaf vaste lasten heet "oude huur (gestopt)"; geen tegenpartij op Grip', async ({ page }) => {
  const d = exportData(); if (!d) { test.skip(); return; }
  await laad(page, d);
  const r = await page.evaluate(() => {
    const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    // begRestantNaam voor huur
    const naam = begRestantNaam('huur');
    // render alle vier tabs, verzamel de tekst
    const teksten = {};
    for (const tab of ['zien', 'begrijpen', 'kiezen', 'terugblik']) {
      go('maand'); window._gripTab = tab; renderMaand();
      teksten[tab] = clean(document.getElementById('gripInhoud').innerText);
    }
    // de restant-naam moet in Begrijpen staan (de brug/door-je-budget)
    return { naam, begrijpen: teksten.begrijpen, allGrip: Object.values(teksten).join(' || ') };
  });
  expect(r.naam).toBe('oude huur (gestopt)');
  expect(r.begrijpen).toContain('oude huur (gestopt)');
  // de tegenpartij staat nergens op Grip
  expect(r.allGrip).not.toContain('Macnack');
  expect(r.allGrip).not.toContain('Nathaniel');
});

test('5a · Zien "Waar het vandaan komt" draagt een richting bij beide bedragen', async ({ page }) => {
  /* v542 (migratie): "Als je zo doorgaat" met "Waar het vandaan komt" is van Zien af; de budgetbalk onder de tegels draagt de oorzaken als
     chips, en elke chip zegt zijn richting in woorden (minder/meer, boven/onder, niet gebruikt). */
  const d = exportData(); if (!d) { test.skip(); return; }
  await laad(page, d);
  const r = await page.evaluate(() => {
    go('maand'); window._gripTab = 'zien'; renderMaand();
    return { oud: !!document.querySelector('[data-zdwaarvandaan]'), chips: [...document.querySelectorAll('#gripBudgetBalk [data-budgetchip]')].map((e) => e.innerText) };
  });
  expect(r.oud).toBe(false);
  expect(r.chips.length).toBeGreaterThan(0);
  for (const c of r.chips) expect(c).toMatch(/minder uitgegeven|meer uitgegeven|boven budget|onder budget|niet gebruikt/);
});

test('5c · geen afgekapt staaflabel op de Begrijpen-brug (360 en 390px)', async ({ page }) => {
  const d = exportData(); if (!d) { test.skip(); return; }
  for (const w of [360, 390]) {
    await page.setViewportSize({ width: w, height: 840 });
    await laad(page, d);
    const r = await page.evaluate(() => {
      go('maand'); window._gripTab = 'begrijpen'; renderMaand();
      const labs = [...document.querySelectorAll('#gripBegWaarom [data-brugeen]')];
      return labs.map(l => ({ t: String(l.textContent).trim(), trunc: l.scrollWidth > l.clientWidth + 1 }));
    });
    expect(r.length).toBeGreaterThan(0);
    // geen label afgekapt (ellipsis = scrollWidth > clientWidth)
    for (const l of r) expect(l.trunc, `label "${l.t}" afgekapt op ${w}px`).toBe(false);
    // de lange labels staan er voluit
    const alle = r.map(l => l.t).join(' | ');
    expect(alle).toContain('vaste lasten');
    await page.addInitScript(() => sessionStorage.removeItem('rep')); // volgende iteratie verse laad
  }
});
