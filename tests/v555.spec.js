/* v555: Wat nu opvalt en Kloppen mijn gegevens. (1) het getal in de kop is wat je als signaal ziet plus "nog N"; (2) de vergelijking met de vorige
   periode staat er in elke stand; (3) "nog niet gezien" is een bron, twee bankwerkdagen na de verwachte dag, met een sheet dat de post noemt;
   (4) de telling van Kloppen mijn gegevens en het sheet lezen dezelfde lijst. Stand tests/v555-stand.js (GECONSTRUEERD, verzonnen namen). Klok 30 dec
   = de eerste dag waarop de posten van zondag 27 dec niet gezien zijn. Sabotages: tools/v555-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v555-stand');
const H = require('./v549-helpers');
const { kaalUit } = require('./bron-kaal');
const ZICHT = [[393, 740], [390, 844], [360, 700]];
const plat = (s) => String(s).replace(/\s+/g, ' ').trim();
const open = async (page, w, h, dag, o) => { await page.setViewportSize({ width: w, height: h }); await S.boot(page, dag, o); await S.zien(page); return S.kaart(page); };
const sheet = (page) => page.evaluate(() => ({ open: document.getElementById('sheetBg').classList.contains('show'), t: document.getElementById('sheet').innerText.replace(/\s+/g, ' ').trim(), id: (document.querySelector('#sheet > [id]') || {}).id || '' }));

/* v568: de kop draagt geen getal meer en Zien scrolt; wat blijft is dat elke melding een rij is of in "nog N" staat */
for (const [w, h] of ZICHT) test(`T1 · ${w} x ${h}: elke melding is een rij of staat in "nog N", en de potjevraag staat niet in de kopregel`, async ({ page }) => {
  const r = await open(page, w, h, '2026-12-30', { vvpot: 1 });
  const soorten = await page.evaluate(() => gripZienOpvaltItems(gripCyc()).map((x) => x.soort).sort());
  expect(soorten, 'de invoer: een potjevraag, de potjes en drie posten die niet gezien zijn').toEqual(['nietgezien', 'nietgezien', 'nietgezien', 'potjes', 'vvpot']);
  expect(r.kop).toBe('Wat nu opvalt'); expect([r.n, r.zicht.length + r.nog, r.nog]).toEqual([5, 5, r.inNog]); expect(r.kopLinks, 'geen link in de kopregel').toBe(0);
  expect(r.zicht).toContain('vvpot'); expect(r.zicht).toContain('potjes'); expect(r.tekst.join(' ')).toContain('Potje Belasting & boetes past niet'); expect(r.zonderTik).toBe(0);
  expect(await H.breuken(page, 'maand')).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
});
test('T1 · de volgorde van wijken: niet gezien, geld van je spaarrekening, de geldmeldingen (v568), de potjevraag, een melding met een handeling', async ({ page }) => {
  await S.boot(page, '2026-12-30');
  const r = await page.evaluate(() => { const L = [{ soort: 'overtemaken' }, { soort: 'vvpot' }, { soort: 'contant' }, { soort: 'potjes' }, { soort: 'spaargeld' }, { soort: 'nietgezien', key: 1 }, { soort: 'nietgezien', key: 2 }], n = (x) => x.soort + (x.key || '');
    return [6, 5, 4, 3, 2, 1].map((M) => opvaltVerdeel(L, M).zicht.map(n)); });
  const v = ['overtemaken', 'vvpot', 'contant', 'potjes', 'spaargeld', 'nietgezien1']; expect(r).toEqual([6, 5, 4, 3, 2, 1].map((n) => v.slice(0, n)));
});

/* v568: de vergelijking met de vorige periode staat in het scherm achter de melding, niet meer in de rij (tests/v568.spec.js); de korte rijen en het getal in de kop vervielen */
for (const [w, h] of ZICHT) test(`T2 · ${w} x ${h}: de vergelijking met de vorige periode is te lezen in het scherm achter het potje`, async ({ page }) => {
  await open(page, w, h, '2026-12-30', { vvpot: 1 });
  const c = await page.evaluate(() => { const c = opvaltContext('boodschappen'); openOpvaltPot('boodschappen'); return { nu: c.nu, vo: c.vo, d: c.d, drijver: c.drijver.naam }; });
  expect(c, 'de invoer, nagerekend uit de stand: Markt 63 -> 130 en Slagerij 60 erbij').toMatchObject({ d: 127 });
  const s = await sheet(page); expect(s.t).toContain('Vergeleken met vorige periode'); expect(s.t).toContain(c.drijver); expect(s.t).toMatch(new RegExp(`Meer dan toen \\+\\s?€${c.d}\\b`)); expect(s.t).toMatch(/gepland tot vandaag €|budget €/);
  expect(await page.evaluate(() => { const e = document.getElementById('sheet'); return e.scrollWidth - e.clientWidth; })).toBeLessThanOrEqual(0);
});

/* ronde 2 (gemeten door de gebruiker op de stand van 7 dec: "maak EUR 29,04 over van je spaarrekening" stond in "nog 3" achter een tempo-signaal) */
test('T8 · een melding met een handeling staat zichtbaar bovenaan, en de geldmelding wijkt eerst naar "nog N"', async ({ page }) => {
  const r = await open(page, 393, 740, '2026-12-30', { vvpot: 1, over: 1, tempo2: 1 });
  const it = await page.evaluate(() => gripZienOpvaltItems(gripCyc()).map((x) => x.soort));
  expect(it.filter((x) => x !== 'nietgezien'), 'de invoer, met de handeling voor de rest').toEqual(['overtemaken', 'vvpot', 'potjes']);
  expect(r.zicht[0]).toBe('overtemaken'); expect(r.tekst[0]).toContain('€29,04 aan Inrichting Voorbeeld betaald van Leefgeld'); expect(r.tekst[0]).toContain('maak €29,04 over van je spaarrekening');
  expect(r.zicht).toContain('vvpot'); expect(r.nogTekst).not.toContain('Inrichting'); expect(r.nogTekst).not.toContain('Potje Belasting'); expect(r.zicht.length + r.nog).toBe(it.length);
  const z = await page.evaluate(() => { const A = gripZienOpvaltItems(gripCyc()); return [3, 2, 1].map((M) => opvaltVerdeel(A, M).zicht.map((x) => x.soort)); });
  expect(z).toEqual([['overtemaken', 'vvpot', 'potjes'], ['overtemaken', 'vvpot'], ['overtemaken']]);
});
test('T9 · een onbekende soort hoort bij groep 1 en staat in de console; elke soort die de kaart kan maken staat in de tabel', async ({ page }) => {
  const fout = []; page.on('console', (m) => { if (m.type() === 'error' && m.text().includes('OPVALT_GROEP')) fout.push(m.text()); });
  await S.boot(page, '2026-12-30', { vvpot: 1, over: 1, tempo2: 1 }); await S.zien(page); expect(fout, 'de bekende soorten geven geen fout').toEqual([]);
  const r = await page.evaluate(() => { const L = [{ soort: 'verzonnen' }, { soort: 'nietgezien' }, { soort: 'potjes' }];
    return { g: opvaltWijk(L[0]), zicht: opvaltVerdeel(L, 1).zicht.map((x) => x.soort), bekend: Object.values(OPVALT_GROEP).flat() }; });
  expect(r.g).toBe(1); expect(r.zicht).toEqual(['potjes']); expect(fout.length).toBe(1); expect(fout[0]).toContain('verzonnen');
  const bron = await kaalUit(page, 'gripZienOpvaltItems', 'overTeMakenMeldingen', 'liqTochItems', 'bpMeldingen', 'opvaltGeld');
  const soorten = [...new Set([...JSON.stringify(bron).matchAll(/soort:'([a-z]+)'/g)].map((m) => m[1]))].sort();
  expect(soorten.length).toBeGreaterThan(8); expect(soorten.filter((s) => !r.bekend.includes(s))).toEqual([]); expect(new Set(r.bekend).size, 'elke soort in een groep').toBe(r.bekend.length);
});

/* zondag 27 dec, na tweede kerstdag: maandag 28 en dinsdag 29 dec zijn de twee bankwerkdagen */
test('T3 · een post van zondag 27 dec is pas op 30 dec "nog niet gezien", op Wat nu opvalt en op Inzichten', async ({ context }) => {
  const uit = {};
  for (const dag of ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30']) { const page = await context.newPage(); await S.boot(page, dag); await S.zien(page);
    uit[dag] = await page.evaluate(() => { const post = /Voorbeeld/, op = gripZienOpvaltItems(gripCyc()).filter((x) => x.soort === 'nietgezien'); go('ins'); renderIns();
      const v = document.querySelector('[data-insvastachter]'), tegel = v.textContent; openInsVast(); const L = [...document.querySelectorAll('#sheet [data-vastnogrij]')].map((e) => e.textContent.replace(/\s+/g, ' ')).filter((t) => post.test(t)); closeSheet();
      return { opvalt: op.filter((x) => post.test(x.naam)).length, alle: op.length, ins: +v.dataset.insvastachter, tegel, lijst: L }; });
    await page.close(); }
  for (const [dag, woord] of [['2026-12-27', 'verwacht vandaag'], ['2026-12-28', 'verwacht'], ['2026-12-29', 'verwacht']]) { const r = uit[dag];
    expect(r.opvalt, dag).toBe(0); expect(r.ins, dag + ': Inzichten telt hetzelfde').toBe(r.alle); expect(r.lijst, dag + ': de invoer, twee posten in de lijst').toHaveLength(2);
    for (const t of r.lijst) { expect(t).toContain('27 dec · ' + woord); expect(t).not.toContain('niet gezien'); if (dag !== '2026-12-27') expect(t).not.toContain('vandaag'); } }
  expect(uit['2026-12-27'].tegel).toContain('alles op tijd');
  const r = uit['2026-12-30']; expect(r.opvalt).toBe(2); expect(r.ins).toBe(r.alle); expect(r.tegel).toContain(`${r.alle} posten nog niet gezien`); for (const t of r.lijst) expect(t).toContain('nog niet gezien');
});

test('T3 · bankwerkdagen, geen kalenderdagen: een post van do 24 dec telt over Kerst en het weekend heen pas op 30 dec', async ({ page }) => {
  await S.boot(page, '2026-12-28');
  const lees = (dag) => page.evaluate((dag) => { const o = window.vandaagYMD; window.vandaagYMD = () => dag; try { return postNietGezien({ key: 'kerst', achter: true, verw: '2026-12-24', datum: '2026-12-24' }); } finally { window.vandaagYMD = o; } }, dag);
  /* vr 25 en za 26 zijn feestdagen, zo 27 weekend: de twee werkdagen zijn ma 28 en di 29 */
  expect([await lees('2026-12-24'), await lees('2026-12-27'), await lees('2026-12-28'), await lees('2026-12-29'), await lees('2026-12-30')]).toEqual([false, false, false, false, true]);
});

const NG = [['Zorgpolis Voorbeeld', '€164', '27 dec'], ['Regeling Voorbeeld', '€66', '27 dec']];
test('T4 · een tik op een post die niet gezien is opent een sheet met zijn naam, bedrag en dag, op de kaart en in "nog N", met de weg terug', async ({ page }) => {
  await open(page, 390, 1000, '2026-12-30', { geenTempo: 1 });
  const kaart = await page.evaluate(() => { const uit = []; for (const e of document.querySelectorAll('#gripOpvalt [data-opvaltsoort="nietgezien"]')) { e.click(); uit.push(document.getElementById('sheet').innerText.replace(/\s+/g, ' ')); closeSheet(); } return uit; });
  for (const [n, b, d] of NG) { const t = kaart.find((x) => x.includes(n)); expect(t, n + ' op de kaart').toContain(`${n} · ${b} · verwacht ${d}, nog geen afschrijving gezien`); expect(t).toMatch(/Al betaald.*Komt later.*Gestopt/); expect(t).not.toMatch(/huur|€0\b|Vaste last van/i); }
  /* v568: "nog N" klapt op zijn plek open; elke rij erin doet hetzelfde als op de kaart */
  await page.setViewportSize({ width: 360, height: 700 }); await S.boot(page, '2026-12-30', { vvpot: 1, over: 1 }); await S.zien(page);
  await page.locator('#gripOpvalt details[data-opvaltnog] > summary').click(); let s;
  for (const [n, b, d] of NG) { await page.locator('#gripOpvalt details [data-opvaltsoort="nietgezien"]', { hasText: n }).click(); s = await sheet(page);
    expect([s.open, s.id]).toEqual([true, 'nietGezien']); expect(s.t).toContain(`${n} · ${b} · verwacht ${d}, nog geen afschrijving gezien`); expect(s.t).not.toMatch(/huur|€0\b/i);
    expect(await page.locator('#nietGezien [data-ngkeuze].on, #nietGezien [data-ngkeuze]:not(.sec)').count(), 'niets voorgekozen').toBe(0); await page.evaluate(() => closeSheet());
    expect(await page.locator('#gripOpvalt details[data-opvaltnog]').evaluate((e) => e.open), 'nog N blijft open').toBe(true); }
});
test('T4 · een post die niet te vinden is: geen sheet met €0, geen rij, en een fout in de console', async ({ page }) => {
  await open(page, 390, 844, '2026-12-30', {}); const fout = []; page.on('console', (m) => { if (m.type() === 'error') fout.push(m.text()); });
  const r = await page.evaluate(() => { closeSheet(); document.getElementById('sheet').innerHTML = ''; openNietGezien('BESTAAT NIET', '2026-12-27'); openOnbetaald('BESTAAT NIET', '2026-12-27');
    return { open: document.getElementById('sheetBg').classList.contains('show'), t: document.getElementById('sheet').innerText, rijen: nietGezienUit([{ key: '', naam: 'Zonder sleutel', bedrag: 5, datum: '2026-12-20', achter: true }, { key: 'k', naam: 'Wel', bedrag: 5, datum: '2026-12-20', achter: true }]).map((x) => x.naam) }; });
  expect(r).toEqual({ open: false, t: '', rijen: ['Wel'] }); expect(fout.filter((t) => t.includes('niet gevonden'))).toHaveLength(3);
});
test('T4 · je antwoord werkt: betaald en gestopt halen de termijn weg, komt later zet hem op die dag', async ({ page }) => {
  await open(page, 390, 844, '2026-12-30', {});
  const K = 'ZORGPOLIS VOORBEELD';
  const stand = () => page.evaluate((K) => { const T = periodeTegelData(), x = T.vastLijst.filter((y) => y.key === K).map((y) => [y.datum, y.bedrag]); return { x, nog: T.vastNog, sig: nietGezienLijst().some((y) => y.key === K), krap: rekVoorstel().rekAlle.flatMap((r) => r.termAlle.filter((t) => t.key === K).map((t) => t.date)).filter((d) => d < '2027-01-25') }; }, K);
  const voor = await stand(); expect(voor).toMatchObject({ x: [['2026-12-27', 164]], sig: true, krap: ['2026-12-31'] });   // v562 (gemigreerd): de late termijn staat in het dagmodel op morgen
  await page.evaluate((K) => { openNietGezien(K, '2026-12-27'); window._ng.stap = 'later'; renderNietGezien(); document.querySelector('[data-nglaterdatum]').value = '2027-01-08'; nietGezienLater(); }, K);
  let r = await stand(); expect(r).toEqual({ x: [['2027-01-08', 164]], nog: voor.nog, sig: false, krap: ['2027-01-08'] });
  await page.evaluate(() => keuzeOngedaan()); expect(await stand(), 'ongedaan maken').toEqual(voor);
  await page.evaluate((K) => { const t = TX.find((x) => x.name === 'Slagerij Voorbeeld'); openNietGezien(K, '2026-12-27'); window._ng.stap = 'betaald'; renderNietGezien(); nietGezienBetaald(t.id); }, K);
  r = await stand(); expect(r).toMatchObject({ x: [], sig: false }); expect(r.nog).toBe(voor.nog - 164); await page.evaluate(() => keuzeOngedaan());
  await page.evaluate((K) => { openNietGezien(K, '2026-12-27'); nietGezienGestopt(); }, K); r = await stand(); expect(r).toMatchObject({ x: [], sig: false });
  expect(await page.evaluate((K) => postStatus(K).status, K)).toBe('gestopt');
});
test('T4 · komt later naar de volgende periode: weg uit deze, terug in die, en niet dubbel als hij intussen betaald is', async ({ page }) => {
  await open(page, 390, 844, '2026-12-30', {});
  const r = await page.evaluate(() => { const K = 'ZORGPOLIS VOORBEELD', x = { key: K }, ds = ['2026-12-27'], P = ['2026-12-24', '2027-01-24'], Q = ['2027-01-25', '2027-02-23'], u = {};
    u.zonder = termijnAntwoord(x, ds, ...P) === ds; SET.vastOnbetaald = { [K + '|2026-12-27']: { keuze: 'later', datum: '2027-01-26' } }; save();
    u.nu = [...termijnAntwoord(x, ds, ...P)]; u.volg = [...termijnAntwoord(x, ['2027-01-27'], ...Q)];
    SET.vastOnbetaald[K + '|2027-01-26'] = { keuze: 'betaald', tx: 'x' }; u.keten = [...termijnAntwoord(x, ['2027-01-27'], ...Q)]; delete SET.vastOnbetaald[K + '|2027-01-26'];
    const t = { id: '', date: '2026-12-29', amount: -164, acc: TX.find((y) => y.name === 'Zorgpolis Voorbeeld').acc, name: 'Zorgpolis Voorbeeld', desc: 'SEPA INCASSO Zorgpolis Voorbeeld', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); save();
    u.betaald = [...termijnAntwoord(x, ['2027-01-27'], ...Q)]; return u; });
  expect(r).toEqual({ zonder: true, nu: [], volg: ['2027-01-26', '2027-01-27'], keten: ['2027-01-27'], betaald: ['2027-01-27'] });
});
test('T4 · de huur zelf: het sheet noemt de partij en het bedrag, en Gestopt opent de stop-vraag met een weg terug', async ({ page }) => {
  await open(page, 390, 844, '2026-12-30', {});
  const x = await page.evaluate(() => nietGezienLijst().find((y) => y.key.startsWith('woning|'))); expect(x, 'de invoer').toMatchObject({ bedrag: 300, datum: '2026-12-25' });
  await page.evaluate((x) => { openNietGezien(x.key, x.datum); }, x); expect((await sheet(page)).t).toContain('Nathaniel Cathalina · €300 · verwacht 25 dec');
  await page.locator('[data-ngkeuze="gestopt"]').click(); expect((await sheet(page)).id).toBe('woningStop'); await page.locator('#woningStop .btn.sec').click(); expect((await sheet(page)).id).toBe('nietGezien');
});

/* de meldingen in de stand komen uit gestopte posten; voor deel 4 telt alleen wat gegevensTelling() geeft, dus de vragen en meldingen worden daar gezet */
const alleen = (page, Q, G) => page.evaluate(({ Q, G }) => { if (!Q) gegevensOpen = () => []; const C = gripCyclus; gripCyclus = function () { if (!C.x) { C.x = 1; gripAdminItems = () => []; /* v558: ook de administratie telt mee */ } const c = C.apply(this, arguments); c.gegevens = c.gegevens.filter((x) => G && x.id.startsWith('actie:')); return c; }; }, { Q, G });
test('T5 · 0 vragen en 1 melding: "alle vragen" opent een sheet met die melding, en een tik daarop zegt wat je doet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await S.boot(page, '2026-12-30', { actie: 1 }); await alleen(page, false, true); await S.zien(page);
  const n = await page.evaluate(() => vragenLijst().length); expect(n).toBe(1);   /* v568: de telling staat op Home */
  await page.evaluate(() => openGegevensVragen('alle'));   /* v566: met een melding is er geen rij "Alle vragen"; het sheet is hetzelfde */
  let s = await sheet(page); expect([s.open, s.id]).toEqual([true, 'gegevensSheet']); expect(s.t).toContain('Verhoog je automatische overboeking naar Reserveringen naar €298'); expect(await page.locator('#gegevensSheet [data-gegevenskies]').count()).toBe(1);
  await page.locator('#gegevensSheet [data-gegevenskies]').click(); s = await sheet(page); expect([s.open, s.id]).toEqual([true, 'overboekActie']); expect(s.t).toContain('€298'); const uitSheet = s.t;
  await page.evaluate(() => closeSheet()); await page.evaluate(() => { go('dash'); save(); renderDash(); });   /* de stand is vervangen, dus Home opnieuw */ await page.locator('#homeVragen [data-vraagrij]').click(); s = await sheet(page); expect(s.t, 'op Home doet de tik hetzelfde').toBe(uitSheet);
});
test('T5 · 0 vragen en 0 meldingen: geen kaart en geen knop', async ({ page }) => {
  await S.boot(page, '2026-12-30'); await alleen(page, false, false); await S.zien(page);
  expect(await page.locator('#gripGegevens, #gripVragen').count()).toBe(0); expect(await page.evaluate(() => vragenLijst().length)).toBe(0);
});
test('T5 · de telling op de kaart is het aantal items in het sheet, met vragen en meldingen, en elk item is te tikken', async ({ page }) => {
  await S.boot(page, '2026-12-30', { actie: 1 }); await S.zien(page);
  const r = await page.evaluate(() => { renderDash(); const n = +document.getElementById('homeVragen').dataset.vragenn, Q = gegevensTelling().Q.length; openGegevensVragen(); const s = document.getElementById('gegevensSheet');
    return { n, Q, sheet: s.querySelectorAll('[data-vraagwrap]').length + s.querySelectorAll('[data-gegevenskies]').length, dood: [...document.querySelectorAll('#gegevensSheet [data-gegevenskies]')].filter((e) => !e.getAttribute('onclick') && !e.dataset.kieswacht).length }; });
  expect(r.Q, 'de invoer: ook vragen').toBeGreaterThan(0); expect(r.sheet).toBe(r.n); expect(r.n).toBeGreaterThan(r.Q); expect(r.dood).toBe(0);
});
