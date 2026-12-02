/* v534: de back-up van 2 dec (_2, na het handmatige herstel) en de reconstructie van _1 (ervoor). _1 is niet geüpload; het verschil
   tussen de twee is GEMETEN de terugboeking van EUR 86,47 (Main -> Instant Savings, nc6a0_8647 / wsqrd8_8647, beide op 2 dec) en de
   twee bron-keuzes. Reconstructie: die twee boekingen eruit, de saldi van Instant Savings (-86,47) en Main (+86,47) terug, en beide
   opnames op "aanvulling" (nfAanvulSync rekent het noodfonds daaruit opnieuw). De back-up komt nooit in de repo. */
const fs = require('fs');
const { pinDatum } = require('../vaste-dag');
const OPN = { a: 'mcbexl_82612', b: 'tc6f9v_100000' };
const INRICHTING = 'gmvr79i5q';
function lees() { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); }
function voorHerstel(d) {
  d = JSON.parse(JSON.stringify(d));
  const weg = new Set(['nc6a0_8647', 'wsqrd8_8647']);
  if (d.tx.some((t) => weg.has(t.id))) {
    d.tx = d.tx.filter((t) => !weg.has(t.id));
    const am = d.accmeta;
    am['100110012859441123'].balance = Math.round((am['100110012859441123'].balance - 86.47) * 100) / 100;
    am['100110012555096222'].balance = Math.round((am['100110012555096222'].balance + 86.47) * 100) / 100;
  }
  d.set.opnameBron = Object.assign({}, d.set.opnameBron, { [OPN.a]: { bron: 'aanvulling', af: 826.12 }, [OPN.b]: { bron: 'aanvulling', af: 1000 } });
  return d;
}
async function laad(page, data, dag, html) {
  await page.route('**/sw.js', (r) => r.abort());
  if (html) await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  const ls = { minder_tx: JSON.stringify(data.tx || []), minder_ovr: JSON.stringify(data.ovr || {}), minder_own: JSON.stringify(data.own || []),
    minder_accmeta: JSON.stringify(data.accmeta || {}), minder_plan: JSON.stringify(data.plan || {}), minder_set: JSON.stringify(data.set || {}) };
  await page.addInitScript((d) => { if (!sessionStorage.getItem('rep')) { for (const k in d) localStorage.setItem(k, d[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}
module.exports = { lees, voorHerstel, laad, OPN, INRICHTING };
