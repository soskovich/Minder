/* v549b · ELKE PAGINA PAST, OP ELKE BESCHIKBARE BACK-UP (gevraagd door de gebruiker na de suite met al zijn back-ups).
 * Per back-up en per pagina (Home, Inzichten, Plan, Grip) op 390 x 844: de onderkant van het laatste zichtbare element ligt boven de
 * koopbalk (Grip) of boven de onderbalk (de andere drie), en de pagina scrolt niet (scrollHeight <= clientHeight). Een dichte sectie telt
 * niet mee (Chromium tekent zijn inhoud niet). De back-ups staan nooit in de repo; elk heeft een eigen variabele, en zonder die variabele
 * skipt die back-up met zijn naam. MINDER_EXPORT (zonder achtervoegsel) is per spec een andere back-up: hij telt hier als de back-up van de
 * dag in zijn eigen tijdstempel (ts), tenzij die dag al een eigen variabele heeft.
 *   MINDER_EXPORT_29NOV=<pad> MINDER_EXPORT_1202=<pad> ... TZ=Europe/Amsterdam npx playwright test tests/v549b-fit.spec.js --reporter=line */
const fs = require('fs');
const { test, expect } = require('./klok');
const H = require('./v549-helpers');

const BACKUPS = [
  { naam: '29 nov', dag: '2026-11-29', vars: ['MINDER_EXPORT_29NOV'] },
  { naam: '2 dec', dag: '2026-12-02', vars: ['MINDER_EXPORT_1202', 'MINDER_EXPORT_2DEC'] },
  { naam: '4 dec', dag: '2026-12-04', vars: ['MINDER_EXPORT_4DEC'] },
  { naam: '6 dec', dag: '2026-12-06', vars: ['MINDER_EXPORT_6DEC'] },
  { naam: '8 dec', dag: '2026-12-08', vars: ['MINDER_EXPORT_8DEC'] },
  { naam: '9 dec', dag: '2026-12-09', vars: ['MINDER_EXPORT_9DEC'] },
  { naam: '11 dec', dag: '2026-12-11', vars: ['MINDER_EXPORT_11DEC'] },
  { naam: '11 dec_1', dag: '2026-12-11', vars: ['MINDER_EXPORT_11DEC1'] },
  { naam: '15 dec', dag: '2026-12-15', vars: ['MINDER_EXPORT_15DEC'] },
];
const amsDag = (ms) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' });
/* MINDER_EXPORT: de dag uit zijn tijdstempel vult een back-up zonder eigen variabele */
(() => { const p = process.env.MINDER_EXPORT; if (!p) return; let d = null; try { d = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return; }
  const dag = d && d.ts ? amsDag(d.ts) : null; if (!dag) return;
  const b = BACKUPS.find((x) => x.dag === dag && !x.vars.some((v) => process.env[v]));
  if (b) b.vars.push('MINDER_EXPORT'); else if (!BACKUPS.some((x) => x.dag === dag)) BACKUPS.push({ naam: dag, dag, vars: ['MINDER_EXPORT'] }); })();
const pad = (b) => { for (const v of b.vars) if (process.env[v]) return process.env[v]; return null; };
const PAG = { dash: 'Home', ins: 'Inzichten', vooruit: 'Plan', maand: 'Grip' };

test('welke back-ups ontbreken (een melding, geen toets)', async ({}, ti) => {
  const mist = BACKUPS.filter((b) => !pad(b)).map((b) => `${b.naam} (${b.vars.join(' of ')})`);
  ti.annotations.push({ type: 'ontbreekt', description: mist.length ? mist.join(', ') : 'geen' });
  console.log('V549B ontbrekende back-ups:', mist.length ? mist.join(', ') : 'geen');
});

for (const b of BACKUPS) {
  test(`fit · ${b.naam}: Home, Inzichten, Plan en Grip passen op 390 x 844`, async ({ page }, ti) => {
    const p = pad(b); if (!p) { ti.skip(true, `back-up ${b.naam} ontbreekt: zet ${b.vars.join(' of ')}`); return; }
    test.setTimeout(120000);
    await H.laad(page, JSON.parse(fs.readFileSync(p, 'utf8')), 390, 844, null, b.dag);
    const fout = [];
    for (const s of Object.keys(PAG)) { await H.naar(page, s); const r = await H.pas(page, s);
      console.log('V549B fit', b.naam, PAG[s], JSON.stringify(r));
      if (r.bodem > r.grens) fout.push(`${PAG[s]}: onderkant ${r.bodem} onder de ${s === 'maand' ? 'koopbalk' : 'onderbalk'} (${r.grens})`);
      if (r.scrollH > r.clientH) fout.push(`${PAG[s]}: scrollHeight ${r.scrollH} > ${r.clientH}`); }
    expect(fout, b.naam).toEqual([]);
  });
}
