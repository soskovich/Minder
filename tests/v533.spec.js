/* v533 (kern) · deel 1 blok 2 "Je gedrag daarna" (met de Uit eten-absorptie en Contant €650 vervalt) + blok 3 "Je afspraken deze
 * periode" + de foutenlijst-fix (het effect en de bedragen per correctie via periodeBudgetKern). "Wat bij jou werkt", de Terugblik-herbouw
 * en de vier overige verplaatsingen zijn naar v534 (zie het rapport). Op de back-up van 29 nov; zonder MINDER_EXPORT skipt elke test.
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-11-29.json TZ=Europe/Amsterdam npx playwright test tests/v533.spec.js
 * c: blok 2 "Je gedrag daarna" — Uit eten (oorzaak gevoel, opties vanzelf/regel/budget met "budget naar €113") en Vices ("Wat zit hierachter?");
 *    Uit eten staat precies één keer als gedrag-kaart op Kiezen (de Te kiezen-regels zijn geabsorbeerd).
 * e: blok 3 "Je afspraken deze periode" — de regel-afspraken met hun meetlat en de stips per week; sinds v551 deel 2 de status uit de
 *    verwachte uitkomst op de einddatum (Uit eten mis, Zorg krap op 29 nov); op Zien geen "dreigt mis".
 * foutenlijst: het effect onder blok 1 is gelijk aan de echte periodeBudget na het toepassen van alle vier (€2.988), tot op de euro.
 * contant: "Contant: budget naar €650" is in de era niet meer te kiezen.
 * i: Zien en Begrijpen zijn byte-gelijk met cc19137, behalve de "N keuzes open"-telling (Uit eten → blok 2, Contant vervalt) en "Wat nu
 *    opvalt" bij dreigt mis (op 29 nov afwezig). */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./klok');
/* v551 deel 2 ronde 5: Kiezen staat in dichte rijen (vak(), <details>); innerText leest een dichte rij niet. Eerst alles openklappen
   (tests/grip-open.js, zoals de 39 andere), de beweringen zijn gelijk gebleven. */
require('./grip-open').alles(test);
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
async function laad(page, d, htmlPath) {
  await page.route('**/sw.js', (r) => r.abort());
  if (htmlPath) { const body = fs.readFileSync(htmlPath, 'utf8'); await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body })); }
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, '2026-11-29');
  await page.goto('/index.html');
}
const clean = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

test('c · blok 2 "Je gedrag daarna": Uit eten (oorzaak, opties, budget naar €113) en Vices ("Wat zit hierachter?"); Uit eten precies één keer', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const clean = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    go('maand'); window._gripTab = 'terugblik'; renderMaand();   // v558: Je gedrag daarna staat in Terugblik (Eerdere keuzes)
    const inh = document.getElementById('gripInhoud');
    const b2 = document.getElementById('gripGedrag');
    const kaarten = b2 ? [...b2.querySelectorAll('[data-gedrag]')].map(e => ({ k: e.getAttribute('data-gedrag'), cause: e.getAttribute('data-gedragcause'), opties: [...e.querySelectorAll('[data-gedragoptie]')].map(o => o.getAttribute('data-gedragoptie')), tekst: clean(e.innerText) })) : null;
    // Uit eten-kaarten op Kiezen: de gedrag-kaart in blok 2 + eventuele Te-kiezen-rijen die een Uit eten gedrag-keuze zijn
    const uitEtenGedrag = b2 ? [...b2.querySelectorAll('[data-gedrag="uiteten"]')].length : 0;
    const C = gripCyc();
    const uitEtenTeKiezen = C.kies.filter(x => /oorz:cat:uiteten|uiteten$/.test(x.id) || (x.k === 'uiteten' && (x.soort === 'budget' || x.soort === 'sig'))).length;
    return { b2aanwezig: !!b2, kaarten, uitEtenGedrag, uitEtenTeKiezen, kiesIds: C.kies.map(x => x.id) };
  });
  expect(r.b2aanwezig, 'blok 2 aanwezig').toBe(true);
  expect(r.kaarten.length, 'twee gedrag-kaarten (Uit eten, Vices)').toBe(2);
  const ue = r.kaarten.find(k => k.k === 'uiteten'), vi = r.kaarten.find(k => k.k === 'vices');
  expect(ue, 'Uit eten-kaart').toBeTruthy();
  expect(ue.cause, 'oorzaak gevoel').toBe('gevoel');
  expect(ue.opties, 'opties vanzelf · regel · budget').toEqual(['vanzelf', 'regel', 'budget']);
  expect(ue.tekst).toMatch(/budget naar €113/);
  expect(ue.tekst).toMatch(/geen euro minder uit/);
  expect(vi, 'Vices-kaart').toBeTruthy();
  expect(vi.cause, 'Vices heeft geen bevestigde oorzaak').toBe('');
  expect(vi.tekst).toMatch(/Wat zit hierachter/);
  // Uit eten staat precies één keer als gedrag-kaart: blok 2 (1) + Te kiezen (0, geabsorbeerd)
  expect(r.uitEtenGedrag, 'blok 2 heeft één Uit eten-kaart').toBe(1);
  expect(r.uitEtenTeKiezen, 'geen Uit eten-gedragkeuze meer onder Te kiezen').toBe(0);
  expect(r.uitEtenGedrag + r.uitEtenTeKiezen, 'Uit eten precies één keer op Kiezen').toBe(1);
});

test('e · blok 3 "Je afspraken deze periode": de regel-afspraken met meetlat en stips; op 29 nov Uit eten mis en Zorg krap (verwachte uitkomst), geen dreigt mis op Zien', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const A = gripAfsprakenPeriode();
    const out = { P: A ? { start: A.P.start, eind: A.P.eind } : null, weken: A ? A.weken.length : 0,
      afspraken: A ? A.afspraken.map(x => ({ cat: x.cat, lat: x.lat, perWeek: x.perWeek, spNu: x.spNu, proNu: x.proNu, mis: x.mis, stips: x.stips.map(s => s.label) })) : null };
    go('maand'); window._gripTab = 'kiezen'; renderMaand();
    const b3 = document.getElementById('gripAfsprakenPeriode');
    out.b3aanwezig = !!b3;
    out.koers = b3 ? Object.fromEntries([...b3.querySelectorAll('[data-afspperiode]')].map(e => { const c = e.querySelector('[data-afspkoers]'); return [e.getAttribute('data-afspcat'), c ? c.getAttribute('data-afspkoers') : null]; })) : {};
    // Zien: geen "dreigt mis"-item in Wat nu opvalt (niets dreigt mis op 29 nov)
    window._gripTab = 'zien'; renderMaand();
    const opvalt = document.getElementById('gripOpvalt');
    out.misItems = opvalt ? [...opvalt.querySelectorAll('[data-opvaltsoort="afspraakmis"]')].length : 0;
    return out;
  });
  expect(r.b3aanwezig, 'blok 3 aanwezig').toBe(true);
  expect(r.P, 'de lopende periode 24 nov – 23 dec').toEqual({ start: '2026-11-24', eind: '2026-12-23' });
  expect(r.weken, 'vijf stips: wk 1–4 + 23 dec').toBe(5);
  const ue = r.afspraken.find(a => a.cat === 'uiteten');
  expect(ue, 'de Uit eten-afspraak').toBeTruthy();
  expect(ue.lat, 'meetlat = het potje €54').toBe(54);
  expect(ue.perWeek, '±€13 per week').toBe(13);
  expect(ue.spNu, 'tot nu €0 uitgegeven in de nieuwe periode').toBe(0);
  expect(ue.mis, 'op koers, niet dreigt mis').toBe(false);
  expect(ue.stips, 'de stips').toEqual(['wk 1', 'wk 2', 'wk 3', 'wk 4', '23 dec']);
  /* v551 deel 2 ronde 5 (gevraagd door de gebruiker): de status volgt sinds punt 90 B2 de VERWACHTE UITKOMST OP DE EINDDATUM tegen de
     meetlat (afspStatus), niet meer de lopende week. Uit eten eindigde november (1-23) op EUR 208 tegen EUR 54, en het verwachte eind
     van de periode ligt op 29 nov rond EUR 205: dus "mis" klopt. Zorg & apotheek (de afspraak voor Infomedics) verwacht EUR 50 tegen
     EUR 46: binnen 10% erboven, dus "krap". Tot hier eiste deze regel "elke afspraak op koers". De meetlat en de stipjes hierboven zijn
     gelijk gebleven. */
  expect(r.koers.uiteten, 'Uit eten op 29 nov: mis (verwacht ~EUR 205 tegen EUR 54)').toBe('mis');
  expect(r.koers.zorg, 'Zorg & apotheek op 29 nov: krap (verwacht ~EUR 50 tegen EUR 46)').toBe('krap');
  expect(r.misItems, 'geen dreigt-mis-item op Zien').toBe(0);
});

test('foutenlijst · het effect onder blok 1 is gelijk aan de echte periodeBudget na toepassen (€2.988), tot op de euro', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const R = n => Math.round(+n || 0);
    const G = gripBudgetCorrecties();
    const effBudget = G.budget, effVerschil = G.verschil, effVerwacht = G.verwacht;
    const deltas = G.correcties.map(c => ({ staaf: c.staaf, delta: c.delta }));
    // pas alle vier toe en meet de echte periodeBudget (de achteraf-stand)
    const snap = JSON.stringify({ b: SET.budgets, bn: SET.budgetsNext, pbv: SET.periodeBudgetVast, wl: SET.budgetWijzLog });
    const pb0 = R(periodeBudget().totaal);
    for (const c of G.correcties) for (const a of (c.actie || [])) gripBudgetKlopApply1(a.k, a.target, c.staaf);
    save(); _dataGen++; try { runMemoVergeten(); } catch (_) {} window._rekV = null;
    const pbNa = R(periodeBudget().totaal);
    const x = JSON.parse(snap); SET.budgets = x.b; SET.budgetsNext = x.bn; SET.periodeBudgetVast = x.pbv; SET.budgetWijzLog = x.wl; _dataGen++; try { runMemoVergeten(); } catch (_) {} window._rekV = null;
    return { effBudget, effVerschil, effVerwacht, deltas, pb0, pbNa };
  });
  expect(r.pb0, 'periodeBudget vóór').toBe(3651);
  // het effect vooraf == de echte periodeBudget achteraf, tot op de euro
  expect(r.effBudget, 'het effect-budget is de periodeBudgetKern-waarde').toBe(2988);
  expect(r.pbNa, 'de echte periodeBudget na alle vier').toBe(2988);
  expect(r.effBudget, 'vooraf == achteraf tot op de euro').toBe(r.pbNa);
  expect(r.effVerwacht, 'verwacht ongewijzigd').toBe(3140);
  expect(r.effVerschil, 'verschil = 3140 − 2988').toBe(152);
  // de per-correctie deltas rekenen met periodeBudgetKern: Overig −€243 (staaf −€241), Verzorging +€65 (staaf +66)
  const byStaaf = Object.fromEntries(r.deltas.map(x => [x.staaf, x.delta]));
  expect(byStaaf.vast).toBe(-300);
  expect(byStaaf.bzu).toBe(-185);
  expect(byStaaf.onder, 'Overig via periodeBudgetKern').toBe(-243);
  expect(byStaaf.zonder, 'Verzorging via periodeBudgetKern').toBe(65);
  expect(r.deltas.reduce((a, x) => a + x.delta, 0) + r.pb0, 'de deltas tellen op tot het effect').toBe(r.effBudget);
});

test('contant · "Contant: budget naar €650" vervalt (niet meer te kiezen in de era)', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const C = gripCyc();
    return { ids: C.kies.map(x => x.id), contantKeuze: C.kies.filter(x => x.id === 'oorz:cat:contant:budget' || /Contant.*€6?50/.test(x.naam || '')).length };
  });
  expect(r.ids, 'oorz:cat:contant:budget staat niet meer in Te kiezen').not.toContain('oorz:cat:contant:budget');
  expect(r.contantKeuze, 'geen "Contant: budget naar €650"-keuze').toBe(0);
});

test('i · Zien en Begrijpen byte-gelijk met cc19137, behalve de "N keuzes open"-telling en de "nog niet gezien"-tik', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  // de cc19137-ijkkopie staat in scratchpad (byte-gelijk aan `git show cc19137:index.html`); zonder hem kan deze test niet meten
  const basePad = path.join(__dirname, '..', 'scratchpad', 'idx_cc19137.html');
  if (!fs.existsSync(basePad)) { test.skip(); return; }
  test.setTimeout(120000);
  const render = async (htmlPath) => {
    await laad(page, d, htmlPath);
    return await page.evaluate(() => {
      go('maand'); window._gripTab = 'zien'; renderMaand();
      const zien = document.getElementById('gripInhoud').innerHTML;
      window._gripTab = 'begrijpen'; renderMaand();
      const beg = document.getElementById('gripInhoud').innerHTML;
      return { zien, beg };
    });
  };
  const mine = await render(null);
  const base = await render(basePad);
  // Begrijpen is volledig byte-gelijk
  expect(mine.beg, 'Begrijpen byte-gelijk met cc19137').toBe(base.beg);
  // Zien byte-gelijk na het normaliseren van (a) de "N keuzes open"-telling en (b) de "nog niet gezien"-tik (v533 aanvulling 1:
  // openNietGezien i.p.v. openVastVerwacht); dat zijn op 29 nov de enige toegestane afwijkingen (geen dreigt-mis-item).
  const norm = s => s.replace(/data-keuzesopen="\d+"/g, 'data-keuzesopen="N"').replace(/(\d+) keuze(s?) open/g, 'N keuze$2 open')
    .replace(/open(NietGezien|VastVerwacht)\([^)]*\)/g, 'openSignaal()');
  expect(norm(mine.zien), 'Zien byte-gelijk op de keuze-telling en de nog-niet-gezien-tik na').toBe(norm(base.zien));
  // de afwijkingen zijn precies: de telling 3 (v533: Uit eten → blok 2, Contant vervalt) tegen 6, en de tik openNietGezien tegen openVastVerwacht
  expect(mine.zien).toMatch(/data-keuzesopen="3"/);
  expect(base.zien).toMatch(/data-keuzesopen="6"/);
  expect(mine.zien, 'v533: de nog-niet-gezien-tik opent openNietGezien').toMatch(/openNietGezien\(/);
  expect(base.zien, 'cc19137: de tik opende nog openVastVerwacht').toMatch(/openVastVerwacht\(/);
});
