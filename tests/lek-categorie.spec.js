/* v362: de lek-regel onder Let op op Grip noemt de CATEGORIE en wat er in die categorie zonder budget
   uitging: "Uit eten & café: €75 zonder budget". Tot v362 stond daar de winkel ("Restaurant Lona: €75
   zonder budget"). De winkel staat nu in de zin eronder en in de sheet. Fixture: deze-maand-stand.js
   (6 oktober, Uit eten zonder budget). */
/* v428: Let op bestaat niet meer; de handelingen staan in Kiezen onder Te kiezen (#gripTeKiezen, met data-letop), dus Grip
   opent hier op Kiezen. Alleen de plek is veranderd. */
const { test, expect } = require('./klok');
const { boot } = require('./deze-maand-stand');

/* v391: EEN SIGNAAL PER REGEL. De categorie staat op een eigen regel (data-letop="lekcat", tik: haar boekingen) en de
   partij op de regel eronder (data-letop="lek", tik: de sheet met het gesprek).
   v395: EEN SIGNAAL PER GELDSTROOM. Restaurant Lona komt vaker terug (kind 'missing-pot') en valt in Uit eten, dus het
   zijn dezelfde boekingen en is het een regel: "<categorie> EUR X zonder budget" met "<partij> komt vaker terug" eronder,
   en een tik (de sheet met potje maken of de categorie wijzigen).
   v398: het bewijs staat in de regel zelf ("Restaurant Lona · 4× in 4 mnd (jul, aug, sep, okt)"), zie grip-eigen-budget. */
/* v428: het feit (naam en bewijs) staat als symptoom onder Signalen op Zien en in de drill in Begrijpen; de handeling staat in
   Kiezen onder Te kiezen met de tik naar dezelfde sheet. regel() leest het feit, zoals de Let op-regel het droeg. */
const regel = (page, soort = 'lek') => page.evaluate((soort) => { go('maand'); const s = gripCyc().sym.find((x) => x.soort === soort);
  if (!s) return null; gripNaarSymptoom(s.id); const d = document.querySelector('#gripSymptoom'); gripKiesTab('kiezen');
  return d ? `${s.naam}\n${s.sub}` : null; }, soort);

test.describe('lek-regel · categorie en bedrag', () => {
  /* v402: Uit eten heeft in 3 van 3 afgeronde maanden uitgaven zonder budget, dus de regel is die van een categorie die er
     vaker is ("<categorie> zonder budget · n van 3 mnd"), met de partij en het bewijs eronder en de tik naar de lek-sheet. */
  test('de regel noemt de categorie, niet de winkel', async ({ page }) => {
    await boot(page);
    const t = await regel(page, 'zonderpot');
    expect(t, 'er is een regel voor de categorie').toBeTruthy();
    expect(await page.evaluate(() => lekSignaal(thisYM(), budgetFlaggedCats(thisYM())).kind)).toBe('missing-pot');   // invoermeting
    expect(t.split('\n')[0]).toBe('Uit eten & café zonder budget · 3 van 3 mnd');
    expect(t.split('\n')[1]).toBe('potje maken · Restaurant Lona · 4× in 4 mnd (jul, aug, sep, okt)');   // v398: het bewijs staat in de regel
    expect(await regel(page, 'lekcat')).toBeNull();   // geen tweede regel over dezelfde boekingen
    expect(await regel(page, 'lek')).toBeNull();
    /* v535b (punt 1): de handeling staat op Zien onder "Kloppen mijn gegevens?", niet op Kiezen */
    expect(await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); const k = document.querySelectorAll('#gripInhoud [data-letop="zonderpot"]').length; openGegevensVragen('alle'); return k ? ['op Kiezen'] : [...document.querySelectorAll('#gegevensSheet [data-gegevenskies^="lo:zonderpot:"]')].map(e => e.getAttribute('onclick')); }))
      .toEqual(["closeSheet();openGripLetOp('lek')"]);
  });
  test('met twee winkels in de categorie is het bedrag de categorie, en de sheet zegt hetzelfde', async ({ page }) => {
    await boot(page, { extraTx: [{ id: 'x1', date: '2026-10-03', amount: -30, name: 'Cafe De Zwaan', desc: 'BEA, BETAALPAS CAFE DE ZWAAN' }] });
    const r = await page.evaluate(() => ({ cat: catOf(TX.find((t) => /ZWAAN/.test(t.desc))), som: Math.round(catSpendMap(thisYM()).uiteten) }));
    expect(r.cat, 'de fixture zet de tweede winkel in Uit eten').toBe('uiteten');
    expect(r.som).toBe(105);
    const t = await regel(page, 'zonderpot');
    expect(t.split('\n')[0]).toBe('Uit eten & café zonder budget · 3 van 3 mnd');   // v402: het bedrag staat in de sheet
    await page.evaluate(() => { go('maand'); openGegevensVragen('alle'); document.querySelector('#gegevensSheet [data-gegevenskies^="lo:zonderpot:"]').click(); });
    const sh = page.locator('#gripLetOpSheet[data-soort="lek"]');
    /* v558c: in gewone woorden, elk feit een keer; de grootste partij eerst */
    await expect(sh).toContainText('Uit eten & café heeft nog geen budget');
    await expect(sh.locator('[data-lekwinkel]')).toHaveText('€105 betaald aan Restaurant Lona en Cafe De Zwaan');
  });
});
