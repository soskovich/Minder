/* v538 · op je eigen back-up van 4 dec: de scenario's van Plan › Fundament › <dure schuld>.
 * Zonder MINDER_EXPORT skipt hij. Het rapport staat in de uitvoer (console.log, "V538 ...").
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-04.json TZ=Europe/Amsterdam npx playwright test tests/v538-export.spec.js --reporter=line
 * Toetst per dure schuld: elk scenario onafhankelijk nagerekend (eigen annuiteitslus, binnen EUR 5 en 0 maanden), A is de datum van
 * schuldVrij(), D ligt na de vol-datum van het noodfonds en volgt de regel (3 x plan-inleg Beschermen, naar beneden op EUR 500, hooguit de
 * rest), geen scenario heeft het noodfonds als bron, en de leenruimte staat er alleen met een woningdoel. Op de gemelde stand (lease rest
 * EUR 12.018,88, EUR 537,33, 10,5%, eerste termijn dec 2026) verwacht: A jan 2029 ≈ EUR 1.415, B okt 2028 ≈ EUR 1.179, C ≈ mei 2028.
 * De back-up komt nooit in de repo. */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
const DAG = process.env.MINDER_DAG || '2026-12-04';
const ymPlus = (ym, k) => { const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
const ymDiff = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
function reken(rest, per, jr, een, pm, vanK) { const r = jr / 100 / 12; let s = rest, rente = 0, k = 0;
  while (s > 0.005 && k < 1200) { const e = Math.min(s, ((een || {})[k] || 0) + (pm && k >= vanK ? pm : 0)); s -= e; if (s <= 0.005) { k++; break; }
    const ri = s * r; rente += ri; s = s + ri - Math.min(s + ri, per); k++; }
  return { n: k, rente }; }
async function laad(page, d) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, DAG);
  await page.goto('/index.html');
}

test('v538 · 4 dec op je back-up: de aflos-scenario\'s', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(300000);
  await laad(page, d);
  const R = await page.evaluate(() => {
    let nf = null; try { nf = allocatePlan().find((p) => p.type === 'noodfonds'); } catch (_) {}
    let plan = 0; try { const T = lagenTegelData(); const b = T.lagen.find((l) => l.k === 'beschermen'); plan = Math.round(+b.plan || 0); } catch (_) {}
    return { nu: thisYM(), nf: nf && { eta: nf.eta, alloc: Math.round(+nf.alloc || 0) }, plan, woning: !!woningDoel(), goals: (SET.goals || []).map((g) => ({ naam: g.naam, woning: g.woning })),
      inleg: fundamentLopendeInleg(), irr: irrGeldig().map((v) => ({ naam: v.naam, ym: v.ym, amount: v.amount, ontvangen: !!irrPostOntvangen(v) })),
      schulden: dureSchulden().map((x) => { const S = aflosScenarios(x.id); return { id: x.id, naam: x.naam, S: S && !S.leeg ? { start: S.start, rest: S.rest, per: S.per, jr: S.jr, V: S.V.ym, lr: S.leenruimte && S.leenruimte.bedrag,
        lijst: S.lijst.map((s) => ({ k: s.k, naam: s.naam, bron: s.bron, laatste: s.laatste, rente: s.rente, scheelt: s.scheelt, mnd: s.mnd, vrij: s.vrij, een: s.een || null, pm: s.pm || null })) } : null }; }) }; });
  console.log('V538 INVOER ' + JSON.stringify({ nu: R.nu, nf: R.nf, plan: R.plan, inleg: R.inleg, irr: R.irr, woning: R.woning, goals: R.goals }));
  expect(R.schulden.length, 'er is een dure schuld').toBeGreaterThan(0);
  for (const x of R.schulden) {
    const S = x.S; if (!S) { console.log(`V538 ${x.naam}: geen scenario's`); continue; }
    console.log(`V538 ${x.naam}: rest ${S.rest} · ${S.per}/mnd · ${S.jr}% · eerste termijn ${S.start}`);
    const A0 = reken(S.rest, S.per, S.jr);
    for (const s of S.lijst) {
      const een = s.een ? { [Math.max(ymDiff(S.start, s.een.ym), 0)]: s.een.bedrag } : null;
      const N = reken(S.rest, S.per, S.jr, een, s.pm ? s.pm.bedrag : 0, s.pm ? Math.max(ymDiff(S.start, s.pm.ym), 0) : 0);
      console.log(`V538   ${s.k} · ${s.naam}: laatste ${s.laatste} · rente ${s.rente} · scheelt ${s.scheelt} (${s.mnd} mnd) · vrij ${s.vrij} · bron ${s.bron}${s.een ? ` · eenmalig ${s.een.bedrag} in ${s.een.ym}` : ''}${s.pm ? ` · ${s.pm.bedrag}/mnd vanaf ${s.pm.ym}` : ''}`);
      expect(s.laatste, `${s.k}: laatste termijn nagerekend`).toBe(ymPlus(S.V, -(A0.n - N.n)));
      expect(Math.abs(s.rente - N.rente), `${s.k}: rente nagerekend`).toBeLessThan(5);
      expect(s.bron, `${s.k}: geen bron uit het noodfonds`).not.toMatch(/noodfonds/i);
    }
    expect(S.lijst[0].laatste, 'A is de datum van schuldVrij()').toBe(S.V);
    const D = S.lijst.find((s) => s.k === 'D');
    if (D) { expect(R.nf && R.nf.eta > 0).toBe(true); const vol = ymPlus(R.nu, R.nf.eta - 1); expect(D.een.ym).toBe(ymPlus(vol, 1));
      const p = R.plan > 0 ? R.plan : R.nf.alloc; expect(D.een.bedrag).toBeLessThanOrEqual(Math.floor(3 * p / 500) * 500);
      console.log(`V538   D: plan-inleg Beschermen ${p} x 3 = ${3 * p} -> ${D.een.bedrag} in ${D.een.ym} (buffer vol ${vol})`); }
    expect(!!S.lr, 'leenruimte alleen met een woningdoel').toBe(R.woning);
    if (S.lr) console.log(`V538   leenruimte ≈ ${S.lr}`);
    if (!R.inleg) expect(S.lijst.find((s) => s.k === 'C'), 'zonder inleg geen C').toBeFalsy();
  }
});
