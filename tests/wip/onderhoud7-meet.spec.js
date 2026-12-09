/* onderhoud7 deel 0 · alleen meten op je back-up van 8 dec. Zonder MINDER_EXPORT_8DEC skipt de test.
 *   WIP=1 MINDER_EXPORT_8DEC=<pad> TZ=Europe/Amsterdam npx playwright test tests/wip/onderhoud7-meet.spec.js --reporter=line */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_8DEC; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}

test('onderhoud7 deel 0 · meten op 8 dec', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(240000);
  await laad(page, d, '2026-12-08');
  const R = await page.evaluate(() => {
    const out = {};
    const r2 = (x) => Math.round(x * 100) / 100;
    const tx = (t) => [String(t.date).slice(0, 10), opnTxNaam(t), r2(t.amount), rekNaam(t.acc), catOf(t), (CATS[catOf(t)] || {}).name || ''];
    let sav = new Set(); try { sav = new Set(n26SavingsAccounts()); } catch (_) {}
    out.spaarrek = [...sav].map(rekNaam);
    /* a) punt 68 */
    const K = opnameKoppelingen();
    out.koppelingen = K.map((k) => ({ opname: tx(k.t), keten: (k.keten.txs || []).map((id) => { const t = TX.find((x) => x.id === id); return t ? tx(t) : id; }),
      aankomst: [...k.keten.aankomst].map(([a, v]) => [rekNaam(a), v.date, v.bedrag]),
      best: k.bestedingen.map((b) => [...tx(b.t).slice(0, 4), b.bedrag, !!b.achteraf, !!b.deel]) }));
    out.uitDoelTx = telbareTx().filter((x) => uitDoelBedrag(x) > 0 && String(x.date) >= '2026-11-24').map((t) => [...tx(t), uitDoelBedrag(t), uitDoelVan(t)]);
    out.opnames = opnameLijstPerioden().map(tx);
    out.weekly = telbareTx().filter((t) => /weekly|monthly/i.test(`${t.name} ${t.desc}`) && String(t.date) >= '2026-11-20').map((t) => [...tx(t), String(t.desc).slice(0, 80)]);
    const A = spaarPlanAansl();
    out.aansl = { saldo: A.saldo, vrijOud: A.vrijOud, vrij: A.vrij, over: A.nogOverTeMaken, nogTerug: A.nogTerug, inr: planMap()['gmvr79i5q'] && planMap()['gmvr79i5q'].gespaard };
    /* b) vorige periode */
    out.pv = { periodeVan_7nov: periodeVan('2026-11-07'), periodeVan_23nov: periodeVan('2026-11-23'), salPeriodeVan_okt: salPeriodeVan('2026-10'), salPeriodeVan_nov: salPeriodeVan('2026-11'), nu: periodeVan('2026-12-08') };
    /* c) en d) per venster */
    const venster = (start, eind, P) => {
      const U = uitgegevenStand({ start, eind });
      let doelC = 0, doelNorm = 0, eenmDoel = 0, buitenDoel = 0, resC = 0;
      for (const t of telbareTx()) { const dd = String(t.date).slice(0, 10); if (dd < start || dd > eind) continue;
        const ud = uitDoelDeel(t); if (ud > 0.005) { doelC += ud; if (geenNormTx(t)) { if (eenmaligLabel(t)) eenmDoel += ud; else buitenDoel += ud; } else doelNorm += ud; }
        const ur = uitReserveringBedrag(t); if (ur > 0.005) resC += ur; }
      const c = U.cent;
      const rows = { potjes: (c.potjes + c.kasNieuw) / 100, vast: c.vast / 100, doel: doelC / 100, eenmalig: (c.eenmalig - eenmDoel) / 100, zonder: c.zonder / 100, buiten: ((c.buiten - c.eenmalig) - buitenDoel) / 100, reservering: resC / 100 };
      for (const k in rows) rows[k] = r2(rows[k]);
      const BP = budgetVoorPeriode(P), dagen = P.dagen, el = salDagenTussen(P.start, eind) + 1;
      const per = {}; for (const k in U.per) per[k] = Math.round(+U.per[k] || 0);
      const dagKeys = Object.keys(BP.perDag).filter((k) => BP.perDag[k] > 0 && k !== CONTANT_CAT); if (BP.contant > 0) dagKeys.push(CONTANT_CAT);
      const keerKeys = Object.keys(BP.perKeer).filter((k) => BP.perKeer[k] > 0 && k !== CONTANT_CAT);
      const dagBud = dagKeys.reduce((a, k) => a + (k === CONTANT_CAT ? BP.contant : BP.perDag[k]), 0);
      const tempoUit = Math.round(dagKeys.reduce((a, k) => a + (+U.per[k] || 0), 0)), keerUit = Math.round(keerKeys.filter((k) => !dagKeys.includes(k)).reduce((a, k) => a + (+U.per[k] || 0), 0));
      const vastTx = (U.tx && U.tx.vast || []).map(tx);
      return { start, eind, el, dagen, rows, per, dagKeys, keerKeys, tempo: Math.round(dagBud * el / dagen), tempoUit, keerUit, potUit: U.r.potjes, potBud: BP.totaal, vastTx, Ukeys: Object.keys(U) };
    };
    const Pnu = periodeVan('2026-12-08');
    const Pv = { soort: 'periode', ym: '2026-10', start: '2026-10-26', eind: '2026-11-23', dagen: 29 };
    out.nu = venster(Pnu.start, '2026-12-08', Pnu);
    out.vorig = venster('2026-10-26', '2026-11-09', Pv);
    out.vorigHeel = venster('2026-10-26', '2026-11-23', Pv);
    const T = periodeTegelData(); out.tegel = { tempo: T.tempo, tempoUit: T.tempoUit, tempoD: T.tempoD, potUit: T.potUit, potBud: T.potBud, el: T.el, dagen: T.dagen, ink: T.ink, vastBet: T.vastBet, vastNog: T.vastNog };
    out.PB = { perDag: T.PB && T.PB.potjes.perDag, perKeer: T.PB && T.PB.potjes.perKeer, contant: T.PB && T.PB.contant, dagRij: T.dagRij.map((x) => [x.k, x.bud, x.uitX, x.tempo]), keerRij: T.keerRij.map((x) => [x.k, x.bud, x.uit]) };
    out.bvm = { okt: budgetVoorMaand('2026-10'), nov: budgetVoorMaand('2026-11'), dec: budgetVoorMaand('2026-12') };
    out.soort = {}; for (const k in out.bvm.okt) { try { out.soort[k] = potSoortEffectief(k); } catch (_) {} }
    out.vastDelenOkt = potVastDelen('2026-10'); out.vastDelenNov = potVastDelen('2026-11');
    out.pbFp = Object.keys(SET.periodeBudgetVast || {});
    out.resV = telbareTx().filter((t) => { const dd = String(t.date).slice(0, 10); return dd >= '2026-10-26' && dd <= '2026-11-23' && uitReserveringBedrag(t) > 0.005; }).map((t) => [...tx(t), uitReserveringBedrag(t), uitgaveNorm(t), isFixed(t)]);
    out.pf = telbareTx().filter((t) => /pensioenfonds rail/i.test(t.name || '')).map((t) => [...tx(t), uitReserveringBedrag(t), uitgaveNorm(t), isFixed(t), (OVR[t.id] || ''), String(t.desc).slice(0, 120)]);
    const stand = () => { const A = spaarPlanAansl(); const K8 = opnameKoppelingen().find((k) => k.t.date === '2026-12-08');
      return { inr: planMap()['gmvr79i5q'].gespaard, nogTerug: A.nogTerug, over: A.nogOverTeMaken, vrij: A.vrij, vrijOud: A.vrijOud, per: A.overTeMakenPer,
        k8: K8 && K8.bestedingen.map((b) => [b.t.date, b.bedrag, !!b.achteraf]), k8rest: K8 && K8.rest,
        allen: opnameKoppelingen().filter((k) => k.bestedingen.length).map((k) => [k.t.date, k.bedrag, k.bestedingen.map((b) => [b.t.date, opnTxNaam(b.t), b.bedrag, !!b.achteraf, !!b.deel])]) }; };
    out.voor = stand();
    const orig = opnameKeten; window.opnameKeten = (t, T, sv) => orig(t, (T || telbareTx()).filter((x) => !/^(weekly|monthly) rule$/i.test(String(x.name || '').trim())), sv);
    _opnKoppelMemo = null; telbaarVergeten && telbaarVergeten(); _dataGen++;
    out.na = stand();
    window.opnameKeten = orig; _opnKoppelMemo = null; _dataGen++;
    const E = allesEruitGing(); out.eruit = { totaal: E.totaal, soort: E.soort };
    return out;
  });
  console.log('O7MEET ' + JSON.stringify(R));
});
