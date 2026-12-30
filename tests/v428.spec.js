/* v428: GRIP ALS CYCLUS, FASE 1 (gevraagd door de gebruiker, mockup "Grip compleet v423"). Vier tabs met elk een vraag: Zien
   (wat gebeurt er), Begrijpen (waarom), Kiezen (wat ga ik doen), Terugblik (heeft het gewerkt). Let op verdwijnt: de feiten
   staan bij Signalen, de handelingen in Kiezen, en niets gaat verloren (blok 21). Op v421-stand (10 oktober 2026,
   GECONSTRUEERD: de boekingen van het toestel staan alleen daar) met een lening aan Pam (EUR 300, nog open) en een benoemde
   eenmalige uitgave in september. */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const S = require('./v421-stand');
async function boot(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await S.boot(page);
  await page.evaluate(({ MAIN }) => {
    const add = (d, a, n, ds, c) => { const t = { id: 'v428' + d + n + a, date: d, amount: a, acc: MAIN, name: n, desc: ds || n.toUpperCase(), typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); if (c) OVR[t.id] = c; TX.push(t); return t; };
    const p = add('2026-07-30', -300, 'Pam', 'PAM LENING');
    const g = add('2026-09-18', -484, 'Gemeente Utrecht', 'GEMEENTE UTRECHT WEGSLEPEN', 'onvoorzien');
    add('2026-10-09', -12.5, 'Albert Heijn', 'ALBERT HEIJN 1234');
    TX.sort((a, c) => a.date.localeCompare(c.date));
    applyOwnAccounts(); buildAccMeta(); markLoan(p.id, 'uit', 'lening');
    const B = benoemStand(g); SET.kennis = SET.kennis || {};
    SET.kennis['benoem|' + B.key] = { soort: 'benoem', partij: B.partij, kenmerk: B.kenmerk || '', wat: 'Boete of wegslepen', label: 'Boete of wegslepen', bron: 'jij', aard: 'eenmalig', bedrag: 484, op: '2026-09-20', tx: { [g.id]: { label: 'Boete of wegslepen', bron: 'jij', aard: 'eenmalig' } } };
    save(); window._gripTab = 'zien'; go('maand');
  }, { MAIN: S.MAIN });
}
const tab = (page, t) => page.evaluate(t => { gripKiesTab(t); return document.querySelector('#gripInhoud').dataset.griptabinhoud; }, t);

test.describe('v428 · Grip als cyclus', () => {
  test('0. vier tabs, Grip opent op Zien, de meters staan op elke tab, Let op bestaat niet meer', async ({ page }) => {
    await boot(page);
    expect(await page.evaluate(() => [...document.querySelectorAll('#gripTabs [data-griptab]')].map(e => e.dataset.griptab))).toEqual(['zien', 'begrijpen', 'kiezen', 'terugblik']);
    expect(await page.evaluate(() => { window._gripTab = 'kiezen'; go('maand'); return document.querySelector('#gripInhoud').dataset.griptabinhoud; })).toBe('zien');
    for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) {
      expect(await tab(page, t)).toBe(t);
      expect(await page.evaluate(() => document.querySelectorAll('#gripMeters [data-meter]').length)).toBe(3);
      expect(await page.evaluate(() => !!document.querySelector('#gripLetOp'))).toBe(false);
    }
  });

  test('1a. de slim-regel: dagen in de maand en "N keuzes staan open ›" is het aantal onder Te kiezen; de stip op Kiezen', async ({ page }) => {
    await boot(page);
    const z = await page.evaluate(() => ({ dagen: document.querySelector('[data-dagenover]').innerText, n: +document.querySelector('[data-keuzesopen]').dataset.keuzesopen, stip: !!document.querySelector('[data-griptab="kiezen"] [data-stapopen]'), dg: maandDagenOver(thisYM()) }));
    expect(z.dagen).toBe(`nog ${z.dg} dagen in oktober`);
    expect(z.n).toBeGreaterThan(0); expect(z.stip).toBe(true);
    await page.click('[data-keuzesopen]');
    /* v535 (deel 5): er is geen kaart "Te kiezen" meer; de open keuzes staan in blok 1, blok 2 en onder blok 3. Een signaal zonder staaf
       (data-kiessym) en een wachtende keuze (data-kieswacht) staan ook in blok 1 maar tellen niet als open keuze. */
    /* v551b (ronde 2): "N keuzes open" is de lijst Open (gripOpenItems: de keuzes uit de cyclus plus de open vraag-kaarten); de kop van Open telt hem */
    const k = await page.evaluate(() => ({ t: document.querySelector('#gripInhoud').dataset.griptabinhoud, n: +document.getElementById('gripKiesOpen').dataset.kiesopenn, te: !!document.getElementById('gripTeKiezen') }));
    expect(k).toEqual({ t: 'kiezen', n: z.n, te: false });
  });

  test('1b. de salaris-verdeling uit salarisData (blok 20): vast, potjes, buiten, opzij en rest, samen het salaris', async ({ page }) => {
    await boot(page);
    /* v440 sectie 3: de salarisbalk staat niet meer op Zien (daar staat nu de stand-tabel, v440-zien.spec.js). salarisData
       en salarisBalk blijven de bron voor de Terugblik (de afgesloten maand) en blok 20; dit toetst die data-invariant. */
    const r = await page.evaluate(() => { const D = salarisData(1), SB = salarisBalk(D, D.Rc);
      return { SB: Object.fromEntries(SB.delen.map(d => [d.k, Math.round(d.v)])), sal: Math.round(SB.salaris),
        som: SB.delen.reduce((a, d) => a + d.v, 0), buiten: D.Rc.buiten, rest5: SB.rest5 }; });
    expect(r.sal).toBe(5216);
    expect(Math.abs(r.som - r.sal)).toBeLessThan(0.01);
    expect(Math.round(r.rest5 - r.buiten)).toBe(r.SB.rest);   // punt 5 van blok 20 rekent zonder buiten
    /* dezelfde getallen als blok 20 punt 6 (percentages) */
    const b20 = await page.evaluate(() => diagSalarisVerdeling().find(l => l.startsWith('  okt*:') && l.includes('%')));
    const pct = await page.evaluate(() => { const D = salarisData(1), SB = salarisBalk(D, D.Rc); return SB.delen.map(d => d.pct + '%'); });
    expect(b20).toContain(`${pct[0]} | ${pct[1]} | loopt nog`);   // v448 punt 5: opzij van de lopende maand loopt nog (per salarisperiode)
  });

  test('1c. Openstaand: Pam EUR 300 open, de tik opent de lijst met de lening', async ({ page }) => {
    await boot(page);
    expect(await page.locator('#gripOpenstaand').innerText()).toContain('Uitgeleend · Pam');
    expect(await page.locator('#gripOpenstaand').innerText()).toContain('€300 open');
    await page.click('#gripOpenstaand');
    expect(await page.locator('#uitgeleendLijst').innerText()).toContain('Pam');
    expect(await page.evaluate(() => document.querySelectorAll('#uitgeleendLijst [data-uitgeleendrij]').length)).toBe(1);
  });

  test('1d/1e. Signalen: alleen feiten, elk "waarom ›" opent hetzelfde symptoom in Begrijpen (v434: Nieuw sinds gisteren staat niet meer op Zien)', async ({ page }) => {
    await boot(page);
    await expect(page.locator('#gripNieuw')).toHaveCount(0);
    const sig = await page.evaluate(() => [...document.querySelectorAll('#gripSignalen [data-signaal]')].map(e => ({ id: e.dataset.signaal, tik: [...e.querySelectorAll('[onclick]')].map(x => x.getAttribute('onclick')) })));
    /* v434: de open lijst is wat nog een vraag of keuze heeft; open plus afgehandeld is de cyclus */
    const C = await page.evaluate(() => { const C = gripCyclusLees(), S = gripSignaalStand(C); return { open: S.open.map(x => x.s.id), alle: S.open.concat(S.af).map(x => x.s.id).sort(), sym: C.sym.map(s => s.id).sort() }; });
    expect(sig.map(s => s.id)).toEqual(C.open);
    expect(C.alle).toEqual(C.sym);
    for (const s of sig) { expect(s.tik.length).toBe(1); expect(s.tik[0]).toMatch(/^gripNaarSymptoom\(/); }
    expect(await page.evaluate(() => document.querySelectorAll('#gripSignalen button, #gripSignalen .btn').length)).toBe(0);
    for (const id of C.open.slice(0, 4)) {
      const d = await page.evaluate(id => { window._gripTab = 'zien'; renderMaand(); document.querySelector(`#gripSignalen [data-signaal="${CSS.escape(id)}"] [data-waarom]`).click();
        return { t: document.querySelector('#gripInhoud').dataset.griptabinhoud, drill: (document.querySelector('[data-symdrill]') || {}).dataset }; }, id);
      expect(d.t).toBe('begrijpen'); expect(d.drill.symdrill).toBe(id);
    }
  });

  test('1f. Kloppen mijn gegevens?: een eigen kaart met de wachtrij (hooguit 3), elke regel opent die vraag', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => ({ dom: [...document.querySelectorAll('#gripGegevens [data-gegevenskaart]')].map(e => e.dataset.gegevenskaart), Q: gegevensOpen().slice(0, KENNIS_MAX_OPEN).map(q => q.qkey) }));
    expect(r.dom.length).toBeGreaterThan(0); expect(r.dom.length).toBeLessThanOrEqual(3); expect(r.dom).toEqual(r.Q);
    await page.evaluate(() => { document.querySelectorAll('#gripGegevens').forEach((x) => { x.open = true; });   /* v549: Kloppen mijn gegevens is standaard dicht */ });
    await page.locator('#gripGegevens [data-gegevenskaart]').first().click();
    expect(await page.evaluate(() => [...document.querySelectorAll('#gegevensSheet [data-vraagwrap]')].map(e => e.dataset.vraagwrap))).toEqual([r.Q[0]]);
  });

  test('1g/5. elke Let op-regel heeft een plek: een feit bij Signalen, een handeling in Kiezen met het signaal als reden; blok 21 zegt verloren: 0', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const C = gripCyclusLees(), lid = x => `lo:${x.soort}:${x.key || ''}`;
      return C.L.filter(x => !GRIP_LETOP_TERUG.has(x.soort) && !GRIP_LETOP_FEIT.has(x.soort)).map(x => ({ id: lid(x), naam: x.naam, sym: C.sym.some(s => s.id === lid(x)), plek: C.plek[lid(x)], kies: C.kies.concat(C.gegevens).find(k => k.id === lid(x)) })); });
    expect(r.length).toBeGreaterThan(3);
    /* v535b (punt 1): de handeling staat op EEN plek uit gripKiesPlek: Kiezen (gedrag, contant), Zien › Kloppen mijn gegevens? (een vraag over je
       gegevens), of geen rij omdat hij elders staat (een uitgesloten incasso in de staaf vaste lasten, een structureel signaal in de meters) */
    for (const x of r) { expect(x.sym).toBe(true); expect(['kiezen', 'gegevens', 'weg']).toContain(x.plek); if (x.plek !== 'weg') { expect(x.kies).toBeTruthy(); /* v558c: een categorie zonder budget heeft in Kloppen mijn gegevens een eigen kop */ expect(x.kies.naam === x.naam || String(x.kies.reden).startsWith(x.naam) || (/^lo:(zonderpot|eenmalig|lek):/.test(x.id) && / heeft nog geen budget$/.test(x.kies.naam))).toBe(true); } }
    expect(r.filter(x => x.plek === 'gegevens').length).toBeGreaterThan(0);
    await tab(page, 'kiezen');
    for (const x of r.filter(x => x.plek === 'kiezen')) expect(await page.evaluate(id => !!document.querySelector(`#gripInhoud [data-kies="${CSS.escape(id)}"]`), x.id)).toBe(true);
    for (const x of r.filter(x => x.plek !== 'kiezen')) expect(await page.evaluate(id => !!document.querySelector(`#gripInhoud [data-kies="${CSS.escape(id)}"]`), x.id), x.id).toBe(false);
    await tab(page, 'zien');
    for (const x of r.filter(x => x.plek === 'gegevens')) expect(await page.evaluate(id => !!document.querySelector(`#gripGegevens [data-gegevenskies="${CSS.escape(id)}"]`), x.id), x.id).toBe(true);
    const B = await page.evaluate(() => diagGripCyclus());
    expect(B).toContain('verloren: 0');
    expect(B.some(l => /GEEN PLEK|ONTBREEKT/.test(l))).toBe(false);
  });

  test('2a. Begrijpen: de brug in groepen sluit op V.projectie, dezelfde bron als de Budget-meter', async ({ page }) => {
    await boot(page);
    await tab(page, 'begrijpen');
    const r = await page.evaluate(() => { const V = maandVooruit(), Br = gripGroepBrug(V);
      return { st: Br.stappen.map(s => s.label), som: Br.stappen.slice(1, -1).reduce((a, s) => a + s.waarde, Br.budget), P: V.projectie, meter: gripMeterBudget(V).verwacht,
        kol: document.querySelectorAll('#gripGroepBrug [data-brugstap]').length, kop: document.querySelector('#gripGroepKaart').innerText, zien: document.querySelector('#gripBrug') }; });
    expect(r.som).toBe(r.P); expect(r.meter).toBe(r.P);
    expect(r.st[0]).toBe('budget'); expect(r.st[1]).toBe('vast'); expect(r.st[r.st.length - 1]).toBe('verwacht'); expect(r.st[2]).toBe('zonder budget');   // v438: budget · vast · zonder budget · N boven · N onder · verwacht
    expect(r.st.some(l => / onder$/.test(l))).toBe(true);
    expect(r.kol).toBeLessThanOrEqual(7);
    expect(r.kop).toMatch(/Waar zit de €[\d.]+\?/);
    expect(r.zien).toBe(null);
    await tab(page, 'zien');
    expect(await page.evaluate(() => !!document.querySelector('#gripGroepBrug, #gripBrug'))).toBe(false);
  });

  test('2b. per groep: vast, potjes, zonder budget en Plan-inleg sluiten op V.budget en V.projectie, met de regel zonder reserveringen', async ({ page }) => {
    await boot(page);
    await tab(page, 'begrijpen');
    await page.click('[data-pergroep]');
    const r = await page.evaluate(() => { const V = maandVooruit(), TR = teRuim(V);
      const rows = [...document.querySelectorAll('#gripGroepen [data-groep]')].map(e => ({ k: e.dataset.groep, b: +e.dataset.groepbudget, v: +e.dataset.groepverwacht }));
      const z = document.querySelector('[data-zonderreserveringen]');
      return { rows, B: V.budget, P: V.projectie, y: z ? +z.dataset.zonderreserveringen : null, verw: Math.round(V.projectie) - Math.round(V.budget) + TR.reduce((a, x) => a + x.teRuim, 0), n: TR.length }; });
    expect(r.rows.map(x => x.k)).toEqual(['vast', 'zonder', 'boven', 'onder']);   // v438: de indeling van de brug; zonder inleg in deze stand geen rij Plan-inleg
    expect(Math.abs(r.rows.reduce((a, x) => a + x.b, 0) - r.B)).toBeLessThanOrEqual(2);
    expect(Math.abs(r.rows.reduce((a, x) => a + x.v, 0) - r.P)).toBeLessThanOrEqual(2);
    expect(r.n).toBeGreaterThan(0); expect(Math.round(r.y)).toBe(Math.round(r.verw));
    expect(await page.locator('#gripGroepen').innerText()).toMatch(/Zonder reserveringen en lege delen \(.+\) ben je €[\d.]+ (onder|boven), niet €[\d.]+\./);
  });

  test('2c/2d. de symptomen: maanden en "oorzaak nog niet bepaald", geen soort oorzaak; het symptoom met maandbalken, budgetlijn, patroon en terug', async ({ page }) => {
    await boot(page);
    await tab(page, 'begrijpen');
    const L = await page.evaluate(() => [...document.querySelectorAll('#gripSymptomen [data-symptoom]')].map(e => ({ id: e.dataset.symptoom, t: e.innerText })));
    const sym = L.filter(x => x.id !== 'vast' && x.id !== 'vast:gestegen' && x.id !== 'inkomen:na');   // v430: die twee hebben een eigen rij (zeker uit je boekingen, Was dat bewust?)
    expect(sym.length).toBeGreaterThan(3);
    /* v429: "oorzaak nog niet bepaald" is de stand met mogelijke oorzaken en hun vraag geworden; een symptoom over je gegevens
       zegt dat het geen oorzaakvraag heeft */
    for (const x of sym) expect(x.t).toMatch(/mogelijke oorza|over je gegevens, geen oorzaakvraag/);
    expect(await page.locator('#gripInhoud').innerText()).not.toMatch(/gedrag of budget|soort oorzaak/i);
    const pat = sym.find(x => x.id.startsWith('pat:'));
    await page.click(`[data-symptoom="${pat.id}"]`);
    const d = await page.evaluate(() => ({ m: [...document.querySelectorAll('[data-symmaand]')].map(e => e.dataset.symmaand), lijn: !!document.querySelector('[data-budgetlijn]'), boom: !!document.querySelector('#gripSymptoom [data-patboom]'), terug: !!document.querySelector('[data-symterug]'), oorzaak: document.querySelector('[data-symoorzaak]').innerText, knoppen: [...document.querySelectorAll('#gripSymptoom button')].filter(b => !b.closest('[data-oorzaakvraag]')).length }));   // v429: alleen de oorzaakvraag draagt knoppen
    expect(d.m).toEqual(['2026-07', '2026-08', '2026-09', '2026-10']);
    /* v431 (4a): een potje-symptoom toont alleen zichzelf, zonder patroonboom */
    expect(d.lijn).toBe(true); expect(d.boom).toBe(false); expect(d.terug).toBe(true); expect(d.knoppen).toBe(0);
    expect(d.oorzaak).toMatch(/mogelijke oorzaken/i);   // v429
    await page.click('[data-symterug]');
    expect(await page.evaluate(() => !!document.querySelector('#gripSymptomen'))).toBe(true);
  });

  test('2e. Vaste lasten over 6 maanden: de woning apart (de partij uit wat Minder van jou weet), nieuw en gestopt, vast als deel van het salaris', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => { const D = salarisData(6), k = Object.keys(D.R.reduce((a, r) => Object.assign(a, r.woning), {}))[0];
      SET.kennis['woning|' + k] = { soort: 'woning', partij: 'Huurwoning', ja: true, bron: 'jij', op: '2026-10-01' }; save(); });
    await tab(page, 'begrijpen');
    await page.click('[data-symptoom="vast"]');
    const r = await page.evaluate(() => { const D = salarisData(6), WK = woningKeuze(D.R);
      return { m: [...document.querySelectorAll('[data-vastmaand]')].map(e => ({ ym: e.dataset.vastmaand, t: +e.dataset.vasttotaal, w: +e.dataset.vastwoning })), af: D.af, R: D.R.slice(0, -1).map(r => ({ t: Math.round(r.vast), w: Math.round(WK.wkey ? (r.woning[WK.wkey] || 0) : 0) })),
        bron: document.querySelector('[data-vastwoningbron]').innerText, pct: document.querySelector('[data-vastpct]').innerText, gestopt: [...document.querySelectorAll('[data-vastgestopt]')].map(e => e.innerText), nieuw: [...document.querySelectorAll('[data-vastnieuw]')].map(e => e.innerText) }; });
    expect(r.m.map(x => x.ym)).toEqual(r.af);
    expect(r.m.map(x => ({ t: x.t, w: x.w }))).toEqual(r.R);
    expect(r.m.some(x => x.w > 0)).toBe(true);
    expect(r.bron).toContain('door jou');
    expect(r.pct).toMatch(/^vast = \d+% van je salaris in oktober/);
    expect(r.gestopt.some(t => /Health Club/.test(t))).toBe(true);
    expect(r.nieuw.some(t => /Nikki/.test(t))).toBe(true);
  });

  test('3. Kiezen: mee uit vorige maand, te kiezen met de reden, wacht op oorzaak leeg, al gekozen, en Budget aanpassen staat hier en niet op Zien', async ({ page }) => {
    await boot(page);
    expect(await page.evaluate(() => !!document.querySelector('#gripInhoud [data-budgetlink]'))).toBe(false);
    await tab(page, 'kiezen');
    /* v532: de nieuwe Kiezen-kaarten (Laat je budget kloppen, Een vraag bij je afspraak) staan buiten deze volgorde-eis; de vier oude secties houden hun onderlinge volgorde */
    const r = await page.evaluate(() => ({ kop: [...document.querySelectorAll('#gripInhoud .hlabel')].map(e => e.innerText.trim().toLowerCase()).filter(t => t !== 'laat je budget kloppen' && t !== 'een vraag bij je afspraak'), wacht: !!document.querySelector('#gripWachtOorzaak [data-wachtoorzaak], #gripWachtOorzaak [data-wachtleeg]'), budget: !!document.querySelector('#gripAlGekozen [data-budgetlink]'),
      reden: 0, letop: document.querySelectorAll('#gripInhoud [data-letop]:not([data-kiescontant])').length }));   // v535 (deel 5a): contant tellen is EEN regel onder blok 3, zonder reden
    /* v534 (C5): Mee uit vorige maand staat niet meer op Kiezen maar als een regel in Terugblik (met de inhoud in een sheet) */
    /* v535 (deel 5): geen kaart "Te kiezen" en geen "Wacht op oorzaak"; Al gekozen staat er altijd */
    expect(r.kop).not.toContain('te kiezen'); expect(r.kop).not.toContain('wacht op oorzaak'); expect(r.kop).toContain('al gekozen deze maand');
    expect(await page.evaluate(() => { gripKiesTab('terugblik'); const e = document.querySelector('#gripInhoud [data-terugmee]'); gripKiesTab('kiezen'); return e ? e.innerText : ''; })).toMatch(/^Mee uit vorige maand: /);
    expect(r.wacht).toBe(false);   // v535 (deel 5d): Wacht op oorzaak is geen kaart meer
    expect(r.budget).toBe(true);
    /* v535b (punt 1): een Let op-handeling die geen gedrag is staat niet meer op Kiezen maar op Zien onder Kloppen mijn gegevens?, met zijn
       reden; de tik opent de sheet die Let op opende */
    expect(r.letop).toBe(0);
    const act = await page.evaluate(() => { const x = gripCyclusLees().L.find(x => x.soort === 'krap'); return x.act; });
    await tab(page, 'zien');
    const g = await page.evaluate(() => { document.querySelectorAll('#gripGegevens').forEach((x) => { x.open = true; });   /* v549: Kloppen mijn gegevens is standaard dicht */ return [...document.querySelectorAll('#gripGegevens [data-gegevenskies^="lo:"]')].map(e => ({ id: e.dataset.gegevenskies, tik: e.getAttribute('onclick'), regels: e.innerText.split('\n').map(l => l.trim()).filter(Boolean).length })); });
    expect(g.length).toBeGreaterThan(3); for (const x of g) expect(x.regels, x.id).toBeGreaterThanOrEqual(2);
    expect(g.find(x => x.id.startsWith('lo:krap:')).tik).toBe(act);
  });

  test('3. Kiezen: een patroon zonder oorzaak wacht; de ene vraag in Begrijpen (v430: met "Dit patroon klopt niet") maakt de keuze open', async ({ page }) => {
    await boot(page);
    await tab(page, 'kiezen');
    /* v430 (R1): "Klopt dit patroon?" staat niet meer in Kiezen: hij is opgegaan in de ene vraag van het symptoom */
    expect(await page.locator('[data-kiesoordeel]').count()).toBe(0);
    /* v535 (deel 5d): Wacht op oorzaak is geen kaart meer; het wachtende patroon komt uit de cyclus */
    expect(await page.evaluate(() => !!document.getElementById('gripWachtOorzaak'))).toBe(false);
    const id = await page.evaluate(() => gripCyclus().wachtSym.find(w => w.sym.startsWith('pat:')).sym.slice(4));
    await page.evaluate(id => { oorzaakKies('pat:' + id, 'gevoel'); oorzaakBevestig('pat:' + id); gripKiesTab('kiezen'); }, id);
    expect(await page.evaluate(id => gripOordeel(id).klopt, id)).toBe(true);   // een oorzaak kiezen bevestigt ook het patroon
    await page.evaluate(id => document.querySelector(`#gripInhoud [data-kiesrij="${id}"] .row`).click(), id);
    expect(await page.evaluate(() => !!document.querySelector('#sheetBg.show'))).toBe(true);
  });

  test('4. Terugblik: de lopende maand, de afgesloten maand met de salarisbalk en eenmalig, en nog niet bepaald apart', async ({ page }) => {
    await boot(page);
    await tab(page, 'terugblik');
    /* v535b (punt 2): een maand die niet is afgesloten staat niet op Terugblik; na afsluiten wel */
    expect(await page.locator('#gripTerugAfgesloten').count()).toBe(0);
    await page.evaluate(() => { SET.maandAfsluiting = Object.assign({}, SET.maandAfsluiting, { '2026-09': { op: '2026-10-02', punten: [], afspraken: [], open: [] } }); save(); renderMaand(); });
    const r = await page.evaluate(() => { const a = document.querySelector('#gripTerugAfgesloten');
      return { ym: a.dataset.terugafgesloten, balk: a.querySelectorAll('[data-saldeel]').length, een: (a.querySelector('[data-terugeenmalig]') || {}).innerText || '', tus: !!document.querySelector('[data-tussenstand]') }; });
    expect(r.ym).toBe('2026-09'); expect(r.balk).toBe(5); expect(r.tus).toBe(false);   // v535 (deel 1): Terugblik toont alleen afgesloten periodes, geen tussenstand
    expect(r.een).toContain('Eenmalig, telt niet als gedrag');
    expect(r.een).toContain('Boete of wegslepen');
  });

  test('0. de koopknop blijft vast, minstens 16px boven de menubalk, op elke tab, ook onderaan een lange tab', async ({ page }) => {
    await boot(page);
    for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) {
      await tab(page, t);
      for (const y of [0, 99999]) {
        const r = await page.evaluate(y => { window.scrollTo(0, y); const k = document.querySelector('#gripKoopcheck').getBoundingClientRect(), n = document.querySelector('.nav').getBoundingClientRect();
          return { k: k.bottom, top: k.top, n: n.top, sw: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }; }, y);
        expect(r.n - r.k).toBeGreaterThanOrEqual(16); expect(r.top).toBeGreaterThan(0); expect(r.sw).toBeLessThanOrEqual(390);
      }
    }
  });

  test('5. blok 21 staat in DIAG_BLOKKEN, leest alleen, en de controles sluiten', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { let n = 0; const o = localStorage.setItem.bind(localStorage); localStorage.setItem = (k, v) => { n++; return o(k, v); };
      const before = JSON.stringify(SET); const L = diagGripCyclus(); localStorage.setItem = o;
      return { n, zelfde: before === JSON.stringify(SET), L, in: DIAG_BLOKKEN.some(b => b.lees === diagGripCyclus) }; });
    expect(r.in).toBe(true); expect(r.n).toBe(0); expect(r.zelfde).toBe(true);
    expect(r.L.find(l => l.includes('brug-som'))).toMatch(/: gelijk · Budget-meter verwacht \d+: dezelfde bron/);
    expect(r.L.find(l => l.includes('N keuzes staan open'))).toMatch(/: gelijk$/);
    expect(r.L.find(l => l.includes('per groep:'))).toMatch(/: sluit$/);
  });
});
