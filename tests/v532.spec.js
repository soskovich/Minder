/* v532 · Grip deel 2, stuk 1: deel 1 blok 1 "Laat je budget kloppen" + deel 2 (soort per afspraak, de €35-vraag,
 * de meetlat voor regels). Op de back-up van 29 nov, datum 2026-11-29. Zonder MINDER_EXPORT skipt elke test.
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-11-29.json TZ=Europe/Amsterdam npx playwright test tests/v532.spec.js
 * a: blok 1 heeft vier correcties (−300, −185, −241, +66) en het effect zegt "budget €2.991 · verwacht €3.140 → €149 boven".
 *    €2.991 wordt onafhankelijk nagerekend uit de potjesbedragen en de staaf-bases, niet uit gripBudgetCorrecties().budget.
 * b: "oude huur" −€300 toepassen laat het periodebudget van de lopende periode direct met €300 dalen, met een logregel met datum;
 *    een verhoging ("budget naar €113" via de volgende maand) verandert de lopende periode NIET.
 * d: elke afspraak heeft een soort (klasse); de €35-afspraak heeft de vraag zonder voorselectie en is onbekend (telt niet mee) tot er
 *    een antwoord is.
 * e (alleen de meetlat): "Eerst 10 minuten" meet Uit eten & café €208 tegen €54 over november (1–23), dus boven (✗). */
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
  await pinDatum(page, dag || '2026-11-29');
  await page.goto('/index.html');
}
const clean = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

test('a · blok 1 "Laat je budget kloppen": vier correcties en het effect (periodeBudgetKern) €2.988 / €3.140 / €152', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const clean = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const R = n => Math.round(+n || 0);
    go('maand'); window._gripTab = 'kiezen'; renderMaand(); openKiesKaart('kiesbudget');   // v558: de kaart staat achter zijn keuze, in een sheet
    const inh = document.getElementById('kiesKaart');
    const blok = inh.querySelector('#gripBudgetKloppen');
    const rijen = [...inh.querySelectorAll('[data-budkloprij]')].map(e => ({ id: e.getAttribute('data-budkloprij'), staaf: e.getAttribute('data-staaf'), delta: +e.getAttribute('data-delta') }));
    const eff = inh.querySelector('[data-budklopeffect]'), ook = inh.querySelectorAll('[data-budklopook], #gripBudgetKloppen [data-kies]').length;
    // ---- onafhankelijke herberekening van €2.991 uit de potjesbedragen en de staaf-bases ----
    // (niet uit gripBudgetCorrecties().budget): begBrug.Bud + de staaf-deltas.
    const V = maandVooruit(), B = begBrug(V);
    let PB = null; try { PB = periodeBudget(); } catch (_) {}
    const vastDeel = (PB && PB.vast && PB.vast.deel) || {};
    const SB = SET.budgets || {};
    // 1. vaste lasten: de restant-posten (oude huur) → target = bud + d
    let dVast = 0; for (const x of (B.restRegels || [])) dVast += R((+x.bud || 0) + (+x.d || 0)) - R(+x.bud || 0);
    // 2. budget zonder uitgave: elke bzuP-post terug naar zijn vaste deel (PB.vast.deel)
    let dBzu = 0; for (const x of (B.bzuP || [])) dBzu += R(+vastDeel[x.k] || 0) - R(+SB[x.k] || 0);
    // 3. onder je potje: de 2e-keer-te-ruim-post naar het voorstel, basis = begBrug onder.b
    let dOnder = 0; for (const t of gripTeRuimHerzien()) { const ob = (B.ondP || []).find(x => x.k === t.k); if (!ob) continue; dOnder += R(t.voorstel) - R(ob.b); }
    // 4. zonder budget: de grootste categorie zonder budget → een eigen potje (was 0)
    const zrij = ((V.zonderStand && V.zonderStand.rijen) || []).filter(x => x.telt && R((+x.geboekt || 0) + (+x.verwacht || 0)) > 0)
      .map(x => R((+x.geboekt || 0) + (+x.verwacht || 0))).sort((a, b) => b - a)[0] || 0;
    const dZonder = zrij;
    const budgetHer = R(+B.Bud || 0) + dVast + dBzu + dOnder + dZonder;
    // de ACTUELE periodeBudget na het toepassen van alle vier (de echte stand, ter documentatie van het €3-projectieverschil)
    const snap = JSON.stringify({ b: SET.budgets, bn: SET.budgetsNext, pbv: SET.periodeBudgetVast, wl: SET.budgetWijzLog });
    const G = gripBudgetCorrecties();
    for (const c of G.correcties) for (const a of (c.actie || [])) gripBudgetKlopApply1(a.k, a.target, c.staaf);
    save();
    let pbNa = null; try { pbNa = R(periodeBudget().totaal); } catch (_) {}
    const x = JSON.parse(snap); SET.budgets = x.b; SET.budgetsNext = x.bn; SET.periodeBudgetVast = x.pbv; SET.budgetWijzLog = x.wl; _dataGen++; try { runMemoVergeten(); } catch (_) {} window._rekV = null;
    const pb0 = R(periodeBudget().totaal);
    return { blokAanwezig: !!blok, rijen, ook, dVast, dBzu, dOnder, dZonder, budgetHer, pb0, pbNa,
      eff: eff ? { budget: +eff.getAttribute('data-budklopbudget'), verwacht: +eff.getAttribute('data-budklopverwacht'), verschil: +eff.getAttribute('data-budklopverschil'), tekst: clean(eff.innerText) } : null };
  });
  expect(r.blokAanwezig, 'blok "Laat je budget kloppen" aanwezig').toBe(true);
  // vier correcties met de verwachte staven en deltas
  /* v535b (punt 1): blok 1 draagt ALLEEN de correcties uit de staven; "Ook aan je budget" en elk item uit de keuzelijst staan er niet meer.
     Streng: elke rij is een correctie met een staaf, geen enkele rij is een keuze (data-kies), en er is geen "Ook aan je budget". */
  expect(r.rijen.length, 'vier correcties en niets anders').toBe(4);
  for (const x of r.rijen) expect(x.staaf, x.id).toBeTruthy();
  expect(r.rijen.map((x) => x.id).filter((id) => String(id).startsWith('kies:'))).toEqual([]);
  expect(r.ook, 'geen "Ook aan je budget"').toBe(0);
  const byStaaf = Object.fromEntries(r.rijen.map(x => [x.staaf, x.delta]));
  // v533 (foutenlijst): de per-correctie deltas rekenen nu met periodeBudgetKern, dus Overig −€243 (staaf −€241) en Verzorging +€65 (staaf +66)
  expect(byStaaf.vast, 'oude huur').toBe(-300);
  expect(byStaaf.bzu, 'budget zonder uitgave').toBe(-185);
  expect(byStaaf.onder, 'onder je potje (Overig), periodeBudgetKern').toBe(-243);
  expect(byStaaf.zonder, 'zonder budget (Verzorging), periodeBudgetKern').toBe(65);
  // onafhankelijke herberekening van de OUDE staaf-projectie (€2.991), ter documentatie van het €3-verschil
  expect([r.dVast, r.dBzu, r.dOnder, r.dZonder], 'staaf-deltas los nagerekend').toEqual([-300, -185, -241, 66]);
  expect(r.budgetHer, '€2.991 was de staaf-projectie; het effect gebruikt hem niet meer').toBe(2991);
  // v533: het effect op het scherm rekent met periodeBudgetKern → €2.988 (de echte periodeBudget na toepassen)
  expect(r.eff, 'effectregel aanwezig').toBeTruthy();
  expect(r.eff.budget, 'effect budget = periodeBudgetKern').toBe(2988);
  expect(r.eff.verwacht, 'effect verwacht').toBe(3140);
  expect(r.eff.verschil, 'effect verschil').toBe(152);
  expect(r.eff.tekst).toMatch(/budget €\s?2\.988/);
  expect(r.eff.tekst).toMatch(/2\.988/);
  expect(r.eff.tekst).toMatch(/3\.140/);
  expect(r.eff.tekst).toMatch(/152 boven/);
  // het effect vooraf is gelijk aan de echte periodeBudget na het toepassen van alle vier
  expect(r.pb0, 'periodeBudget vóór').toBe(3651);
  expect(r.pbNa, 'echte periodeBudget na alle vier').toBe(2988);
  expect(r.eff.budget, 'vooraf == achteraf').toBe(r.pbNa);
});

test('b · "oude huur" −€300 geldt direct voor de lopende periode; een verhoging niet', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const R = n => Math.round(+n || 0);
    const pb = () => R(periodeBudget().totaal);
    const snap = () => JSON.stringify({ b: SET.budgets, bn: SET.budgetsNext, pbv: SET.periodeBudgetVast, wl: SET.budgetWijzLog });
    const restore = s => { const x = JSON.parse(s); SET.budgets = x.b; SET.budgetsNext = x.bn; SET.periodeBudgetVast = x.pbv; SET.budgetWijzLog = x.wl; _dataGen++; try { runMemoVergeten(); } catch (_) {} window._rekV = null; };
    const base = snap();
    const pb0 = pb();
    const huurNext0 = (SET.budgetsNext || {}).huur;
    const logVoor = (SET.budgetWijzLog || []).length;
    // de huur-correctie toepassen via de knop-route
    restore(base); gripBudgetKlopPas('huur:huur');
    const pbHuur = pb();
    const log = (SET.budgetWijzLog || []).filter(x => x.k === 'huur');
    const laatste = log[log.length - 1] || null;
    const huurNa = (SET.budgets || {}).huur, huurNextNa = (SET.budgetsNext || {}).huur;
    // een verhoging (budget naar €113) via de VOLGENDE maand mag de lopende periode niet raken
    restore(base); potPlanZet('uiteten', nextYM(thisYM()), 113); save(); _dataGen++; try { runMemoVergeten(); } catch (_) {} window._rekV = null;
    const pbVerhoog = pb();
    restore(base); save();
    return { pb0, pbHuur, drop: pb0 - pbHuur, huurNa, huurNext0, huurNextNa, logNieuw: (SET.budgetWijzLog || []).length - logVoor, laatste, pbVerhoog };
  });
  expect(r.pb0, 'periodeBudget vóór').toBe(3651);
  expect(r.drop, 'periodebudget daalt direct met €300').toBe(300);
  expect(r.pbHuur).toBe(3351);
  expect(r.huurNa, 'Huur-potje op €71').toBe(71);
  // een logregel met datum
  expect(r.laatste, 'logregel aanwezig').toBeTruthy();
  expect(r.laatste.op, 'logregel draagt de datum').toBe('2026-11-29');
  expect(r.laatste.naar).toBe(71);
  expect(r.laatste.klop, 'gemarkeerd als budget-correctie').toBe(1);
  // de correctie raakt de volgende periode niet (anders dan potPlanZet): het december-plan van Huur blijft staan
  expect(r.huurNextNa, 'budgetsNext.huur blijft').toBe(r.huurNext0);
  // een verhoging via de volgende maand verandert de lopende periode NIET
  expect(r.pbVerhoog, 'verhoging naar de volgende maand laat de lopende periode ongemoeid').toBe(3651);
});

test('d · elke afspraak heeft een soort; de €35-afspraak vraagt zonder voorselectie en telt niet mee tot er een antwoord is', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const clean = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const geldig = new Set(['instelling', 'vanzelf', 'regel', 'onbekend']);
    const klassen = afsprakenLopend().map(a => ({ soort: a.soort, oorzaak: a.oorzaak, klasse: afspraakKlasse(a) }));
    const alleGeldig = klassen.every(x => geldig.has(x.klasse));
    // de klassen per soort
    const potje = afsprakenLopend().filter(a => a.soort === 'potje' || a.soort === 'incasso').every(a => afspraakKlasse(a) === 'instelling');
    const storting = afsprakenLopend().filter(a => a.soort === 'storting').every(a => afspraakKlasse(a) === 'vanzelf');
    const salverdeling = afsprakenLopend().filter(a => a.soort === 'gedrag' && a.oorzaak === 'salverdeling').every(a => afspraakKlasse(a) === 'vanzelf');
    const gevoel = afsprakenLopend().filter(a => a.soort === 'gedrag' && (a.oorzaak === 'gevoel' || a.oorzaak === 'gelegenheid')).every(a => afspraakKlasse(a) === 'regel');
    // de €35-vraag
    go('maand'); window._gripTab = 'kiezen'; renderMaand(); openKiesKaart('kiessalsoort');   // v558: administratie, achter Kloppen mijn gegevens
    const inh = document.getElementById('kiesKaart') || document.createElement('div');
    const vraag = inh.querySelector('[data-salarissoortvraag]');
    const opties = vraag ? [...vraag.querySelectorAll('[data-salarissoort]')].map(b => ({ v: b.getAttribute('data-salarissoort'), selected: /outline|data-selected/.test(b.getAttribute('style') || '') || b.hasAttribute('data-selected') })) : [];
    const s35 = afsprakenLopend().find(a => a.soort === 'gedrag' && a.oorzaak === 'salaris');
    const voor = s35 ? afspraakKlasse(s35) : null;
    let naZelf = null, naVanzelf = null;
    if (s35) { afspraakSalarisZet(s35.id, 'zelf'); naZelf = afspraakKlasse(s35); SET.afspraakSalaris[s35.id] = 'vanzelf'; naVanzelf = afspraakKlasse(s35); delete SET.afspraakSalaris[s35.id]; }
    return { alleGeldig, potje, storting, salverdeling, gevoel, vraagAanwezig: !!vraag, vraagTekst: clean(vraag ? vraag.innerText : ''), opties, voor, naZelf, naVanzelf, nKlassen: klassen.length };
  });
  expect(r.nKlassen, 'er zijn lopende afspraken').toBeGreaterThan(0);
  expect(r.alleGeldig, 'elke afspraak heeft een geldige soort').toBe(true);
  expect(r.potje, 'potje/incasso → instelling').toBe(true);
  expect(r.storting, 'storting → vanzelf').toBe(true);
  expect(r.salverdeling, 'salarisverdeling → vanzelf').toBe(true);
  expect(r.gevoel, 'gevoel/gelegenheid → regel').toBe(true);
  // de €35-vraag: aanwezig, twee opties, niets voorgeselecteerd
  expect(r.vraagAanwezig, 'de €35-vraag staat in Kiezen').toBe(true);
  expect(r.vraagTekst).toMatch(/vanzelf/i);
  expect(r.vraagTekst).toMatch(/zelf/i);
  expect(r.opties.length, 'twee opties').toBe(2);
  expect(r.opties.some(o => o.selected), 'niets voorgeselecteerd').toBe(false);
  // onbekend tot er een antwoord is; telt niet mee (klasse onbekend)
  expect(r.voor, 'de €35-afspraak is onbekend tot je kiest').toBe('onbekend');
  expect(r.naZelf, 'na "zelf" is het een regel').toBe('regel');
  expect(r.naVanzelf, 'na "vanzelf" is het vanzelf').toBe('vanzelf');
});

test('e (meetlat) · "Eerst 10 minuten" meet Uit eten & café €208 tegen €54 over november (1–23), dus boven', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(120000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const gevoel = afsprakenLopend().find(a => a.soort === 'gedrag' && a.oorzaak === 'gevoel' && a.cat === 'uiteten');
    if (!gevoel) return { geen: true };
    const st = afspraakStand(gevoel);
    return { meetlat: afspraakMeetlat(gevoel), uit: afspraakRegelUit(gevoel), status: st.status, feit: st.feit, stMeetlat: st.meetlat, stUit: st.uit, klasse: afspraakKlasse(gevoel) };
  });
  expect(r.geen, 'de "eerst 10 minuten"-afspraak bestaat').toBeFalsy();
  expect(r.klasse, 'een regel').toBe('regel');
  expect(r.meetlat, 'meetlat = het Uit eten-potje €54').toBe(54);
  expect(r.uit, 'uitgave Uit eten & café in november (1–23) = €208').toBe(208);
  expect(r.stUit).toBe(208);
  expect(r.stMeetlat).toBe(54);
  // boven de meetlat: geen "n.v.t." meer, maar een gemeten bedrag; de afspraak gaat mis
  expect(r.status, 'boven de meetlat').toBe('nietgezien');
  expect(r.feit).toMatch(/208/);
  expect(r.feit).toMatch(/54/);
  expect(r.feit).not.toMatch(/niet als bedrag/);
});
