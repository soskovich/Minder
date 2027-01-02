/* v526b: vervolg op v526, gevraagd door de gebruiker na een meting op de eigen back-up (1 en 2 dec).
   Stand: tests/v526-stand.js (GECONSTRUEERD). Elke test heeft een sabotage die hem rood zet (tests/wip/v526b-sabotage.json, tools/sabotage.py). */
const { test, expect } = require('./klok');
require('./grip-tegels').probe(test);   // v568: in de periode staan er geen ringen op Zien; de inhoud van de tegels in een probe
const S = require('./v526-stand');

const fundamentTegel = (page) => page.evaluate(() => { go('maand'); gripKiesTab('zien'); closeSheet(); __tegels(); const e = document.querySelector('#gripMeters [data-meter="fundament"]');
  const v = e.querySelector('.gm-v'); const p = document.createElement('span'); p.style.color = 'var(--txt)'; document.body.appendChild(p); const txt = getComputedStyle(p).color; p.style.color = 'var(--amber)'; const amb = getComputedStyle(p).color; p.remove();
  return { kleur: getComputedStyle(v).color, txt, amb, v: v.innerText.trim() }; });

test.describe('v526b', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });

  /* v537: de tegel Lagen draagt geen groen "EUR X opzij" meer (Reserveren, Doelen en Groeien op plan: "op plan" en "3/3 op plan"); het
     netto (inclusief het surplus dat op je spaarrekening landde) staat in de stroomregel van het Lagen-sheet. */
  test('j (punt 1, v537): Lagen zonder achterstand: geen opzij-getal op de tegel; het netto staat in de stroomregel', async ({ page }) => {
    await S.boot(page, '2026-11-27', { resGestort: 36 });
    const r = await page.evaluate(() => { const sal = TX.find((t) => t.amount > 5000 && String(t.date).slice(0, 10) === '2026-11-24');
      SET.salSplit = { vast: 4900, key: recurKey(sal), naam: 'Werkgever', marge: 50 }; save(); try { runMemoVergeten(); } catch (_) {}
      const G = lagenGestort(), LG = lagenGripData(); go('maand'); gripKiesTab('zien'); __tegels();
      const e = document.querySelector('#gripMeters [data-meter="lagen"]'); openGripLagen(); const st = document.querySelector('[data-lagenstroom]'); const o = { erin: +st.dataset.erin, eruit: +st.dataset.eruit }; closeSheet();
      return { netto: G.netto, sg: G.surplusGestort, op: LG.opPlan, n: LG.n, tek: LG.lagen.filter((l) => l.stand === 'tekort').length, opzij: !!e.querySelector('[data-lagenopzij]'), groot: e.querySelector('[data-lagengroot]').innerText, tekst: e.innerText, o }; });
    expect(r.sg).toBeGreaterThan(0);   // invoer: er is een surplus dat op je spaarrekening landde
    expect(r.n).toBe(3);
    expect(r.tek, 'geen laag achter (Groeien: "nog niet", het moment komt nog)').toBe(0);
    expect(r.opzij).toBe(false); expect(r.tekst).not.toMatch(/opzij|plan gehaald/);
    expect(Math.round((r.o.erin - r.o.eruit) * 100) / 100).toBe(Math.round(r.netto * 100) / 100);
  });

  /* v537: "nodig per periode · je afspraak" staat bij Reserveren in het Lagen-sheet (tot v537 bij de reserveringen in Fundament) */
  test('k (punt 2, v537): Reserveren in Lagen: "nodig EUR 51 per periode · je afspraak EUR 36"', async ({ page }) => {
    await S.boot(page, '2026-11-27', { resGestort: 36 });   // je afspraak (36) is gestort, de behoefte (51) niet
    const r = await page.evaluate(() => { openGripLagen(); const e = document.querySelector('#gripLagenSheet [data-lagenrij="reserveren"] [data-lagenresnodig]');
      const out = { t: e ? e.innerText : '', nodig: e ? +e.dataset.lagenresnodig : null, afs: e ? +e.dataset.lagenresafspraak : null, f: !!document.querySelector('#gripFundamentSheet') }; closeSheet();
      openGripFundament(); out.inF = document.querySelectorAll('#gripFundamentSheet [data-fundamentnodig], #gripFundamentSheet [data-lagenresnodig]').length; closeSheet(); return out; });
    expect(r.t).toBe('nodig €51 per periode · je afspraak €36');
    expect([r.nodig, r.afs]).toEqual([51, 36]);
    expect(r.inF, 'niet in Fundament').toBe(0);
  });

  test('l (punt 3): Fundament buffer tegen je eigen drempel voor beleggen als je die koos, anders je norm', async ({ page }) => {
    await S.boot(page, '2026-11-27', { nf: 2500 });
    const r = await page.evaluate(() => { const ess = noodfondsModel().essCrisis, z = () => { const b = fundamentData().vw.find((v) => v.key === 'buffer'); return { norm: b.norm, drempel: b.drempel, nodig: b.nodig, gehaald: b.gehaald, sub: b.sub }; };
      const a = z(); SET.beleggenDrempel = 4; save(); try { runMemoVergeten(); } catch (_) {} const b = z(); openGripFundament(); const t = document.querySelector('#gripFundamentSheet [data-fundamentvw="buffer"]').innerText; closeSheet();
      return { ess: Math.round(ess), bn: bufferNorm(), a, b, t }; });
    expect(r.a.norm).toBe(2); expect(r.a.drempel).toBe('norm'); expect(r.a.gehaald).toBe(true);   // invoer: tegen de norm gehaald
    expect(r.b.norm).toBe(4); expect(r.b.drempel).toBe('beleggen'); expect(r.b.gehaald).toBe(false);
    expect(r.b.nodig).toBe(Math.round(4 * r.ess)); expect(r.b.sub).toBe('buffer onder je drempel');
    expect(r.bn).toBe(2);   // je norm zelf verandert niet
    /* v537: de buffer in het Fundament-sheet oordeelt tegen je NORM (de basis); de drempel voor beleggen blijft de voorwaarde in fundamentData() */
    expect(r.t).toContain('norm 2 maanden');
  });

  test('m (punt 4): het grote getal van Fundament is neutraal bij "niet gehaald"', async ({ page }) => {
    await S.boot(page, '2026-11-27');
    await page.evaluate(() => { SET.bufferNorm = 10; save(); try { runMemoVergeten(); } catch (_) {} });   // v537: de tegel Fundament is de buffer; onder een norm van 10 maanden niet gehaald
    const r = await fundamentTegel(page);
    expect(r.v).toMatch(/^€[\d.]+$/);   // invoer: niet gehaald, het tekort tot de norm
    expect(r.kleur).toBe(r.txt); expect(r.kleur).not.toBe(r.amb);
    const sh = await page.evaluate(() => { openGripFundament(); const s = getComputedStyle(document.querySelector('#gripFundamentSheet [data-fundamentvw="buffer"] .row .small')).color; const p = document.createElement('span'); p.style.color = 'var(--amber)'; document.body.appendChild(p); const a = getComputedStyle(p).color; p.remove(); closeSheet(); return { s, a }; });
    expect(sh.s).not.toBe(sh.a);
  });

  /* v537: test n (een terugkerende post een keer in de sheet Fundament) is vervallen: de posten van je reserveringen staan niet meer in
     Fundament; ze staan in de lijst achter Reserveren (openReserveringen) en in het sheet van de regel Dekking. */
});
