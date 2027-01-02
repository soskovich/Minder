/* v554: snelheid. Stand tests/v554-stand.js (geconstrueerd, 3.300 tot 3.600 boekingen over 14 maanden). Sabotages: tools/v554-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v554-stand');

/* alle vier de schermen (Grip met al zijn tabs) en de twee sheets, als zichtbare tekst */
const lees = (page, tegenMain) => page.evaluate((tegenMain) => {
  const uit = {}; closeSheet();
  /* v566: de vergelijking loopt tegen main 084423e, waar v558 t/m v565 in zitten, dus al hun blokken doen weer mee (Uitgegeven, de vorige periode, de regels per
     vaste post). Wat v566 bewust veranderde gaat er aan beide kanten uit en staat in tests/v566.spec.js: Home (alleen het totaal blijft vergeleken), de vragen die
     van Grip naar Home gingen, en het woord Marge dat Overschot of Tekort heet; het getal van de tegel blijft vergeleken. De inhoud van Kiezen draagt dat woord
     bij elke optie en blijft erbuiten, net als sinds v558. De tegels krijgen aan beide kanten dezelfde hoogte en de vragen geen ruimte: anders meet de
     vergelijking op Zien welke melding er voluit past. */
  document.head.insertAdjacentHTML('beforeend', '<style>#gripMeters{height:150px!important;overflow:hidden}#gripGegevens,#gripVragen{display:none!important}</style>');
  const weg = (kiezen) => { for (const q of ['#gripGegevens', '#gripVragen']) for (const e of document.querySelectorAll('#s-maand ' + q)) e.remove();
    for (const e of document.querySelectorAll('#s-maand [data-meter="marge"]')) e.textContent = 'tegel ' + e.dataset.marge + ' ' + e.dataset.margestand + ' ' + e.dataset.margering;
    /* v567 ronde 3: de tegel Lagen telt Reserveren met een tekort niet meer als op plan (tests/v567.spec.js 16); vergeleken blijft de inleg per laag waar hij uit rekent */
    for (const e of document.querySelectorAll('#s-maand [data-meter="lagen"]')) e.textContent = 'tegel lagen ' + JSON.stringify(lagenGripData().lagen.map((l) => [l.k, l.stand, l.plan, l.gestort, l.voorStort]));
    /* v568: bovenaan Grip en Wat nu opvalt kregen een andere vorm (tests/v568.spec.js). Die blokken gaan er aan beide kanten uit; vergeleken blijft de inhoud
       van elk tabblad en, als getal uit de bron, wat de blokken lieten zien: de budgetbalk en het overschot zonder eenmalig geld. */
    if (tegenMain) { for (const e of document.querySelectorAll('.zien-krap, .zien-mini')) e.classList.remove('zien-krap', 'zien-mini');   /* de ingekorte vorm verviel: Zien scrolt */
      for (const e of document.querySelectorAll('#s-maand #gripMeters, #s-maand #gripTop, #s-maand #gripWaardoorVak, #s-maand #gripBudgetBalk, #s-maand #gripKopRegel, #s-maand #gripOpvalt, #s-maand #gripSlim, #s-maand [data-gripvoet], #s-maand #gripTabs, #s-maand #gripKoopbalk')) e.remove();
      const B = gripBudgetBalkData(), p = document.createElement('p'); p.textContent = 'bron ' + JSON.stringify([Math.round(margeData().marge), B && B.uit, B && B.Bud, B && B.P]); document.getElementById('s-maand').append(p); }
    if (kiezen) for (const e of document.querySelectorAll('#gripKopRegel > summary, #gripKoopbalk')) e.remove();
    if (kiezen) document.getElementById('gripInhoud').innerHTML = ''; };
  const woord = (t) => t.replace(/je marge van -?(€[\d.]+) zakt als dit zo blijft|je (?:tekort|overschot) van (€[\d.]+) (?:loopt op|zakt) als dit zo blijft/g, (m, a, b) => 'je M ' + (a || b)).replace(/(?:Marge [+−-]?|Overschot |Tekort )(?=€[\d.]+ · Lagen)/g, 'M ').replace(/· Lagen \d\/3/g, '· Lagen');
  /* v567: Plan kreeg een andere vorm (tests/v567.spec.js). Vergeleken blijft elk getal dat op beide staat: de kop, de lagen, het aandeel en gestort tegen gepland */
  const plan = () => { const h = document.getElementById('planLagenHero').dataset; return JSON.stringify(['lagenkop', 'laagbeschermen', 'laagreserveren', 'laagdoelen', 'laaggroeien', 'laagsaldo', 'laagres', 'laagvrij'].map((k) => [k, h[k]]).concat([...document.querySelectorAll('#planLagenKaart [data-laag]')].map((e) => { const q = e.querySelector('[data-lagenkpideze]'); return [e.dataset.laag, e.querySelector('.lb').textContent, e.querySelector('[data-laagpct]').dataset.laagpct, e.dataset.laag === 'doelen' ? '' : q && q.dataset.lagenkpideze]; }))); };
  const tekst = (id, kiezen) => { if (id === 's-maand') weg(kiezen); if (id === 's-dash') return 'totaal saldo op Home, de rest staat in v566.spec.js: ' + document.querySelector('[data-totaalsaldo]').textContent; if (id === 's-vooruit') return plan(); return woord(document.getElementById(id).innerText); };
  for (const s of ['dash', 'ins', 'vooruit', 'maand']) { go(s); uit[s] = tekst('s-' + s); closeSheet(); }
  for (const t of ['begrijpen', 'kiezen', 'terugblik', 'zien']) { gripKiesTab(t); uit['maand-' + t] = tekst('s-maand', t === 'kiezen') + '\n#\n' + woord(document.getElementById('s-maand').textContent); }
  openPeriodeStart(); uit.periode = tekst('sheet'); closeSheet();
  openKanIkBetalen(); uit.betalen = tekst('sheet'); closeSheet();
  return uit;
}, tegenMain);

test.describe('T6 · elk scherm en elke sheet is byte voor byte gelijk aan main ' + S.REF + ' (zonder wat v566, v567 en v568 veranderden)', () => {
  for (const dag of S.DAGEN) test(dag, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 390, height: 844 });
    await S.laad(page, dag, S.mainHtml()); const oud = await lees(page, true);
    await S.laad(page, dag, null);
    const nu = await lees(page, true);
    expect(Object.keys(nu)).toEqual(Object.keys(oud));
    for (const k in oud) { expect(oud[k].length, k + ' is leeg op main, dus de vergelijking zegt niets').toBeGreaterThan(40); expect(nu[k], k).toBe(oud[k]); }
  });
});

/* telt in de pagina hoe vaak de genoemde functies lopen tijdens act. De *Kern-namen zijn de berekening zelf, de andere de ruwe aanroep. */
const KERN = ['catOfKern', 'cleanMerchKern', 'resPartijNormKern', 'uitReserveringKern'];
const LIJST = ['telbareTxKern', 'maandVooruitKern'];
const RUW = ['catOf', 'cleanMerch', 'resPartijNorm', 'uitReserveringBedrag', 'telbareTx', 'maandVooruit'];
const tel = (page, act, extra) => page.evaluate(({ namen, act }) => {
  const n = {}, oud = {}; closeSheet();
  for (const x of namen) { if (typeof window[x] !== 'function') { n[x] = null; continue; } oud[x] = window[x]; n[x] = 0; window[x] = function () { n[x]++; return oud[x].apply(this, arguments); }; }
  const s0 = Storage.prototype.setItem; n.setItem = 0; n.sleutels = [];
  Storage.prototype.setItem = function (k) { n.setItem++; n.sleutels.push(k); return s0.apply(this, arguments); };
  try { (0, eval)('(' + act + ')')(); } finally { for (const x in oud) window[x] = oud[x]; Storage.prototype.setItem = s0; }
  n.tx = TX.length; return n;
}, { namen: KERN.concat(LIJST, RUW, extra || []), act: act.toString() });
/* elk scherm als vuil scherm geopend (het duurste geval: er is iets gewijzigd en het moet opnieuw getekend) */
const OPENEN = {
  "go('maand')": () => { save(); go('maand'); },
  "go('ins')": () => { _vuil.add('ins'); save(); go('ins'); },
  "go('vooruit')": () => { _vuil.add('vooruit'); save(); go('vooruit'); },
  "go('dash')": () => { _vuil.add('dash'); save(); go('dash'); },
  'openPeriodeStart()': () => { save(); openPeriodeStart(); },
};
/* PLAFOND op de ruwe aanroepen per boeking (gemeten op deze stand op 24 dec en naar boven afgerond; main deed er 734 voor catOf op Grip).
   Een ruwe aanroep leest alleen het bewaarde antwoord, maar een nieuwe som die elke boeking weer langsgaat is hier wel te zien. */
const PLAFOND = { catOf: 60, cleanMerch: 8, resPartijNorm: 2, uitReserveringBedrag: 5 };

test.describe('T1/T2/T3 · de aanroepgrens per scherm, na een save()', () => {
  for (const naam in OPENEN) test(naam, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 390, height: 844 });
    await S.laad(page, '2026-12-24', null);
    /* koud: de tekst-caches (cleanMerch, resPartijNorm) hangen aan geen datastand, dus eerst leeg; telt anders alleen de eerste keer */
    await page.evaluate(() => { _merchMemo.clear(); _titelMemo.clear(); _resNormMemo.clear(); });
    const n = await tel(page, OPENEN[naam]);
    console.log(`v554 ${naam}: ` + JSON.stringify(n));
    expect(n.tx, 'de stand heeft de omvang van een echt toestel').toBeGreaterThan(3200);
    for (const x of KERN.concat(LIJST)) expect(n[x], x + ' bestaat niet meer').not.toBeNull();
    for (const x of KERN) expect(n[x], `${x}: elke boeking hooguit twee keer`).toBeLessThanOrEqual(2 * n.tx);
    for (const x of LIJST) expect(n[x], x).toBeLessThanOrEqual(3);
    for (const x in PLAFOND) expect(n[x], `ruwe aanroepen ${x}`).toBeLessThanOrEqual(PLAFOND[x] * n.tx);
    expect(n.catOf, 'de meting ziet wel iets').toBeGreaterThan(naam === "go('dash')" ? 0 : n.tx);
  });
});

test.describe('T4 · niets schrijven tijdens het tekenen', () => {
  test('go(x): geen save() en hooguit minder_view; de boekhouding volgt in een schrijfactie zonder _dataGen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await S.laad(page, '2026-12-24', null);
    for (const s of ['dash', 'tx', 'ins', 'vooruit', 'maand', 'logboek', 'vermogen', 'fire', 'set']) {
      /* een nieuwe dag van lezen: het leesmoment moet echt wisselen, anders valt er niets te schrijven */
      const n = await tel(page, `() => { SET.maandGelezen='2026-12-23'; for (const k in TEKEN) _vuil.add(k); go('${s}'); }`, ['save']);
      expect(n.save, `save() tijdens go('${s}')`).toBe(0);
      expect(n.setItem, `setItem tijdens go('${s}'): ${n.sleutels}`).toBeLessThanOrEqual(2);
      expect(new Set(n.sleutels)).toEqual(new Set(['minder_view']));
    }
    const na = await page.evaluate(async () => {
      boekSchrijf(); SET.maandGelezen = '2026-12-23'; const g = _dataGen, sl = [], s0 = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k) { sl.push(k); return s0.apply(this, arguments); };
      go('maand'); const direct = sl.slice(); await new Promise((r) => setTimeout(r, 50)); Storage.prototype.setItem = s0;
      return { direct, na: sl.slice(direct.length), gen: _dataGen - g, op: JSON.parse(localStorage.getItem('minder_set')).maandGelezen };
    });
    expect(na.direct).toEqual(['minder_view']);
    expect(na.na, 'een uitgestelde schrijfactie met alleen de instellingen').toEqual(['minder_set']);
    expect(na.gen).toBe(0);
    expect(na.op, 'het leesmoment staat wel in de opslag').toBe('2026-12-24');
  });
  test('de uitgestelde schrijfactie overschrijft geen nieuwere gegevens, en save() neemt hem over', async ({ page }) => {
    await S.laad(page, '2026-12-24', null);
    const r = await page.evaluate(() => {
      save(); boekLater(true); localStorage.setItem('minder_set', '{"ander":1}'); boekSchrijf(); const a = localStorage.getItem('minder_set');
      save(); boekLater(true); save(); return { a, plan: _boekPlan, b: JSON.parse(localStorage.getItem('minder_set')).ander };
    });
    expect(r.a).toBe('{"ander":1}'); expect(r.plan).toBe(false); expect(r.b).toBeUndefined();
  });
  test('een besluit: precies een save(), en alleen het zichtbare scherm tekent; een ander scherm tekent bij openen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await S.laad(page, '2026-12-24', null);
    const T = ['renderDash', 'renderTx', 'renderIns', 'renderVooruit', 'renderMaand', 'renderLogboek', 'renderVermogen', 'renderFire', 'renderSet'];
    await page.evaluate((T) => { go('maand'); window._n = { save: 0 }; for (const x of ['save'].concat(T)) { const f = window[x]; window._n[x] = 0; window[x] = function () { window._n[x]++; return f.apply(this, arguments); }; } }, T);
    /* een echt besluit: de vaste-last-keuze loopt via save() + keuzeKlaar(); hier de kortste met dezelfde weg */
    await page.evaluate(() => { SET.zonderNee = SET.zonderNee || {}; zonderNeeZet('uiteten'); });
    await page.waitForFunction(() => !window._ctrlTimer); await page.waitForTimeout(100);
    const n = await page.evaluate(() => window._n);
    expect(n.save, 'een besluit schrijft een keer, ook met de controles erna').toBe(1);
    expect(n.renderMaand).toBeGreaterThan(0);
    for (const x of T) if (x !== 'renderMaand') expect(n[x], x + ' tekende terwijl je Grip ziet').toBe(0);
    const m = await page.evaluate(() => { go('ins'); const a = window._n.renderIns; go('dash'); go('ins'); return [a, window._n.renderIns]; });
    expect(m, 'Inzichten tekent bij openen, en daarna niet nog eens').toEqual([1, 1]);
  });
});

test.describe('T5 · na een save() staat overal het nieuwe getal', () => {
  /* elke wijziging: het scherm direct erna moet gelijk zijn aan dezelfde stand na een herstart (koude caches), en anders dan ervoor */
  const WIJZIG = {
    'een andere categorie (OVR)': () => { const t = TX.filter((x) => x.date >= '2026-11-24' && x.name === 'Albert Heijn 1521' && x.amount < -30)[0]; OVR[t.id] = 'uiteten'; save(); render(); },
    'een bedrag uit een doel (zetUitDoel)': () => { const t = TX.filter((x) => x.date >= '2026-11-24' && x.name === 'Bol.com' && x.amount < -40 && !uitDoelBedrag(x) && !uitReserveringBedrag(x))[0]; zetUitDoel(t.id, 'iw', 40); },
    'een reservering met een ander bedrag': () => { const r = SET.reserveringen.find((x) => x.id === 'kla'); r.bedrag = (+r.bedrag || 0) + 200; save(); render(); },
  };
  for (const naam in WIJZIG) test(naam, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 390, height: 844 });
    await S.laad(page, '2026-12-24', null);
    /* de vastlegging van het periodebudget staat na de eerste keer vast; die hoort in beide metingen gelijk te zijn */
    const voor = await lees(page);
    await page.evaluate(WIJZIG[naam]);
    const direct = await lees(page);
    await page.evaluate(() => { closeSheet(); go('dash'); boekSchrijf(); });
    await page.reload(); await page.waitForFunction(() => typeof TX !== 'undefined' && TX.length > 0);
    const koud = await lees(page);
    expect(Object.keys(voor).some((k) => voor[k] !== koud[k]), 'de wijziging is nergens te zien, dus de test zegt niets').toBe(true);
    for (const k in koud) { expect(koud[k].length, k + ' is leeg, dus de vergelijking zegt niets').toBeGreaterThan(40); expect(direct[k], k).toBe(koud[k]); }
  });
});

test('3c · een grove tijdmeting, als waarschuwing en niet als poort', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await S.laad(page, '2026-12-24', null);
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  const td = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value;
  const uit = {};
  for (const [k, act] of [['koud go(maand)', () => { _dataGen++; go('maand'); }], ['save()+go(maand)', () => { save(); go('maand'); }]]) {
    const L = []; for (let i = 0; i < 3; i++) { const a = await td(); await page.evaluate(act); L.push(await td() - a); }
    uit[k] = L.sort((a, b) => a - b)[1].toFixed(2) + ' s'; }
  console.log('v554 TaskDuration (mediaan van 3, main was 1,2 tot 1,3 s in dezelfde container): ' + JSON.stringify(uit));
});
