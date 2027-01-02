/* v551y: een salaris dat binnenkomt voor de start van de volgende periode hoort bij de volgende periode. Stand tests/v523-stand.js
   (GECONSTRUEERD) met het decembersalaris op ma 21 dec, drie dagen voor de start van de periode op do 24 dec; de lopende periode is 24 nov –
   23 dec. Op het toestel legt periodeBudget() het budget van de lopende periode vast op de eerste dag (SET.periodeBudgetVast); de stand
   boot elke dag vers, dus de tests geven die vastlegging van 20 dec mee aan de latere dagen, zoals een toestel dat zou bewaren. */
const { test, expect } = require('./klok');
const S = require('./v523-stand');

async function boot(page, dag, vast, extra) {
  await S.boot(page, { salDec: '2026-12-21', dag });
  await page.evaluate(({ vast, extra }) => {
    if (vast) SET.periodeBudgetVast = vast;
    if (extra && extra.res) SET.reserveringen = (SET.reserveringen || []).concat(extra.res);
    save(); window._rekV = null; try { runMemoVergeten(); } catch (_) {} window._gripCyc = null; render();
  }, { vast: vast || null, extra: extra || null });
}
const meet = (page) => page.evaluate(() => { const T = periodeTegelData(), PB = periodeBudget(), BB = gripBudgetBalkData(), V = maandVooruit();
  let E = null; try { E = allesEruitGing(); } catch (_) {}
  return { P: T.P.start, ink: T.ink, PB: { tot: Math.round(PB.totaal), vast: Math.round(PB.vast.totaal), start: PB.start }, BB: { Bud: BB.Bud, kop: BB.kop }, Vbudget: V.budget,
    noemer: E ? eruitNoemers(E).sal : null, lagenPer: (() => { try { const L = lagenPeriode(); return L && L.start; } catch (_) { return null; } })(), vast: JSON.parse(JSON.stringify(SET.periodeBudgetVast || {})) }; });

test.describe('v551y · salaris voor de periodestart', () => {
  test('1. "Binnen deze periode" telt het salaris van de volgende periode niet; het staat apart en de percentages rekenen met een salaris', async ({ page }) => {
    await boot(page, '2026-12-20');
    const voor = await meet(page);
    await boot(page, '2026-12-22');
    const na = await meet(page);
    expect(na.P).toBe('2026-11-24');
    expect(na.ink.salaris).toBe(voor.ink.salaris); expect(na.ink.totaal).toBe(voor.ink.totaal);
    expect(na.ink.volgend).toMatchObject({ bedrag: 5216, datum: '2026-12-21' });
    expect(na.noemer).toBe(voor.ink.salaris);   // "Uit inkomen · N% van je salaris" met een salaris
    const ui = await page.evaluate(() => { go('ins'); renderIns(); const v = document.getElementById('insVolgendSalaris'), k = document.getElementById('insInkomen');
      return { v: v ? v.textContent.replace(/\s+/g, ' ').trim() : '', k: k ? +k.dataset.insinkomen : null }; });
    expect(ui.v).toBe('Volgend salaris al binnen · €5.216 (21 dec) ›');
    expect(ui.k).toBe(voor.ink.totaal);
    /* vanaf de eerste dag van de nieuwe periode telt het salaris daar */
    await boot(page, '2026-12-24');
    const nw = await meet(page);
    expect(nw.P).toBe('2026-12-24'); expect(nw.ink.salaris).toBe(5216); expect(nw.ink.volgend).toBe(null);
  });

  test('2. periodeBudget, de budgetregel en "verwacht" blijven tot de laatste dag van de lopende periode die van voor het salaris', async ({ page }) => {
    await boot(page, '2026-12-20');
    const voor = await meet(page);
    expect(voor.PB.start).toBe('2026-11-24');
    for (const dag of ['2026-12-21', '2026-12-23']) {
      await boot(page, dag, voor.vast);
      const r = await meet(page);
      expect([dag, r.PB]).toEqual([dag, voor.PB]);
      expect([dag, r.BB.Bud, r.Vbudget]).toEqual([dag, voor.BB.Bud, voor.Vbudget]);
      expect([dag, r.lagenPer]).toEqual([dag, '2026-11-24']);
      expect(await page.evaluate(() => periodeMoment().soort)).toBe('vroeg');
      /* de sheet die de komende periode bevestigt rekent nog met de komende periode */
      expect(await page.evaluate(() => periodeBudget(rekVoorstel(), { komend: true }).start)).toBe('2026-12-24');
    }
    /* ook zonder vastlegging: de lopende periode */
    await boot(page, '2026-12-22');
    expect((await meet(page)).PB.start).toBe('2026-11-24');
    await boot(page, '2026-12-24', voor.vast);
    const nw = await meet(page);
    expect(nw.PB.start).toBe('2026-12-24'); expect(nw.BB.Bud).toBe(nw.PB.tot);
  });

  test('3. de melding op de salarisdag noemt hetzelfde bedrag als de kaart, met en zonder "uit het salaris van die maand"', async ({ page }) => {
    const post = { id: 'rnot', naam: 'Notaris', bedrag: 1400, vervalmaand: '2027-01', dag: 25, intervalM: 0 };
    for (const res of [post, Object.assign({}, post, { uitSalaris: true })]) {
      await boot(page, '2026-12-21', null, { res: [res] });
      const r = await page.evaluate(() => { const n = scoreNotifs().find((x) => String(x.key).startsWith('salary-')), D = salKaartData(rekVoorstel());
        return { l2: n ? n.l2 : null, act: n ? n.act : null, v: Math.round(D.opzijMinder) }; });
      const verwacht = r.v < 0 ? `Uit spaargeld nodig €${(-r.v).toLocaleString('nl-NL')} · bekijk de verdeling` : `Opzij €${r.v.toLocaleString('nl-NL')} · bekijk de verdeling`;
      expect([res.uitSalaris || false, r.l2]).toEqual([res.uitSalaris || false, verwacht]);
      expect(r.act).toBe("openSalVerdeling('salverdeling')");
      r.uit = res.uitSalaris; (test.info().annotations).push({ type: 'opzij', description: `${!!res.uitSalaris}: ${r.v}` });
    }
    const a = test.info().annotations.filter((x) => x.type === 'opzij').map((x) => x.description);
    expect(a[0]).not.toBe(a[1].replace('true', 'false'));   // invoer: "uit het salaris van die maand" verschuift het bedrag
    /* bij een tekort */
    await boot(page, '2026-12-21');
    const t = await page.evaluate(({ MAIN, BET, LEEF }) => { SET.manualBal = Object.assign({}, SET.manualBal, { [MAIN]: 0, [BET]: -3000, [LEEF]: -1000 }); save(); window._rekV = null; runMemoVergeten();
      const n = scoreNotifs().find((x) => String(x.key).startsWith('salary-')), D = salKaartData(rekVoorstel()); return { l2: n.l2, v: Math.round(D.opzijMinder) }; }, { MAIN: S.MAIN, BET: S.BET, LEEF: S.LEEF });
    expect(t.v).toBeLessThan(0);
    expect(t.l2).toBe(`Uit spaargeld nodig €${(-t.v).toLocaleString('nl-NL')} · bekijk de verdeling`);
  });
});

/* v551y-2: de stand van het toestel op 21 dec, nagebouwd (GECONSTRUEERD, geen echte bedragen): het salaris komt binnen met extra (vakantiegeld) en
   een automatische regel zet dezelfde dag een deel door naar Leefgeld en naar Reserveringen; de saldi lopen mee met de boekingen. Op de dag van
   het salaris leg je een nieuwe afspraak vast (SET.salVerdeling, met de vorige in .vorige, zoals salVerdelingZet dat doet). */
async function bootBinnen(page, dag, o) {
  o = o || {};
  await S.boot(page, { dag });
  return page.evaluate(({ dag, o, MAIN, LEEF, BET, RES, SPAAR }) => {
    const add = (acc, d, a, n, ds, cat) => { const t = { id: 'v551y2' + acc.slice(-4) + d + n.replace(/\W/g, '') + Math.round(Math.abs(a) * 100), date: d, amount: a, acc, name: n, desc: ds, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    SET.manualBal[MAIN] = 18;
    if (dag >= '2026-12-21') {
      add(MAIN, '2026-12-21', 6713.89, 'Werkgever', 'SALARIS LOON');
      add(MAIN, '2026-12-21', -2000, 'Income Sorter', 'From Salaris to Leefgeld', 'intern'); add(LEEF, '2026-12-21', 2000, 'Income Sorter', 'From Salaris to Leefgeld', 'intern');
      add(MAIN, '2026-12-21', -309, 'Income Sorter', 'From Salaris to Reserveringen', 'intern'); add(RES, '2026-12-21', 309, 'Income Sorter', 'From Salaris to Reserveringen', 'intern');
      SET.manualBal[MAIN] += 6713.89 - 2309; SET.manualBal[LEEF] += 2000; SET.manualBal[RES] += 309;
      /* v551y-3: een open overboeking die op 22 dec alsnog gebeurt, en (o.af) de rest van de afspraak op 23 dec plus een bevestigde periode */
      if (o.bet && dag >= '2026-12-22') { add(MAIN, '2026-12-22', -500, 'Eigen overboeking', 'OVERBOEKING NAAR BETAALREKENING', 'intern'); add(BET, '2026-12-22', 500, 'Eigen overboeking', 'OVERBOEKING VAN SALARISREKENING', 'intern'); SET.manualBal[MAIN] -= 500; SET.manualBal[BET] += 500; }
      if (o.af && dag >= '2026-12-23') { add(MAIN, '2026-12-23', -3571, 'Eigen overboeking', 'OVERBOEKING NAAR BETAALREKENING', 'intern'); add(BET, '2026-12-23', 3571, 'Eigen overboeking', 'OVERBOEKING VAN SALARISREKENING', 'intern');
        add(MAIN, '2026-12-23', -82, 'Eigen overboeking', 'OVERBOEKING NAAR SPAARREKENING', 'intern'); add(SPAAR, '2026-12-23', 82, 'Eigen overboeking', 'OVERBOEKING VAN SALARISREKENING', 'intern');
        SET.manualBal[MAIN] -= 3653; SET.manualBal[BET] += 3571; SET.manualBal[SPAAR] = (+SET.manualBal[SPAAR] || 0) + 82; SET.periodeBevestigd = Object.assign({}, SET.periodeBevestigd, { '2026-12': true }); }
      for (const a of [MAIN, BET, LEEF, RES, SPAAR]) SET.manualBalDatum[a] = dag;
      if (o.afspraak) { const v = SET.salVerdeling; SET.salVerdeling = Object.assign({}, v, { op: '2026-12-21', ym: '2026-12', salYM: '2026-12', rek: { [MAIN]: 5, [BET]: 4071, [LEEF]: 1917 }, opzij: 82, reserveringen: 273, start: '2026-12-21', eind: '2027-01-24', vorige: { rek: v.rek, opzij: v.opzij, reserveringen: v.reserveringen, op: v.op } }); }
    }
    if (o.vast) SET.periodeBudgetVast = o.vast;
    TX.sort((a, b) => a.date.localeCompare(b.date)); save(); buildAccMeta(); runMemoVergeten(); window._rekV = null; window._gripCyc = null;
    return JSON.parse(JSON.stringify(SET.periodeBudgetVast || {}));
  }, { dag, o, MAIN: S.MAIN, LEEF: S.LEEF, BET: S.BET, RES: S.RES, SPAAR: S.SPAAR });
}
const marge = (page) => page.evaluate(() => { const M = margeData(); return { marge: M.marge, over: M.over, uit: M.vastBet + M.potGemeten, besch: (M.lagen.find((l) => l.k === 'beschermen') || {}).plan, res: (M.lagen.find((l) => l.k === 'reserveren') || {}).plan,
  tegel: (() => { go('maand'); gripKiesTab('zien'); const e = document.querySelector('#gripTop'); return e ? +e.dataset.over : null; })() }; });

test.describe('v551y-2 · na het salaris', () => {
  test('4. de Marge volgt tot en met 23 dec de lopende periode, ook na een nieuwe afspraak op de dag van het salaris', async ({ page }) => {
    const vast = await bootBinnen(page, '2026-12-20');
    const voor = await marge(page);
    expect(voor.besch).toBeGreaterThan(1000);
    for (const dag of ['2026-12-21', '2026-12-23']) {
      await bootBinnen(page, dag, { afspraak: true, vast });
      const r = await marge(page);
      /* invoer: de nieuwe afspraak staat er echt, met een ander plan */
      expect(await page.evaluate(() => SET.salVerdeling.opzij)).toBe(82);
      expect([dag, r.besch, r.res]).toEqual([dag, voor.besch, voor.res]);
      /* gelijk aan de dag voor het salaris, op de uitgaven van die dagen na */
      expect([dag, Math.abs(r.marge - voor.marge) <= Math.abs(r.uit - voor.uit) + 1]).toEqual([dag, true]);
      expect([dag, r.tegel]).toEqual([dag, Math.round(r.over)]);   // v568: het hoofdbedrag op Zien
    }
    /* vanaf de nieuwe periode geldt de nieuwe afspraak */
    await bootBinnen(page, '2026-12-24', { afspraak: true, vast });
    const nw = await marge(page);
    expect(nw.besch).toBe(82); expect(nw.res).toBe(273);
  });

  test('5. de verdeling na binnenkomst: wat al doorging is verdeeld, opzij is de rest, en de regels tellen op tot het werkelijke salaris', async ({ page }) => {
    await bootBinnen(page, '2026-12-21', { afspraak: true });
    const r = await page.evaluate(({ LEEF, RES, MAIN }) => {
      SET.salSplit = { vast: 5216, key: salBron().key, naam: 'Werkgever', vergAan: false, marge: 50 }; save(); runMemoVergeten(); window._rekV = null;
      const P = rekVoorstel(), N = salNaBinnen(P), A = salAfspraakBedragen(P, {}), R = salNaBinnenRegels(P, A), D = salKaartData(P);
      const anders = P.rek.filter((x) => !x.sal).reduce((a, x) => a + Math.round(A.B[x.acc]), 0);
      window._salv = { key: 't', hoe: {} }; renderSalVerdeling();
      const sh = document.getElementById('salVerdeling'), ov = sh.querySelector('[data-salvoverschot]');
      const n = scoreNotifs().find((x) => String(x.key).startsWith('salary-'));
      let kaart = null; try { const M = salVerdelingMelding(); kaart = M && M.A ? M.R.map((x) => [x.k, x.nu]) : null; } catch (_) {}
      return { nu: P.nu, verwacht: Math.round(P.salaris), alWeg: N.alWeg, T: A.T.salaris, teverdelen: +sh.querySelector('[data-salvfeit]').dataset.teverdelen,
        routeSom: +sh.querySelector('[data-salvroute]').dataset.salvroutesom, regels: R.regels, som: R.som,
        leef: Math.round(A.B[LEEF]), ov: ov ? +ov.dataset.salvoverschot : null, opzij: Math.round(A.opzij), saldoSal: N.saldoSal, keep: N.keep, res: Math.round(A.res), anders,
        kaartOpzij: D.opzijMinder, melding: n ? n.l2 : null, salKaart: kaart, B: Object.fromEntries(Object.entries(A.B).map(([a, v]) => [a, Math.round(v)])) };
    }, { LEEF: S.LEEF, RES: S.RES, MAIN: S.MAIN });
    expect(r.nu).toBe(true);
    /* invoer: het verwachte salaris is het vaste salaris, niet het werkelijke */
    expect(r.verwacht).toBe(5216);
    expect(r.alWeg).toEqual({ [S.LEEF]: 2000, [S.RES]: 309 });
    expect(r.T).toBe(6714); expect(r.teverdelen).toBe(6714);
    expect(r.som).toBe(6714); expect(r.routeSom).toBe(6714);
    expect(r.regels.find((x) => x.k === 'al:' + S.LEEF).bedrag).toBe(2000);
    /* Leefgeld heeft genoeg: EUR 0 erbij, en het overschot apart */
    expect(r.leef).toBe(0); expect(r.ov).toBeGreaterThan(0);
    /* opzij = wat er op de salarisrekening overblijft na de overboekingen, de reserveringen en wat er blijft staan */
    expect(r.opzij).toBe(r.saldoSal - r.anders - r.res - r.keep);
    expect(r.regels.find((x) => x.k === '__opzij').bedrag).toBe(r.opzij);
    /* kaart, melding en "Salaris binnen" noemen dezelfde bedragen als de sheet */
    expect(r.kaartOpzij).toBe(r.opzij);
    expect(r.melding).toBe(`Opzij €${r.opzij.toLocaleString('nl-NL')} · bekijk de verdeling`);
    expect(r.salKaart).not.toBe(null);
    for (const [k, v] of r.salKaart) expect([k, v]).toEqual([k, k === '__opzij' ? r.opzij : k === '__res' ? r.res : r.B[k]]);
  });

  test('7. de verdeling na binnenkomst geldt van de stortingsdag tot het volgende salaris, ook na de periodestart, bijgewerkt met wat er sindsdien doorging', async ({ page }) => {
    const meetV = () => page.evaluate(() => {
      SET.salSplit = { vast: 5216, key: salBron().key, naam: 'Werkgever', vergAan: false, marge: 50 }; save(); runMemoVergeten(); window._rekV = null;
      const P = salVerdeelP(), N = salNaBinnen(P), G = rekVoorstel(); if (!N) return { nu: P.nu, start: P.start, N: null };
      const A = salAfspraakBedragen(P, {}), R = salNaBinnenRegels(P, A);
      window._salv = { key: 't', hoe: {} }; renderSalVerdeling();
      const sh = document.getElementById('salVerdeling');
      let kaart = null; try { const M = salVerdelingMelding(); kaart = M && M.A ? M.R.map((x) => [x.k, x.nu]) : null; } catch (_) {}
      return { nu: P.nu, start: P.start, N: true, glob: [G.nu, G.start], alWeg: N.alWeg, T: A.T.salaris, som: R.som, routeSom: +sh.querySelector('[data-salvroute]').dataset.salvroutesom,
        opzij: Math.round(A.opzij), saldoSal: N.saldoSal, keep: N.keep, res: Math.round(A.res), anders: P.rek.filter((x) => !x.sal).reduce((a, x) => a + Math.round(A.B[x.acc]), 0),
        kaart, tekst: sh.textContent };
    });
    const uit = {};
    for (const dag of ['2026-12-21', '2026-12-22', '2026-12-24', '2026-12-28']) {
      await bootBinnen(page, dag, { afspraak: true, bet: true });
      const r = await meetV(); uit[dag] = r;
      /* nooit het volgende salaris: de periode van de storting, met het werkelijke salaris */
      expect([dag, r.nu, r.start, r.N]).toEqual([dag, true, '2026-12-21', true]);
      expect([dag, r.T, r.som, r.routeSom]).toEqual([dag, 6714, 6714, 6714]);
      expect([dag, /25 jan/.test(r.tekst)]).toEqual([dag, false]);
      expect([dag, r.opzij]).toEqual([dag, r.saldoSal - r.anders - r.res - r.keep]);
      expect([dag, r.kaart !== null]).toEqual([dag, true]);
      /* het algemene voorstel (Plan, krap, reserveringen) gaat na de stortingsdag over het volgende salaris, zoals voor v551y-3 */
      expect([dag, r.glob[0], r.glob[1] === '2026-12-21']).toEqual([dag, dag === '2026-12-21', dag === '2026-12-21']);
      /* bijgewerkt: de overboeking van 22 dec telt vanaf die dag als al verdeeld */
      expect([dag, r.alWeg]).toEqual([dag, dag >= '2026-12-22' ? { [S.LEEF]: 2000, [S.RES]: 309, [S.BET]: 500 } : { [S.LEEF]: 2000, [S.RES]: 309 }]);
    }
    /* de overboeking verschuift alleen wat al doorging, niet wat er opzij kan */
    expect(uit['2026-12-22'].opzij).toBe(uit['2026-12-21'].opzij);
    expect(uit['2026-12-28'].opzij).toBe(uit['2026-12-24'].opzij);
    /* afgesloten (de periode bevestigd en de overboekingen gedaan): het voorstel gaat over het volgende salaris */
    await bootBinnen(page, '2026-12-23', { afspraak: true, bet: true, af: true });
    const af = await page.evaluate(() => { runMemoVergeten(); window._rekV = null; const K = salKaartStand(), P = salVerdeelP(); return { K: K && K.soort, nu: P.nu, start: P.start }; });
    expect(af.K).not.toBe('dit'); expect(af.nu).toBe(false); expect(af.start > '2026-12-21').toBe(true);
  });

  test('6. voor de stortingsdag telt het decembersalaris niet', async ({ page }) => {
    await bootBinnen(page, '2026-12-20');
    /* v551y-3: op 20 dec staan de overboekingen van het novembersalaris (25 nov) in deze stand nog open, dus geldt de verdeling na binnenkomst van
       dat salaris (tot v551y-3 alleen op de stortingsdag, en dan was dit null); het decembersalaris telt er nooit in */
    const r = await page.evaluate(() => { const P = salVerdeelP(), N = salNaBinnen(P); return N ? { start: P.start, werkelijk: N.werkelijk, d: N.storting.map((t) => String(t.date).slice(0, 10)) } : null; });
    expect(r).toEqual({ start: '2026-11-25', werkelijk: 5216, d: ['2026-11-25'] });
  });
});
