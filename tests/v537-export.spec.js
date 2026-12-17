/* v537 · op je eigen back-up van 4 dec (deel 0 en de tegels): de meting van deel 0b, en wat de tegels Fundament en Lagen nu zeggen.
 * Zonder MINDER_EXPORT skipt hij. Het rapport staat in de uitvoer (console.log, "V537 METING ...").
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-04.json TZ=Europe/Amsterdam npx playwright test tests/v537-export.spec.js --reporter=line
 * Toetst: Beschermen alleen in Fundament, Reserveren alleen in Lagen, Lagen telt 3; de lease is duur en Klarna en DUO niet (bij de standaard-
 * grens van 5%); en de einddatum van elke dure schuld is de annuiteit uit rest, rente en termijn (hier onafhankelijk nagerekend).
 * Sinds onderhoud 12 geen vergelijking meer met d1d6c74 buiten Grip (zie het commentaar in de test). De back-up komt nooit in de repo. */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
const DAG = process.env.MINDER_DAG || '2026-12-04';
async function laad(page, d) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, DAG);
  await page.goto('/index.html');
}
test('v537 · 4 dec op je back-up: deel 0b en de tegels', async ({ page }) => {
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

  /* onderhoud 12 (punt 1, gevraagd door de gebruiker): de vergelijking "Home, Inzichten, Plan en Begrijpen byte-gelijk aan d1d6c74
     (v536)" is weggehaald. Die eiste dat de pagina's buiten het onderwerp van v537 nooit meer bewust veranderen, en brak bij elke
     ronde erna; ze was al vijf keer gemigreerd (v539, v540b, v543, onderhoud 11). Op 4 dec verschilde Inzichten nog door onderhoud7
     da57c8d (punt 66: tegel "tempo: €X van €Y tot vandaag") en 067c846 (punt 67), onderhoud8 041dc5f (punt 73: Uitgegeven dichtgeklapt,
     Uit inkomen / Uit spaargeld) en 266295a (punt 74: Verschuivingen van Inzichten), v546 8aeda00, 34f6e6f en ab1b46a (punt 78, 77,
     79: vaste lasten tegen het plan, de conclusiezin, "N% van je salaris · plan M%") en v549 69f29e0 (Inzichten compact); Home door
     368f9af (v549 Home: de saldolegenda). Weggehaalde beweringen: home, ins, plan, planNog en begrijpen gelijk aan d1d6c74. Wat v537
     bouwde (deel 0b en de tegels Fundament en Lagen) staat hierboven. */
});
