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
  /* v555 (deel 2): in een korte rij staat de vergelijking in regel 2 (tests/v555.spec.js, T2); 1, 4 en 5 lezen de volle rij en krijgen dus een hoge pagina.
     Het label vervalt als de vergelijking anders afkapt (opvaltVergPast, test 9), dus ook een bredere */
  const ruim = (page) => page.setViewportSize({ width: 520, height: 1600 });

  test('1. de vergelijking in de rij is de regel van die categorie op Inzichten "tegen vorige periode"', async ({ page }) => {
    await ruim(page);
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
    expect(v.r3).toMatch(/^minder dan vorige keer · vorige periode €200 · €57 minder/);   // v552 ronde 2 (punt 2): het label aan het begin van regel 3
    expect(u.r3).toMatch(/^meer dan vorige keer · vorige periode €138 · \+€22/);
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
    expect(o.tekst).toBe('Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0×');   // v552 ronde 2: een afspraak op een winkel telt die winkel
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
    await ruim(page);
    await S.boot(page);
    const voor = await page.evaluate(() => { openOpvaltWaarom('vices'); const el = document.getElementById('opvaltWaarom');
      return { log: (SET.opvaltOorzaakLog || []).length, ant: SET.opvaltOorzaak || null, knoppen: [...el.querySelectorAll('[data-opvaltklopt] button')].map((b) => [b.textContent, b.className]),
        vakken: [...el.querySelectorAll('[data-opvaltvak]')].map((v) => v.dataset.opvaltvak), oorz: el.querySelector('[data-opvaltoorzaak]').textContent,
        split: (el.querySelector('[data-opvaltsplit]') || {}).textContent || '', partijen: [...el.querySelectorAll('[data-opvaltpartij]')].map((p) => [p.dataset.opvaltpartij, +p.dataset.diff]),
        afsp: [...el.querySelectorAll('[data-opvaltafsp]')].map((a) => a.dataset.opvaltafsp) }; });
    expect(voor.log).toBe(0); expect(voor.ant).toBe(null);
    expect(voor.knoppen).toEqual([['ja', 'btn sec'], ['iets anders…', 'btn sec']]);   // niets voorgeselecteerd
    expect(voor.vakken).toEqual(['budget', 'vorige']);
    expect(voor.oorz).toBe('Waarschijnlijk: Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0×');
    expect(voor.split).toBe('minder vaak −€76 · per keer −€1 (€13 → €13)');
    expect(voor.partijen.reduce((a, x) => a + Math.round(x[1]), 0)).toBe(-57);   // de regels tellen op tot het verschil
    expect(voor.afsp).toContain('afkiosk');
    await page.evaluate(() => document.querySelector('[data-opvaltja]').click());
    const na = await page.evaluate(() => ({ log: SET.opvaltOorzaakLog, ant: SET.opvaltOorzaak }));
    expect(na.log.length).toBe(1);
    expect(na.log[0]).toMatchObject({ keuze: 'ja', cat: 'vices', periode: '2026-11-24', op: '2026-12-17', tekst: 'Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0×' });
    await zien(page);
    const v = (await rijen(page)).find((x) => x.k === 'vices');
    expect(v.r3).toBe('minder dan vorige keer · vorige periode €200 · €57 minder · oorzaak: Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0× (bevestigd)');
    const lb = await page.evaluate(() => { go('logboek'); renderLogboek(); const b = document.querySelector('[data-logopvaltoorzaak]'); const T = bijJouWerkt(); return { b: b ? b.textContent : '', oorzaak: T.oorzaak }; });
    expect(lb.b).toMatch(/Vices · klopt: Kiosk De Hoek 5× in 13 dagen vóór je afspraak/); expect(lb.oorzaak).toEqual({ n: 1, ja: 1, anders: 0 });
    /* iets anders: vrije tekst */
    await page.evaluate(() => { openOpvaltAnders('uiteten'); document.querySelector('[data-opvaltandersbewaar]').click(); });
    expect(await page.evaluate(() => (SET.opvaltOorzaakLog || []).length), 'zonder tekst niets').toBe(1);
    await page.evaluate(() => { openOpvaltAnders('uiteten'); document.querySelector('[data-opvaltandersveld]').value = 'verjaardag van een vriend'; document.querySelector('[data-opvaltandersbewaar]').click(); });
    await zien(page);
    const u = (await rijen(page)).find((x) => x.k === 'uiteten');
    expect(u.r3).toBe('meer dan vorige keer · vorige periode €138 · +€22 · oorzaak: verjaardag van een vriend');
    expect(await page.evaluate(() => SET.opvaltOorzaakLog.length)).toBe(2);
  });

  test('5. label, kleur, volgorde en kop bij een signaal meer en een minder', async ({ page }) => {
    await ruim(page);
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
      for (const x of r) { expect(x.regels).toBe(3); expect(x.r3een).toBe(true); expect(x.ell).toBe('ellipsis'); expect(x.ws).toBe('nowrap'); expect(x.h).toBeLessThan(56); expect(x.title).toMatch(/^(meer|minder) dan vorige keer · vorige periode /); }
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
  /* ===== v552 ronde 2 (gemeten door de gebruiker op de back-up van 22 dec, klok 22 dec) ===== */
  test('8. punt 1: een afspraak op winkel A verklaart geen drijver van winkel B; de oorzaak telt A, ervoor en erna, en nooit "0× … 0×"', async ({ page }) => {
    await S.boot(page, { drank: true });
    const r = await page.evaluate(() => { const c = opvaltContext('vices'); return { d: c.d, dr: c.drijver.naam, diff: c.drijver.diff, o: c.oorzaak }; });
    expect([r.dr, r.diff], 'invoer: de grootste drijver is Drankhandel Noord, zonder afspraak').toEqual(['Drankhandel Noord', -84]);
    expect(r.o).toMatchObject({ soort: 'afspraak', afspraak: 'afkiosk', winkel: 'Kiosk De Hoek', op: '2026-12-06', nVoor: 5, nNa: 0 });
    expect(r.o.tekst).toBe('Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0×');
    /* een afspraak die Drankhandel noemt, terwijl daar ervoor en erna 0× betaald is: geen oorzaak, de volgende drijver met een passende afspraak wel */
    await S.boot(page, { drank: true, afspDrank: true });
    const r2 = await page.evaluate(() => { const c = opvaltContext('vices'); openOpvaltWaarom('vices'); const t = document.querySelector('[data-opvaltoorzaak]').textContent; closeSheet(); return { o: c.oorzaak, t }; });
    expect(r2.o.afspraak).toBe('afkiosk');
    expect(r2.t).toBe('Waarschijnlijk: Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0×');
    expect(r2.t).not.toMatch(/0×[^0-9]*daarvoor 0×/);
    /* zonder passende afspraak: de volgende stap (hier geen eigen antwoord, dus Wat speelde er?) */
    await S.boot(page, { drank: true, afspDrank: true, zonderKiosk: true });
    expect(await page.evaluate(() => opvaltContext('vices').oorzaak.soort)).toBe('geen');
    await S.boot(page, { drank: true, afspDrank: true, zonderKiosk: true, antwoord: true });
    expect(await page.evaluate(() => opvaltContext('vices').oorzaak.soort)).toBe('antwoord');
  });
  test('8b. punt 1: een afspraak op de hele categorie telt de categorie, en alleen als er per dag minder betaald is dan ervoor', async ({ page }) => {
    await S.boot(page, { drank: true, zonderKiosk: true, afspCat: true });
    const o = await page.evaluate(() => opvaltContext('vices').oorzaak);
    expect(o).toMatchObject({ soort: 'afspraak', afspraak: 'afcat', winkel: null, op: '2026-12-03', nVoor: 4, nNa: 2 });
    expect(o.tekst).toBe('sinds je afspraak (3 dec) 2× in 14 dagen, daarvoor 4× in 10 dagen');
    /* gemaakt op de eerste dag (24 nov): 0× ervoor, 6× erna; per dag meer, dus geen oorzaak */
    await S.boot(page, { drank: true, zonderKiosk: true, afspCat: true, afspCatOp: '2026-11-24' });
    expect(await page.evaluate(() => opvaltContext('vices').oorzaak.soort)).toBe('geen');
  });
  test('8c. punt 1: de dag in de oorzaak is de dag waarop je de afspraak maakte (a.op), ook als er een nieuwere afspraak op de categorie is', async ({ page }) => {
    /* tot ronde 2 nam Minder de nieuwste afspraak op de categorie: met een categorie-afspraak van 7 dec erbij noemde hij 7 dec, met de telling van
       de drijver (gemeten door de gebruiker: "sinds je afspraak (7 dec) 0× in 15 dagen, daarvoor 0× in 14 dagen") */
    await S.boot(page, { drank: true, afspCat: true, afspCatOp: '2026-12-07' });
    const o = await page.evaluate(() => opvaltContext('vices').oorzaak);
    expect(o.afspraak).toBe('afkiosk'); expect(o.op).toBe('2026-12-06');
    expect(o.tekst).toBe('Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0×');
  });

  test('9. punt 2: de titel kapt nooit af, en de vergelijking in regel 3 ook niet; het label ervoor vervalt als dat nodig is (360 en 390)', async ({ page }) => {
    for (const w of [360, 390]) {
      await page.setViewportSize({ width: w, height: 844 });
      await S.boot(page, { rustig: true, dag: '2026-12-14' });
      await zien(page);
      const r = await page.evaluate(() => [...document.querySelectorAll('#gripOpvalt [data-opvalt][data-opvaltnu]')].map((e) => { const t = e.querySelector('[data-opvalttitel]'), r3 = e.querySelector('[data-opvaltr3]'), l = e.querySelector('[data-opvaltlabel]');
        return { tekst: t.textContent, sw: t.scrollWidth, cw: t.clientWidth, ell: getComputedStyle(t).textOverflow, ws: getComputedStyle(t).whiteSpace, labelInR3: !!(l && r3.contains(l)), r3begin: r3.textContent.slice(0, 22), r3title: r3.title,
          vergIn: (() => { const v = r3.querySelector('[data-opvaltverg]'); return !!v && v.getBoundingClientRect().right <= r3.getBoundingClientRect().right + 0.5 && /€/.test(v.textContent); })() }; }));
      expect(r.length, 'invoer: twee signalen met context').toBe(2);
      for (const x of r) { expect(x.sw, `${w}: ${x.tekst}`).toBeLessThanOrEqual(x.cw); expect(x.ell).not.toBe('ellipsis'); expect(x.ws).not.toBe('nowrap');
        expect(x.tekst).toMatch(/boven tempo$/); 
        /* v555 (deel 2): het verschil met de vorige periode staat er heel; het label staat er alleen als het past, en altijd in de title */
        expect(x.vergIn, `${w}: de vergelijking is niet afgekapt`).toBe(true); expect(x.r3title).toMatch(/^(meer|minder) dan vorige keer · vorige periode €/); expect(x.r3begin).toMatch(x.labelInR3 ? /^(meer|minder) dan vorige keer/ : /^vorige periode €/); }
      const p = await H.pas(page, 'maand'); expect(p.bodem, `${w}: past`).toBeLessThanOrEqual(p.grens);
    }
  });
});

/* v552 ronde 2 (punt 3 en 4): tussen de salarisdag (ma 21 dec) en de periodestart (do 24 dec). Stand tests/v523-stand.js met het decembersalaris op
   21 dec (GECONSTRUEERD, zoals v551y). */
/* v552 ronde 3: rijen met context zijn drie regels. Gemeten door de gebruiker op zijn back-up van 11 dec_1 (19, 22, 23 dec, oude sync): Grip liep
   13 px over de koopbalk (712 tegen 699, scrollHeight 857) want het schuiven naar "nog N" hield bij een melding op en die was drie regels hoog.
   Nagebouwd op deze stand met een lagere pagina (360 x 820): ook met een zichtbare melding past hij alleen als die kort is (twee regels). */
test.describe('v552 ronde 3 · Zien past met rijen van drie regels', () => {
  test('12. bij krappe ruimte blijft de vergelijking staan (v555), Zien past, en geen melding verdwijnt', async ({ page }) => {
    const lees = () => page.evaluate(() => { const o = document.getElementById('gripOpvalt'), de = document.documentElement;
      const rij = [...o.querySelectorAll(':scope > .row[data-opvaltnu]')].map((e) => { const r3 = e.querySelector('[data-opvaltr3]');
        return { k: e.dataset.opvalt, kort: e.hasAttribute('data-opvaltkort'), r3: r3 ? r3.textContent : '', r3h: r3 ? r3.getBoundingClientRect().height : -1, title: e.getAttribute('title') || '', ...(() => { const v = e.querySelector('[data-opvaltverg]'), b = v.getBoundingClientRect(), R = e.getBoundingClientRect(); return { verg: v.innerText, vergH: b.height, vergIn: b.right <= (r3 || v.parentElement).getBoundingClientRect().right + 0.5 && b.right <= R.right }; })() }; });
      return { zicht: +o.dataset.opvaltzicht, kortn: +o.dataset.opvaltkortn, n: +o.dataset.opvaltn, nog: +(o.querySelector('[data-opvaltnog]') || { dataset: { opvaltnog: 0 } }).dataset.opvaltnog, rij }; });
    /* ruim: geen korte rij en niets in "nog N" */
    await page.setViewportSize({ width: 390, height: 1000 });
    await S.boot(page, { rustig: true, dag: '2026-12-14' }); await zien(page);
    const ruim = await lees();
    expect([ruim.zicht, ruim.kortn, ruim.nog], 'ruim: alle meldingen met hun drie regels').toEqual([2, 0, 0]);
    /* ronde 3b: de kop is sindsdien een regel, dus 18 px meer ruimte; 360 x 844 past nu met alles voluit */
    await page.setViewportSize({ width: 360, height: 844 }); await zien(page);
    const v = await lees();
    expect([v.zicht, v.kortn, v.nog], '360 x 844: alles voluit').toEqual([2, 0, 0]);
    /* v555 (deel 2): de vergelijking verdwijnt in geen enkele stand meer. Een korte rij houdt haar in regel 2; op 360 px breekt die regel af en is
       kort dus niet lager, daarom blijven de rijen hier voluit. De volgorde is: tussenruimtes kleiner (zien-krap), dan een melding naar "nog N", dan
       kleinere tegels (zien-mini), waarin weer alles past. GEMETEN op 360: 826 [2,0,0], 796 [1,0,1], 766 [2,0,0]. */
    const stap = async (h) => { await page.setViewportSize({ width: 360, height: h }); await zien(page); const x = await lees(), p = await H.pas(page, 'maand');
      expect(p.scrollH, `360 x ${h} past`).toBeLessThanOrEqual(p.clientH); expect(p.bodem).toBeLessThanOrEqual(p.grens); expect(x.zicht + x.nog, 'geen melding verdwijnt').toBe(x.n);
      for (const r of x.rij) { expect(r.verg, `360 x ${h} ${r.k}: het verschil met de vorige periode staat er`).toMatch(/€.*€/); expect(r.vergH).toBeGreaterThan(8); expect(r.vergIn).toBe(true); }
      return x; };
    const m = await stap(826); expect([m.zicht, m.kortn, m.nog]).toEqual([2, 0, 0]);
    const t = await stap(796); expect([t.zicht, t.kortn, t.nog]).toEqual([1, 0, 1]);
    const k = await stap(766); expect([k.zicht, k.kortn, k.nog]).toEqual([2, 0, 0]);
    const r = k.rij[0];
    const sheet = await page.evaluate((key) => { openOpvaltWaarom(key); const t = document.getElementById('sheet').textContent; closeSheet(); return t; }, r.k);
    expect(sheet).toMatch(/vorige periode/i);
  });
});

test.describe('v552 ronde 3b · de kop van Wat nu opvalt is een regel', () => {
  for (const w of [360, 390, 300]) test(`13. ${w} px: de kop is een regel hoog, met de vergelijking klein erachter en de volle tekst in de title`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 1000 });
    await S.boot(page, { rustig: true, dag: '2026-12-14' }); await zien(page);
    const k = await page.evaluate(() => { const o = document.querySelector('#gripOpvalt [data-opvaltkop]'), l = o.querySelector('.hlabel'), b = o.querySelector('[data-opvaltkopbeter]');
      const lh = parseFloat(getComputedStyle(l).lineHeight) || l.getBoundingClientRect().height;
      return { h: o.getBoundingClientRect().height, lh, lH: l.getBoundingClientRect().height, beter: !!b, bH: b ? b.getBoundingClientRect().height : 0, tekst: o.textContent, title: o.getAttribute('title'), bsw: b ? b.scrollWidth : 0, bcw: b ? b.clientWidth : 0 }; });
    expect(k.beter, 'de fixture draagt een vergelijking').toBe(true);
    expect(k.h, 'de kop is een regel').toBeLessThanOrEqual(Math.ceil(k.lh) + 1);
    expect(k.lH).toBeLessThanOrEqual(Math.ceil(k.lh) + 1); expect(k.bH).toBeLessThanOrEqual(Math.ceil(k.lh) + 1);
    expect(k.tekst).toMatch(/^Wat nu opvalt · \d+ · \d+ beter dan vorige keer$/);
    expect(k.title).toBe(k.tekst);
    if (w === 300) expect(k.bsw, '300 px: de vergelijking past niet en wordt afgekapt (dit geval meet de ellipsis)').toBeGreaterThan(k.bcw);
  });
});

const S523 = require('./v523-stand');
const zienKaarten = (page) => page.evaluate(() => { try { closeSheet(); } catch (_) {} go('maand'); window._gripTab = 'zien'; renderMaand();
  const m = document.querySelector('[data-salvmelding]'), kop = m ? m.querySelector('summary') : null, v = document.querySelector('[data-gripvoet] [data-dagenover]');
  return { kaarten: document.querySelectorAll('#gripInhoud .card[data-salvmelding], #gripInhoud .card[data-periodevroeg]').length, vroegKaart: !!document.querySelector('#gripInhoud .card[data-periodevroeg]'),
    kop: kop ? kop.textContent.replace(/\s+/g, ' ').trim() : '', verdeel: !!(kop && kop.querySelector('[data-periodeverdeel]')), uitleg: !!(m && m.querySelector('[data-periodevroeguitleg]')),
    voet: v ? v.textContent.trim() : '', binnen: v ? v.dataset.salbinnen || null : null, rond: v ? v.dataset.salrond || null : null }; });
test.describe('v552 ronde 2 · salaris binnen voor de periodestart', () => {
  test('10. punt 3: een regel "Salaris binnen · 21 dec · nog verwacht … · Nu verdelen ›", de uitleg na een tik, en Zien past op 22 en 23 dec (360 en 390)', async ({ page }) => {
    for (const dag of ['2026-12-22', '2026-12-23']) for (const w of [360, 390]) {
      await page.setViewportSize({ width: w, height: 844 });
      await S523.boot(page, { salDec: '2026-12-21', dag });
      const k = await zienKaarten(page);
      expect(k.kaarten, `${dag} ${w}: een kaart`).toBe(1); expect(k.vroegKaart).toBe(false);
      expect(k.kop).toMatch(/^Salaris binnen · 21 dec · (nog verwacht €[\d.]+|overboekingen binnen) · Nu verdelen ›/); expect(k.verdeel).toBe(true); expect(k.uitleg).toBe(true);
      const p = await H.pas(page, 'maand');
      expect(p.bodem, `${dag} ${w}: past boven de koopbalk`).toBeLessThanOrEqual(p.grens);
      expect(p.scrollH).toBeLessThanOrEqual(p.clientH);
    }
    /* "Nu verdelen ›" opent de sheet en klapt de kaart niet open */
    await page.setViewportSize({ width: 390, height: 844 });
    await S523.boot(page, { salDec: '2026-12-21', dag: '2026-12-22' }); await zienKaarten(page);
    const t = await page.evaluate(() => { document.querySelector('[data-salvmelding] [data-periodeverdeel]').click(); const d = document.querySelector('[data-salvmelding] details');
      return { open: d ? d.open : null, sheet: document.getElementById('sheetBg').classList.contains('show') }; });
    expect(t).toEqual({ open: false, sheet: true });
  });
  test('11. punt 4: de voetregel zegt na binnenkomst "salaris binnen 21 dec", ervoor "salaris rond"', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await S523.boot(page, { salDec: '2026-12-21', dag: '2026-12-22' });
    let k = await zienKaarten(page);
    expect(k.voet).toBe('nog 1 dag · salaris binnen 21 dec'); expect(k.binnen).toBe('2026-12-21'); expect(k.rond).toBe(null);
    await S523.boot(page, { salDec: '2026-12-21', dag: '2026-12-20' });
    k = await zienKaarten(page);
    expect(k.voet).toMatch(/^nog 3 dagen · salaris rond \d+ dec$/); expect(k.binnen).toBe(null);
  });
});

/* v552 ronde 2: DE BACK-UP VAN 22 DEC (de gebruiker draait die; hij staat nooit in de repo). Op 22 en 23 dec:
   MINDER_EXPORT_22DEC=<pad> TZ=Europe/Amsterdam npx playwright test tests/v552.spec.js --reporter=line */
const fs = require('fs');
for (const dag of ['2026-12-22', '2026-12-23']) {
  test(`v552 ronde 2 · back-up 22 dec op ${dag.slice(8)} dec: oorzaak, titel, een salariskaart en de voetregel`, async ({ page }, ti) => {
    const p = process.env.MINDER_EXPORT_22DEC; if (!p) { ti.skip(true, 'back-up 22 dec ontbreekt: zet MINDER_EXPORT_22DEC'); return; }
    test.setTimeout(120000);
    const d = JSON.parse(fs.readFileSync(p, 'utf8')); const fout = [];
    for (const w of [390, 360]) {
      await H.laad(page, d, w, 844, null, dag); await H.naar(page, 'maand');
      await page.evaluate(() => { window._gripTab = 'zien'; renderMaand(); const g = document.querySelector('#gripOpvalt [data-vak="opvaltnog"]'); if (g) g.open = true; });
      const r = await page.evaluate(() => { const uit = [];
        for (const e of document.querySelectorAll('#gripOpvalt [data-opvalt][data-opvaltnu]')) { const k = e.dataset.opvalt, c = opvaltContext(k), o = c && c.oorzaak, t = e.querySelector('[data-opvalttitel]');
          if (t && t.scrollWidth > t.clientWidth) uit.push(`${k}: titel afgekapt (${t.textContent})`);
          if (o && o.soort === 'afspraak') { if (!(o.nVoor > 0) && !(o.nNa > 0)) uit.push(`${k}: oorzaak 0× ervoor en erna`);
            const a = afsprakenLijst().find((x) => x.id === o.afspraak); if (a && String(a.op).slice(0, 10) !== o.op) uit.push(`${k}: dag ${o.op} is niet de dag van de afspraak (${a.op})`);
            if (o.winkel && a && !`${a.titel || ''} ${a.wat || ''}`.toLowerCase().includes(o.winkel.toLowerCase().split(/\s+/).slice(0, 2).join(' '))) uit.push(`${k}: de afspraak noemt ${o.winkel} niet`);
            console.log('V552B oorzaak', k, o.tekst); } }
        const kaarten = document.querySelectorAll('#gripInhoud .card[data-salvmelding], #gripInhoud .card[data-periodevroeg]').length; if (kaarten > 1) uit.push(`${kaarten} salariskaarten`);
        const v = document.querySelector('[data-gripvoet] [data-dagenover]'); let VB = null; try { VB = salVolgendBinnen(periodeVan(vandaagYMD())); } catch (_) {}
        if (VB && v && !/salaris binnen /.test(v.textContent)) uit.push(`voetregel na binnenkomst: "${v.textContent.trim()}"`);
        return uit; });
      fout.push(...r.map((x) => `${w}px: ${x}`));
      const q = await H.pas(page, 'maand'); console.log('V552B fit', dag, w, JSON.stringify(q));
      if (q.bodem > q.grens) fout.push(`${w}px: Zien eindigt op ${q.bodem}, onder de koopbalk (${q.grens})`);
      if (q.scrollH > q.clientH) fout.push(`${w}px: scrollHeight ${q.scrollH} > ${q.clientH}`);
    }
    expect(fout).toEqual([]);
  });
}
