/* v537 · Grip: Fundament is de basis (buffer + dure schuld), Lagen is wat erop bouwt (Reserveren, Doelen, Groeien).
 * Op tests/v537-stand.js (4 dec, GECONSTRUEERD): Auto Lease EUR 12.872 per 11 okt, EUR 537,33 per maand, 10,5%, drie gekoppelde termijnen;
 * Klarna 0%, DUO 0%; Peaks (Kayani) EUR 100 per maand lopend. De v536-weekmeting op tests/v536-stand.js.
 *   TZ=Europe/Amsterdam npx playwright test tests/v537.spec.js
 * a: Beschermen staat in precies een tegel (Fundament), Reserveren in precies een (Lagen).
 * b: Lagen telt 3 lagen; een laag onder plan draagt het grote getal, nooit "plan gehaald".
 * c: Fundament: het buffer-getal met oordeel, en de tegel "x van norm" met het tekort.
 * d: de lease: rest, rente per maand en einddatum (de annuiteit onafhankelijk nagerekend); Klarna en DUO zijn geen dure schuld.
 * e: de afweging: alleen bij een dure schuld EN beleggingsinleg, zonder selectie, na een keuze niet opnieuw.
 * f: de rentegrens in Instellingen: met 11% is de lease niet duur.
 * g: deel 3a: de kop van een afspraakkaart toont de laatste afgeronde week.
 * h: deel 3b: weken van voor v536 staan op "–", niet op "niet beantwoord". */
const { test, expect } = require('./klok');
require('./grip-tegels').probe(test);   // v568: in de periode staan er geen ringen op Zien; de inhoud van de tegels in een probe
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const S = require('./v537-stand');
const S6 = require('./v536-stand');

const grip = (page) => page.evaluate(() => { try { closeSheet(); } catch (_) {} go('maand'); window._gripTab = 'zien'; renderMaand(); __tegels(); });
const tegel = (page, k) => page.evaluate((k) => { const e = document.querySelector(`#gripMeters [data-meter="${k}"]`); return e ? e.innerText : null; }, k);
const sheet = (page, fn) => page.evaluate((fn) => { try { closeSheet(); } catch (_) {} window[fn](); const s = document.querySelector('#sheet'); return s ? s.innerText : ''; }, fn);

test('a · Beschermen alleen in Fundament, Reserveren alleen in Lagen', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  /* "Niets meer uit je spaargeld" staat er met een keuze van deze maand (de stand draagt die van november) */
  await page.evaluate(() => { SET.gripKeuze[thisYM()] = Object.assign({}, SET.gripKeuze[thisYM()] || {}, { spaargeld: Object.assign({}, SET.gripKeuze['2026-11'].spaargeld, { op: '2026-12-02' }) }); save(); });
  expect(await page.evaluate(() => lagenSpaargeldRegel().length > 0), 'invoer: de regel bestaat').toBe(true);
  await grip(page);
  const tL = await tegel(page, 'lagen'), tF = await tegel(page, 'fundament');
  const sL = await sheet(page, 'openGripLagen');
  const rijen = await page.evaluate(() => [...document.querySelectorAll('#gripLagenSheet [data-lagenrij]')].map((e) => e.getAttribute('data-lagenrij')));
  const lSpaar = await page.evaluate(() => !!document.querySelector('#gripLagenSheet [data-lagenspaargeld]'));
  const sF = await sheet(page, 'openGripFundament');
  const f = await page.evaluate(() => ({ buf: !!document.querySelector('#gripFundamentSheet [data-fundamentvw="buffer"]'), dek: !!document.querySelector('#gripFundamentSheet [data-fundamentvw="dekking"]'),
    geen: document.querySelectorAll('#gripFundamentSheet [data-fundamentgeen]').length, spaar: !!document.querySelector('#gripFundamentSheet [data-lagenspaargeld]') }));
  expect(rijen, 'Lagen-sheet: geen Beschermen').not.toContain('beschermen');
  expect(sL + tL, 'Lagen draagt het woord Beschermen niet').not.toMatch(/Beschermen/);
  expect(rijen, 'Reserveren staat in Lagen').toContain('reserveren');
  expect(f.buf, 'de buffer (Beschermen) staat in Fundament').toBe(true);
  expect(f.dek, 'reserveringen staan niet in Fundament').toBe(false);
  expect(sF + tF, 'Fundament noemt geen reserveringen').not.toMatch(/[Rr]eserver/);
  expect(f.geen, 'Inrichting woning · telt niet mee staat niet in Fundament').toBe(0);
  expect(sF, 'geen "telt niet mee"-doel in Fundament').not.toMatch(/Inrichting woning/);
  expect(f.spaar, '"Niets meer uit je spaargeld" staat in Fundament').toBe(true);
  expect(lSpaar, '... en niet meer in Lagen').toBe(false);
});

test('b · Lagen telt 3 lagen; een laag onder plan draagt het getal, nooit "plan gehaald"', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  await grip(page);
  const r = await page.evaluate(() => { const LG = lagenGripData(); const e = document.querySelector('#gripMeters [data-meter="lagen"]');
    return { n: LG.n, k: LG.lagen.map((l) => l.k), op: LG.opPlan, niet: LG.lagen.filter((l) => !(l.voorStort > l.plan - 0.5 || (l.plan <= 0.5 && l.voorStort > -0.5) || lagenOpPlan(l.voorStort, l.plan))).map((l) => [l.k, Math.round(l.plan - l.voorStort)]),
      tekst: e.innerText, groot: e.querySelector('[data-lagengroot]').getAttribute('data-lagengroot'), achter: (e.querySelector('[data-lagenachter]') || {}).getAttribute ? e.querySelector('[data-lagenachter]').getAttribute('data-lagenachter') : null,
      sub: e.querySelector('[data-lagensub]').getAttribute('data-lagenn'), netto: lagenGestort().netto, plan: lagenGestort().planOpzij }; });
  expect(r.n).toBe(3);
  expect(r.k).toEqual(['reserveren', 'doelen', 'groeien']);
  expect(r.sub, 'de tegel telt 3').toBe('3');
  expect(r.tekst).toMatch(new RegExp(`${r.op}/3`));
  expect(r.tekst, 'geen "plan gehaald" meer').not.toMatch(/plan gehaald/);
  expect(r.niet.length, 'de stand draagt een laag onder plan (Doelen, besteed uit Inrichting)').toBeGreaterThan(0);
  const [k, achter] = r.niet.sort((a, b) => b[1] - a[1])[0];
  expect(r.achter, 'het grote getal is de laag die het meest achter ligt').toBe(k);
  expect(+r.groot).toBe(achter);
  expect(r.tekst, 'met zijn naam').toMatch(/Doelen/);
  // de stroom: een regel erin, eruit, waarvan besteed
  await page.evaluate(() => openGripLagen());
  const st = await page.evaluate(() => { const e = document.querySelector('#gripLagenSheet [data-lagenstroomtekst]'); const G = lagenGestort();
    return { t: e && e.innerText, erin: G.gSav, eruit: G.eruit, best: G.besteed, waarom: !!document.querySelector('#gripLagenSheet #lagenWaarom') }; });
  expect(st.t).toMatch(/^Naar je spaarrekeningen deze periode: .* erin, .* eruit, waarvan .* besteed uit een doel$/);
  expect(st.waarom, 'de oude "Waarom"-uitleg staat niet meer in het sheet').toBe(false);
  // Groeien: een lijst per belegging
  const gl = await page.evaluate(() => [...document.querySelectorAll('[data-lagengroeien]')].map((e) => [e.getAttribute('data-lagengroeien'), e.getAttribute('data-groeistand'), e.innerText.replace(/\s+/g, ' ')]));
  expect(gl.length).toBeGreaterThan(0);
  expect(gl.find((x) => x[0] === 'kay')[1]).toBe('loopt');
  expect(gl.find((x) => x[0] === 'kay')[2]).toMatch(/€\s?100 per periode/);
  // "gepauzeerd door jou" na je eigen keuze
  await page.evaluate(() => { SET.belegKeuze = { kay: { maand: thisYM(), periode: fundamentPeriodeStart(), keuze: 'pauze', op: vandaagYMD() } }; save(); openGripLagen(); });
  expect(await page.evaluate(() => document.querySelector('[data-lagengroeien="kay"]').getAttribute('data-groeistand'))).toBe('pauze');
});

test('c · Fundament: het buffer-getal met oordeel; de tegel "x van norm" met het tekort', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  await page.evaluate(() => openGripFundament());
  const p = await page.evaluate(() => { const e = document.querySelector('[data-fundbufperiode]'); const b = lagenTegelData().lagen.find((l) => l.k === 'beschermen');
    return { plan: +e.getAttribute('data-plan'), erin: +e.getAttribute('data-erin'), opn: +e.getAttribute('data-opnames'), netto: +e.getAttribute('data-netto'), op: e.getAttribute('data-opplan'),
      oordeel: e.querySelector('[data-fundbufoordeel]').innerText, t: e.innerText, bplan: b.plan, bgest: b.gestort, berin: b.erin, opPlan: lagenOpPlan(b.gestort, b.plan) }; });
  expect(p.netto, 'netto = gestort min opnames uit het noodfonds').toBeCloseTo(p.erin - p.opn, 2);
  expect(p.netto, 'dezelfde telling als de laag Beschermen').toBeCloseTo(p.bgest, 2);
  expect(p.plan).toBe(Math.round(p.bplan));
  expect(p.op).toBe(p.opPlan ? '1' : '0');
  expect(p.oordeel).toMatch(p.opPlan ? /^op plan$/ : /onder plan$/);
  expect(p.t, 'een getal, geen streepje').not.toMatch(/—/);
  // onder de norm: ring "x van norm", groot het tekort
  await page.evaluate(() => { SET.bufferNorm = 5; save(); try { runMemoVergeten(); } catch (_) {} go('maand'); window._gripTab = 'zien'; renderMaand(); __tegels(); });
  const t = await page.evaluate(() => { const B = fundamentBufferNorm(), e = document.querySelector('#gripMeters [data-meter="fundament"]');
    return { B, tekst: e.innerText, groot: +e.querySelector('[data-fundamentgroot]').getAttribute('data-fundamentgroot') }; });
  expect(t.B.gehaald).toBe(false);
  expect(t.tekst).toMatch(new RegExp(String(t.B.maanden).replace('.', ',') + ' van 5'));
  expect(t.groot).toBe(Math.round(5 * (await page.evaluate(() => noodfondsModel().essCrisis))) - t.B.teller);
  if (t.B.vol) expect(t.tekst).toMatch(new RegExp('vol ' + t.B.vol));
});

test('d · de lease: rest, rente per maand en einddatum (annuiteit nagerekend); Klarna en DUO geen dure schuld', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  await page.evaluate(() => openGripFundament());
  const r = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-fundschuld]')].map((x) => ({ id: x.getAttribute('data-fundschuld'), rest: +x.getAttribute('data-rest'), pm: +x.getAttribute('data-rentepm'), vrij: x.getAttribute('data-vrij'), t: x.innerText }));
    return { e, ym: thisYM() }; });
  expect(r.e.map((x) => x.id), 'alleen de lease is duur').toEqual(['lease']);
  // onafhankelijk: EUR 12.872 per 11 okt, drie termijnen van 537,33 erna, rente 10,5% per jaar per termijn
  const j = 0.105 / 12; let rest = 12872; for (let i = 0; i < 3; i++) rest = rest - (537.33 - rest * j);
  expect(r.e[0].rest).toBe(Math.round(rest));
  expect(r.e[0].pm).toBeCloseTo(Math.round(rest * j * 100) / 100, 2);
  // annuiteit: n termijnen tot rest 0; december is al betaald, dus de eerste resterende termijn valt in januari
  let n = 0, x = rest; while (x > 0.005 && n < 1000) { x = x * (1 + j) - 537.33; n++; }
  const [y, m] = r.ym.split('-').map(Number), d = new Date(y, m - 1 + n, 1), ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  expect(r.e[0].vrij, 'einddatum zonder extra aflossen, met rente').toBe(ym);
  expect(r.e[0].t).toMatch(/daarna komt .*537 per maand vrij/);
  expect(r.e[0].t).toMatch(/Deze periode afgelost: .*537.*1 termijn/);
});

test('e · de afweging: alleen bij dure schuld EN inleg, zonder selectie, na een keuze niet opnieuw', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  await page.evaluate(() => openGripFundament());
  const v = await page.evaluate(() => { const e = document.querySelector('[data-fundafweging]'); const k = [...e.querySelectorAll('[data-fundafwegingknop]')];
    return { st: e.getAttribute('data-fundafweging'), zin: e.querySelector('[data-fundafwegingzin]').innerText, k: k.map((b) => b.getAttribute('data-fundafwegingknop')), cls: k.map((b) => b.className), pressed: k.map((b) => b.getAttribute('aria-pressed')), SETv: JSON.stringify(SET.fundamentAfweging || {}) }; });
  expect(v.st).toBe('open');
  expect(v.zin).toMatch(/^Je belegt €\s?100 per periode; elke euro op Auto Lease levert zeker 10,5% op\./);
  expect(v.k).toEqual(['door', 'aflossen']);
  expect(new Set(v.cls).size, 'niets voorgeselecteerd: dezelfde klasse').toBe(1);
  for (const c of v.cls) expect(c).not.toMatch(/\bon\b/);
  for (const p of v.pressed) expect(p).toBeNull();
  expect(v.SETv, 'renderen schrijft niets').toBe('{}');
  await page.evaluate(() => document.querySelector('[data-fundafwegingknop="door"]').click());
  const na = await page.evaluate(() => { openGripFundament(); const e = document.querySelector('[data-fundafweging]');
    return { st: e.getAttribute('data-fundafweging'), knop: document.querySelectorAll('[data-fundafwegingknop]').length, K: SET.fundamentAfweging[fundamentPeriodeStart()] }; });
  expect(na.st).toBe('gekozen');
  expect(na.knop, 'na de keuze geen vraag meer').toBe(0);
  expect(na.K.keuze).toBe('door');
  expect(na.K.op).toBe('2026-12-04');
  // later in dezelfde periode: niet opnieuw
  await S.boot(page, { dag: '2026-12-15' });
  await page.evaluate(() => { SET.fundamentAfweging = { [fundamentPeriodeStart()]: { keuze: 'door', op: '2026-12-04' } }; save(); openGripFundament(); });
  expect(await page.evaluate(() => document.querySelectorAll('[data-fundafwegingknop]').length)).toBe(0);
  // zonder dure schuld of zonder inleg: geen afweging
  for (const o of [{ dure: false }, { inleg: false }]) {
    await S.boot(page, o);
    await page.evaluate(() => openGripFundament());
    expect(await page.evaluate(() => !!document.querySelector('[data-fundafweging]')), JSON.stringify(o)).toBe(false);
  }
});

test('f · de rentegrens in Instellingen: met 11% is de lease niet duur', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  await page.evaluate(() => { go('set'); openSetSub('spelregels'); });
  const veld = page.locator('[data-setdureschuld]');
  await expect(veld).toHaveCount(1);
  await veld.fill('11');
  await veld.dispatchEvent('change');
  const r = await page.evaluate(() => { openGripFundament(); return { g: dureSchuldGrens(), n: dureSchulden().length, geen: !!document.querySelector('[data-fundgeendure]'), afw: !!document.querySelector('[data-fundafweging]') }; });
  expect(r.g).toBe(11);
  expect(r.n).toBe(0);
  expect(r.geen).toBe(true);
  expect(r.afw, 'zonder dure schuld ook geen afweging').toBe(false);
  await page.evaluate(() => { SET.dureSchuldGrens = ''; save(); });
  expect(await page.evaluate(() => dureSchulden().map((d) => d.id))).toEqual(['lease']);
});

const kop = (page) => page.evaluate(() => { go('maand'); window._gripTab = 'kiezen'; renderMaand(); const r = document.querySelector('[data-afspperiode="af10m"]'); if (!r) return null; closeSheet(); openWeekmSheet(); const w = document.querySelector('#weekmSheet [data-weekmsheetafspraak="af10m"]') || document.createElement('div');   // v558: de weekvragen staan in het sheet
  const k = r.querySelector('[data-afspkoers]'), A = gripAfsprakenPeriode(), S = afspStatus(A, A.afspraken.find((x) => x.a.id === 'af10m'));   // v551 (deel 2): de status
  return { week: +k.getAttribute('data-afspkopweek'), koers: k.getAttribute('data-afspkoers'), t: k.innerText, st: S.st, stTekst: S.tekst,
    antw: [...r.querySelectorAll('[data-weekantwoord]')].map((e) => [+e.getAttribute('data-weekantwoord'), e.getAttribute('data-weekstand'), e.innerText]),
    vr: [...w.querySelectorAll('[data-weekvraag]')].map((e) => +e.getAttribute('data-weekvraag')) }; });

test('g · deel 3a: de kop toont de laatste afgeronde week, niet de lopende', async ({ page }) => {
  test.setTimeout(120000);
  await S6.boot(page, { dag: '2026-11-27', kas: false });
  let k = await kop(page);
  expect(k.week, 'nog geen afgeronde week').toBe(0);
  /* v551 (deel 2, punt 90 B2): de kop zegt de STATUS (de verwachte uitkomst op de einddatum tegen de meetlat), niet meer "wk N binnen je meetlat"
     (dat stond naast "Als je zo doorgaat haal je het niet"); de laatste afgeronde week staat nog in data-afspkopweek. */
  expect(k.t).toBe(k.stTekst); expect(k.koers).toBe(k.st); expect(k.t).not.toMatch(/meetlat|loopt/);
  // weken: wk 1 24–29 nov, wk 2 30 nov – 6 dec, wk 3 7–13 dec; mis1 zet EUR 30 Uit eten op 26 nov (wk 1, meetlat van die week EUR 11)
  await S6.boot(page, { dag: '2026-12-02', kas: false, mis1: true });
  k = await kop(page);
  expect(k.week, '2 dec: week 1 is af, week 2 loopt').toBe(1);
  expect(k.t).toBe(k.stTekst); expect(k.koers).toBe(k.st);
  await S6.boot(page, { dag: '2026-12-09', kas: false, mis1: true });
  k = await kop(page);
  expect(k.week, '9 dec: week 2 is de laatste afgeronde, week 3 loopt').toBe(2);
  expect(k.t).toBe(k.stTekst); expect(k.koers).toBe(k.st);
});

test('h · deel 3b: een week van voor v536 staat op "–", niet op "niet beantwoord"', async ({ page }) => {
  test.setTimeout(120000);
  await S6.boot(page, { dag: '2026-12-07', kas: false, vanaf: '2026-12-03' });
  let k = await kop(page);
  expect(k.antw, 'week 1 eindigde op 29 nov, voor de weekmeting op dit toestel').toEqual([[1, 'voor', 'wk 1: –']]);
  expect(k.vr, 'geen vraag voor week 1, wel voor week 2').toEqual([2]);
  expect(await page.evaluate(() => weekmOpen().filter((q) => q.soort === 'week' && q.st.week === 1).length)).toBe(0);
  // bestond de weekmeting toen al, dan is het "niet beantwoord" (v536)
  await S6.boot(page, { dag: '2026-12-07', kas: false, vanaf: '2026-11-24' });
  k = await kop(page);
  expect(k.antw.map((x) => x.slice(0, 2))).toEqual([[1, 'nietbeantwoord']]);
  // een nieuw toestel legt de dag vast bij het laden
  expect(await page.evaluate(() => typeof SET.weekMetingVanaf === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(SET.weekMetingVanaf))).toBe(true);
});
