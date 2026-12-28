/* v551 deel 2, ronde 4: (1) een rij onder Open op Kiezen heeft hooguit twee regels, de titel en EEN subregel; de oorzaak staat na een tik (en in
   de title van de subregel), en een bedrag staat EEN keer in de rij. Gemeten door de gebruiker op 11 dec_1, klok 22 dec: de rij van Vices had
   vier regels (reden, "open sinds", oorzaak) en "€96 erboven" twee keer. Stand: tests/grip-kring-stand.js draagt dezelfde vorm (Uit eten & café,
   "€67 erboven", met een oorzaak en een stap die open ligt). (2) "Je gedrag daarna" zegt zonder categorie en bedrag "geen open gedragskeuze" en
   staat er niet als er niets in zit. Stand: tests/v536-stand.js (GECONSTRUEERD). */
const { test, expect } = require('./klok');
const K = require('./grip-kring-stand');
const S = require('./v536-stand');

const OPEN = () => [...document.querySelectorAll('#gripKiesOpen [data-kiesopen]')].map((e) => { const row = e.querySelector('[data-kies] > .row, .row[data-kies], summary') || e;
  const sub = row.querySelector('[data-kiessub]');
  return { k: e.getAttribute('data-kiesopen'), h: row.getBoundingClientRect().height, regels: [...row.querySelectorAll('span[style*="flex:1"] > *')].filter((c) => c.getBoundingClientRect().height > 0).length,
    eur: (row.textContent.match(/€\s?[\d.]+/g) || []), tekst: row.textContent, titel: sub ? sub.getAttribute('title') : '', ligt: !!row.querySelector('[data-stapligt]') }; });

for (const w of [360, 390]) {
  test(`G1 (${w}px). geen rij onder Open is hoger dan twee regels, en geen bedrag staat twee keer in een rij`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 844 });
    await K.boot(page);
    await page.evaluate(() => { go('maand'); const pid = ((gripCyc().kies.find((x) => x.bron === 'patroon') || {}).p || {}).id;
      SET.gripStapSinds = SET.gripStapSinds || {}; SET.gripStapSinds['2026-10'] = Object.assign({}, SET.gripStapSinds['2026-10'], { [pid]: '2026-10-02' }); save(); vakZet('kiesopennog', true); gripKiesTab('kiezen'); });
    const kies = await page.evaluate(() => gripCyc().kies.find((x) => x.bron === 'patroon'));
    expect(kies.oorzaak, 'invoer: het patroon draagt een oorzaak').toBeTruthy();
    expect(kies.reden, 'invoer: het bedrag staat ook in de reden').toContain(kies.bedrag);
    const R = await page.evaluate(OPEN);
    expect(R.length).toBeGreaterThan(1);
    const pat = R.find((x) => x.ligt); expect(pat, 'invoer: de rij met "open sinds"').toBeTruthy();
    expect(pat.tekst).toContain('open sinds 2 okt'); expect(pat.tekst).not.toContain('oorzaak:');
    expect(pat.titel).toContain('oorzaak: verdeling');   // de oorzaak is niet weg: na een tik, en in de title
    for (const x of R) {
      expect(x.regels, `${x.k}: ${x.tekst}`).toBeLessThanOrEqual(2);
      expect(x.h, `${x.k}: ${x.tekst}`).toBeLessThanOrEqual(58);
      expect(new Set(x.eur).size, `${x.k}: ${x.tekst}`).toBe(x.eur.length);
    }
  });
}

test('G2. Je gedrag daarna: met een gedragskeuze de categorie, zonder "geen open gedragskeuze", leeg geen regel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  /* v558 (gemigreerd): Je gedrag daarna staat in Terugblik (Eerdere keuzes) en niet meer op Kiezen */
  const lees = () => page.evaluate(() => { go('maand'); window._gripTab = 'kiezen'; renderMaand(); if (document.querySelector('#gripGedrag')) throw new Error('v558: Je gedrag daarna staat niet op Kiezen'); window._gripTab = 'terugblik'; renderMaand(); const e = document.querySelector('[data-terugeerder] #gripGedrag'), g = e && e.querySelector('[data-gedrag]');
    return { regel: e ? (g ? g.textContent.replace(/\s+/g, ' ').trim() : '') : null, bijstel: !!(e && e.querySelector('[data-bijstel]')), n: (gripCyc().gedrag || []).length, alles: document.getElementById('s-maand').textContent }; });
  await S.boot(page, { dag: '2026-12-07', mis: true });
  let r = await lees(); expect(r.n, 'invoer: er is een gedragskeuze').toBeGreaterThan(0);
  expect(r.regel).toMatch(/^Uit eten & café · \+€\d+ .*· oorzaak: /);
  await S.boot(page, { dag: '2026-12-22', kas: true, mis: true });
  r = await lees(); expect(r.n, 'invoer: geen gedragskeuze, wel inhoud (bijstelmoment of wacht)').toBe(0);
  expect(r.regel, 'geen gedragskeuze, wel de kaart').toBe(''); expect(r.bijstel).toBe(true);
  await S.boot(page, { dag: '2026-12-07' });
  r = await lees(); expect(r.n).toBe(0); expect(r.regel).toBeNull();
  expect(r.alles).not.toContain('een keuze over je gedrag');
});
