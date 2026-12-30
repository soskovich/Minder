/* v562 · een vaste last die over zijn datum is maar niet betaald, blijft meetellen, en "Tot je volgende salaris" en rekLaagstePerRek() geven een
 * getal. Stand tests/v562-stand.js (GECONSTRUEERD). Sabotages: tools/v562-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v562-stand');
const { BET, HUUR, SALDO, X } = S;

test.describe('T1 · over zijn datum en niet betaald: hij blijft staan', () => {
  test('X, X+1 en X+3 geven dezelfde stand als X-1, en de rij zegt "nog niet afgeschreven"', async ({ page }) => {
    await S.boot(page, '2026-12-28'); const voor = await S.lees(page);
    expect(voor.huur).toEqual([[X, HUUR, false]]);
    /* nagerekend: 2.700 − 164 − 66 − 1.620 − 160 − 537 */
    expect(voor.eind).toBeCloseTo(SALDO - 164 - 66 - HUUR - 160 - 537, 2);
    for (const dag of [X, '2026-12-30', '2027-01-01']) { await S.boot(page, dag); const na = await S.lees(page);
      expect(na.huur, dag).toEqual([[X, HUUR, true]]); expect(na.eind, dag).toBeCloseTo(voor.eind, 2); expect(na.laagst, dag).toBeCloseTo(voor.laagst, 2); }
  });
  test('de late posten staan bovenaan op volgorde van hun datum, met het saldo erna vanaf nu', async ({ page }) => {
    await S.boot(page, '2026-12-30'); const r = await S.lees(page);
    expect(r.rij).toEqual([['Zorgpolis Voorbeeld', '2026-12-27', 164, 2536, true], ['Regeling Voorbeeld', '2026-12-27', 66, 2470, true], ['Huur Voorbeeld', X, HUUR, 850, true], ['Dela Uitvaartverzekering', '2026-12-30', 160, 690, true], ['Hiltermann Lease', '2027-01-12', 537, 153, false]]);
    expect(r.eersteTekst).toContain('verwacht 27 dec · nog niet afgeschreven'); expect(r.laatN).toBe(4);
  });
  test('een tik op een late post geeft de keuzes, ook voor de drempel van "nog niet gezien"; Komt later verschuift hem', async ({ page }) => {
    await S.boot(page, '2026-12-30');
    await page.evaluate((BET) => { openTotSalaris(BET); document.querySelector('[data-totlaatpost^="DELA"]').click(); }, BET);
    await expect(page.locator('#nietGezien')).toContainText('Dela Uitvaartverzekering'); await expect(page.locator('#nietGezien [data-ngkeuze]')).toHaveCount(3);
    await page.evaluate(() => { window._ng.stap = 'later'; renderNietGezien(); document.querySelector('[data-nglaterdatum]').value = '2027-01-10'; nietGezienLater(); });
    const r = await S.lees(page); expect(r.rij.filter((x) => /Dela/.test(x[0]))).toEqual([['Dela Uitvaartverzekering', '2027-01-10', 160, 690, false]]); expect(r.eind).toBeCloseTo(153, 2);
  });
  test('een post van vlak voor de periode verdwijnt niet op de eerste dag van de nieuwe periode, en telt niet in de vaste lasten van die periode', async ({ page }) => {
    const zet = () => page.evaluate(() => { SET.vastVerwacht[0].eerste = '2026-12-22'; SET.vastVerwacht[0].laatste = '2026-12-22'; save(); runMemoVergeten(); window._rekV = null; });
    await S.boot(page, '2026-12-25'); await zet(); const r = await S.lees(page);
    expect(r.huur).toEqual([['2026-12-22', HUUR, true]]); expect(r.laagst).toBeCloseTo(r.rek, 2);
    expect(await page.evaluate(() => maandVooruit().vastNogLijst.some((x) => /Huur Voorbeeld/.test(x.naam)))).toBe(false);
  });
});

test.describe('T2 · hij komt binnen: een keer', () => {
  const samen = SALDO - 164 - 66 - HUUR - 160 - 537;
  for (const [naam, o, dag] of [['de verwachte post op X+2, terwijl Minder nog vraagt of dit hem is', { betaald: '2026-12-31' }, '2026-12-31'], ['de verwachte post in de volgende maand (X+4)', { betaald: '2027-01-02' }, '2027-01-02'], ['een herkende incasso een dag te laat', { dela: '2026-12-31' }, '2026-12-31']])
    test(naam, async ({ page }) => {
      await S.boot(page, dag, o); const r = await S.lees(page), n = o.dela ? /Dela/ : /Huur Voorbeeld/;
      expect(r.rij.filter((x) => n.test(x[0]))).toEqual([]); expect(r.eind).toBeCloseTo(samen, 2); expect(r.rek).toBeCloseTo(r.laagst, 2);
    });
  test('na Ja op de vraag is de termijn van 29 dec betaald en die van 29 jan niet; na Nee staat hij er weer', async ({ page }) => {
    await S.boot(page, '2027-01-02', { betaald: '2027-01-02' });
    const r = await page.evaluate(() => { const x = () => vvLijst()[0], t = vvKandidaat(x()), u = { t: t && t.date, voor: [vvBetaald(x(), '2026-12-29'), vvBetaald(x(), '2027-01-29')] };
      x().nee = [t.id]; save(); u.nee = vvBetaald(x(), '2026-12-29'); x().nee = []; save(); vvKoppel('v562', t.id, true); u.ja = [vvBetaald(x(), '2026-12-29'), vvBetaald(x(), '2027-01-29')]; return u; });
    expect(r).toEqual({ t: '2027-01-02', voor: [true, false], nee: false, ja: [true, false] });
  });
});

test.describe('T3 · een getal', () => {
  for (const dag of ['2026-12-28', '2026-12-30', '2027-01-02']) test('elke betaalrekening op ' + dag + ', met reserveringen en een betaalplan', async ({ page }) => {
    await S.boot(page, dag, { res: 1 });
    const r = await page.evaluate(() => rekLaagstePerRek().map((x) => { const D = totSalarisData(x.acc); return [x.naam, D.laagst, x.laagst, D.laagstDag === x.dag, D.nul === x.nul, D.saldoExact - D.vastExact - D.potExact - D.kasExact - D.belExact - D.overExact + D.planExact - D.eindExact, D.potDelen.length ? D.potDelen.reduce((a, p) => a + p.periode, 0) + D.potRest - D.potExact : 0]; }));
    expect(r.length).toBeGreaterThan(2); expect(r.some((x) => x[1] < 0), 'invoer: een rekening onder nul').toBe(true);
    for (const x of r) { expect(Math.abs(x[1] - x[2]), x[0]).toBeLessThan(1); expect([x[3], x[4]], x[0]).toEqual([true, true]); expect(Math.abs(x[5]), x[0] + ' telt op').toBeLessThan(0.01); expect(Math.abs(x[6]), x[0] + ' potjes').toBeLessThan(0.01); }
  });
  test('je keuze "komt niet meer" bij een potje geldt in allebei', async ({ page }) => {
    await S.boot(page, '2026-12-30');
    const r = await page.evaluate(() => { const rek = rekLaagstePerRek().map((x) => totSalarisData(x.acc)).find((D) => D.potDelen.some((p) => p.periode > 5)), p = rek.potDelen.filter((x) => x.periode > 5)[0], w = p.periode, e = rek.eindExact;
      SET.totPotKeuze = { [p.k]: { keuze: 'komtniet', periode: salPeriode().cur.start } }; save(); runMemoVergeten(); window._rekV = null; const D = totSalarisData(rek.acc);
      return { w, meer: D.eindExact - e, nu: D.potDelen.find((x) => x.k === p.k).periode, zelfde: Math.abs(D.laagst - rekLaagstePerRek().find((x) => x.acc === rek.acc).laagst) }; });
    expect(r.nu).toBe(0); expect(Math.abs(r.meer - r.w)).toBeLessThan(0.5); expect(r.zelfde).toBeLessThan(1);
  });
});

test.describe('T4 · na zijn speling', () => {
  test('een verlopen post telt niet meer en staat er als vraag; een verwachte vaste last blijft tellen tot je antwoordt', async ({ page }) => {
    await S.boot(page, '2027-01-03'); expect((await S.lees(page)).rij.map((x) => x[0])).toContain('Zorgpolis Voorbeeld');
    await S.boot(page, '2027-01-05'); const r = await S.lees(page);
    expect(r.rij.map((x) => x[0])).toEqual(['Huur Voorbeeld', 'Dela Uitvaartverzekering', 'Hiltermann Lease']);
    expect(r.weg).toEqual(['Zorgpolis Voorbeeld · verwacht 27 dec 2026 · komt niet meer? ›', 'Regeling Voorbeeld · verwacht 27 dec 2026 · komt niet meer? ›']);
    await page.evaluate((BET) => { openTotSalaris(BET); document.querySelector('[data-totvastweg]').click(); }, BET); await expect(page.locator('#postStatusSheet')).toHaveCount(1);
  });
  test('een post die jij op gestopt zette valt eruit, zonder vraag', async ({ page }) => {
    await S.boot(page, '2026-12-30'); await page.evaluate(() => { postZet('ZORGPOLIS VOORBEELD', 'gestopt'); closeSheet(); });
    const r = await S.lees(page); expect(r.rij.some((x) => /Zorgpolis/.test(x[0]))).toBe(false); expect(r.weg).toEqual([]); expect(r.eind).toBeCloseTo(153 + 164, 2);
  });
});

test('T5 · 360 en 390 px: de sheet loopt niet over', async ({ page }) => {
  for (const w of [360, 390]) { await S.boot(page, '2026-12-30', { res: 1 }); await page.setViewportSize({ width: w, height: 844 });
    expect(await page.evaluate((BET) => { openTotSalaris(BET); const e = document.getElementById('totSalaris'); return e.scrollWidth - e.clientWidth; }, BET)).toBeLessThanOrEqual(0); }
});
