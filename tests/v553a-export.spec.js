/* v553a OP JE EIGEN BACK-UP VAN 24 DEC (MINDER_EXPORT_24DEC, het pad naar het json-bestand; de back-up staat nooit in de repo). Zonder die
   variabele slaat hij over. Er staan geen bedragen of namen uit de back-up in deze spec: elke bewering is een verband tussen getallen van de app. */
const { test, expect } = require('./klok');
const fs = require('fs');
const H = require('./v549-helpers');
const pad = process.env.MINDER_EXPORT_24DEC;
const boot = (page, dag) => H.laad(page, JSON.parse(fs.readFileSync(pad, 'utf8')), 390, 844, null, dag);
test.describe('v553a op de back-up van 24 dec', () => {
  test.skip(!pad, 'MINDER_EXPORT_24DEC is niet gezet');
  test('de sheet telt niets dubbel en Vastleggen kan', async ({ page }) => {
    await boot(page, '2026-12-24');
    const r = await page.evaluate(() => { go('maand'); render(); const kaart = !!document.querySelector('#s-maand [data-salvmelding]'); openPeriodeStart(); const P = salVerdeelP(), G = salAlGedaan(P), A = salAfspraakBedragen(P, window._salv), s = document.getElementById('sheet');
      return { kaart, nog: overboekVerwacht().filter((x) => x.nog > 0.5).length, tekst: s.textContent, dicht: s.querySelector('[data-salvakkoord]').disabled, rek: G && G.rek, vast: A.vast, sal: P.salAcc, start: periodeMoment() }; });
    expect(r.rek, 'er is al overgemaakt').toBeTruthy(); expect(r.dicht).toBe(false); expect(r.tekst).not.toContain('meer dan je salaris');
    if (!r.nog) { expect(r.kaart).toBe(false); for (const a in r.rek) if (a !== r.sal) expect(r.vast.rek[a]).toBe(r.rek[a]); }
  });
  test('een betaling die helemaal uit een doel kwam zit in geen patroon', async ({ page }) => {
    await boot(page, '2026-12-24');
    const fout = await page.evaluate(() => { const uit = new Set(TX.filter((t) => t.amount < 0 && uitDoelBedrag(t) > 0 && uitgaveNorm(t) <= 0.5).map(recurKey)); const n = (k) => TX.filter((t) => t.amount < 0 && recurKey(t) === k && uitgaveNorm(t) > 0.5).length;
      const alleen = [...uit].filter((k) => k && !n(k)); return { alleen: alleen.length, inSchema: recurringSchedule(true).filter((s) => alleen.includes(s.key)).length, vast: rekVoorstel().vastAlle.filter((x) => alleen.includes(x.key)).length }; });
    expect(fout.inSchema).toBe(0); expect(fout.vast).toBe(0);
  });
  test('Grip past op 390 x 844', async ({ page }) => {
    await boot(page, '2026-12-24'); await H.naar(page, 'maand'); const p = await H.pas(page, 'maand'); expect(p.bodem).toBeLessThanOrEqual(p.grens); expect(p.scrollH).toBeLessThanOrEqual(p.clientH); expect(await H.breuken(page, 'maand')).toEqual([]);
  });
});
