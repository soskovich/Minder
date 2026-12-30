/* v531 DEEL 0 — ALLEEN METEN, GEEN CODE AANPASSEN.
 * Draait op commit 10d87e1 (v529) in een eigen worktree, met de back-up van 29 nov en de klok op 2026-11-29.
 *
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-11-29.json MINDER_TEST_PORT=5731 \
 *     WIP=1 TZ=Europe/Amsterdam npx playwright test tests/wip/v531-m0.spec.js
 *
 * Zonder MINDER_EXPORT skipt de test. Verandert niets aan de app (leest en rendert alleen).
 * Meet: a Kiezen (gripKiezenNieuw/gripCyclus), b SET.afspraken/gripKeuze/gripKeuzeLog, c Terugblik
 * (gripTerugblik*, SET.maandAfsluiting), d de brug (begBrug/brugIndeling), e afspraken/keuzes sinds sep.
 */
const fs = require('fs');
const { test, expect } = require('../klok');
const { pinDatum } = require('../vaste-dag');

const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };

async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { for (const k in o) localStorage.setItem(k, o[k]); }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}

test('v531 deel 0: meting a–e op 29 nov', async ({ page }) => {
  const d = data(); if (!d) test.skip();
  test.setTimeout(120000);
  await laad(page, d, '2026-11-29');
  const out = await page.evaluate(() => {
    const clean = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const r = (n) => Math.round(+n || 0);
    const o = { context: {}, b: {}, d: {}, a: {}, c: {} };

    // ===== context =====
    o.context.today = vandaagYMD();
    o.context.thisYM = thisYM();
    let P0 = null; try { P0 = eraEenheidNu(); } catch (_) {}
    o.context.eraEenheid = P0 ? { soort: P0.soort, start: P0.start, eind: P0.eind, label: P0.label, korteMaand: !!P0.korteMaand } : null;
    try {
      const base = P0 || periodeVan(vandaagYMD()), MA = SET.maandAfsluiting || {};
      o.context.historie = periodeHistorie(base, 12).map(u => { const key = u.soort === 'periode' ? ('P:' + u.start) : u.ym;
        return { ym: u.ym, start: u.start, eind: u.eind, label: u.label, soort: u.soort, korteMaand: !!u.korteMaand, afsluitKey: key, afgesloten: !!MA[key] }; });
    } catch (e) { o.context.historieErr = String(e); }

    // ===== (b) afspraken / keuzes / log, rauw =====
    o.b.afspraken = SET.afspraken || [];
    o.b.maandAfsluiting = SET.maandAfsluiting || {};
    o.b.gripKeuze = SET.gripKeuze || {};
    o.b.gripKeuzeLog = SET.gripKeuzeLog || null;
    o.b.gripOordeel = SET.gripOordeel || {};
    o.b.salVerdeling = SET.salVerdeling ? { op: SET.salVerdeling.op, opzij: SET.salVerdeling.opzij, rek: SET.salVerdeling.rek } : null;
    try {
      o.b.afsprakenStand = afsprakenLijst().map(a => ({
        id: a.id, soort: a.soort, sinds: a.sinds, van: a.van, tot: a.tot, cat: a.cat, bedrag: a.bedrag, oorzaak: a.oorzaak,
        wat: a.wat, titel: a.titel, maxWeek: a.maxWeek, ts: a.ts,
        stand: afspraakStand(a), herzien: afspraakHerzienVan(a) || null }));
    } catch (e) { o.b.afsprakenStandErr = String(e); }
    try { o.b.afsprakenLopend = afsprakenLopend().map(a => ({ id: a.id, soort: a.soort, sinds: a.sinds, tot: a.tot, cat: a.cat, bedrag: a.bedrag, wat: a.wat, oorzaak: a.oorzaak })); } catch (e) { o.b.lopendErr = String(e); }

    // ===== (d) de brug: begBrug(maandVooruit()) =====
    try {
      const V = maandVooruit();
      o.d.Vonbekend = !!(V && V.onbekend);
      const B = begBrug(V);
      if (B) {
        o.d.Bud = B.Bud; o.d.P = B.P; o.d.verschil = B.verschil; o.d.doorBudget = B.doorBudget; o.d.doorUitgaven = B.doorUitgaven;
        o.d.staven = B.stappen.filter(s => s.soort !== 'begin' && s.soort !== 'eind').map(s => ({ k: s.k, label: s.label, waarde: s.waarde }));
        o.d.somStaven = o.d.staven.reduce((t, s) => t + (s.waarde || 0), 0);
        o.d.overigVast = B.overigVast; o.d.bzuD = B.bzuD; o.d.ondD = B.ondD;
        o.d.gVastD = B.gVast.d; o.d.gBovD = B.gBov.d; o.d.gZonD = B.gZon.d;
        o.d.restRegels = B.restRegels.map(x => ({ k: x.k, naam: x.naam, potnaam: x.potnaam, d: x.d, bud: x.bud }));
        o.d.bzuP = B.bzuP.map(x => ({ k: x.k, naam: x.naam, b: r(x.b), v: r(x.v), d: r(x.v - x.b) }));
        o.d.boven = B.gBov.pots.map(x => ({ k: x.k, naam: x.naam, b: r(x.b), v: r(x.v), d: r(x.d) }));
        o.d.onder = B.ondP.map(x => ({ k: x.k, naam: x.naam, b: r(x.b), v: r(x.v), d: r(x.v - x.b) }));
        o.d.vastDet = B.vastDet.map(x => ({ k: x.k, naam: x.naam, bud: x.bud, fc: x.fc, d: x.d }));
      } else o.d.brug = null;
      // zonder-potje: de categorieën zonder budget (Verzorging verwacht)
      o.d.zonderStand = V && V.zonderStand ? { geboekt: r(V.zonderStand.geboekt), verwacht: r((V.zonderStand.verwacht != null ? V.zonderStand.verwacht : 0)) } : null;
      try { const Z = zonderPotjeStand(thisYM()); o.d.zonderDelen = Z && Z.rijen ? Z.rijen.map(x => ({ k: x.k, naam: x.naam || (CATS[x.k] ? CATS[x.k].name : x.k), geboekt: r(x.geboekt), verwacht: r(x.verwacht) })) : Z; } catch (e) { o.d.zonderDelenErr = String(e); }
    } catch (e) { o.d.brugErr = String(e); }

    // ===== (a) Kiezen: de cyclus =====
    try {
      const C = gripCyclusLees();
      o.a.counts = { kies: C.kies.length, kiesWacht: C.kiesWacht.length, sym: C.sym.length, patronen: C.P.length, mee: C.mee.length, wachtSym: C.wachtSym.length, gekozenO: C.gekozenO.length, gekozen: C.gekozen.length, uitg: C.uitg.length, TC: (C.TC || []).length };
      o.a.kies = C.kies.map(x => ({ id: x.id, bron: x.bron, soort: x.soort, naam: x.naam, reden: clean(x.reden), bedrag: x.bedrag }));
      o.a.kiesWacht = C.kiesWacht.map(x => ({ id: x.id, naam: x.naam }));
      o.a.mee = C.mee.map(x => ({ soort: x.soort, naam: x.naam, sub: clean(x.sub) }));
      o.a.gekozenO = C.gekozenO.map(x => ({ id: x.id, soort: x.soort, naam: x.naam, reden: clean(x.reden) }));
      o.a.gekozen = C.gekozen.map(x => ({ id: x.id, naam: x.p && x.p.naam }));
      o.a.uitg = C.uitg.map(x => ({ k: x.k, naam: x.naam, van: x.van, naar: x.naar, bestem: x.bestem }));
      o.a.wachtSym = C.wachtSym.map(x => ({ sym: x.sym, naam: x.naam, n: x.kies.length }));
      o.a.TC = (C.TC || []).map(t => ({ id: t.id, naam: t.naam, stand: t.stand }));
    } catch (e) { o.a.cErr = String(e); }
    // Kiezen-tab gerenderd
    try {
      go('maand'); window._gripTab = 'kiezen'; renderMaand();
      const inh = document.getElementById('gripInhoud');
      o.a.cards = [...inh.querySelectorAll('.card')].map(c => ({ id: c.id, titel: clean((c.querySelector('.hlabel') || {}).textContent || ''), tekst: clean(c.innerText).slice(0, 500) }));
      o.a.afsprakenInAlGekozen = [...inh.querySelectorAll('[data-afspraak]')].map(e => ({ soort: e.getAttribute('data-afspraak'), tekst: clean(e.innerText) }));
    } catch (e) { o.a.renderErr = String(e); }

    // ===== (c) Terugblik =====
    try {
      const Tg = gripTerugblikGemeten();
      o.c.gemeten = Tg ? { ym: Tg.ym, label: Tg.label, score: Tg.score, n: Tg.n, items: Tg.items.map(i => ({ id: i.id, naam: i.naam, s: i.s, sub: clean(i.sub) })) } : null;
    } catch (e) { o.c.gemetenErr = String(e); }
    try {
      const U = eraEenheidNu(); const T = gripTerugblik(U ? U.ym : thisYM(), U);
      o.c.lopend = { ym: T.ym, label: T.label, score: T.score, n: T.n, eenmalig: T.eenmalig.length, onbepaald: T.onbepaald.length, items: T.items.map(i => ({ id: i.id, naam: i.naam, s: i.s, sub: clean(i.sub) })) };
    } catch (e) { o.c.lopendErr = String(e); }
    try {
      go('maand'); window._gripTab = 'terugblik'; renderMaand();
      const inh = document.getElementById('gripInhoud');
      const tb = inh.querySelector('[data-terugblik]');
      o.c.tabScore = clean((inh.querySelector('[data-terugscore]') || {}).textContent || '');
      o.c.tabRijen = [...inh.querySelectorAll('[data-terugrij]')].map(x => ({ id: x.getAttribute('data-terugrij'), stand: x.getAttribute('data-terugstand'), tekst: clean(x.innerText) }));
      o.c.tabTekst = clean(tb ? tb.innerText : inh.innerText).slice(0, 1200);
    } catch (e) { o.c.tabErr = String(e); }
    // korte maand 1–23 nov afgesloten?
    try {
      const MA = SET.maandAfsluiting || {};
      o.c.korteMaandAfgesloten = (o.context.historie || []).filter(u => u.korteMaand).map(u => ({ label: u.label, key: u.afsluitKey, afgesloten: u.afgesloten }));
      o.c.maandAfsluitingKeys = Object.keys(MA);
    } catch (e) { o.c.korteErr = String(e); }

    return o;
  });

  console.log('=====V531-M0-DUMP-START=====');
  console.log(JSON.stringify(out, null, 1));
  console.log('=====V531-M0-DUMP-END=====');

  // De brug moet er zijn en de staven tellen op tot het verschil (structurele invariant).
  expect(out.d.brugErr, out.d.brugErr).toBeUndefined();
  expect(out.d.staven, 'staven').toBeTruthy();
  expect(out.d.somStaven, 'som staven == verschil').toBe(out.d.verschil);
});
