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

for (const [w, h] of ZICHT) test(`T1 · ${w} x ${h}: het getal in de kop is het aantal rijen plus "nog N", en de potjevraag staat niet in de kopregel`, async ({ page }) => {
  const r = await open(page, w, h, '2026-12-30', { vvpot: 1 });
  const soorten = await page.evaluate(() => gripZienOpvaltItems(gripCyc()).map((x) => x.soort).sort());
  expect(soorten, 'de invoer: een potjevraag, een tempo-signaal en drie posten die niet gezien zijn').toEqual(['nietgezien', 'nietgezien', 'nietgezien', 'tempo', 'vvpot']);
  expect(r.kop).toBe('WAT NU OPVALT · 5'); expect(r.zicht.length + r.nog).toBe(5); expect(r.kopLinks, 'geen link in de kopregel').toBe(0); expect(r.kop).not.toContain('Potje');
  expect(r.tekst.join(' ') + r.nogTekst, 'de potjevraag is een rij of staat in "nog N"').toContain('Potje Belasting & boetes past niet');
  expect(r.zicht, 'ronde 2: de potjevraag wijkt na de tempo-signalen, dus bij een rij blijft zij staan').toContain('vvpot');
  if (h > 700) expect(r.zicht).toContain('tempo'); else expect(r.nogTekst, 'op 360 x 700 past een rij').toContain('Boodschappen boven tempo');
  const p = await H.pas(page, 'maand'); console.log(`V555 ${w}x${h} bodem ${p.bodem}/${p.grens} ${JSON.stringify(r.zicht)} nog ${r.nog}`);
  expect(p.bodem).toBeLessThanOrEqual(p.grens); expect(p.scrollH).toBeLessThanOrEqual(p.clientH); expect(await H.breuken(page, 'maand')).toEqual([]); expect(await H.onderViewport(page, 'maand')).toEqual([]);
});
test('T1 · de volgorde van wijken (ronde 2): niet gezien, een tempo zonder vergelijking, een tempo met, de potjevraag, een melding met een handeling', async ({ page }) => {
  await S.boot(page, '2026-12-30');
  const r = await page.evaluate(() => { const L = [{ soort: 'overtemaken' }, { soort: 'vvpot' }, { soort: 'tempo', ctx: {}, k: 'a' }, { soort: 'tempo', k: 'b' }, { soort: 'nietgezien', key: 1 }, { soort: 'nietgezien', key: 2 }], n = (x) => x.soort + (x.k || x.key || '');
    return [6, 5, 4, 3, 2, 1].map((M) => opvaltVerdeel(L, M).zicht.map(n)); });
  expect(r).toEqual([['overtemaken', 'vvpot', 'tempoa', 'tempob', 'nietgezien1', 'nietgezien2'], ['overtemaken', 'vvpot', 'tempoa', 'tempob', 'nietgezien1'], ['overtemaken', 'vvpot', 'tempoa', 'tempob'], ['overtemaken', 'vvpot', 'tempoa'], ['overtemaken', 'vvpot'], ['overtemaken']]);
});

for (const [w, h] of ZICHT) test(`T2 · ${w} x ${h}: de vergelijking met de vorige periode is te lezen, en er staat geen verborgen regel in de pagina`, async ({ page }) => {
  /* ronde 2: op 360 x 700 past een rij en die is met een potjevraag voor de vraag; de vergelijking wordt daar zonder de vraag gemeten */
  const r = await open(page, w, h, '2026-12-30', { vvpot: h > 700 });
  const c = await page.evaluate(() => { const c = opvaltContext('boodschappen'); return { nu: c.nu, vo: c.vo, d: c.d }; });
  expect(c, 'de invoer, nagerekend uit de stand: Markt 63 -> 130 en Slagerij 60 erbij').toMatchObject({ d: 127 });
  const t = r.tekst[r.zicht.indexOf('tempo')];
  expect(t).toMatch(new RegExp(`vorige (periode )?€${c.vo}\\b`)); expect(t).toContain(`+€${c.d}`);
  expect(r.verg).toHaveLength(1); expect(r.verg[0].in, 'niet afgekapt').toBe(true); expect(r.verborgen).toBe(0);
});
test('T2 · krap: "€72 van €521 · vorige €63 (+€9)" in de subregel, het tempo en de drijver in het sheet en de title', async ({ page }) => {
  await open(page, 393, 740, '2026-12-30', { vvpot: 1 });
  const r = await page.evaluate(() => { const C = gripCyc(), h = document.createElement('div'); h.innerHTML = gripZienWatNuOpvalt(C, 2, 1, true); const e = h.querySelector('[data-opvaltsoort="tempo"]'), c = opvaltContext('boodschappen');
    return { t: e.querySelector('[data-opvaltr2]').textContent, r3: e.querySelectorAll('[data-opvaltr3]').length, titel: e.title, c: [c.nu, c.vo, c.d], drijver: c.drijver.naam }; });
  expect(plat(r.t)).toBe(`€${r.c[0]} van €421 · vorige €${r.c[1]} (+€${r.c[2]})`); expect(r.r3).toBe(0); expect(r.titel).toContain('tempo €'); expect(r.titel).toContain(r.drijver);
  await page.evaluate(() => openOpvaltWaarom('boodschappen')); const s = await sheet(page); expect(s.t).toContain('tempo €'); expect(s.t).toContain(r.drijver);
});
test('T2 · de kop noemt "beter dan vorige keer" alleen vanaf 1', async ({ page }) => {
  const r = await open(page, 390, 844, '2026-12-30', {}); expect(r.kop).not.toContain('beter');
  const k = await page.evaluate(() => { const oud = opvaltContext; opvaltContext = (k) => { const c = oud(k); return Object.assign({}, c, { d: -5 }); }; const h = document.createElement('div'); h.innerHTML = gripZienWatNuOpvalt(gripCyc()); opvaltContext = oud; return h.querySelector('[data-opvaltkop]').textContent; });
  expect(k).toContain('· 1 beter dan vorige keer');
});

/* ronde 2 (gemeten door de gebruiker op de stand van 7 dec: "maak EUR 29,04 over van je spaarrekening" stond in "nog 3" achter een tempo-signaal) */
test('T8 · 393 x 740: een melding met een handeling staat zichtbaar bovenaan, en de tempo-signalen wijken eerst naar "nog N"', async ({ page }) => {
  const r = await open(page, 393, 740, '2026-12-30', { vvpot: 1, over: 1, tempo2: 1 });
  const it = await page.evaluate(() => gripZienOpvaltItems(gripCyc()).map((x) => x.soort + (x.ctx ? '+' : '')));
  expect(it.filter((x) => x !== 'nietgezien'), 'de invoer, met de handeling voor de tempo-signalen').toEqual(['overtemaken', 'vvpot', 'tempo+', 'tempo+']);
  expect(r.zicht[0]).toBe('overtemaken'); expect(r.tekst[0]).toContain('€29,04 aan Inrichting Voorbeeld betaald van Leefgeld'); expect(r.tekst[0]).toContain('maak €29,04 over van je spaarrekening');
  expect(r.zicht).toContain('vvpot'); expect(r.nogTekst).toContain('Uit eten & café boven tempo'); expect(r.nogTekst).not.toContain('Inrichting'); expect(r.nogTekst).not.toContain('Potje');
  expect(r.zicht.length + r.nog).toBe(it.length); const p = await H.pas(page, 'maand'); expect(p.bodem).toBeLessThanOrEqual(p.grens);
  /* met steeds minder plaats: de tempo-signalen gaan voor de potjevraag weg, en de handeling blijft als laatste over */
  const z = await page.evaluate(() => { const A = gripZienOpvaltItems(gripCyc()); return [4, 3, 2, 1].map((M) => opvaltVerdeel(A, M).zicht.map((x) => x.soort)); });
  expect(z).toEqual([['overtemaken', 'vvpot', 'tempo', 'tempo'], ['overtemaken', 'vvpot', 'tempo'], ['overtemaken', 'vvpot'], ['overtemaken']]);
});
test('T9 · een onbekende soort hoort bij groep 1 en staat in de console; elke soort die de kaart kan maken staat in de tabel', async ({ page }) => {
  const fout = []; page.on('console', (m) => { if (m.type() === 'error' && m.text().includes('OPVALT_GROEP')) fout.push(m.text()); });
  await S.boot(page, '2026-12-30', { vvpot: 1, over: 1, tempo2: 1 }); await S.zien(page); expect(fout, 'de bekende soorten geven geen fout').toEqual([]);
  const r = await page.evaluate(() => { const L = [{ soort: 'verzonnen' }, { soort: 'nietgezien' }, { soort: 'tempo' }];
    return { g: opvaltWijk(L[0]), zicht: opvaltVerdeel(L, 1).zicht.map((x) => x.soort), bekend: Object.values(OPVALT_GROEP).flat() }; });
  expect(r.g).toBe(1); expect(r.zicht).toEqual(['tempo']); expect(fout.length).toBe(1); expect(fout[0]).toContain('verzonnen');
  const bron = await kaalUit(page, 'gripZienOpvaltItems', 'overTeMakenMeldingen', 'liqTochItems', 'bpMeldingen', 'margeTempoItem');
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
  await page.setViewportSize({ width: 360, height: 700 }); await S.boot(page, '2026-12-30', { vvpot: 1, over: 1 }); await S.zien(page);   // ronde 2: met een melding met een handeling staat de potjevraag in "nog N"
  const nog = page.locator('[data-opvaltnogsheet]'); await nog.click(); let s = await sheet(page); expect([s.open, s.id]).toEqual([true, 'opvaltNogSheet']);
  for (const [n, b, d] of NG) { await page.locator('#opvaltNogSheet [data-opvaltsoort="nietgezien"]', { hasText: n }).click(); s = await sheet(page);
    expect([s.open, s.id]).toEqual([true, 'nietGezien']); expect(s.t).toContain(`${n} · ${b} · verwacht ${d}, nog geen afschrijving gezien`); expect(s.t).not.toMatch(/huur|€0\b/i);
    expect(await page.locator('#nietGezien [data-ngkeuze].on, #nietGezien [data-ngkeuze]:not(.sec)').count(), 'niets voorgekozen').toBe(0);
    await page.locator('[data-ngkeuze="betaald"]').click(); await page.locator('[data-nogterug]').click(); s = await sheet(page); expect([s.open, s.id], 'terug in het nog-sheet, ook na een stap').toEqual([true, 'opvaltNogSheet']); }
  await page.locator('#opvaltNogSheet [data-opvaltsoort="vvpot"]').click(); s = await sheet(page); expect(s.id).toBe('vvPotVraag'); expect(s.t).toContain('Terug naar nog');
  await page.evaluate(() => { closeSheet(); openOpvaltWaarom('boodschappen'); }); expect(await page.locator('[data-nogterug]').count(), 'niet buiten het nog-sheet').toBe(0);
});
test('T4 · een rij in "nog N" die naar een plek op Grip leidt sluit het sheet', async ({ page }) => {
  await open(page, 360, 700, '2026-12-30', { vvpot: 1 });
  const r = await page.evaluate(() => { window._opvaltNog = { n: 1, html: '<div id="proef" onclick="gripKiesTab(\'begrijpen\');opvaltNogNa()">x</div>' }; openOpvaltNog(); document.getElementById('proef').click(); return [document.getElementById('sheetBg').classList.contains('show'), window._gripTab]; });
  expect(r).toEqual([false, 'begrijpen']);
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
  const n = await page.evaluate(() => +document.getElementById('gripVragen').dataset.gripvragen); expect(n).toBe(1);
  await page.evaluate(() => openGegevensVragen('alle'));   /* v566: met een melding is er geen rij "Alle vragen"; het sheet is hetzelfde */
  let s = await sheet(page); expect([s.open, s.id]).toEqual([true, 'gegevensSheet']); expect(s.t).toContain('Verhoog je automatische overboeking naar Reserveringen naar €298'); expect(await page.locator('#gegevensSheet [data-gegevenskies]').count()).toBe(1);
  await page.locator('#gegevensSheet [data-gegevenskies]').click(); s = await sheet(page); expect([s.open, s.id]).toEqual([true, 'overboekActie']); expect(s.t).toContain('€298'); const uitSheet = s.t;
  await page.evaluate(() => closeSheet()); await page.locator('#gripVragen').click(); await page.evaluate(() => { save(); renderDash(); });   /* de stand is vervangen, dus Home opnieuw */ await page.locator('#homeVragen [data-vraagrij]').click(); s = await sheet(page); expect(s.t, 'op Home doet de tik hetzelfde').toBe(uitSheet);
});
test('T5 · 0 vragen en 0 meldingen: geen kaart en geen knop', async ({ page }) => {
  await S.boot(page, '2026-12-30'); await alleen(page, false, false); await S.zien(page);
  expect(await page.locator('#gripGegevens, #gripVragen').count()).toBe(0);
});
test('T5 · de telling op de kaart is het aantal items in het sheet, met vragen en meldingen, en elk item is te tikken', async ({ page }) => {
  await S.boot(page, '2026-12-30', { actie: 1 }); await S.zien(page);
  const r = await page.evaluate(() => { const n = +document.getElementById('gripVragen').dataset.gripvragen, Q = gegevensTelling().Q.length; openGegevensVragen(); const s = document.getElementById('gegevensSheet');
    return { n, Q, sheet: s.querySelectorAll('[data-vraagwrap]').length + s.querySelectorAll('[data-gegevenskies]').length, dood: [...document.querySelectorAll('#gegevensSheet [data-gegevenskies]')].filter((e) => !e.getAttribute('onclick') && !e.dataset.kieswacht).length }; });
  expect(r.Q, 'de invoer: ook vragen').toBeGreaterThan(0); expect(r.sheet).toBe(r.n); expect(r.n).toBeGreaterThan(r.Q); expect(r.dood).toBe(0);
});
