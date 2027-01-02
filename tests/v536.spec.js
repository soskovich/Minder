/* v536 · Grip: het ritme van een periode (weekmeting, doorvraag, bijstelmoment, halverwege, afsluiten).
 * Op de nagebouwde stand tests/v536-stand.js (GECONSTRUEERD): periode 24 nov – 23 dec, maandagen 30 nov, 7, 14 en 21 dec;
 * "eerst 10 minuten" (regel, Uit eten & café, meetlat EUR 55) en "Vices-geld apart zetten" (vanzelf, meetlat EUR 60).
 *   TZ=Europe/Amsterdam npx playwright test tests/v536.spec.js
 * a: de weekvraag zonder selectie, open tot het einde van de week erna; daarna "niet beantwoord" (nooit "nee").
 * b: een vanzelf-afspraak krijgt een stipje en geen vraag.
 * c: "niet nodig" boven de meetlat geeft precies een doorvraag; onder de meetlat geen.
 * d: het bijstelmoment: wk 1 en wk 2 mis = een regel op Zien en een aanbod in blok 2; een week mis niet; na een keuze niet meer.
 * e: halverwege (14 dec): "haal je het niet" met het verwachte eind (onafhankelijk via brugIndeling, de bron van "Als je zo doorgaat").
 * f: afsluiten op 23 dec: de vraag zonder selectie, "later" laat hem staan, "ja" zet de periode met stipjes in Terugblik, en
 *    "Wat bij jou werkt" verandert pas daarna.
 * g: contant: op maandag een vraag zonder selectie; het antwoord is een kastelling.
 * h: Zien draagt "Weekmeting: 1 vraag ›" alleen zolang er een vraag open staat. */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const S = require('./v536-stand');

/* v558 (gemigreerd): de weekvragen zijn administratie: ze staan niet meer in de afspraakkaart op Kiezen maar in het sheet Weekmeting, bereikbaar
   vanuit Kloppen mijn gegevens. De kaart houdt de stipjes en de antwoorden. */
const kiezen = (page) => page.evaluate(() => { go('maand'); window._gripTab = 'kiezen'; renderMaand(); openWeekmSheet(); });
/* klikken via de DOM: de stand opent een krap-pop-up die een echte klik onderschept */
const klik = (page, sel) => page.evaluate((sel) => { try { closeSheet(); } catch (_) {} const e = document.querySelector(sel); if (!e) throw new Error('niet gevonden: ' + sel); e.click(); }, sel);
const zien = (page) => page.evaluate(() => { go('maand'); window._gripTab = 'zien'; renderMaand(); });
/* de weekvraag van een afspraak in blok 3: welke week, de knoppen en hun klassen */
const vraag = (page, id) => page.evaluate((id) => {
  const r = document.querySelector(`#gripInhoud [data-afspperiode="${id}"]`); if (!r) return null;
  if (document.querySelector('#gripInhoud [data-weekvraag]')) throw new Error('v558: een weekvraag staat niet op Kiezen');
  closeSheet(); openWeekmSheet(); const w = (document.getElementById('sheetBg').classList.contains('show') && document.querySelector(`#weekmSheet [data-weekmsheetafspraak="${id}"]`)) || document.createElement('div');
  const inG = gegevensTelling(gripCyc()).G.filter((x) => x.id.startsWith('adm:week:' + id + ':')).length; if (inG !== w.querySelectorAll('[data-weekvraag]').length) throw new Error('v558: de telling van Kloppen mijn gegevens en het sheet verschillen');
  const vr = [...w.querySelectorAll('[data-weekvraag]')].map((e) => ({ week: +e.getAttribute('data-weekvraag'),
    knoppen: [...e.querySelectorAll('[data-weekantw]')].map((b) => ({ k: b.getAttribute('data-weekantw'), cls: b.className, pressed: b.getAttribute('aria-pressed') })), tekst: e.innerText }));
  const antw = [...r.querySelectorAll('[data-weekantwoord]')].map((e) => ({ week: +e.getAttribute('data-weekantwoord'), stand: e.getAttribute('data-weekstand') }));
  return { vr, antw, door: w.querySelectorAll('[data-doorvraag]').length, doorTekst: [...w.querySelectorAll('[data-doorvraag]')].map((e) => e.innerText).join('|'),
    stips: [...r.querySelectorAll('[data-afspstip]')].map((e) => e.getAttribute('data-afspstip')) };
}, id);
const geenSelectie = (v) => {
  expect(v.knoppen.map((b) => b.k), 'ja / nee / niet nodig').toEqual(['ja', 'nee', 'nietnodig']);
  expect(new Set(v.knoppen.map((b) => b.cls)).size, 'de drie knoppen hebben dezelfde klasse (niets voorgekozen)').toBe(1);
  for (const b of v.knoppen) { expect(b.cls).not.toMatch(/\bon\b/); expect(b.pressed).toBeNull(); }
};

test('a · ma 30 nov de vraag zonder selectie; di 1 dec staat hij er nog; ma 7 dec wk 1 "niet beantwoord" en de vraag van wk 2', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, { dag: '2026-11-30', kas: false });
  await kiezen(page);
  let v = await vraag(page, 'af10m');
  expect(v.vr.map((x) => x.week), 'ma 30 nov: de vraag van week 1').toEqual([1]);
  geenSelectie(v.vr[0]);
  expect(v.vr[0].tekst).toMatch(/Heb je de 10 minuten gebruikt\?/);
  expect(await page.evaluate(() => JSON.stringify(SET.weekMeting || {})), 'renderen schrijft geen antwoord').toBe('{}');

  await S.boot(page, { dag: '2026-12-01', kas: false });
  await kiezen(page);
  v = await vraag(page, 'af10m');
  expect(v.vr.map((x) => x.week), 'di 1 dec: de vraag van week 1 staat er nog').toEqual([1]);
  geenSelectie(v.vr[0]);

  await S.boot(page, { dag: '2026-12-07', kas: false });
  await kiezen(page);
  v = await vraag(page, 'af10m');
  expect(v.antw, 'ma 7 dec: week 1 is niet beantwoord (en niet "nee")').toEqual([{ week: 1, stand: 'nietbeantwoord' }]);
  expect(v.vr.map((x) => x.week), 'ma 7 dec: de vraag van week 2').toEqual([2]);
  geenSelectie(v.vr[0]);
  const r = await page.evaluate(() => { const A = gripAfsprakenPeriode(), x = A.afspraken.find((y) => y.a.id === 'af10m'); return weekmVraagStand(A, x, x.stips[0]); });
  expect(r, 'de stand van week 1 is "niet beantwoord"').toEqual({ stand: 'nietbeantwoord' });

  // een antwoord staat in SET.weekMeting[periode][afspraak][week] en in de log
  await klik(page, '[data-weekmsheetafspraak="af10m"] [data-weekvraag="2"] [data-weekantw="ja"]');
  const L = await page.evaluate(() => ({ M: SET.weekMeting['2026-11-24'].af10m['2'], log: (SET.weekMetingLog || []).map((x) => [x.soort, x.afspraak, x.week, x.antwoord]) }));
  expect(L.M.antwoord).toBe('ja');
  expect(L.log).toEqual([['week', 'af10m', 2, 'ja']]);
  v = await vraag(page, 'af10m');
  expect(v.vr.length, 'na het antwoord geen open vraag meer').toBe(0);
});

test('b · een vanzelf-afspraak krijgt geen vraag, wel een stipje', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, { dag: '2026-12-07', kas: false });
  await kiezen(page);
  const v = await vraag(page, 'afvices');
  expect(v, 'de vanzelf-afspraak staat in blok 3').not.toBeNull();
  expect(v.vr.length, 'geen weekvraag').toBe(0);
  expect(v.antw.length, 'ook geen "niet beantwoord"').toBe(0);
  expect(v.stips.slice(0, 2), 'wel de stipjes van week 1 en 2').toEqual(['ok', 'ok']);
  expect(await page.evaluate(() => weekmOpen().filter((q) => q.x && q.x.a.id === 'afvices').length)).toBe(0);
});

test('c · "niet nodig" met een week boven de meetlat geeft precies een doorvraag; onder de meetlat geen', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, { dag: '2026-12-07', kas: false, mis: true });
  await kiezen(page);
  await klik(page, '[data-weekmsheetafspraak="af10m"] [data-weekvraag="2"] [data-weekantw="nietnodig"]');
  let v = await vraag(page, 'af10m');
  expect(v.door, 'precies een doorvraag').toBe(1);
  expect(v.doorTekst).toMatch(/Er ging €40 naar Uit eten & café\. Was er geen spanning\?/);
  const knoppen = await page.$$eval('[data-doorvraag] [data-doorantw]', (b) => b.map((x) => x.className));
  expect(knoppen.length).toBe(2); expect(new Set(knoppen).size, 'ja/nee zonder selectie').toBe(1);
  await klik(page, '[data-doorvraag] [data-doorantw="nee"]');
  v = await vraag(page, 'af10m');
  expect(v.door, 'na het antwoord geen tweede doorvraag').toBe(0);
  const log = await page.evaluate(() => SET.weekMetingLog.map((x) => [x.soort, x.antwoord]));
  expect(log).toEqual([['week', 'nietnodig'], ['doorvraag', 'nee']]);

  // onder de meetlat: geen doorvraag
  await S.boot(page, { dag: '2026-12-07', kas: false });
  await kiezen(page);
  await klik(page, '[data-weekmsheetafspraak="af10m"] [data-weekvraag="2"] [data-weekantw="nietnodig"]');
  v = await vraag(page, 'af10m');
  expect(v.door, 'onder de meetlat geen doorvraag').toBe(0);
});

test('d · het bijstelmoment: wk 1 en wk 2 mis op 7 dec; een week mis niet; na een keuze geen tweede', async ({ page }) => {
  test.setTimeout(120000);
  const meet = () => page.evaluate(() => {
    go('maand'); window._gripTab = 'zien'; renderMaand();
    const op = [...document.querySelectorAll('#gripOpvalt [data-opvaltsoort]')].map((e) => [e.getAttribute('data-opvaltsoort'), e.innerText]);
    window._gripTab = 'kiezen'; renderMaand(); if (document.querySelector('#gripInhoud [data-bijstel]')) throw new Error('v558: het bijstelmoment staat niet op Kiezen');
    window._gripTab = 'terugblik'; renderMaand();   // v558: Je gedrag daarna, met het bijstelmoment, staat in Terugblik
    const b2 = [...document.querySelectorAll('#gripGedrag [data-bijstel]')].map((e) => ({ id: e.getAttribute('data-bijstel'), vorm: e.getAttribute('data-bijstelvorm'), knoppen: [...e.querySelectorAll('[data-bijstelkies]')].map((b) => b.className) }));
    return { op, b2 };
  });
  await S.boot(page, { dag: '2026-12-07', kas: false, mis: true });
  let r = await meet();
  /* v551 (deel 2, punt 90 A): Wat nu opvalt gaat over geld; het bijstelmoment staat niet meer op Zien maar alleen als aanbod in blok 2 (Kiezen),
     en een signaal op die categorie draagt de chip "afspraak" (v551b.spec.js A2) */
  expect(r.op.filter((x) => x[0] === 'bijstel').length, 'geen regel op Zien').toBe(0);
  expect(r.op.filter((x) => /10 minuten/.test(x[1])).length, 'geen afspraakregel op Zien').toBe(0);
  expect(r.b2.length, 'een aanbod in blok 2').toBe(1);
  expect(r.b2[0].vorm, 'een andere vorm, eerst de soort die bij jou werkt (vanzelf)').toBe('vanzelf');
  expect(new Set(r.b2[0].knoppen).size, 'niets voorgekozen').toBe(1);

  // een keuze: daarna in dezelfde periode niet meer
  await page.evaluate(() => weekmBijstelKies('af10m', 'laten'));
  r = await meet();
  expect(r.op.filter((x) => x[0] === 'bijstel').length).toBe(0);
  expect(r.b2.length).toBe(0);
  expect(await page.evaluate(() => [SET.bijstelMoment['2026-11-24'].af10m.keuze, SET.weekMetingLog.filter((x) => x.soort === 'bijstel').length])).toEqual(['laten', 1]);

  // een week mis: geen bijstelmoment
  await S.boot(page, { dag: '2026-12-07', kas: false, mis1: true });
  r = await meet();
  expect(r.op.filter((x) => x[0] === 'bijstel').length, 'een week mis: geen regel').toBe(0);
  expect(r.b2.length, 'een week mis: geen aanbod').toBe(0);
  // een week "niet beantwoord" telt niet als mis: de meting uit de boekingen beslist
  await S.boot(page, { dag: '2026-12-14', kas: false });
  r = await meet();
  expect(r.b2.length, 'geen uitgave boven de meetlat, wel twee weken zonder antwoord: geen bijstelmoment').toBe(0);
});

test('e · halverwege op 14 dec: "haal je het niet" met het verwachte eind tegen de meetlat', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, { dag: '2026-12-14', kas: false, mis: true });
  await kiezen(page);
  const r = await page.evaluate(() => {
    const e = document.querySelector('[data-afspperiode="af10m"] [data-afsphalverwege]');
    const I = brugIndeling(maandVooruit()), pots = [...(I.g('boven').pots || []), ...(I.g('onder').pots || [])];   // de indeling die begBrug ("Als je zo doorgaat") leest
    const p = pots.find((x) => x.k === 'uiteten');
    let raw = 0; for (const t of TX) if (t.date >= '2026-11-24' && t.date <= '2026-12-14' && t.amount < 0 && catOf(t) === 'uiteten') raw -= t.amount;
    return { tekst: e ? e.innerText : null, haal: e && e.getAttribute('data-afsphalverwege'), x: e && +e.getAttribute('data-afsphalvex'), lat: e && +e.getAttribute('data-afsphalvelat'),
      brugV: p ? Math.round(p.v) : null, raw: Math.round(raw), budget: Math.round(+SET.budgets.uiteten || 0) };
  });
  expect(r.tekst).not.toBeNull();
  expect(r.x, 'het bedrag is het verwachte eind uit de brug van "Als je zo doorgaat"').toBe(r.brugV);
  expect(r.x, 'en minstens wat er al uitging (rauw uit TX: 30 + 40)').toBeGreaterThanOrEqual(r.raw);
  expect(r.raw).toBe(70);
  expect(r.lat).toBe(55);
  expect(r.haal).toBe(r.x <= r.lat ? 'haal' : 'niet');
  expect(r.haal).toBe('niet');
  expect(r.tekst).toBe(`Als je zo doorgaat haal je het niet: ≈ €${r.x} tegen je meetlat van €55`);
  // voor week 3 nog niet
  await S.boot(page, { dag: '2026-12-01', kas: false, mis: true });
  await kiezen(page);
  expect(await page.$$eval('[data-afsphalverwege]', (e) => e.length), 'op 1 dec (week 2) nog geen halverwege').toBe(0);
  // onder de meetlat: haal je het
  await S.boot(page, { dag: '2026-12-14', kas: false });
  await kiezen(page);
  expect(await page.$eval('[data-afspperiode="af10m"] [data-afsphalverwege]', (e) => e.getAttribute('data-afsphalverwege'))).toBe('haal');
});

test('f · afsluiten op 23 dec: zonder selectie; later laat hem staan; ja zet de stipjes in Terugblik en dan pas verandert "Wat bij jou werkt"', async ({ page }) => {
  test.setTimeout(120000);
  // op 22 dec nog geen vraag over de lopende periode
  await S.boot(page, { dag: '2026-12-22', kas: false });
  expect(await page.evaluate(() => (terugAfsluitVraag() || {}).key || null)).not.toBe('P:2026-11-24');

  await S.boot(page, { dag: '2026-12-23', kas: false, mis: true });
  const lees = () => page.evaluate(() => { go('maand'); window._gripTab = 'terugblik'; renderMaand();
    const q = document.querySelector('[data-terugafsluitvraag]');
    return { vraag: q ? q.getAttribute('data-terugafsluitvraag') : null, tekst: q ? q.innerText : '', knoppen: q ? [...q.querySelectorAll('[data-terugafsluit]')].map((b) => b.className) : [],
      afgesloten: !!((SET.maandAfsluiting || {})['P:2026-11-24']), bij: (() => { const T = bijJouWerkt(); return { v: T.vanzelf.n, r: T.regel.n, ok: T.vanzelf.ok + T.regel.ok }; })() }; });
  let r = await lees();
  expect(r.vraag, 'op de laatste dag de vraag over deze periode').toBe('P:2026-11-24');
  expect(r.tekst).toMatch(/24 nov – 23 dec afsluiten\?/i);
  expect(r.knoppen.length).toBe(2); expect(new Set(r.knoppen).size, 'ja / later zonder selectie').toBe(1);
  expect(r.afgesloten, 'niets vanzelf').toBe(false);
  const voor = r.bij;

  await klik(page, '[data-terugafsluit="later"]');
  r = await lees();
  expect(r.afgesloten, 'later sluit niets af').toBe(false);
  expect(r.bij, 'Wat bij jou werkt ongewijzigd').toEqual(voor);
  expect(await page.evaluate(() => (SET.afsluitLog || []).filter((x) => x.keuze === 'later' && x.key === 'P:2026-11-24').length), 'later staat in de log').toBe(1);
  await page.evaluate(() => { window._terugLater = {}; });
  r = await lees();
  expect(r.vraag, 'bij de volgende start staat de vraag er weer').toBe('P:2026-11-24');

  await klik(page, '[data-terugafsluit="ja"]');
  r = await lees();
  expect(r.afgesloten).toBe(true);
  const T = await page.evaluate(() => { const b = document.querySelector('[data-terugperiode="P:2026-11-24"]'); if (!b) return null;
    return [...b.querySelectorAll('[data-terugkeuze]')].map((e) => ({ id: e.getAttribute('data-terugkeuze'), s: e.getAttribute('data-terugstand'), kl: e.getAttribute('data-klasse'), stips: [...e.querySelectorAll('[data-terugstip]')].map((i) => i.getAttribute('data-terugstip')) })); });
  expect(T, 'de periode staat in Terugblik').not.toBeNull();
  const tien = T.find((x) => /af10m/.test(x.id)), vic = T.find((x) => /afvices/.test(x.id));
  expect(tien.s, '"eerst 10 minuten": EUR 70 tegen 55 = ✗').toBe('nee');
  expect(tien.stips).toEqual(['over', 'over', 'ok', 'ok', 'ok']);
  expect(vic.s).toBe('ok'); expect(vic.stips).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
  expect(r.bij.r, 'Wat bij jou werkt telt de regel nu mee').toBe(voor.r + 1);
  expect(r.bij.v).toBe(voor.v + 1);
  expect(await page.evaluate(() => (SET.afsluitLog || []).filter((x) => x.key === 'P:2026-11-24' && !x.keuze).length), 'de afsluiting staat in de log').toBe(1);
});

test('g · contant: op maandag een vraag zonder selectie; het antwoord wordt een kastelling', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, { dag: '2026-12-07' });
  await kiezen(page);
  const r = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-weekkas]')]; const i = document.getElementById('weekKasInput');
    return { n: e.length, tekst: e.map((x) => x.innerText).join('|'), waarde: i ? i.value : null, oud: document.querySelectorAll('[data-kiescontant]:not([data-weekkas])').length, opK: document.querySelectorAll('#gripInhoud [data-weekkas]').length }; });
  expect(r.n, 'een contant-vraag').toBe(1); expect(r.opK, 'v558: in het sheet, niet op Kiezen').toBe(0);
  expect(r.tekst).toMatch(/Hoeveel contant heb je nog\?/);
  expect(r.waarde, 'het veld is leeg (niets voorgekozen)').toBe('');
  expect(r.oud, 'de losse regel "tel wat je in je zak hebt" staat er niet naast').toBe(0);
  await page.evaluate(() => { document.getElementById('weekKasInput').value = '120'; });
  await klik(page, '[data-weekkasbewaar]');
  const n = await page.evaluate(() => ({ T: contantTelling(), n: gegevensTelling(gripCyc()).G.filter((x) => x.id === 'adm:kas').length + (document.getElementById('sheetBg').classList.contains('show') ? document.querySelectorAll('[data-weekkas]').length : 0), log: SET.weekMetingLog.filter((x) => x.soort === 'kas').map((x) => x.antwoord), M: SET.weekMeting['2026-11-24'].__kas }));
  expect(n.T, 'een kastelling van vandaag').toEqual(expect.objectContaining({ datum: '2026-12-07', stand: 120 }));
  expect(n.n, 'de vraag is weg').toBe(0);
  expect(n.log).toEqual([120]);
  expect(Object.keys(n.M)).toEqual(['3']);
  // de eerste week (de salarisdag) heeft geen contant-vraag
  await S.boot(page, { dag: '2026-11-26' });
  expect(await page.evaluate(() => weekmKasVraag())).toBeNull();
});

/* v568: de regel "Weekmeting: N vraag ›" staat niet meer op Zien; de weekvragen staan in de lijst vragen op Home (vragenLijst, v566) */
test('h · Home: de weekvragen alleen zolang er een vraag open staat', async ({ page }) => {
  test.setTimeout(120000);
  const regel = () => page.evaluate(() => { go('maand'); window._gripTab = 'zien'; renderMaand(); if (document.querySelector('[data-weekmetingregel]')) throw new Error('de regel staat nog op Zien'); return vragenLijst(gripCyc()).filter((x) => /^(actie:)?adm:(week|kas)(:|$)/.test(String(x.id))).map((x) => x.titel); });
  await S.boot(page, { dag: '2026-11-26', kas: false });
  expect(await regel(), 'in week 1 nog geen vraag').toEqual([]);
  await S.boot(page, { dag: '2026-11-30', kas: false });
  expect(await regel()).toHaveLength(1);
  await page.evaluate(() => weekmAntw('af10m', 1, 'nee'));
  expect(await regel(), 'na het antwoord geen vraag').toEqual([]);
  // met contant erbij: twee vragen
  await S.boot(page, { dag: '2026-11-30' });
  const r = await regel(); expect(r).toHaveLength(2); expect(r.join(' ')).toContain('contant');
});
