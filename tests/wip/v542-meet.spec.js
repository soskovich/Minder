/* v542 deel 0 · de voorautorisatie in de salarisverdeling, per functie per rekening.
 * Zonder MINDER_EXPORT_6DEC: op de nagebouwde stand (v538-stand op 6 dec, GECONSTRUEERD) met Tango A −150, V +64,41, B −85,59 op een
 * betaalrekening die niet de salarisrekening is. Met MINDER_EXPORT_6DEC: op je back-up. Alleen lezen. Draai hem op de oude en de nieuwe code
 * en leg de twee uitvoeren naast elkaar (V542M ...). V542_VINTERN=1: de vrijgave staat op intern in plaats van vervoer.
 * Op de nagebouwde stand staat Tango ook in sep/okt/nov op Leefgeld (EUR 80), anders heeft vervoer daar geen aandeel en is alPer inert. */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const S = require('../v538-stand');
const meet = () => {
  const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);
  const out = { rekAfgegaan: {}, voorstel: {}, overboek: {} };
  let SP = null; try { SP = salPeriode(); } catch (_) {}
  const van = SP && SP.cur && SP.cur.werkelijk ? SP.cur.werkelijk : periodeVan(vandaagYMD()).start, tot = vandaagYMD();
  for (const acc of rekBetaal()) { out.rekAfgegaan[acc] = { v: r2(rekAfgegaan(acc, van, tot, new Set())), schoon: r2(rekAfgegaan(acc, thisYM() + '-01', thisYM() + '-31', new Set(), true).v) }; }
  try { runMemoVergeten(); } catch (_) {}
  const R = rekVoorstelRuw();
  if (R && R.ok) for (const r of R.rek) out.voorstel[r.acc] = { naam: r.naam, verwacht: r2(r.verwacht), buffer: r2(r.buffer), laten: r2(r.laten), potS: r2(r.potS), al: r2((r.potDelen || []).reduce((a, x) => a + (+x.alPeriode || 0), 0)), verwachtSaldo: r2(r.verwachtSaldo), pd: (r.potDelen || []).filter((x) => x.alPeriode).map((x) => x.k + ':' + x.alPeriode + '/' + r2(x.nogVerwacht)).join(' ') };
  if (R && R.ok) out.opzij = r2(R.opzij);
  for (const o of overboekVerwacht()) out.overboek[o.naar] = { binnen: r2(o.binnen), nog: r2(o.nog) };
  out.vor = TX.filter((t) => vorautWeg(t)).map((t) => ({ d: t.date, a: t.amount, acc: t.acc }));
  /* waarom een ANDERE rekening verschuift: de paren (rekParen) over het venster met en zonder de voorautorisaties, en het aandeel per
     categorie per rekening (per, dezelfde lus als rekVoorstelRuw) met de paren van voor en na. */
  try { const BR = rekBetaal(), set = new Set(BR), af = rekAandeelVenster(BR).af;
    const venAlles = TX.filter((t) => t.date.slice(0, 7) >= af[0]), venZonder = venAlles.filter((t) => !vorautWeg(t));
    const pVoor = rekParen(venAlles, set), pNa = rekParen(venZonder, set);
    const kort = (t) => t ? `${String(t.date).slice(0, 10)} ${t.amount} ${rekNaam(t.acc)} ${catOf(t)} ${txNaam(t)}${vorautWeg(t) ? ' [voraut]' : ''}` : '-';
    out.paarDiff = [];
    for (const t of venAlles) { const a = pVoor.get(t.id), b = pNa.get(t.id); if ((a && a.id) !== (b && b.id)) out.paarDiff.push(`${kort(t)}  | voor: ${kort(a)}  | na: ${kort(b)}`); }
    const perVan = (paar) => { const per = {}; for (const ym of af) for (const t of txOfMonth(ym)) { if (t.pending || !set.has(t.acc) || paar.has(t.id) || !piekInScope(t) || eenmaligBevestigd(t)) continue;
      const c = catOf(t), v = uitgaveNorm(t); per[c + '|' + rekNaam(t.acc)] = Math.round(((per[c + '|' + rekNaam(t.acc)] || 0) + v) * 100) / 100; } return per; };
    const A = perVan(pVoor), B = perVan(pNa); out.perDiff = [...new Set([...Object.keys(A), ...Object.keys(B)])].filter((k) => A[k] !== B[k]).map((k) => `${k}: ${A[k] || 0} -> ${B[k] || 0}`);
    out.af = af; } catch (e) { out.paarErr = String(e); }
  out.van = van; out.tot = tot;
  return out;
};
test('v542 deel 0 meet', async ({ page }) => {
  test.setTimeout(300000);
  const p = process.env.MINDER_EXPORT_6DEC;
  if (p) {
    const d = JSON.parse(fs.readFileSync(p, 'utf8'));
    await page.route('**/sw.js', (r) => r.abort());
    const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
      minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
    await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
    await pinDatum(page, process.env.MINDER_DAG || '2026-12-06');
    await page.goto('/index.html');
  } else {
    await S.boot(page, { dag: '2026-12-06' });
    if (process.env.V542_VINTERN) await page.evaluate(() => { window.__vIntern = true; });
    if (process.env.V542_PAAR) await page.evaluate(() => { window.__paar = true; });
    await page.evaluate(() => { const acc = OWN.find((a) => rekNaam(a) === 'Leefgeld') || rekBetaal()[0];
      const mk = (id, a) => { const t = { id, date: '2026-12-05', amount: a, acc, name: 'Tango Purmerend', desc: 'BEA, Betaalpas Tango Purmerend', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); t.id = id; TX.push(t); OVR[id] = 'vervoer'; return t; };
      for (const d of ['2026-09-12', '2026-10-12', '2026-11-12']) { const t = mk('v542h' + d, -80); t.date = d; }
      if (window.__paar) { const beta = OWN.find((a) => rekNaam(a) === 'Betaalrekening'), sal = salBron().acc;
        const at = (id, d, a, ac, cat) => { const t = mk(id, a); t.date = d; t.acc = ac; OVR[id] = cat; return t; };
        at('v542oA', '2026-11-12', -41.37, acc, 'vervoer'); at('v542oV', '2026-11-13', 31.37, acc, 'vervoer'); at('v542oB', '2026-11-12', -10, acc, 'vervoer');
        at('v542u', '2026-11-12', 41.37, sal, 'overig'); at('v542ov', '2026-11-13', -41.37, beta, 'overig'); at('v542nyp', '2026-12-02', -35.46, beta, 'overig');
        SET.vorautPaar = Object.assign({}, SET.vorautPaar || {}); SET.vorautPaar.v542oA = { weg: ['v542oA', 'v542oV'], op: vandaagYMD(), bron: 'jij', partij: 'tango' }; }
      mk('v542A', -150); mk('v542V', 64.41); if (window.__vIntern) OVR.v542V = 'intern'; mk('v542B', -85.59);
      SET.vorautPaar = Object.assign({}, SET.vorautPaar || {}); SET.vorautPaar.v542A = { weg: ['v542A', 'v542V'], op: vandaagYMD(), bron: 'jij', partij: 'tango' };
      save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} window.__tangoAcc = acc; });
  }
  const R = await page.evaluate(meet);
  console.log('V542M ' + JSON.stringify(R));
});
