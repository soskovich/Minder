/* v537 · op je eigen back-up van 4 dec (deel 0 en de tegels): de meting van deel 0b, en wat de tegels Fundament en Lagen nu zeggen.
 * Zonder MINDER_EXPORT skipt hij. Het rapport staat in de uitvoer (console.log, "V537 METING ...").
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-04.json TZ=Europe/Amsterdam npx playwright test tests/v537-export.spec.js --reporter=line
 * Toetst: Beschermen alleen in Fundament, Reserveren alleen in Lagen, Lagen telt 3; de lease is duur en Klarna en DUO niet (bij de standaard-
 * grens van 5%); de einddatum van elke dure schuld is de annuiteit uit rest, rente en termijn (hier onafhankelijk nagerekend); en Home,
 * Inzichten, Plan en Begrijpen zijn byte-gelijk aan d1d6c74 (v536): alleen Grip verandert. Sinds v539 weer zonder uitzondering op Plan
 * (de kaart #planFundament van v538 is van Plan af). Sinds v540b buiten de vergelijking: de slotregel, de twee vrij-regels van v540
 * en spaarVrijLine; de "nog terug" van spaarPlanRegel wordt apart vergeleken. De back-up komt nooit in de repo. */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
const BASIS = 'd1d6c74';
const DAG = process.env.MINDER_DAG || '2026-12-04';
async function laad(page, d, body) {
  await page.route('**/sw.js', (r) => r.abort());
  if (body) await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, DAG);
  await page.goto('/index.html');
}
const schermen = (page) => page.evaluate(() => {
  const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); const uit = {};
  /* onderhoud 11 (punt 84, migratie): Home draagt sinds 368f9af (v549 Home: de saldobalk verdeelt het bankdeel over betaal, spaar en
     reserveren) onder het saldo de regel "betaal €X spaar €Y reserveren €Z" ([data-saldolegenda], saldoBalkHtml()). Die regel valt aan
     beide kanten buiten de vergelijking; d1d6c74 heeft hem niet, dus daar haalt dit niets weg. De rest van Home blijft byte-gelijk. */
  go('dash'); try { renderDash(); } catch (_) {} { const pd = document.querySelector('#s-dash'); if (pd) for (const e of pd.querySelectorAll('[data-saldolegenda]')) e.remove();
    uit.home = clean(pd && pd.innerText); }
  go('ins'); try { renderIns(); } catch (_) {} uit.ins = clean(document.querySelector('#s-ins') && document.querySelector('#s-ins').innerText);
  /* v539: Plan draagt geen kaart "Fundament · dure schuld" meer (die stond er bij v538/v538b), dus Plan wordt weer zonder uitzondering vergeleken. */
  /* v540b: de slotregel (data-spaarslot, d1d6c74) is van Plan af, en vrij geld staat er sinds v540 alleen nog in de twee
     regels van v540 ("niet toegewezen · Wijs toe" en "sluit niet", eigen spec v540). spaarVrijLine (.spaar-vrij, v172) is bij
     v540b van het scherm (spec v540b). Die vier vallen aan beide kanten buiten de vergelijking. spaarPlanRegel droeg tot v540
     ook "niet toegewezen"; daarom gaat die regel uit de tekst en wordt zijn "nog terug" apart vergeleken (uit.planNog). */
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
  return uit; });

test('v537 · 4 dec op je back-up: deel 0b, de tegels, en buiten Grip gelijk aan v536', async ({ page, browser }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(300000);
  await laad(page, d);
  const r = await page.evaluate(() => {
    const T = lagenTegelData(), b = T && T.lagen.find((l) => l.k === 'beschermen'), G = T && T.G;
    const debts = (SET.debts || []).map((x) => { const S = schuldStand(x); return { naam: x.naam, rente: +x.rente || 0, perMaand: +x.perMaand || 0, slot: x.slottermijn || x.slot || null, basis: S.basis, op: S.op, termijnen: S.betalingen.length, rest: Math.round(S.stand * 100) / 100 }; });
    const D = dureSchulden().map((x) => ({ id: x.id, naam: x.naam, rente: x.rente, rest: x.rest, per: x.per, rentePM: x.rentePM, vrij: x.vrijYm, betaald: x.betaald, extra: x.extra }));
    const B = fundamentBufferNorm(), A = fundamentAfweging(), LG = lagenGripData();
    go('maand'); window._gripTab = 'zien'; renderMaand();
    const tegel = (k) => { const e = document.querySelector(`#gripMeters [data-meter="${k}"]`); return e ? e.innerText.replace(/\s+/g, ' ') : null; };
    openGripLagen(); const sL = document.querySelector('#sheet').innerText, rijen = [...document.querySelectorAll('#gripLagenSheet [data-lagenrij]')].map((e) => e.getAttribute('data-lagenrij'));
    openGripFundament(); const sF = document.querySelector('#sheet').innerText; closeSheet();
    return { beschermen: b && { plan: b.plan, erin: b.erin, gestort: b.gestort, aanvulling: b.aanvulling, opnamesNoodfonds: G.eruitBesch, waarvanAanvulling: G.eruitAanv, stand: b.stand },
      debts, D, B, A: A && { schuld: A.schuld.naam, inleg: A.inleg, gekozen: A.gekozen }, LG: LG && LG.lagen.map((l) => ({ k: l.k, plan: l.plan, gestort: l.gestort, opPlan: l.opPlan, achter: l.achter, stand: l.stand })),
      tegels: { lagen: tegel('lagen'), fundament: tegel('fundament') }, rijen, sL, sF, ym: thisYM() };
  });
  console.log('V537 METING ' + JSON.stringify({ beschermen: r.beschermen, debts: r.debts, dure: r.D, buffer: r.B, afweging: r.A, lagen: r.LG, tegels: r.tegels }, null, 1));
  expect(r.rijen, 'Lagen-sheet: drie lagen').toEqual(['reserveren', 'doelen', 'groeien']);
  expect(r.sL + r.tegels.lagen, 'Beschermen niet in Lagen').not.toMatch(/Beschermen/);
  expect(r.sF + r.tegels.fundament, 'Reserveringen niet in Fundament').not.toMatch(/[Rr]eserver/);
  expect(r.tegels.lagen, 'geen "plan gehaald"').not.toMatch(/plan gehaald/);
  const klarna = r.debts.find((x) => /klarna/i.test(x.naam)), duo = r.debts.find((x) => /duo/i.test(x.naam)), lease = r.debts.find((x) => /lease/i.test(x.naam));
  if (klarna) expect(r.D.some((x) => /klarna/i.test(x.naam)), 'Klarna is geen dure schuld').toBe(false);
  if (duo) expect(r.D.some((x) => /duo/i.test(x.naam)), 'DUO is geen dure schuld').toBe(false);
  if (lease) expect(r.D.some((x) => /lease/i.test(x.naam)), 'de lease is duur').toBe(true);
  for (const x of r.D) { const j = x.rente / 100 / 12; let n = 0, s = x.rest; while (s > 0.005 && n < 2000) { s = s * (1 + j) - x.per; n++; }
    const [y, m] = r.ym.split('-').map(Number); const paidThis = x.betaald > 0.5;
    for (const k of [n, n - 1]) { const dt = new Date(y, m - 1 + k, 1); const ym = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0'); if (ym === x.vrij) { x.ok = true; break; } }
    expect(x.ok, `${x.naam}: einddatum ${x.vrij} is de annuiteit (${n} termijnen${paidThis ? ', deze maand betaald' : ''})`).toBe(true);
    expect(x.rentePM).toBeCloseTo(Math.round(x.rest * j * 100) / 100, 1); }

  const nu = await schermen(page);
  const oud = await browser.newPage();
  const body = execSync(`git show ${BASIS}:index.html`, { cwd: path.join(__dirname, '..'), maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
  await laad(oud, d, body);
  const was = await schermen(oud);
  for (const k of ['home', 'ins', 'plan', 'planNog', 'begrijpen']) expect(nu[k], `${k} is gelijk aan ${BASIS}`).toBe(was[k]);
  await oud.close();
});
