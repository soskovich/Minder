/* v501: ONDERHOUDSRONDE · de foutenlijst van 26 nov en het restje van v500.
   a. Op 26 nov is de opzij van het voorstel op Zien (de kaart "Je salarisverdeling") en in de Terugblik gelijk, in euro's, gelezen uit de
      GETOONDE tekst (sabotage: een tweede berekening in de Terugblik).
   b. De opzij op de verdelingkaart draagt het venster "24 okt – 23 nov" (sabotage: venster weg).
   c. Een eenmalig deel dat al naar opzij ging geeft "lijkt al verdeeld · klopt / niet" en geen "verdelen"; pas na "klopt" verdwijnt de
      keuze (sabotage: niet meten).
   d. Health Club → SportCity telt alleen het verschil (+€40), niet "nieuw +€80" (sabotage: vol bedrag als nieuw).
   e. Stilstaand geld met noodfonds, doelen en reserveringen die het saldo dekken: geen signaal; met saldo erboven wel, met de som
      (sabotage: bruto spaarsaldo).
   f. Een bezitting met "voorwaarden gelden niet" geeft geen "Beleggen vóór fundament"; zonder keuze een vraag en geen signaal; met ja
      het signaal (sabotage: keuze negeren).
   g. Era: "gesteld deze periode", "n van de laatste 3 (mnd, mnd, mnd) boven budget", één reeksformaat voor potje en beleggen,
      "herhaalt zich · Ne keer", en één titel in Wacht op oorzaak (sabotage per label).
   h. Na "gezien" is de verdelingkaart één regel, en pas twee salarissen op rij met > €100 afwijking zetten een keuze in Kiezen
      (sabotage: de knop doet niets).
   Fixture v501-stand.js (geconstrueerd, niet gemeten; de toestelgetallen staan alleen op het toestel). */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const S = require('./v501-stand');
const { kaalUit } = require('./bron-kaal');
const K = require('./grip-kring-stand');
const V428 = require('./v428-boot');
const num = s => { const m = String(s || '').replace(/\./g, '').match(/-?\d+/); return m ? +m[0] : NaN; };

test.describe('v501', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });

  test('a. de opzij van het voorstel: Zien en de Terugblik tonen hetzelfde bedrag, in de getoonde tekst', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => {
      const N = salVoorstelNu(); renderMaand(); gripKiesTab('zien');
      const k = document.getElementById('salVoorstelKaart');
      /* onderhoud 12b (punt 3): het grote getal is het bedrag van Minder (salVerdeelSaldo); je afspraak staat eronder ("je afspraak: €X") */
      const zienTxt = (k.querySelector('[data-salvopzijbedrag]') || {}).innerText || '', zienLabel = (k.querySelector('[data-salvopzijlabel]') || {}).innerText || '', zienAttr = +k.dataset.salvkaartopzij, verdeling = +k.dataset.salvverdeling;
      const afspraak = +(k.querySelector('[data-salvopzijafspraak]') || { dataset: {} }).dataset.salvopzijafspraak, afsprTxt = (k.querySelector('[data-salvopzijafspraak]') || {}).innerText || '', vsTxt = k.textContent;
      gripKiesTab('terugblik');
      const m2 = document.querySelector('[data-m2volgopzij]'); const m2Txt = (m2.querySelector('[data-m2volgopzijtekst]') || {}).innerText || '', m2Attr = +m2.dataset.m2volgopzij;
      const VS = salOpzijVerschil(N), Z = Math.round(salAfspraakBedragen(rekVoorstel(), {}).opzij);
      return { Z, N: N.opzij, zienTxt, zienLabel, zienAttr, verdeling, afspraak, afsprTxt, vsTxt, m2Txt, m2Attr, delen: VS.delen, delenSom: VS.totaal, regel: salOpzijRegelTekst(Z) };
    });
    /* onderhoud 12b (punt 2): de oorspronkelijke bewering van v501, nu op de bron van v550: opzij op Zien = opzij in de Terugblik, in
       euro's en in de getoonde tekst (salVerdeelSaldo via salAfspraakBedragen; tot onderhoud 12b las de Terugblik laten staan, salVoorstelNu) */
    expect(r.zienAttr).toBe(r.Z); expect(r.m2Attr, 'de Terugblik leest hetzelfde getal als de kaart').toBe(r.zienAttr);
    expect(num(r.zienTxt), 'Zien toont het ene getal').toBe(Math.abs(r.Z)); expect(num(r.m2Txt), 'de Terugblik toont hetzelfde getal').toBe(num(r.zienTxt));
    expect(r.m2Txt, 'dezelfde woorden, geen minteken voor een woord').toBe(r.regel); expect(r.m2Txt).not.toMatch(/[−-]\s*€/);
    expect(r.zienLabel).toBe(r.Z < 0 ? 'Uit je spaargeld' : 'Opzij naar je spaarrekening');
    expect(r.N, 'invoer: laten staan (salVoorstelNu) en de nieuwe bron lopen uiteen, anders toetst dit niets').not.toBe(r.Z);
    /* de afspraak staat eronder, OOK als hij weinig afwijkt */
    expect(r.verdeling).toBe(3000); expect(r.afspraak).toBe(3000); expect(r.afsprTxt).toMatch(/^je afspraak: €3\.000 · tik om aan te passen/);
    expect(r.vsTxt).not.toMatch(/volgens je verdeling/);
    expect(r.delen.length).toBeGreaterThan(0); expect(r.delenSom).toBe(r.N - 3000);   // de delen tellen op tot het verschil
  });

  test('a2. de reden van 26 nov: reserveringen die aan de komende periode worden toegerekend staan in het voorstel, niet in de afspraak', async ({ page }) => {
    await S.boot(page, { res: true });
    const r = await page.evaluate(() => { const N = salVoorstelNu(); renderMaand(); gripKiesTab('zien'); const k = document.getElementById('salVoorstelKaart');
      const rr = k.querySelector('[data-salvrekrij="__res"]');
      return { res: N.P.reserveringen, N: N.opzij, Z: Math.round(salAfspraakBedragen(rekVoorstel(), {}).opzij), afsprRes: Math.round(SET.salVerdeling.reserveringen || 0), vs: (k.querySelector('[data-salvopzijres]') || {}).textContent || '', resErbij: rr ? +rr.dataset.erbij : null, resVerschil: rr ? +rr.dataset.verschil : null, oordeel: (k.querySelector('[data-salvoordeel]') || {}).innerText || '', m2: (document.querySelector('[data-m2volgopzij]') || { dataset: {} }).dataset.m2volgopzij }; });
    expect(r.res, 'invoer: de komende periode rekent reserveringen toe').toBeGreaterThan(0); expect(r.afsprRes).toBe(0);
    /* v525: de reden staat nu als eigen rij: Reserveringen erbij nodig €X tegen je overboeking €0, en in het oordeel */
    expect(r.resErbij).toBe(Math.round(r.res)); expect(r.resVerschil).toBe(-Math.round(r.res));
    expect(r.oordeel).toMatch(new RegExp('Reserveringen €' + Math.round(r.res).toLocaleString('nl-NL').replace('.', '\\.')));
    expect(r.vs).toMatch(new RegExp('rekent je reserveringen mee \\(€' + Math.round(r.res).toLocaleString('nl-NL').replace('.', '\\.') + '\\)'));
    /* onderhoud 12b: de Terugblik leest dezelfde bron als de kaart (met de reserveringen eraf), niet laten staan */
    const m2 = await page.evaluate(() => { gripKiesTab('terugblik'); const e = document.querySelector('[data-m2volgopzij]'); return { attr: +e.dataset.m2volgopzij, t: e.querySelector('[data-m2volgopzijtekst]').innerText }; });
    expect(m2.attr).toBe(r.Z); expect(num(m2.t)).toBe(Math.abs(r.Z));
  });

  test('b. de opzij op de verdelingkaart draagt zijn venster, en het spaardoel zijn eenheid', async ({ page }) => {
    await S.boot(page);
    /* v535 (deel 1): Terugblik toont alleen afgesloten periodes; het spaardoel staat onder de afgesloten eenheid, die zijn naam draagt */
    const r = await page.evaluate(() => { renderMaand(); gripKiesTab('terugblik'); const e = document.querySelector('[data-m2opzij]');
      const o = { t: e.innerText, venster: e.dataset.m2opzijvenster, start: salMoment2().PV.start, eind: salMoment2().PV.eind };
      const b = document.querySelector('[onclick*="terugAfsluitJa"]'); if (b) b.click(); gripKiesTab('terugblik');
      o.spaardoel = document.querySelector('#gripInhoud').innerText; return o; });
    expect(r.venster).toBe(`${r.start}|${r.eind}`);
    expect(r.t).toMatch(/^Opzij 24 okt – 23 nov: gestort €[\d.]+ · eruit €[\d.]+ · netto €/);
    expect(r.spaardoel).toMatch(/November \(1–23\) · afgesloten[\s\S]*Spaardoel · gestort/);   // het spaardoel staat onder zijn eenheid   // het spaardoel noemt zijn eenheid (periode-label of "(kalendermaand)")
  });

  test('c. een eenmalig deel dat al naar opzij ging: "lijkt al verdeeld · klopt / niet", en pas na klopt is de keuze weg', async ({ page }) => {
    await S.boot(page, { eenmalig: true });
    const r = await page.evaluate(() => {
      const L = salSplitStortingen(45).filter(x => x.eenmalig >= SALSPLIT_MELD_MIN && String(x.datum).slice(0, 7) === thisYM());
      const EV = L.length ? eenmaligAlVerdeeld(L[0]) : null; const C = gripCyclus();
      const k = C.kiesAlle.find(x => String(x.id).startsWith('inkomen:eenmalig:'));
      return { n: L.length, een: L.length ? L[0].eenmalig : null, EV, kies: k ? { naam: k.naam, reden: k.reden, act: k.act, plek: C.plek[k.id] } : null };
    });
    expect(r.n, 'invoer: een storting met een eenmalig deel in deze maand').toBe(1); expect(r.een).toBe(2190);
    expect(r.EV.naar).toBeGreaterThanOrEqual(r.EV.afspraak + 2190); expect(r.EV.dekt).toBe('heel');
    expect(r.kies.naam).toBe('Eenmalig €2.190 lijkt al verdeeld');
    expect(r.kies.plek, 'v535b: een vraag over je gegevens, op Zien').toBe('gegevens');
    expect(r.kies.reden).toMatch(/€[\d.]+ naar je spaarrekening sinds 24 nov \(je afspraak €3\.000\) · klopt \/ niet/);
    expect(r.kies.act).toMatch(/^openEenmaligVerdeeld\(/); expect(r.kies.naam).not.toMatch(/verdelen$/);
    /* de sheet: niets voorgekozen; "klopt" haalt de keuze weg, en dat is de enige schrijver */
    await page.evaluate((a) => { eval(a); }, r.kies.act);
    await expect(page.locator('#eenmaligVerdeeld')).toHaveAttribute('data-dekt', 'heel');
    expect(await page.locator('#eenmaligVerdeeld [data-eenmaligklopt], #eenmaligVerdeeld [data-eenmaligniet]').count()).toBe(2);
    expect(await page.locator('#eenmaligVerdeeld .btn:not(.sec)').count(), 'niets voorgeselecteerd').toBe(0);
    expect(await page.evaluate(() => !!(SET.eenmaligVerdeeld && Object.keys(SET.eenmaligVerdeeld).length))).toBe(false);
    await page.locator('#eenmaligVerdeeld [data-eenmaligklopt]').click();
    const na = await page.evaluate(() => ({ weg: !gripCyclus().kiesAlle.some(x => String(x.id).startsWith('inkomen:eenmalig:')), opgeslagen: Object.values(SET.eenmaligVerdeeld || {}).map(x => x.klopt) }));
    expect(na.weg).toBe(true); expect(na.opgeslagen).toEqual([true]);
  });

  test('d. Health Club → SportCity: alleen het verschil telt', async ({ page }) => {
    await S.boot(page, { vast: true });
    const voor = await page.evaluate(() => { const G = vastGestegenData(); const sp = G.posten.find(p => /sportcity/i.test(p.naam)), hc = vastGestoptePosten(sp && sp.key).find(p => /sportschool oost/i.test(p.naam));
      const C = gripCyclus(), k = C.kiesAlle.find(x => x.id === 'vastpost:' + (sp || {}).key); if (k && C.plek[k.id] !== 'begrijpen') throw new Error('v535b: vastpost hoort bij de staaf vaste lasten op Begrijpen'); return { sp: sp && { status: sp.status, verschil: sp.verschil, mN: sp.mN }, hc: hc && { status: hc.status, maand: hc.maand }, kies: k ? k.naam : null, key: sp && sp.key, hcKey: hc && hc.key }; });
    expect(voor.sp).toEqual({ status: 'nieuw', verschil: 80, mN: 80 });
    /* de oude post is al maanden stil en staat daarom niet meer in vastGestegenData (v413: oud), wel in de gestopte posten */
    expect(voor.hc).toEqual({ status: 'verlopen', maand: 40 });
    expect(voor.kies).toMatch(/^Sportcity: nieuw \+€80\/mnd · vervangt dit Health Club\?$/i);   // onderhoud3 (punt 4): de vraag met het voorstel (dezelfde categorie)
    /* de sheet: de optie "vervangt een gestopte post" met Health Club als chip; niets voorgekozen; Vastleggen pas na de keuze */
    await page.evaluate((k) => openVastPostKeuze(k), voor.key);
    await expect(page.locator('#vastPostKeuze [data-vpkoptie="vervangt"]')).toBeVisible();
    expect(await page.locator('#vastPostKeuze [data-vpkbevestig]').isDisabled()).toBe(true);
    await page.locator('#vastPostKeuze [data-vpkoptie="vervangt"]').click();
    expect(await page.locator('#vastPostKeuze [data-vpkbevestig]').isDisabled()).toBe(true);
    await expect(page.locator(`#vastPostKeuze [data-vpkvankeuze="${voor.hcKey}"]`)).toHaveText('Sportschool Oost · €40/mnd');
    expect(await page.locator('#vastPostKeuze [data-vpkvankeuze].on').count(), 'niets voorgekozen').toBe(0);
    await page.locator(`#vastPostKeuze [data-vpkvankeuze="${voor.hcKey}"]`).click();
    await expect(page.locator('#vastPostKeuze [data-vpkverschil]')).toHaveAttribute('data-vpkverschil', '40');
    await expect(page.locator('#vastPostKeuze [data-vpkgevolg]')).toContainText(/Sportschool Oost → SportCity · verschil \+€40\/mnd/i);
    await page.locator('#vastPostKeuze [data-vpkbevestig]').click();
    const na = await page.evaluate(() => { const G = vastGestegenData(); const sp = G.posten.find(p => /sportcity/i.test(p.naam)), hc = G.posten.find(p => /sportschool oost/i.test(p.naam) && p.status === 'gestopt');
      const k = gripCyclus().kies.find(x => x.id === 'vastpost:' + sp.key); return { sp: { status: sp.status, naam: sp.naam, verschil: sp.verschil, mV: sp.mV, mN: sp.mN }, hcApart: !!hc, kies: k ? k.naam : null, vv: SET.vastVervangt, stijging: G.stijging, totVoor: G.totVoor, totNa: G.totNa }; });
    expect(na.sp).toEqual({ status: 'vervangt', naam: expect.stringMatching(/^Sportschool Oost → SportCity$/i), verschil: 40, mV: 40, mN: 80 });
    expect(na.hcApart, 'de oude post staat niet meer apart als gestopt').toBe(false);
    /* v508 (punt 5): vastleggen sluit het punt af, net als accepteren: de rij staat niet meer onder Te kiezen */
    expect(na.kies).toBe(null);
    expect(Object.values(na.vv)[0].van).toBe(voor.hcKey);
    expect(na.totNa - na.totVoor).toBe(na.stijging);   // de sommen blijven sluiten: de oude post telt via mV van de vervangt-rij
  });

  test('e. stilstaand geld is netto: spaarsaldo − noodfonds − doelen − reserveringen', async ({ page }) => {
    await S.boot(page, { debt: true });
    const r = await page.evaluate(() => ({ D: stilstaandDelen(), sig: mentalAccountingSignal(), schuld: duursteSchuld() && duursteSchuld().rente }));
    expect(r.schuld, 'invoer: een schuld met rente boven de drempel').toBe(10.5);
    expect(r.D.saldo).toBe(4000); expect(r.D.nf).toBe(4000); expect(r.D.stil).toBeLessThanOrEqual(0);
    expect(r.sig, 'alles heeft een bestemming: geen signaal').toBe(null);
    /* met €2.000 boven de bestemmingen vuurt hij wel, en noemt de som */
    await S.boot(page, { debt: true, spaarSaldo: 6000 });
    const r2 = await page.evaluate(() => { const ma = mentalAccountingSignal(); const n = scoreNotifs({ negeerSnooze: true }).find(x => String(x.key).startsWith('rente-')); return { stil: stilstaandDelen().stil, inleg: stilstaandDelen().inleg, surplus: ma && ma.surplus, l1: n && n.l1, l2: n && n.l2 }; });
    /* v506 (punt 3): wat er deze periode opzij ging en volgens Plan naar een doel gaat, telt als bestemd (hier de inleg van de periode) */
    expect(r2.inleg, 'invoer: deze periode ging er inleg opzij die Plan naar een doel stuurt').toBeGreaterThan(0);
    expect(r2.stil).toBe(2000 - r2.inleg); expect(r2.surplus).toBe(2000 - r2.inleg);
    const e0 = v => '€' + v.toLocaleString('nl-NL').replace(/\u00a0/g, '');
    expect(r2.l1).toContain(e0(2000 - r2.inleg) + ' staat stil terwijl Auto Lease 10.5% rente kost.');
    expect(r2.l2).toContain('spaarsaldo €6.000 − noodfonds €4.000 − doelen €0 − plan-inleg deze periode ' + e0(r2.inleg) + ' − reserveringen €0 · ');   // v506 (punt 3): de plan-inleg die deze periode opzij ging staat in de som
  });

  test('f. de voorwaarden voor beleggen zijn een keuze per bezitting: nee geeft geen signaal, geen keuze een vraag, ja het signaal', async ({ page }) => {
    const meet = () => page.evaluate(() => ({ mist: belegVoorwaardenNietGehaald().length, inleg: bezitInleg('saxo', thisYM()), pat: gripPatronen().some(p => p.id === 'beleggen'), bv: belegVragen().map(v => v.asset.id), vraag: gegevensVragen().filter(q => q.soort === 'belegvw').map(q => q.asset.id), opzij: vermogensInleg(thisYM()).delen.find(d => d.key === 'bel').bedrag }));
    await S.boot(page, { saxo: false, set4: { bufferNorm: 12 } });   // buffernorm 12: de buffer (ruim 10 maanden) haalt hem niet, dus er is een meetbaar niet-gehaalde voorwaarde
    const nee = await meet();
    expect(nee.mist, 'invoer: minstens een voorwaarde is niet gehaald').toBeGreaterThan(0); expect(nee.inleg).toBe(100);
    expect(nee.pat).toBe(false); expect(nee.bv).toEqual([]); expect(nee.vraag).toEqual([]);
    expect(nee.opzij).toBe(100);   // de inleg telt als opzij (vermogensinleg), ook zonder voorwaarden
    await S.boot(page, { saxo: null, set4: { bufferNorm: 12 } });
    const geen = await meet();
    expect(geen.pat).toBe(false); expect(geen.bv).toEqual([]); expect(geen.vraag).toEqual(['saxo']);
    await page.evaluate(() => openGegevensVragen('alle'));
    await expect(page.locator('#sheet [data-gegevensvraag="belegvw"]')).toContainText('Gelden de voorwaarden voor beleggen voor Saxo Belegging?');
    expect(await page.locator('#sheet [data-gegevensvraag="belegvw"] .btn.sec').count()).toBe(2);
    await S.boot(page, { saxo: true, set4: { bufferNorm: 12 } });
    const ja = await meet();
    expect(ja.pat).toBe(true); expect(ja.bv).toEqual(['saxo']); expect(ja.vraag).toEqual([]);
  });

  test('g. de labels in de era: deze periode, n van de laatste 3 bij naam, één reeksformaat, Ne keer, één titel', async ({ page }) => {
    await S.boot(page, { saxo: true, set4: { bufferNorm: 12 } });
    const r = await page.evaluate(() => {
      renderMaand(); gripKiesTab('begrijpen');
      /* v529 (deel 2): de losse lijst "Waarom gebeurt het?" (data-vragenmaand, de oorzaak-vragenteller) is weg uit Begrijpen; de
         oorzaakkeuze zit in de staaf/Kiezen (deel 3, v530). De labels in de era (reeksformaat, "Ne keer", "n van de laatste 3") komen
         uit de bronfuncties (gripSymMaanden, gripSymMaandTekst, gripLetOpItems) en blijven. */
      const PB = potBovenLijst(); const L = gripLetOpItems(maandStructureel(), [], []).filter(x => x.soort === 'boven');
      const V = maandVooruit(); const sym = gripCyclus().sym;
      const pot = sym.find(s => s.k && !s.p) || sym.find(s => s.k), bel = sym.find(s => s.p && s.p.soort === 'beleggen');
      const M = s => s ? gripSymMaanden(s, V) : null;
      return { era: eraActief(), boven: L.map(x => x.naam), pb: PB.map(x => ({ n: x.n, labels: x.labels || null, ms: x.ms })), potM: M(pot), belM: M(bel), potT: pot ? gripSymMaandTekst(pot, V) : null, belT: bel ? gripSymMaandTekst(bel, V) : null };
    });
    expect(r.era, 'invoer: het huidige venster is een salarisperiode').toBe(true);
    expect(r.pb.length, 'invoer: een potje dat vaker boven budget eindigde').toBeGreaterThan(0);
    for (const n of r.boven) { expect(n).toMatch(/ · \d van de laatste \d \([^)]+\) boven budget$/); expect(n).not.toMatch(/periodes|mnd/); }
    expect(r.belM, 'invoer: het beleggen-symptoom draagt een reeks').not.toBe(null); expect(r.potM).not.toBe(null);
    expect(r.belM.labels).toEqual(r.potM.labels);   // één reeksformaat: dezelfde eenheden met dezelfde labels, voor potje en beleggen
    expect(r.belT.includes(' | ')).toBe(r.potT.includes(' | '));
    expect(r.belT).toMatch(/nov 1–23 €/);
    const bron = await kaalUit(page, 'gripPatroonInfo', 'insPatronen');
    expect(bron).toContain('e keer'); expect(bron).not.toMatch(/e maand`/);
  });

  test('g2. Wacht op oorzaak is geen kaart meer: de oorzaakvraag staat alleen in blok 2 (v535 deel 5d)', async ({ page }) => {
    /* de stand van v428/v429: Vices en Uit eten wachten op een oorzaak (sinds v535 wacht er in grip-kring niets meer) */
    await V428.boot(page); await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); });
    const r = await page.evaluate(() => ({ wsym: (gripCyclus().wacht || []).length, kaart: !!document.getElementById('gripWachtOorzaak'), tekst: document.getElementById('gripInhoud').innerText }));
    expect(r.wsym, 'invoer: een keuze wacht op een oorzaak').toBeGreaterThan(0);
    expect(r.kaart).toBe(false); expect(r.tekst).not.toMatch(/Wacht op oorzaak/i);
  });
  test('h. na "gezien" is de verdelingkaart één regel, en pas twee salarissen op rij met > €100 afwijking geven een keuze', async ({ page }) => {
    await S.boot(page);
    await page.evaluate(() => { go('maand'); gripKiesTab('terugblik'); });
    await expect(page.locator('[data-salmoment2] [data-m2gezienknop]')).toBeVisible();
    const voor = await page.evaluate(() => { const k = document.querySelector('[data-salmoment2]'); return { gezien: k.hasAttribute('data-m2gezien'), rek: k.querySelectorAll('[data-m2rek]').length, h: k.getBoundingClientRect().height, knop: !!k.querySelector('[data-m2gezienknop]') }; });
    expect(voor.gezien).toBe(false); expect(voor.rek).toBe(2); expect(voor.knop).toBe(true);
    await page.locator('[data-salmoment2] [data-m2gezienknop]').click();
    const na = await page.evaluate(() => { const k = document.querySelector('[data-salmoment2]'); return { gezien: k.hasAttribute('data-m2gezien'), rek: k.querySelectorAll('[data-m2rek]').length, h: k.getBoundingClientRect().height, t: k.innerText, G: SET.salM2Gezien }; });
    expect(na.gezien).toBe(true); expect(na.rek).toBe(0); expect(na.h).toBeLessThan(voor.h / 3);
    expect(na.t).toMatch(/^Heeft je salarisverdeling gewerkt\?\s*gezien 26 nov ›/i);   // de kop staat in kapitalen (CSS)
    expect(Object.keys(na.G)).toEqual(['2026-10']); expect(Object.keys(na.G['2026-10'].afw).length).toBe(2);
    /* een tik klapt hem open, in het geheugen */
    await page.locator('[data-salmoment2]').click();
    expect(await page.evaluate(() => document.querySelectorAll('[data-salmoment2] [data-m2rek]').length)).toBe(2);
    /* Kiezen: twee geziene periodes op rij met meer dan €100 afwijking; niet bij één, niet met een gat */
    const kies = await page.evaluate((MAIN) => { const t = G => { SET.salM2Gezien = G; save(); const C = gripCyclus(), k = C.kiesAlle.find(x => x.id === 'salm2:herzien'); if (k && C.plek[k.id] !== (salDagOpen() ? 'kiezen' : 'terugblik')) throw new Error('v535b: plek van salm2'); return !!k; };
      const g = (afw) => ({ op: '2026-11-26', afw: { [MAIN]: afw } });
      return { een: t({ '2026-10': g(300) }), rij: t({ '2026-09': g(-150), '2026-10': g(300) }), klein: t({ '2026-09': g(50), '2026-10': g(300) }), gat: t({ '2026-08': g(300), '2026-10': g(300) }) }; }, S.MAIN);
    expect(kies).toEqual({ een: false, rij: true, klein: false, gat: false });
  });
});
