/* onderhoud7 punt 68 · meten op je back-up van 8 dec, voor en na de regel "een terugkerende eigen overboeking is geen schakel".
 * "Voor" is dezelfde pagina met terugkerendeOverboekingen() leeg (de keten zoals op d6d4384). Zonder MINDER_EXPORT_8DEC skipt de test.
 *   WIP=1 MINDER_EXPORT_8DEC=<pad> TZ=Europe/Amsterdam npx playwright test tests/wip/onderhoud7-68-meet.spec.js --reporter=line */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const INR = 'gmvr79i5q', BUFRUST = '100110012252714323';
const lees = () => { const p = process.env.MINDER_EXPORT_8DEC; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
function op7dec(d) { d = JSON.parse(JSON.stringify(d));
  d.tx = d.tx.filter((t) => String(t.date) < '2026-12-08');
  d.accmeta[BUFRUST] = Object.assign({}, d.accmeta[BUFRUST], { balance: 187.00, date: '2026-12-07' });
  const g = d.set.goals.find((x) => x.id === INR); g.gespaard = 3086;
  d.set.planVerplaatsLog = (d.set.planVerplaatsLog || []).filter((r) => r.id !== 'pvmxdodo8u0');
  return d; }
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}
const meet = (page) => page.evaluate((INR) => {
  const r2 = (x) => Math.round(x * 100) / 100, dt = (t) => String(t.date).slice(0, 10);
  const re = /-?−?€\s?[\d.]+(?:,\d{2})?/g;
  const tekst = (id) => { const el = document.getElementById(id); return el ? (el.innerText || '') : ''; };
  const sheet = () => (document.getElementById('sheet') || {}).innerText || '';
  const schermen = () => { const u = {};
    try { go('dash'); renderDash(); u.home = tekst('s-dash'); } catch (e) { u.home = 'ERR ' + e.message; }
    try { go('ins'); renderIns(); u.ins = tekst('s-ins'); } catch (e) { u.ins = 'ERR ' + e.message; }
    go('maand'); for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) { try { gripKiesTab(t); u['grip-' + t] = tekst('s-maand'); } catch (e) { u['grip-' + t] = 'ERR ' + e.message; } }
    try { go('vooruit'); renderVooruit(); u.plan = tekst('s-vooruit'); } catch (e) { u.plan = 'ERR ' + e.message; }
    for (const [n, f] of [['doel', () => openPlanDoel(INR)], ['laagDoelen', () => openLaagDoelen()], ['spaarSlot', () => openSpaarSlot()], ['planAansl', () => openSpaarPlanAansl()], ['overTeMaken', () => openOverTeMaken()], ['lagen', () => openGripLagen()], ['marge', () => openMarge()]]) {
      try { go('vooruit'); f(); u['sheet-' + n] = sheet(); } catch (e) { u['sheet-' + n] = 'ERR ' + e.message; } try { closeSheet(); } catch (_) {} }
    return u; };
  const stand = () => { const A = spaarPlanAansl(), M = planMap();
    return { inr: M[INR] && M[INR].gespaard, nogTerug: A.nogTerug, over: A.nogOverTeMaken, vrij: A.vrij, vrijOud: A.vrijOud, per: A.overTeMakenPer,
      kop: opnameKoppelingen().filter((k) => k.bestedingen.length).map((k) => [dt(k.t), k.bedrag, k.bestedingen.map((b) => [dt(b.t), opnTxNaam(b.t), b.bedrag, !!b.achteraf, !!b.deel]), Object.values(k.rest)]),
      dubbel: opnameDubbelVragen().map((v) => [dt(v.t), v.bedrag, v.doel, v.dubbel]), schermen: schermen() }; };
  const vergeet = () => { _opnKoppelMemo = null; _terugOvbMemo = null; try { telbaarVergeten(); } catch (_) {} _dataGen++; };
  const out = {};
  const T = terugkerendeOverboekingen();
  out.terug = [...T].map((k) => { const [v, n, c] = k.split('|'); return [rekNaam(v), rekNaam(n), c / 100]; });
  /* welke opnames nu een schakel overslaan */
  out.na = stand();
  const echt = terugkerendeOverboekingen; window.terugkerendeOverboekingen = () => new Set(); vergeet();
  out.voor = stand();
  window.terugkerendeOverboekingen = echt; vergeet();
  /* de aankopen uit Inrichting van 3 dec: waar staan ze na de regel */
  out.dec3 = telbareTx().filter((t) => dt(t) === '2026-12-03' && uitDoelBedrag(t) > 0).map((t) => [opnTxNaam(t), r2(t.amount), uitDoelVan(t), catOf(t), uitgaveNorm(t)]);
  return out;
}, INR);
const diff = (a, b) => { const re = /-?−?€\s?[\d.]+(?:,\d{2})?/g, o = {};
  for (const k of Object.keys(a)) { const x = (a[k] || '').match(re) || [], y = (b[k] || '').match(re) || [];
    if (JSON.stringify(x) !== JSON.stringify(y) || (a[k] || '').replace(/\s+/g, ' ') !== (b[k] || '').replace(/\s+/g, ' ')) {
      const ra = (a[k] || '').split('\n').map((s) => s.trim()).filter(Boolean), rb = (b[k] || '').split('\n').map((s) => s.trim()).filter(Boolean);
      o[k] = { weg: ra.filter((s) => !rb.includes(s)), bij: rb.filter((s) => !ra.includes(s)) }; } }
  return o; };
for (const [naam, dag, maak] of [['8DEC', '2026-12-08', (d) => d], ['7DEC', '2026-12-07', op7dec]]) {
  test('onderhoud7 punt 68 · ' + naam, async ({ page }) => {
    const d = lees(); if (!d) { test.skip(); return; }
    test.setTimeout(240000);
    await laad(page, maak(d), dag);
    const R = await meet(page);
    const S = { voor: Object.assign({}, R.voor, { schermen: undefined }), na: Object.assign({}, R.na, { schermen: undefined }), terug: R.terug, dec3: R.dec3, schermDiff: diff(R.voor.schermen, R.na.schermen) };
    console.log('O7M68 ' + naam + ' ' + JSON.stringify(S));
  });
}
