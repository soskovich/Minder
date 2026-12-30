/* onderhoud 11 (punt 84): HET GEDRAG VAN v533b (item 2, item 3) EN v533-aanvulling (1a, 1b, 2a, 2b) OP EEN STAND DIE DE TEST ZELF OPBOUWT.
 * Die zes tests liepen op de back-up van 2 dec van vroeg op de dag; de back-up van 2 dec van 21:09 draagt de situaties niet meer (de
 * opnames hebben een bron, de betaling is aan een doel gekoppeld, de vaste last is afgehandeld). Ze staan op test.skip met een verwijzing
 * hierheen. GECONSTRUEERD op periode-stand (2 dec, salarisperiode 24 nov – 23 dec), met eigen namen en bedragen:
 *   - een opname van EUR 480 van de spaarrekening naar de salarisrekening op 28 nov, zonder bron;
 *   - een verwachte vaste last "Testpolis" EUR 45, verwacht op 25 nov, nog niet gezien (en een boeking "Polis Betaling" EUR 45 om aan te wijzen);
 *   - Goede doelen zonder budget: 4 x EUR 90 (sep, okt, nov, 27 nov), het potje per dag. Het potjebedrag is EUR 129, het effect op het
 *     periodebudget EUR 127 (per dag x 30/30,4): de correctie moet het effect noemen. */
const { test, expect } = require('./klok');
const P = require('./periode-stand');

async function boot(page) {
  await P.boot(page, '2026-12-02');
  await page.evaluate(({ MAIN, SPAAR, BET, LEEF }) => {
    const add = (acc, d, a, n, ds, cat) => { const t = { id: 'o11' + acc.slice(-4) + d + Math.round(Math.abs(a) * 100) + (a < 0 ? 'u' : 'i') + n.slice(0, 3), date: d, amount: a, acc, name: n, desc: ds || n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    add(SPAAR, '2026-11-28', -480, 'Salarisrekening', 'Overboeking eigen rekening'); add(MAIN, '2026-11-28', 480, 'Spaarrekening', 'Overboeking eigen rekening');
    SET.vastVerwacht = [{ id: 'vvtest', naam: 'Testpolis', bedrag: 45, ritme: 1, eerste: '2026-11-25', laatste: '', rest: null, cat: 'verzekering', acc: BET, schatting: true, op: '2026-11-20' }];
    add(BET, '2026-11-30', -45, 'Polis Betaling', 'Incasso Polis Betaling', 'verzekering');
    for (const d of ['2026-09-08', '2026-10-08', '2026-11-08', '2026-11-27']) add(LEEF, d, -90, 'Testfonds', 'iDEAL Testfonds', 'goededoel');
    SET.potWekelijks = Object.assign({}, SET.potWekelijks, { goededoel: true });
    window.vers = () => { _dataGen++; try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null; };
    save(); try { buildAccMeta(); } catch (_) {} window._rekV = null; try { runMemoVergeten(); } catch (_) {} render();
  }, { MAIN: P.MAIN, SPAAR: P.SPAAR, BET: P.BET, LEEF: P.LEEF });
}

test.describe('opname zonder bron (v533b item 2, v533-aanvulling 2a/2b)', () => {
  test('telt in Beschermen, de oorzaak noemt bedrag, aantal en "1 zonder bron", en de detail-lijst vraagt de herkomst', async ({ page }) => {
    test.setTimeout(90000);
    await boot(page);
    const r = await page.evaluate(() => {
      const G = lagenGestort(), O = lagenOpnamesVan(G, 'beschermen');
      openLagenOpnames('beschermen');
      const det = document.getElementById('lagenOpnames'), b = det && det.querySelector('[data-lagenopnbron]');
      return { eruitBesch: G.eruitBesch, eruit: O.eruit, n: O.n, zb: O.zonderBron, bron: O.opnames.map((o) => o.bron), oorzaak: lagenOorzaakRegel(G, 'beschermen'),
        detN: det ? +det.getAttribute('data-lagenopnn') : null, detZb: det ? +det.getAttribute('data-lagenopnzb') : null,
        vraag: b ? b.innerText.trim() : null, opentBron: b ? /openOpnameBron\(\)/.test(b.getAttribute('onclick')) : false };
    });
    expect(r.eruitBesch, 'de opname zonder bron telt in Beschermen').toBeCloseTo(480, 2);
    expect(r.eruit).toBeCloseTo(480, 2);
    expect(r.n).toBe(1);
    expect(r.zb).toBe(1);
    expect(r.bron).toEqual([null]);
    expect(r.oorzaak).toBe('€480 uit je spaarrekening deze periode · 1 opname · 1 zonder bron');
    expect(r.detN).toBe(1);
    expect(r.detZb).toBe(1);
    expect(r.vraag).toBe('Waar kwam dit uit? ›');
    expect(r.opentBron).toBe(true);
  });

  test('een eigen kaart "Waar kwam deze opname uit?"; een doel kiezen haalt hem van Beschermen af en de kaart verdwijnt', async ({ page }) => {
    test.setTimeout(90000);
    await boot(page);
    const r = await page.evaluate(() => {
      go('maand'); window._gripTab = 'kiezen'; renderMaand(); const opK = !!document.getElementById('gripOpnameBron'), inG = () => gegevensTelling(gripCyc()).G.some((x) => x.id === 'adm:kiesopnbron'), voor = inG(); openKiesKaart('kiesopnbron');   // v558: administratie, de kaart staat achter Kloppen mijn gegevens
      const card = document.querySelector('#kiesKaart #gripOpnameBron');
      const ids = card ? [...card.querySelectorAll('[data-opnbronvraag]')].map((e) => e.getAttribute('data-opnbronvraag')) : [];
      const kop = card ? (card.querySelector('.hlabel') || {}).textContent.trim() : null;   // textContent: de hlabel zet hoofdletters met CSS
      const id = lagenOpnamesVan(lagenGestort(), 'beschermen').opnames[0].id;
      const uit = { opK, voor, kop, ids, id, totaal: card ? +card.getAttribute('data-opnbrontotaal') : null };
      setOpnameBron(id, 'iw'); vers();
      const G = lagenGestort(), O = lagenOpnamesVan(G, 'beschermen');
      go('maand'); window._gripTab = 'kiezen'; renderMaand();
      Object.assign(uit, { naEruit: G.eruitBesch, naN: O.n, naZb: O.zonderBron, naDoelen: lagenOpnamesVan(G, 'doelen').eruit, kaartNa: !!document.getElementById('gripOpnameBron') || inG() });
      return uit;
    });
    expect([r.opK, r.voor]).toEqual([false, true]); expect(r.kop).toBe('Waar kwam deze opname uit?');
    expect(r.ids).toEqual([r.id]);
    expect(r.totaal).toBe(480);
    expect(r.naEruit, 'na een doel als bron telt hij niet meer in Beschermen').toBeCloseTo(0, 2);
    expect(r.naN).toBe(0);
    expect(r.naZb).toBe(0);
    expect(r.naDoelen, 'hij telt bij Doelen').toBeCloseTo(480, 2);
    expect(r.kaartNa, 'de vraag is weg zodra de opname een bron heeft').toBe(false);
  });
});

test.describe('"nog niet gezien" (v533-aanvulling 1a/1b)', () => {
  test('opent een vraag met drie keuzes (al betaald met zoekveld / komt later / gestopt; de volgorde van v555), niet de toevoeg-vorm', async ({ page }) => {
    test.setTimeout(90000);
    await boot(page);
    const r = await page.evaluate(() => {
      go('maand'); window._gripTab = 'zien'; renderMaand();
      const ng = gripZienOpvaltItems(gripCyc()).find((x) => x.soort === 'nietgezien');
      const out = { naam: ng ? ng.naam : null, act: ng ? ng.act : '' };
      eval(out.act.replace(/&#39;|&#x27;/g, "'"));
      const sh = document.getElementById('nietGezien');
      out.sheet = !!sh; out.keuzes = sh ? [...sh.querySelectorAll('[data-ngkeuze]')].map((b) => b.getAttribute('data-ngkeuze')) : [];
      out.voor = sh ? sh.querySelectorAll('[data-ngkeuze].on,[data-ngkeuze][aria-pressed="true"]').length : -1;
      window._ng.stap = 'betaald'; renderNietGezien();
      out.zoek = !!document.querySelector('#nietGezien [data-ngzoek]');
      out.kand = [...document.querySelectorAll('#nietGezien [data-ngkandidaat]')].map((e) => (e.innerText || '').replace(/\s+/g, ' '));
      window._ng.zoek = 'zzzgeenmatch'; renderNietGezien(); out.naFilter = document.querySelectorAll('#nietGezien [data-ngkandidaat]').length;
      window._ng.stap = 'later'; renderNietGezien(); out.datum = !!document.querySelector('#nietGezien [data-nglaterdatum]');
      out.toevoeg = !!document.getElementById('vastVerwachtSheet');
      return out;
    });
    expect(r.naam).toBe('Testpolis nog niet gezien');
    expect(r.act).toMatch(/^openNietGezien\(/);
    expect(r.act).not.toMatch(/openVastVerwacht/);
    expect(r.sheet).toBe(true);
    expect(r.keuzes).toEqual(['betaald', 'later', 'gestopt']);
    expect(r.voor, 'niets voorgeselecteerd').toBe(0);
    expect(r.zoek).toBe(true);
    expect(r.kand.some((t) => /Polis Betaling/.test(t)), 'de boeking om aan te wijzen staat erin').toBe(true);
    expect(r.naFilter).toBe(0);
    expect(r.datum).toBe(true);
  });

  test('elke keuze past de verwachte vaste last aan en het signaal verdwijnt', async ({ page }) => {
    test.setTimeout(90000);
    await boot(page);
    const r = await page.evaluate(() => {
      const sig = () => { vers(); return gripZienOpvaltItems(gripCyc()).some((x) => x.soort === 'nietgezien'); };
      const snap = JSON.stringify(SET.vastVerwacht), terug = () => { SET.vastVerwacht = JSON.parse(snap); vers(); };
      const uit = { vooraf: sig() };
      openNietGezien('vverw|vvtest', '2026-11-25'); nietGezienGestopt();
      uit.gestopt = { inLijst: vvLijst().some((v) => v.id === 'vvtest'), sig: sig() }; terug();
      openNietGezien('vverw|vvtest', '2026-11-25'); window._ng.stap = 'later'; renderNietGezien();
      document.querySelector('[data-nglaterdatum]').value = '2027-01-20'; nietGezienLater();
      uit.later = { eerste: (vvLijst().find((v) => v.id === 'vvtest') || {}).eerste, sig: sig() }; terug();
      openNietGezien('vverw|vvtest', '2026-11-25'); window._ng.stap = 'betaald'; renderNietGezien();
      const tx = TX.find((t) => t.name === 'Polis Betaling'); nietGezienBetaald(tx.id);
      const z = vvLijst().find((v) => v.id === 'vvtest');
      uit.betaald = { koppel: z && z.koppel ? z.koppel.tx : null, tx: tx.id, sig: sig() }; terug();
      return uit;
    });
    expect(r.vooraf).toBe(true);
    expect(r.gestopt.inLijst).toBe(false);
    expect(r.gestopt.sig).toBe(false);
    expect(r.later.eerste).toBe('2027-01-20');
    expect(r.later.sig).toBe(false);
    expect(r.betaald.koppel).toBe(r.betaald.tx);
    expect(r.betaald.sig).toBe(false);
  });
});

test.describe('"zonder budget"-correctie (v533b item 3)', () => {
  test('noemt het effect op het periodebudget (€127), niet het potjebedrag (€129)', async ({ page }) => {
    test.setTimeout(90000);
    await boot(page);
    const r = await page.evaluate(() => {
      const G = gripBudgetCorrecties(), c = (G.correcties || []).find((x) => x.staaf === 'zonder' && x.nieuw), rij = gripBudgetZonderRij(maandVooruit());
      return { pbKern: G.pbKern, k: c && c.k, delta: c && c.delta, target: c && c.target, naam: c && c.naam, knop: c && c.knop, potje: rij && rij.bedrag };
    });
    expect(r.k).toBe('goededoel');
    expect(r.pbKern).toBe(true);
    expect(r.potje, 'het potjebedrag (geboekt + verwacht)').toBe(129);
    expect(r.delta, 'het effect op het periodebudget').toBe(127);
    expect(r.naam).toBe('Goede doelen: een eigen potje €127');
    expect(r.knop).toBe('Potje Goede doelen €127');
    expect(r.target).toBe(127);
  });
});
