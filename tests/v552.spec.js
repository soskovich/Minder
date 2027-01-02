/* v552 (punt 92): Wat nu opvalt met context. Stand tests/v552-stand.js (GECONSTRUEERD, verzonnen namen en bedragen; de back-ups van de gebruiker
   staan nooit in de repo). Per signaal: de vergelijking met dezelfde dagen van de vorige periode (de bron van Inzichten), de drijver met hoe
   vaak en hoeveel per keer, de waarschijnlijke oorzaak en "Klopt dit?". Punt 6: de drijver wijst altijd dezelfde kant op als het verschil. */
const { test, expect } = require('./klok');
const S = require('./v552-stand');
const H = require('./v549-helpers');

const zien = (page) => page.evaluate(() => { try { closeSheet(); } catch (_) {} go('maand'); window._gripTab = 'zien'; renderMaand(); });
/* v568: de vergelijking staat niet meer in de rij maar in het scherm achter een potje (openOpvaltPot); deze lezer opent het */
const pot = (page, k) => page.evaluate((k) => { openOpvaltPot(k); const el = document.getElementById('opvaltWaarom'); if (!el) return null; const q = (s) => el.querySelector(s), n = (e, a) => e ? +e.getAttribute(a) : null;
  const r = { uit: n(q('[data-opvuit]'), 'data-opvuit'), delta: n(q('[data-opvtotaal]'), 'data-opvtotaal'), totaal: (q('[data-opvtotaal]') || {}).textContent || '',
    partijen: [...el.querySelectorAll('[data-opvaltpartij]')].map((p) => [p.dataset.opvaltpartij, +p.dataset.diff, p.textContent]), uitleg: (q('.opv-uitleg') || {}).textContent || '', antwoord: q('[data-opvaltantwoord]') ? q('[data-opvaltantwoord]').dataset.opvaltantwoord : null,
    oorzaak: q('[data-opvaltoorzaak]') ? q('[data-opvaltoorzaak]').dataset.opvaltoorzaak : null, knoppen: [...el.querySelectorAll('[data-opvaltklopt] button')].map((b) => [b.textContent, b.className]), afsp: [...el.querySelectorAll('[data-opvaltafsp]')].map((a) => a.dataset.opvaltafsp),
    over: ((s) => s.scrollWidth - s.clientWidth)(document.getElementById('sheet')), tekst: el.textContent }; closeSheet(); return r; }, k);

test.describe('v552 · Wat nu opvalt met context', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });
  test('1. de vergelijking achter een potje is de regel van die categorie op Inzichten "tegen vorige periode"', async ({ page }) => {
    await S.boot(page);
    const ins = await page.evaluate(() => { go('ins'); renderIns(); openEruitSoort('potjes');
      const o = {}; for (const r of document.querySelectorAll('[data-potgedrag] [data-potrij]')) { const c = [...r.children].map((x) => x.textContent.replace(/[^\d−-]/g, '').replace('−', '-'));
        o[r.dataset.potrij] = { vo: +c[1], nu: +c[2] }; } closeSheet(); return o; });
    const v = await pot(page, 'vices'), u = await pot(page, 'uiteten');
    for (const [k, x] of [['vices', v], ['uiteten', u]]) { expect(x.uit, k).toBe(ins[k].nu); expect(x.delta, k).toBe(ins[k].nu - ins[k].vo); }
    expect([v.uit, v.delta]).toEqual([143, -57]);   // de Kiosk-boeking van 20 nov (na dag 24 van de vorige periode) telt niet
    expect(v.totaal).toMatch(/^Minder dan toen/); expect(u.totaal).toMatch(/^Meer dan toen/); expect(u.delta).toBe(22);
  });

  /* v568: de splitsing in hoe vaak en hoeveel per keer (prijsVolume, opvaltDrijverTekst) is weg; per partij staat hoe vaak toen en nu */
  test('2. de drijver wijst de kant van het verschil op, en per partij staat hoe vaak toen en nu', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => ['vices', 'uiteten'].map((k) => { const c = opvaltContext(k), o = c.drijver; return { naam: o.naam, nN: o.nN, nV: o.nV, diff: o.diff, d: c.d }; }));
    expect([r[0].naam, r[0].nN, r[0].nV, r[0].diff]).toEqual(['Kiosk De Hoek', 5, 11, -77]);
    expect([r[1].naam, r[1].nN, r[1].nV]).toEqual(['Pizzeria Roma', 2, 0]);
    for (const x of r) expect(Math.sign(x.diff)).toBe(Math.sign(x.d));
    const v = await pot(page, 'vices');
    expect(v.partijen.find((p) => p[0] === 'Kiosk De Hoek')[2]).toContain('11× toen, 5× nu');
    expect(v.partijen.reduce((a, x) => a + Math.round(x[1]), 0)).toBe(-57);   // de regels tellen op tot het verschil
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
  test('3c. oorzaak: zonder afspraak en zonder antwoord de vraag Wat speelde er?', async ({ page }) => {
    await S.boot(page, { geenAfspraak: true });
    const o = await page.evaluate(() => opvaltContext('vices').oorzaak);
    expect(o.soort).toBe('geen');
    const s = await pot(page, 'vices');
    expect(s.oorzaak).toBe('geen'); expect(s.uitleg).toBe('Wat speelde er?Leg uit'); expect(s.knoppen).toEqual([]); expect(s.tekst).not.toMatch(/geen verklaring/i);
  });

  test('4. de waarschijnlijke oorzaak: zonder tik niets; "Dat klopt" schrijft het logboek en wordt jouw uitleg; "Iets anders" toont je tekst', async ({ page }) => {
    await S.boot(page);
    const voor = await pot(page, 'vices');
    expect(await page.evaluate(() => [(SET.opvaltOorzaakLog || []).length, SET.opvaltOorzaak || null])).toEqual([0, null]);
    expect(voor.knoppen).toEqual([['Dat klopt', 'btn sec'], ['Iets anders', 'btn sec']]);   // niets voorgeselecteerd
    expect(voor.uitleg).toContain('Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0×');
    expect(voor.afsp).toContain('afkiosk');
    await page.evaluate(() => { openOpvaltPot('vices'); document.querySelector('[data-opvaltja]').click(); closeSheet(); });
    const na = await page.evaluate(() => SET.opvaltOorzaakLog);
    expect(na.length).toBe(1);
    expect(na[0]).toMatchObject({ keuze: 'ja', cat: 'vices', periode: '2026-11-24', op: '2026-12-17', tekst: 'Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0×' });
    const v = await pot(page, 'vices');
    expect(v.antwoord).toBe('ja'); expect(v.uitleg).toMatch(/^Jouw uitleg, 17 dec/); expect(v.uitleg).toContain('Kiosk De Hoek 5×'); expect(v.knoppen).toEqual([]);
    const lb = await page.evaluate(() => { go('logboek'); renderLogboek(); const b = document.querySelector('[data-logopvaltoorzaak]'); const T = bijJouWerkt(); return { b: b ? b.textContent : '', oorzaak: T.oorzaak }; });
    expect(lb.b).toMatch(/Vices · klopt: Kiosk De Hoek 5× in 13 dagen vóór je afspraak/); expect(lb.oorzaak).toEqual({ n: 1, ja: 1, anders: 0 });
    /* iets anders: vrije tekst */
    await page.evaluate(() => { openOpvaltAnders('uiteten'); document.querySelector('[data-opvaltandersbewaar]').click(); });
    expect(await page.evaluate(() => (SET.opvaltOorzaakLog || []).length), 'zonder tekst niets').toBe(1);
    await page.evaluate(() => { openOpvaltAnders('uiteten'); document.querySelector('[data-opvaltandersveld]').value = 'verjaardag van een vriend'; document.querySelector('[data-opvaltandersbewaar]').click(); });
    const u = await pot(page, 'uiteten');
    expect(u.antwoord).toBe('anders'); expect(u.uitleg).toContain('verjaardag van een vriend');
    expect(await page.evaluate(() => SET.opvaltOorzaakLog.length)).toBe(2);
  });

  /* v568: test 5 (label, kleur en "beter dan vorige keer" in de rij) en 6 (drie regels per rij) zijn vervallen met die rij; een melding is een titel
     en een regel. Een afspraak op een potje staat in het scherm erachter en opent Kiezen (v551b A2). */
  test('6. een melding is een titel en een regel cijfers, zonder afkappen; het scherm erachter loopt niet over (390 en 360)', async ({ page }) => {
    for (const w of [390, 360]) {
      await page.setViewportSize({ width: w, height: 844 });
      await S.boot(page, { rustig: true, dag: '2026-12-14' });
      await zien(page);
      const r = await page.evaluate(() => [...document.querySelectorAll('#gripOpvalt [data-opvalt]')].map((e) => { const t = e.querySelector('[data-opvalttitel]'), s = e.querySelector('[data-opvaltsub]');
        return { t: t.textContent, s: s ? s.textContent : '', ell: [t, s].filter(Boolean).some((x) => getComputedStyle(x).textOverflow === 'ellipsis'), over: e.scrollWidth - e.clientWidth }; }));
      expect(r.length, 'invoer: er valt iets op').toBeGreaterThan(0);
      for (const x of r) { expect(x.ell).toBe(false); expect(x.over).toBeLessThanOrEqual(0); expect(x.t).not.toMatch(/boven tempo|vorige keer/); }
      for (const k of ['vices', 'uiteten']) expect((await pot(page, k)).over).toBeLessThanOrEqual(0);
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
      return { dr: dr && dr.naam, tegen, som, ok }; });
    expect(r.dr).toBe('Uit je portemonnee (telling)'); expect(r.tegen).toBe(null);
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
    expect(r2.t).toContain('Kiosk De Hoek 5× in 13 dagen vóór je afspraak (6 dec), sindsdien 0×');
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

});

/* v568: test 9 (titel en regel 3 in de rij), 12 (korte rijen, "nog N" op hoogte) en 13 (de kop met "beter dan vorige keer") zijn vervallen: Zien scrolt
   en een melding heeft twee regels zonder afkappen (test 6 hierboven, v568.spec.js 10 en 15).
   v552 ronde 2 (punt 3): tussen de salarisdag (ma 21 dec) en de periodestart (do 24 dec). Stand tests/v523-stand.js met het decembersalaris op
   21 dec (GECONSTRUEERD, zoals v551y). */
const S523 = require('./v523-stand');
const zienKaarten = (page) => page.evaluate(() => { try { closeSheet(); } catch (_) {} go('maand'); window._gripTab = 'zien'; renderMaand();
  const m = document.querySelector('[data-salvmelding]'), kop = m ? m.querySelector('summary') : null;
  return { kaarten: document.querySelectorAll('#gripInhoud .card[data-salvmelding], #gripInhoud .card[data-periodevroeg]').length, vroegKaart: !!document.querySelector('#gripInhoud .card[data-periodevroeg]'),
    kop: kop ? kop.textContent.replace(/\s+/g, ' ').trim() : '', verdeel: !!(kop && kop.querySelector('[data-periodeverdeel]')), uitleg: !!(m && m.querySelector('[data-periodevroeguitleg]')) }; });
test.describe('v552 ronde 2 · salaris binnen voor de periodestart', () => {
  test('10. punt 3: een regel "Salaris binnen · 21 dec · nog verwacht … · Nu verdelen ›", de uitleg na een tik, op 22 en 23 dec (360 en 390)', async ({ page }) => {
    for (const dag of ['2026-12-22', '2026-12-23']) for (const w of [360, 390]) {
      await page.setViewportSize({ width: w, height: 844 });
      await S523.boot(page, { salDec: '2026-12-21', dag });
      const k = await zienKaarten(page);
      expect(k.kaarten, `${dag} ${w}: een kaart`).toBe(1); expect(k.vroegKaart).toBe(false);
      expect(k.kop).toMatch(/^Salaris binnen · 21 dec · (nog verwacht €[\d.]+|overboekingen binnen) · Nu verdelen ›/); expect(k.verdeel).toBe(true); expect(k.uitleg).toBe(true);
    }
    /* "Nu verdelen ›" opent de sheet en klapt de kaart niet open */
    await page.setViewportSize({ width: 390, height: 844 });
    await S523.boot(page, { salDec: '2026-12-21', dag: '2026-12-22' }); await zienKaarten(page);
    const t = await page.evaluate(() => { document.querySelector('[data-salvmelding] [data-periodeverdeel]').click(); const d = document.querySelector('[data-salvmelding] details');
      return { open: d ? d.open : null, sheet: document.getElementById('sheetBg').classList.contains('show') }; });
    expect(t).toEqual({ open: false, sheet: true });
  });
  /* v568: test 11 (de voetregel "salaris binnen 21 dec") is vervallen met die regel; de kaart van test 10 zegt het, en de volgende datum staat in Je kasstroom */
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
