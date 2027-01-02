/* v553a: DE NIEUWE PERIODE BEVESTIGEN NA EEN VROEG SALARIS DAT AL VERDEELD IS, HET KAARTJE "SALARIS BINNEN" NA DE PERIODESTART, GEEN
   PATROON UIT BETALINGEN DIE UIT EEN DOEL KWAMEN, EN EEN VERWACHTE VASTE LAST DIE OM HET POTJE VRAAGT. Stand tests/v553a-stand.js
   (geconstrueerd, verzonnen namen en bedragen). Sabotages: tools/v553a-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v553a-stand');
const H = require('./v549-helpers');
const { pinDatum } = require('./vaste-dag');
const { AL, MAIN, LEEF, BET, SPAAR, RES } = S;
const getal = (t) => +String(t).replace(/[^\d,-]/g, '').replace(',', '.');
const sheet = (page) => page.evaluate(() => { go('maand'); render(); openPeriodeStart();
  const s = document.getElementById('sheet'), q = (x) => s.querySelector(x), rij = {};
  for (const e of s.querySelectorAll('[data-salvsheetrij]')) rij[e.getAttribute('data-salvsheetrij')] = e.textContent.replace(/\s+/g, ' ').replace(/\u00a0/g, ' ');
  return { tekst: s.textContent.replace(/\s+/g, ' ').replace(/\u00a0/g, ' '), route: (q('[data-salvroute]') || {}).textContent, dicht: q('[data-salvakkoord]').disabled, rij,
    velden: [...s.querySelectorAll('[data-salvaanvulling]')].map((e) => [e.getAttribute("data-salvveld"), e.value]), gedaan: [...s.querySelectorAll('[data-salvgedaan]')].map((e) => e.textContent.replace(/\u00a0/g, ' ').trim()),
    reden: (q('[data-voetreden]') || {}).textContent || '' }; });
const mm = async (page) => { await page.setViewportSize({ width: 390, height: 844 }); };
/* binnen de sheet: geen bedrag dat over twee regels breekt en geen horizontale overloop */
const sheetFit = (page) => page.evaluate(() => { const s = document.getElementById('sheet'), uit = [], w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const re = /[-+−]?\s?€\s?[\d.,]+/g; let m; while ((m = re.exec(n.nodeValue))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
    if (new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) uit.push(m[0] + ' in ' + n.nodeValue.slice(0, 50)); } }
  return { breuk: uit, over: s.scrollWidth - s.clientWidth, voet: Math.round(document.querySelector('#sheet [data-voet]').getBoundingClientRect().bottom), vh: innerHeight }; });

test.describe('deel 1: de periode bevestigen als je overboekingen al gedaan zijn', () => {
  test('T1 geen tekort, je overboeking is wat er al naartoe ging, en de afspraak ook', async ({ page }) => {
    await mm(page); await S.boot(page, '2026-12-24');
    const r = await sheet(page);
    expect(r.dicht).toBe(false); expect(r.reden).toBe('');
    expect(r.tekst).toContain('Je overboekingen zijn gedaan en dekken wat elke rekening tot 24 jan nodig heeft.');
    expect(r.tekst).not.toContain('meer dan je salaris');
    for (const [acc, b] of [[BET, '€4.000'], [LEEF, '€1.500'], [RES, '€250']]) { const k = Object.keys(r.rij).find((x) => x === acc || (acc === RES && /res/i.test(x))); expect(k, acc).toBeTruthy(); expect(r.rij[k]).toContain('al gedaan op 21 dec'); expect(r.rij[k]).toContain(b); }
    expect(r.velden.length).toBeGreaterThan(1); for (const v of r.velden) expect(v[1], 'niets voorgekozen').toBe('');
    // 1b: elk bedrag een keer, en salaris + stond er al - al weg = blijft
    const st = getal(r.route.match(/stond er al (€[\d.]+)/)[1]), weg = [...r.route.matchAll(/al naar [^€]*(€[\d.]+)/g)].map((x) => getal(x[1].replace(/\./g, ''))), blijft = getal(r.route.match(/blijft (€[\d.]+)/)[1]);
    expect(st).toBe(700); expect(weg.sort()).toEqual([AL.bet, AL.leef, AL.res, AL.spaar].sort()); expect(blijft).toBe(860); expect(6000 + st - weg.reduce((a, v) => a + v, 0)).toBe(blijft);
    const na = await page.evaluate(() => { document.querySelector('[data-salvakkoord]').click(); return SET.salVerdeling; });
    expect(na.rek[BET]).toBe(AL.bet); expect(na.rek[LEEF]).toBe(AL.leef); expect(na.rek[MAIN]).toBe(860);
    expect(na.reserveringen).toBe(AL.res); expect(na.opzij).toBe(AL.spaar);
    expect(na.vorige.rek[BET], 'de afspraak van ervoor blijft bewaard').toBe(3800);
  });

  test('T1b een aanvulling telt boven op wat al overging, en meer dan er staat gaat niet', async ({ page }) => {
    await S.boot(page, '2026-12-24', { betSaldo: 900 });
    const r = await sheet(page); const k = Object.keys(r.rij).find((x) => x === BET);
    expect(r.rij[k]).toContain('nog €200'); expect(r.dicht).toBe(false);
    const vul = (v) => page.evaluate(({ v, BET }) => { const e = document.querySelector(`[data-salvaanvulling][data-salvveld="${BET}"]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
      return { dicht: document.querySelector('[data-salvakkoord]').disabled, route: document.querySelector('[data-salvroute]').textContent, reden: (document.querySelector('[data-voetreden]') || {}).textContent || '' }; }, { v, BET });
    const veel = await vul('5000'); expect(veel.dicht).toBe(true); expect(veel.reden).not.toBe('');
    const ok = await vul('100'); expect(ok.dicht).toBe(false); expect(ok.route).toContain('blijft €760');
    const na = await page.evaluate(() => { document.querySelector('[data-salvakkoord]').click(); return SET.salVerdeling.rek; });
    expect(na[BET]).toBe(AL.bet + 100); expect(na[MAIN]).toBe(760);
  });

  test('T2 de sheet en het kaartje noemen dezelfde periode, en het salaris zegt voor welke periode het telt', async ({ page }) => {
    for (const dag of ['2026-12-23', '2026-12-24']) {
      await S.boot(page, dag);
      const r = await page.evaluate(() => { go('maand'); render(); const kaart = document.getElementById('s-maand').textContent; openPeriodeStart(); return { kaart, sheet: document.getElementById('sheet').textContent, P: periodeMoment() }; });
      expect(r.P.start).toBe('2026-12-24');
      expect(r.sheet).toContain('24 dec – 24 jan'); expect(r.sheet).not.toContain('21 dec – '); expect(r.sheet).toContain('binnen op 21 dec, telt voor deze periode');
      if (dag === '2026-12-24') expect(r.kaart).toContain('Nieuwe periode · 24 dec – 24 jan');
    }
  });

  test('de sheet past op 390 x 844: geen gebroken bedrag, geen overloop, de knop in beeld en de velden bereikbaar', async ({ page }) => {
    await mm(page); await S.boot(page, '2026-12-24', { betSaldo: 300, leefSaldo: 200 }); await sheet(page); await page.waitForTimeout(500);
    const f = await sheetFit(page); expect(f.breuk).toEqual([]); expect(f.over).toBeLessThanOrEqual(0); expect(f.voet).toBeLessThanOrEqual(f.vh);
    const v = await page.evaluate((BET) => { const e = document.querySelector(`[data-salvaanvulling][data-salvveld="${BET}"]`); e.scrollIntoView({ block: 'center' }); const a = e.getBoundingClientRect(), p = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2); return p === e; }, BET);
    expect(v, 'het veld ligt niet onder de vaste balk').toBe(true);
  });
});

test.describe('deel 2: het kaartje "Salaris binnen"', () => {
  const zien = (page) => page.evaluate(() => { go('maand'); render(); const s = document.getElementById('s-maand'); return { kaart: !!s.querySelector('[data-salvmelding]') || /Salaris binnen/.test(s.textContent), nieuw: /Nieuwe periode/.test(s.textContent), tekst: s.textContent.replace(/\s+/g, ' ') }; });
  test('T3 vanaf de eerste dag van de periode weg, de dag ervoor niet', async ({ page }) => {
    await S.boot(page, '2026-12-24'); const na = await zien(page); expect(na.nieuw).toBe(true); expect(na.kaart).toBe(false);
    await S.boot(page, '2026-12-23'); const voor = await zien(page); expect(voor.kaart).toBe(true);
    expect(voor.tekst, 'er is geen geld uit spaargeld nodig').not.toContain('uit spaargeld');
  });
  test('T3b staat er nog een overboeking open, dan blijft het kaartje staan', async ({ page }) => {
    await S.boot(page, '2026-12-24', { deels: true }); const r = await zien(page); expect(r.kaart).toBe(true); expect(r.tekst).toContain('nog verwacht €3.800');
  });
  test('T3c "uit spaargeld" staat er alleen als het nodig is, met hetzelfde bedrag als in de sheet', async ({ page }) => {
    await S.boot(page, '2026-12-23', { betSaldo: 300, leefSaldo: 200 }); const r = await zien(page), m = r.tekst.match(/nu uit spaargeld (€[\d.]+)/); expect(m).toBeTruthy();
    const s = await sheet(page); expect(s.tekst).toContain(`Uit je spaargeld nodig: ${m[1]}`);
  });
});

test.describe('deel 3: betalingen uit een doel maken geen patroon', () => {
  /* twee betalingen van een verzonnen winkel, drie maanden uit elkaar; dekking 0 = niets uit een doel, 1 = alles, 0.5 = de helft */
  const stand = async (page, dekking) => { await S.boot(page, '2026-12-24');
    return page.evaluate(({ dekking, BET }) => {
      SET.goals = [{ id: 'gtest', naam: 'Testdoel', doel: 5000, gespaard: 3000, streef: '2028-01' }]; SET.uitDoel = SET.uitDoel || {}; const ids = [];
      for (const [d, a] of [['2026-09-18', 600], ['2026-12-18', 600]]) { const t = { id: '', date: d, amount: -a, acc: BET, name: 'Meubelhuis Voorbeeld', desc: 'SEPA INCASSO MEUBELHUIS VOORBEELD', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'shopping'; if (dekking) SET.uitDoel[t.id] = { doel: 'gtest', bedrag: a * dekking }; ids.push(t.id); }
      save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null; const key = recurKey(TX.find((t) => t.id === ids[1]));
      const s = recurringSchedule().find((x) => x.key === key), v = rekVoorstel().vastAlle.find((x) => x.key === key), k = potKrapLijst().find((x) => x.k === 'shopping'), pp = periodiekePosten('shopping').find((x) => x.key === key);
      go('maand'); render(); try { gripKiesTab('kiezen'); } catch (_) {}
      return { norm: ids.map((i) => uitgaveNorm(TX.find((t) => t.id === i))), schema: s ? s.amount : null, vast: v ? v.termijn : null, krap: !!(k && k.posten.some((p) => /Meubel/i.test(p.naam))), post: pp ? Math.round(Math.abs(pp.amount)) : null, scherm: /Meubelhuis/i.test(document.getElementById('s-maand').textContent) }; }, { dekking, BET }); };
  test('T4 helemaal uit een doel: geen patroon, geen "te krap", geen verwachte post', async ({ page }) => {
    const zonder = await stand(page, 0); expect(zonder.norm).toEqual([600, 600]);
    expect(zonder.schema, 'de invoer draagt het geval: zonder doel is het een patroon').not.toBeNull(); expect(zonder.krap).toBe(true); expect(zonder.vast).toBe(600);
    const uit = await stand(page, 1); expect(uit.norm).toEqual([0, 0]); expect(uit).toMatchObject({ schema: null, vast: null, krap: false, post: null, scherm: false });
  });
  test('T4b half uit een doel telt voor de helft', async ({ page }) => {
    const half = await stand(page, 0.5); expect(half.norm).toEqual([300, 300]); expect(half.vast).toBe(300); expect(half.post).toBe(300);
  });
});

test.describe('deel 4: een verwachte vaste last vraagt om het potje', () => {
  /* een verwachte vaste last in Huur via het formulier zelf; met een boeking op de eerste dag, zodat je gegevens in de periode lopen */
  const zet = (page, o) => page.evaluate(({ o, BET }) => {
    if (!TX.some((t) => t.desc === 'KAART VANDAAG')) { const t = { id: '', date: vandaagYMD(), amount: -10, acc: BET, name: 'Bakker Voorbeeld', desc: 'KAART VANDAAG', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); save(); buildAccMeta(); }
    openVastVerwacht(o.id ? { id: o.id } : {}); Object.assign(window._vv, Object.assign({}, o.id ? {} : { naam: 'Woonlast', ritme: 1, eerste: '2026-12-29', acc: BET, cat: 'huur' }, { bedrag: String(o.bedrag) })); renderVastVerwacht();
    document.querySelector('[data-vvbevestig]').click(); return vraag();
    function vraag() { const v = document.getElementById('vvPotVraag'); return v && document.getElementById('sheetBg').classList.contains('show') ? { tekst: v.textContent.replace(/\s+/g, ' '), gekozen: v.querySelectorAll('[data-gekozen="1"]').length, opties: [...v.querySelectorAll('[data-vvpoptie]')].length, dicht: v.querySelector('[data-vvpbevestig]').disabled } : null; }
  }, { o, BET });
  const balk = (page) => page.evaluate(() => { try { closeSheet(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} go('maand'); gripKiesTab('begrijpen'); /* v568: de budgetbalk staat op Begrijpen */ const D = gripBudgetBalkData(), c = D.chips.find((x) => x.k === 'vast'), el = document.querySelector('[data-budgetchip="vast"]');
    return { Bud: D.Bud, vast: c ? c.v : 0, titel: el ? el.title : '', regel: (document.querySelector('[data-bbvastuitleg]') || {}).textContent || '', melding: vvPotOpenLijst().map((x) => x.cat), scherm: (() => { gripKiesTab('zien'); const t = (document.getElementById('gripOpvalt') || {}).textContent || ''; gripKiesTab('begrijpen'); return t; })(), log: (SET.potHerzienLog || []).filter((x) => x.k === 'huur'), huur: SET.budgets.huur, beg: (() => { gripKiesTab('begrijpen'); const t = (document.querySelector('[data-begvvpot]') || {}).textContent || ''; gripKiesTab('zien'); return t; })() }; });
  const kies = (page, o, v) => page.evaluate(({ o, v }) => { if (!document.getElementById('vvPotVraag') || !document.getElementById('sheetBg').classList.contains('show')) openVvPot('huur'); document.querySelector(`[data-vvpoptie="${o}"]`).click(); if (v != null) { const e = document.querySelector('[data-vvpbedrag]'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }
    const b = document.querySelector('[data-vvpbevestig]'), dicht = b.disabled; b.click(); return dicht; }, { o, v });

  test('T5 de vraag staat er met niets voorgekozen; naar het bedrag haalt de chip weg en staat in de log', async ({ page }) => {
    await mm(page); await S.boot(page, '2026-12-24');
    const q = await zet(page, { bedrag: 1500 }); expect(q, 'de vraag komt na het opslaan').toBeTruthy();
    expect(q.tekst).toContain('Potje Huur staat op €700, je verwacht €1.800 per maand. Potje aanpassen?'); expect(q.gekozen).toBe(0); expect(q.opties).toBe(3); expect(q.dicht).toBe(true);
    await page.waitForTimeout(400); const f = await sheetFit(page); expect(f.breuk).toEqual([]); expect(f.voet).toBeLessThanOrEqual(f.vh);
    const voor = await balk(page); expect(voor.vast).toBeGreaterThan(0); expect(voor.melding).toEqual(['huur']);
    expect(await kies(page, 'a')).toBe(false);
    const na = await balk(page); expect(na.huur).toBe(1800); expect(na.Bud - voor.Bud).toBe(1100); expect(na.vast).toBeLessThanOrEqual(0); expect(na.titel).not.toContain('Woonlast');
    expect(na.log).toHaveLength(1); expect(na.log[0]).toMatchObject({ van: 700, naar: 1800, maand: '2026-12', bron: 'uit het maandbudget', op: '2026-12-24' });
    expect(na.melding).toEqual([]);
  });

  test('T5b laten staan: het verschil blijft, en de uitleg noemt de post', async ({ page }) => {
    await mm(page); await S.boot(page, '2026-12-24'); await zet(page, { bedrag: 1500 }); const voor = await balk(page); await kies(page, 'c'); const na = await balk(page);
    expect(na.huur).toBe(700); expect(na.vast).toBe(voor.vast); expect(na.vast).toBeGreaterThan(0); expect(na.log).toEqual([]); expect(na.melding).toEqual([]);
    for (const t of [na.titel, na.regel, na.beg]) expect(t).toContain('Woonlast €1.500 verwacht, potje Huur €700');
  });

  test('T5c zelf een bedrag: niet onder het potje van nu, en een last die past vraagt niets', async ({ page }) => {
    await S.boot(page, '2026-12-24'); await zet(page, { bedrag: 1500 });
    expect(await kies(page, 'b', '600'), 'lager dan het potje kan niet').toBe(true); expect(await kies(page, 'b', '1900')).toBe(false);
    const na = await balk(page); expect(na.huur).toBe(1900); expect(na.log[0].naar).toBe(1900);
    await S.boot(page, '2026-12-24'); expect(await zet(page, { bedrag: 300 }), '300 + 300 past in 700').toBeNull(); expect((await balk(page)).melding).toEqual([]);
  });

  test('T6 een last die er al stond is een melding, een keer: na laten staan pas weer bij een ander bedrag', async ({ page }) => {
    await mm(page); await S.boot(page, '2026-12-24');
    await page.evaluate((BET) => { SET.vastVerwacht = [{ id: 'vvx', naam: 'Woonlast', bedrag: 1500, ritme: 1, eerste: '2026-12-29', laatste: '', rest: null, cat: 'huur', acc: BET, schatting: true, op: '2026-12-01' }]; save(); }, BET);
    const een = await balk(page); expect(een.melding).toEqual(['huur']); expect(een.scherm).toContain('Potje Huur past niet bij wat je verwacht'); expect(een.scherm.split('Potje Huur past niet').length - 1).toBe(1);
    await kies(page, 'c'); expect((await balk(page)).scherm).not.toContain('Potje Huur past niet');
    await pinDatum(page, '2027-01-27');   // de volgende periode
    const later = await page.evaluate(() => { try { rolloverBudgets(); } catch (_) {} save(); runMemoVergeten(); window._rekV = null; window._gripCyc = null; return { P: periodeVan(vandaagYMD()).start, stand: !!vvPotStand('huur') && !vvPotStand('huur').past }; });
    expect(later.P).not.toBe('2026-12-24'); expect(later.stand, 'het verschil is er nog').toBe(true);
    const nu = await balk(page); expect(nu.melding).toEqual([]); expect(nu.scherm).not.toContain('Potje Huur past niet');
    await page.evaluate(() => { SET.vastVerwacht[0].bedrag = 1600; save(); window._rekV = null; }); expect((await balk(page)).melding).toEqual(['huur']);
  });

  test('T7 de lijst noemt de rekening, en in het formulier staat "Van rekening" in beeld met de gekozen rekening gemarkeerd', async ({ page }) => {
    await mm(page); await S.boot(page, '2026-12-24'); await zet(page, { bedrag: 1500 }); await kies(page, 'c');
    const rij = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = vvSectie(); return d.querySelector('[data-vvrij]').textContent.replace(/\s+/g, ' '); });
    expect(rij).toContain('€1.500 per maand · schatting · van Betaalrekening · vanaf 29 dec');
    await page.evaluate(() => openVastVerwacht({ id: SET.vastVerwacht[0].id })); await page.waitForTimeout(500);
    const r = await page.evaluate(() => { const b = document.querySelector('[data-vvrekeningen]'), a = b.getBoundingClientRect(), v = document.querySelector('#sheet [data-voet]').getBoundingClientRect(), on = [...b.querySelectorAll('.chip.on')]; return { boven: a.top, onder: a.bottom, voet: v.top, on: on.map((x) => x.textContent), scroll: document.getElementById('sheet').scrollTop }; });
    expect(r.scroll).toBe(0); expect(r.boven).toBeGreaterThan(0); expect(r.onder).toBeLessThanOrEqual(r.voet); expect(r.on).toEqual(['✓ Betaalrekening']);
    const f = await sheetFit(page); expect(f.breuk).toEqual([]); expect(f.over).toBeLessThanOrEqual(0);
  });

  for (const st of ['open', 'laten']) test(`Grip past op 390 x 844 met de vraag ${st}`, async ({ page }) => {
    await mm(page); await S.boot(page, '2026-12-24'); await zet(page, { bedrag: 1500 }); if (st === 'laten') await kies(page, 'c');
    await page.evaluate(() => { try { closeSheet(); } catch (_) {} go('maand'); render(); }); await page.waitForTimeout(400);
    const p = await H.pas(page, 'maand'); expect(p.bodem).toBeLessThanOrEqual(p.grens); expect(p.scrollH).toBeLessThanOrEqual(p.clientH); expect(await H.breuken(page, 'maand')).toEqual([]);
  });
});
