/* v553 · het betaalplan voor komende betalingen, met gesplitste betalingen (punt 94). Stand v553-stand (GECONSTRUEERD, verzonnen namen en
 * bedragen). Sabotages: tools/v553-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v553-stand');
const RANG = { salaris: 0, doel: 1, overschot: 2, salrest: 3, buffer: 4, spaar: 5 };
/* bevestig elke geraden afschrijfrekening (een voorstel tot jij hem bevestigt) */
const bevestigAlles = (page) => page.evaluate(() => { for (const b of betaalPlan().betalingen) if (b.afBron === 'geschiedenis') bpRekZet(b.res, b.afschrijf); });
const plan = (page) => page.evaluate(() => { const P = betaalPlan(); return { gedekt: P.gedekt, tekort: P.tekort, laag: P.laag, ov: P.overboekingen,
  b: P.betalingen.map((b) => ({ res: b.res, naam: b.naam, bedrag: b.bedrag, af: b.afschrijf, reden: b.afReden, tekort: b.tekort, br: b.bronnen.map((x) => [x.soort, x.acc, x.bedrag]) })) }; });

test.describe('v553 · deel A, het plan', () => {
  test('a · volgorde a–e per betaling, de som van de bronnen is het bedrag, elke bron een keer, je noodfonds nooit', async ({ page }) => {
    await S.boot(page);
    const P = await plan(page);
    expect(P.b.map((b) => b.res)).toEqual(['kla', 'iko', 'ikw', 'adv']);
    for (const b of P.b) { const som = b.br.reduce((a, x) => a + x[2], 0) + b.tekort; expect(Math.abs(som - b.bedrag)).toBeLessThan(0.01);
      for (let i = 1; i < b.br.length; i++) expect(RANG[b.br[i][0]]).toBeGreaterThanOrEqual(RANG[b.br[i - 1][0]]); }
    expect(P.b[0].br).toEqual([['doel', expect.any(String), 463], ['overschot', S.LEEF, 87]]);
    expect(P.b[1].br).toEqual([['overschot', S.LEEF, 224], ['salrest', S.MAIN, 222]]);
    expect(P.b[2].br.map((x) => [x[0], x[1]])).toEqual([['buffer', S.LEEF], ['buffer', S.BET], ['buffer', S.MAIN]]);   // de afschrijfrekening eerst, de salarisrekening als laatste
    expect(P.b[3].br).toEqual([['salaris', S.MAIN, 1464]]);
    /* elke bron een keer: het overschot op Leefgeld (311) is precies op, en wordt nergens meer gebruikt */
    const leef = P.b.flatMap((b) => b.br).filter((x) => x[0] === 'overschot' && x[1] === S.LEEF).reduce((a, x) => a + x[2], 0);
    expect(leef).toBe(311);
    expect(P.gedekt).toBe(true);
    const nf = await page.evaluate(() => ({ g: planMap()[PLAN_NF].gespaard, doelen: betaalPlan().betalingen.flatMap((b) => b.bronnen).filter((x) => x.doel === PLAN_NF || x.soort === 'noodfonds').length }));
    expect(nf).toEqual({ g: 2927, doelen: 0 });
  });

  test('a2 · zonder vrij geld blijft je noodfonds staan: het plan is niet gedekt en noemt het tekort', async ({ page }) => {
    await S.boot(page, { vrij: 0, eind: { [S.LEEF]: 0, [S.MAIN]: 0 } });
    /* alles op wat het nodig heeft, en geen spaargeld buiten een doel: dan blijft alleen het salaris over (je noodfonds telt nooit) */
    await page.evaluate(() => { for (const a of rekBetaal()) SET.manualBal[a] = Math.round(bpRekeningen().rek.find((r) => r.acc === a).nodig * 100) / 100;
      for (const a of n26SavingsAccounts()) SET.manualBal[a] = 0; save(); runMemoVergeten(); });
    const P = await plan(page);
    expect(P.gedekt).toBe(false); expect(P.tekort).toBe(550 + 446 + 148);
    expect(P.b.flatMap((b) => b.br).every((x) => x[0] === 'salaris')).toBe(true);
    const kop = await page.evaluate(() => { openKanIkBetalen(); return document.querySelector('[data-betaalplan] [data-bpkopstand]').textContent; });
    expect(kop).toBe('niet gedekt: €1.144 tekort op 28 dec');
  });

  test('b · de afschrijfrekening geraden uit je geschiedenis, met reden; de stap vervalt als de bron die rekening is', async ({ page }) => {
    await S.boot(page);
    const P = await plan(page);
    expect(P.b.map((b) => [b.res, b.af, b.reden])).toEqual([['kla', S.BET, 'zoals je vorige Klarna Bank AB-betalingen'], ['iko', S.BET, 'zoals IKEA BV op 4 dec'], ['ikw', S.LEEF, 'zoals IKEA op 12 dec'], ['adv', S.RESV, 'zoals Advocaat Smit op 20 nov']]);
    /* Ikea winkel gaat van Leefgeld af en de eerste bron is de buffer op Leefgeld: daarvoor is geen overboeking */
    expect(P.ov.filter((o) => o.betaling.startsWith('ikw')).map((o) => o.van)).toEqual([S.BET, S.MAIN]);
    expect(P.ov.some((o) => o.van === o.naar)).toBe(false);
    expect(P.ov.length).toBe(2 + 2 + 2 + 1);
  });

  test('b2 · zonder geschiedenis vraagt de rij van welke rekening het afgaat; je keuze geldt voor de post en de partij', async ({ page }) => {
    await S.boot(page, { zonderGeschiedenis: true });
    const r = await page.evaluate(() => { openKanIkBetalen(); const B = document.querySelector('[data-betaalplan]');
      return { vragen: B.querySelectorAll('[data-bpvraag]').length, uit: B.querySelector('[data-bpbevestig]').disabled, wacht: betaalPlan().overboekingen.filter((o) => o.wacht).length }; });
    expect(r.vragen).toBe(3); expect(r.uit).toBe(true); expect(r.wacht).toBeGreaterThan(0);
    const k = await page.evaluate((LEEF) => { bpKiesRek('kla'); const lijst = !!document.querySelector('[data-bpkies="kla"]');
      document.querySelector(`[data-bpkies="kla"] [data-bpkiesrek="${LEEF}"]`).click(); const P = betaalPlan();
      return { lijst, af: P.betalingen.find((b) => b.res === 'kla').afschrijf, reden: P.betalingen.find((b) => b.res === 'kla').afReden, partij: (SET.bpPartijRek || {}).KLARNABANKAB, post: (SET.bpRek || {}).kla,
        geenLeef: P.overboekingen.filter((o) => o.betaling.startsWith('kla')).every((o) => o.van !== LEEF) }; }, S.LEEF);
    expect(k).toEqual({ lijst: true, af: S.LEEF, reden: 'jouw keuze', partij: S.LEEF, post: S.LEEF, geenLeef: true });
  });

  test('c · compact: een kop op een regel, hooguit drie rijen zichtbaar, de rest achter nog N; past op 390 × 844', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await S.boot(page, { extra: 8000 });
    const r = await page.evaluate(() => { openKanIkBetalen(); const B = document.querySelector('[data-betaalplan]'), kop = B.querySelector('[data-bpkop]');
      const zicht = [...B.querySelectorAll('[data-bprij]')].filter((x) => x.getBoundingClientRect().height > 0).length;
      const lh = parseFloat(getComputedStyle(kop.firstElementChild).lineHeight) || 18;
      return { kop: kop.textContent, kopH: kop.getBoundingClientRect().height, lh, stand: B.querySelector('[data-bpkopstand]').textContent, zicht, meer: (B.querySelector('[data-bpmeer]') || {}).textContent,
        kap: +document.querySelector('[data-liqvak="0"]').dataset.reklaagst, laag: +B.querySelector('[data-bplaag]').dataset.bplaag, h: B.getBoundingClientRect().height, kort: [...B.querySelectorAll('[data-bpkort]')].map((x) => x.textContent), knop: B.querySelector('[data-bpovtel]').textContent, sw: B.scrollWidth - B.clientWidth }; });
    expect(r.kop).toBe('Komende betalingen · 4 · €2.608');
    expect(r.kopH).toBeLessThanOrEqual(r.lh + 1);
    expect(r.stand).toMatch(/^✓ gedekt zonder je noodfonds · laagst €[\d.]+ op \d+ \w+$/);
    expect(r.laag).toBe(r.kap);   // een projectie (v557: per betaalrekening): de laagste stand van het plan is die van de kop
    expect(r.zicht).toBe(3); expect(r.meer).toBe('nog 1: Advocaat ▾');
    expect(r.kort).toEqual(['uit doel + 1', 'Leefgeld + 1', 'buffer Leefgeld + 2', 'uit salaris']);
    expect(r.knop).toBe('Bevestig eerst van welke rekening 4 betalingen afgaan');
    expect(r.h).toBeLessThanOrEqual(844 - 72); expect(r.sw).toBeLessThanOrEqual(0);
    const open = await page.evaluate(() => { bpOpen('kla|2026-12-28'); const D = document.querySelector('[data-bpdetail="kla|2026-12-28"]');
      bpWaaromToggle(); const W = document.querySelector('[data-bpwaaromtekst]').textContent; bpNaToggle(); const N = document.querySelector('[data-bpnadetail]').textContent;
      return { bronnen: [...D.querySelectorAll('[data-bpbron]')].map((x) => [x.dataset.bpbron, +x.dataset.bedrag]), af: D.querySelector('[data-bpafschrijf]').textContent, W, N }; });
    expect(open.bronnen).toEqual([['doel', 463], ['overschot', 87]]);
    expect(open.af).toBe('schrijft af van Betaalrekening › · zoals je vorige Klarna Bank AB-betalingen');
    for (const k of ['a.', 'b.', 'c.', 'd.', 'e.', 'noodfonds nooit']) expect(open.W).toContain(k);
    expect(open.N).toContain('Inrichting woning: vrij €463 → €0');
  });
  test('c2 · op 360 px blijven de kop en de stand elk een regel, zonder overloop', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await S.boot(page);
    const r = await page.evaluate(() => { openKanIkBetalen(); const B = document.querySelector('[data-betaalplan]'), lh = (e) => parseFloat(getComputedStyle(e).lineHeight) || 18;
      const k = B.querySelector('[data-bpkop]'), st = B.querySelector('[data-bpkopstand]');
      return { kop: k.getBoundingClientRect().height <= lh(k.firstElementChild) + 1, st: st.getBoundingClientRect().height <= lh(st) + 1, title: st.title === st.textContent && st.title.length > 20, sw: B.scrollWidth - B.clientWidth }; });
    expect(r).toEqual({ kop: true, st: true, title: true, sw: 0 });
  });
});

test.describe('v553 ronde 2 · een projectie, een salarisdag', () => {
  /* v557 (gemigreerd): de kop en het plan noemen de laagste stand van de krapste REKENING (rekLaagstePerRek); alle betaalrekeningen samen staan
     eronder. In deze stand past elke rekening, dus de stand zegt gedekt. */
  test('j · de vakken en het plan noemen hetzelfde laagste punt en dezelfde salarisdag; zonder en met plan staan beide als ze verschillen', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { openKanIkBetalen(); const sh = document.querySelector('#kanIkBetalen'), B = sh.querySelector('[data-betaalplan]'), P = betaalPlan(), L0 = liqVooruit(liqKeuzeHuidig().opties || {});
      const V0 = sh.querySelector('[data-liqvak="0"]'), KR = rekLaagstePerRek(liqVooruit({ plan: { betalingen: P.betalingen } }))[0], Z = sh.querySelector('[data-liqzonderplan]');
      return { kap: +V0.dataset.reklaagst, kapDag: V0.dataset.rekdag, vak: KR.laagst, samen: +V0.dataset.krapbetaal, laag: +B.querySelector('[data-bplaag]').dataset.bplaag, laagDag: B.querySelector('[data-bplaag]').dataset.bplaagdag,
        stand: B.querySelector('[data-bpkopstand]').textContent, s1: P.s1, sal: liqVooruit({}).sal[0], zonder: Z ? +Z.querySelector('[data-liqzonderbedrag]').dataset.liqzonderbedrag : null, met: Z ? +Z.querySelector('[data-liqmetbedrag]').dataset.liqmetbedrag : null,
        z0: L0.krap.betaal, zin: sh.querySelector('[data-liqresuitleg]').textContent }; });
    expect(r.laag).toBe(r.kap); expect(r.laagDag).toBe(r.kapDag); expect(r.vak).toBe(r.kap);
    expect(r.s1).toBe(r.sal); expect(r.kapDag < r.s1).toBe(true);
    expect(r.stand).toMatch(/^✓ gedekt zonder je noodfonds · laagst €[\d.]+ op \d+ \w+$/);
    expect([r.zonder, r.met]).toEqual([r.z0, r.samen]); expect(r.zonder).not.toBe(r.met);
    expect(r.zin).toBe('In Reserveren staat €0; de rest (€2.608) dekt je plan hieronder.');
  });

  test('k · een geraden rekening is een voorstel; de rij toont dat hij op bevestiging wacht, en pas na bevestigen kan het plan vastgelegd worden', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { openKanIkBetalen(); const B = () => document.querySelector('[data-betaalplan]');
      const o = { wacht: [...B().querySelectorAll('[data-bprij]')].map((x) => x.dataset.bpwacht), voorstel: B().querySelector('[data-bprij] [data-bpvoorstel]').textContent, uit: B().querySelector('[data-bpbevestig]').disabled };
      B().querySelector('[data-bprij] [data-bpbevestigrek]').click(); o.na = [...B().querySelectorAll('[data-bprij]')].map((x) => x.dataset.bpwacht); o.eerste = B().querySelector('[data-bprij]').querySelector('.small:nth-child(2)') ? 1 : 1;
      for (const b of betaalPlan().betalingen) if (b.afBron === 'geschiedenis') bpRekZet(b.res, b.afschrijf); o.aan = !B().querySelector('[data-bpbevestig]').disabled; return o; });
    expect(r.wacht).toEqual(['1', '1', '1', '1']); expect(r.voorstel).toBe('Betaalrekening? · zoals je vorige Klarna Bank AB-betalingen'); expect(r.uit).toBe(true);
    expect(r.na).toEqual(['0', '1', '1', '1']); expect(r.aan).toBe(true);
  });
});

test.describe('v553 · deel A, je plan vastleggen', () => {
  test('d · "Dit is mijn plan" zet de overboekingen in Jouw stappen; een dag vooraf een melding; een passende overboeking vinkt de stap af', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-27' });
    await bevestigAlles(page);
    const r = await page.evaluate(() => { openKanIkBetalen(); document.querySelector('[data-bpbevestig]').click(); const sh = document.querySelector('#kanIkBetalen');
      const st = [...sh.querySelectorAll('[data-liqstap^="bp:"]')], OV = SET.betaalPlan.plan.overboekingen;
      return { vast: !!sh.querySelector('[data-bpvast]'), n: st.length, nOv: OV.length, morgen: OV.filter((o) => o.voor <= '2026-12-28').length, eerste: st[0].textContent, stand: st[0].dataset.liqstapstand,
        meld: bpMeldingen().map((x) => x.naam), opvalt: gripZienOpvaltItems({ kies: [], sym: [] }).filter((x) => x.soort === 'bpstap').length }; });
    expect(r.vast).toBe(true); expect(r.n).toBe(r.nOv); expect(r.n).toBeGreaterThan(1);
    expect(r.eerste).toMatch(/vóór 28 dec · €463 .+ → Betaalrekening/); expect(r.stand).toBe('nog');
    expect(r.meld[0]).toMatch(/^Morgen: €463 van .+ naar Betaalrekening$/); expect(r.opvalt).toBe(r.morgen); expect(r.morgen).toBeGreaterThan(0);
    const k = await page.evaluate(({ BET }) => { const o = SET.betaalPlan.plan.overboekingen[0];
      const add = (acc, a) => { const t = { id: 'v553ov' + acc.slice(-4) + Math.round(a), date: '2026-12-27', amount: a, acc, name: 'Eigen rekening', desc: 'Overboeking eigen rekening', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); return t; };
      const u = add(o.van, -463), w = add(BET, 463); save(); runMemoVergeten(); const S = bpStapStand(o, SET.betaalPlan.op);
      return { stand: S.stand, tx: S.tx === u.id, meld: bpMeldingen().length, morgen: SET.betaalPlan.plan.overboekingen.filter((x) => x.voor <= '2026-12-28').length }; }, { BET: S.BET });
    expect([k.stand, k.tx, k.meld]).toEqual(['klaar', true, k.morgen - 1]);
  });

  test('e · verandert er iets, dan rekent het plan opnieuw en meldt het wat er anders is; het vastgelegde plan blijft tot jij bevestigt', async ({ page }) => {
    await S.boot(page);
    await bevestigAlles(page);
    const r = await page.evaluate(() => { bpBevestig(); const v0 = SET.betaalPlan.vinger, ov0 = JSON.stringify(SET.betaalPlan.plan.overboekingen);
      SET.reserveringen.find((x) => x.id === 'iko').bedrag = 500; save(); runMemoVergeten(); openKanIkBetalen(); const B = document.querySelector('[data-betaalplan]');
      const o = { ver: !!B.querySelector('[data-bpveranderd]'), verschil: [...B.querySelectorAll('[data-bpverschil]')].map((x) => x.textContent), knop: B.querySelector('[data-bpbevestig]').textContent,
        stil: SET.betaalPlan.vinger === v0 && JSON.stringify(SET.betaalPlan.plan.overboekingen) === ov0 };
      B.querySelector('[data-bpbevestig]').click(); o.na = SET.betaalPlan.vinger !== v0 && !document.querySelector('[data-bpveranderd]'); return o; });
    expect(r.ver).toBe(true); expect(r.stil).toBe(true);
    expect(r.verschil[0]).toBe('· IKEA bestelling: €446 wordt €500');
    expect(r.knop).toBe('Nieuwe versie bevestigen'); expect(r.na).toBe(true);
  });
});

test.describe('v553 · deel B, herkennen en splitsen', () => {
  const klarna = (page, d, naam, bedrag) => page.evaluate(({ d, naam, bedrag, BET }) => { const t = { id: 'v553kl' + d + naam.slice(0, 3), date: d, amount: -bedrag, acc: BET, name: naam, desc: naam, typ: '', ref: '', src: 'csv', accName: '', refNums: [] };
    categorize(t); OVR[t.id] = 'shopping'; TX.push(t); save(); runMemoVergeten(); return t.id; }, { d, naam, bedrag, BET: S.BET });

  test('f · een partij en een vervaldag ± 7 dagen herkennen de afschrijving en vragen een keer; ja zet de post op betaald en stelt de verdeling voor', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-30' });
    await bevestigAlles(page);
    await page.evaluate(() => bpBevestig());
    await klarna(page, '2027-01-06', 'Klarna Bank AB', 550);   // 9 dagen na 28 dec: buiten de marge
    await klarna(page, '2026-12-29', 'Bol.com', 550);   // een andere partij
    expect(await page.evaluate(() => resHerkenVragen().length)).toBe(0);
    const id = await klarna(page, '2026-12-29', 'Klarna Bank AB', 550);
    const r = await page.evaluate((id) => { const Q = resHerkenVragen(); const uitRes0 = uitReserveringBedrag(TX.find((t) => t.id === id)); openGegevensVragen(Q[0].qkey);
      const kop = document.querySelector('[data-gegevensvraag="resherken"]').textContent; document.querySelector('[data-resherkenantw="ja"]').click();
      const sh = document.querySelector('#verdeelSheet'); return { n: Q.length, res: Q[0].v.id, tx: Q[0].t.id === id, uitRes0, kop, betaald: (SET.resBetaald || {}).kla, voorstel: !!sh.querySelector('[data-verdeelvoorstel]'),
        doel: sh.querySelector('[data-verdeeldoel]').value, doelB: sh.querySelector('[data-verdeeldoelbedrag]').value, pot: +sh.querySelector('[data-verdeelpotje]').dataset.verdeelpotje,
        opgeslagen: !!(SET.txVerdeling || {})[id], nogEens: resHerkenVragen().length }; }, id);
    expect(r.n).toBe(1); expect(r.res).toBe('kla'); expect(r.tx).toBe(true); expect(r.uitRes0).toBe(0);
    expect(r.kop).toContain('€550 van Klarna Bank AB op 29 dec · is dit Inrichting woning (Klarna)?');
    expect(r.betaald.tx).toBe(id);
    expect([r.voorstel, r.doel, r.doelB, r.pot, r.opgeslagen]).toEqual([true, 'iw', '463', 87, false]);
    expect(r.nogEens).toBe(0);
    const z = await page.evaluate((id) => { document.querySelector('[data-verdeelbevestig]').click(); const t = TX.find((x) => x.id === id), V = txVerdeling(t);
      return [V.doelBedrag, V.res, V.potje, uitDoelBedrag(t), uitgaveNorm(t)]; }, id);
    expect(z).toEqual([463, 0, 87, 463, 87]);
  });

  test('f2 · nee onthoudt het antwoord en vraagt niet opnieuw', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-30' });
    await klarna(page, '2026-12-29', 'Klarna Bank AB', 550);
    const r = await page.evaluate(() => { const q = resHerkenVragen()[0]; resHerkenZet(q.t.id, q.v.id, false); return { n: resHerkenVragen().length, betaald: !!(SET.resBetaald || {}).kla, k: SET.resHerken[q.t.id].keuze }; });
    expect(r).toEqual({ n: 0, betaald: false, k: 'nee' });
  });

  test('g · een verdeling: doel + reservering + potje = het bedrag; het potjesdeel telt in de categorie; het doel niet verder dan vrij', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-30' });
    const id = await klarna(page, '2026-12-29', 'Klarna Bank AB', 550);
    const r = await page.evaluate((id) => { const t = TX.find((x) => x.id === id), m = '2026-12', c0 = catSpendMap(m).shopping || 0;
      const te = zetVerdeling(id, 'iw', 500, 0); const ok = zetVerdeling(id, 'iw', 300, 100); const over = zetVerdeling(id, 'iw', 300, 300);
      const V = txVerdeling(t), c1 = catSpendMap(m).shopping || 0, W = eruitVenster('2026-12-22', '2026-12-30');
      return { te, ok, over, d: uitDoelBedrag(t), res: uitReserveringBedrag(t), pot: uitgaveNorm(t), som: V.doelBedrag + V.res + V.potje, verschil: Math.round((c0 - c1) * 100) / 100,
        doelRij: Math.round((W.perDoel.iw || {}).c || 0), resRij: Math.round(W.resTx.filter((x) => x.id === id).reduce((a, x) => a + uitReserveringBedrag(x), 0)), vrij: vrijDoel('iw') }; }, id);
    expect(r.te).toBe('In het doel is € 463,00 vrij.'.replace('€ ', '€'));
    expect(r.ok).toBe(null); expect(r.over).toMatch(/^Samen /);
    expect([r.d, r.res, r.pot, r.som]).toEqual([300, 100, 150, 550]);
    expect(r.verschil).toBe(400);   // alleen het potjesdeel (150) telt nog in Shopping
    expect([r.doelRij, r.resRij]).toEqual([300, 100]);
    expect(r.vrij).toBe(163);
  });

  test('h · oude boekingen blijven precies zoals ze waren: alleen uit een doel, alleen uit een reservering, en beide (de reservering wint)', async ({ page }) => {
    await S.boot(page, { dag: '2026-12-30' });
    const a = await klarna(page, '2026-12-23', 'Winkel A', 100), b = await klarna(page, '2026-12-24', 'Winkel B', 100), c = await klarna(page, '2026-12-25', 'Winkel C', 100);
    const r = await page.evaluate(({ a, b, c }) => { SET.uitDoel = { [a]: { doel: 'iw', bedrag: 60 }, [c]: { doel: 'iw', bedrag: 40 } }; SET.uitReservering = { [b]: 70, [c]: 30 }; save(); runMemoVergeten();
      const f = (id) => { const t = TX.find((x) => x.id === id); return [uitDoelBedrag(t), uitReserveringBedrag(t), uitgaveNorm(t), txVerdeling(t)]; }; return [f(a), f(b), f(c)]; }, { a, b, c });
    expect(r).toEqual([[60, 0, 40, null], [0, 70, 30, null], [0, 30, 70, null]]);
  });

  test('i · de editor: een partij met voorstellen uit je geschiedenis (niets voorgeselecteerd) en een doel; bewaard bij opslaan', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { openReservering('ikw'); const vs = [...document.querySelectorAll('[data-respartijkies]')].map((x) => x.textContent), veld0 = document.querySelector('[data-respartij]').value;
      document.querySelector('[data-respartij]').value = ''; openReservering('kla'); const v1 = document.querySelector('[data-respartij]').value; document.querySelector('#rDoel').value = 'iw'; saveReservering('kla');
      const k = resLijst().find((x) => x.id === 'kla'); openReservering(''); document.querySelector('#rNaam').value = 'Nieuw'; const vs2 = document.querySelectorAll('[data-respartijkies]').length;
      return { vs, veld0, v1, partij: k.partij, doel: k.doel, vs2 }; });
    expect(r.vs).toEqual(['IKEA', 'IKEA BV']); expect(r.veld0).toBe('IKEA');
    expect([r.v1, r.partij, r.doel]).toEqual(['Klarna Bank AB', 'Klarna Bank AB', 'iw']);
    expect(r.vs2).toBe(0);
  });
});
