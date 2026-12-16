/* v536 (i) · op je eigen back-up van 2 dec, met de datum op ma 7 dec: de weekvraag en de stipjes voor "eerst 10 minuten" staan in
 * blok 3, en verder niets wat niet bij deze ronde hoort (Home, Inzichten, Plan en Begrijpen byte-gelijk aan main de06e05; Zien
 * byte-gelijk behalve de regel "Weekmeting", de regels van het ritme in "Wat nu opvalt", en sinds v541 "Totaal saldo op" en "Tempo boven plan"). Zonder MINDER_EXPORT skipt hij.
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-02.json TZ=Europe/Amsterdam npx playwright test tests/v536-export.spec.js
 * De back-up komt nooit in de repo. */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
const BASIS = 'de06e05';
async function laad(page, d, body) {
  await page.route('**/sw.js', (r) => r.abort());
  if (body) await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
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
const schermen = (page) => page.evaluate(() => {
  const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const uit = {};
  go('dash'); try { renderDash(); } catch (_) {} uit.home = clean(document.querySelector('#s-dash') && document.querySelector('#s-dash').innerText);
  go('ins'); try { renderIns(); } catch (_) {} uit.ins = clean(document.querySelector('#s-ins') && document.querySelector('#s-ins').innerText);
  /* v540b (migratie, gevraagd door de gebruiker): de slotregel (data-spaarslot) is bij v540 van Plan af, en vrij geld staat er sindsdien
     alleen nog in de twee regels van v540 ("niet toegewezen · Wijs toe" en "sluit niet", eigen spec v540); spaarVrijLine (.spaar-vrij,
     v172) is bij v540b van het scherm. Die vallen aan beide kanten buiten de vergelijking. spaarPlanRegel droeg tot v540 ook "niet
     toegewezen"; die regel gaat uit de tekst en zijn "nog terug" wordt apart vergeleken (uit.planNog). Dezelfde vorm als v537-export. */
  go('vooruit'); const pv = document.querySelector('#s-vooruit');
  if (pv) { const sp = pv.querySelector('#spaarPlanRegel'); uit.planNog = sp ? Math.round((+sp.getAttribute('data-spaarplannog') || 0) * 100) / 100 : 0; if (uit.planNog < 0.5) uit.planNog = 0;
    /* v543 (migratie, gevraagd door de gebruiker na de export-run op d3d5c3b): Plan draagt sinds v543 de link "Budget aanpassen ›"
       (data-planbudgetlink, punt 55: de budgeteditor heeft een ingang op Plan). Die link valt aan beide kanten buiten de vergelijking;
       de oude commit heeft hem niet, dus daar haalt dit niets weg. De rest van Plan blijft byte-gelijk. */
    for (const e of pv.querySelectorAll('[data-spaarslot], [data-spaarvrij], [data-spaarnietsluit], .spaar-vrij, #spaarPlanRegel, [data-planbudgetlink]')) e.remove(); }
  uit.plan = clean(pv && pv.innerText);
  /* v543: Begrijpen draagt sinds v543 ook "Budget aanpassen ›" (data-begbudgetlink, punt 55). Die regel valt aan beide kanten
     buiten de vergelijking, net als de link op Plan hierboven; de rest van Begrijpen blijft byte-gelijk. */
  go('maand'); window._gripTab = 'begrijpen'; renderMaand(); { const gi = document.getElementById('gripInhoud'); for (const e of gi.querySelectorAll('[data-begbudgetlink]')) e.remove(); uit.begrijpen = clean(gi.innerText); }
  window._gripTab = 'zien'; renderMaand();
  const I = document.getElementById('gripInhoud').cloneNode(true);
  /* v541 (migratie, gevraagd door de gebruiker): v541 haalt bewust de regel "Totaal saldo op" uit "Als je zo doorgaat" (data-zdsaldo,
     het verwachte eind staat sindsdien in het Marge-sheet) en zet "Tempo boven plan" bovenaan "Wat nu opvalt" (soort tempoplan). Die
     twee vallen aan beide kanten buiten de vergelijking; de rest van Zien blijft byte-gelijk aan de06e05. Dezelfde vorm als v537 en v540b.
     De Budget-tegel staat niet in #gripInhoud, dus de tegel Marge raakt deze vergelijking niet. */
  /* v542 (migratie): "Als je zo doorgaat" (#gripZoDoorgaat) is van Zien af en staat als budgetbalk boven de tabs (buiten #gripInhoud);
     de kaart valt daarom aan beide kanten buiten de vergelijking. De balk zelf toetst v542-export. */
  for (const e of I.querySelectorAll('[data-weekmetingregel],[data-opvaltsoort="bijstel"],[data-opvaltsoort="afspraakmis"],[data-opvaltgeen],[data-zdsaldo],[data-opvaltsoort="tempoplan"],#gripZoDoorgaat')) e.remove();
  uit.zien = clean(I.innerText).replace(/Wat nu opvalt/, 'Wat nu opvalt');
  return uit; });

test('i · 7 dec op je back-up: de weekvraag en de stipjes voor "eerst 10 minuten"; verder niets anders dan main', async ({ page, browser }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    go('maand'); window._gripTab = 'kiezen'; renderMaand();
    const rij = [...document.querySelectorAll('#gripAfsprakenPeriode [data-afspperiode]')].find((e) => /10 minuten/.test(e.innerText));
    if (!rij) return null;
    return { stips: [...rij.querySelectorAll('[data-afspstip]')].map((e) => e.getAttribute('data-afspstip')),
      vragen: [...rij.querySelectorAll('[data-weekvraag]')].map((e) => ({ week: +e.getAttribute('data-weekvraag'), cls: [...e.querySelectorAll('[data-weekantw]')].map((b) => b.className) })),
      antw: [...rij.querySelectorAll('[data-weekantwoord]')].map((e) => [+e.getAttribute('data-weekantwoord'), e.getAttribute('data-weekstand')]) };
  });
  expect(r, '"eerst 10 minuten" staat in blok 3').not.toBeNull();
  expect(r.stips.length, 'vijf stipjes (wk 1–4 en 23 dec)').toBe(5);
  expect(r.stips[0], 'week 1 is gemeten').not.toBe('leeg');
  expect(r.stips[1], 'week 2 is gemeten').not.toBe('leeg');
  const w2 = r.vragen.find((v) => v.week === 2) || null, a2 = r.antw.find((x) => x[0] === 2) || null;
  expect(!!(w2 || a2), 'de weekvraag van week 2 (open, of al beantwoord)').toBe(true);
  if (w2) expect(new Set(w2.cls).size, 'zonder selectie').toBe(1);

  const nu = await schermen(page);
  const oud = await browser.newPage();
  const body = execSync(`git show ${BASIS}:index.html`, { cwd: path.join(__dirname, '..'), maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
  await laad(oud, d, body);
  const was = await schermen(oud);
  for (const k of ['home', 'ins', 'plan', 'planNog', 'begrijpen', 'zien']) expect(nu[k], `${k} is gelijk aan ${BASIS}`).toBe(was[k]);
  await oud.close();
});
