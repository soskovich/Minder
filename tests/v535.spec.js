/* v535: Grip · Terugblik, "Wat bij jou werkt" en de laatste verplaatsingen. Op v535-stand (GECONSTRUEERD naar de stand van 2 dec na het
   handmatige herstel, met de keuzes van oktober en november zoals de gebruiker ze beschrijft). De metingen op de echte back-up staan in
   tests/wip/v535-export.spec.js (MINDER_EXPORT).
   a: geen lopende periode; EEN afsluitvraag voor november (1–23), niets voorgeselecteerd; na ja de periode met "eerst 10 minuten" ✗ en
      "Niets meer uit je spaargeld" als "telt niet mee"; na later staat de vraag er bij de volgende start nog.
   b: oktober staat alleen in het Logboek (een regel op Terugblik).
   c: "Wat bij jou werkt" tegen een afleiding uit de boekingen zelf.
   d: blok 2 volgt de telling.
   e: de drie verplaatsingen.
   f: deel 4 (marge op plan, het doel bij "achter", Beautystories). */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const S = require('./v535-stand');
const { kaalUit } = require('./bron-kaal');

const terugblik = (page) => page.evaluate(() => { go('maand'); gripKiesTab('terugblik'); const el = document.querySelector('[data-terugblik]');
  return { t: el ? el.innerText : '', vraag: [...document.querySelectorAll('[data-terugafsluitvraag]')].map((e) => ({ key: e.dataset.terugafsluitvraag, t: e.innerText,
    knoppen: [...e.querySelectorAll('[data-terugafsluit]')].map((b) => b.className + '|' + (b.getAttribute('aria-pressed') || '')) })),
    perioden: [...document.querySelectorAll('[data-terugperiode]')].map((e) => e.dataset.terugperiode),
    rijen: [...document.querySelectorAll('[data-terugperiode] [data-terugkeuze]')].map((e) => ({ id: e.dataset.terugkeuze, s: e.dataset.terugstand, k: e.dataset.klasse, t: ((e.closest('details[data-terugrij]') || { querySelector: () => null }).querySelector('summary') || { innerText: '' }).innerText + ' ' + e.innerText })),   // v564: naam, teken en meting staan in de kop van de rij
    log: [...document.querySelectorAll('[data-teruglog]')].map((e) => e.dataset.teruglog), tussen: !!document.querySelector('[data-tussenstand]') }; });

test('a: geen lopende periode, EEN afsluitvraag zonder selectie; ja toont november (1–23) met ✗ en "telt niet mee"; later laat de vraag staan', async ({ page }) => {
  await S.boot(page);
  let T = await terugblik(page);
  expect(T.tussen).toBe(false);
  expect(T.t).not.toMatch(/24 nov – 23 dec/);
  expect(T.t).not.toMatch(/[Tt]ussenstand/);
  expect(await page.evaluate(() => !!(SET.maandAfsluiting || {})['2026-11'])).toBe(false);   // niets vanzelf afgesloten
  expect(T.vraag.length).toBe(1);
  expect(T.vraag[0].key).toBe('2026-11');
  expect(T.vraag[0].t).toMatch(/November \(1–23\) afsluiten\?/);
  expect(T.vraag[0].knoppen).toEqual(['btn sec|', 'btn sec|']);
  expect(T.perioden).toEqual([]);
  /* later: weg voor nu, nog steeds niet afgesloten, en bij de volgende start weer daar */
  await page.evaluate(() => terugAfsluitLater('2026-11'));
  T = await terugblik(page); expect(T.vraag.length).toBe(0);
  expect(await page.evaluate(() => !!(SET.maandAfsluiting || {})['2026-11'])).toBe(false);
  await page.reload();
  T = await terugblik(page); expect(T.vraag.map((v) => v.key)).toEqual(['2026-11']);
  /* ja */
  await S.boot(page);
  await terugblik(page);
  await page.evaluate(() => closeSheet());   // de afsluit-pop-up (bij het openen van Grip) staat er nog
  await page.click('[data-terugafsluit="ja"]');
  T = await terugblik(page);
  expect(T.vraag.length).toBe(0);
  expect(T.perioden).toEqual(['2026-11']);
  const log = await page.evaluate(() => SET.afsluitLog);
  expect(log.length).toBe(1); expect(log[0].key).toBe('2026-11'); expect(log[0].via).toBe('terugblik');
  const tien = T.rijen.find((r) => r.id === 'a:af10m');
  expect(tien.s).toBe('nee'); expect(tien.k).toBe('regel');
  /* €208 en €55 onafhankelijk: de boekingen in Uit eten & café in november en het potje */
  const ind = await page.evaluate(() => ({ uit: Math.round(TX.filter((t) => String(t.date).slice(0, 7) === '2026-11' && OVR[t.id] === 'uiteten').reduce((a, t) => a - t.amount, 0)), pot: Math.round(+SET.budgets.uiteten) }));
  expect(ind.uit).toBe(208); expect(ind.pot).toBe(55);
  expect(tien.t).toMatch(/✗/); expect(tien.t).toContain('€208'); expect(tien.t).toContain('€55');
  const spaar = T.rijen.find((r) => r.id === 'k:2026-11:spaargeld');
  expect(spaar.s).toBe('nietmee'); expect(spaar.t).toMatch(/telt niet mee: opnames uit Inrichting/);
  /* het spaardoel is een aparte regel */
  expect(await page.evaluate(() => !!document.querySelector('[data-terugperiode="2026-11"] [data-terugspaardoel]'))).toBe(true);
  /* "Wat speelde er?" een keer bij de keuze die niet werkte, en het antwoord gaat naar het logboek */
  expect(await page.evaluate(() => document.querySelectorAll('#gripInhoud [data-terugspeelde]').length)).toBe(1);
  await page.evaluate(() => closeSheet());
  await page.fill('[data-terugspeelveld="a:af10m"]', 'drukke week op het werk');
  await page.click('[data-terugspeelde="a:af10m"] button');
  expect(await page.evaluate(() => document.querySelectorAll('#gripInhoud [data-terugspeelde]').length)).toBe(0);
  const lb = await page.evaluate(() => { go('logboek'); return document.getElementById('s-logboek').innerText; });
  expect(lb).toContain('drukke week op het werk');
});

test('b: oktober staat alleen in het Logboek, met een regel op Terugblik', async ({ page }) => {
  await S.boot(page);
  const T = await terugblik(page);
  expect(T.log.filter((m) => m === '2026-10').length).toBe(1);
  expect(T.perioden).not.toContain('2026-10');
  expect(T.rijen.some((r) => r.id.startsWith('k:2026-10') || r.id === 'a:afbuf')).toBe(false);
  const L = await page.evaluate(() => { go('logboek'); const el = document.querySelector('[data-logterug="2026-10"]'); return el ? [...el.querySelectorAll('[data-terugkeuze]')].map((e) => [e.dataset.terugkeuze, e.dataset.terugstand]) : null; });
  /* v535b (punt 2): "Buffer laten staan" meet over het venster van de belofte (tot je volgende salaris); de opnames uit je noodfonds van 5 en
     10 nov vallen daarin, dus ✗ */
  expect(L).toEqual(expect.arrayContaining([['k:2026-10:spaargeld', 'nee'], ['a:afbuf', 'nee']]));
});

test('c: "Wat bij jou werkt" telt zoals een afleiding uit de boekingen, met de namen en de twee zinnen', async ({ page }) => {
  await S.boot(page);
  /* onafhankelijk: per keuze uit de boekingen van de spaarrekening en het potje, met de bronregel (een doel als bron telt niet). v535b: de
     buffer meet tot de dag voor het eerstvolgende salaris na de afspraak (de eerste inkomen-bijschrijving op de salarisrekening na 29 okt). */
  const ind = await page.evaluate(({ SPAAR, MAIN }) => {
    const telt = (t) => { const b = (SET.opnameBron || {})[t.id]; const br = b && b.bron; return !br || br === 'noodfonds' || br === 'aanvulling' || (b.delen || []).some((d) => d.bron === 'noodfonds' || d.bron === 'aanvulling'); };
    const opnTot = (na, tot) => TX.filter((t) => t.acc === SPAAR && t.amount < 0 && String(t.date) > na && String(t.date) <= tot && !/Buffer Rust|Reserveringen/.test(t.desc || ''));
    const sal = TX.filter((t) => t.acc === MAIN && Math.round(t.amount) === 5216 && String(t.date) > '2026-10-29').map((t) => t.date).sort()[0];   // het salaris van EUR 5.216 (de stand)
    const dagVoor = (d) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() - 1); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    const bufOpn = opnTot('2026-10-29', dagVoor(sal)).filter(telt).map((t) => [t.date, -t.amount]);
    const oktGrens = opnTot('2026-10-20', '2026-10-31').filter(telt).length === 0;    // regel
    const novGrensTelt = opnTot('2026-11-28', '2026-11-30').filter(telt).length;      // 0 telt: alleen verhuisopnames
    const novGrensRuw = opnTot('2026-11-28', '2026-11-30').length;
    const uit = TX.filter((t) => String(t.date).slice(0, 7) === '2026-11' && OVR[t.id] === 'uiteten').reduce((a, t) => a - t.amount, 0);
    const tien = uit <= +SET.budgets.uiteten;                                         // regel
    return { sal, bufOpn, oktGrens, novGrensTelt, novGrensRuw, tien };
  }, { SPAAR: S.SPAAR, MAIN: S.MAIN });
  expect(ind).toEqual({ sal: '2026-11-24', bufOpn: [['2026-11-05', 1620], ['2026-11-10', 1554.8]], oktGrens: false, novGrensTelt: 0, novGrensRuw: 1, tien: false });
  /* v535b (punt 2): november (1–23) is nog niet afgesloten, dus telt alleen oktober: Buffer laten staan ✗ (vanzelf) en Niets meer uit je
     spaargeld ✗ (regel) */
  const W = await page.evaluate(() => { const T = bijJouWerkt(); return { vanzelf: { ok: T.vanzelf.ok, n: T.vanzelf.n, nee: T.vanzelf.nee }, regel: { ok: T.regel.ok, n: T.regel.n, nee: T.regel.nee }, eerst: T.eerst }; });
  expect(W).toEqual({ vanzelf: { ok: 0, n: 1, nee: ['Buffer laten staan'] }, regel: { ok: 0, n: 1, nee: ['Niets meer uit je spaargeld'] }, eerst: 'vanzelf' });
  const T = await terugblik(page);
  expect(T.t).toMatch(/Vanzelf 0 van 1 gelukt/); expect(T.t).toMatch(/Regel 0 van 1 gelukt/);
  expect(T.t).toContain('Kiezen zet vanzelf-opties eerst.');
  expect(T.t).toContain('Nog weinig keuzes: dit wordt scherper met elke periode.');
  /* een instelling telt niet: een potje-afspraak in oktober verandert de telling niet */
  await page.evaluate(() => { SET.afspraken.push({ id: 'afpot', ts: 3, op: '2026-10-10', sinds: '2026-10', soort: 'potje', cat: 'uiteten', bedrag: 80, van: '2026-10', tot: '2026-10', wat: 'Potje Uit eten EUR 80' }); save(); });
  const W2 = await page.evaluate(() => { const T = bijJouWerkt(); return [T.vanzelf.n, T.regel.n]; });
  expect(W2).toEqual([1, 1]);
});

test('d: blok 2 zet de soort met het hoogste aandeel gelukt eerst, en anders vanzelf', async ({ page }) => {
  await S.boot(page);
  const volg = (eerst) => page.evaluate((e) => gripGedragOptieVolgorde([{ k: 'vanzelf' }, { k: 'regel' }, { k: 'budget' }], e).map((o) => o.k), eerst);
  expect(await page.evaluate(() => bijJouWerkt().eerst)).toBe('vanzelf');
  expect(await page.evaluate(() => gripGedragOptieVolgorde([{ k: 'regel' }, { k: 'budget' }, { k: 'vanzelf' }]).map((o) => o.k))).toEqual(['vanzelf', 'regel', 'budget']);
  /* draai de uitkomst om: de buffer had tot 27 okt nodig (de opname van 28 okt valt erna), de grens van oktober begint na die opname */
  await page.evaluate(() => { const a = SET.afspraken.find((x) => x.id === 'afbuf'); a.op = '2026-10-27';
    SET.gripKeuze['2026-10'].spaargeld.lat = [{ soort: 'onttrekking', na: '2026-10-29' }]; SET.afspraken = SET.afspraken.filter((x) => x.id !== 'af10m'); save(); });
  const T = await page.evaluate(() => { const T = bijJouWerkt(); return [T.vanzelf.ok, T.vanzelf.n, T.regel.ok, T.regel.n, T.eerst]; });
  expect(T).toEqual([0, 1, 1, 1, 'regel']);
  expect(await page.evaluate(() => gripGedragOptieVolgorde([{ k: 'vanzelf' }, { k: 'regel' }, { k: 'budget' }]).map((o) => o.k))).toEqual(['regel', 'vanzelf', 'budget']);
  expect(await volg('vanzelf')).toEqual(['vanzelf', 'regel', 'budget']);
  /* de kaart in blok 2 leest deze volgorde, en een gekozen kaart klapt in (geen opties, dus niets van plek) */
  const src = await kaalUit(page, 'gripGedragHtml');
  expect(src).toContain('gripGedragOptieVolgorde(opties)');
  expect(src.indexOf('const GK=gedragKeuzeVan(p.k); if(GK) return')).toBeLessThan(src.indexOf('gripGedragOptieVolgorde(opties)'));
  const zin = await terugblik(page);
  expect(zin.t).toContain('Kiezen zet regel-opties eerst.');
});

test('e: de drie verplaatsingen staan niet meer op Kiezen en wel op hun nieuwe plek', async ({ page }) => {
  await S.boot(page, { bron: 'aanvulling' });   // voor het herstel: er is geld uit je spaargeld, dus het patroon staat er
  const r = await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); const t = document.getElementById('gripInhoud').innerText; const C = gripCyc();
    return { t, ids: C.kies.map((x) => x.id).concat((C.wacht || []).map((x) => x.id), (C.gekozenO || []).map((x) => x.id)), pat: gripPatronen().map((p) => p.id), N: !!naJeSalarisData() }; });
  expect(r.pat).toContain('spaargeld');
  expect(r.N).toBe(true);
  for (const id of r.ids) expect(id === 'pat:spaargeld' || id === 'inkomen:verdeel' || id === 'pat:beleggen' || /^beleg:|^fundament:/.test(id)).toBe(false);
  expect(r.t).not.toContain('Niets meer uit je spaargeld');
  expect(r.t).not.toContain('Verhoging verdelen');
  expect(r.t).not.toContain('Beleggen vóór fundament');
  /* Lagen: de regel bij Beschermen, met de bronregel (alleen noodfonds, aanvulling of zonder bron) */
  const L = await page.evaluate(() => { openGripFundament(); const e = document.querySelector('[data-lagenspaargeld]'); return e ? { t: e.innerText, uit: +e.querySelector('[data-lagenspaarbron]').dataset.lagenspaarbron, x: gripSpaarOpnames(thisYM()).uit } : null; });
  expect(L).not.toBe(null);
  expect(L.t).toMatch(/Beschermen/); expect(L.t).toContain('Niets meer uit je spaargeld, of het terugzetten');
  expect(L.uit).toBe(L.x);
  /* Verhoging verdelen: in Terugblik bij de periode waarin hij gekozen is (hier oktober, een maand in het logboek) */
  await page.evaluate(() => { const N = naJeSalarisData(); SET.inkomenVerdeeld = { [N.ym]: { bedrag: 100, op: '2026-11-10', van: 2200 } }; save(); terugAfsluitJa('2026-11'); });
  const V = await page.evaluate(() => { gripKiesTab('terugblik'); return [...document.querySelectorAll('[data-terugperiode="2026-11"] [data-terugkeuze^="verdeel:"]')].map((e) => e.innerText); });
  expect(V.length).toBe(1); expect(V[0]).toContain('Verhoging verdelen · €100/mnd');
  /* Begrijpen houdt de ingang naar de keuze zelf */
  expect(await kaalUit(page, 'gripVerhuisd')).toContain("'inkomen:verdeel'");
  /* Fundament: de regel staat er zodra er een patroon of een vraag is; de functie leest het patroon en de belegvragen */
  const fsrc = await kaalUit(page, 'renderGripFundament');
  expect(fsrc).toContain('fundamentBeleggenRegel()');
});

test('f: deel 4 · Beschermen op plan binnen de marge, "achter" bij Doelen noemt het doel, Beautystories staat heel', async ({ page }) => {
  await S.boot(page);
  const m = await page.evaluate(() => [lagenOpPlan(902, 905), lagenOpPlan(888, 905), lagenOpPlan(880, 905), lagenOpPlan(-1, 5), lagenOpPlan(400, 1000)]);
  expect(m).toEqual([true, true, false, false, false]);
  /* Beschermen 902 van 905: zet de storting van Beschermen op 902 tegen een plan van 905 en lees het label en de stand */
  const b = await page.evaluate(() => { const tl = { gestort: 902, plan: 905, voorbij: true }; return lagenGeenOpPlan(tl); });
  expect(b).toBe(false);
  const d = await page.evaluate(() => { go('vooruit'); render(); const e = document.querySelector('[data-laag="doelen"] .ls'); const K = lagenKpi('doelen');
    const tl = (lagenTegelData().lagen || []).find((l) => l.k === 'doelen') || {};
    return { label: K.label, achter: (K.achterL || []).map((a) => a.naam), tekst: e ? e.textContent : null, deze: document.querySelector('[data-lagenkpi="doelen"]').textContent, st: `${euro0(tl.gestort)} van ${euro0(tl.plan)}`, g: tl.gestort, gA: euro0(-tl.gestort) }; });
  /* "achter" staat nooit zonder wat er achter ligt: het doel, of anders de storting met zijn bedrag */
  if (d.label === 'achter') { if (d.achter.length) expect(d.tekst).toMatch(d.achter.length === 1 ? new RegExp(`^${d.achter[0]} loopt €[\\d.]+ achter$`) : /^\d+ doelen lopen achter$/); else expect(d.deze).toBe(d.g < -0.5 ? `Deze periode${d.gA} opgenomengeen storting gepland` : `Deze periode${d.st}`); }   // v560 (deel c): onder nul is een opname
  expect(d.tekst).not.toBe('achter');
  const n = await page.evaluate(() => { const t = TX.find((x) => /Beautystories/i.test(x.name)); return [txNaam(t), cleanMerch('BEA, Betaalpas Albert Heijn'), cleanMerch('GEA Geldmaat'), cleanMerch('eCom, Betaalpas Bol')]; });
  expect(n[0]).toBe('Beautystories');
  expect(n[1]).toBe('Albert Heijn'); expect(n[2]).toBe('Geldmaat'); expect(n[3]).toBe('Bol');
  const tx = await page.evaluate(() => { closeSheet(); openLagenKpi('doelen'); return document.getElementById('sheet').innerText; });   // de bestedingen uit Inrichting, met txNaam
  expect(tx).toContain('Beautystories'); expect(tx).not.toMatch(/\butystories/);
});

/* v535 (deel 4e): een storting op je spaarrekening buiten de salarisverdeling krijgt een bestemming. GECONSTRUEERD naar de meting van
   3 dec: EUR 86,47 van Main naar Instant Savings, de rest van de opname van 30 nov (EUR 826,12 uit Inrichting, EUR 739,65 besteed). */
test('g: de losse storting van EUR 86,47 vraagt een bestemming, noemt de opname van 30 nov, en telt na "Inrichting" bij Doelen', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-03' });
  await page.evaluate(({ MAIN, SPAAR }) => {
    const add = (acc, a, n) => { const t = { id: 'v535st' + acc.slice(-4) + (a < 0 ? 'u' : 'i'), date: '2026-12-03', amount: a, acc, name: n, desc: 'From Main to Instant Savings', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); return t; };
    add(MAIN, -86.47, 'Instant Savings'); window.__st = add(SPAAR, 86.47, 'Salarisrekening').id;
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, { MAIN: S.MAIN, SPAAR: S.SPAAR });
  const laag = () => page.evaluate(() => { const G = lagenGestort(); const v = (k) => G.lagen.find((l) => l.k === k).gestort; return { b: v('beschermen'), d: v('doelen') }; });
  const voor = await laag();
  const K = await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('kiezen'); if (document.querySelector('#gripInhoud [data-stortvraag]')) return null; openKiesKaart('kiesstort'); /* v558: administratie, achter Kloppen mijn gegevens */ const e = document.querySelector(`#kiesKaart [data-stortvraag="${window.__st}"]`);
    return e ? { t: e.innerText, knoppen: [...e.querySelectorAll('[data-stortnaar]')].map((b) => [b.dataset.stortnaar, b.className, b.getAttribute('aria-pressed') || '']), hint: (e.querySelector('[data-storthint]') || {}).dataset } : null; });
  expect(K).not.toBe(null);
  expect(K.t).toMatch(/€86,47 = wat over was van je opname van 30 nov uit Inrichting/);
  expect(K.knoppen.map((k) => k[0])).toEqual(expect.arrayContaining(['noodfonds', 'iw', 'vrij']));
  for (const k of K.knoppen) expect([k[1], k[2]]).toEqual(['btn sec', '']);   // niets voorgeselecteerd
  /* onafhankelijk: de opname van 30 nov uit Inrichting min de bestedingen uit Inrichting die eraan hangen */
  const rest = await page.evaluate(() => { const o = TX.find((t) => t.id === window.__v534.a); const best = window.__v534.best.slice(0, 3).map((id) => TX.find((t) => t.id === id));
    return Math.round((-o.amount + best.reduce((a, t) => a + t.amount, 0)) * 100) / 100; });
  expect(rest).toBe(86.47);
  await page.click(`[data-stortvraag] [data-stortnaar="iw"]`);
  const na = await laag();
  expect(Math.round((na.d - voor.d) * 100) / 100).toBe(86.47);
  expect(Math.round((voor.b - na.b) * 100) / 100).toBe(86.47);
  /* een keer gevraagd; het sheet sluit na de keuze (v558) */
  expect(await page.evaluate(() => [!!stortingBestemmingKaart(), document.getElementById('sheetBg').classList.contains('show'), gegevensTelling(gripCyc()).G.filter((x) => x.id === 'adm:kiesstort').length])).toEqual([false, false, 0]);
  expect(await page.evaluate(() => SET.stortingBestemming[window.__st].naar)).toBe('iw');
});

/* v535 (deel 5c): een potje voor Abonnementen haalt het signaal meteen weg, op elke tab, en geen tekst zegt tegelijk "zonder budget" en
   "over het potje". GECONSTRUEERD naar de melding van 3 dec: Netflix EUR 14 op 26 nov en iCloud EUR 5 op 2 dec, zonder budget; daarna
   potje Abonnementen EUR 14. */
test('h: een potje Abonnementen van EUR 14 haalt het signaal meteen weg, op elke tab van Grip', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-03' });
  const r = await page.evaluate(({ BET }) => {
    const add = (d, a, n) => { const t = { id: 'v535ab' + d + a, date: d, amount: -a, acc: BET, name: n, desc: n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'abonnement'; };
    add('2026-11-26', 14, 'Netflix'); add('2026-12-02', 5, 'Icloud'); delete SET.budgets.abonnement; save(); render();
    const alle = () => { go('maand'); closeSheet(); const o = []; for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) { gripKiesTab(t); o.push(...document.getElementById('gripInhoud').innerText.split('\n')); } gripKiesTab('kiezen'); openKiesNog(); o.push(...[...document.querySelectorAll('#gripKiesOpen [data-kiestitel]')].map((e) => e.textContent)); return o; };   // v565: "nog N" klapt uit op het scherm zelf
    const a = alle(); setCatBudget('abonnement', '14'); const b = alle(); return { a, b, pot: SET.budgets.abonnement };
  }, { BET: S.BET });
  const abo = (L) => L.filter((l) => /^(Potje )?Abonnementen\b/.test(l.trim()));
  expect(abo(r.a).length).toBeGreaterThan(0);            // invoer: zonder budget staat er een Abonnementen-signaal
  expect(+r.pot).toBe(14);
  expect(abo(r.b)).toEqual([]);
  for (const l of r.a.concat(r.b)) expect(/zonder budget/.test(l) && /over het potje/.test(l)).toBe(false);
});

/* v535 (deel 5a): "Te kiezen" is geen kaart meer. Wat erin stond staat op EEN plek: budget in blok 1 (met "Laten staan", een log),
   gedrag in blok 2, contant tellen als EEN regel onder blok 3, volgorde en moment in Instellingen; "Wacht op oorzaak" staat er alleen
   met inhoud. Op v535-stand op 3 dec staan er een uitgesloten incasso, gestopte posten, contant en een patroon open. */
test('i: geen kaart "Te kiezen"; elk item op een plek, contant bij je gegevens, volgorde en moment in Instellingen', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-03' });
  /* v558 (gemigreerd): in de salarisperiode is een item uit de keuzelijst een van drie dingen: de bron van precies EEN keuze (data-kiessrc, op
     Kiezen of achter "nog N"), administratie in Kloppen mijn gegevens (contant), of het staat op de kaart van de afspraak die al op dat potje
     loopt (gripNaarKeuze opent die kaart). Nergens weg en nergens dubbel. */
  const r = await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('kiezen'); const C = gripCyc(), I = document.getElementById('gripInhoud');
    const src = (w) => [...w.querySelectorAll('[data-kiessrc]')].flatMap((e) => e.dataset.kiessrc.split(' ').filter(Boolean)); openKiesNog(); const alle = src(I);
    const loopt = afspLoopCats(), adm = gegevensTelling(C).G.map((x) => x.id);
    const naar = (id) => { gripNaarKeuze(id); const e = document.querySelector('#gripAfsprakenPeriode details[data-afsprij][open]'); const u = e ? e.dataset.afsprij : null; gripKiesTab('kiezen'); return u; };
    const kies = C.kies.map((x) => { const n = alle.filter((y) => y === x.id).length, k = gripKiesCat(x); if (n) return [x.id, 'keuze', n]; if (x.id === 'lo:contant:') return [x.id, 'gegevens', adm.filter((y) => /^adm:(kas|contant|kasmoment)$/.test(y)).length]; return [x.id, loopt.has(k) && naar(x.id) ? 'afspraak' : 'weg', 1]; });
    const opK = (id) => I.querySelectorAll(`[data-kies="${CSS.escape(id)}"]`).length + alle.filter((y) => y === id).length;
    const geg = C.gegevens.map((x) => [x.id, opK(x.id)]), weg = C.kiesAlle.filter((x) => C.plek[x.id] !== 'kiezen' && C.plek[x.id] !== 'gegevens').map((x) => [x.id, C.plek[x.id], opK(x.id)]);
    openGegevensVragen('alle'); const opZ = geg.map(([id]) => [id, document.querySelectorAll(`#gegevensSheet [data-gegevenskies="${CSS.escape(id)}"]`).length]);
    gripKiesTab('kiezen');
    return { te: !!document.getElementById('gripTeKiezen'), kop: /TE KIEZEN/i.test(I.innerText.split('\n').filter((l) => /^te kiezen$/i.test(l.trim())).join('')),
      kies, geg, opZ, weg, wachtKaart: !!document.getElementById('gripWachtOorzaak'),
      volgorde: !!document.querySelector('#gripInhoud [data-kiesvolgorde]'), ook: document.querySelectorAll('[data-budklopook]').length };
  });
  expect(r.te).toBe(false); expect(r.kop).toBe(false); expect(r.ook).toBe(0);
  expect(r.kies.length).toBeGreaterThan(1); expect(r.geg.length).toBeGreaterThan(3);   // invoer: er staat werk open, op beide plekken
  for (const [id, plek, n] of r.kies) { expect(plek, id).not.toBe('weg'); expect(n, id).toBe(1); }
  expect(new Set(r.kies.map((x) => x[1])), 'invoer: alle drie de plekken komen voor').toEqual(new Set(['keuze', 'gegevens', 'afspraak']));
  /* v535b (punt 1): een vraag over je gegevens staat op Zien en niet op Kiezen; wat elders hoort of vervalt staat op geen van beide */
  for (const [id, n] of r.geg) expect(n, id).toBe(0);
  for (const [id, n] of r.opZ) expect(n, id).toBe(1);
  for (const [id, pl, n] of r.weg) expect(n, id + ' ' + pl).toBe(0);
  expect(r.opZ.some((x) => x[0] === 'lo:uit:')).toBe(true);   // v535b: de uitgesloten incasso is een vraag op Zien (de drie keuzes hebben geen andere ingang)
  expect(r.wachtKaart).toBe(false);   // v535 (deel 5d): nooit een kaart "Wacht op oorzaak"
  expect(r.volgorde).toBe(false);
  const set = await page.evaluate(() => { const h = setCoachWeergave(); return [/data-setkiesvolgorde/.test(h), /data-setkiesmoment/.test(h)]; });
  expect(set).toEqual([true, true]);
});

/* v535 (deel 5b) en v535b (punt 1): Begrijpen › "Andere patronen" toont alleen signalen met een bedrag in een staaf van de brug. Een signaal
   zonder staaf staat op zijn eigen plek (Kiezen voor contant, Zien › Kloppen mijn gegevens? voor een vraag over je gegevens, Terugblik voor
   Na je salaris, de staaf vaste lasten voor Vaste lasten gestegen) of staat op Zien bij de gegevens (een uitgesloten incasso). Elk signaal staat hooguit EEN keer. */
test('j: "Andere patronen" alleen met een staaf; elk signaal op precies een plek van Grip', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-03' });
  const r = await page.evaluate(() => { go('maand'); closeSheet(); const C = gripCyc(); const V = maandVooruit();
    const staaf = new Set((V.potjes || []).concat(V.vastePotjes || []).map((x) => x.k));   // onafhankelijk: de potjes van de forecast
    const tel = {}; const zet = (id, tab) => (tel[id] = tel[id] || []).push(tab);
    const neem = (tab, sel, attr, vast) => { gripKiesTab(tab);
      for (const e of document.querySelectorAll('#gripInhoud ' + sel)) zet(vast || (typeof attr === 'function' ? attr(e) : e.getAttribute(attr)), tab); };
    /* onderhoud7 (punt 59): "Andere patronen" is weg (stond: [data-anderepatroon]); een signaal met een staaf staat achter die staaf, als
       "waarom ›" bij een groot potje of bij zijn naam in de regel "N kleine potjes" */
    neem('begrijpen', '#gripBegWaarom [data-begwaarom][onclick]', (e) => (e.getAttribute('onclick').match(/gripNaarSymptoom\('([^']+)'/) || [])[1]); neem('begrijpen', '[data-begvastgestegen]', null, 'vast:gestegen');
    /* v558: contant tellen staat bij je gegevens op Zien en niet meer op Kiezen */
    neem('kiezen', '[data-kiescontant]', 'data-kies'); for (const x of vragenLijst()) zet(/^adm:(kas|contant|kasmoment)$/.test(x.id) ? 'lo:contant:' : x.id, 'zien');   /* v566: de lijst staat op Home */
    neem('terugblik', '[data-terugnasalaris]', null, 'inkomen:na');
    return { sym: C.sym.map((s) => [s.id, !!(s.k && staaf.has(s.k))]), tel }; });
  expect(r.sym.some((x) => x[1])).toBe(true); expect(r.sym.some((x) => !x[1])).toBe(true);   // invoer: beide soorten
  for (const [id, metStaaf] of r.sym) {
    const plekken = r.tel[id] || [];
    expect(plekken.length, id).toBe(1);
    if (metStaaf) expect(plekken[0], id).toBe('begrijpen');
  }
  expect((r.tel['lo:contant:'] || [])[0]).toBe('zien');
  expect((r.tel['inkomen:na'] || [])[0]).toBe('terugblik');
  expect((r.tel['lo:verlopen:SHURGARD NL'] || [])[0]).toBe('zien');
});

/* v535 (deel 5d/5e): Kiezen bestaat uit blok 2, blok 3 en "Al gekozen", plus blok 1 alleen zolang er een correctie open staat. Geen
   "Wacht op oorzaak", geen lege kaart, geen regel "je budget klopt". Een correctie die je deed of liet staan staat onder Al gekozen. */
test('k: Kiezen zonder Wacht op oorzaak; blok 1 verdwijnt als alles gedaan of afgewezen is, en de keuzes staan onder Al gekozen', async ({ page }) => {
  await S.boot(page, { dag: '2026-12-03' });
  /* v558 (gemigreerd): elke open correctie is een keuze (corr:<id>) en de kaart staat erachter; v565: Al gekozen staat weer op Kiezen */
  const kaarten = () => page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('kiezen'); const I = document.getElementById('gripInhoud'), ids = [...I.querySelectorAll('.card')].map((k) => k.id || '(zonder id)'), tekst = I.innerText;
    const keuzes = kiesKeuzes(gripCyc()).map((x) => x.id).filter((x) => x.startsWith('corr:')).map((x) => x.slice(5)); openKiesKaart('kiesbudget'); const kaart = !!document.querySelector('#kiesKaart #gripBudgetKloppen'); closeSheet();
    gripKiesTab('kiezen'); const al = !!document.querySelector('#gripKiesEerder #gripAlGekozen'); gripKiesTab('terugblik'); const T = document.getElementById('gripInhoud');
    const leeg = [...T.querySelectorAll('[data-terugeerder] .card')].filter((k) => !k.innerText.replace(/^[^\n]*\n?/, '').trim()).map((k) => k.id || k.innerText.slice(0, 30));
    gripKiesTab('kiezen'); return { ids, tekst, keuzes, kaart, al, leeg, open: (gripBudgetCorrecties() || { correcties: [] }).correcties.map((c) => c.id) }; });
  const a = await kaarten();
  expect(a.ids).not.toContain('gripWachtOorzaak'); expect(a.tekst).not.toMatch(/Wacht op oorzaak/i);
  expect(a.ids).not.toContain('gripTeKiezen'); expect(a.ids).not.toContain('gripGedragKiezen');
  expect(a.al).toBe(true); expect(a.leeg).toEqual([]);
  expect(a.tekst).not.toMatch(/Je budget klopt met je staven/);
  expect(a.open.length, 'invoer: er staat een correctie open').toBeGreaterThan(0);
  expect(a.keuzes.slice().sort()).toEqual(a.open.slice().sort()); expect(a.kaart).toBe(true);
  /* alles laten staan: geen correctie-keuze meer, geen kaart, en elk ervan onder Al gekozen met de dag */
  const ids = await page.evaluate(() => { const L = []; for (let i = 0; i < 40; i++) { openKiesKaart('kiesbudget'); const e = document.querySelector('#kiesKaart #gripBudgetKloppen [data-budklopaf]'); if (!e || !document.getElementById('sheetBg').classList.contains('show')) break;
      const r = e.closest('[data-budkloprij]'); L.push(r ? r.dataset.budkloprij : '?'); e.click(); } closeSheet(); return L; });
  expect(ids.length).toBeGreaterThan(0);
  const b = await kaarten();
  expect(b.keuzes).toEqual([]); expect(b.kaart).toBe(false); expect(b.leeg).toEqual([]);
  expect(b.tekst).not.toMatch(/Je budget klopt met je staven/);
  const g = await page.evaluate(() => [...document.querySelectorAll('#gripAlGekozen [data-budklopgekozen]')].map((e) => [e.dataset.budklopgekozen, e.dataset.budklopsoort, e.innerText]));
  expect(g.map((x) => x[0]).sort()).toEqual([...new Set(ids)].sort());
  for (const x of g) { expect(x[1]).toBe('laten'); expect(x[2]).toMatch(/laten staan op 3 dec/); }
  expect(await page.evaluate(() => (SET.budgetKlopLog[thisYM()] || []).length)).toBe(ids.length);
});
