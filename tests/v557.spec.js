/* v557 · komende betalingen een keer, en de kaart Reserveren zegt alleen of je het kunt betalen en anders welke overboeking. Stand
 * v557-stand (GECONSTRUEERD). Sabotages: tools/v557-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v557-stand');
const { BET, LEEF, MAIN, RESV } = S;
const kaart = (page) => page.evaluate(() => { go('vooruit'); render(); const L = document.querySelector('#planLagenKaart [data-laag="reserveren"]'), k = L.querySelector('[data-resknop]');
  return { tekst: L.innerText.replace(/\s+/g, ' ').trim(), zin: L.querySelector('.ls').textContent, rij: (L.querySelector('[data-liqmelding]') || {}).textContent || null, op: k ? k.textContent : null, kop: kiesKrap().map((x) => x.opties[0].tekst),
    /* v567: de knop draagt de keuze van Kiezen; de stap van het betaalplan zelf (zelfde bron als het sheet) */ knop: ((O) => O && O.stap ? bpAanvulTekst(O.stap) + ' ›' : O && O.onmogelijk ? bpNoodTekst(O.onmogelijk) + ' ›' : null)(reserverenOordeel()), krap: [...L.querySelectorAll('[data-reskraprek]')].map((e) => e.textContent)[0] || null,
    knoppen: L.querySelectorAll('button').length, chip: (reserverenOordeel() || {}).stand, gepland: (L.querySelector('[data-resgepland] .w') || {}).textContent || null, deze: L.querySelector('[data-lagenkpideze]').textContent }; });

test.describe('T1 · de laagste stand per betaalrekening', () => {
  test('de kop noemt de krappe rekening met haar datum, alle betaalrekeningen samen staan eronder', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { openKanIkBetalen(); const v = document.querySelector('[data-liqvak="0"]');
      return { kop: v.firstElementChild.textContent, rek: v.querySelector('[data-liqvakrek]').textContent, dag: v.children[2].textContent, samen: v.querySelector('[data-liqvaksamen]').textContent, per: rekLaagstePerRek(liqVooruit({ plan: { betalingen: betaalPlan().betalingen } })).map((x) => [x.acc, x.laagst, x.dag]) }; });
    /* nagerekend: Betaalrekening begint op 737 - 200 = 537; 3 jan inleg 200, 12 jan lease 537: -200 op 12 jan, en daarna gaat er niets meer af */
    expect(r.kop).toBe('Tot 25 jan'); expect(r.rek).toBe('Betaalrekening −€200'); expect(r.dag).toBe('op 12 jan');
    expect(r.samen).toBe('samen €100 op 24 jan');
    const per = Object.fromEntries(r.per.map((x) => [x[0], x[1]])); expect([per[BET], per[LEEF], per[MAIN]]).toEqual([-200, 300, 0]);
  });

  test('de rekeningen tellen elke dag op tot het totaal, met en zonder plan; elke lezer noemt dezelfde stand', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(({ BET }) => { const P = betaalPlan(); let mx = 0; for (const L of [liqVooruit({}), liqVooruit({ plan: { betalingen: P.betalingen } })]) for (const d of L.dagen) mx = Math.max(mx, Math.abs(Object.values(d.per).reduce((a, b) => a + b, 0) - d.betaal));
      openKanIkBetalen(); liqVakKies(0); bpNaToggle(); const sh = document.querySelector('#kanIkBetalen'), v = sh.querySelector('[data-liqvak="0"]'), B = sh.querySelector('[data-liqrekopbouw]');
      return { mx, kop: +v.dataset.reklaagst, stand: +sh.querySelector('[data-bplaag]').dataset.bplaag, standTekst: sh.querySelector('[data-bpkopstand]').textContent, na: +sh.querySelector(`[data-bpnarek="${BET}"] [data-bpnalaagst]`).dataset.bpnalaagst, kaart: reserverenOordeel().krap.laagst,
        opbouw: [...B.querySelectorAll('[data-liqrekrij]')].reduce((a, x) => a + +x.dataset.bedrag, 0), eind: +B.querySelector('[data-liqrekeind]').dataset.bedrag }; }, { BET });
    expect(r.mx).toBeLessThan(0.02);
    expect([r.kop, r.stand, r.na, r.kaart, r.eind]).toEqual([-200, -200, -200, -200, -200]); expect(Math.abs(r.opbouw + 200)).toBeLessThan(0.05);
    expect(r.standTekst).toBe('gedekt, maar Betaalrekening onder nul: −€200 op 12 jan');
  });
});

test('een lege rekening waar niets op gebeurt is nooit de krapste', async ({ page }) => {
  await S.boot(page, { over: { [BET]: 50, [LEEF]: 300, [MAIN]: 20 } });
  const r = await page.evaluate(() => { const X = rekLaagstePerRek(liqVooruit({ plan: { betalingen: betaalPlan().betalingen } })); return { eerste: [X[0].naam, X[0].laagst], stil: X.filter((x) => x.stil).map((x) => x.laagst) }; });
  expect(r.eerste).toEqual(['Salarisrekening', 20]); expect(r.stil).toContain(0);
});

test.describe('T2 · komende betalingen een keer', () => {
  const vier = S.RES2.concat([{ id: 'v7c', naam: 'Tandarts Vogel', bedrag: 60, vervalmaand: '2027-01', dag: 20, intervalM: 0, cat: '' }, { id: 'v7d', naam: 'Stoel (Inrichting woning)', bedrag: 100, vervalmaand: '2027-01', dag: 22, intervalM: 0, cat: '', doel: 'iw' }]);
  test('elke post staat precies een keer in het sheet, ook die zonder rekening; de dekkingszin staat onder de kop', async ({ page }) => {
    await S.boot(page, { vrij: 800, res: vier, rek: { v7a: BET, v7b: BET, v7d: BET }, over: { [BET]: 0, [LEEF]: 300, [MAIN]: 200 }, saldi: { [RESV]: 0 } });
    const r = await page.evaluate(() => { openKanIkBetalen(); bpMeer(); const sh = document.querySelector('#kanIkBetalen'), B = sh.querySelector('[data-betaalplan]');
      const blad = [...sh.querySelectorAll('*')].filter((e) => !e.children.length).map((e) => e.textContent.trim());
      return { namen: resLijst().map((v) => [v.id, blad.filter((t) => t === v.naam).length, B.querySelectorAll(`[data-bprij][data-res="${v.id}"]`).length]), oud: /Reserveringen die eraan komen/i.test(sh.textContent), vraag: B.querySelector('[data-res="v7c"] [data-bpvraag]').textContent,
        kop: B.firstElementChild.textContent, tweede: B.children[1].textContent, zinnen: (sh.textContent.match(/In Reserveren staat/g) || []).length }; });
    expect(r.namen).toEqual([['v7a', 1, 1], ['v7b', 1, 1], ['v7c', 1, 1], ['v7d', 1, 1]]);
    expect(r.oud).toBe(false); expect(r.vraag).toBe('rekening kiezen ›');
    expect(r.kop).toBe('Komende betalingen · 4 · €754'); expect(r.tweede).toBe('In Reserveren staat €0; de rest (€754) dekt je plan hieronder.'); expect(r.zinnen).toBe(1);
  });

  test('een post ver na je salaris staat er ook in, zonder bron en zonder tekort, en telt niet in het oordeel', async ({ page }) => {
    const laat = S.RES2.concat([{ id: 'v7e', naam: 'Eerste erna', bedrag: 50, vervalmaand: '2027-01', dag: 27, intervalM: 0, cat: '' }, { id: 'v7f', naam: 'Tweede erna', bedrag: 5000, vervalmaand: '2027-01', dag: 29, intervalM: 0, cat: '' }]);
    await S.boot(page, { res: laat, rek: { v7a: BET, v7b: BET, v7e: LEEF, v7f: BET }, over: { [BET]: 0, [LEEF]: 300, [MAIN]: 0 } });
    const r = await page.evaluate(() => { const P = betaalPlan(), O = reserverenOordeel(); openKanIkBetalen(); return { n: document.querySelectorAll('[data-bprij]').length, later: P.betalingen.map((b) => !!b.later), kort: [...document.querySelectorAll('[data-bpkort]')].pop().textContent, tekort: P.tekort, o: [O.stand, O.n, O.som] }; });
    expect(r).toEqual({ n: 4, later: [false, false, false, true], kort: 'na je salaris', tekort: 0, o: ['op plan', 2, 594] });
  });

  test('zonder komende betalingen geen zin en geen lijst', async ({ page }) => {
    await S.boot(page, { res: [], rek: {} });
    const r = await page.evaluate(() => { openKanIkBetalen(); const t = document.querySelector('#kanIkBetalen').textContent; go('vooruit'); render(); return { zin: /In Reserveren staat/.test(t), lijst: /Komende betalingen/.test(t), kaart: !!document.querySelector('[data-liqmelding]') }; });
    expect(r).toEqual({ zin: false, lijst: false, kaart: false });
  });
});

test.describe('T3 · de kaart Reserveren op Plan', () => {
  test('gedekt maar een rekening onder nul: de rekening, het bedrag en de overboeking; geen opsomming en geen dekkingsgraad', async ({ page }) => {
    await S.boot(page);
    const r = await kaart(page);
    expect(r.zin).toBe('Betaalrekening komt €200 tekort'); expect(r.rij).toBe('2 betalingen tot 14 jan€594');
    expect(r.krap).toBe('Betaalrekening op 12 jan−€200'); expect(r.op).toBe('Vul €200 aan van Leefgeld'); expect([r.op]).toEqual(r.kop);
    expect(r.knop).toBe('Zet €200 van Leefgeld naar Betaalrekening vóór 11 jan ›'); expect(r.knoppen).toBe(1); expect(r.chip).toBe('achter');   /* v567 ronde 3: een rekening onder nul is achter, zoals een tekort */
    for (const x of ['Kast', 'Lamp', '€446', '€148', '% gedekt', 'nodig nu', 'Bekijk je opties', 'achter']) expect(r.tekst).not.toContain(x);
    expect(r.deze).toMatch(/^Deze periodeNetto €[\d.]+ ingelegd(€[\d.]+ gepland)?$/);
    /* de dekkingsgraad is niet weg: hij staat in het sheet achter "deze periode" */
    expect(await page.evaluate(() => { openLagenKpi('reserveren'); return document.querySelector('#sheet').textContent; })).toMatch(/Dekking/);
  });

  test('het tekort naar boven op €10', async ({ page }) => {
    await S.boot(page, { over: { [BET]: -203.4, [LEEF]: 300, [MAIN]: 0 } });
    expect((await kaart(page)).knop).toBe('Zet €210 van Leefgeld naar Betaalrekening vóór 11 jan ›');
  });

  test('de bronnen op volgorde: je andere betaalrekeningen, dan Reserveren, dan een doel, en je noodfonds pas als laatste (ronde 2: samen)', async ({ page }) => {
    const krap = { [BET]: -200, [LEEF]: 0, [MAIN]: 0 };   // de andere rekeningen hebben alles zelf nodig
    await S.boot(page, { over: krap, saldi: { [RESV]: 3000 } });
    expect((await kaart(page)).knop).toMatch(/^Zet €200 van Space ··3333 naar Betaalrekening vóór 11 jan ›$/);
    await S.boot(page, { over: krap, saldi: { [RESV]: 0 }, vrij: 900 });   // 900 vrij in het doel, min 594 voor de betalingen
    await page.evaluate(() => { const a = liqSpaarDoelRek(); SET.manualBal[a] = Math.round((accBalance(a) - spaarPlanAansl().vrij) * 100) / 100; save(); runMemoVergeten(); });
    expect(await page.evaluate(() => Math.round(spaarPlanAansl().vrij))).toBe(0);
    expect((await kaart(page)).knop).toMatch(/^Zet €200 van Inrichting woning \(.+\) naar Betaalrekening vóór 11 jan ›$/);
    await S.boot(page, { over: krap, saldi: { [RESV]: 0 }, vrij: 600 });
    await page.evaluate(() => { const a = liqSpaarDoelRek(); SET.manualBal[a] = Math.round((accBalance(a) - spaarPlanAansl().vrij) * 100) / 100; for (const g of SET.goals) if (g.id !== 'iw') g.gespaard = 0; save(); runMemoVergeten();
      SET.manualBal[a] = Math.round((accBalance(a) - spaarPlanAansl().vrij) * 100) / 100; save(); runMemoVergeten(); });
    expect(await page.evaluate(() => planMap()[PLAN_NF].gespaard)).toBeGreaterThan(200);   // het noodfonds zou het kunnen dragen
    /* 600 vrij in het doel, 594 daarvan voor de betalingen: EUR 6 over, dus 194 uit je noodfonds */
    expect((await kaart(page)).knop).toBe('Niet te dekken zonder je noodfonds: €194 uit je noodfonds ›');
  });

  test('een bron die het plan na je salaris nog nodig heeft, telt niet mee', async ({ page }) => {
    const res = S.RES2.concat([{ id: 'v7g', naam: 'Rekening op de salarisdag', bedrag: 250, vervalmaand: '2027-01', dag: 25, intervalM: 0, cat: '' }]);
    await S.boot(page, { res, rek: { v7a: BET, v7b: BET, v7g: LEEF }, over: { [BET]: -200, [LEEF]: 300, [MAIN]: 0 }, saldi: { [RESV]: 0 } });
    const r = await page.evaluate(({ LEEF }) => { const P = betaalPlan(); return { van: P.voorstellen.map((o) => [o.van, o.bedrag]), b: P.betalingen.find((x) => x.res === 'v7g').bronnen.map((x) => [x.acc, x.bedrag]), leef: P.perRek.find((x) => x.acc === LEEF).laagst }; }, { LEEF });
    expect(r.b[0]).toEqual([LEEF, 250]); expect(r.leef).toBe(300);   // tot de dag voor het salaris staat het er nog
    /* ronde 2: van de 300 op Leefgeld is 250 nodig voor de post op je salarisdag, dus Leefgeld geeft precies 50 en de rest komt van een andere bron */
    expect(r.van[0]).toEqual([LEEF, 50]); expect(r.van.slice(1).reduce((a, x) => a + x[1], 0)).toBe(150);
  });

  test('staat het geld in Reserveren zelf, dan is de betaling gedekt en geen tekort', async ({ page }) => {
    const res = [{ id: 'v7h', naam: 'Advocaat', bedrag: 5000, vervalmaand: '2027-01', dag: 20, intervalM: 0, cat: '' }];
    await S.boot(page, { res, rek: { v7h: BET }, over: { [BET]: 0, [LEEF]: 0, [MAIN]: 0 }, saldi: { [RESV]: 5000 } });
    const r = await page.evaluate(() => { const b = betaalPlan().betalingen[0]; return { som: Math.round(b.bronnen.reduce((a, x) => a + x.bedrag, 0)), laatste: b.bronnen[b.bronnen.length - 1].soort, tekort: b.tekort }; });
    expect(r).toEqual({ som: 5000, laatste: 'reserveren', tekort: 0 });
    expect((await kaart(page)).zin).toBe('1 betaling op 20 jan is gedekt');
  });

  test('niet gedekt: het tekort met de post en de datum, chip achter', async ({ page }) => {
    const res = [{ id: 'v7h', naam: 'Advocaat', bedrag: 5000, vervalmaand: '2027-01', dag: 20, intervalM: 0, cat: '' }];
    await S.boot(page, { res, rek: { v7h: BET }, over: { [BET]: 0, [LEEF]: 0, [MAIN]: 0 }, saldi: { [RESV]: 0 } });
    const t = await page.evaluate(() => betaalPlan().tekort); expect(t).toBeGreaterThan(1000);
    const r = await kaart(page), eur = '€' + Math.round(t).toLocaleString('nl-NL');
    expect(r.zin).toBe(`${eur} tekort voor Advocaat op 20 jan`); expect(r.chip).toBe('achter'); 
    /* ronde 2: het vrije deel van het doel (EUR 600) gaat eraf, de rest moet uit je noodfonds */
    const nood = await page.evaluate(() => betaalPlan().onmogelijk[0].nood); expect(Math.round((t - nood) * 100) / 100).toBe(600); expect(r.knop).toBe(`Niet te dekken zonder je noodfonds: €${Math.round(nood).toLocaleString('nl-NL')} uit je noodfonds ›`);
  });
});

test.describe('T4 · de knop en het plan', () => {
  test('de knop opent het plan met de stap ingevuld en legt niets vast; "Dit is mijn plan" zet hem in Jouw stappen', async ({ page }) => {
    await S.boot(page);
    await kaart(page);
    const r = await page.evaluate(() => { const v0 = JSON.stringify(SET); openBetaalStap(); const a = document.querySelector('[data-bpaanvul]'), R = a.getBoundingClientRect(), sh = document.querySelector('#sheet').getBoundingClientRect();
      const o = { stap: [a.dataset.van, a.dataset.naar, +a.dataset.bedrag, a.dataset.voor], tekst: a.textContent, zicht: R.top >= sh.top && R.bottom <= sh.bottom, vast: !!SET.betaalPlan, gelijk: JSON.stringify(SET) === v0, stappen: document.querySelectorAll('[data-liqstap^="bp:"]').length };
      document.querySelector('[data-bpbevestig]').click(); o.na = [...document.querySelectorAll('[data-liqstap^="bp:aanvul"]')].map((x) => x.textContent); o.weg = !document.querySelector('[data-bpaanvul]') && !!document.querySelector('[data-bpvast]') && !document.querySelector('[data-bpveranderd]');
      o.kop = +document.querySelector('[data-liqvak="0"]').dataset.reklaagst; return o; });
    expect(r.stap).toEqual([LEEF, BET, 200, '2027-01-11']); expect(r.tekst).toContain('Zet €200 van Leefgeld naar Betaalrekening vóór 11 jan'); expect(r.tekst).toContain('Anders staat Betaalrekening op 12 jan op −€200.'); expect(r.zicht).toBe(true);
    expect([r.vast, r.gelijk, r.stappen]).toEqual([false, true, 0]);
    expect(r.na.length).toBe(1); expect(r.na[0]).toContain('vóór 11 jan · €200 Leefgeld → Betaalrekening'); expect(r.weg).toBe(true);
    expect(r.kop).toBe(0);   // met de vastgelegde stap komt Betaalrekening precies op nul
    const k = await kaart(page); expect([k.knop, k.krap, k.chip]).toEqual([null, null, 'op plan']); expect(k.gepland).toBe('€200 van Leefgeld naar Betaalrekening vóór 11 jan');
  });

  test('een dag vooraf een melding met wat er anders gebeurt; na de overboeking is de stap klaar en telt hij niet dubbel', async ({ page }) => {
    await S.boot(page);
    await page.evaluate(() => bpBevestig());
    expect(await page.evaluate(() => bpMeldingen().filter((x) => x.k.includes('aanvul')).length)).toBe(0);   // 22 dec: nog lang niet
    const r = await page.evaluate(({ BET, LEEF }) => { const o = SET.betaalPlan.plan.overboekingen.find((x) => x.aanvul); o.voor = '2026-12-23'; save(); runMemoVergeten();
      const m = bpMeldingen().find((x) => x.k.includes('aanvul')), u = { naam: m.naam, sub: m.sub };
      const add = (acc, a) => { const t = { id: 'v557ov' + acc.slice(-4), date: '2026-12-22', amount: a, acc, name: 'Eigen rekening', desc: 'Overboeking eigen rekening', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'intern'; TX.push(t); };
      add(LEEF, -200); add(BET, 200); SET.manualBal[LEEF] = accBalance(LEEF) - 200; SET.manualBal[BET] = accBalance(BET) + 200; save(); runMemoVergeten();
      const P = betaalPlan(); u.stand = P.vastA.map((x) => x.stand); u.laag = [P.perRek.find((x) => x.acc === BET).laagst, P.openA.length]; u.meld = bpMeldingen().filter((x) => x.k.includes('aanvul')).length; u.nieuw = P.voorstellen.length; return u; }, { BET, LEEF });
    expect(r.naam).toBe('Morgen: €200 van Leefgeld naar Betaalrekening'); expect(r.sub).toBe('Anders staat Betaalrekening op 12 jan op −€200.');
    expect(r.stand).toEqual(['klaar']); expect(r.laag).toEqual([0, 0]);   // -200 + 200; telde de stap nog eens mee, dan stond er 200
    expect(r.meld).toBe(0); expect(r.nieuw).toBe(0);
  });
});

test.describe('T5 · zonder tekort', () => {
  test('alleen de zin, zonder knop, chip op plan', async ({ page }) => {
    await S.boot(page, { over: { [BET]: 50, [LEEF]: 300, [MAIN]: 20 } });
    const r = await kaart(page);
    expect([r.zin, r.krap, r.knop, r.knoppen, r.chip]).toEqual(['2 betalingen tot 14 jan zijn gedekt', null, null, 0, 'op plan']);
    expect(await page.evaluate(() => { document.querySelector('[data-liqmelding]').click(); return !!document.querySelector('#kanIkBetalen'); })).toBe(true);   // de zin blijft de ingang van het sheet
  });
});

/* ===== ronde 2 ===== */
/* geen vrij spaargeld en geen ander doel: alleen de rekeningen en het doel van de betalingen blijven over */
const zonderSpaar = (page) => page.evaluate(() => { const a = liqSpaarDoelRek(); for (let i = 0; i < 2; i++) { SET.manualBal[a] = Math.round((accBalance(a) - spaarPlanAansl().vrij) * 100) / 100; save(); runMemoVergeten(); } return Math.round(spaarPlanAansl().vrij * 100) / 100; });

test.describe('T6 · aanvullen uit meer bronnen', () => {
  test('€330 tekort, €200 en €170 vrij: de knop noemt beide bronnen, geen noodfonds; het sheet en Jouw stappen een overboeking per bron', async ({ page }) => {
    await S.boot(page, { over: { [BET]: -330, [LEEF]: 200, [MAIN]: 170 } });
    const r = await kaart(page);
    expect(r.krap).toBe('Betaalrekening op 12 jan−€330'); expect(r.op).toBe('Vul €330 aan: €200 van Leefgeld en €130 van Salarisrekening');
    expect(r.knop).toBe('Vul Betaalrekening aan met €330 vóór 11 jan: €200 van Leefgeld, €130 van Salarisrekening ›'); expect(r.tekst).not.toContain('noodfonds');
    const s = await page.evaluate(() => { openBetaalStap(); const A = [...document.querySelectorAll('[data-bpaanvul]')], o = { n: A.length, tekst: A[0].textContent, nood: !!document.querySelector('[data-bponmogelijk]') };
      document.querySelector('[data-bpbevestig]').click(); o.stap = [...document.querySelectorAll('[data-liqstap^="bp:aanvul"]')].map((x) => (x.textContent.match(/€[\d.]+ [^→]+→ Betaalrekening/) || [])[0]); o.kop = +document.querySelector('[data-liqvak="0"]').dataset.reklaagst; return o; });
    expect([s.n, s.nood]).toEqual([1, false]); expect(s.tekst).toContain('€200 van Leefgeld, €130 van Salarisrekening');
    expect(s.stap).toEqual(['€200 Leefgeld → Betaalrekening', '€130 Salarisrekening → Betaalrekening']); expect(s.kop).toBe(0);
    const k = await kaart(page); expect([k.chip, k.knop]).toEqual(['op plan', null]); expect(k.gepland).toBe('Betaalrekening aangevuld met €330 vóór 11 jan (€200 van Leefgeld, €130 van Salarisrekening)');
  });

  test('de vaste volgorde: betaalrekeningen, dan vrij spaargeld', async ({ page }) => {
    await S.boot(page, { over: { [BET]: -330, [LEEF]: 170, [MAIN]: 50 }, saldi: { [RESV]: 0 } });
    expect((await kaart(page)).knop).toBe('Vul Betaalrekening aan met €330 vóór 11 jan: €170 van Leefgeld, €50 van Salarisrekening, €110 van Buffer Rust ›');
  });

  test('geld in Reserveren dat het plan niet gebruikt telt mee voordat je noodfonds in beeld komt', async ({ page }) => {
    /* het doel betaalt de twee posten (594), dus de 594 in Reserveren is vrij: 330 daarvan vult aan */
    await S.boot(page, { over: { [BET]: -330, [LEEF]: 0, [MAIN]: 0 }, saldi: { [RESV]: 594 }, vrij: 594 });
    expect(await zonderSpaar(page)).toBe(0);
    expect((await kaart(page)).knop).toBe('Zet €330 van Space ··3333 naar Betaalrekening vóór 11 jan ›');
  });
});

test.describe('T7 · pas zonder genoeg andere bronnen je noodfonds', () => {
  test('€330 tekort, €100 in de andere bronnen samen: €230 uit je noodfonds', async ({ page }) => {
    await S.boot(page, { over: { [BET]: -330, [LEEF]: 60, [MAIN]: 40 }, saldi: { [RESV]: 0 }, vrij: 594 });
    expect(await zonderSpaar(page)).toBe(0);
    const r = await kaart(page); expect(r.knop).toBe('Niet te dekken zonder je noodfonds: €230 uit je noodfonds ›');
    const s = await page.evaluate(() => { openBetaalStap(); const e = document.querySelector('[data-bponmogelijk]'); return [e.textContent, document.querySelectorAll('[data-bpaanvul]').length]; });
    expect(s[0]).toContain('Betaalrekening komt €330 tekort op 12 jan. Zonder je noodfonds is er €60 van Leefgeld, €40 van Salarisrekening.'); expect(s[1]).toBe(0);
  });
});

test.describe('T8 · Reserveren is een bron', () => {
  const post = (x) => [Object.assign({ id: 'v7n', naam: 'Notaris', bedrag: 1500, vervalmaand: '2027-01', dag: 4, intervalM: 0, cat: '' }, x || {})];
  const nul = { [BET]: 0, [LEEF]: 0, [MAIN]: 0 };
  for (const [naam, x] of [['een post zonder rekening', {}], ['een post uit het salaris, voor dat salaris binnen is', { uitSalaris: true }]]) test(naam + ': genoeg in Reserveren, dan kun je hem betalen', async ({ page }) => {
    await S.boot(page, { res: post(x), rek: {}, over: nul, saldi: { [RESV]: 5000 } });
    const b = await page.evaluate(() => { const b = betaalPlan().betalingen[0]; return [b.afschrijf, b.tekort, b.bronnen.some((y) => y.soort === 'reserveren'), b.bronnen.some((y) => y.soort === 'salaris')]; });
    expect(b).toEqual([null, 0, true, false]);
    const r = await kaart(page); expect(r.zin).toBe('1 betaling op 4 jan is gedekt'); expect(r.knop).toBe(null);
  });

  test('ook als Reserveren als spaarrekening telt en er het meeste op staat; het geld telt een keer', async ({ page }) => {
    await S.boot(page, { res: post(), rek: {}, over: nul, saldi: { [RESV]: 5000 } });
    const r = await page.evaluate(({ RESV }) => { SET.savingsAcc = Object.assign({}, SET.savingsAcc, { [RESV]: true }); save(); buildAccMeta(); runMemoVergeten(); const b = betaalPlan().betalingen[0];
      return [liqSpaarDoelRek() === RESV, b.tekort, Math.round(b.bronnen.reduce((a, x) => a + x.bedrag, 0)), b.bronnen.filter((x) => x.soort === 'reserveren').length]; }, { RESV });
    expect(r).toEqual([false, 0, 1500, 1]);
  });

  test('een nieuw saldo op Reserveren werkt meteen door op de kaart (de vorm van v547-export)', async ({ page }) => {
    await S.boot(page, { res: post(), rek: {}, over: nul, saldi: { [RESV]: 0 } });
    const r = await page.evaluate(({ RESV }) => { go('vooruit'); render(); const z = () => document.querySelector('[data-laag="reserveren"] .ls').textContent, t0 = z(); delete SET.manualBal[RESV]; save(); render();
      ACCMETA[RESV].balance = 3000; runMemoVergeten(); render(); return [t0, z()]; }, { RESV });
    expect(r[0]).toMatch(/^€[\d.]+ tekort voor Notaris op 4 jan$/); expect(r[1]).toBe('1 betaling op 4 jan is gedekt');
  });
});

test.describe('T9 · een stand, overal', () => {
  /* de tweede stand heeft een betaling die niet gedekt is: de oude eigen som van de pop-up (uitDag) kende je komende betalingen niet en zei daar niets */
  const los = [{ id: 'v7h', naam: 'Notaris', bedrag: 5000, vervalmaand: '2027-01', dag: 20, intervalM: 0, cat: '' }];
  for (const [naam, o] of [['krap door je vaste lasten', {}], ['krap door een komende betaling', { res: los, rek: { v7h: BET }, over: { [BET]: 0, [LEEF]: 0, [MAIN]: 0 }, saldi: { [RESV]: 0 } }]]) test(naam + ': de krap-pop-up, de kop van het sheet en de kaart noemen dezelfde rekening, hetzelfde bedrag en dezelfde dag; rekLaagstePerRek() ook buiten een tekenronde', async ({ page }) => {
    await S.boot(page, o);
    const r = await page.evaluate(({ BET, LEEF, MAIN }) => {
      SET.salVerdeling = Object.assign({}, SET.salVerdeling, { op: '2026-12-21', ym: '2026-12', salYM: '2026-12', start: '2026-12-21', eind: '2027-01-24', opzij: 0, reserveringen: 0, rek: { [BET]: 0, [LEEF]: 0, [MAIN]: 0 } }); save(); runMemoVergeten(); render();
      const kort = (X) => X.map((x) => [x.acc, x.laagst, x.dag, x.nul]), buiten = kort(rekLaagstePerRek()); rekenIn(); let binnen; try { binnen = kort(rekLaagstePerRek()); rekLaagstePerRek(); } finally { rekenUit(); }
      openKrapPopup(); const p = document.querySelector('#salTekort [data-saltekortrij][data-nodig]'), pop = [p.dataset.saltekortrij, +p.dataset.nodig, p.dataset.krapdag, p.textContent]; closeSheet();
      go('vooruit'); render(); const O = reserverenOordeel().krap, kaart = [O.acc, Math.round(-O.laagst), O.dag, (document.querySelector('[data-reskraprek]') || {}).textContent];
      openKanIkBetalen(); const v = document.querySelector('[data-liqvak="0"]'), kop = [v.dataset.rek, Math.round(-v.dataset.reklaagst), v.dataset.rekdag]; return { buiten, binnen, pop, kaart, kop, n: salTekortData().length }; }, { BET, LEEF, MAIN });
    expect(r.buiten.length).toBeGreaterThan(2); expect(r.binnen).toEqual(r.buiten); expect(r.buiten[0][0]).toBe(BET);
    if (!o.res) expect(r.buiten[0].slice(1)).toEqual([-200, '2027-01-12', '2027-01-12']); else { expect(r.buiten[0][1]).toBeLessThan(-1000); expect(r.buiten[0][3]).toBe('2027-01-20'); }
    expect(r.pop.slice(0, 3)).toEqual([BET, Math.round(-r.buiten[0][1]), r.buiten[0][2]]); expect(r.kaart.slice(0, 3)).toEqual(r.pop.slice(0, 3)); expect(r.kop).toEqual(r.pop.slice(0, 3)); expect(r.n).toBe(1);
    if (!o.res) { expect(r.pop[3]).toContain('Betaalrekening · tekort €200 op 12 jan'); expect(r.pop[3]).toContain('kan uit €200 van Leefgeld'); expect(r.kaart[3]).toBe('Betaalrekening op 12 jan−€200'); }
  });

  test('de rij "Volgens je betaalplan" in de opbouw van een vak is het geld uit Reserveren en spaargeld voor je betalingen, precies een keer (v548-export)', async ({ page }) => {
    const res = [{ id: 'v7h', naam: 'Notaris', bedrag: 1500, vervalmaand: '2027-01', dag: 20, intervalM: 0, cat: '' }];
    await S.boot(page, { res, rek: { v7h: BET }, over: { [BET]: 0, [LEEF]: 0, [MAIN]: 0 }, saldi: { [RESV]: 42 } });
    const r = await page.evaluate(() => { openKanIkBetalen(); liqVakKies(0); const g = (k) => { const e = document.querySelector(`[data-liqopbouwrij="${k}"]`); return e ? +e.dataset.bedrag : null; };
      const P = betaalPlan(), b = rekBetaal(), rijen = [...document.querySelectorAll('[data-liqopbouwrij]')].reduce((a, x) => a + +x.dataset.bedrag, 0);
      return { plan: g('plan'), res: g('reservering'), bron: P.betalingen[0].bronnen.filter((x) => !b.includes(x.acc)).reduce((a, x) => a + x.bedrag, 0), resv: P.betalingen[0].bronnen.filter((x) => x.soort === 'reserveren').map((x) => x.bedrag), som: Math.round((rijen - +document.querySelector('[data-liqopbouweind]').dataset.bedrag) * 100) / 100 }; });
    expect(r.res).toBe(-1500); expect(r.resv).toEqual([42]); expect(r.plan).toBeCloseTo(r.bron, 2); expect(r.som).toBe(0);
  });
});

test.describe('Plan past op 390 × 844', () => {
  for (const [naam, o] of [['een bron', {}], ['drie bronnen', { over: { [BET]: -330, [LEEF]: 170, [MAIN]: 50 }, saldi: { [RESV]: 0 } }], ['noodfonds', { over: { [BET]: -9330, [LEEF]: 60, [MAIN]: 40 } }]]) test(naam, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await S.boot(page, o); const k = await kaart(page); expect(k.knop).not.toBe(null);
    const r = await page.evaluate(() => ({ s: document.documentElement.scrollHeight, onder: document.querySelector('[data-planvoet]').getBoundingClientRect().bottom, nav: document.querySelector('.nav').getBoundingClientRect().top }));
    expect(r.s).toBeLessThanOrEqual(844); expect(r.onder).toBeLessThanOrEqual(r.nav);
  });
});

for (const [w, h] of [[393, 740], [390, 844], [360, 700]]) test(`pasvorm ${w} × ${h}: Plan en het sheet lopen niet over en geen bedrag breekt`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await S.boot(page);
  const r = await page.evaluate(() => { const breek = (root) => { const uit = [], W = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = W.nextNode())) { const re = /[−+]?€[\d.]*\d/g; let m; while ((m = re.exec(n.nodeValue))) { const q = document.createRange(); q.setStart(n, m.index); q.setEnd(n, m.index + m[0].length);
      if (new Set([...q.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) uit.push(n.nodeValue.slice(0, 60)); } } return uit; };
    const over = (root) => [...root.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > root.getBoundingClientRect().right + 1 && getComputedStyle(e.parentElement).overflow !== 'hidden').map((e) => e.outerHTML.slice(0, 80)).slice(0, 4);
    go('vooruit'); render(); planLaagKlap('reserveren'); const L = document.querySelector('#planLagenKaart'), nav = document.querySelector('.nav').getBoundingClientRect().top, knop = document.querySelector('[data-resknop]').getBoundingClientRect();
    const o = { p: over(L), pb: breek(L), onder: knop.bottom <= nav, sw: document.documentElement.scrollWidth - innerWidth }; openBetaalStap(); liqVakKies(0); const sh = document.querySelector('#sheet'); o.s = over(sh); o.sb = breek(sh); o.ssw = sh.scrollWidth - sh.clientWidth; return o; });
  expect(r).toEqual({ p: [], pb: [], onder: true, sw: 0, s: [], sb: [], ssw: 0 });
});
