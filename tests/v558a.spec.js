/* v558a: HET SALARISKAARTJE LEEST DE AFSPRAAK VAN ZIJN EIGEN SALARIS, DE BASIS VAN EEN INLEG IS JE AUTOMATISCHE OVERBOEKING, EN HET VELD VAN DE
   WEEKMETING IS TE GEBRUIKEN. Stand tests/v558a-stand.js (GECONSTRUEERD). Sabotages: tools/v558a-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v558a-stand');
const V536 = require('./v536-stand');
const { pinDatum } = require('./vaste-dag');
const { AL, JAN, MAIN, BET, LEEF, RES } = S;
const plat = (t) => String(t || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
const kaart = (page) => page.evaluate(() => { go('maand'); render(); const k = document.querySelector('#s-maand [data-salvmelding]'); if (!k) return { er: false, kop: /Salaris binnen/.test(document.getElementById('s-maand').textContent) };
  return { er: true, kop: true, rij: Object.fromEntries([...k.querySelectorAll('[data-salvbinnen]')].map((e) => [e.dataset.salvbinnen, [+e.dataset.binnen, +e.dataset.afspraak]])) }; });

test.describe('T1 · a: het kaartje leest de afspraak van zijn eigen salaris', () => {
  test('22 dec, zonder januari-afspraak: het kaartje met de afspraak van dit salaris', async ({ page }) => {
    await S.boot(page, '2026-12-22', { bevestigd: false }); const k = await kaart(page);
    expect(k.er).toBe(true); expect(k.rij[BET]).toEqual([AL.bet, AL.bet]); expect(k.rij[LEEF]).toEqual([AL.leef, AL.leef]); expect(k.rij.__opzij).toEqual([AL.spaar, AL.spaar]);
  });
  test('29 dec: de verdeling voor januari vastleggen haalt het kaartje niet terug', async ({ page }) => {
    await S.boot(page, '2026-12-29'); expect((await kaart(page)).kop, 'voor het vastleggen').toBe(false);
    for (const keer of [1, 2]) {   // een tweede keer vastleggen mag de afspraak van december ook niet verdringen
      const r = await page.evaluate(() => { openSalVerdeling('salverdeling'); const b = document.querySelector('#sheet [data-salvakkoord]'), uit = b.disabled; b.click(); return { uit, ym: SET.salVerdeling.salYM }; });
      expect(r, 'de invoer: vastgelegd voor januari').toEqual({ uit: false, ym: '2027-01' });
      expect((await kaart(page)).kop, `na keer ${keer}`).toBe(false);
      const n = await page.evaluate(() => ({ dec: salAfspraakVan('2026-12'), jan: salAfspraakVan('2027-01').op, nog: overboekVerwacht().map((o) => [o.naar, o.bedrag, o.nog]) }));
      expect(n.dec.rek[BET]).toBe(AL.bet); expect(n.dec.reserveringen).toBe(AL.res); expect(n.jan).toBe('2026-12-29');
      expect(n.nog.find((x) => x[0] === BET)).toEqual([BET, AL.bet, 0]);
    }
  });
  test('29 dec, een januari-afspraak van voor v558a: geen kaartje, en niets verwacht uit januari', async ({ page }) => {
    await S.boot(page, '2026-12-29', { januari: 'los' }); expect((await kaart(page)).kop).toBe(false);
    expect(await page.evaluate(() => overboekVerwacht().reduce((a, o) => a + o.nog, 0))).toBe(0);
  });
  test('staat er voor dit salaris nog iets open, dan noemt het kaartje de afspraak van december en niet die van januari', async ({ page }) => {
    await S.boot(page, '2026-12-29', { januari: 'los', deels: true }); const k = await kaart(page);
    expect(k.er).toBe(true); expect(k.rij[BET]).toEqual([0, AL.bet]); expect(k.rij[BET][1]).not.toBe(JAN.bet); expect(k.rij[LEEF][1]).toBe(AL.leef); expect(k.rij.__opzij[1]).toBe(AL.spaar);
  });
  test('alleen een latere afspraak bekend: geen kaartje', async ({ page }) => {
    await S.boot(page, '2026-12-29', { januari: 'los', deels: true }); await page.evaluate(() => { delete SET.salVerdeling.vorige; delete SET.salVerdelingOud; }); await S.vers(page);
    expect((await kaart(page)).er).toBe(false); expect(await page.evaluate(() => salAfspraakVan('2026-12'))).toBeNull();
  });
  test('ongedaan maken zet de afspraak van december terug', async ({ page }) => {
    await S.boot(page, '2026-12-29'); const voor = await page.evaluate(() => JSON.stringify([SET.salVerdeling, SET.salVerdelingOud || null]));
    await page.evaluate(() => { openSalVerdeling('salverdeling'); document.querySelector('#sheet [data-salvakkoord]').click(); keuzeOngedaan(); });
    expect(await page.evaluate(() => JSON.stringify([SET.salVerdeling, SET.salVerdelingOud || null]))).toBe(voor);
  });
});

test.describe('T2 · b: de basis van een inleg is je automatische overboeking', () => {
  const lees = (page) => page.evaluate(() => { const A = overboekActiesOpen()[0]; return { basis: SET.planInleg.res.basis, bron: SET.planInleg.res.basisBron, totaal: SET.overboekActie.res.totaal, van: SET.overboekActie.res.van, tekst: A ? overboekActieTekst(A) : '', gemeld: gripCyclus().kiesAlle.some((x) => x.id === 'actie:res') }; });
  const boek = (page, d, a) => page.evaluate(({ d, a, MAIN, RES }) => { for (const [acc, s] of [[MAIN, -1], [RES, 1]]) { const t = { id: '', date: d, amount: s * a, acc, name: 'Income Sorter', desc: 'OVERBOEKING ' + d + ' ' + a, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'intern'; TX.push(t); }
    save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._gripCyc = null; }, { d, a, MAIN, RES });
  test('EUR 309 loopt al: van 309 naar 407, en de melding gaat pas weg bij 407', async ({ page }) => {
    await S.boot(page, '2026-12-25', { sorter: 1 }); expect(await page.evaluate(() => inlegGemeten('res', '2026-11')), 'de invoer: in november ging er niets heen').toBe(0);
    await page.evaluate(() => { planInlegVoeg('res', 98, 'belasting'); save(); });
    const r = await lees(page); expect(r).toMatchObject({ basis: 309, bron: 'auto', totaal: 407, van: 309, gemeld: true });
    expect(r.tekst).toBe('Verhoog je automatische overboeking naar Reserveringen van €309 naar €407');
    await boek(page, '2026-12-25', 309); expect((await lees(page)).gemeld, 'na nog eens 309').toBe(true);
    await boek(page, '2026-12-25', 406); expect((await lees(page)).gemeld, '406 is te weinig').toBe(true);
    await boek(page, '2026-12-25', 407); const na = await lees(page); expect(na.gemeld).toBe(false); expect(na.basis, 'de basis schuift niet mee met je verhoging').toBe(309);
  });
  test('zonder automatische overboeking: de basis is wat er vorige maand heen ging', async ({ page }) => {
    await S.boot(page, '2026-12-28', { sorter: 0 }); await boek(page, '2026-11-12', 120);
    await page.evaluate(() => { planInlegVoeg('res', 98); save(); });
    const r = await lees(page); expect(r).toMatchObject({ basis: 120, bron: 'gemeten', totaal: 218 }); expect(r.van).toBeUndefined(); expect(r.tekst).toBe('Verhoog je automatische overboeking naar Reserveringen naar €218');
  });
  test('een inleg van voor v558a wordt bij het laden een keer opnieuw berekend, met de overboeking van toen', async ({ page: oud, context }) => {
    let page = oud;
    await S.boot(page, '2026-12-29', { sorter: 1 });
    await page.evaluate(() => { SET.planInleg = { res: { bedrag: 98, vanaf: '2026-12', op: '2026-12-25', basis: 0, van: ['belasting'] } }; SET.overboekActie = { res: { rekening: 'Reserveringen', totaal: 98, op: '2026-12-25' } }; save(); });
    const url = page.url(); await page.waitForTimeout(100);
    page = await context.newPage(); await pinDatum(page, '2026-12-29'); await page.goto(url);   // een tweede venster op dezelfde opslag: de stand zaait bij herladen zijn eigen begin opnieuw
    await page.waitForFunction(() => typeof SET !== 'undefined' && SET.planInleg && SET.planInleg.res && SET.planInleg.res.basisBron);
    const r = await lees(page); expect(r).toMatchObject({ basis: 309, bron: 'auto', totaal: 407, van: 309, gemeld: true });
    expect(await page.evaluate(() => [SET.overboekActie.res.op, inlegBasisMigreer(), JSON.parse(localStorage.getItem('minder_set')).planInleg.res.basis])).toEqual(['2026-12-25', false, 309]);
  });
  test('na je verhoging, een salaris later, blijft het doel 407: de basis ligt vast bij het kiezen', async ({ page }) => {
    await S.boot(page, '2026-12-25', { sorter: 1 }); await page.evaluate(() => { planInlegVoeg('res', 98); save(); });
    await pinDatum(page, '2027-01-26'); await page.evaluate((MAIN) => { const t = { id: '', date: '2027-01-25', amount: 6000, acc: MAIN, name: 'Werkgever', desc: 'SALARIS LOON', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); }, MAIN); await boek(page, '2027-01-25', 407);
    expect(await page.evaluate(() => [vandaagYMD(), inlegAuto('res').bedrag, inlegBasis('res'), inlegTotaal('res')]), 'de invoer: er loopt nu 407').toEqual(['2027-01-26', 407, 309, 407]);
    expect((await lees(page)).gemeld).toBe(false);
  });
  test('meer overboekingen na je salaris: de automatische wint van een grotere losse', async ({ page }) => {
    await S.boot(page, '2026-12-25', { sorter: 1 }); await boek(page, '2026-12-21', 500); await page.evaluate(() => { for (const t of TX) if (Math.abs(t.amount) === 500 && String(t.date).startsWith('2026-12-21')) t.name = 'Eigen overboeking'; save(); });
    expect(await page.evaluate(() => inlegAuto('res'))).toMatchObject({ bedrag: 309, datum: '2026-12-21', salaris: '2026-12-21' });
  });
});

for (const [w, h] of [[393, 740], [360, 700]]) test(`T3 · c: het bedrag van de weekmeting is te lezen en vast te leggen op ${w} x ${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await V536.boot(page, { dag: '2026-12-07' }); await page.setViewportSize({ width: w, height: h });
  await page.evaluate(() => { go('maand'); render(); openWeekmSheet(); });
  const veld = page.locator('#weekmSheet [data-weekkasveld]'); await veld.click(); await page.keyboard.type('1234,56');
  const m = await veld.evaluate((el) => { const c = getComputedStyle(el), x = document.createElement('canvas').getContext('2d'); x.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
    const r = el.getBoundingClientRect(), k = document.querySelector('#weekmSheet [data-weekkasbewaar]').getBoundingClientRect(), s = document.getElementById('sheet').getBoundingClientRect();
    return { binnen: el.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), zeven: x.measureText('0000000').width, over: el.scrollWidth - el.clientWidth, modus: el.inputMode, euro: el.previousElementSibling.textContent, rechts: Math.max(r.right, k.right) <= s.right, overlap: !(k.left >= r.right || k.top >= r.bottom), hoog: k.height }; });
  expect(m.binnen, 'minstens zeven tekens').toBeGreaterThanOrEqual(m.zeven); expect(m.over, 'het hele bedrag is zichtbaar').toBeLessThanOrEqual(0);
  expect(m).toMatchObject({ modus: 'decimal', euro: '€', rechts: true, overlap: false });
  await page.locator('#weekmSheet [data-weekkasbewaar]').click();
  expect(await page.evaluate(() => contantTelling())).toMatchObject({ datum: '2026-12-07', stand: 1234.56 });
});
