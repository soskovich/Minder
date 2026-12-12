/* v546 deel 0 · meting op je back-up van 11 dec. Zonder MINDER_EXPORT_11DEC1 skipt de test.
 *   WIP=1 MINDER_EXPORT_11DEC1=<pad> TZ=Europe/Amsterdam npx playwright test tests/wip/v546-meet.spec.js --reporter=line */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_11DEC1; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}
test('deel 0 · 11 dec', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d, '2026-12-11');
  const R = await page.evaluate(() => {
    const E = allesEruitGing(), C = eruitVergelijk(E), S = E.soort, V = C.W.soort;
    localStorage.setItem('minder_eruitOpen', '1');
    const w = document.createElement('div'); w.innerHTML = insEruitGing();
    const zin = (w.querySelector('[data-eruitzin]') || {}).textContent;
    const rijen = [...w.querySelectorAll('[data-eruitrij]')].map((r) => [r.dataset.eruitrij, r.dataset.eruitbedrag, r.dataset.eruitvorig, r.dataset.eruitdelta]);
    const fx = (W, k) => (W.U.tx[k] || []).map((t) => [String(t.date).slice(0, 10), txNaam(t), Math.round(uitgaveNorm(t) * 100) / 100, catOf(t)]);
    const T = E.T;
    return { periode: [E.P.start, E.P.eind, T.el], vorig: [C.W.start, C.W.tot, C.Q.start, C.Q.eind],
      S, V, totaal: E.totaal, vt: C.W.totaal, zin, rijen,
      vastNu: fx(E, 'vast'), vastVorig: fx(C.W, 'vast'),
      vastLijst: (T.vastLijst || []).map((x) => [x.datum, x.naam, x.bedrag, x.cat, !!x.achter]), vastBet: T.vastBet, vastNog: T.vastNog,
      sal: T.ink.salaris, potBud: T.potBud };
  });
  console.log('V546 77/78 ' + JSON.stringify(R, null, 1));
  const H = await page.evaluate(() => {
    const PB = periodeBudget(), base = PB.base, out = { ym: PB.ym, start: PB.start, eind: PB.eind,
      huurBase: base.huur, huurVastDeel: PB.vastDeel.huur, vastOudHuur: null, potHeelVastHuur: potHeelVast('huur'),
      huurPerDag: PB.potjes.perDag.huur, huurPerKeer: PB.potjes.perKeer.huur, potjesTotaal: PB.potjes.totaal, vastTotaal: PB.vast.totaal, contant: PB.contant, totaal: PB.totaal,
      budgetVoorMaand: budgetVoorMaand(PB.ym).huur, budgetsHuur: (SET.budgets || {}).huur, budgetsNextHuur: (SET.budgetsNext || {}).huur,
      potVastDelen: potVastDelen(PB.ym).huur, potAard: (SET.potAard || {}).huur };
    const P = rekVoorstel();
    out.vastAlleHuur = (P.vastAlle || []).filter((x) => x.cat === 'huur').map((x) => ({ key: x.key, naam: x.naam, maand: x.maand, termijn: x.termijn, last: x.last, telt: (() => { try { return postTelt(x.key); } catch (_) { return 'err'; } })(), status: (() => { try { return postStatus(x.key); } catch (_) { return 'err'; } })() }));
    const AE = vastEindCat(P, PB.start, PB.eind); out.AEhuur = [AE.eind.huur, AE.mAct.huur];
    out.postStatusSet = Object.fromEntries(Object.entries(SET.postStatus || {}).filter(([k]) => /shurg/i.test(k)));
    out.shurgTx = TX.filter((t) => /shurg/i.test(t.desc || t.name || '')).map((t) => [String(t.date).slice(0, 10), t.amount, catOf(t), recurKey(t)]).slice(-6);
    out.vastVerwacht = (SET.vastVerwacht || []).map((v) => ({ naam: v.naam, bedrag: v.bedrag, vanaf: v.vanaf || v.eerste, tot: v.tot || v.laatste, cat: v.cat, ritme: v.ritme }));
    out.vastCur = (P.vastCur || []).filter((x) => x.cat === 'huur').map((x) => [x.key, x.data, x.bedrag]);
    return out; });
  console.log('V546 81 nu ' + JSON.stringify(H, null, 1));
});
for (const dag of ['2026-12-11', '2026-12-26']) test('deel 0 · 81 volgende periode, klok ' + dag, async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d, dag);
  const H = await page.evaluate(() => {
    const P = rekVoorstel(); let M = null; try { M = periodeMoment(); } catch (_) {}
    const PB = periodeBudgetKern(P);
    const vl = (PB.vasteLasten || []).map((x) => [x.key, x.cat, x.bedrag, x.data]);
    const pvl = periodeVastLijst(P, PB.start, PB.eind).map((x) => [x.key, x.naam, x.cat, x.bedrag, x.data]);
    return { per0: P.per0 && [P.per0.ym, P.start, P.eind], moment: M && [M.ym, M.start, M.eind], pb: [PB.ym, PB.start, PB.eind, PB.dagen],
      base: PB.base, vastDeel: PB.vastDeel, potjesTotaal: PB.potjes.totaal, vastTotaal: PB.vast.totaal, vlSom: PB.vlSom, contant: PB.contant, totaal: PB.totaal,
      perDag: PB.potjes.perDag, perKeer: PB.potjes.perKeer, vl, pvl, AE: vastEindCat(P, PB.start, PB.eind),
      inleg: (SET.salVerdeling || {}).opzij, salVerdeling: SET.salVerdeling && { opzij: SET.salVerdeling.opzij, res: SET.salVerdeling.reserveringen }, salaris: P.salaris,
      huurBudgetDec: budgetVoorMaand('2026-12').huur, huurBudgetJan: budgetVoorMaand('2027-01').huur, budgetPlan: SET.budgetPlan, budgetsNext: SET.budgetsNext && SET.budgetsNext.huur };
  });
  console.log('V546 81 ' + dag + ' ' + JSON.stringify(H));
});
test('deel 0 · 81 verwachting 26 dec', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d, '2026-12-26');
  const H = await page.evaluate(() => { const V = maandVooruit(); const h = (V.vastePotjes || []).find((x) => x.k === 'huur');
    let inleg = null; try { const L = lagenTegelData(); inleg = L && (L.plan || L.planTotaal || JSON.stringify(Object.keys(L))); } catch (e) { inleg = String(e); }
    let rv = null; try { const R = rekVoorstel(); rv = { opzij: R.opzij, res: R.reserveringen, belS: (R.rek || []).reduce((a, r) => a + (+r.belS || 0), 0) }; } catch (_) {}
    return { periode: V.periode, budget: V.budget, projectie: V.projectie, vaste: V.vaste, huur: h && { bud: h.bud, eind: h.eind, uit: h.uit, vast: h.vast, geen: h.geen }, vastNog: V.vast, inleg, rv }; });
  console.log('V546 81 V ' + JSON.stringify(H));
});
test('deel 0 · extra 11 dec', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d, '2026-12-11');
  const H = await page.evaluate(() => { const E = allesEruitGing(), C = eruitVergelijk(E), N = eruitNoemers(E);
    let vv = ''; try { vv = vvSectie().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); } catch (e) { vv = String(e); }
    return { res: C.W.resTx.map((t) => [String(t.date).slice(0, 10), txNaam(t), uitReserveringBedrag(t)]), zonder: C.W.U.tx.zonder.map((t) => [String(t.date).slice(0, 10), txNaam(t), uitgaveNorm(t)]), N, vv }; });
  console.log('V546 X ' + JSON.stringify(H));
});
test('deel 0 · 81 voor/na, klok 24 dec', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d, '2026-12-24');
  const H = await page.evaluate(() => { const PB = periodeBudget(), T = periodeTegelData(), V = maandVooruit();
    const potjes = T.potBud, vast = PB.vast.totaal, vrij = 5216 - potjes - vast - 1866;
    return { pb: [PB.start, PB.eind], huurVast: PB.vastDeel.huur, potjesZonderContant: PB.potjes.totaal, contant: PB.contant, potjes, vast, vlSom: PB.vlSom, totaal: PB.totaal, vrij,
      vlHuur: (PB.vasteLasten || []).filter((x) => x.cat === 'huur').map((x) => x.bedrag), Vvaste: V.vaste, Vbudget: V.budget, Vproj: V.projectie }; });
  console.log('V546 81 24dec ' + JSON.stringify(H));
});
test('deel 0 · 81 gestopt', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  for (const dag of ['2026-12-11', '2026-12-24']) {
    await laad(page, d, dag);
    const H = await page.evaluate(() => { const P = rekVoorstel(), PB = periodeBudgetKern(P), AE = vastEindCat(P, PB.start, PB.eind);
      const ps = Object.entries(SET.postStatus || {}).map(([k, v]) => { const it = postItem(k); return [k, v.status, v.laatste, it && it.cat, it && Math.round(postMaandBedrag(it))]; });
      return { pb: [PB.start, PB.eind], gestopt: AE.gestopt, verw: AE.verw, vastDeel: PB.vastDeel, ps }; });
    console.log('V546 81g ' + dag + ' ' + JSON.stringify(H));
  }
});
