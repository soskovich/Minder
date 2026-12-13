/* v546d-meting: periodeBudgetKern per potje op main (MAIN_HTML) en op de branch, back-up MINDER_EXPORT, klok 29 nov. Alleen lezen. */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
async function meet(page, d, html, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  if (html) await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
  return page.evaluate(() => {
    const out = {}; const K = periodeBudgetKern(); const S = periodeBudgetOpStart(K.start);
    const AE = vastEindCat(rekVoorstel(), K.start, K.eind);
    const pick = pb => pb && ({ totaal: pb.totaal, vast: pb.vast.totaal, potjes: pb.potjes.totaal, vlSom: pb.vlSom, deel: pb.vast.deel, start: pb.start });
    out.kern = pick(K); out.opStart = pick(S); out.AE = AE;
    let pb = null; try { pb = periodeBudget(); } catch (e) { pb = null; } out.pb = pick(pb);
    return out;
  });
}
test('meet', async ({ browser }) => {
  test.setTimeout(240000);
  const d = JSON.parse(fs.readFileSync(process.env.MINDER_EXPORT, 'utf8'));
  const dag = process.env.MEET_DAG || '2026-11-29';
  const p1 = await browser.newPage(); const main = await meet(p1, d, fs.readFileSync(process.env.MAIN_HTML), dag);
  const p2 = await browser.newPage(); const tak = await meet(p2, d, null, dag);
  fs.writeFileSync(process.env.MEET_UIT, JSON.stringify({ main, tak }, null, 1));
});
