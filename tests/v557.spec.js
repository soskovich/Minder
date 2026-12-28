/* v557 · komende betalingen een keer, en de kaart Reserveren zegt alleen of je het kunt betalen en anders welke overboeking. Stand
 * v557-stand (GECONSTRUEERD). Sabotages: tools/v557-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v557-stand');
const { BET, LEEF, MAIN, RESV } = S;
const kaart = (page) => page.evaluate(() => { go('vooruit'); render(); const L = document.querySelector('#planLagenKaart [data-laag="reserveren"]'), k = L.querySelector('[data-resknop]');
  return { tekst: L.innerText.replace(/\s+/g, ' ').trim(), zin: (L.querySelector('[data-reszin]') || {}).textContent, krap: (L.querySelector('[data-reskrapzin]') || {}).textContent || null, knop: k ? k.textContent : null,
    knoppen: L.querySelectorAll('button').length, chip: L.querySelector('[data-laagstatus]').textContent, gepland: (L.querySelector('[data-resgepland]') || {}).textContent || null, deze: L.querySelector('[data-lagenkpideze]').textContent }; });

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
    expect(r.zin).toBe('Je kunt de 2 betalingen tot 14 jan (€594) betalen.');
    expect(r.krap).toBe('Krap: Betaalrekening −€200 op 12 jan.');
    expect(r.knop).toBe('Zet €200 van Leefgeld naar Betaalrekening vóór 11 jan ›'); expect(r.knoppen).toBe(1); expect(r.chip).toBe('krap');
    for (const x of ['Kast', 'Lamp', '€446', '€148', '% gedekt', 'nodig nu', 'Bekijk je opties', 'achter']) expect(r.tekst).not.toContain(x);
    expect(r.deze).toMatch(/^deze periode €[\d.]+ van €[\d.]+$/);
    /* de dekkingsgraad is niet weg: hij staat in het sheet achter "deze periode" */
    expect(await page.evaluate(() => { openLagenKpi('reserveren'); return document.querySelector('#sheet').textContent; })).toMatch(/Dekking/);
  });

  test('het tekort naar boven op €10', async ({ page }) => {
    await S.boot(page, { over: { [BET]: -203.4, [LEEF]: 300, [MAIN]: 0 } });
    expect((await kaart(page)).knop).toBe('Zet €210 van Leefgeld naar Betaalrekening vóór 11 jan ›');
  });

  test('de bron: eerst een betaalrekening die zelf boven nul blijft, dan Reserveren, dan een doel, en je noodfonds nooit', async ({ page }) => {
    const krap = { [BET]: -200, [LEEF]: 190, [MAIN]: 199 };   // geen rekening draagt EUR 200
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
    expect((await kaart(page)).knop).toBe('Niet te dekken zonder je noodfonds: €200 tekort op 12 jan ›');
  });

  test('een bron die het plan na je salaris nog nodig heeft, telt niet mee', async ({ page }) => {
    const res = S.RES2.concat([{ id: 'v7g', naam: 'Rekening op de salarisdag', bedrag: 250, vervalmaand: '2027-01', dag: 25, intervalM: 0, cat: '' }]);
    await S.boot(page, { res, rek: { v7a: BET, v7b: BET, v7g: LEEF }, over: { [BET]: -200, [LEEF]: 300, [MAIN]: 0 }, saldi: { [RESV]: 0 } });
    const r = await page.evaluate(({ LEEF }) => { const P = betaalPlan(); return { van: P.voorstellen.map((o) => o.van), b: P.betalingen.find((x) => x.res === 'v7g').bronnen.map((x) => [x.acc, x.bedrag]), leef: P.perRek.find((x) => x.acc === LEEF).laagst }; }, { LEEF });
    expect(r.b[0]).toEqual([LEEF, 250]); expect(r.leef).toBe(300);   // tot de dag voor het salaris staat het er nog
    expect(r.van).not.toContain(LEEF);
  });

  test('staat het geld in Reserveren zelf, dan is de betaling gedekt en geen tekort', async ({ page }) => {
    const res = [{ id: 'v7h', naam: 'Advocaat', bedrag: 5000, vervalmaand: '2027-01', dag: 20, intervalM: 0, cat: '' }];
    await S.boot(page, { res, rek: { v7h: BET }, over: { [BET]: 0, [LEEF]: 0, [MAIN]: 0 }, saldi: { [RESV]: 5000 } });
    const r = await page.evaluate(() => { const b = betaalPlan().betalingen[0]; return { som: Math.round(b.bronnen.reduce((a, x) => a + x.bedrag, 0)), laatste: b.bronnen[b.bronnen.length - 1].soort, tekort: b.tekort }; });
    expect(r).toEqual({ som: 5000, laatste: 'reserveren', tekort: 0 });
    expect((await kaart(page)).zin).toBe('Je kunt de betaling op 20 jan (€5.000) betalen.');
  });

  test('niet gedekt: het tekort met de post en de datum, chip achter', async ({ page }) => {
    const res = [{ id: 'v7h', naam: 'Advocaat', bedrag: 5000, vervalmaand: '2027-01', dag: 20, intervalM: 0, cat: '' }];
    await S.boot(page, { res, rek: { v7h: BET }, over: { [BET]: 0, [LEEF]: 0, [MAIN]: 0 }, saldi: { [RESV]: 0 } });
    const t = await page.evaluate(() => betaalPlan().tekort); expect(t).toBeGreaterThan(1000);
    const r = await kaart(page), eur = '€' + Math.round(t).toLocaleString('nl-NL');
    expect(r.zin).toBe(`Je komt ${eur} tekort voor Advocaat op 20 jan.`); expect(r.chip).toBe('achter'); expect(r.knop).toBe(`Niet te dekken zonder je noodfonds: ${eur} tekort op 20 jan ›`);
  });
});

test.describe('T4 · de knop en het plan', () => {
  test('de knop opent het plan met de stap ingevuld en legt niets vast; "Dit is mijn plan" zet hem in Jouw stappen', async ({ page }) => {
    await S.boot(page);
    await kaart(page);
    const r = await page.evaluate(() => { const v0 = JSON.stringify(SET); document.querySelector('[data-resknop]').click(); const a = document.querySelector('[data-bpaanvul]'), R = a.getBoundingClientRect(), sh = document.querySelector('#sheet').getBoundingClientRect();
      const o = { stap: [a.dataset.van, a.dataset.naar, +a.dataset.bedrag, a.dataset.voor], tekst: a.textContent, zicht: R.top >= sh.top && R.bottom <= sh.bottom, vast: !!SET.betaalPlan, gelijk: JSON.stringify(SET) === v0, stappen: document.querySelectorAll('[data-liqstap^="bp:"]').length };
      document.querySelector('[data-bpbevestig]').click(); o.na = [...document.querySelectorAll('[data-liqstap^="bp:aanvul"]')].map((x) => x.textContent); o.weg = !document.querySelector('[data-bpaanvul]') && !!document.querySelector('[data-bpvast]') && !document.querySelector('[data-bpveranderd]');
      o.kop = +document.querySelector('[data-liqvak="0"]').dataset.reklaagst; return o; });
    expect(r.stap).toEqual([LEEF, BET, 200, '2027-01-11']); expect(r.tekst).toContain('Zet €200 van Leefgeld naar Betaalrekening vóór 11 jan'); expect(r.tekst).toContain('Anders staat Betaalrekening op 12 jan op −€200.'); expect(r.zicht).toBe(true);
    expect([r.vast, r.gelijk, r.stappen]).toEqual([false, true, 0]);
    expect(r.na.length).toBe(1); expect(r.na[0]).toContain('vóór 11 jan · €200 Leefgeld → Betaalrekening'); expect(r.weg).toBe(true);
    expect(r.kop).toBe(0);   // met de vastgelegde stap komt Betaalrekening precies op nul
    const k = await kaart(page); expect([k.knop, k.krap, k.chip]).toEqual([null, null, 'op plan']); expect(k.gepland).toBe('Met je plan: €200 van Leefgeld naar Betaalrekening vóór 11 jan.');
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
    expect([r.zin, r.krap, r.knop, r.knoppen, r.chip]).toEqual(['Je kunt de 2 betalingen tot 14 jan (€594) betalen.', null, null, 0, 'op plan']);
    expect(await page.evaluate(() => { document.querySelector('[data-liqmelding]').click(); return !!document.querySelector('#kanIkBetalen'); })).toBe(true);   // de zin blijft de ingang van het sheet
  });
});

for (const [w, h] of [[393, 740], [390, 844], [360, 700]]) test(`pasvorm ${w} × ${h}: Plan en het sheet lopen niet over en geen bedrag breekt`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await S.boot(page);
  const r = await page.evaluate(() => { const breek = (root) => { const uit = [], W = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = W.nextNode())) { const re = /[−+]?€[\d.]*\d/g; let m; while ((m = re.exec(n.nodeValue))) { const q = document.createRange(); q.setStart(n, m.index); q.setEnd(n, m.index + m[0].length);
      if (new Set([...q.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) uit.push(n.nodeValue.slice(0, 60)); } } return uit; };
    const over = (root) => [...root.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > root.getBoundingClientRect().right + 1 && getComputedStyle(e.parentElement).overflow !== 'hidden').map((e) => e.outerHTML.slice(0, 80)).slice(0, 4);
    go('vooruit'); render(); const L = document.querySelector('#planLagenKaart'), nav = document.querySelector('.nav').getBoundingClientRect().top, knop = document.querySelector('[data-resknop]').getBoundingClientRect();
    const o = { p: over(L), pb: breek(L), onder: knop.bottom <= nav, sw: document.documentElement.scrollWidth - innerWidth }; document.querySelector('[data-resknop]').click(); liqVakKies(0); const sh = document.querySelector('#sheet'); o.s = over(sh); o.sb = breek(sh); o.ssw = sh.scrollWidth - sh.clientWidth; return o; });
  expect(r).toEqual({ p: [], pb: [], onder: true, sw: 0, s: [], sb: [], ssw: 0 });
});
