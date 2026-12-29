/* v558c: meldingen opschonen. T1 de vraag bij een verwachte vaste last, T2 een categorie zonder budget, T3 de overboek-actie en "Niet meer tonen",
   T4 inleg die toch binnenkwam. Stand: tests/v558c-stand.js (GECONSTRUEERD, verzonnen namen en bedragen). */
const { test, expect } = require('./klok');
const fs = require('fs'), path = require('path'), vm = require('vm');
const S = require('./v558c-stand');
const plat = (t) => String(t).replace(/\s+/g, ' ').trim();
const vv = (page) => page.evaluate(() => vvKandidaten(vvLijst()[0]).map((x) => x.t.name));
const vraag = (page) => page.evaluate(() => gegevensVragen().filter((q) => q.soort === 'vastverw').map((q) => gegevensVraagKort(q)));
const lijst = (page) => page.evaluate(() => gegevensTelling().G.map((x) => ({ id: x.id, naam: x.naam, reden: x.reden })));
const sheet = (page) => page.evaluate(() => document.getElementById('sheet').innerText);
/* een zin die twee keer in hetzelfde sheet staat */
const dubbel = (t) => { const r = t.split('\n').map((x) => x.trim()).filter((x) => x.length > 3); return r.filter((x, i) => r.indexOf(x) !== i); };

test.describe('T1 · a: welke betaling hoort bij een verwachte vaste last', () => {
  test('de winkel uit een potje niet, CJIB en een onbekende ontvanger wel, de naam eerst', async ({ page }) => {
    await S.boot(page, '2026-12-31', { boete: true, vroeg: true });
    const inv = await page.evaluate(() => { const w = TX.find((t) => t.name === 'Kantoorhandel Voorbeeld'); return { n: TX.filter((t) => t.amount === -50 && t.date >= '2026-12-26' && /Kantoor|CJIB|Centraal|Qwzx/.test(t.name)).length, cat: catOf(w), potje: +SET.budgets[catOf(w)] > 0, binnen: w.date >= '2026-12-27' }; });
    expect(inv, 'de invoer: de winkel valt in een potje en binnen het venster').toEqual({ n: 4, cat: 'boodschappen', potje: true, binnen: true });
    expect(await vv(page)).toEqual(['Centraal Justitieel Incassobureau', 'Qwzx Voorbeeld']);
    const q = await vraag(page); expect(q.length, 'een vraag tegelijk').toBe(1); expect(plat(q[0])).toContain('is dit Boetes cjib?');
  });
  test('vier dagen voor de startdatum nog niets, drie dagen ervoor wel', async ({ page }) => {
    await S.boot(page, '2026-12-26', { boete: true, vroeg: true }); expect(await vv(page)).toEqual([]); expect(await vraag(page)).toEqual([]);
    await page.evaluate(() => { SET.vastVerwacht[0].eerste = '2026-12-29'; save(); }); await S.vers(page); expect(await vv(page)).toEqual(['CJIB']);
  });
  test('na "Nee, iets anders" komt die ontvanger voor deze post niet terug', async ({ page }) => {
    await S.boot(page, '2026-12-31', { boete: true });
    await page.evaluate(() => { const x = vvLijst()[0]; vvKoppel(x.id, vvKandidaat(x).id, false); }); await S.vers(page); expect(await vv(page)).toEqual(['Qwzx Voorbeeld']);
    await page.evaluate(() => { const o = TX.find((t) => t.name === 'Centraal Justitieel Incassobureau'); const t = Object.assign({}, o, { id: '', date: '2026-12-30', amount: -51, desc: o.desc + ' twee' }); categorize(t); TX.push(t); save(); buildAccMeta(); });
    await S.vers(page); expect(await vv(page), 'ook een andere betaling van die ontvanger niet').toEqual(['Qwzx Voorbeeld']);
    await page.evaluate(() => { const x = vvLijst()[0]; vvKoppel(x.id, vvKandidaat(x).id, false); }); await S.vers(page); expect(await vv(page)).toEqual([]); expect(await vraag(page)).toEqual([]);
  });
});

test.describe('T2 · b: een categorie zonder budget', () => {
  test('de kop, wat er betaald is, drie keuzes en geen feit twee keer', async ({ page }) => {
    await S.boot(page, '2026-12-29', { tel: true });
    const r = (await lijst(page)).filter((x) => /Telefonie/.test(x.naam)); expect(r.length, 'een regel voor deze categorie').toBe(1);
    expect(plat(r[0].naam)).toBe('Telefonie Voorbeeld heeft nog geen budget'); expect(plat(r[0].reden)).toBe('€68 betaald aan Odido');
    await page.evaluate(() => openGripLetOp('lek')); const t = await sheet(page);
    expect(t).toContain('Telefonie Voorbeeld heeft nog geen budget'); expect(plat(t)).toContain('€68 betaald aan Odido'); expect(t).not.toContain('zonder potje'); expect(t).not.toMatch(/Odido\s*\.|Netherlands/);
    expect(dubbel(t)).toEqual([]); expect((t.match(/€\s?68/g) || []).length).toBe(1);
    const k = await page.evaluate(() => ['lekpotje', 'lekcat', 'leklaten'].map((a) => { const b = document.querySelector(`#sheet [data-${a}]`); return [b.querySelector('b').textContent, b.classList.contains('sec')]; }));
    expect(k).toEqual([['Budget maken', true], ['Andere categorie ›', true], ['Laten', true]]);
  });
  test('Budget maken: het betaalde bedrag staat klaar, vast of variabel kies je zelf', async ({ page }) => {
    await S.boot(page, '2026-12-29', { tel: true });
    await page.evaluate(() => { openGripLetOp('lek'); document.querySelector('#sheet [data-lekpotje]').click(); });
    const lees = () => page.evaluate(() => ({ bedrag: window._potForm.bedrag, veld: [...document.querySelectorAll('#sheet input')].map((i) => i.value).includes('68'), aard: window._potForm.aard, chips: document.querySelectorAll('#sheet [data-potgeenbudgetaard] [data-potaard]').length, reden: potFormReden(), bud: SET.budgets[window._telk] || 0 }));
    expect(await lees()).toMatchObject({ bedrag: 68, veld: true, aard: null, chips: 2, bud: 0 }); expect(await sheet(page)).toContain('Kies vast of variabel');
    await page.evaluate(() => document.querySelector('#sheet [data-potgeenbudgetaard] [data-potaard="vast"]').click()); expect((await lees()).aard).toBe('vast');
  });
  test('Laten bewaart en de regel komt niet terug', async ({ page }) => {
    await S.boot(page, '2026-12-29', { tel: true }); await page.evaluate(() => { openGripLetOp('lek'); document.querySelector('#sheet [data-leklaten]').click(); }); await S.vers(page);
    expect((await lijst(page)).filter((x) => /Telefonie/.test(x.naam))).toEqual([]);
  });
  test('een naam eindigt nooit op een leesteken, en bewaarde antwoorden gaan mee', async ({ page }) => {
    await S.boot(page, '2026-12-29'); const r = await page.evaluate(() => {
      SET.kennis = Object.assign({}, SET.kennis, { 'uit|Odido .': { soort: 'uit', wat: 'a' }, 'regel|uit|Odido .': { soort: 'regel' }, 'in|Bakker': { soort: 'in' } }); SET.bezitRegels = [{ asset: 'x', partij: 'Fonds .', soort: 'partij' }];
      const eerst = naamEindMigreer(), weer = naamEindMigreer(); return { n: ['Odido Netherlands .', 'Winkel -', 'Bol.com', 'Rest. Lona &'].map((x) => cleanMerch(x)), eerst, weer, k: Object.keys(SET.kennis).filter((x) => /Odido|Bakker/.test(x)).sort(), p: SET.bezitRegels[0].partij }; });
    for (const n of r.n) expect(n).not.toMatch(/[\s.&-]$/); expect(r.n[2]).toMatch(/bol\.?com/i);
    expect(r).toMatchObject({ eerst: true, weer: false, k: ['in|Bakker', 'regel|uit|Odido', 'uit|Odido'], p: 'Fonds' });
  });
  test('de worker leest dezelfde naam als de app', async ({ page }) => {
    await S.boot(page, '2026-12-29');
    const ctx = { console, Date, URL, Promise, setTimeout, String, Math, Object, JSON, Map, Array, self: { addEventListener() {}, registration: {}, location: { origin: 'x' } } };
    vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), ctx);
    const namen = ['Odido Netherlands .', 'Winkel -', 'BEA, Betaalpas Kiosk 12 &', 'Bol.com'], app = await page.evaluate((namen) => namen.map((n) => cleanMerch(n).toUpperCase()), namen);
    const r = namen.map((n, i) => [ctx.meldSleutel(n), app[i]]);
    for (const [a, b] of r) expect(a).toBe(b);
  });
});

test.describe('T3 · c: de overboek-actie', () => {
  const actie = async (page) => (await lijst(page)).filter((x) => x.id === 'actie:res');
  test('zonder verdeling voor een volgend salaris staat de melding er', async ({ page }) => {
    await S.boot(page, '2026-12-29', { actie: true }); const a = await actie(page); expect(a.length).toBe(1); expect(plat(a[0].naam)).toBe('Verhoog je automatische overboeking naar Reserveringen van €309 naar €407');
  });
  test('met €1.664 in je verdeling niet, en de verdeling zegt wat er vanzelf gaat', async ({ page }) => {
    await S.boot(page, '2026-12-29', { actie: true, verdeling: 1664 }); expect(await actie(page)).toEqual([]);
    const t = await page.evaluate(() => { openPeriodeStart(); const e = document.querySelectorAll('#sheet [data-salvauto]'); return [e.length, e[0] && e[0].textContent]; });
    expect([t[0], plat(t[1])]).toEqual([1, '€1.664 · waarvan automatisch via Income Sorter €309 · zet je regel op €407 of maak de rest zelf over']);
  });
  test('een verdeling onder het nieuwe totaal haalt de melding niet weg', async ({ page }) => {
    await S.boot(page, '2026-12-29', { actie: true, verdeling: 406 }); expect((await actie(page)).length).toBe(1);
    await S.vers(page); await page.evaluate(() => { SET.salVerdeling.reserveringen = 407; save(); }); await S.vers(page); expect(await actie(page)).toEqual([]);
  });
  test('na dat salaris komt hij terug zolang je automatische regel te laag is', async ({ page }) => {
    await S.boot(page, '2027-01-26', { actie: true, verdeling: 1664, jan: 309, janLos: 1355 }); expect((await actie(page)).length, 'ook als je de rest zelf overmaakte').toBe(1);
  });
  test('na dat salaris is hij klaar als je regel hoog genoeg staat', async ({ page }) => {
    await S.boot(page, '2027-01-26', { actie: true, verdeling: 1664, jan: 407 }); expect(await actie(page)).toEqual([]);
  });
  test('"Niet meer tonen" vraagt een reden, bewaart, verbergt en is terug te zetten', async ({ page }) => {
    await S.boot(page, '2026-12-29', { actie: true }); const voor = (await lijst(page)).length;
    const r = await page.evaluate(() => { openGegevensVragen(); const s = document.getElementById('sheet'), n = s.querySelectorAll('[data-niettonen]').length, T = gegevensTelling(); s.querySelector('[data-niettonen="actie:res"]').click();
      const k = [...document.querySelectorAll('#sheet [data-niettonenkeuze="actie:res"] button')].map((b) => [b.textContent, b.classList.contains('sec')]), stil = !(SET.nietTonen || {})['actie:res']; document.querySelector('#sheet [data-niettonenreden="zelf"]').click(); return { n, items: T.Q.length + T.G.length, k, stil, na: SET.nietTonen['actie:res'].reden }; });
    expect(r.n, 'elke melding heeft hem').toBe(r.items); expect(r.k).toEqual([['Doe ik zelf per salaris', true], ['Wil ik niet', true]]); expect(r).toMatchObject({ stil: true, na: 'zelf' });
    await S.vers(page); expect(await actie(page)).toEqual([]); expect((await lijst(page)).length).toBe(voor - 1);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('minder_set')).nietTonen['actie:res'].reden), 'bewaard').toBe('zelf');
    await page.evaluate(() => { openKennis(); document.querySelector('#sheet [data-niettonenterug]').click(); }); await S.vers(page); expect((await actie(page)).length).toBe(1);
  });
});

test.describe('T4 · d: inleg die toch binnenkwam', () => {
  const items = (page) => page.evaluate(() => liqTochItems().map((x) => [x.naam, x.act]));
  const tik = (page) => page.evaluate(() => { closeSheet(); const x = liqTochItems()[0]; (0, eval)(x.act); });
  test('de tik opent het eigen sheet met de boeking, waarom, en drie keuzes', async ({ page }) => {
    await S.boot(page, '2026-12-29', { toch: 'over' }); expect((await items(page)).length).toBe(1); await tik(page);
    const r = await page.evaluate(() => { const e = document.getElementById('liqToch'); return e && { t: e.innerText, tx: e.querySelectorAll('[data-liqtochtx]').length, k: [...e.querySelectorAll('[data-liqtochkeuze]')].map((b) => [b.querySelector('b').textContent, b.classList.contains('sec')]) }; });
    expect(r, 'niet het algemene sheet').toBeTruthy(); expect(r.tx).toBe(1); for (const z of ['28 dec', '€100,00', 'Betaalrekening', 'Stichting Voorbeeld Een', 'je had deze inleg overgeslagen in je plan']) expect(plat(r.t)).toContain(z);
    expect(r.k).toEqual([['Klopt, telt als inleg', true], ['Inleg pauzeren ›', true], ['Eenmalig', true]]); expect(dubbel(r.t)).toEqual([]);
  });
  test('een inleg op pauze noemt de pauze, en alleen die belegging', async ({ page }) => {
    await S.boot(page, '2026-12-29', { toch: 'pauze' }); const L = await items(page); expect(L.map((x) => x[0])).toEqual(['Je overboeking naar Peaks Twee kwam toch binnen']); await tik(page); expect(await sheet(page)).toContain('deze inleg staat op pauze');
  });
  for (const k of ['klopt', 'eenmalig', 'pauze']) test(`na "${k}" is de melding weg en verandert er geen bedrag`, async ({ page }) => {
    await S.boot(page, '2026-12-29', { toch: 'over' }); const som = () => page.evaluate(() => JSON.stringify([lagenGestort().lagen || lagenGestort().netto, catSpendMap(thisYM())])); const voor = await som();
    await tik(page); await page.evaluate((k) => document.querySelector(`#liqToch [data-liqtochkeuze="${k}"]`).click(), k); await S.vers(page); expect(await items(page)).toEqual([]); expect(await som()).toBe(voor);
    if (k === 'pauze') expect(await page.evaluate(() => { openAsset('p1'); return !!document.getElementById('aPauzeBlok'); })).toBe(true);
  });
  test('eenmalig geldt voor deze boeking, klopt voor de hele periode', async ({ page }) => {
    for (const [k, n] of [['eenmalig', 1], ['klopt', 0]]) { await S.boot(page, '2026-12-29', { toch: 'over' }); await tik(page); await page.evaluate((k) => document.querySelector(`#liqToch [data-liqtochkeuze="${k}"]`).click(), k);
      await page.evaluate(() => { const o = TX.find((t) => t.name === 'Stichting Voorbeeld Een'); const t = Object.assign({}, o, { id: '', date: '2026-12-29', desc: o.desc + ' twee' }); categorize(t); TX.push(t); OVR[t.id] = 'sparen'; SET.bezitKoppel[t.id] = 'p1'; save(); buildAccMeta(); }); await S.vers(page); expect((await items(page)).length, k).toBe(n); }
  });
  test('twee beleggingen: de boekingen allebei, en je kiest welke je pauzeert', async ({ page }) => {
    await S.boot(page, '2026-12-29', { toch: 'beide' }); expect((await items(page)).length).toBe(1); await tik(page); expect(await page.locator('#liqToch [data-liqtochtx]').count()).toBe(2);
    await page.evaluate(() => document.querySelector('#liqToch [data-liqtochkeuze="pauze"]').click()); expect(await page.locator('#liqToch [data-liqtochasset]').count()).toBe(2);
  });
});

test.describe('pasvorm van de vier sheets', () => {
  const SH = { vraag: ['2026-12-31', { boete: true }, () => openGegevensVragen(gegevensVragen().find((q) => q.soort === 'vastverw').qkey)],
    budget: ['2026-12-29', { tel: true }, () => openGripLetOp('lek')], actie: ['2026-12-29', { actie: true }, () => openOverboekActie('res')], toch: ['2026-12-29', { toch: 'beide' }, () => openLiqToch('groeien')] };
  for (const [w, h] of [[393, 740], [360, 700]]) for (const n of Object.keys(SH)) test(`${n} op ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await S.boot(page, SH[n][0], SH[n][1]); await page.setViewportSize({ width: w, height: h }); await page.evaluate(SH[n][2]);
    const r = await page.evaluate(() => { const s = document.getElementById('sheet'), b = [...s.querySelectorAll('button')].filter((x) => x.offsetParent); return { open: document.getElementById('sheetBg').classList.contains('show'), breed: s.scrollWidth - s.clientWidth, hoog: s.scrollHeight - s.clientHeight, laag: b.filter((x) => x.getBoundingClientRect().height < 43.5).map((x) => x.textContent), buiten: b.filter((x) => x.getBoundingClientRect().right > innerWidth).length }; });
    expect(r).toEqual({ open: true, breed: 0, hoog: 0, laag: [], buiten: 0 });
  });
});
