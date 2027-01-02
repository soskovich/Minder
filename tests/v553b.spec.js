/* v553b: beleggingsinleg pauzeren. Stand tests/v553b-stand.js (geconstrueerd). Sabotages: tools/v553b-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v553b-stand'), H = require('./v549-helpers');
const PZ = (tot) => ({ tot, op: '2026-12-26' });
const r2 = (x) => Math.round(x * 100) / 100;
/* de inleg per bezitting in een venster, uit de bron zelf */
const inleg = (page, a, b) => page.evaluate(([a, b]) => Object.fromEntries(rekBelegInleg(a, b, new Set(rekBetaal())).map((x) => [x.id, x.data])), [a, b]);
const zetPauze = (page, p) => page.evaluate((p) => { const a = SET.assets.find((x) => x.id === 'beta'); if (p === null) delete a.pauze; else a.pauze = p; save(); render(); }, p);

test.describe('T1 · de projectie van de Betaalrekening', () => {
  test('gepauzeerd tot en met de volgende maand: alleen de andere telt, de stand is precies die inleg hoger, en daarna telt hij weer', async ({ page }) => {
    await S.boot(page); const zonder = await S.meet(page);
    expect(await inleg(page, '2026-12-27', '2027-01-24')).toEqual({ alfa: ['2026-12-30'], beta: ['2027-01-01'] });
    expect(zonder.totBel).toBe(300);
    await zetPauze(page, PZ('2027-01')); const met = await S.meet(page);
    expect(met.totBel).toBe(100);
    expect(r2(met.totEind - zonder.totEind)).toBe(200);
    expect(await inleg(page, '2026-12-27', '2027-03-31')).toEqual({ alfa: ['2026-12-30', '2027-01-30', '2027-02-28', '2027-03-30'], beta: ['2027-02-01', '2027-03-01'] });
    /* het voorstel voor 25 jan – 23 feb draagt hem weer */
    expect(met.laten).toBe(zonder.laten); expect(met.opzij).toBe(zonder.opzij);
  });
});

test.describe('T2 · elke lezer verschuift met hetzelfde bedrag', () => {
  test('Marge, lagen, salarisverdeling, vakken en betaalplan: EUR 200, ook in de periode erna', async ({ page }) => {
    await S.boot(page); const a = await S.meet(page);
    const eind = (p) => page.evaluate(() => { const B = betaalPlan(), d = (L) => L.dagen[L.dagen.length - 1].betaal; return [d(liqVooruit({})), d(liqVooruit({ plan: { betalingen: B.betalingen } }))]; });
    const e0 = await eind();
    await zetPauze(page, PZ('2027-02')); const b = await S.meet(page), e1 = await eind();
    expect(r2(b.totEind - a.totEind), 'projectie').toBe(200);
    expect(r2(b.marge - a.marge), 'Marge').toBe(200);
    expect(a.lagen - b.lagen, 'laag Groeien in Plan en Grip').toBe(200);
    expect(a.laten - b.laten, 'salarisverdeling: laten staan').toBe(200);
    expect(b.opzij - a.opzij, 'salarisverdeling: opzij').toBe(200);
    expect(a.groei[0][1] - b.groei[0][1], 'inleg op de volgende salarisdag').toBe(200);
    /* v557 (gemigreerd): de projectie telt de inleg voor je salaris op zijn eigen dag (1 jan), dus het eerste vak verschuift met EUR 200 en alles
       vanaf het salaris met twee termijnen: die van 1 jan en die van de periode vanaf 25 jan */
    const totSal = (x) => x.vakken[0][3];
    expect(r2(totSal(b) - totSal(a)), 'het vak tot het salaris').toBe(200);
    expect(r2(b.vakken[1][3] - a.vakken[1][3]), 'het vak na het salaris').toBe(400);
    expect(r2(e1[0] - e0[0]), 'vooruitblik zonder plan').toBe(400);
    expect(r2(e1[1] - e0[1]), 'projectie met het betaalplan').toBe(400);
    /* Vermogensreis: een pauze met een laatste maand verandert je reis tot je pensioen niet */
    expect(b.reis).toEqual(a.reis);
  });
  test('ging er in deze periode al een inleg heen, dan blijft die in het plan staan', async ({ page }) => {
    await S.boot(page);
    await page.evaluate((BET) => { const t = { id: '', date: '2026-12-25', amount: -200, acc: BET, name: 'Belegger Beta', desc: 'SEPA Overboeking Belegger Beta', src: 'csv', typ: '', ref: '', accName: '', refNums: [] }; categorize(t); t.id = 'v553bbeta'; TX.push(t); OVR[t.id] = 'sparen'; SET.bezitKoppel[t.id] = 'beta'; save(); }, S.BET);
    const a = await S.meet(page); await zetPauze(page, { open: true, op: '2026-12-26' }); const b = await S.meet(page);
    expect(b.lagen).toBe(a.lagen); expect(b.marge).toBe(a.marge);
    expect(b.groei[0][1]).toBe(a.groei[0][1] - 200);
  });
});

test.describe('T3 · open, de oude vormen en hervatten', () => {
  for (const [naam, p] of [['open', { open: true, op: '2026-12-26' }], ['true (oude vorm)', true], ['{sinds, perVoor} (v332)', { sinds: '2026-10', perVoor: 200 }]]) test(naam, async ({ page }) => {
    await S.boot(page); const voor = await S.meet(page);
    await zetPauze(page, p); const met = await S.meet(page);
    expect(await inleg(page, '2026-12-27', '2029-12-31')).not.toHaveProperty('beta');
    expect(met.totBel).toBe(100); expect(met.lagen).toBe(100); expect(met.reis).toEqual([['Alfa', 67], ['Beta (pensioen)', 0]]);
    await page.evaluate(() => { openAsset('beta'); });
    await expect(page.locator('[data-apauzetekst]')).toHaveText('Inleg gepauzeerd tot je hem hervat · €200 per maand');
    await page.locator('[data-apauzehervat]').click();
    expect(await page.evaluate(() => SET.assets.find((x) => x.id === 'beta').pauze)).toBeUndefined();
    expect(await S.meet(page)).toEqual(voor);
  });
});

test.describe('T4 · zichtbaar', () => {
  test('Tot je volgende salaris noemt de gepauzeerde inleg zonder bedrag, onder Potjes tot je salaris', async ({ page }) => {
    await S.boot(page, { gamma: true });
    const lees = () => page.evaluate((BET) => { openTotSalaris(BET); const q = (s) => document.querySelector('#totSalaris ' + s), r = q('[data-totbelpauze]'), k = q('[data-totpotkop]'); return { tekst: r && r.innerText.trim(), onder: r && !!(k.compareDocumentPosition(r) & 4), bel: q('[data-totbel]') && q('[data-totbel]').getAttribute('data-totbel') }; }, S.BET);
    expect(await lees()).toEqual({ tekst: null, onder: null, bel: '35000' });
    await page.evaluate((p) => { for (const id of ['beta', 'gamma']) SET.assets.find((x) => x.id === id).pauze = p; save(); }, PZ('2027-02'));
    expect(await lees()).toEqual({ tekst: 'Beleggen · gepauzeerd (Beta (pensioen), Gamma)', onder: true, bel: '10000' });
    await page.evaluate(() => { SET.assets.find((x) => x.id === 'alfa').pauze = true; save(); });
    expect(await lees()).toEqual({ tekst: 'Beleggen · gepauzeerd (Alfa, Beta (pensioen), Gamma)', onder: true, bel: null });
    /* een pauze die ophoudt voor de termijn (1 jan) geeft geen regel */
    await page.evaluate((p) => { SET.assets = SET.assets.filter((x) => x.id === 'beta'); SET.assets[0].pauze = p; save(); }, PZ('2026-12'));
    expect((await lees()).tekst).toBe(null);
  });
  test('de bezitting, Vermogen, Plan, Grip en Kan ik dit betalen zeggen dat hij gepauzeerd is', async ({ page }) => {
    await S.boot(page, { pauze: PZ('2027-02') });
    const r = await page.evaluate(() => { const uit = {}, T = () => document.getElementById('sheet').innerText.replace(/\s+/g, ' ');
      openAsset('beta'); uit.bezit = document.querySelector('[data-apauzetekst]').innerText; uit.per = document.getElementById('aPer').value;
      openGroeien(); uit.groeien = T(); openGripLagen(); uit.lagen = document.querySelector('[data-lagengroeien="beta"]').innerText.replace(/\s+/g, ' ');
      openKanIkBetalen(); uit.cel = document.querySelector('[data-liqraster]').innerText; closeSheet(); go('vermogen'); SET.openBez = true; renderVermogen(); uit.vermogen = document.querySelector('[data-bezitpauze="beta"]').textContent; go('vooruit'); uit.plan = document.getElementById('s-vooruit').textContent; return uit; });
    expect(r.bezit).toBe('Inleg gepauzeerd tot en met feb 2027 · €200 per maand'); expect(r.per).toBe('200');
    expect(r.groeien).toContain('inleg €200 · gepauzeerd tot en met feb 2027');
    expect(r.lagen).toContain('gepauzeerd t/m feb 2027');
    expect(r.vermogen).toBe('Inleg gepauzeerd tot en met feb 2027');
    expect(r.plan).toContain('Inleg per periode€100Inleg vanaf maart 2027€300'); expect(r.plan).toContain('inleg gepauzeerd');
  });
});

test.describe('a · de keuze in de bezitting', () => {
  test('niets voorgekozen; de maand is verplicht; de vorm in de opslag; andere velden blijven staan; opslaan houdt de pauze', async ({ page }) => {
    await S.boot(page); await page.evaluate(() => openAsset('beta'));
    await expect(page.locator('[data-apauzekeuze]')).toHaveText(['tot en met een maand', 'tot ik hem hervat']);
    await expect(page.locator('[data-apauzekeuze].on')).toHaveCount(0); await expect(page.locator('[data-apauzezet]')).toHaveCount(0);
    await page.fill('#aNaam', 'Beta anders');
    await page.locator('[data-apauzekeuze="tot"]').click();
    await expect(page.locator('[data-apauzezet]')).toBeDisabled(); await expect(page.locator('[data-apauzereden]')).toHaveText('Kies de laatste maand van de pauze.');
    await page.fill('#aPauzeTot', '2026-11'); await expect(page.locator('[data-apauzezet]')).toBeDisabled(); await expect(page.locator('[data-apauzereden]')).toHaveText('Kies dec 2026 of later.');
    await page.evaluate(() => inlegPauzeZet('beta')); expect(await page.evaluate(() => SET.assets.find((x) => x.id === 'beta').pauze)).toBeUndefined();
    await page.fill('#aPauzeTot', '2027-02'); await page.locator('[data-apauzezet]').click();
    expect(await page.evaluate(() => SET.assets.find((x) => x.id === 'beta').pauze)).toEqual({ tot: '2027-02', op: '2026-12-26' });
    expect(await page.inputValue('#aNaam')).toBe('Beta anders');
    await page.evaluate(() => saveAsset('beta'));
    expect(await page.evaluate(() => { const a = SET.assets.find((x) => x.id === 'beta'); return [a.naam, a.per, a.pauze]; })).toEqual(['Beta anders', 200, { tot: '2027-02', op: '2026-12-26' }]);
    await page.evaluate(() => openAsset('alfa')); await expect(page.locator('[data-apauzekeuze].on')).toHaveCount(0);
    await page.locator('[data-apauzekeuze="open"]').click(); await page.locator('[data-apauzezet]').click();
    expect(await page.evaluate(() => SET.assets.find((x) => x.id === 'alfa').pauze)).toEqual({ open: true, op: '2026-12-26' });
  });
  test('zonder inleg geen keuze', async ({ page }) => {
    await S.boot(page); await page.evaluate(() => { SET.assets.push({ id: 'huis', naam: 'Huis', waarde: 10, grow: true, rend: 0 }); save(); openAsset('huis'); });
    await expect(page.locator('#aNaam')).toHaveValue('Huis'); await expect(page.locator('#aPauzeBlok')).toHaveCount(0);
  });
});

test.describe('T5 · de maand na een pauze', () => {
  const items = (page) => page.evaluate(() => gripZienOpvaltItems(gripCyc()).filter((x) => x.soort === 'inlegweer').map((x) => x.naam));
  for (const [dag, n] of [['2027-01-20', 0], ['2027-02-03', 1], ['2027-03-03', 0], ['2027-04-10', 0]]) test(`${dag}: ${n} melding`, async ({ page }) => {
    await S.boot(page, { dag, pauze: { tot: '2027-01', op: '2026-12-26' } });
    expect(await items(page)).toEqual(n ? ['Inleg Beta (pensioen) €200 loopt weer vanaf februari'] : []);
  });
  test('een open pauze geeft er geen; Klopt haalt hem weg (en is ongedaan te maken); Langer pauzeren vraagt een nieuwe maand', async ({ page }) => {
    await S.boot(page, { dag: '2027-02-03', pauze: { tot: '2027-01', op: '2026-12-26' } });
    await page.evaluate(() => { go('maand'); }); const rij = page.locator('[data-opvaltsoort="inlegweer"]'); await expect(rij).toHaveCount(1);
    await page.evaluate(() => openInlegWeer('beta')); await expect(page.locator('[data-inlegweerkeuze]')).toHaveCount(2);
    await page.locator('[data-inlegweerkeuze="klopt"]').click(); await expect(rij).toHaveCount(0);
    expect(await items(page)).toEqual([]);
    await page.evaluate(() => keuzeOngedaan()); expect(await items(page)).toHaveLength(1);
    await page.evaluate(() => openInlegWeer('beta')); await page.locator('[data-inlegweerkeuze="langer"]').click();
    await expect(page.locator('[data-apauzekeuze="tot"]')).toHaveClass(/on/); await expect(page.locator('#aPauzeTot')).toHaveValue('');
    await page.fill('#aPauzeTot', '2027-04'); await page.locator('[data-apauzezet]').click();
    expect(await items(page)).toEqual([]); await expect(rij).toHaveCount(0);
    expect(await inleg(page, '2027-02-04', '2027-05-31')).toMatchObject({ beta: ['2027-05-01'] });
    await zetPauze(page, { open: true, op: '2027-01-05' }); expect(await items(page)).toEqual([]);
  });
});

test.describe('T6 · na het pauzeren staat overal het nieuwe getal, zonder herladen', () => {
  const lees = (page) => page.evaluate((BET) => { const uit = {}; closeSheet();
    for (const s of ['dash', 'ins', 'vooruit', 'maand']) { go(s); uit[s] = document.getElementById('s-' + s).innerText; }
    openTotSalaris(BET); uit.tot = document.getElementById('sheet').innerText; openMarge(); uit.marge = document.getElementById('sheet').innerText; openKanIkBetalen(); uit.betalen = document.getElementById('sheet').innerText; closeSheet(); return uit; }, S.BET);
  test('gelijk aan dezelfde stand met lege caches, en anders dan ervoor', async ({ page }) => {
    await S.boot(page); const voor = await lees(page);
    const gen = await page.evaluate(() => { openAsset('beta'); return _dataGen; });
    await page.locator('[data-apauzekeuze="open"]').click(); await page.locator('[data-apauzezet]').click();
    expect(await page.evaluate(() => _dataGen)).toBeGreaterThan(gen);
    const direct = await lees(page);
    /* dezelfde stand met alle caches leeg (de fixture zet zijn eigen opslag terug bij een herstart) */
    await page.evaluate(() => { closeSheet(); _dataGen += 1000; _bk = null; runMemoVergeten(); for (const k in TEKEN) _vuil.add(k); });
    const koud = await lees(page);
    for (const k of ['maand', 'vooruit', 'tot', 'marge', 'betalen']) expect(voor[k] === koud[k], k + ' verandert niet, dus de test zegt niets').toBe(false);
    for (const k in koud) expect(direct[k], k).toBe(koud[k]);
  });
  test('de leesfunctie rekent binnen een datastand een keer per bezitting en maand', async ({ page }) => {
    await S.boot(page, { pauze: PZ('2027-02') });
    const n = await page.evaluate((BET) => { let n = 0; const f = inlegPauzeStand; save(); rekenIn(); try { inlegGepauzeerd(SET.assets[1], '2027-01'); window.inlegPauzeStand = (a) => { n++; return f(a); }; for (let i = 0; i < 5; i++) inlegGepauzeerd(SET.assets[1], '2027-01'); } finally { rekenUit(); window.inlegPauzeStand = f; } return n; }, S.BET);
    expect(n).toBe(0);
  });
});

test.describe('pasvorm', () => {
  for (const w of [360, 390]) test(`de bezitting en de projectie op ${w} x 844`, async ({ page }) => {
    await S.boot(page, { w, gamma: true });
    const ok = async (wat) => { const m = await page.evaluate(() => { const s = document.getElementById('sheet'), R = s.getBoundingClientRect(); return { over: s.scrollWidth - s.clientWidth, onder: Math.round(R.bottom) - innerHeight, uit: [...s.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.right > R.right + 0.5)) return false; for (let p = e.parentElement; p && p !== s; p = p.parentElement) if (getComputedStyle(p).overflowX === 'hidden') return false; /* afgekapt met een ellipsis */ return true; }).length }; });
      expect(m, wat).toEqual({ over: 0, onder: 0, uit: 0 }); expect(await H.breuken(page, 'sheet'), wat).toEqual([]); };
    await page.evaluate(() => openAsset('beta')); await page.waitForTimeout(400); await ok('open');
    await page.locator('[data-apauzekeuze="tot"]').click(); await ok('met maandkeuze');
    expect(await page.evaluate(() => document.querySelector('[data-apauzezet]').getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await page.fill('#aPauzeTot', '2027-02'); await page.locator('[data-apauzezet]').click(); await ok('gepauzeerd');
    await page.evaluate(() => { for (const a of SET.assets) a.pauze = { tot: '2027-02', op: '2026-12-26' }; save(); });
    for (const f of ['openTotSalaris(' + JSON.stringify(S.BET) + ')', 'openKanIkBetalen()', 'openGroeien()', 'openGripLagen()']) { await page.evaluate((f) => (0, eval)(f), f); await ok(f); }
  });
  /* tot v555 paste deze stand ook zonder de melding niet (een verwachte vaste last en twee salariskaarten); sinds v555 past hij, met en zonder */
  test('met de melding past Grip nog, ook naast twee andere meldingen', async ({ page }) => {
    await S.boot(page, { dag: '2027-01-15' }); await H.naar(page, 'maand'); const a = await H.pas(page, 'maand');
    /* v555: een melding is een zichtbare rij of telt in "nog N"; Grip wordt eerst krapper (zien-mini) voordat dat nodig is */
    expect(await page.locator('#gripOpvalt').getAttribute('data-opvaltn'), 'zonder de melding staan er al twee').toBe('2');
    await zetPauze(page, PZ('2026-12')); await H.naar(page, 'maand'); const b = await H.pas(page, 'maand');
    await expect(page.locator('#gripOpvalt [data-opvaltsoort="inlegweer"]').first()).toBeVisible();
    expect(a.bodem).toBeLessThanOrEqual(a.grens); expect(b.bodem, 'met de melding past Grip nog').toBeLessThanOrEqual(b.grens); expect(b.scrollH).toBeLessThanOrEqual(b.clientH); expect(await H.breuken(page, 'maand')).toEqual([]);
  });
});
