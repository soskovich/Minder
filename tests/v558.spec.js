/* v558: KIEZEN IS HOOGUIT DRIE KEUZES MET EEN EFFECT IN EURO'S, EEN AFSPRAAK PER GEDRAG, EN EEN CATALOGUS MET STERKTE.
   Sabotages: tools/v558-sab.json. */
const { test, expect } = require('./klok');
const fs = require('fs');
const { pinDatum } = require('./vaste-dag');
const S = require('./v558-stand'), S7 = require('./v557-stand'), H = require('./v549-helpers');
const eur = (t) => +String(t).replace(/[^\d]/g, '');

test.describe('deel 1: Kiezen', () => {
  test('T1 hooguit drie keuzes, op effect in euro\'s, met soort, effect en laten lopen als laatste', async ({ page }) => {
    await S.boot(page); await S.tab(page, 'kiezen');
    const r = await page.evaluate(() => { const lees = (root, sel) => [...root.querySelectorAll(sel)].map((e) => ({ id: e.dataset.kieskeuze, eur: +e.dataset.kieseur, titel: e.querySelector('[data-kiestitel]').textContent, door: (e.querySelector('[data-kieswaardoor]') || {}).textContent, open: e.open,
        opties: [...e.querySelectorAll('[data-kiesoptie]')].map((b) => ({ type: b.dataset.kiesoptie, effect: b.querySelector('[data-kieseffect]').textContent.trim(), eur: b.dataset.kieseur == null ? null : +b.dataset.kieseur, tekst: b.querySelector('[data-kiesopttekst]').textContent.trim(), aan: b.querySelector('input').checked })) }));
      const zicht = lees(document, '#gripKiesOpen [data-kieskeuze]'), nog = document.querySelector('[data-kiesnog]'), tabN = (document.querySelector('[data-tabkeuzes]') || {}).dataset;
      openKiesNog(); const rest = lees(document, '#gripKiesOpen [data-kieskeuze]').slice(zicht.length);
      /* v565: een keuze tegelijk draagt haar opties; een tik op een rij zet die keuze open */
      for (const x of [...zicht, ...rest]) { kiesKies(x.id); x.opties = lees(document, '[data-kiesfocus]')[0].opties; }
      return { zicht, nog: nog ? +nog.dataset.kiesnog : 0, rest, tabN: tabN ? +tabN.tabkeuzes : 0, L: kiesKeuzes(gripCyc()).map((x) => x.id), marge: Math.round(margeData().marge) }; });
    const alle = r.zicht.concat(r.rest);
    expect(alle.length).toBeGreaterThanOrEqual(5);
    expect(r.zicht).toHaveLength(3); expect(r.nog).toBe(alle.length - 3); expect(alle.map((x) => x.id)).toEqual(r.L); expect(r.tabN).toBe(alle.length);
    /* de volgorde uit de opties zelf: het grootste effect zonder laten lopen */
    const KR = await page.evaluate(() => kiesKeuzes(gripCyc()).map((x) => x.vanaf || null)), nK = KR.filter(Boolean).length; expect(KR.slice(nK).every((v) => v === null)).toBe(true);   // v565: eerst wat een datum heeft
    const eff = alle.map((x) => Math.max(0, ...x.opties.filter((o) => o.type !== 'laten').map((o) => Math.abs(o.eur || 0))));
    expect(eff).toEqual(alle.map((x) => x.eur)); expect(eff.slice(nK)).toEqual(eff.slice(nK).sort((a, b) => b - a)); expect(new Set(eff).size).toBeGreaterThan(2);
    for (const x of alle) { expect(x.titel.trim(), x.id).not.toBe(''); expect(x.opties.length, x.id).toBeGreaterThanOrEqual(2); expect(x.opties.length, x.id).toBeLessThanOrEqual(4);
      for (const o of x.opties) { expect(['overboeking', 'grens', 'gedrag', 'bijstellen', 'laten']).toContain(o.type); expect(o.effect, x.id).not.toBe(''); expect(o.tekst).not.toBe(''); expect(o.aan).toBe(false); }
      expect(x.opties.filter((o) => o.type === 'laten')).toHaveLength(1); expect(x.opties[x.opties.length - 1].tekst).toBe('Laat het lopen'); }
    /* een grens: de Marge nu en na, uit dezelfde margeData() */
    const g = alle.flatMap((x) => x.opties).find((o) => o.type === 'grens'); expect(g.effect).toContain((r.marge < 0 ? 'Tekort €' : 'Overschot €') + Math.abs(r.marge).toLocaleString('nl-NL')); expect(eur(g.effect.split('→')[1])).toBe(Math.abs(r.marge + g.eur));
  });
  test('T1b laten lopen haalt de keuze weg tot het effect groeit, met ongedaan maken, en staat onder Eerder gekozen', async ({ page }) => {
    await S.boot(page); await S.tab(page, 'kiezen');
    const r = await page.evaluate(() => { const L = () => kiesKeuzes(gripCyc()), x = L().find((k) => k.id.startsWith('pot:')), n = L().length; kiesLaat(x.id); const na = L().length, weg = !L().some((k) => k.id === x.id); const t = !!document.querySelector(`#gripKiesEerder [data-kieslatenrij="${x.id}"]`);
      const P = eraEenheidNu().start; /* v568: bij een potje telt waar het op uitkomt (bedrag); terug bij 25% en minstens EUR 25 meer dan bij je keuze */ const B0 = SET.kiesLaten[P][x.id].bedrag; if (!(B0 > 60)) throw new Error('invoer: een bedrag van boven EUR 60, nu ' + B0); SET.kiesLaten[P][x.id].bedrag = B0 / 2; save(); renderMaand(); const terug = L().some((k) => k.id === x.id); SET.kiesLaten[P][x.id].bedrag = B0; save(); renderMaand(); keuzeOngedaan(); return { n, na, weg, t, terug, eind: L().length }; });
    expect(r).toEqual({ n: r.n, na: r.n - 1, weg: true, t: true, terug: true, eind: r.n });
  });
  test('T2 de krap-keuze is reserverenOordeel(): dezelfde rekening, hetzelfde bedrag, dezelfde bronnen', async ({ page }) => {
    await S7.boot(page, { over: { [S7.BET]: -200, [S7.LEEF]: 300, [S7.MAIN]: 0 } }); await S.tab(page, 'kiezen');
    const r = await page.evaluate(() => { const O = reserverenOordeel(), e = document.querySelector('[data-kiessoort="krap"]'), o = e.querySelector('[data-kiesoptie="overboeking"]'); return { O: { stand: O.stand, naam: O.krap.naam, bedrag: euro0(-O.krap.laagst), dag: liqDag(O.krap.dag), delen: O.stap.delen.map((d) => `${euro0(d.bedrag)} van ${d.naam}`), voor: liqDag(O.stap.voor) }, titel: e.querySelector('[data-kiestitel]').textContent, tekst: o.querySelector('[data-kiesopttekst]').textContent, effect: o.querySelector('[data-kieseffect]').textContent, laten: e.querySelector('[data-kiesoptie="laten"] [data-kieseffect]').textContent }; });
    expect(r.O.stand).toBe('achter'); expect(r.titel).toBe(`${r.O.naam} komt ${r.O.bedrag} tekort op ${r.O.dag}`);
    expect(r.O.delen).toEqual(['€200 van Leefgeld']); expect(r.tekst).toBe('Vul €200 aan van Leefgeld'); expect(r.effect).toBe('€200 minder op Leefgeld'); expect(r.laten).toBe(`Je betaalrekening komt op −${r.O.bedrag}`);
    await page.locator('[data-kiesfocus] [data-kiesoptie="overboeking"] input').check(); await page.click('[data-kiesbevestig]'); expect(await page.evaluate(() => [!!SET.betaalPlan, SET.kiesOver.map((o) => [o.bedrag, rekNaam(o.van)])])).toEqual([false, [[200, 'Leefgeld']]]);
  });
  test('T3 administratie staat in Kloppen mijn gegevens, Je gedrag daarna in Terugblik', async ({ page }) => {
    await S.boot(page, { opname: true, vices: true });
    await page.evaluate(() => { const P = eraEenheidNu(); SET.afspraken.push({ id: 'afr', ts: 30, op: '2026-12-24', sinds: '2026-12', soort: 'gedrag', oorzaak: 'gevoel', cat: 'uiteten', titel: 'Uit eten: eerst 10 minuten', wat: 'Wacht 10 minuten.', van: '2026-12', tot: '2027-01' }); save(); });
    await S.tab(page, 'kiezen');
    const r = await page.evaluate(() => { const K = document.getElementById('gripKiezenKaart').textContent, W = weekmOpen().length, G = gegevensTelling(gripCyc()); openGegevensVragen(); const sh = document.getElementById('sheet').textContent, rijen = document.querySelectorAll('#sheet [data-gegevenskies]').length; closeSheet();
      gripKiesTab('terugblik'); const T = document.querySelector('[data-terugeerder]').textContent; return { K, W, n: G.n, ids: G.G.map((x) => x.id), sh, rijen, gn: G.G.length, T }; });
    expect(r.W).toBeGreaterThanOrEqual(1); expect(r.ids).toContain('adm:kiesopnbron'); expect(r.ids.filter((x) => x.startsWith('adm:week:') || x === 'adm:kas')).toHaveLength(r.W); expect(r.ids).toContain('adm:kas');
    expect(r.rijen).toBe(r.gn);
    for (const t of ['Waar kwam deze opname uit', 'Hoeveel contant heb je nog']) { expect(r.K).not.toContain(t); expect(r.sh).toContain(t); }
    for (const t of ['Je gedrag daarna', 'Weekmeting', 'Kloppen mijn gegevens']) expect(r.K).not.toContain(t);
    /* ook niet achter "nog N": de hele lijst */
    expect(await page.evaluate(() => kiesKeuzes(gripCyc()).filter((x) => /opname|contant heb je|weekmeting/i.test(x.titel + ' ' + x.waardoor) || /^kiesop|^adm:/.test(x.id)).map((x) => x.id))).toEqual([]);
    expect(r.K).toContain('Eerder gekozen deze periode'); expect(r.T).toContain('Je gedrag daarna'); expect(r.T).not.toContain('Al gekozen');
    /* de vragen doen het vanuit het sheet */
    await page.evaluate(() => openWeekmSheet()); await page.fill('#weekKasInput', '35'); await page.click('[data-weekkasbewaar]'); expect(await page.evaluate(() => gegevensTelling(gripCyc()).G.some((x) => x.id === 'adm:kas'))).toBe(false);
    await page.evaluate(() => openKiesKaart('kiesopnbron')); await expect(page.locator('#kiesKaart')).toContainText('opname');
  });
});

test.describe('deel 2: afspraken', () => {
  test('T4 twee afspraken op een categorie worden een; de oudere staat in het logboek en geen meting gaat verloren', async ({ page }) => {
    await S.boot(page, { vices: true });
    const voor = await page.evaluate(() => ({ wm: JSON.stringify(SET.weekMeting), log: JSON.stringify(SET.weekMetingLog), n: SET.afspraken.length }));
    await S.herlaad(page); await S.tab(page, 'kiezen');
    const r = await page.evaluate(() => { const A = Object.fromEntries(SET.afspraken.map((a) => [a.id, a])), rij = [...document.querySelectorAll('[data-afsprij]')].map((e) => e.dataset.afsprij); const vorige = gripAfsprakenPeriode(periodeVan('2026-12-20')).afspraken.map((x) => x.a.id); go('logboek'); const L = document.querySelector('[data-logafspraak="afoud"]');
      return { n: SET.afspraken.length, wm: JSON.stringify(SET.weekMeting), log: JSON.stringify(SET.weekMetingLog), oud: A.afoud && A.afoud.herzien, nieuw: A.afnieuw.herzien || null, rij, vorige, L: L ? L.textContent.replace(/\s+/g, ' ') : null }; });
    expect(r.n).toBe(voor.n); expect(r.wm).toBe(voor.wm); expect(r.log).toBe(voor.log);
    expect(r.nieuw).toBe(null); expect(r.oud).toMatchObject({ hoe: 'samengevoegd', met: 'afnieuw' }); expect(r.rij).toEqual(['afnieuw']);
    expect(r.L).toContain('samengevoegd met Vices: een afspraak voor Kiosk Voorbeeld'); expect(r.vorige.sort()).toEqual(['afnieuw', 'afoud']);   // de vorige periode houdt de meting van beide
  });
  test('T5 mis: een zin over wat werkt, drie keuzes, en sterker maken toont alleen sterkere items', async ({ page }) => {
    await S.boot(page, { vices: true }); await S.herlaad(page); await S.tab(page, 'kiezen');
    const r = await page.evaluate(() => { const e = document.querySelector('[data-afsprij="afnieuw"]'); return { st: e.dataset.afspstatus, zin: e.querySelector('[data-afspmiszin]').textContent, k: [...e.querySelectorAll('[data-afspmiskeuze]')].map((b) => b.textContent.split('›')[0].trim()), tel: e.querySelector('[data-afspwinkeltel]').textContent, stips: e.querySelectorAll('[data-afspstip]').length }; });
    expect(r.st).toBe('mis'); expect(r.zin).toBe('De winkelgrens werkt, het bedrag nog niet.'); expect(r.k).toEqual(['sterker maken', 'bijstellen', 'stoppen']); expect(r.tel).toContain('deze periode 0×, vorige periode 4×, daarvoor 12×'); expect(r.stips).toBe(5);
    /* een enkele afspraak: alleen strikt sterkere items (met onderdelen: T10) */
    await page.evaluate(() => { SET.afspraken = SET.afspraken.filter((a) => a.id !== 'afoud'); });
    const cat = (id, mech) => page.evaluate(([id, mech]) => { const a = SET.afspraken.find((x) => x.id === id); if (mech) a.mech = mech; save(); openCatalogus(a.cat, id); const rang = { zwak: 0, gemiddeld: 1, sterk: 2 }; const I = [...document.querySelectorAll('[data-catitem]')].map((e) => rang[e.dataset.catsterkte]); return { nu: rang[afspSterkte(a)], I, alle: afspItems(a.cat).map((i) => rang[i.sterkte]), geen: !!document.querySelector('[data-catgeensterker]') }; }, [id, mech]);
    const zwak = await cat('afnieuw', 'wilskracht'); expect(zwak.nu).toBe(0); expect(zwak.I.length).toBeGreaterThan(1); expect(zwak.I.every((x) => x > 0)).toBe(true); expect(zwak.alle.filter((x) => x === 0).length).toBeGreaterThan(0);
    const mid = await cat('afnieuw', 'vervangen'); expect(mid.nu).toBe(1); expect(mid.I.length).toBeGreaterThan(1); expect(mid.I.every((x) => x === 2)).toBe(true);
    /* bijstellen en stoppen, elk met zijn reden */
    await page.evaluate(() => openAfspBijstel('afnieuw')); expect(await page.locator('[data-afspbijzet]').isDisabled()).toBe(true); await page.fill('#afspBijVeld', '75'); await page.click('[data-afspbijzet]'); expect(await page.evaluate(() => { const a = SET.afspraken.find((x) => x.id === 'afnieuw'); return [afspraakMeetlat(a), a.bijgesteld.length]; })).toEqual([75, 1]);
    await page.evaluate(() => openAfspStop('afnieuw')); expect(await page.locator('[data-afspstopzet]').isDisabled()).toBe(true); await page.click('[data-afspreden="te streng"]'); await page.click('[data-afspstopzet]');
    expect(await page.evaluate(() => { go('logboek'); return document.querySelector('[data-logafspraak="afnieuw"]').textContent; })).toContain('te streng');
  });
  test('T5b sterker vastleggen vervangt de oude afspraak: er blijft er een', async ({ page }) => {
    await S.boot(page, { vices: true }); await S.herlaad(page);
    const r = await page.evaluate(() => { const a = SET.afspraken.find((x) => x.id === 'afnieuw'); a.mech = 'wilskracht'; save(); SET.afspraken = SET.afspraken.filter((x) => x.id !== 'afoud'); openCatalogus('vices', 'afnieuw'); catKies('space'); catVast(); const L = SET.afspraken.filter((x) => x.cat === 'vices' && !afspraakHerzienVan(x)); return { n: L.length, mech: L[0].mech, oud: a.herzien.hoe, wk: L[0].eind }; });
    expect(r).toEqual({ n: 1, mech: 'apart geld', oud: 'vervangen', wk: '2027-01-31' });
    /* hetzelfde mechanisme (apart geld) vervangt; een ander mechanisme komt erbij als onderdeel */
    const q = await page.evaluate(() => { closeSheet(); const L = () => SET.afspraken.filter((x) => x.cat === 'vices' && !afspraakHerzienVan(x)), oud = L()[0]; openCatalogus('vices'); catKies('space'); catVast(); const nw = L()[0], hoe1 = oud.herzien.hoe; closeSheet(); openCatalogus('vices'); catKies('pas'); catVast(); return { hoe1, n: L().length, hoe2: nw.herzien.hoe, delen: afspDelen(L()[0]).map((d) => d.item), stappen: afspStapLijst().map((a) => a.item) }; });
    expect(q).toEqual({ hoe1: 'vervangen', n: 1, hoe2: 'samengevoegd', delen: ['pas', 'space'], stappen: ['space', 'pas'] });
  });
});

test.describe('deel 3: de catalogus', () => {
  const lees = (page, k) => page.evaluate((k) => { openCatalogus(k); const Z = document.querySelector('[data-catziet]'); return { n: Z.dataset.catn, ziet: Z.textContent, items: [...document.querySelectorAll('[data-catitem]')].map((e) => ({ id: e.dataset.catitem, st: e.dataset.catsterkte, mech: e.dataset.catmech, tekst: e.textContent.replace(/\s+/g, ' '), rand: getComputedStyle(e).borderTopStyle, kies: !!e.getAttribute('onclick') })) }; }, k);
  test('T6 uit eten: bedragen, aantallen, winkelgrens bij 44%, en wilskracht is niet kiesbaar', async ({ page }) => {
    await S.boot(page); const r = await lees(page, 'uiteten'), it = (id) => r.items.find((x) => x.id === id);
    expect(r.n).toBe('14|9|4'); expect(r.ziet).toContain('Burger Voorbeeld 12×');
    /* RONDE 2: het doel is strenger (zie T8). Gemiddeld (14+9+4) x 12,50 / 3 = 112,50, x 0,8 = 90; het potje is 55 -> 50. Gemiddeld 9 keer x 0,7 = 6,3 en de
       laatste periode 4 -> 4. De winkel gemiddeld 4 x 0,7 = 2,8 en laatst 2 -> 2. Bezorgapps: gemiddeld 1 bestelling, dus min 1 bestelling = 0 */
    expect(await page.evaluate(() => afspPotje('uiteten'))).toBe(55);
    expect(it('space').tekst).toContain('Eigen Space met €50 per periode'); expect(it('space').tekst).toContain('≤ €50'); expect(it('plannen').tekst).toContain('4× per periode, vooraf gepland'); expect(it('plannen').tekst).toContain('Minder doet het'); expect(it('winkel').tekst).toContain('Hooguit 2× per periode bij Burger Voorbeeld'); expect(it('bezorg').st).toBe('sterk'); expect(it('kantoor').st).toBe('gemiddeld');
    expect(it('plannen').tekst).toContain('−€63 per periode · schatting');   // (9 - 4) x 12,50
    expect(it('bezorg').tekst).toContain('Hooguit 1 keer bezorging per periode'); expect(it('bezorg').tekst).toContain('vraagt weinig verandering'); expect(r.items.map((x) => x.id)).toEqual(['space', 'plannen', 'winkel', 'kantoor', 'bezorg', 'wachten']); for (const x of r.items) expect(x.tekst).not.toContain('niet minder dan je gemiddelde');
    const Z = r.items.filter((x) => x.st === 'zwak'); expect(Z.map((x) => x.id)).toEqual(['wachten']); expect(r.items[r.items.length - 1].id).toBe('wachten'); expect(Z[0].rand).toBe('dashed'); expect(Z[0].tekst).toContain('leunt op wilskracht'); expect(Z[0].kies).toBe(false);
    expect(await page.evaluate(() => { catKies('wachten'); const n = SET.afspraken ? SET.afspraken.length : 0; window._cat.item = 'wachten'; renderCatalogus(); const uit = document.querySelector('[data-catvast]').disabled; catVast(); return [uit, (SET.afspraken || []).length - n]; })).toEqual([true, 0]);
  });
  test('T6b onder 40% (hier 33%) is er geen winkelgrens; vices en een ander potje hebben hun eigen set', async ({ page }) => {
    await S.boot(page, { dertig: true }); const u = await lees(page, 'uiteten'); expect(u.n).toBe('14|9|4'); expect(u.ziet).toContain('Burger Voorbeeld 9×'); expect(u.items.map((x) => x.id)).not.toContain('winkel');
    const v = await lees(page, 'vices'); expect(v.items.map((x) => x.id)).toEqual(expect.arrayContaining(['space', 'winkel', 'pas'])); expect(v.items.find((x) => x.id === 'pas').mech).toBe('frictie');
    const b = await lees(page, 'boodschappen'); expect(b.items.map((x) => x.id)).toEqual(expect.arrayContaining(['space', 'plannen', 'wachten', 'bewuster'])); expect(b.items.filter((x) => x.st === 'zwak').every((x) => !x.kies)).toBe(true);
  });
  test('T7 vooraf plannen: een .ics per gekozen avond, een stap in Jouw stappen en een melding de dag ervoor', async ({ page }) => {
    await S.boot(page);
    await page.evaluate(() => { openCatalogus('uiteten'); catKies('plannen'); }); expect(await page.locator('[data-catvast]').isDisabled()).toBe(true); expect(await page.locator('[data-catavondveld]').inputValue()).toBe('');
    for (const d of ['2027-01-15', '2027-01-02']) { await page.fill('[data-catavondveld]', d); await page.waitForTimeout(50); }
    await page.click('[data-catvast]'); await expect(page.locator('#afspStap')).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-afspics="2027-01-15"]')]); expect(dl.suggestedFilename()).toBe('minder-2027-01-15.ics');
    const ics = fs.readFileSync(await dl.path(), 'utf8'); expect(ics).toContain('DTSTART:20270115T190000\r\n'); expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1); expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(await page.locator('[data-afspgoogle="2027-01-02"]').getAttribute('href')).toContain('dates=20270102T190000/20270102T210000');
    const st = await page.evaluate(() => { openKanIkBetalen(); return [...document.querySelectorAll('[data-liqstap^="afsp:"]')].map((e) => e.dataset.liqstap.split(':').pop()); }); expect(st).toEqual(['2027-01-02', '2027-01-15']);
    const meld = () => page.evaluate(() => { closeSheet(); return gripZienOpvaltItems(gripCyc()).filter((x) => x.soort === 'afspstap').map((x) => x.naam); });
    expect(await meld()).toEqual([]); await pinDatum(page, '2027-01-01'); expect(await meld()).toEqual(['Morgen: Uit eten &amp; café, gepland']);
  });
  test('T7b een handeling bij de bank is een stap met Gedaan en Nog niet; na Nog niet een herinnering na 2 dagen', async ({ page }) => {
    await S.boot(page); await page.evaluate(() => { openCatalogus('uiteten'); catKies('space'); }); await page.click('[data-catvast]');
    await expect(page.locator('#afspStap')).toContainText("Heb je de Space 'Uit eten' met €50 aangemaakt?");
    const stap = () => page.evaluate(() => { openKanIkBetalen(); const e = document.querySelector('[data-liqstap^="afsp:"]'), r = e ? { t: e.textContent, stand: e.dataset.liqstapstand, k: e.querySelectorAll('[data-afspstapja],[data-afspstapnee]').length } : null; closeSheet(); return r; });
    const s1 = await stap(); expect(s1).not.toBe(null); expect(s1.t).toContain('Heb je de Space'); expect(s1.k).toBe(2); expect(s1.stand).toBe('nog');
    await page.evaluate(() => openAfspStap(SET.afspraken[SET.afspraken.length - 1].id)); await page.click('[data-afspstapnee]');
    const meld = () => page.evaluate(() => gripZienOpvaltItems(gripCyc()).filter((x) => x.soort === 'afspstap').length);
    expect(await meld()).toBe(0); await pinDatum(page, '2026-12-29'); expect(await meld()).toBe(0); await pinDatum(page, '2026-12-30'); expect(await meld()).toBe(1);
    await page.evaluate(() => { openAfspStap(SET.afspraken[SET.afspraken.length - 1].id); }); await page.click('[data-afspstapja]'); expect(await meld()).toBe(0); expect((await stap()).stand).toBe('klaar');
  });
  test('T7c de meting loopt vanaf de dag van vastleggen, vijf weken, op de meetregel', async ({ page }) => {
    await S.boot(page, { tempo2: true });
    const r = await page.evaluate((LEEF) => { const doe = (id) => { SET.afspraken = []; openCatalogus('uiteten'); catKies(id); if (id === 'kantoor') { catDag(1); catDag(2); } catVast(); return SET.afspraken[0]; }, add = (d, naam) => { const t = { id: 'm' + d + naam, date: d, amount: -10, acc: LEEF, name: naam, desc: 'BEA, Betaalpas ' + naam, src: 'csv', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'uiteten'; };
      add('2026-12-27', 'Burger Voorbeeld'); add('2026-12-28', 'Burger Voorbeeld'); add('2026-12-28', 'Eetplek A Voorbeeld'); save(); const uit = {}; for (const id of ['space', 'winkel', 'kantoor']) { const M = afspMeting(doe(id)); uit[id] = [M.nu, M.weken, M.dagen, M.lim]; } return uit; }, S.LEEF);
    /* 28 dec is een maandag; de boeking van 27 dec en de Bistro van 26 dec tellen niet. Hier is het potje 100 en het gemiddelde 119,17 x 0,8 = 95 -> 90. 35 dagen: 90 x 35 / 30,4 = 103,6 -> 104; 2 x 35 / 30,4 = 2,3 -> 2 */
    expect(r.space).toEqual([20, 5, 35, 104]); expect(r.winkel).toEqual([1, 5, 35, 2]); expect(r.kantoor[0]).toBe(2);
  });
});

test.describe('ronde 2', () => {
  const items = (page) => page.evaluate(() => Object.fromEntries(afspItems('uiteten').map((i) => [i.id, { titel: i.titel, eff: i.effect, m: i.meet }])));
  test('T8 het doel is het laagste van je potje en 0,8 × je gemiddelde, en van 0,7 × je aantal en je laatste periode', async ({ page }) => {
    await S.boot(page, { acht: 160 }); expect(await page.evaluate(() => { const Z = afspZiet('uiteten'); return Z.P.map((p) => [p.n, p.bedrag]); })).toEqual([[10, 134], [8, 208], [4, 63]]); expect(await page.evaluate(() => afspPotje('uiteten'))).toBe(160);
    const r = await items(page); /* 405 / 3 = 135, x 0,8 = 108 -> 100, effect 35; gemiddeld 7 (7,33) x 0,7 = 4,9 -> 4, en de laatste periode 4 */
    expect(r.space.titel).toBe('Eigen Space met €100 per periode'); expect(r.space.m.bedrag).toBe(100); expect(r.space.eff).toBe(35); expect(r.plannen.m.n).toBe(4); expect(r.winkel).toBe(undefined);
    await page.evaluate(() => { openCatalogus('uiteten'); }); expect(await page.locator('[data-catitem="space"] [data-catmeet]').textContent()).toContain('≈ −€35 per periode · schatting');
    /* elk van de twee kanten kan de laagste zijn */
    expect(await page.evaluate(() => [afspAantal(10, 9), afspAantal(10, 5), afspAantal(1.3, 0), afspBedrag(135, 0), afspBedrag(135, 105), afspBedrag(8, 300)])).toEqual([7, 5, 1, 100, 100, 10]);
  });
  test('T8b een potje van €80 is lager dan 0,8 × je gemiddelde: Space €80', async ({ page }) => {
    await S.boot(page, { acht: 80 }); const r = await items(page); expect(r.space.titel).toBe('Eigen Space met €80 per periode'); expect(r.space.eff).toBe(55);
  });
  test('T9 twee afspraken op een gedrag zijn een afspraak met twee onderdelen, elk met een eigen stand', async ({ page }) => {
    await S.boot(page, { vices: true, vicesPotje: 100 }); await S.herlaad(page); await page.evaluate(() => { TX.find((x) => x.name === 'Slijter Voorbeeld').amount = -182; save(); }); await S.tab(page, 'kiezen');
    const kaart = () => page.evaluate(() => { const e = document.querySelector('[data-afsprij="afnieuw"]'); return { n: document.querySelectorAll('[data-afsprij]').length, naam: e.querySelector('[data-afspvol]').textContent, st: e.dataset.afspstatus, rij: [...e.querySelectorAll('[data-afsprijdeel]')].map((x) => x.textContent.replace(/\u00a0/g, ' ')), delen: [...e.querySelectorAll('[data-afspdeel]')].map((d) => [d.dataset.afspdeel, d.dataset.afspdeelstand, +d.dataset.afspdeellat]), zin: (e.querySelector('[data-afspmiszin]') || {}).textContent, status: afspraakStand(SET.afspraken.find((a) => a.id === 'afnieuw')).status, X: maandVooruit().potjes.find((p) => p.k === 'vices').eindR }; });
    const k = await kaart(), X = Math.round(k.X); expect(X).toBeGreaterThanOrEqual(182);
    expect(k.n).toBe(1); expect(k.naam).toBe('Vices: €100 apart + niet bij Kiosk Voorbeeld'); expect(k.delen).toEqual([['afnieuw', 'koers', 0], ['afoud', 'mis', 100]]); expect(k.rij).toEqual(['Kiosk Voorbeeld 0× ✓', `Vices ≈ €${X} tegen €100 ✗`]); expect(k.st).toBe('mis'); expect(k.status).toBe('nietgezien'); expect(k.zin).toBe('De winkelgrens werkt, het bedrag nog niet.');
    expect(await page.evaluate(() => { go('logboek'); const t = (id) => document.querySelector(`[data-logafspraak="${id}"]`).textContent; return [t('afoud'), t('afnieuw')]; })).toEqual([expect.stringContaining('samengevoegd met Vices: een afspraak voor Kiosk Voorbeeld'), expect.stringContaining('samengevoegd tot één afspraak met 2 onderdelen · Vices: €100 apart + niet bij Kiosk Voorbeeld')]);
  });
  test('T9b het oordeel van een afgesloten periode: pas gelukt als alle onderdelen gelukt zijn', async ({ page }) => {
    await S.boot(page, { vices: true, vicesPotje: 100 }); await S.herlaad(page);
    const boek = (bedrag) => page.evaluate((b) => { TX.find((x) => x.name === 'Slijter Voorbeeld').amount = -b; save(); }, bedrag); const eind = await page.evaluate(() => eraEenheidNu().eind); await pinDatum(page, eind);
    const oordeel = () => page.evaluate(() => { const r = weekmRitmeSnapshot('P:' + eraEenheidNu().start).find((x) => x.id === 'afnieuw'); return [r.s, r.delen.map((d) => d.s)]; });
    await boek(60); expect(await oordeel()).toEqual(['ok', ['ok', 'ok']]); await boek(182); expect(await oordeel()).toEqual(['nee', ['ok', 'nee']]);
    await page.evaluate((LEEF) => { TX.find((x) => x.name === 'Slijter Voorbeeld').amount = -60; const k = { date: '2027-01-05', amount: -5, acc: LEEF, name: 'Kiosk Voorbeeld', desc: 'BEA, Betaalpas Kiosk Voorbeeld', src: 'csv', refNums: [] }; categorize(k); TX.push(k); OVR[k.id] = 'vices'; save(); }, S.LEEF); expect(await oordeel()).toEqual(['nee', ['nee', 'ok']]);
  });
  test('T9c een onderdeel bijstellen raakt alleen dat onderdeel; wat ronde 1 al samenvoegde is weer een onderdeel', async ({ page }) => {
    await S.boot(page, { vices: true, vicesPotje: 100 }); await page.evaluate(() => { SET.afspraken.find((a) => a.id === 'afoud').herzien = { op: '2026-12-28', hoe: 'samengevoegd', met: 'afnieuw', naam: 'Vices: een afspraak voor Kiosk Voorbeeld' }; }); await S.herlaad(page); await S.tab(page, 'kiezen');
    expect(await page.locator('[data-afsprij="afnieuw"] [data-afspdeel]').count()).toBe(2);
    await page.evaluate(() => openAfspBijstel('afnieuw')); expect(await page.locator('[data-afspbijdeel]').count()).toBe(2); expect(await page.locator('#afspBijVeld').count()).toBe(0);
    await page.click('[data-afspbijdeel="afnieuw"]'); await page.fill('#afspBijVeld', '2'); await page.click('[data-afspbijzet]');
    expect(await page.evaluate(() => afspDelenStand(SET.afspraken.find((a) => a.id === 'afnieuw')).L.map((x) => [x.id, x.lim]))).toEqual([['afnieuw', 2], ['afoud', 100]]);
    await page.evaluate(() => openAfspBijstel('afoud', 1)); await page.fill('#afspBijVeld', '75'); await page.click('[data-afspbijzet]'); expect(await page.evaluate(() => afspNaam(SET.afspraken.find((a) => a.id === 'afnieuw')))).toBe('Vices: €75 apart + hooguit 2× bij Kiosk Voorbeeld');
  });
  test('T9d hetzelfde mechanisme opnieuw vastleggen vervangt alleen dat onderdeel: de rest blijft erin', async ({ page }) => {
    await S.boot(page, { vices: true, vicesPotje: 100 }); await S.herlaad(page);
    const r = await page.evaluate(() => { const keer = () => { openCatalogus('vices'); catKies('space'); catVast(); closeSheet(); const L = SET.afspraken.filter((a) => a.cat === 'vices' && !afspraakHerzienVan(a)); return [L.length, afspMechs(L[0]).sort(), afspNaam(L[0])]; }; const a = keer(), b = keer(); return { a, b, oud: SET.afspraken.find((x) => x.id === 'afoud').herzien.hoe, wk: SET.afspraken.find((x) => x.id === 'afnieuw').herzien.hoe }; });
    for (const x of [r.a, r.b]) { expect(x[0]).toBe(1); expect(x[1]).toEqual(['apart geld', 'winkelgrens']); expect(x[2]).toContain('+ niet bij Kiosk Voorbeeld'); } expect(r.oud).toBe('vervangen'); expect(r.wk).toBe('samengevoegd');
  });
  test('T10 sterker maken biedt de sterke mechanismen die er nog niet in zitten als extra onderdeel', async ({ page }) => {
    await S.boot(page); const zet = (id) => page.evaluate((id) => { catKies(id); if (id === 'plannen') catAvond('2027-01-02'); catVast(); closeSheet(); return SET.afspraken.filter((a) => a.cat === 'uiteten' && !afspraakHerzienVan(a)).map((a) => a.id); }, id);
    const sheet = (id) => page.evaluate((id) => { openCatalogus('uiteten', id || undefined); return { I: [...document.querySelectorAll('[data-catitem]')].map((e) => e.dataset.catitem), geen: (document.querySelector('[data-catgeensterker]') || {}).textContent || '', extra: (document.querySelector('[data-catextra]') || { dataset: {} }).dataset.catextra, vast: !!document.querySelector('[data-catvast]') }; }, id);
    await sheet(); await zet('winkel'); await sheet(); let L = await zet('space'); expect(L).toHaveLength(1); expect(await page.evaluate((id) => afspMechs(SET.afspraken.find((a) => a.id === id)).sort(), L[0])).toEqual(['apart geld', 'winkelgrens']);
    const s = await sheet(L[0]); expect(s.I).toEqual(['plannen', 'bezorg']); expect(s.geen).toBe(''); expect(s.extra).toBe('1'); expect(s.vast).toBe(true);
    L = await zet('bezorg'); expect(L).toHaveLength(1); expect((await sheet(L[0])).I).toEqual(['plannen']); L = await zet('plannen'); expect(L).toHaveLength(1); expect(await page.evaluate((id) => afspDelen(SET.afspraken.find((a) => a.id === id)).map((d) => d.item).sort(), L[0])).toEqual(['bezorg', 'plannen', 'space', 'winkel']);
    const v = await sheet(L[0]); expect(v.I).toEqual([]); expect(v.geen).toContain('niets sterkers · bijstellen'); await page.click('[data-catgeensterker]'); expect(await page.locator('[data-afspbijdeel]').count()).toBe(4);
    await page.evaluate(() => closeSheet()); await S.tab(page, 'kiezen'); expect(await page.locator('[data-afsprij] [data-afspdeel]').count()).toBe(4); expect(await page.evaluate(() => afspStapLijst().map((a) => a.item).sort())).toEqual(['bezorg', 'plannen', 'space']);
  });
});

for (const [w, h] of [[393, 740], [390, 844], [360, 700]]) test(`pasvorm ${w}x${h}`, async ({ page }) => {
  const E = []; page.on('pageerror', (e) => E.push(e.message)); await page.setViewportSize({ width: w, height: h }); await S.boot(page, { vices: true, opname: true }); await S.herlaad(page); await S.tab(page, 'kiezen'); await page.waitForTimeout(200);
  expect(await page.locator('#gripKiesOpen [data-kieskeuze]').count()).toBe(3); expect(await page.locator('#gripAfsprakenPeriode [data-afsprij]').count()).toBe(1);
  const breed = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); const nul = async () => { expect(await breed()).toBeLessThanOrEqual(0); expect(await H.breuken(page, 'maand')).toEqual([]); }; await nul();
  await page.evaluate(() => { openKiesNog(); for (const e of document.querySelectorAll('#gripKiezenKaart details')) e.open = true; }); await nul();   // elke keuze en de afspraakkaart open
  const sheet = async () => { const r = await page.evaluate(() => { const s = document.getElementById('sheet'), R = s.getBoundingClientRect(); return { over: s.scrollWidth - s.clientWidth, uit: [...s.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > R.right + 0.5 || b.left < R.left - 0.5) && !e.classList.contains('sheet-voet') && !(e.parentElement && e.parentElement.closest('.kz-een')); }).map((e) => e.outerHTML.slice(0, 90)) }; }); expect(r).toEqual({ over: 0, uit: [] }); expect(await H.breuken(page, 'sheet')).toEqual([]); };
  for (const f of ["openCatalogus('uiteten');catKies('plannen');catAvond('2027-01-15');catAvond('2027-01-02')", "openCatalogus('uiteten');catKies('kantoor')", "openCatalogus('vices','afnieuw')", "openAfspBijstel('afnieuw',1)", "openKiesGrens('boodschappen')", "openAfspBijstel('afnieuw')", "openAfspStop('afnieuw','te streng')", 'openWeekmSheet()', "openKiesKaart('kiesopnbron')", "openCatalogus('uiteten');catKies('space');catVast()"]) { await page.evaluate((f) => { closeSheet(); eval(f); }, f); await page.waitForTimeout(60); expect(await page.evaluate(() => document.getElementById('sheetBg').classList.contains('show')), f).toBe(true); await sheet(); }
  expect(E).toEqual([]);
});

test('buiten de salarisperiode houdt Kiezen zijn oude vorm', async ({ page }) => { await require('./v555-stand').boot(page, '2026-12-28', {}); await pinDatum(page, '2026-10-31'); await S.tab(page, 'kiezen'); expect(await page.evaluate(() => [!!eraEenheidNu(), !!document.querySelector('[data-kiezenera]'), kiesKeuzes(gripCyc()).length])).toEqual([false, false, 0]); });
