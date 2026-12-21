/* v551z: dubbel ingelezen PSD2-boekingen (gevraagd door de gebruiker; gaat voor v551 deel 2). Stand `v551z-stand.js` (geconstrueerd, de
   namen uit de meting van de gebruiker). a: elke soort wordt herkend en niets anders; b: de normalisatie per geval; c: niets gebeurt
   zonder tik; d: na samenvoegen tellen potjes en contant een keer en blijft de indeling; e: ongedaan maken herstelt precies; f: een
   nieuwe sync met het tweede exemplaar voegt niets toe; g: twee verschillende handmatige indelingen vragen eerst een keuze. */
const { test, expect } = require('./klok');
const Z = require('./v551z-stand');

const stand = () => {
  const m = ['2026-11', '2026-12'], cs = {}; for (const k of m) { const M = catSpendMap(k); for (const c in M) cs[k + '|' + c] = Math.round(M[c] * 100) / 100; }
  const tel = telbareTx();
  return { n: TX.length, cs, opn250: tel.filter(t => isOpnameTx(t) && Math.round(-t.amount) === 250).length, opn100: tel.filter(t => isOpnameTx(t) && Math.round(-t.amount) === 100).length,
    spend: Math.round((totals('2026-11').spend + totals('2026-12').spend) * 100) / 100, ovr: JSON.stringify(Object.entries(OVR).sort()), ids: TX.map(t => t.id).sort().join(',') };
};

test('a · de acht paren worden herkend, Tikkie 4x, CJIB 3x, Stichting 2x en de eigen overboeking niet; de kaart op Home', async ({ page }) => {
  await Z.boot(page);
  const r = await page.evaluate(() => { const L = dubbelNormParen(); const inPaar = new Set(L.flatMap(p => [p.a.id, p.b.id]));
    go('dash'); renderDash(); const k = document.querySelector('[data-dubbelnorm]');
    return { n: L.length, som: L.som, paren: L.map(p => [p.a.id, p.b.id].sort().join('|')), ids: __dub.ids, niet: __dub.niet.filter(id => inPaar.has(id)),
      kaart: k ? k.innerText.replace(/\s+/g, ' ').trim() : null, kn: k ? +k.getAttribute('data-n') : 0,
      v288: dubbelParen().map(p => p.a.name), opn: opnDubbelKandidaten().length }; });
  expect(r.n, 'acht paren').toBe(8);
  for (const k of Object.keys(r.ids)) expect(r.paren, k + ' herkend').toContain(r.ids[k].slice().sort().join('|'));
  expect(r.niet, 'Tikkie, CJIB, Stichting en de eigen overboeking zijn geen paar').toEqual([]);
  const som = Z.PAREN.reduce((s, p) => s + p[2], 0);
  expect(r.som).toBeCloseTo(som, 2);
  expect(r.kn).toBe(8);
  expect(r.kaart).toBe(`8 boekingen staan dubbel · €${Math.round(som)} te veel geteld Bekijk ›`);
  // elk paar op een plek: de lijst van v288 en de opname-vraag van v527 noemen ze niet meer
  expect(r.v288.some(n => /H&M|Warrie|Oostrom|Pieters|McDonald|MCDONALD|Geldmaat/.test(n)), 'niet in de lijst van v288').toBe(false);
  expect(r.opn, 'de Geldmaat-paren niet in "Is dit dezelfde opname?"').toBe(0);
});

test('b · de normalisatie: elke soort is gelijk, een identieke naam niet', async ({ page }) => {
  await Z.boot(page);
  const r = await page.evaluate((P) => ({ ja: P.map(p => dubNaamGelijk(p[3], p[4])), nee: [dubNaamGelijk('AAB INZ TIKKIE', 'AAB INZ TIKKIE'), dubNaamGelijk('CJIB Verkeersboetes', 'CJIB Verkeersboetes'),
    dubNaamGelijk('Geldmaat Zwanebloem 9', 'Geldmaat Koestraat 13'), dubNaamGelijk('From Main to Voorziening', 'From Main to Handgeld'), dubNaamGelijk('Geldmaat GM Zw', 'Geldmaat Zwanebloem')] }), Z.PAREN);
  expect(r.ja).toEqual(Z.PAREN.map(() => true));
  expect(r.nee).toEqual([false, false, false, false, false]);
});

test('c · niets gebeurt zonder tik: de kaart en het blad veranderen niets, en geen vinkje staat aan', async ({ page }) => {
  await Z.boot(page);
  const r = await page.evaluate((stand) => { const S = eval('(' + stand + ')'); const voor = S();
    go('dash'); renderDash(); openDubbelNorm();
    const vink = [...document.querySelectorAll('[data-dubsel]')].map(e => e.checked);
    const na = S(); return { gelijk: JSON.stringify(voor) === JSON.stringify(na), vink, samen: (SET.samengevoegd || []).length,
      selKnop: document.querySelector('[data-dubselzet]').disabled }; }, stand.toString());
  expect(r.gelijk).toBe(true);
  expect(r.vink.length).toBe(8);
  expect(r.vink.every(v => v === false), 'standaard niet aangevinkt').toBe(true);
  expect(r.samen).toBe(0);
  expect(r.selKnop, 'samenvoegen staat uit zonder vinkje').toBe(true);
});

test('d · na samenvoegen tellen potjes en contant een keer, de handmatige indeling blijft, en H&M vraagt eerst welke', async ({ page }) => {
  await Z.boot(page);
  const r = await page.evaluate((stand) => { const S = eval('(' + stand + ')'); const voor = S(); const L = dubbelNormParen();
    const hm = L.find(p => p.keuze), w = L.find(p => /Warrie/.test(p.a.name));
    const oo = L.find(p => /Oostrom/.test(p.a.name)); SET.txNotitie = Object.assign({}, SET.txNotitie, { [oo.weg.id]: { tekst: 'bonnetje', op: '2026-11-29' } });   // een vlag op de kant die wegvalt
    const zonderKeuze = dubSamenvoeg(hm.sleutel);   // g: zonder keuze gebeurt niets
    window._dubCat = { [hm.sleutel]: 'overig' }; openDubbelNorm(); document.querySelector('[data-duballes]').click();
    const na = S(); const blijftW = TX.find(t => t.id === w.blijft.id), blijftH = TX.find(t => t.id === hm.blijft.id);
    return { voor, na, zonderKeuze, wegWeg: L.every(p => !TX.some(t => t.id === p.weg.id)), samen: SET.samengevoegd.length,
      wCat: catOf(blijftW), hCat: catOf(blijftH), kaart: !!(go('dash'), renderDash(), document.querySelector('[data-dubbelnorm]')),
      extra: L.reduce((s, p) => s + p.extra, 0), restOpen: dubbelNormParen().length, notitie: (SET.txNotitie[oo.blijft.id] || {}).tekst || null, notitieWeg: !!SET.txNotitie[oo.weg.id] }; }, stand.toString());
  expect(r.zonderKeuze, 'H&M: zonder keuze geen samenvoeging').toBe(false);
  expect(r.wegWeg).toBe(true);
  expect(r.samen).toBe(8);
  expect(r.restOpen).toBe(0);
  expect(r.kaart, 'geen kaart meer').toBe(false);
  expect(r.na.n).toBe(r.voor.n - 8);
  expect(r.na.opn250, 'contant: de opname van EUR 250 telt een keer').toBe(1);
  expect(r.na.opn100, 'Geldmaat EUR 100: een minder (de basisstand heeft er meer)').toBe(r.voor.opn100 - 1);
  expect(r.voor.opn250).toBe(2);
  expect(Math.round((r.voor.spend - r.na.spend) * 100) / 100, 'de uitgaven dalen met precies de extra exemplaren').toBeCloseTo(r.extra, 2);   // de opnames staan op Contant (een potje), dus ook die tellen een keer
  expect(r.wCat, 'Warrie houdt jouw indeling Uit eten').toBe('uiteten');
  expect(r.notitie, 'de notitie van de weggevallen kant staat op de boeking die bleef').toBe('bonnetje');
  expect(r.notitieWeg).toBe(false);
  expect(r.hCat, 'H&M wordt de gekozen indeling').toBe('overig');
  /* per potje een keer: Uit eten verliest alleen McDonald's van 26 nov (bij Warrie blijft juist de kant op Uit eten); Overig verliest de
     Warrie-kant die wegviel, Oostrom en Pieters; H&M stond op Online shopping en Overig en wordt Overig, dus Online shopping verliest hem. */
  expect(r.na.cs['2026-11|uiteten']).toBeCloseTo(r.voor.cs['2026-11|uiteten'] - 7.2, 2);
  expect(r.na.cs['2026-11|overig']).toBeCloseTo(r.voor.cs['2026-11|overig'] - 26 - 18.4 - 12.5, 2);
  expect(r.na.cs['2026-11|shopping'] || 0).toBeCloseTo((r.voor.cs['2026-11|shopping'] || 0) - 142.21, 2);
});

test('e · ongedaan maken herstelt boekingen, indeling en sommen precies', async ({ page }) => {
  await Z.boot(page);
  const r = await page.evaluate((stand) => { const S = eval('(' + stand + ')'); const voor = S(); const L = dubbelNormParen();
    const hm = L.find(p => p.keuze); window._dubCat = { [hm.sleutel]: 'overig' }; dubAllesSamen();
    const tussen = S(); for (const r of (SET.samengevoegd || []).slice()) dubOngedaan(r.sleutel);
    return { voor, tussen, na: S(), samen: (SET.samengevoegd || []).length, open: dubbelNormParen().length }; }, stand.toString());
  expect(r.tussen.n).toBe(r.voor.n - 8);
  expect(r.na).toEqual(r.voor);
  expect(r.samen).toBe(0);
  expect(r.open).toBe(8);
});

test('f · een nieuwe sync met het tweede exemplaar voegt niets toe; een nieuwe identieke naam wel', async ({ page }) => {
  await Z.boot(page);
  const r = await page.evaluate((BET) => {
    const L = dubbelNormParen(); const w = L.find(p => /Oostrom/.test(p.a.name)); dubSamenvoeg(w.sleutel);
    const kopie = t => { const x = JSON.parse(JSON.stringify(t)); delete x.autoCat; categorize(x); return x; };
    const n0 = TX.length;
    const a1 = commitTx([kopie(SET.samengevoegd[0].weg)]);                       // het samengevoegde exemplaar komt opnieuw binnen
    const pp = dubbelNormParen().find(p => /Pieters/.test(p.a.name));
    const nieuw = { date: '2026-12-02', amount: -33.3, acc: BET, name: 'Bakkerij De Molen & Zn', desc: 'Bakkerij De Molen & Zn PMNT', src: 'psd2', refNums: [] }; categorize(nieuw);
    const a2 = commitTx([nieuw]);
    const twin = { date: '2026-12-02', amount: -33.3, acc: BET, name: 'Bakkerij De Molen _ Zn', desc: 'Bakkerij De Molen _ Zn PMNT', src: 'psd2', refNums: [] }; categorize(twin);
    const a3 = commitTx([twin]);                                                 // een gedrift tweede exemplaar van een nieuwe boeking
    const zelf = { date: '2026-12-02', amount: -33.3, acc: BET, name: 'Bakkerij De Molen & Zn', desc: 'Bakkerij De Molen & Zn PMNT tweede', src: 'psd2', refNums: [] }; categorize(zelf);
    const a4 = commitTx([zelf]);                                                 // dezelfde naam, eigen omschrijving: kan een tweede betaling zijn
    return { a1, a2, a3, a4, n: TX.length - n0, vk: (SET.dubbelVoorkomen || {}).n, pp: !!pp }; }, Z.BET);
  expect(r.a1, 'het samengevoegde exemplaar komt er niet bij').toBe(0);
  expect(r.a2).toBe(1);
  expect(r.a3, 'het gedrifte tweede exemplaar komt er niet bij').toBe(0);
  expect(r.a4, 'een identieke naam is geen dubbel').toBe(1);
  expect(r.n).toBe(2);
  expect(r.vk).toBe(2);
});

/* v551 deel 2 punt 93 (gevraagd door de gebruiker): een groep van drie of meer op dezelfde rekening, dag en bedrag werd overgeslagen,
   ook als er een tweeling in zat. Voorbeeld uit de back-up van 17 dec: 12 dec "CCV*Pieters Food & Eve", "CCV*Pieters Food _ Eve" en
   "Snackbar De Spetter", elk EUR 6. Het tweelingpaar staat nu in de lijst, de derde blijft staan. Een groep met drie varianten van een
   naam (alle drie onderling tweeling) is niet te verdelen en telt in veelVoudig. Eigen stand, geconstrueerd. */
test('h · een groep van drie: het tweelingpaar staat in de lijst en de derde blijft; drie varianten tellen in veelVoudig', async ({ page }) => {
  await Z.boot(page);
  const r = await page.evaluate((BET) => {
    const mk = (d, a, n) => { const t = { date: d, amount: -a, acc: BET, name: n, desc: n + ' PMNT', src: 'psd2', refNums: [] }; categorize(t); TX.push(t); return t; };
    const p1 = mk('2026-11-24', 6, 'CCV*Pieters Food & Eve'), p2 = mk('2026-11-24', 6, 'CCV*Pieters Food _ Eve'), sn = mk('2026-11-24', 6, 'Snackbar De Spetter');
    const v = [mk('2026-11-23', 4.5, "Bram's Bakker"), mk('2026-11-23', 4.5, 'Bram_s Bakker'), mk('2026-11-23', 4.5, 'Bram s Bakker')];
    save();
    const L = dubbelNormParen(), pr = L.find(p => [p.a.id, p.b.id].sort().join('|') === [p1.id, p2.id].sort().join('|'));
    const metSnack = L.some(p => p.a.id === sn.id || p.b.id === sn.id), metBram = L.some(p => v.some(t => t.id === p.a.id || t.id === p.b.id));
    const n = L.length, veel = L.veelVoudig;
    const ok = pr ? dubSamenvoeg(pr.sleutel, null, true) : false;
    const na = { snack: TX.some(t => t.id === sn.id), pieters: [p1, p2].filter(t => TX.some(x => x.id === t.id)).length, bram: v.filter(t => TX.some(x => x.id === t.id)).length };
    return { pr: !!pr, metSnack, metBram, n, veel, ok, na };
  }, Z.BET);
  expect(r.pr, 'het Pieters-paar staat in de lijst').toBe(true);
  expect(r.metSnack, 'Snackbar De Spetter is geen paar').toBe(false);
  expect(r.n, 'acht plus het Pieters-paar').toBe(9);
  expect(r.metBram, 'drie varianten van een naam: niet te verdelen').toBe(false);
  expect(r.veel).toBe(1);
  expect(r.ok).toBe(true);
  expect(r.na).toEqual({ snack: true, pieters: 1, bram: 3 });
});
