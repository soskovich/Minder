/* v560: ELK GETAL TELT UIT EN ZEGT WAAR HET VANDAAN KOMT. Stand: tests/v560-stand.js (GECONSTRUEERD, verzonnen namen en bedragen). Sabotages:
   tools/v560-sab.json. De verwachting komt uit de bedragen van de fixture en de boekingen, niet uit de functie die het scherm tekent. */
const { test, expect } = require('./klok');
const S = require('./v560-stand');
const LANG = 'Verzekeringsmaatschappij Voorbeeld Nederland', D = '2026-12-29', plat = (t) => String(t || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const tekst = (page, q) => page.evaluate((q) => { const e = document.querySelector(q); return e && e.innerText; }, q);
const uitgegeven = (page, open) => page.evaluate((open) => { eruitZetOpen(!!open); go('ins'); renderIns(); const e = document.getElementById('insEruit'), b = e.querySelector('[data-eruitbrug]');
  return { t: e.innerText, totaal: allesEruitGing().totaal, brug: b && b.innerText, som: b && +b.dataset.eruitbrug, delen: [...e.querySelectorAll('[data-eruitbrugdeel]')].map((x) => [x.dataset.eruitbrugdeel, +x.dataset.bedrag]) }; }, open);

test.describe('T1 · a: het totaal van Uitgegeven telt uit', () => {
  for (const open of [false, true]) test(`de brug noemt elk deel dat niet nul is en telt op tot het totaal (${open ? 'open' : 'dicht'})`, async ({ page }) => {
    await S.boot(page, D, { brug: true }); const r = await uitgegeven(page, open);
    expect(r.delen.map((x) => x[0]).sort()).toEqual(['doel', 'eenmalig', 'inkomen', 'reservering']);
    expect(Object.fromEntries(r.delen)).toMatchObject({ eenmalig: 117, reservering: 80, doel: 200 });
    expect(r.delen.reduce((a, x) => a + x[1], 0)).toBe(r.totaal); expect(r.som).toBe(r.totaal);
    const ink = Object.fromEntries(r.delen).inkomen; expect(ink).toBeGreaterThan(0);
    expect(plat(r.brug)).toBe(`€${r.totaal} = €${ink} uit inkomen + €117 eenmalig (Koerier Voorbeeld) + €80 uit een reservering (Gemeente Voorbeeld) + €200 uit doel Verbouwing`);
  });
  test('elk deel opent de boekingen die samen dat bedrag zijn', async ({ page }) => {
    await S.boot(page, D, { brug: true }); await uitgegeven(page, false);
    const r = await page.evaluate(() => [...document.querySelectorAll('#insEruit [data-eruitbrugdeel]')].map((e) => { const uit = { k: e.dataset.eruitbrugdeel, b: +e.dataset.bedrag }; e.click(); const s = document.getElementById('insEruitSheet'); uit.kop = +s.dataset.eruitsheetsom; uit.t = s.innerText;
      const E = allesEruitGing(); uit.som = Math.round(eruitSoortTx(E, uit.k).filter((x) => !e.dataset.doel || x.doel === e.dataset.doel).reduce((a, x) => a + x.bedrag, 0)); closeSheet(); return uit; }));
    expect(r.length).toBe(4); for (const x of r) { expect(x.kop, x.k).toBe(x.b); expect(x.som, x.k).toBe(x.b); }
    const t = Object.fromEntries(r.map((x) => [x.k, plat(x.t)])); expect(t.eenmalig).toContain('Koerier Voorbeeld'); expect(t.reservering).toContain('Gemeente Voorbeeld'); expect(t.doel).toContain('Keuken Voorbeeld'); expect(t.inkomen).toContain('Boodschappen'); expect(t.inkomen).not.toContain('Koerier');
  });
  test('is alles uit inkomen, dan staat er geen brug', async ({ page }) => { await S.boot(page, D); const r = await uitgegeven(page, false); expect(r.totaal).toBeGreaterThan(0); expect(r.brug).toBeNull(); });
});

test.describe('T2 · b en c: een afgerond doel houdt zijn naam, en een opname is geen negatieve storting', () => {
  const plan = (page) => page.evaluate(() => { go('vooruit'); renderVooruit(); const s = [...document.querySelectorAll('#s-vooruit .ln,#s-vooruit .lb,#s-vooruit .ls,#s-vooruit .lrij .n,#s-vooruit .lrij .w')].map((e) => e.innerText || e.textContent).join(' '); openLaagDoelen(); const d = document.getElementById('sheet').innerText; openGripLagen(); const g = document.querySelector('#gripLagenSheet [data-lagenrij="doelen"]').innerText; closeSheet(); return { s, d, g }; });
  for (const o of [{ weg: true }, {}]) test(o.weg ? 'verwijderd in deze periode' : 'op, maar niet verwijderd', async ({ page }) => {
    await S.boot(page, D, Object.assign({ doel: true }, o)); const r = await plan(page), s = plat(r.s);
    expect(s).toContain('Verbouwing is afgerond'); expect(s).toContain('Besteed uit Verbouwing €350deze periode'); for (const t of [s, plat(r.d), plat(r.g)]) { expect(t).not.toContain('Nog geen doelen'); expect(t).not.toContain('je doel €'); expect(t).not.toMatch(/[-−]€\d+ van €/); }
    expect(s, '366 eruit, 350 besteed').toContain('€16 opgenomengeen storting gepland'); expect(plat(r.g)).toContain('€16 opgenomen · geen storting gepland'); expect(plat(r.g)).toContain('besteed uit Verbouwing €350'); expect(s).not.toContain('storting achter');
    if (o.weg) { expect(s).not.toContain('Vrij in je doelen'); expect(plat(r.d)).toContain('Verbouwing · afgerond besteed uit dit doel €350 deze periode'); }
  });
  test('de tik toont de betalingen uit het doel', async ({ page }) => {
    await S.boot(page, D, { doel: true, weg: true }); const r = await page.evaluate(() => { go('vooruit'); planLaagKlap('doelen'); document.querySelector('#s-vooruit [data-lagenbesteed="gv560"]').click(); const e = document.getElementById('doelBesteedSheet'); return { t: e.innerText, som: +e.dataset.som, n: e.querySelectorAll('[data-doelbesteedrij]').length, sub: SET.doelArchief.gv560 }; });
    expect(r.n).toBe(2); expect(r.som).toBe(350); expect(plat(r.t)).toContain('Besteed uit Verbouwing'); expect(plat(r.t)).toContain('Verf Voorbeeld'); expect(r.sub).toMatchObject({ naam: 'Verbouwing', op: D });
  });
  test('verdwenen voor v560: de naam uit je verplaatsingen, en anders "een verwijderd doel"', async ({ page }) => {
    await S.boot(page, D, { doel: true, kwijt: true }); expect(plat((await plan(page)).s)).toContain('Een verwijderd doel is afgerond');
    await page.evaluate(() => { SET.planVerplaatsLog = [{ van: 'gv560', naar: PLAN_NF, vanNaam: 'Verbouwing', naarNaam: 'Noodfonds', op: '2026-12-20', bedrag: 10 }]; }); await S.vers(page); expect(plat((await plan(page)).s)).toContain('Verbouwing is afgerond');
  });
  test('een doel dat je verwijdert zonder er iets uit te betalen is niet afgerond: "Nog geen doelen"', async ({ page }) => {
    await S.boot(page, D); await page.evaluate(() => { SET.goals = [{ id: 'leeg', naam: 'Reis', doel: 500, gespaard: 0, streefdatum: '2027-12', allocMode: 'auto' }]; deleteGoal('leeg'); }); const r = await plan(page);
    expect(plat(r.s)).toContain('Nog geen doelen'); expect(r.s).not.toContain('afgerond');
  });
});

test.describe('T3 · d: komende vaste lasten op een plek, een terugbetaling apart', () => {
  test('in Uitgegeven een regel met de eerstvolgende, de lijst alleen achter de tegel', async ({ page }) => {
    await S.boot(page, D, { vast: true }); const r = await uitgegeven(page, true);
    const x = await page.evaluate(() => { const T = periodeTegelData(), L = T.vastLijst.map((v) => ({ n: v.naam, b: Math.round(v.bedrag), d: v.datum })); document.querySelector('#insEruit [data-eruitvastnog]').click(); const s = document.getElementById('sheet').innerText; closeSheet(); return { L, s, nog: T.vastNog }; });
    expect(x.L.length, 'de invoer: meer dan een post').toBeGreaterThan(1); const eerst = x.L.filter((v) => v.d >= D).sort((a, b) => (a.d < b.d ? -1 : 1))[0];
    const t = plat(r.t); expect(t).toContain(`nog €${x.L.reduce((a, v) => a + v.b, 0)} in ${x.L.length} posten · eerstvolgende ${eerst.n} €${eerst.b}`);
    for (const v of x.L) { expect(plat(x.s), v.n).toContain(v.n); if (v !== eerst) expect(t, v.n).not.toContain(v.n); }
  });
  test('de terugbetaling van een gestopte post heeft een eigen regel en maakt de vaste lasten niet negatief', async ({ page }) => {
    await S.boot(page, D, { vast: true }); const r = await uitgegeven(page, true);
    const x = await page.evaluate(() => { const T = periodeTegelData(), S = allesEruitGing().soort, vast = document.querySelector('#insEruit [data-eruitrij="vast"]'), terug = document.querySelector('#insEruit [data-eruitrij="terug"]'); openInsVast(); return { bet: T.vastBet, S, vast: vast && vast.innerText, terug: terug && terug.innerText, s: document.getElementById('sheet').innerText }; });
    expect(x.bet).toBe(14); expect(x.S.vast).toBe(14); expect(x.S.terug).toBe(-37); expect(plat(x.vast)).toContain('€14'); expect(plat(x.terug)).toContain('Terugbetaling Opslag Voorbeeld'); expect(plat(x.terug)).toContain('+€37');
    expect(plat(x.s)).toContain('€14 betaald'); expect(plat(x.s)).toContain('Terugbetaling Opslag Voorbeeld'); expect(r.totaal, 'de som blijft gelijk aan alle regels').toBe(Object.values(x.S).reduce((a, b) => a + b, 0));
  });
  /* ronde 2: de synthetische tegenhanger van v546-export (punt 78 op 16 dec en punt 78/79 op 360 en 390px) */
  test('een post die 5 dagen over zijn datum is: nog op plan in Uitgegeven, en in het sheet "nog niet gezien"', async ({ page }) => {
    await S.boot(page, '2027-01-11', { laat: true }); const r = await uitgegeven(page, true);
    const x = await page.evaluate(() => { const P = vastPlanStand(allesEruitGing()), lijst = (a) => a.map((v) => v.naam); openInsVast(); return { items: P.items.map((v) => [v.naam, v.datum, v.soort]), achter: lijst(P.achter), nog: lijst(P.nog), s: document.getElementById('sheet').innerText }; });
    expect(x.items.find((v) => v[0] === 'Kabel Voorbeeld'), 'de invoer: 5 dagen, drie werkdagen').toEqual(['Kabel Voorbeeld', '2027-01-06', 'verwacht']); expect(x.achter).not.toContain('Kabel Voorbeeld'); expect(x.nog).toContain('Kabel Voorbeeld');
    expect(plat(x.s)).toMatch(/Kabel Voorbeeld 6 jan · nog niet gezien €50/); expect(plat(r.t), 'de eerstvolgende is wat nog komt, niet wat over zijn datum is').toMatch(/eerstvolgende Hiltermann\D* €537 \(12 jan\) ›/); expect(plat(r.t)).not.toContain('Kabel Voorbeeld');
  });
  for (const w of [360, 390]) for (const naam of [LANG, 'Sport Aap']) test(`${w}px · ${naam}: bedrag, datum en › staan op een regel, alleen de naam wordt ingekort`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 }); await S.boot(page, D, { naam }); await uitgegeven(page, true);
    const x = await page.evaluate(() => { const q = (k) => document.querySelector('#insEruit [' + k + ']'), e = q('data-vasteerst'), n = q('data-vasteerstnaam'), v = q('data-vasteerstvast'), kol = e.closest('[data-eruitverh]');
      const regels = (el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].filter((c) => c.width > 0).map((c) => Math.round(c.bottom))).size; }, R = (el) => el.getBoundingClientRect();
      const kaart = document.getElementById('insEruit'), breekt = [...kaart.querySelectorAll('span[style*="nowrap"], .ins-eruitvak .v')].filter((s) => s.getClientRects().length > 1 || R(s).height > 26).map((s) => s.textContent);
      return { vast: v.textContent, regels: regels(v), geheel: R(e).height, regel: parseFloat(getComputedStyle(kol).lineHeight), buiten: R(v).right - R(kol).right, kort: n.scrollWidth > n.clientWidth, naamB: R(n).width, title: e.title, breekt, over: kaart.scrollWidth - kaart.clientWidth }; });
    expect(plat(x.vast)).toBe('€240 (30 dec) ›'); expect(x.regels).toBe(1); expect(x.geheel, 'naam, bedrag en datum samen op een regel').toBeLessThan(x.regel * 1.5); expect(x.buiten).toBeLessThanOrEqual(0.5);
    expect(x.kort, 'de invoer: de lange naam past niet').toBe(naam === LANG); expect(x.naamB).toBeGreaterThan(40); expect(x.title).toBe(naam); expect(x.breekt).toEqual([]); expect(x.over).toBeLessThanOrEqual(0);
  });
  test('een teruggave op een post die deze periode is betaald, verrekent gewoon', async ({ page }) => {
    await S.boot(page, D, { vast: true }); await page.evaluate(() => { const b = TX.find((t) => t.name === 'Muziek Voorbeeld' && t.date === '2026-12-26'), t = Object.assign({}, b, { amount: 4, desc: b.desc + ' RETOUR', id: '' }); categorize(t); TX.push(t); OVR[t.id] = 'abonnement'; const k = recurKey(t); SET.fixOvrM = Object.assign({}, SET.fixOvrM, { [k]: 'fixed' }); }); await S.vers(page);
    const x = await page.evaluate(() => periodeTegelData().vastTerug.map((v) => v.naam)); expect(x).toEqual(['Opslag Voorbeeld']);
  });
});

test.describe('T4 · e: "+ Inleg deze maand" en de eerste projectiemaand', () => {
  const inleg = (page) => page.evaluate(() => { openPlanDoel(PLAN_NF); const t = document.getElementById('sheet').innerText; closeSheet(); const r = {}; planVooruit(allocatePlan(), planCapacity(), undefined, undefined, undefined, r); const nf = (m) => Object.values(r).reduce((a, x) => a + (+x[m] || 0), 0); return { t, m1: nf(1), m2: nf(2), cap0: fireInputs().planCap0 }; });
  for (const [naam, dag, o, eerst] of [['29 dec, de lopende periode', D, { later: 'vorige' }, 98], ['26 jan, na het salaris', '2027-01-26', { later: 'vorige', jan: true }, 628]]) test(`${naam}: ${eerst}`, async ({ page }) => {
    await S.boot(page, dag, o); const r = await inleg(page); expect(plat(r.t)).toMatch(new RegExp(`\\+ Inleg deze maand \\+?€${eerst}\\b`)); expect(r.m1).toBe(eerst); expect(r.m2).toBe(628); expect(r.cap0).toBe(eerst);
  });
});

test.describe('T5 · f: welke bezitting', () => {
  const stand = (page) => page.evaluate(() => { const x = liqTochStand()[0]; closeSheet(); openLiqToch('groeien'); return { titel: x && liqTochTitel(x), t: document.getElementById('sheet').innerText, vraag: document.querySelectorAll('#liqToch [data-liqtochwelk]').length }; });
  test('twee boekingen, twee vragen, en geen bezitting in de kop', async ({ page }) => {
    await S.boot(page, D, { toch: true }); const r = await stand(page); expect(r.titel).toBe('Je overboekingen naar Peaks kwamen toch binnen'); expect(r.vraag).toBe(2); expect(plat(r.t)).toContain('Peaks · welke? ›'); expect(r.t).not.toMatch(/Peaks (Aap|Noot)/);
    await page.locator('#liqToch [data-liqtochwelk]').first().click(); expect(await page.locator('#liqToch [data-liqtochkies]').allInnerTexts()).toEqual(['Peaks Aap', 'Peaks Noot']);
  });
  test('de keuze staat per boeking, en de kop noemt pas een naam als alles bij dezelfde hoort', async ({ page }) => {
    await S.boot(page, D, { toch: true }); await stand(page); const kies = async (id) => { await page.locator('#liqToch [data-liqtochwelk]').first().click(); await page.locator(`#liqToch [data-liqtochkies="${id}"]`).click(); };
    await kies('noot'); let r = await stand(page); expect(await page.evaluate(() => Object.values(SET.bezitKoppel))).toEqual(['noot']); expect(r.vraag).toBe(1); expect(r.t).toContain('Peaks Noot'); expect(r.titel).toBe('Je overboekingen naar Peaks kwamen toch binnen');
    await kies('noot'); r = await stand(page); expect(r.vraag).toBe(0); expect(r.titel).toBe('Je overboekingen naar Peaks Noot kwamen toch binnen'); expect(await page.evaluate(() => Object.keys(SET.bezitKoppel).length)).toBe(2);
    expect(await page.evaluate(() => Object.keys(localStorage).some((k) => { try { const d = JSON.parse(localStorage[k]), K = (d.set || d.SET || d).bezitKoppel; return !!K && Object.values(K).join() === 'noot,noot'; } catch (_) { return false; } })), 'bewaard in de opslag').toBe(true);
  });
  test('eerder voor dit kenmerk gekozen: Minder neemt die keuze over, het andere kenmerk blijft een vraag', async ({ page }) => {
    await S.boot(page, D, { toch: true, eerder: true }); const r = await stand(page); expect(r.vraag).toBe(1); expect(r.t).toContain('Peaks Noot');
    expect(await page.evaluate(() => TX.filter((t) => t.date === '2026-12-29' && /KENMERK/.test(t.desc)).map((t) => bezitVan(t)))).toEqual(['noot', 'aap']);
  });
  test('een regel op het kenmerk zelf is geen twijfel', async ({ page }) => {
    await S.boot(page, D, { toch: true }); await page.evaluate(() => { const p = SET.bezitRegels[0].partij; SET.bezitRegels = [{ id: 'r1', asset: 'aap', partij: p, soort: 'kenmerk', waarde: 'AAA' }, { id: 'r2', asset: 'noot', partij: p, soort: 'kenmerk', waarde: 'BBB' }]; }); await S.vers(page); const r = await stand(page);
    expect(r.vraag).toBe(0); expect(r.t).toContain('Peaks Aap'); expect(r.t).toContain('Peaks Noot'); expect(r.titel).toBe('Je overboekingen naar Peaks kwamen toch binnen');
  });
});

test('T6 · g: nergens meer "zonder potje"', async ({ page }) => {
  await S.boot(page, D, { brug: true }); await page.evaluate(() => { const t = TX.find((x) => x.name === 'Koerier Voorbeeld'), u = Object.assign({}, t, { id: '', name: 'Planten Voorbeeld', desc: 'BETALING PLANTEN VOORBEELD', amount: -60 }); categorize(u); TX.push(u); OVR[u.id] = 'kleding'; }); await S.vers(page);
  const r = await page.evaluate(() => { const uit = {}, lees = (k, e) => { uit[k] = (document.querySelector(e) || {}).textContent || ''; };
    go('maand'); for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) { gripKiesTab(t); if (t === 'begrijpen') try { begStaafKies('zonder'); } catch (_) {} lees(t, '#s-maand'); }
    for (const [k, f] of [['gegevens', () => openGegevensVragen('alle')], ['zonder', () => openZonderPotje()], ['groepen', () => openGripGroepen()], ['insZonder', () => openInsZonder()], ['overig', () => openGripOverig()], ['vooruit', () => openGripVooruit()]]) { closeSheet(); document.getElementById('sheet').innerHTML = ''; try { f(); } catch (_) {} lees(k, '#sheet'); }
    go('ins'); lees('ins', '#s-ins'); go('dash'); lees('dash', '#s-dash'); go('vooruit'); lees('plan', '#s-vooruit'); return uit; });
  for (const k of ['begrijpen', 'zonder', 'groepen']) expect(r[k], 'de invoer: ' + k + ' noemt de groep').toMatch(/zonder budget/i);
  for (const k in r) expect(r[k], k).not.toMatch(/zonder potje|z\. potje/i);
});

test.describe('pasvorm', () => {
  for (const [w, h] of [[393, 740], [360, 700]]) test(`Uitgegeven, Doelen en het liqtoch-sheet op ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const kap = (q) => page.evaluate((q) => { const e = document.querySelector(q), R = e.getBoundingClientRect(); const over = [...e.querySelectorAll('*')].filter((x) => { const b = x.getBoundingClientRect(); return b.width && (b.right > R.right + 0.5 || b.left < R.left - 0.5) && !x.closest('.sr-only'); }).length; return { breed: document.documentElement.scrollWidth - innerWidth, over, h: R.height }; }, q);
    await S.boot(page, D, { brug: true }); for (const open of [false, true]) { await uitgegeven(page, open); expect(await kap('#insEruit'), 'Uitgegeven').toMatchObject({ breed: 0, over: 0 }); }
    await S.boot(page, D, { vast: true }); await uitgegeven(page, true); expect(await kap('#insEruit'), 'Uitgegeven met terugbetaling').toMatchObject({ breed: 0, over: 0 });
    await S.boot(page, D, { doel: true, weg: true }); await page.evaluate(() => go('vooruit')); expect(await kap('#s-vooruit [data-lagenkpi="doelen"]')).toMatchObject({ breed: 0, over: 0 }); await page.evaluate(() => openLaagDoelen()); expect(await kap('#laagDoelen')).toMatchObject({ breed: 0, over: 0 });
    await S.boot(page, D, { toch: true }); await page.evaluate(() => { openLiqToch('groeien'); document.querySelector('#liqToch [data-liqtochwelk]').click(); }); const l = await kap('#liqToch'); expect(l).toMatchObject({ breed: 0, over: 0 }); expect(l.h, 'met de keuze open past het sheet op het scherm').toBeLessThan(h);
  });
});
