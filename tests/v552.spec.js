/* v552 (punt 92): Wat nu opvalt met context. Stand tests/v552-stand.js (GECONSTRUEERD, verzonnen namen en bedragen; de back-ups van de gebruiker
   staan nooit in de repo). Per signaal: de vergelijking met dezelfde dagen van de vorige periode (de bron van Inzichten), de drijver met hoe
   vaak en hoeveel per keer, de waarschijnlijke oorzaak en "Klopt dit?". Punt 6: de drijver wijst altijd dezelfde kant op als het verschil. */
const { test, expect } = require('./klok');
const S = require('./v552-stand');
const H = require('./v549-helpers');

const zien = (page) => page.evaluate(() => { try { closeSheet(); } catch (_) {} go('maand'); window._gripTab = 'zien'; renderMaand(); });
/* alle rijen van Wat nu opvalt, ook achter "nog N" */
const rijen = (page) => page.evaluate(() => [...document.querySelectorAll('#gripOpvalt [data-opvalt]')].map((e) => ({ k: e.dataset.opvalt, soort: e.dataset.opvaltsoort,
  nu: e.dataset.opvaltnu == null ? null : +e.dataset.opvaltnu, vo: e.dataset.opvaltvorig == null ? null : +e.dataset.opvaltvorig, d: e.dataset.opvaltdelta == null ? null : +e.dataset.opvaltdelta,
  label: (e.querySelector('[data-opvaltlabel]') || {}).dataset ? (e.querySelector('[data-opvaltlabel]') || { dataset: {} }).dataset.opvaltlabel || null : null,
  labelKleur: e.querySelector('[data-opvaltlabel]') ? e.querySelector('[data-opvaltlabel]').getAttribute('style') : '',
  r3: (e.querySelector('[data-opvaltr3]') || {}).textContent || '', r3title: e.querySelector('[data-opvaltr3]') ? e.querySelector('[data-opvaltr3]').getAttribute('title') : '' })));

test.describe('v552 · Wat nu opvalt met context', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });

  test('1. de vergelijking in de rij is de regel van die categorie op Inzichten "tegen vorige periode"', async ({ page }) => {
    await S.boot(page);
    await zien(page);
    const R = await rijen(page);
    const ins = await page.evaluate(() => { go('ins'); renderIns(); openEruitSoort('potjes');
      const o = {}; for (const r of document.querySelectorAll('[data-potgedrag] [data-potrij]')) { const c = [...r.children].map((x) => x.textContent.replace(/[^\d−-]/g, '').replace('−', '-'));
        o[r.dataset.potrij] = { vo: +c[1], nu: +c[2] }; } closeSheet(); return o; });
    const v = R.find((x) => x.k === 'vices'), u = R.find((x) => x.k === 'uiteten');
    expect(v && u, 'invoer: Vices en Uit eten staan in Wat nu opvalt').toBeTruthy();
    for (const x of [v, u]) { expect([x.vo, x.nu]).toEqual([ins[x.k].vo, ins[x.k].nu]); expect(x.d).toBe(x.nu - x.vo); }
    expect([v.vo, v.nu]).toEqual([200, 143]);   // de Kiosk-boeking van 20 nov (na dag 24 van de vorige periode) telt niet
    expect(v.r3).toMatch(/^vorige periode €200 · €57 minder/);
    expect(u.r3).toMatch(/^vorige periode €138 · \+€22/);
  });

  test('2. de drijver: hoe vaak en hoeveel per keer, volume + prijs is precies het verschil van die winkel', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => ['vices', 'uiteten'].map((k) => { const c = opvaltContext(k), o = c.drijver, V = prijsVolume(o);
      const aN = o.nN ? o.sN / o.nN : 0, aV = o.nV ? o.sV / o.nV : 0, prijsF = (aN - aV) * o.nN;
      return { k, naam: o.naam, nN: o.nN, nV: o.nV, diff: o.diff, volume: V.volume, prijs: V.prijs, prijsF, tekst: opvaltDrijverTekst(o), d: c.d,
        alle: c.partijen.map((p) => { const W = prijsVolume(p); return Math.round((W.volume + W.prijs) * 100) - Math.round(p.diff * 100); }) }; }));
    const v = r[0], u = r[1];
    expect([v.naam, v.nN, v.nV, v.diff]).toEqual(['Kiosk De Hoek', 5, 11, -77]);
    expect(v.volume).toBeCloseTo(-76.36, 2); expect(v.prijs).toBeCloseTo(-0.64, 2);
    expect(Math.round((v.volume + v.prijs) * 100)).toBe(Math.round(v.diff * 100));   // tot op de cent
    expect(Math.abs(v.prijs - v.prijsF)).toBeLessThan(0.01);   // de rest is (gemiddeld nu − gemiddeld vorige) × aantal nu
    expect(v.tekst).toBe('Kiosk De Hoek 5× tegen 11× · zelfde ±€13 per keer');
    expect(u.tekst).toBe('Pizzeria Roma 2× tegen 0×');
    for (const x of r) { expect(x.alle.every((c) => c === 0), 'elke winkel telt op').toBe(true); expect(Math.sign(x.diff)).toBe(Math.sign(x.d)); }
    /* even vaak: het bedrag per keer */
    const e = await page.evaluate(() => opvaltDrijverTekst({ naam: 'Winkel', nN: 3, nV: 3, sN: 48, sV: 105, diff: -57 }));
    expect(e).toBe('Winkel even vaak · €16 tegen €35 per keer');
  });

  test('3a. oorzaak: de afspraak op die categorie of winkel, met hoe vaak ervoor en erna', async ({ page }) => {
    await S.boot(page);
    const o = await page.evaluate(() => opvaltContext('vices').oorzaak);
    expect(o.soort).toBe('afspraak'); expect(o.afspraak).toBe('afkiosk');
    expect(o.tekst).toBe('sinds je afspraak (6 dec) 0× in 11 dagen, daarvoor 5× in 13 dagen');
  });
  test('3b. oorzaak: zonder afspraak je eigen antwoord over die categorie in deze periode', async ({ page }) => {
    await S.boot(page, { geenAfspraak: true, antwoord: true });
    const o = await page.evaluate(() => opvaltContext('vices').oorzaak);
    expect(o.soort).toBe('antwoord'); expect(o.tekst).toBe('je antwoord: Gewoonte · na het werk (10 dec)');
  });
  test('3d. oorzaak: met een afspraak en een eigen antwoord gaat de afspraak voor (de volgorde a, b, c)', async ({ page }) => {
    await S.boot(page, { antwoord: true });
    const o = await page.evaluate(() => ({ o: opvaltContext('vices').oorzaak, b: opvaltEigenAntwoord('vices', opvaltBasis().P) }));
    expect(o.b, 'invoer: er is ook een eigen antwoord').not.toBe(null);
    expect(o.o.soort).toBe('afspraak');
  });
  test('3c. oorzaak: zonder afspraak en zonder antwoord "geen verklaring bekend", met Wat speelde er?', async ({ page }) => {
    await S.boot(page, { geenAfspraak: true });
    const o = await page.evaluate(() => opvaltContext('vices').oorzaak);
    expect(o.soort).toBe('geen'); expect(o.tekst).toBe('geen verklaring bekend');
    const s = await page.evaluate(() => { openOpvaltWaarom('vices'); const el = document.getElementById('opvaltWaarom'); return { t: el.querySelector('[data-opvaltoorzaak]').textContent, klopt: !!el.querySelector('[data-opvaltklopt]') }; });
    expect(s.t).toBe('geen verklaring bekend · Wat speelde er? ›'); expect(s.klopt).toBe(false);
  });

  test('4. "Klopt dit?": zonder tik niets; ja schrijft het logboek en verandert de rij; iets anders toont je tekst', async ({ page }) => {
    await S.boot(page);
    const voor = await page.evaluate(() => { openOpvaltWaarom('vices'); const el = document.getElementById('opvaltWaarom');
      return { log: (SET.opvaltOorzaakLog || []).length, ant: SET.opvaltOorzaak || null, knoppen: [...el.querySelectorAll('[data-opvaltklopt] button')].map((b) => [b.textContent, b.className]),
        vakken: [...el.querySelectorAll('[data-opvaltvak]')].map((v) => v.dataset.opvaltvak), oorz: el.querySelector('[data-opvaltoorzaak]').textContent,
        split: (el.querySelector('[data-opvaltsplit]') || {}).textContent || '', partijen: [...el.querySelectorAll('[data-opvaltpartij]')].map((p) => [p.dataset.opvaltpartij, +p.dataset.diff]),
        afsp: [...el.querySelectorAll('[data-opvaltafsp]')].map((a) => a.dataset.opvaltafsp) }; });
    expect(voor.log).toBe(0); expect(voor.ant).toBe(null);
    expect(voor.knoppen).toEqual([['ja', 'btn sec'], ['iets anders…', 'btn sec']]);   // niets voorgeselecteerd
    expect(voor.vakken).toEqual(['budget', 'vorige']);
    expect(voor.oorz).toBe('Waarschijnlijk: sinds je afspraak (6 dec) 0× in 11 dagen, daarvoor 5× in 13 dagen');
    expect(voor.split).toBe('minder vaak −€76 · per keer −€1 (€13 → €13)');
    expect(voor.partijen.reduce((a, x) => a + Math.round(x[1]), 0)).toBe(-57);   // de regels tellen op tot het verschil
    expect(voor.afsp).toContain('afkiosk');
    await page.evaluate(() => document.querySelector('[data-opvaltja]').click());
    const na = await page.evaluate(() => ({ log: SET.opvaltOorzaakLog, ant: SET.opvaltOorzaak }));
    expect(na.log.length).toBe(1);
    expect(na.log[0]).toMatchObject({ keuze: 'ja', cat: 'vices', periode: '2026-11-24', op: '2026-12-17', tekst: 'sinds je afspraak (6 dec) 0× in 11 dagen, daarvoor 5× in 13 dagen' });
    await zien(page);
    const v = (await rijen(page)).find((x) => x.k === 'vices');
    expect(v.r3).toBe('vorige periode €200 · €57 minder · oorzaak: sinds je afspraak (6 dec) 0× in 11 dagen, daarvoor 5× in 13 dagen (bevestigd)');
    const lb = await page.evaluate(() => { go('logboek'); renderLogboek(); const b = document.querySelector('[data-logopvaltoorzaak]'); const T = bijJouWerkt(); return { b: b ? b.textContent : '', oorzaak: T.oorzaak }; });
    expect(lb.b).toMatch(/Vices · klopt: sinds je afspraak/); expect(lb.oorzaak).toEqual({ n: 1, ja: 1, anders: 0 });
    /* iets anders: vrije tekst */
    await page.evaluate(() => { openOpvaltAnders('uiteten'); document.querySelector('[data-opvaltandersbewaar]').click(); });
    expect(await page.evaluate(() => (SET.opvaltOorzaakLog || []).length), 'zonder tekst niets').toBe(1);
    await page.evaluate(() => { openOpvaltAnders('uiteten'); document.querySelector('[data-opvaltandersveld]').value = 'verjaardag van een vriend'; document.querySelector('[data-opvaltandersbewaar]').click(); });
    await zien(page);
    const u = (await rijen(page)).find((x) => x.k === 'uiteten');
    expect(u.r3).toBe('vorige periode €138 · +€22 · oorzaak: verjaardag van een vriend');
    expect(await page.evaluate(() => SET.opvaltOorzaakLog.length)).toBe(2);
  });

  test('5. label, kleur, volgorde en kop bij een signaal meer en een minder', async ({ page }) => {
    await S.boot(page);
    await zien(page);
    const R = (await rijen(page)).filter((x) => x.soort === 'tempo');
    expect(R.map((x) => [x.k, x.label])).toEqual([['uiteten', 'meer'], ['vices', 'minder']]);
    expect(R[0].labelKleur).toMatch(/--amber/); expect(R[1].labelKleur).toMatch(/--green/);
    const k = await page.evaluate(() => { const g = document.getElementById('gripOpvalt'); return { kop: g.querySelector('[data-opvaltkop]').textContent, beter: +g.dataset.opvaltbeter, n: +g.dataset.opvaltn }; });
    expect(k.kop).toBe(`Wat nu opvalt · ${k.n} · 1 beter dan vorige keer`); expect(k.beter).toBe(1);
    const t = await page.evaluate(() => [...document.querySelectorAll('#gripOpvalt [data-opvaltlabel]')].map((e) => e.textContent));
    expect(t).toEqual(['meer dan vorige keer', 'minder dan vorige keer']);
    /* de chip afspraak blijft, op de regel van budget en tempo */
    const c = await page.evaluate(() => [...document.querySelectorAll('#gripOpvalt [data-opvalt] [data-opvaltafspraak]')].map((e) => !!e.closest('[data-opvaltr2]')));
    expect(c.length).toBeGreaterThan(0); expect(c.every(Boolean)).toBe(true);
  });

  test('6. pasvorm: hooguit drie regels per rij, de derde kapt af, Zien past boven de koopbalk (390 en 360)', async ({ page }) => {
    for (const w of [390, 360]) {
      await page.setViewportSize({ width: w, height: 844 });
      /* 14 dec, periode bevestigd en de overboekingen binnen: Wat nu opvalt staat direct onder de tabs (op 17 dec staan er salariskaarten boven, en
         die passen op deze stand ook zonder v552 niet: gemeten 812 tegen 699 op 684bcf3) */
      await S.boot(page, { rustig: true, dag: '2026-12-14' });
      await zien(page);
      const p = await H.pas(page, 'maand');
      expect(p.bodem, `${w}: past boven de koopbalk`).toBeLessThanOrEqual(p.grens);
      expect(p.scrollH).toBeLessThanOrEqual(p.clientH);
      await page.evaluate(() => { const d = document.querySelector('#gripOpvalt [data-vak="opvaltnog"]'); if (d) d.open = true; });
      const r = await page.evaluate(() => [...document.querySelectorAll('#gripOpvalt [data-opvalt][data-opvaltnu]')].map((e) => { const kol = e.firstElementChild, r3 = e.querySelector('[data-opvaltr3]'), lh = parseFloat(getComputedStyle(r3).lineHeight) || 16;
        return { regels: kol.children.length, h: kol.getBoundingClientRect().height, r3een: r3.getBoundingClientRect().height <= lh + 1, ell: getComputedStyle(r3).textOverflow, ws: getComputedStyle(r3).whiteSpace, title: r3.getAttribute('title') || '' }; }));
      expect(r.length, 'invoer: twee signalen met context').toBe(2);
      for (const x of r) { expect(x.regels).toBe(3); expect(x.r3een).toBe(true); expect(x.ell).toBe('ellipsis'); expect(x.ws).toBe('nowrap'); expect(x.h).toBeLessThan(56); expect(x.title).toMatch(/^vorige periode /); }
    }
  });

  test('7. punt 6: de drijver heeft hetzelfde teken als het verschil, ook bij Contant (in zijn delen)', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => {
      /* Contant: minder gepind, maar je portemonnee liep leeg (de telling): het verschil is +190 en komt uit de telling, niet uit de opnames */
      const L = [{ naam: 'Opnames', nN: 1, nV: 2, sN: 250, sV: 500, diff: -250 }, { naam: 'Uit je portemonnee (telling)', nN: 1, nV: 1, sN: 125, sV: -315, diff: 440, los: true }];
      const dr = potDrijver(L, 190), tegen = potDrijver([L[0]], 190);
      /* de delen van Contant tellen op tot wat contantUitgegeven zegt */
      const kas = { opnTx: [{ amount: -250 }], ontv: 20, stort: 10, bron: 'telling', begin: 300, eind: 135, uitgegeven: 425 };
      const D = contantDelen(kas), som = D.reduce((a, x) => a + x.v, 0);
      /* elke categorie in de stand: de items tellen op tot de indeling (dezelfde bron) */
      const X = opvaltBasis(), ok = ['nu', 'vo'].every((z) => { const I = z === 'nu' ? X.In : X.Iv, P = X[z]; const per = {}; for (const x of I) per[x.k] = (per[x.k] || 0) + x.v;
        return Object.keys(Object.assign({}, P.dag, P.keer)).every((k) => Math.abs((per[k] || 0) - ((+P.dag[k] || 0) + (+P.keer[k] || 0))) < 0.01); });
      return { dr: dr && dr.naam, tegen, som, ok, tekst: opvaltDrijverTekst(dr) }; });
    expect(r.dr).toBe('Uit je portemonnee (telling)'); expect(r.tegen).toBe(null);
    expect(r.tekst).toBe('Uit je portemonnee (telling) €125 tegen -€315');
    expect(r.som).toBeCloseTo(425, 2); expect(r.ok).toBe(true);
    /* op Inzichten: de eerste winkel van elke drijver wijst dezelfde kant op als zijn potje */
    const ins = await page.evaluate(() => { go('ins'); renderIns(); openEruitSoort('potjes'); const X = opvaltBasis();
      return [...document.querySelectorAll('[data-potdrijver]')].map((e) => { const k = e.dataset.potdrijver, d = +e.dataset.delta, L = potPartijen(X.In, X.Iv, k), m = e.textContent.match(/·\s*(?:vorige periode\s*)?(?:\d+×\s*)?([^·€(]+?)\s+(?:à|€)/);
        const p = m ? L.find((o) => o.naam === m[1].trim()) : null; return { k, d, p: p ? p.diff : null }; }); });
    expect(ins.length).toBeGreaterThan(0);
    for (const x of ins) if (x.p != null) expect(Math.sign(x.p)).toBe(Math.sign(x.d));
  });

  test('7b. Contant met een opname deze periode: elke opname een keer, en de delen tellen op tot de indeling', async ({ page }) => {
    await S.boot(page, { contant: true });
    const r = await page.evaluate(() => { const X = opvaltBasis(), I = X.In.filter((x) => x.k === CONTANT_CAT), per = I.reduce((a, x) => a + x.v, 0);
      return { n: I.length, namen: I.map((x) => x.naam), per: Math.round(per * 100) / 100, ind: (+X.nu.dag[CONTANT_CAT] || 0) + (+X.nu.keer[CONTANT_CAT] || 0) }; });
    expect(r.n, 'invoer: Contant draagt deze periode iets').toBeGreaterThan(0);
    expect(r.namen.filter((n) => /Geldmaat/.test(n))).toEqual([]);   // de opname staat niet ook onder zijn eigen naam
    expect(r.per).toBeCloseTo(r.ind, 2);
  });
});
