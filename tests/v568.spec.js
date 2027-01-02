/* v568: Zien van Grip in het nieuwe ontwerp, de kasstroom sluitend, en Lagen en Fundament op Plan. Op tests/v568-stand.js (GECONSTRUEERD: verzonnen namen en
   bedragen, niets uit een back-up). Sabotages: tools/v568-sab.json, per test minstens een. */
const { test, expect } = require('./klok'); const S = require('./v568-stand'), V6 = require('./v566-stand');
const { kaalBron } = require('./bron-kaal'); const fs = require('fs'), path = require('path');
const top = (page) => page.evaluate(() => { const e = document.getElementById('gripTop'), d = e.dataset, b = e.querySelector('[data-gripover]'), p = document.createElement('i'); document.body.append(p); const kl = (v) => { p.style.color = `var(--${v})`; return getComputedStyle(p).color; }; const c = getComputedStyle(b).color, k = ['green', 'red', 'txt'].find((x) => kl(x) === c); p.remove(); return { over: +d.over, uit: +d.uit, nog: +d.nog, totaal: +d.totaal, label: e.querySelector('.gt-l').textContent, bedrag: b.textContent, kleur: k, eind: e.querySelector('[data-gripeind]').textContent, voet: [...e.querySelectorAll('.gt-voet span')].map((x) => x.textContent) }; });
const kop = (page) => page.locator('.wd-kop').textContent(); const open = (page) => page.click('#gripWaardoor');
/* de regels tussen budget en het hoofdbedrag tellen exact op */
const sluit = async (page) => { const r = await page.evaluate(() => { const L = [...document.querySelectorAll('#gripWaardoorIn .wd-rij')].map((e) => [e.dataset.wd, +e.dataset.v, e.textContent]); return { som: L.filter((x) => !['verwacht', 'budget', 'verschil', 'totaal'].includes(x[0])).reduce((a, x) => a + x[1], 0), tot: L.find((x) => x[0] === 'totaal')[1], over: +document.getElementById('gripTop').dataset.over, nul: L.filter((x) => x[0] !== 'totaal' && !x[1]).length, tekst: L.map((x) => x[2]).join('|'), P: L.find((x) => x[0] === 'verwacht')[1], B: L.find((x) => x[0] === 'budget')[1], v: (L.find((x) => x[0] === 'verschil') || [0, 0])[1] }; }); expect(r.som).toBe(r.tot); expect(r.tot).toBe(r.over); expect(r.nul).toBe(0); expect(r.v).toBe(Math.abs(r.P - r.B)); return r; };

test('1 · over door vakantiegeld in het salaris van voor de periode: een keer opgeteld, bij naam, en de kop noemt het', async ({ page }) => {
  await S.boot(page, {}); const voor = (await top(page)).over; await S.boot(page, { vg: 900 }); expect((await top(page)).over - voor).toBe(900);
  await S.boot(page, { vg: 900, over: 400 }); const t = await top(page); expect([t.label, t.bedrag, t.kleur, t.eind]).toEqual(['Dit houd je over', '€400', 'green', 'Verwacht op 24 jan']);
  await expect(page.locator('#gripWaardoorVak')).toBeHidden(); await open(page); await expect(page.locator('#gripWaardoorVak')).toBeVisible(); expect(await kop(page)).toBe('Je houdt over dankzij je vakantiegeld');
  await expect(page.locator('[data-wd="eenmaligin"]')).toHaveText('Vakantiegeld€900'); await sluit(page); await open(page); await expect(page.locator('#gripWaardoorVak')).toBeHidden();
});
test('2 · een losse storting tijdens de periode telt ook een keer, met zijn eigen naam', async ({ page }) => {
  await S.boot(page, {}); const voor = (await top(page)).over; await S.boot(page, { los: [['Verkoop Voorbeeld', 300]] }); expect((await top(page)).over - voor).toBe(300); await open(page); await expect(page.locator('[data-wd="eenmaligin"]')).toHaveText('Verkoop Voorbeeld€300'); await sluit(page);
  await S.boot(page, { los: [['Werkgever Bv', 300]], losNaam: 'Vakantiegeld', over: 100 }); await open(page); expect(await kop(page)).toBe('Je houdt over dankzij je vakantiegeld'); await sluit(page);
});
test('3 · meer dan een eenmalige inkomst heet samen Eenmalige inkomsten; een bijschrijving van centen is er geen', async ({ page }) => {
  await S.boot(page, { vg: 900, los: [['Verkoop Voorbeeld', 300], ['Cent Voorbeeld', 0.9]], over: 500 }); await open(page); await expect(page.locator('[data-wd="eenmaligin"]')).toHaveText('Eenmalige inkomsten€1.200'); expect(await kop(page)).toBe('Je houdt over dankzij eenmalige inkomsten'); await sluit(page);
});
test('4 · over zonder eenmalig geld: geen regel ervoor en een andere kop; salaris en vergoeding staan hier niet', async ({ page }) => {
  await S.boot(page, { verg: 300, over: 700 }); await open(page); expect(await kop(page)).toBe('Je houdt over na uitgaven en sparen'); await expect(page.locator('[data-wd="eenmaligin"]')).toHaveCount(0); const r = await sluit(page); expect(r.tekst).not.toMatch(/salaris|vergoeding/i);
});
test('5 · tekort: rood, het andere woord zonder minteken, en de kop noemt de grootste post', async ({ page }) => {
  await S.boot(page, { over: -250 }); const t = await top(page); expect([t.label, t.bedrag, t.kleur]).toEqual(['Dit kom je tekort', '€250', 'red']); await open(page); expect(await kop(page)).toBe('Je komt tekort doordat je boven budget uitkomt'); await sluit(page);
  await S.boot(page, { over: -250, bud: { boodschappen: 3500, uiteten: 900 } }); await open(page); expect(await kop(page)).toBe('Je komt tekort door wat je spaart en belegt'); await sluit(page);
});
test('6 · precies nul', async ({ page }) => {
  await S.boot(page, { over: 0 }); const t = await top(page); expect([t.label, t.bedrag, t.kleur]).toEqual(['Dit houd je over', '€0', 'txt']); await open(page); expect(await kop(page)).toBe('Je komt precies uit'); await sluit(page);
});
test('7 · de regels tellen precies op, ook met centen', async ({ page }) => {
  for (const o of [{ over: 123.45, los: [['Verkoop Voorbeeld', 333.33]], uitgaven: [['boodschappen', 77.77]] }, { over: -0.6, vg: 812.49 }, { over: 99.5, los: [['A Voorbeeld', 10.51], ['B Voorbeeld', 20.5]], uitgaven: [['uiteten', 12.49]], kas: 33.33, bud: { contant: 50 } }]) { await S.boot(page, o); await open(page); const r = await sluit(page); expect(Math.abs(r.over - o.over)).toBeLessThanOrEqual(0.6); }
});
test('8 · de balk: al uitgegeven, nog verwacht met sparen erbij, en wat overblijft is samen je inkomen', async ({ page }) => {
  await S.boot(page, { over: 400, vg: 900, uitgaven: [['boodschappen', 150]] }); const t = await top(page); expect(t.uit + t.nog + t.over).toBe(t.totaal); expect(t.voet).toEqual([`€${t.uit} al uitgegeven`, `van €${t.totaal.toLocaleString('nl-NL')}`]);
  const r = await page.evaluate(() => { const M = margeData(); return { inkomen: Math.round(M.salaris - M.verg - (M.salVroeg ? 0 : M.salEenm) + 900), inleg: M.inleg, uit: Math.round(M.T.U.totaal), br: [...document.querySelectorAll('.gt-balk i')].map((e) => parseFloat(e.style.width)) }; }); expect(t.totaal).toBe(r.inkomen); expect(t.uit).toBe(r.uit); expect(t.nog).toBeGreaterThan(r.inleg); expect(r.br[0]).toBeCloseTo(t.uit / t.totaal * 100, 0); expect(r.br[1]).toBeCloseTo(t.nog / t.totaal * 100, 0);
});
test('9 · onder budget is groen en boven budget oker; zonder meldingen zegt de kaart dat', async ({ page }) => {
  const kl = () => page.evaluate(() => { const e = document.querySelector('[data-wd="verschil"]'), p = document.createElement('i'); document.body.append(p); const c = getComputedStyle(e).color, k = ['green', 'amber'].find((v) => { p.style.color = `var(--${v})`; return getComputedStyle(p).color === c; }); p.remove(); return [e.querySelector('span').textContent, k]; });
  await S.boot(page, { bud: { boodschappen: 3500, uiteten: 900 } }); await open(page); expect(await kl()).toEqual(['Onder budget', 'green']); expect(await S.meldingen(page)).toEqual([]); await expect(page.locator('[data-opvaltgeen]')).toHaveText('Niets dat deze periode opvalt');
  await S.boot(page, {}); await open(page); expect(await kl()).toEqual(['Boven budget', 'amber']); expect((await S.meldingen(page))[0]).toEqual(['budget', 'Je komt €901 boven budget uit', 'Potjes €601 boven, vast €300 boven']);
});
const KAS = { bud: { contant: 200 }, kas: 300 };
test('10 · contant: titel in gewone taal, en het scherm toont jouw uitleg met de datum; zonder uitleg een vraag en nooit "geen verklaring bekend"', async ({ page }) => {
  await S.boot(page, KAS); const m = (await S.meldingen(page)).find((x) => x[0] === 'contant'); expect(m.slice(1)).toEqual(['Veel contant uitgegeven', '€300 van €200']); await page.click('[data-opvaltsoort="contant"]');
  const s = page.locator('#opvaltWaarom'); await expect(s.locator('[data-opvuit]')).toHaveText('€300'); await expect(s.locator('[data-opvverschil]')).toHaveText('€100 boven budget'); await expect(s.locator('[data-opvuitleg]')).toBeVisible(); await expect(s).not.toContainText('geen verklaring bekend'); expect(await page.evaluate(() => document.body.innerText)).not.toContain('geen verklaring bekend');
  await page.click('[data-opvuitleg]'); await page.fill('[data-opvaltandersveld]', 'Markt in Voorbeeldstad'); await page.click('[data-opvaltandersbewaar]'); await expect(page.locator('[data-opvaltantwoord]')).toContainText('Jouw uitleg, 29 dec'); await expect(page.locator('[data-opvaltantwoord]')).toContainText('Markt in Voorbeeldstad'); await expect(page.locator('[data-opvuitleg]')).toHaveCount(0);
  await page.click('[data-opvsluit]'); expect((await S.meldingen(page)).some((x) => x[0] === 'contant')).toBe(true);   /* uitgelegd maar niet laten lopen: blijft staan */
});
test('11 · uitgelegd en laten lopen: weg uit de lijst, wel bij Kiezen, en terug bij 25% en minstens 25 euro meer of in een nieuwe periode', async ({ page }) => {
  await S.boot(page, Object.assign({}, KAS, { laten: ['contant'] })); expect((await S.meldingen(page)).some((x) => x[0] === 'contant')).toBe(true);   /* alleen laten lopen is niet genoeg */
  await S.boot(page, Object.assign({}, KAS, { laten: ['contant'], uitleg: { contant: 'Markt in Voorbeeldstad' } })); expect((await S.meldingen(page)).some((x) => x[0] === 'contant')).toBe(false);
  await page.evaluate(() => gripKiesTab('kiezen')); await expect(page.locator('#s-maand')).toContainText(/1 potje.*laten lopen|laat je lopen|Laten lopen/i); await page.evaluate(() => openOpvaltPot('contant')); await expect(page.locator('[data-opvlaat]')).toContainText('Je laat dit lopen sinds 28 dec');
  expect(await page.evaluate(() => [[100, 124], [100, 125], [40, 64], [40, 65], [400, 499], [400, 500]].map(([b, nu]) => latenTerug({ bedrag: b }, nu)))).toEqual([false, true, false, true, false, true]);
  const zet = (b) => page.evaluate((b) => { closeSheet(); SET.kiesLaten[eraEenheidNu().start]['pot:contant'].bedrag = b; save(); gripKiesTab('zien'); }, b); const nu = await page.evaluate(() => potVerwacht('contant'));
  await zet(nu / 1.25 + 1); expect((await S.meldingen(page)).some((x) => x[0] === 'contant')).toBe(false); await zet(nu / 1.25 - 0.01); expect((await S.meldingen(page)).some((x) => x[0] === 'contant')).toBe(true);
  await zet(nu); expect((await S.meldingen(page)).some((x) => x[0] === 'contant')).toBe(false); await page.evaluate(() => { const P = eraEenheidNu().start; SET.kiesLaten = { '2026-11-24': SET.kiesLaten[P] }; save(); renderMaand(); }); expect((await S.meldingen(page)).some((x) => x[0] === 'contant')).toBe(true);
});
test('12 · Potjes: hetzelfde scherm met de potjes eronder, de grootste overschrijding eerst, en Terug naar de lijst', async ({ page }) => {
  await S.boot(page, { uitgaven: [['uiteten', 180], ['boodschappen', 600]], na: 'SET.potWekelijks={boodschappen:true,uiteten:true}; SET.wekGekozen=true; save();' }); await page.click('[data-opvaltsoort="potjes"]'); const s = page.locator('#opvaltPotjes'); await expect(s.locator('.opv-kop b')).toHaveText('Potjes gaan te snel'); const d = await s.locator('[data-opvpot]').evaluateAll((L) => L.map((e) => +e.dataset.d)); expect(d.length).toBeGreaterThan(1); expect(d).toEqual([...d].sort((a, b) => b - a)); expect(d[0]).toBeGreaterThan(d[1]);
  await s.locator('[data-opvpot]').first().click(); await expect(page.locator('#opvaltWaarom .opv-kop b')).toContainText('Boodschappen'); await page.click('[data-opvterug]'); await expect(s).toBeVisible();
});
test('13 · boven budget opent Begrijpen bij de grafiek, en terug brengt je naar dezelfde plek op Zien', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 560 }); await S.boot(page, Object.assign({}, KAS, { over: 300 })); await open(page); await page.evaluate(() => window.scrollTo(0, 180)); const y = await page.evaluate(() => window.scrollY); expect(y).toBeGreaterThan(50); await page.evaluate(() => document.querySelector('[data-opvaltsoort="budget"]').click());
  expect(await page.evaluate(() => window._gripTab)).toBe('begrijpen'); await expect(page.locator('#gripBegBrug')).toBeInViewport(); await page.click('[data-terugzien]'); expect(await page.evaluate(() => window._gripTab)).toBe('zien'); expect(Math.abs(await page.evaluate(() => window.scrollY) - y)).toBeLessThanOrEqual(2);
});
test('14 · geen ringen, geen vragen over gegevens, tabs met een stip zonder vinkjes, en de vraagknop onder de inhoud', async ({ page }) => {
  await S.boot(page, { ...KAS, na: "SET.vraagAan=true; SET.psd2Url='https://voorbeeld.invalid';SET.psd2Token='x'; save();" }); const g = page.locator('#s-maand'); for (const tab of ['begrijpen', 'kiezen', 'terugblik', 'zien']) { await page.evaluate((t) => gripKiesTab(t), tab); await expect(g.locator('[data-meter],.gm-dial'), tab).toHaveCount(0); } await expect(g).not.toContainText(/Kloppen mijn gegevens|Alle vragen|op plan/);
  const r = await page.evaluate(() => { const b = document.querySelector('#s-maand .grip-koopbalk'), t = document.getElementById('gripOpvalt').getBoundingClientRect(); return { pos: getComputedStyle(b).position, onder: b.getBoundingClientRect().top >= t.bottom - 1, tekst: b.textContent.trim(), tabs: [...document.querySelectorAll('#gripTabs [data-griptab]')].map((e) => e.textContent.trim()), stip: !!document.querySelector('.gm-stip'), n: gripOpenAantal(gripCyc()) }; });
  expect(r.pos).not.toBe('fixed'); expect(r.onder).toBe(true); expect(r.tekst).toContain('Stel een vraag over je geld'); expect(r.tabs.join(' ')).not.toMatch(/✓/); expect(r.stip).toBe(r.n > 0);
});
for (const w of [360, 412]) for (const g of [false, true]) test(`15 · ${w} px${g ? ' met grotere letters' : ''}: niets loopt over elkaar of uit beeld, een minteken blijft bij zijn bedrag`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 820 });
  for (const o of [{ vg: 900, over: 400, ...KAS }, { over: 12345, los: [['Verkoop Voorbeeldonderneming', 15000]], uitgaven: [['boodschappen', 11250.5]], bud: { contant: 200 }, kas: 300 }, { over: -11250 }]) { await S.boot(page, o); await open(page); if (g) await V6.groot(page); const b = await V6.botsing(page, '#s-maand'); expect(b.n).toBeGreaterThan(10); expect(b.uit).toEqual([]);
    const los = await page.evaluate(() => [...document.querySelectorAll('#gripTop b,#gripTop .hoofdbedrag')].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1; }).length); expect(los).toBe(0);
    await page.evaluate(() => openOpvaltPotjes()); expect((await V6.botsing(page, '#sheet')).uit).toEqual([]); await page.evaluate(() => { openOpvaltPot('boodschappen', true); }); expect((await V6.botsing(page, '#sheet')).uit).toEqual([]); await page.evaluate(() => closeSheet()); }
});
test('16 · de schreef staat alleen op het hoofdbedrag, en de systeembalk heeft de achtergrondkleur', async ({ page }) => {
  await S.boot(page, { ...KAS, na: "SET.theme='prive'; applyTheme();" }); const r = await page.evaluate(() => { const H = getComputedStyle(document.querySelector('#gripTop .hoofdbedrag')).fontFamily, n = [...document.querySelectorAll('#s-maand *')].filter((e) => e.offsetParent && e.textContent.trim() && getComputedStyle(e).fontFamily === H && !e.closest('.hoofdbedrag')).length, p = document.createElement('i'); p.style.color = document.querySelector('meta[name="theme-color"]').content; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return { n, hn: document.querySelectorAll('#s-maand .hoofdbedrag').length, tc: c, bg: ((p2) => { p2.style.color = 'var(--bg)'; document.body.append(p2); const v = getComputedStyle(p2).color; p2.remove(); return v; })(document.createElement('i')), nav: getComputedStyle(document.querySelector('.nav')).backgroundColor }; });
  expect(r.hn).toBe(1); expect(r.n).toBe(0); expect(r.tc).toBe(r.bg); expect(r.nav).toBe(r.bg);
});
const stap = (page) => page.evaluate(() => { openMarge(); const L = [...document.querySelectorAll('#sheet [data-margestap]')].map((e) => [e.dataset.margestap, +e.dataset.margebedrag, e.querySelector('span').textContent]); return { L, t: document.getElementById('sheet').innerText, home: totalBalance().sum - (contantNu() || 0), contant: contantNu() || 0 }; });
test('17 · kasstroom: Nu is het totaal saldo op Home plus contant, en elke stap telt op', async ({ page }) => {
  for (const o of [{}, { vg: 900 }, { space: [['Hobby', 90]] }, { leen: 500 }, { verg: 300, los: [['Verkoop Voorbeeld', 300]], peaks: 1 }]) { await S.boot(page, o); const r = await stap(page), M = await page.evaluate(() => { const M = margeData(); return { nu: M.nu, c: M.contantNu }; }); const i = r.L.findIndex((x) => x[0] === 'nu'), som = r.L.slice(0, i).reduce((a, x) => a + x[1], 0);
    expect(Math.abs(som - r.L[i][1]), JSON.stringify(o)).toBeLessThanOrEqual(i); expect(Math.abs(M.nu - M.c - r.home)).toBeLessThan(0.02); const na = r.L.slice(i + 1, -1).reduce((a, x) => a + x[1], r.L[i][1]); expect(Math.abs(na - r.L[r.L.length - 1][1])).toBeLessThanOrEqual(4); }
});
test('18 · geld naar een Space: met de afspraak "eigen Space" is het de uitgave van dat potje, zonder afspraak een eigen regel met de naam', async ({ page }) => {
  const P = () => page.evaluate(() => { const D = zienData(), v = D.M.T.V.potjes.find((x) => x.k === 'uiteten'); return { over: D.over, P: D.P, rijen: D.rijen.filter((x) => x.k === 'space').map((x) => [x.l, x.v]), nog: D.M.potNog }; });
  await S.boot(page, {}); const a = await P(); await S.boot(page, { space: [['uiteten', 50], ['Hobby', 90]], afspSpace: 'uiteten' }); const b = await P(); expect(b.P).toBe(a.P); expect(b.over).toBe(a.over - 90); expect(b.rijen).toEqual([['Naar je Space hobby', -90]]); expect(Math.round(a.nog - b.nog)).toBe(50);
  const r = await stap(page); const L = r.L.filter((x) => x[0] === 'space'); expect(L.map((x) => x[1])).toEqual([-50, -90]); expect(L[0][2]).toContain('uiteten'); expect(L[1][2]).toContain('hobby');
  await S.boot(page, { space: [['uiteten', 50], ['Hobby', 90]] }); expect((await P()).over).toBe(a.over - 140);
});
test('19 · inleg buiten het plan telt mee bij naar sparen en beleggen', async ({ page }) => {
  const r = {}; for (const n of [1, 3]) { await S.boot(page, { peaks: n }); r[n] = await page.evaluate(() => { const D = zienData(); return [D.over, -D.rijen.find((x) => x.k === 'inleg').v]; }); } expect(r[3][1] - r[1][1]).toBe(200); expect(r[1][0] - r[3][0]).toBe(200);
});
test('20 · uitgeleend geld is een eigen regel die terugkomt: geen uitgave, geen inleg', async ({ page }) => {
  await S.boot(page, {}); const a = await page.evaluate(() => { const D = zienData(); return [D.over, D.P, D.uit, D.M.inleg]; }); await S.boot(page, { leen: 500 }); const b = await page.evaluate(() => { const D = zienData(); return [D.over, D.P, D.uit, D.M.inleg]; }); expect(b).toEqual(a);
  const r = await stap(page); expect(r.L.find((x) => x[0] === 'uitgeleend')[1]).toBe(-500); expect(r.L.find((x) => x[0] === 'uitgeleend')[2]).toContain('komt terug'); await page.evaluate(() => { closeSheet(); openMarge(); const d = document.querySelector('#sheet details'); if (d) d.open = true; }); await expect(page.locator('[data-opbouw="uitgeleend"]').first()).toContainText('Uitgeleend');
});
test('21 · de reiskostenvergoeding is geen inkomen: eigen regel in de kasstroom en bij Vervoer', async ({ page }) => {
  await S.boot(page, { verg: 300, uitgaven: [['vervoer', 120]], bud: { vervoer: 200 } }); const t = await top(page), sal = await page.evaluate(() => Math.round(margeData().salaris - margeData().verg)); expect(t.totaal).toBe(sal); const r = await stap(page); expect(r.L.find((x) => x[0] === 'salaris')[1]).toBe(sal); expect(r.L.find((x) => x[0] === 'vergoeding')[1]).toBe(300);
  await page.evaluate(() => { closeSheet(); openInsPotjesPeriode(); }); await expect(page.locator('[data-potvergoeding="300"]')).toHaveCount(1); await expect(page.locator('[data-potvergoeding]').locator('..')).toContainText('Vervoer');
});
test('22 · nergens in de schermtekst staat nog "Marge"; het woord draait mee met het teken', async ({ page }) => {
  for (const [o, w, n] of [[{ over: 400 }, 'Overschot', 'Tekort €'], [{ over: -400 }, 'Tekort', 'Overschot €']]) { await S.boot(page, o); const T = []; for (const s of ['dash', 'ins', 'vooruit', 'maand']) T.push(await page.evaluate((s) => { go(s); return document.querySelector('.screen.active').textContent; }, s)); for (const t of ['begrijpen', 'kiezen', 'terugblik']) T.push(await page.evaluate((t) => { gripKiesTab(t); return document.getElementById('s-maand').textContent; }, t)); const sh = (await stap(page)).t; T.push(sh); for (const x of T) expect(x).not.toMatch(/\bmarges?\b/i); expect(sh.trim().startsWith(w)).toBe(true); expect(sh).not.toContain(n); }
});
const laag = (page, k) => page.locator(`[data-laagdetail="${k}"]`);
test('23 · wat in Lagen en Fundament stond, staat in de uitklap op Plan; Kiezen opent daar de juiste laag', async ({ page }) => {
  await S.boot(page, { schuld: 1, na: "SET.assets[0].voorwaarden=true; SET.bufferNorm=8; SET.nfDoelVast=9000; save();" }); await page.evaluate(() => naarPlanLaag('beschermen')); expect(await page.evaluate(() => document.getElementById('s-vooruit').classList.contains('active'))).toBe(true); await expect(laag(page, 'beschermen')).toBeVisible();
  await expect(laag(page, 'beschermen').locator('[data-fundschuld]')).toContainText('€9.000 schuld'); await expect(laag(page, 'beschermen').locator('[data-laagnorm]')).toContainText('Nog tot je norm'); await page.evaluate(() => naarPlanLaag('reserveren', 'lagen')); await expect(laag(page, 'reserveren')).toBeVisible(); await expect(laag(page, 'beschermen')).toBeHidden(); await expect(laag(page, 'reserveren').locator('[data-lagenstroom]')).toHaveCount(1);
  await page.evaluate(() => naarPlanLaag('groeien')); await expect(laag(page, 'groeien').locator('[data-fundafweging="open"]')).toContainText('Autolening'); await laag(page, 'groeien').locator('[data-fundafwegingknop="door"]').click(); await expect(laag(page, 'groeien').locator('[data-fundafwegingkeuze="door"]')).toHaveCount(1);
  expect(await page.evaluate(() => document.getElementById('s-vooruit').textContent)).not.toMatch(/\d\/\d op plan/); const acts = await page.evaluate(() => gripCyc().kies.map((x) => String(x.act || ''))); expect(acts.filter((a) => /openGrip(Lagen|Fundament)\(/.test(a))).toEqual([]);
  const bron = kaalBron(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')); expect(bron).not.toMatch(/act:\s*['"`]openGrip(Lagen|Fundament)\(/);
});
test('24 · het aflosplan: leeg, met een reden zolang het niet kan, en daarna de datum waarop je vrij bent', async ({ page }) => {
  await S.boot(page, { schuld: 1 }); await page.evaluate(() => naarPlanLaag('beschermen')); await expect(page.locator('[data-fundschuld]')).toContainText('vrij in'); await page.click('[data-fundschuld]'); await page.click('[data-aflosplannieuw]'); expect(await page.inputValue('#apPm')).toBe(''); expect(await page.inputValue('#apElke')).toBe(''); await page.click('[data-aflosplanzet]'); expect(await page.evaluate(() => SET.aflosPlan || null)).toBe(null);
  await page.fill('#apNaam', 'Auto vrij'); await page.fill('#apPm', '200'); await page.fill('#apElke', '6'); await page.click('[data-aflosplanzet]');
  /* met de hand nagerekend: 9.000 tegen 9%, termijn 400, elke zes maanden 1.200 extra, de eerste in de zesde maand */
  const verwacht = await page.evaluate(() => { const S = aflosScenarios('ds568'); let s = S.rest, k = 0; for (; s > 0.005; k++) { if (k % 6 === 5) s -= Math.min(s, 1200); if (s <= 0.005) { k++; break; } s = s * 1.0075; s -= Math.min(s, 400); } const [y, m] = S.start.split('-').map(Number), i = y * 12 + m - 1 + k - 1; return Math.floor(i / 12) + '-' + String(i % 12 + 1).padStart(2, '0'); });
  await page.evaluate(() => openAflossen('ds568', 'plan')); const p = page.locator('[data-aflosplan]'); expect(await p.getAttribute('data-vrij')).toBe(verwacht); await expect(p).toContainText('Auto vrij'); await expect(p).toContainText('€1.200 elke 6 maanden'); await expect(p).toContainText('Zonder dit plan'); await expect(p).toContainText('€9.000');
  await page.evaluate(() => { closeSheet(); naarPlanLaag('beschermen'); }); await expect(page.locator('[data-aflosplanrij]')).toContainText('met je plan'); expect(await page.locator('[data-aflosplanrij]').getAttribute('data-aflosplanrij')).toBe(verwacht);
  await page.click('[data-fundschuld]'); await page.click('[data-aflosplanweg]'); expect(await page.evaluate(() => aflosPlanVan('ds568'))).toBe(null);
});
test('25 · tekenen en openen schrijft niets in je instellingen', async ({ page }) => {
  await S.boot(page, KAS); const f = () => page.evaluate(() => JSON.stringify([SET.kiesLaten || {}, SET.opvaltOorzaak || {}, SET.aflosPlan || {}, SET.margeVast || {}, SET.budgets])); const a = await f(); await page.evaluate(() => { renderMaand(); zienWaardoorTik(); openOpvaltPot('contant'); openOpvaltPotjes(); openMarge(); closeSheet(); naarPlanLaag('groeien'); }); expect(await f()).toBe(a);
});
