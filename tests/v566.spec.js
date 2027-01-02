/* v566: Home naar de screenshot, een lijst vragen voor Home en Grip, en Overschot of Tekort in plaats van Marge. Geen bestaande berekening. */
const { test, expect } = require('./klok');
const S = require('./v566-stand');
const blok = (page) => page.evaluate(() => { const b = document.getElementById('homeVragen'); return { n: +b.dataset.vragenn, stand: b.querySelector('[data-cijferregel]').dataset.cijferregel, kop: b.querySelector('.sk>span').textContent, rijen: [...b.querySelectorAll('[data-vraagrij]')].map((e) => e.dataset.vraagrij), alle: (b.querySelector('[data-allevragen]') || { dataset: {} }).dataset.allevragen || null, tijd: (b.querySelector('[data-cijfertijd]') || {}).textContent || '' }; });
const run = (page, o) => page.evaluate((o) => { const C = SET.controles; if (o.geen) delete C.run; else C.run = { tijd: new Date(o.op || '2026-12-22T14:16:00+01:00').getTime(), bron: 'sync' }; C.uitkomst = o.wacht ? [{ id: 'x', soort: 2, status: 'wacht', onderwerp: 'saldo', raakt: [] }] : []; if (o.oud) { SET.psd2Accounts = Object.assign({}, SET.psd2Accounts, { [OWN[0]]: { uid: 'u', bank: 'Voorbeeldbank', label: 'Voorbeeld' } }); SET.syncGelukt = { [OWN[0]]: Date.now() - 50 * 36e5 }; } save(); renderDash(); }, o);

for (const [o, stand, kop, tijd] of [[{}, 'gecontroleerd', 'Je cijfers kloppen', 'om 14:16'], [{ wacht: 1 }, 'geen', 'Geen vragen voor jou', 'om 14:16'], [{ oud: 1 }, 'geen', 'Geen vragen voor jou', 'om 14:16'], [{ geen: 1 }, 'nog', 'Je cijfers zijn nog niet gecontroleerd', ''], [{ op: '2026-12-20T09:05:00+01:00' }, 'gecontroleerd', 'Je cijfers kloppen', '20 dec, 09:05']])
  test(`1 · 0 vragen ${JSON.stringify(o)}: "${kop}"`, async ({ page }) => {
    await S.boot(page, { vragen: 0 }); await run(page, o);
    expect(await blok(page)).toEqual({ n: 0, stand, kop, rijen: [], alle: null, tijd });
    expect(await page.locator('#homeVragen .card').count()).toBe(0);
  });

for (const [n, zicht, alle, kop] of [[1, 1, null, '1 vraag'], [3, 3, null, '3 vragen'], [5, 3, '5', '5 vragen']])
  test(`2 · ${n} vragen: ${zicht} direct op Home, ${alle ? 'daarna "Alle vragen"' : 'geen "Alle vragen"'}`, async ({ page }) => {
    await S.boot(page, { vragen: n }); const b = await blok(page);
    expect([b.n, b.stand, b.kop, b.rijen.length, b.alle]).toEqual([n, 'vraag', `Kloppen je cijfers? ${kop}`, zicht, alle]);
    if (alle) { await page.click('[data-allevragen]'); expect(await page.evaluate(() => [document.getElementById('gegevensSheet').dataset.gegevensn, document.querySelectorAll('#gegevensSheet [data-vraagwrap],#gegevensSheet [data-meldwrap]').length])).toEqual(['5', 5]); }
  });

test('3 · Home, Grip, Je cijfers en het sheet tonen hetzelfde aantal, ook ver boven 3', async ({ page }) => {
  await S.boot(page, { split: 1, dubbel: 1 }); const b = await blok(page);
  expect(b.n).toBeGreaterThan(8);   // invoermeting
  const r = await page.evaluate(() => { const uit = {}; openJeCijfers(); uit.je = document.querySelector('[data-cijfersvraag]').textContent; openGegevensVragen('alle'); uit.sheet = +document.getElementById('gegevensSheet').dataset.gegevensn; uit.rijen = document.querySelectorAll('#gegevensSheet [data-vraagwrap],#gegevensSheet [data-meldwrap]').length; closeSheet(); go('maand'); closeSheet(); uit.grip = +document.getElementById('gripVragen').dataset.gripvragen; uit.tekst = document.getElementById('gripVragen').textContent; uit.lijst = vragenLijst().length; go('dash'); uit.terug = +document.getElementById('homeVragen').dataset.vragenn; return uit; });
  expect([r.sheet, r.rijen, r.grip, r.lijst, r.terug]).toEqual([b.n, b.n, b.n, b.n, b.n]);
  expect(r.je).toContain(`${b.n} vragen`); expect(r.tekst).toBe(`Kloppen je cijfers?${b.n} vragen op Home ›`);
});

test('4 · de salarissplitsing en een dubbele boeking zijn rijen in de lijst en tellen mee; hun antwoord haalt ze weg', async ({ page }) => {
  await S.boot(page, { vragen: 0, split: 1, dubbel: 1 });
  let b = await blok(page); expect(b.rijen.map((x) => x.split(':')[0])).toEqual(['salsplit', 'dubbel']); expect(b.n).toBe(2);
  const t = await page.evaluate(() => [...document.querySelectorAll('[data-vraagrij]')].map((e) => e.querySelector('.n').innerText.replace(/\n/g, ' | ')));
  expect(t).toEqual(['Hoeveel van €216 extra salaris is vergoeding? | Salaris van 21 dec, telt nu als eenmalig', 'Staat deze boeking dubbel? | Cafe Jan & Piet, €26 te veel geteld']);
  expect(await page.locator('#homeSalSplit,[data-dubbelnorm]').count()).toBe(0);   // geen losse blokken meer
  await page.click('[data-vraagsoort="dubbel"]'); expect(await page.locator('[data-dubpaar]').count()).toBe(1);
  await page.evaluate(() => { dubSamenvoeg(dubbelNormParen()[0].sleutel); closeSheet(); });
  b = await blok(page); expect(b.rijen.map((x) => x.split(':')[0])).toEqual(['salsplit']);
  /* na het antwoord (geen vergoeding) blijft EUR 216 eenmalig: dezelfde drie keuzes als voorheen, nu in een sheet */
  await page.evaluate(() => { const id = salSplitStortingen(45)[0].id; SET.salSplitAntw = Object.assign({}, SET.salSplitAntw, { [id]: { verg: 0 } }); save(); render(); });
  b = await blok(page); expect(b.rijen[0]).toMatch(/^saleenm:/);
  await page.click('[data-vraagsoort="saleenmalig"]');
  expect(await page.evaluate(() => ['gezien', 'tochvast', 'verdeel'].map((k) => document.querySelectorAll(`#sheet [data-salsplit${k}]`).length))).toEqual([1, 1, 1]);
  await page.click('[data-salsplitgezien]'); expect((await blok(page)).n).toBe(0);
});

test('5 · een vraag heeft een leesbare titel en een regel eronder; de tik opent precies die vraag', async ({ page }) => {
  await S.boot(page, {});
  const r = await page.evaluate(() => ({ in: vraagTitelSub({ soort: 'in', bedrag: 100.58, partij: 'Tankstation Voorbeeld', datum: '2026-12-31' }), uit: vraagTitelSub({ soort: 'uit', bedrag: 40, partij: 'Jan', datum: '2026-12-30' }), lijst: vragenLijst().map((x) => [x.titel, x.sub]) }));
  expect(r.in).toEqual({ titel: 'Wat was €100,58 van Tankstation Voorbeeld?', sub: 'Ontvangen op 31 dec' });
  expect(r.uit).toEqual({ titel: 'Wat was €40,00 aan Jan?', sub: 'Betaald op 30 dec' });
  for (const [t, s] of r.lijst) { expect(t).toMatch(/^[A-Z0-9€]/); expect(t + s).not.toMatch(/undefined|null|NaN/); expect(s.length).toBeGreaterThan(2); }
  const id = await page.evaluate(() => vragenLijst()[0].id); await page.click('[data-vraagrij] >> nth=0');
  expect(await page.evaluate(() => [...document.querySelectorAll('#gegevensSheet [data-vraagwrap]')].map((e) => e.dataset.vraagwrap))).toEqual([id]);
});

test('6 · "7 rekeningen" opent het overzicht; contant en de teldag staan daar, ook zonder vraag', async ({ page }) => {
  await S.boot(page, { vragen: 0 });
  await page.evaluate(() => { SET.contant = { stand: 140, datum: '2026-12-20', op: new Date('2026-12-20T12:00').getTime() }; save(); render(); });
  const C = await page.evaluate(() => ({ b: Math.round(contantRegelData().bedrag), d: contantRegelData().datum, home: document.getElementById('s-dash').innerText, n: OWN.filter((a) => rekActief(a) && accBalance(a) != null).length }));
  expect(C.d).toBe('2026-12-20'); expect(C.home).not.toMatch(/contant/i);
  expect(await page.locator('[data-rekeningen]').innerText()).toBe(`${C.n} rekeningen`);
  await page.click('[data-rekeningen]');
  const t = await page.evaluate(() => [document.querySelectorAll('#sheet [data-saldorij]').length, document.querySelector('#sheet [data-saldonucontant]').textContent, document.querySelectorAll('#sheet [data-contantrij]').length]);
  expect(t[0]).toBe(C.n); expect(t[1]).toContain('geteld 20 dec'); expect(t[1]).toContain('€' + C.b); expect(t[2]).toBe(1);
});

test('7 · de drie delen onder de balk tellen op tot het totaal', async ({ page }) => {
  await S.boot(page, {});
  const r = await page.evaluate(() => ({ L: [...document.querySelectorAll('[data-saldoleg]')].map((e) => [e.firstChild.nextSibling.data, +e.dataset.bedrag]), T: +document.querySelector('[data-totaalsaldo]').dataset.totaalsaldo }));
  expect(r.L.map((x) => x[0])).toEqual(['Betalen', 'Sparen', 'Reserveren']); expect(Math.round(r.L.reduce((a, x) => a + x[1], 0))).toBe(r.T);
});

test('8 · recente boekingen: de dag staat in de kop, zonder boekingen staat er een rustige regel', async ({ page }) => {
  await S.boot(page, { lang: 1 });
  const k = await page.evaluate(() => [...document.querySelectorAll('[data-recenthead]')].map((e) => e.firstChild.textContent));
  expect(k.slice(0, 2)).toEqual(['Vandaag, 22 dec', 'Gisteren, 21 dec']); expect(k[2]).toMatch(/^(Maan|Dins|Woens|Donder|Vrij|Zater|Zon)dag, \d+ [a-z]+$/);
  expect(await page.locator('#homeRecent .hl-all').count()).toBe(1);
  expect(await page.locator('[data-recentrij] .nm').first().textContent()).toBe(await page.evaluate(() => txNaam(homeRecentKandidaten()[0])));
  const leeg = await page.evaluate(() => { const o = homeRecentKandidaten; window.homeRecentKandidaten = () => []; renderDash(); const t = document.getElementById('homeRecent').innerText; window.homeRecentKandidaten = o; renderDash(); return t; });
  expect(leeg).toContain('Nog geen boekingen'); expect(leeg).toContain('Alle transacties');
});

test('9 · Grip draagt het blok niet meer; de link en een verwijzing naar een vraag komen op Home uit', async ({ page }) => {
  await S.boot(page, {});
  await page.evaluate(() => { go('maand'); closeSheet(); });
  expect(await page.locator('#gripGegevens,[data-gegevenskop]').count()).toBe(0);
  await page.click('#gripVragen'); expect(await page.evaluate(() => document.querySelector('.screen.active').id)).toBe('s-dash');
  const r = await page.evaluate(() => { go('maand'); closeSheet(); const G = gripCyc().gegevens; window.__g = G.length; gripCyc().gegevens = [{ id: 'toets', naam: 'Toets', act: '' }]; gripNaarKeuze('toets'); return document.querySelector('.screen.active').id; });
  expect(r).toBe('s-dash');
});

for (const w of [360, 412]) for (const g of [0, 1]) test(`10 · ${w}px${g ? ' met grote letters' : ''}: niets over elkaar of over de rand, met lange namen, EUR 12.345 en een negatief saldo`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 }); await S.boot(page, { lang: 1, dubbel: 1, split: 1 });
  for (const neg of [0, 1]) {
    if (neg) await page.evaluate(() => { const a = OWN.filter((x) => rekActief(x)); SET.manualBal = Object.assign({}, SET.manualBal, { [a[0]]: -123456.78 }); save(); runMemoVergeten(); render(); });
    if (neg) expect(await page.evaluate(() => +document.querySelector('[data-totaalsaldo]').dataset.totaalsaldo)).toBeLessThan(-10000);
    if (g) await S.groot(page);
    const r = await S.botsing(page, '.app-head,#s-dash'), nv = await S.botsing(page, '.nav');
    expect(r.n).toBeGreaterThan(20); expect(r.uit).toEqual([]); expect(nv.uit).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
});

test('11 · kop, menubalk en kaarten staan op elk tabblad op dezelfde plek', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 }); await S.boot(page, {}); const M = [];
  for (const t of ['dash', 'ins', 'vooruit', 'maand']) M.push(await page.evaluate((t) => { closeSheet(); go(t); closeSheet(); window.scrollTo(0, 0); const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(); }; const s = document.querySelector('.screen.active'), k = [...s.querySelectorAll('.card')].filter((e) => e.offsetHeight && !e.parentElement.closest('.card,details,.sheet')); const a = document.querySelector('.nav a.on'), i = a.querySelector('.i');
    return { kop: r(document.querySelector('.app-head')), logo: r(document.querySelector('.logo')), nav: r(document.querySelector('.nav')), kaart: [...new Set(k.map((e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)].join(); }))].filter((x) => x.startsWith('16,') || x.endsWith(',344')), pil: [getComputedStyle(a).backgroundColor, getComputedStyle(i).backgroundColor] }; }, t));
  for (const x of M) { expect([x.kop, x.logo, x.nav]).toEqual([M[0].kop, M[0].logo, M[0].nav]); expect(x.kaart).toContain('16,344'); expect(x.pil[0]).toBe('rgba(0, 0, 0, 0)'); expect(x.pil[1]).not.toBe('rgba(0, 0, 0, 0)'); }
});

test('12 · de tegel zegt Tekort of Overschot met het teken mee, zonder minteken', async ({ page }) => {
  await S.boot(page, {});
  const r = await page.evaluate(() => { const o = margeData, uit = []; for (const v of [-744, 300, 0]) { const M = Object.assign({}, o(), { marge: v }); window.margeData = () => M; const d = document.createElement('div'); d.innerHTML = margeTegel(null, () => ''); uit.push(['.gm-l', '.gm-v', '[data-margeuitleg]'].map((k) => d.querySelector(k).textContent)); } window.margeData = o; return { uit, T: [kiesMargeT(300, 200), kiesMargeT(-100, 150), kiesMargeT(-744, 0), kiesMargeT(300, 0), kiesMargeT(-744, 44), kiesMargeT(null, 0)] }; });
  expect(r.uit).toEqual([['Tekort', '€744', 'je geeft deze periode meer uit dan je salaris'], ['Overschot', '€300', 'dit hou je over na alles, ook je inleg'], ['Overschot', '€0', 'dit hou je over na alles, ook je inleg']]);
  expect(r.T).toEqual(['Overschot €300 → €500', 'Tekort €100 → overschot €50', 'Tekort blijft €744', 'Overschot blijft €300', 'Tekort €744 → €700', 'je overschot verandert niet']);
});

test('13 · het woord Marge staat op geen scherm en in geen sheet meer', async ({ page }) => {
  await S.boot(page, { split: 1 });
  const r = await page.evaluate(() => { const uit = [], T = []; const zie = (w, e) => { const t = e.textContent; T.push(t.length); const m = t.match(/.{0,30}\bmarges?\b.{0,20}/i); if (m) uit.push(w + ': ' + m[0]); };
    for (const t of ['dash', 'ins', 'vooruit', 'vermogen', 'logboek', 'tx']) { closeSheet(); go(t); zie(t, document.querySelector('.screen.active')); }
    for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) { closeSheet(); go('maand'); closeSheet(); gripKiesTab(t); zie(t, document.querySelector('.screen.active')); }
    for (const s of SET_SUBS.map((x) => x.id || x[0] || x)) { try { openSetSub(s); zie('set ' + s, document.querySelector('.screen.active')); } catch (_) {} }
    openMarge(); zie('sheet', document.getElementById('sheet')); const s = document.querySelector('#margeSheet .htitle').textContent; openJeCijfers(); zie('je cijfers', document.getElementById('sheet')); openKanIkBetalen(); zie('betalen', document.getElementById('sheet')); return { uit, min: Math.min(...T), s, v: margeData().marge }; });
  expect(r.uit).toEqual([]); expect(r.min).toBeGreaterThan(30); expect(r.s).toBe(r.v < 0 ? 'Tekort' : 'Overschot');
});

test('14 · een aanvulling op tientjes noemt het exacte bedrag dat nodig is; uit je noodfonds is het al exact', async ({ page }) => {
  await S.boot(page, {});
  const r = await page.evaluate(() => { const naar = OWN[0], van = OWN[1], st = (b) => ({ voor: '2027-01-11', stappen: [{ van, vanNaam: 'Leefgeld', bedrag: b, bron: 'rekening' }] }); return [kiesAanvulOptie(st(430), null, 410, '', naar).tekst, kiesAanvulOptie(st(410), null, 410, '', naar).tekst, kiesAanvulOptie(st(430), null, 410, '', naar).over[0].bedrag]; });
  expect(r).toEqual(['Vul €430 aan van Leefgeld · €410 nodig', 'Vul €410 aan van Leefgeld', 430]);
});

/* de tegenhanger van v549b-fit zonder back-up (390 x 844) */
test('15 · Home mag scrollen, maar het totaal saldo en de bovenste vraag staan binnen het eerste scherm; zonder vragen past Home; Inzichten en Grip passen', async ({ page }) => {
  const H = require('./v549-helpers'); await page.setViewportSize({ width: 390, height: 844 });
  for (const n of [5, 1, 0]) { await S.boot(page, { vragen: n }); await H.naar(page, 'dash'); const h = await H.homeEerst(page), p = await H.pas(page, 'dash'); expect(h.n).toBe(n); expect(h.vraag == null).toBe(n === 0); expect(H.homeFout(h), n + ' vragen').toEqual([]);
    if (n === 5) expect(p.scrollH).toBeGreaterThan(p.clientH);   /* invoermeting: deze stand scrolt echt */
    if (n === 0) { expect(p.bodem).toBeLessThanOrEqual(p.grens); expect(p.scrollH).toBeLessThanOrEqual(p.clientH); }
    for (const s of ['ins', 'maand']) { await H.naar(page, s); const r = await H.pas(page, s); expect(r.bodem, `${n} ${s}`).toBeLessThanOrEqual(r.grens); expect(r.scrollH, `${n} ${s}`).toBeLessThanOrEqual(r.clientH); } }
});
