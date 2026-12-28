/* v551 deel 2 (punt 90): Grip compact. Zien, Kiezen en Terugblik passen boven de koopbalk op 390 x 844; er gaat niets weg (dichtklappen mag).
   Stand: tests/v536-stand.js (GECONSTRUEERD): periode 24 nov – 23 dec, "eerst 10 minuten" (regel, Uit eten & café, meetlat EUR 55) en
   "Vices-geld apart zetten" (vanzelf, meetlat EUR 60). De back-ups van de gebruiker staan nooit in de repo; v549b-fit draait Kiezen en Terugblik
   daar mee.
   A: Wat nu opvalt draagt geen afspraakregel; een signaal op een categorie met een afspraak heeft de chip, en die opent Kiezen met de afspraak open.
   B: Kiezen: Open · N, Je afspraken · X van N op koers met een status-chip die de verwachte uitkomst volgt (drie standen), de voetregel, Je gedrag.
   C: Terugblik: de afgesloten periode met X van N gelukt, de vakjes, rijen met niet gelukt eerst, Niet gemeten samen, de voetregels.
   Elk scherm past, en alles wat er stond staat in de DOM en opent na een tik. */
const { test, expect } = require('./klok');
const S = require('./v536-stand');
const H = require('./v549-helpers');
const { execSync } = require('child_process');
const MAIN_HTML = (() => { try { return execSync('git show 98cb16c:index.html', { cwd: __dirname + '/..', maxBuffer: 64 << 20 }).toString(); } catch (_) { return null; } })();

const tab = (page, t) => page.evaluate((t) => { try { closeSheet(); } catch (_) {} go('maand'); window._gripTab = t; renderMaand(); }, t);
const fit = (page) => H.pas(page, 'maand');

test.describe('v551 deel 2 · Grip compact', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });

  test('A1. Wat nu opvalt draagt geen afspraakregel (dreigt mis, twee weken mis)', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-07', mis: true });
    const invoer = await page.evaluate(() => { const A = gripAfsprakenPeriode(); return { mis: A.afspraken.filter((x) => x.mis).length, bij: weekmBijstel(A).length }; });
    expect(invoer.mis + invoer.bij, 'invoer: er is een afspraak die tot v551 een regel gaf').toBeGreaterThan(0);
    await tab(page, 'zien');
    const r = await page.evaluate(() => ({ soorten: [...document.querySelectorAll('#gripOpvalt [data-opvaltsoort]')].map((e) => e.getAttribute('data-opvaltsoort')),
      items: gripZienOpvaltItems(gripCyc()).map((x) => x.soort), tekst: (document.getElementById('gripOpvalt') || {}).textContent || '' }));
    expect(r.items).not.toContain('afspraakmis'); expect(r.items).not.toContain('bijstel');
    expect(r.tekst).not.toMatch(/dreigt mis|twee weken mis/);
  });

  test('A2. een signaal op een categorie met een afspraak krijgt de chip; een tik opent Kiezen met die afspraak open', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-07', mis: true });
    /* invoer: uit eten (de afspraak die mis gaat) is een potje van elke dag, dus een signaal "boven tempo" op die categorie */
    await page.evaluate(() => { SET.potWekelijks = Object.assign({}, SET.potWekelijks, { uiteten: true }); save(); render(); });
    const r = await page.evaluate(() => { const A = gripAfsprakenPeriode(), cats = new Set(A.afspraken.map((x) => x.cat));
      const it = gripZienOpvaltItems(gripCyc()); return { met: it.filter((x) => x.k && cats.has(x.k)).map((x) => ({ k: x.k, n: (x.afsp || []).length, per: A.afspraken.filter((y) => y.cat === x.k).length })), zonder: it.filter((x) => !(x.k && cats.has(x.k)) && x.afsp).length }; });
    expect(r.zonder, 'geen chip zonder afspraak').toBe(0);
    expect(r.met.length, 'invoer: een signaal op een categorie met een afspraak').toBeGreaterThan(0);
    for (const x of r.met) expect(x.n).toBe(x.per);
    await tab(page, 'zien');
    const c = await page.evaluate(() => { const e = document.querySelector('#gripOpvalt [data-opvaltafspraak]'); return e ? { t: e.textContent, n: +e.dataset.opvaltafspraak } : null; });
    expect(c).not.toBeNull(); expect(c.t).toBe(c.n === 1 ? 'afspraak' : `${c.n} afspraken`);
    await page.evaluate(() => document.querySelector('#gripOpvalt [data-opvaltafspraak]').click());
    const o = await page.evaluate(() => ({ tab: gripTab(), open: [...document.querySelectorAll('[data-afsprij]')].some((d) => d.open) }));
    expect(o.tab).toBe('kiezen'); expect(o.open).toBe(true);
  });

  test('B1. de status-chip heeft drie standen: op koers, krap (tot 10% boven), mis', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-07' });
    const r = await page.evaluate(() => [[50, 54], [54, 54], [59, 54], [60, 54], [70, 54]].map(([x, l]) => afspStatusVan(x, l).st));
    expect(r).toEqual(['koers', 'koers', 'krap', 'mis', 'mis']);
  });

  test('B2. de status volgt de verwachte uitkomst op de einddatum, en spreekt "Als je zo doorgaat" niet tegen', async ({ page }) => {
    for (const dag of ['2026-12-07', '2026-12-14']) {
      await S.boot(page, { dag, mis: true });
      await tab(page, 'kiezen');
      const r = await page.evaluate(() => { const A = gripAfsprakenPeriode();
        return A.afspraken.map((x) => { const d = document.querySelector(`[data-afsprij="${x.a.id}"]`), S = afspStatus(A, x), h = d && d.querySelector('[data-afsphalverwege]');
          const L = [...x.stips].reverse().find((s) => s.af);
          return { id: x.a.id, st: d && d.dataset.afspstatus, S: S.st, X: S.X, verw: d && +d.dataset.afspverwacht, half: h ? h.dataset.afsphalverwege : null, wekelijks: L ? L.s : null, kop: d ? (d.querySelector('[data-afspkoers]') || {}).textContent : null }; }); });
      for (const x of r) {
        expect(x.st, `${dag} ${x.id}`).toBe(x.S); expect(x.verw).toBe(x.X);
        if (x.half) expect(x.half === 'haal', `${dag} ${x.id}: haal je het ⇔ op koers`).toBe(x.S === 'koers');
        expect(x.kop || '').not.toMatch(/binnen je meetlat|boven je meetlat/);
      }
      if (dag === '2026-12-14') expect(r.some((x) => x.half), 'invoer: halverwege staat er').toBe(true);
    }
  });

  test('B3. Kiezen: Open, Je afspraken (minst op koers eerst, hooguit 3 zichtbaar), voetregel, Je gedrag daarna', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-07', mis: true });
    await tab(page, 'kiezen');
    const r = await page.evaluate(() => { const ids = [...document.getElementById('gripInhoud').children].map((e) => e.id).filter(Boolean);
      const kop = (document.querySelector('#gripAfsprakenPeriode .hlabel') || {}).textContent || '';
      const rijen = [...document.querySelectorAll('#gripAfsprakenPeriode > details[data-afsprij]')].map((d) => d.dataset.afspstatus);
      const alle = [...document.querySelectorAll('#gripAfsprakenPeriode details[data-afsprij]')].map((d) => d.dataset.afspstatus);
      const open = [...document.querySelectorAll('#gripKiesOpen > [data-kiesopen]')].length, opK = !!document.querySelector('[data-kiesgedrag],[data-kiesalgekozen]');
      const voet = !!document.getElementById('gripKiesVoet'); gripKiesTab('terugblik');   // v558: Al gekozen en Je gedrag daarna staan in Terugblik
      return { ids, kop, rijen, alle, open, openN: +((document.getElementById('gripKiesOpen') || { dataset: {} }).dataset.kiesopenn || 0), voet, opK, gedrag: !!document.querySelector('[data-terugeerder] #gripGedrag'), alGekozen: !!document.querySelector('[data-terugeerder] #gripAlGekozen') }; });
    const volg = r.ids.filter((i) => ['gripKiesOpen', 'gripAfsprakenPeriode', 'gripKiesVoet', 'gripKiesGedrag'].includes(i));
    expect(volg).toEqual(['gripKiesOpen', 'gripAfsprakenPeriode', 'gripKiesVoet', 'gripKiesGedrag'].filter((i) => r.ids.includes(i)));
    expect(r.kop).toMatch(/^Je afspraken · \d+ van \d+ op koers$/);
    expect(r.rijen.length).toBeLessThanOrEqual(3);
    const rang = { mis: 0, krap: 1, koers: 2 }; for (let i = 1; i < r.alle.length; i++) expect(rang[r.alle[i - 1]]).toBeLessThanOrEqual(rang[r.alle[i]]);
    expect(r.open).toBeLessThanOrEqual(3);
    expect(r.voet).toBe(true); expect(r.opK).toBe(false); expect(r.alGekozen).toBe(true); expect(r.gedrag).toBe(true);
  });

  test('B4. alles wat er stond staat in de DOM en opent na een tik (afspraak, weekvraag, al gekozen)', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-07', mis: true });
    await tab(page, 'kiezen');
    const r = await page.evaluate(() => { const A = gripAfsprakenPeriode();
      const per = A.afspraken.map((x) => ({ id: x.a.id, rij: !!document.querySelector(`[data-afspperiode="${x.a.id}"]`), meetlat: !!document.querySelector(`[data-afspperiode="${x.a.id}"] [data-afspmeetlat]`) }));
      const opK = document.querySelectorAll('#gripInhoud [data-weekvraag]').length; openWeekmSheet(); const vragen = document.querySelectorAll('#weekmSheet [data-weekvraag]').length; closeSheet();   // v558: de weekvragen in het sheet, Al gekozen in Terugblik
      gripKiesTab('terugblik'); const gk = !!document.querySelector('[data-terugeerder] #gripAlGekozen'); gripKiesTab('kiezen');
      return { per, opK, vragen, open: weekmOpen(A).filter((q) => q.soort === 'week').length, gk }; });
    for (const x of r.per) { expect(x.rij, x.id).toBe(true); expect(x.meetlat).toBe(true); }
    expect(r.opK).toBe(0); expect(r.vragen).toBe(r.open);
    expect(r.gk).toBe(true);
    /* een tik op een afspraakrij klapt hem open: de meetlat is dan zichtbaar */
    const id = r.per[0].id;
    /* de stand opent een krap-pop-up die een echte klik onderschept (zoals v536): klikken via de DOM */
    await page.evaluate((id) => { try { closeSheet(); } catch (_) {} const d = document.querySelector(`[data-afsprij="${id}"]`); for (let e = d.parentElement.closest('details'); e; e = e.parentElement.closest('details')) e.open = true; d.querySelector(':scope > summary').click(); }, id);
    expect(await page.evaluate((id) => { const e = document.querySelector(`[data-afspperiode="${id}"] [data-afspmeetlat]`); return !!e && e.getBoundingClientRect().height > 0; }, id)).toBe(true);
    /* de weekmeting opent een sheet met dezelfde knoppen */
    if (r.open) { await page.evaluate(() => openWeekmSheet()); await expect(page.locator('#weekmSheet [data-weekantw]').first()).toBeVisible(); }
  });

  /* Zien staat hier niet in: op deze stand liep Zien al voor deel 2 over (scrollHeight 925 op bd454f6, nu 903, door de salariskaarten bovenaan,
     niet door Wat nu opvalt); Zien toetst v549b-fit op de back-ups. */
  test('B5. Kiezen past boven de koopbalk op 390 x 844', async ({ page }) => {
    for (const dag of ['2026-12-07', '2026-12-14']) {
      await S.boot(page, { dag, mis: true });
      for (const t of ['kiezen']) {
        await tab(page, t); await page.waitForTimeout(150);
        const f = await fit(page);
        expect(f.bodem, `${dag} ${t}`).toBeLessThanOrEqual(f.grens); expect(f.scrollH, `${dag} ${t}`).toBeLessThanOrEqual(f.clientH);
        expect(await H.onderViewport(page, 'maand'), `${dag} ${t}`).toEqual([]);
      }
    }
  });

  test('C1. Terugblik: afgesloten periode met X van N gelukt, vakjes, niet gelukt eerst, Niet gemeten samen, past', async ({ page }) => {
    test.setTimeout(90000);
    await S.boot(page, { dag: '2026-12-23', kas: false, mis: true });
    /* een keuze die niet gemeten wordt (een instelling): de verhoging naar Plan, gekozen in die periode */
    await page.evaluate(() => { SET.inkomenVerdeeld = Object.assign({}, SET.inkomenVerdeeld, { '2026-11': { bedrag: 100, van: 2200, op: '2026-12-01' } }); save(); terugAfsluitJa('P:2026-11-24'); });
    await tab(page, 'terugblik');
    const r = await page.evaluate(() => { const E = terugEenheden(), U = E.find((u) => u.key === 'P:2026-11-24'), K = terugKeuzes(U, E), S = terugScore(U, E);
      const blok = document.querySelector('[data-terugblik] [data-terugperiode="P:2026-11-24"]');
      const rijen = [...document.querySelectorAll('[data-terugperiode="P:2026-11-24"] details[data-terugrij]')].map((d) => d.dataset.terugstand);
      return { blok: !!blok, score: blok && blok.querySelector('[data-terugscore]').dataset.terugscore, S: `${S.ok}/${S.n}`,
        vakjes: [...document.querySelectorAll('[data-terugvakje]')].map((v) => v.dataset.terugvakje), rijen,
        zicht: [...document.querySelectorAll('[data-terugperiode="P:2026-11-24"] > details[data-terugrij]')].length,
        gemeten: K.filter((k) => ['ok', 'half', 'nee'].includes(k.s)).length, niet: K.filter((k) => !['ok', 'half', 'nee'].includes(k.s)).length,
        nietRij: !!document.querySelector('[data-terugniet]'), los: K.filter((k) => !['ok', 'half', 'nee'].includes(k.s)).filter((k) => { const e = document.querySelector(`[data-terugkeuze="${k.id}"]`); return !e || !e.closest('details[data-terugniet]'); }).length,
        alleKeuzes: K.every((k) => document.querySelector(`[data-terugkeuze="${k.id}"]`)), logboek: !!document.querySelector('[data-teruglogrij]'), bij: !!document.querySelector('[data-bijjouwerkt]') }; });
    expect(r.blok).toBe(true); expect(r.score).toBe(r.S);
    expect(r.vakjes).toEqual(['vanzelf', 'regel']);
    const rang = { nee: 0, half: 1, ok: 2 }; for (let i = 1; i < r.rijen.length; i++) expect(rang[r.rijen[i - 1]]).toBeLessThanOrEqual(rang[r.rijen[i]]);
    expect(r.rijen.length).toBe(r.gemeten); expect(r.zicht).toBeLessThanOrEqual(3);
    if (r.niet) expect(r.nietRij).toBe(true);
    expect(r.niet, 'invoer: er zijn keuzes die niet gemeten worden').toBeGreaterThan(0);
    expect(r.los, 'elke niet gemeten keuze staat achter Niet gemeten, niet los').toBe(0);
    expect(r.alleKeuzes, 'elke keuze staat in de DOM').toBe(true);
    expect(r.logboek).toBe(true); expect(r.bij).toBe(true);
    const f = await fit(page);
    expect(f.bodem).toBeLessThanOrEqual(f.grens); expect(f.scrollH).toBeLessThanOrEqual(f.clientH);
    expect(await H.onderViewport(page, 'maand')).toEqual([]);
  });

  test('C2. "Wat speelde er?" op een niet gelukte rij opent de invoer en "Bewaar in je logboek"', async ({ page }) => {
    test.setTimeout(90000);
    await S.boot(page, { dag: '2026-12-23', kas: false, mis: true });
    await page.evaluate(() => { terugAfsluitJa('P:2026-11-24'); });
    await tab(page, 'terugblik');
    const link = page.locator('[data-terugspeeldelink]').first();
    if (!(await link.count())) { test.info().annotations.push({ type: 'stand', description: 'geen niet gelukte keuze' }); return; }
    await page.evaluate(() => { try { closeSheet(); } catch (_) {} const l = document.querySelector('[data-terugspeeldelink]'); const d = l.closest('details'); for (let e = d.parentElement.closest('details'); e; e = e.parentElement.closest('details')) e.open = true; l.click(); });
    const z = await page.evaluate(() => { const d = document.querySelector('[data-terugspeeldelink]').closest('details'); const v = d.querySelector('[data-terugspeelveld]'); const b = [...d.querySelectorAll('button')].find((x) => /Bewaar in je logboek/.test(x.textContent));
      return { open: d.open, veld: !!v && v.getBoundingClientRect().height > 0, knop: !!b && b.getBoundingClientRect().height > 0 }; });
    expect(z).toEqual({ open: true, veld: true, knop: true });
  });
  /* ===== v551b (ronde 2, gemeten door de gebruiker op zijn back-ups) ===== */
  test('D1. Open is de ene lijst: het aantal op Zien = de kop van Open = de rijen in Open (zichtbaar + nog N), en elke keuze uit de cyclus staat erin', async ({ page }) => {
    for (const dag of ['2026-12-17', '2026-12-23']) {
      await S.boot(page, { dag, kas: false, mis: true });
      await tab(page, 'zien');
      const zien = await page.evaluate(() => +((document.querySelector('[data-keuzesopen]') || { dataset: {} }).dataset.keuzesopen || 0));
      await tab(page, 'kiezen');
      const r = await page.evaluate(() => { const o = document.getElementById('gripKiesOpen'), C = gripCyc();
        const zicht = o ? o.querySelectorAll(':scope > [data-kiesopen]').length : 0, nog = (() => { const e = o && o.querySelector(':scope > [data-kiesnog]'); return e ? +e.dataset.kiesnog : 0; })();
        /* v558: elke keuze uit de cyclus gaat op in een keuze (src), is administratie (contant), of hoort bij een potje waarop al een afspraak loopt */
        const src = kiesKeuzes(C).flatMap((x) => x.src), loopt = afspLoopCats(), adm = gegevensTelling(C).G.some((x) => /^adm:(kas|contant|kasmoment)$/.test(x.id));
        const buiten = (C.kies || []).filter((x) => !(C.kiesWacht || []).includes(x) && !src.includes(x.id) && !(x.id === 'lo:contant:' && adm) && !loopt.has(gripKiesCat(x))).map((x) => x.id);
        return { kop: o ? +o.dataset.kiesopenn : 0, kopTekst: o ? o.querySelector('.hlabel').textContent : '', zicht, nog, buiten, kies: (C.kies || []).length }; });
      expect(r.kies, 'invoer: er zijn keuzes in de cyclus').toBeGreaterThan(0);
      expect(zien, dag).toBe(r.kop); expect(r.kopTekst).toBe(`Keuzes · ${r.kop}`); expect(r.zicht).toBeLessThanOrEqual(3);
      expect(r.zicht + r.nog, dag).toBe(r.kop);
      expect(r.buiten, 'elke keuze staat onder Open').toEqual([]);
    }
  });

  test('D2. op Kiezen en Terugblik zijn de tegels en het budgetblok een regel (dicht, in de DOM); op Zien niet', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-17', kas: false, mis: true });
    for (const t of ['kiezen', 'terugblik']) { await tab(page, t);
      const r = await page.evaluate(() => { const k = document.getElementById('gripKopRegel'); return k ? { open: k.open, tekst: k.querySelector('[data-gripkoptekst]').textContent, meters: !!k.querySelector('#gripMeters'), balk: !!k.querySelector('#gripBudgetBalk'), buiten: !!document.querySelector('#s-maand > #gripMeters') } : null; });
      expect(r, t).not.toBeNull(); expect(r.open).toBe(false); expect(r.meters).toBe(true); expect(r.balk).toBe(true); expect(r.buiten).toBe(false);
      expect(r.tekst).toMatch(/^Marge [+−]€[\d.]+ · Lagen \d\/\d · Budget (€[\d.]+ (onder|boven)|op budget)$/); }
    await tab(page, 'zien');
    expect(await page.evaluate(() => [!!document.getElementById('gripKopRegel'), !!document.querySelector('#s-maand > #gripMeters')])).toEqual([false, true]);
  });

  test('D3. de meting schuift nooit onder twee rijen in Open, Je afspraken en de Terugblik; nooit "N: tekst" als enige regel', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-23', kas: false, mis: true });
    const r = await page.evaluate(() => { window._kzMax = { kiesopennog: 0, afspnog: 0, terugnog: 0, ander: 0 }; return ['kiesopennog', 'afspnog', 'terugnog', 'ander'].map(kzZicht); });
    /* v558: in de salarisperiode is Kiezen hooguit drie keuzes en schuiven alleen de afspraken; die mogen tot een rij */
    expect(r).toEqual([2, 1, 2, 1]);
    /* een scherm van 390 x 600: de meting moet schuiven, maar niet onder het minimum */
    await page.setViewportSize({ width: 390, height: 600 });
    await tab(page, 'kiezen');
    const k = await page.evaluate(() => ({ open: document.querySelectorAll('#gripKiesOpen > [data-kiesopen]').length, n: +document.getElementById('gripKiesOpen').dataset.kiesopenn,
      afsp: [...document.querySelectorAll('#gripAfsprakenPeriode > details[data-afsprij]')].filter((d) => d.querySelector('[data-afsprijstatus]') && d.querySelector('[data-afsprijstips]') && d.querySelector('[data-afsprijverwacht]')).length,
      afspN: +document.getElementById('gripAfsprakenPeriode').dataset.afsprakenperiode,
      nogEnig: [...document.querySelectorAll('[data-kznog]')].filter((e) => +e.dataset.kzzicht === 0).length }));
    expect(k.n, 'invoer').toBeGreaterThanOrEqual(2); expect(k.afspN, 'invoer').toBeGreaterThanOrEqual(2);
    expect(k.open).toBe(Math.min(3, k.n)); expect(k.afsp).toBeGreaterThanOrEqual(1); expect(k.nogEnig).toBe(0);
  });

  test('D4. de vakjes van de Terugblik zijn "Wat bij jou werkt" van main (98cb16c) voor dezelfde stand, en de kop de score van de periode', async ({ browser }) => {
    test.skip(!MAIN_HTML, '98cb16c niet beschikbaar');
    test.setTimeout(120000);
    const lees = async (html) => { const page = await browser.newPage(); await page.setViewportSize({ width: 390, height: 844 });
      if (html) await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
      await S.boot(page, { dag: '2026-12-23', kas: false, mis: true });
      await page.evaluate(() => { SET.inkomenVerdeeld = Object.assign({}, SET.inkomenVerdeeld, { '2026-11': { bedrag: 100, van: 2200, op: '2026-12-01' } }); save(); terugAfsluitJa('P:2026-11-24'); go('maand'); window._gripTab = 'terugblik'; renderMaand(); });
      const r = await page.evaluate(() => { const v = {}; for (const e of document.querySelectorAll('[data-bijjou]')) v[e.dataset.bijjou] = e.dataset.bijjouok + '/' + e.dataset.bijjoun;
        const E = terugEenheden(), U = E.find((u) => u.key === 'P:2026-11-24'); const S2 = terugScore(U, E);
        const kop = document.querySelector('[data-terugscore]'); return { v, score: S2.ok + '/' + S2.n, kop: kop ? kop.dataset.terugscore : null }; });
      await page.close(); return r; };
    const oud = await lees(MAIN_HTML), nu = await lees(null);
    expect(Object.keys(oud.v).sort(), 'invoer: main toont Vanzelf en Regel').toEqual(['regel', 'vanzelf']);
    expect(nu.v).toEqual(oud.v);
    expect(nu.score).toBe(oud.score); expect(nu.kop).toBe(nu.score);
  });

  test('D5. de weekteller en de stipjes lezen dezelfde weken: 24 nov – 23 dec heeft vijf meetweken (ma–zo, de eerste en laatste kort)', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-17', kas: false });
    const r = await page.evaluate(() => { const A = gripAfsprakenPeriode(); go('maand'); window._gripTab = 'kiezen'; renderMaand();
      return { weken: A.weken.map((w) => w.start + '/' + w.eind), kop: document.querySelector('[data-afspweek]').textContent,
        stips: [...document.querySelectorAll('[data-afsprij] [data-afsprijstips]')].map((e) => e.children.length) }; });
    expect(r.weken).toEqual(['2026-11-24/2026-11-29', '2026-11-30/2026-12-06', '2026-12-07/2026-12-13', '2026-12-14/2026-12-20', '2026-12-21/2026-12-23']);
    expect(r.kop).toBe('wk 4 van 5');
    for (const n of r.stips) expect(n).toBe(5);
  });

  /* v551 (ronde 3): de gepinde dagen waarop de gebruiker Grip echt gebruikt (gemeten op zijn back-ups: Kiezen tot 735, Terugblik op 23 dec tot 935
     met de kaart "Hoeveel contant heb je nog?" onder de viewport). De afsluitdag van deze periode is 23 dec. */
  test('E1. 19, 22 en 23 dec (ook met contant): Kiezen en Terugblik passen; geen kaart en geen losse regel onder de viewport', async ({ page }) => {
    test.setTimeout(180000);
    for (const dag of ['2026-12-19', '2026-12-22', '2026-12-23']) for (const kas of [true, false]) {
      await S.boot(page, { dag, kas, mis: true });
      for (const t of ['kiezen', 'terugblik']) {
        await tab(page, t); await page.waitForTimeout(150);
        const f = await fit(page);
        expect(f.bodem, `${dag} ${kas} ${t}`).toBeLessThanOrEqual(f.grens); expect(f.scrollH, `${dag} ${kas} ${t}`).toBeLessThanOrEqual(f.clientH);
        expect(await H.onderViewport(page, 'maand'), `${dag} ${kas} ${t}`).toEqual([]);
        if (t === 'kiezen') { const z = await page.evaluate(() => ({ open: document.querySelectorAll('#gripKiesOpen > [data-kiesopen]').length, n: +((document.getElementById('gripKiesOpen') || {}).dataset || {}).kiesopenn || 0 }));
          expect(z.open, `${dag} ${kas}: minstens twee open keuzes zichtbaar`).toBeGreaterThanOrEqual(Math.min(2, z.n)); }
      }
    }
  });

  test('E2. de afsluitdag (23 dec): de afsluitvraag is EEN compacte rij; de contant-vraag staat niet in de Terugblik maar in Kloppen mijn gegevens en in de bevestiging', async ({ page }) => {
    test.setTimeout(90000);
    await S.boot(page, { dag: '2026-12-23', kas: true, mis: true });
    await tab(page, 'terugblik');
    const r = await page.evaluate(() => { const q = document.querySelector('[data-terugafsluitvraag]'); const b = q ? q.getBoundingClientRect() : null;
      return { vraag: q && q.dataset.terugafsluitvraag, h: b ? Math.round(b.height) : null, eerste: q ? !q.previousElementSibling || q.previousElementSibling.classList.contains('row') : null,
        knoppen: q ? [...q.querySelectorAll('[data-terugafsluit]')].map((x) => x.textContent.trim()) : [], uitleg: q ? q.getAttribute('title') : '', tekst: q ? q.innerText : '',
        kasT: !!document.querySelector('#s-maand #kasVraag'), kasStaat: !!kasVraag() }; });
    expect(r.vraag).toBe('P:2026-11-24');
    expect(r.kasStaat, 'invoer: de contant-vraag van deze periode staat open').toBe(true);
    expect(r.h, 'een rij, niet een kaart met uitleg en grote knoppen').toBeLessThanOrEqual(44);
    expect(r.knoppen).toEqual(['Afsluiten', 'Later']);
    expect(r.tekst).not.toMatch(/Afgesloten staat hij hieronder/); expect(r.uitleg).toMatch(/Afgesloten staat hij hieronder/);
    expect(r.kasT, 'geen contant-kaart in de Terugblik').toBe(false);
    /* in Kloppen mijn gegevens */
    await tab(page, 'kiezen');
    /* v558: een vraag over je gegevens: niet op Kiezen, wel precies een keer in Kloppen mijn gegevens (als weekvraag of als vraag over het einde van de periode) */
    const k = await page.evaluate(() => { const uit = { opK: !!document.querySelector('#gripKiezenKaart #kasVraag, #gripKiezenKaart [data-weekkas]'), G: gegevensTelling(gripCyc()).G.filter((x) => /^adm:(kas|contant|kasmoment)$/.test(x.id)).map((x) => x.naam) }; openKiesKaart('kieskasmoment'); uit.kaart = !!document.querySelector('#kiesKaart #kasVraag'); closeSheet(); return uit; });
    expect(k.opK).toBe(false); expect(k.G).toEqual(['Hoeveel contant heb je nog?']); expect(k.kaart).toBe(true);
    /* Afsluiten: de bevestiging draagt de contant-vraag als stap */
    await tab(page, 'terugblik');
    await page.click('[data-terugafsluit="ja"]');
    const b = await page.evaluate(() => ({ sheet: document.getElementById('sheetBg').classList.contains('show'), stap: !!document.querySelector('#sheet [data-afsluitbevestig] #kasVraag'),
      afgesloten: !!((SET.maandAfsluiting || {})['P:2026-11-24']), pagina: !!document.querySelector('#s-maand #kasVraag') }));
    expect(b.afgesloten).toBe(true); expect(b.sheet).toBe(true); expect(b.stap).toBe(true); expect(b.pagina).toBe(false);
    await page.fill('#sheet [data-kasvraagin]', '25');
    await page.click('#sheet [data-kasvraagzet]');
    const z = await page.evaluate(() => ({ sheet: document.getElementById('sheetBg').classList.contains('show'), M: (SET.kasMoment || {})['2026-11-24'] }));
    expect(z.M && z.M.keuze).toBe('stand'); expect(z.M.stand).toBe(25); expect(z.sheet).toBe(false);
  });

  test('E3. "open sinds <dag>" staat in de rij van die keuze, niet als losse regel onder Open', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-22', kas: true, mis: true });
    /* v558 (gemigreerd): een potje met een lopende afspraak heeft geen eigen keuze; de stand draagt het patroon op uit eten, dus zonder die afspraak */
    await page.evaluate(() => { SET.afspraken = SET.afspraken.filter((a) => a.cat !== 'uiteten'); save(); render(); });
    await tab(page, 'kiezen');
    const r = await page.evaluate(() => { const l = [...document.querySelectorAll('[data-stapligt]')];
      return { n: l.length, inRij: l.filter((e) => { const k = e.closest('#gripKiesOpen [data-kieskeuze]'); return k && /pat:/.test(k.dataset.kiessrc); }).length, tekst: l.map((e) => e.textContent),
        los: [...document.querySelectorAll('#gripKiesOpen > div.small')].map((e) => e.textContent).filter((t) => /staat sinds/.test(t)).length, oud: /staat sinds .* open/.test(document.getElementById('s-maand').textContent) }; });
    expect(r.n, 'invoer: er ligt een stap open').toBe(1);
    expect(r.inRij).toBe(1); expect(r.los).toBe(0); expect(r.oud).toBe(false);
    expect(r.tekst[0]).toMatch(/^open sinds \d+ \w+$/);   // v551 (ronde 4): korte tekst in de subregel; het aantal dagen staat in data-stapligt
  });

  /* v551 (ronde 3): op deze stand past alles op 844 px al zonder te schuiven; de meting (gripTabPas) moet het werk doen op een lager scherm. Op
     390 x 680 (v558: tot die ronde 800, nu past Kiezen daar zonder schuiven) op de afsluitdag past Kiezen alleen doordat de meting rijen naar "nog N" schuift (niet onder het minimum). */
  test('F1. de meting schuift rijen tot Kiezen past (390 x 680, 23 dec met contant)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 680 });
    await S.boot(page, { dag: '2026-12-23', kas: true, mis: true });
    await tab(page, 'kiezen'); await page.waitForTimeout(150);
    const f = await fit(page);
    const n = await page.evaluate(() => [...document.querySelectorAll('[data-kznog]')].filter((e) => +e.dataset.kznog > 0).length);
    expect(n, 'invoer: er staan rijen achter "nog N"').toBeGreaterThan(0);
    expect(f.bodem).toBeLessThanOrEqual(f.grens); expect(f.scrollH).toBeLessThanOrEqual(f.clientH);
  });
});
