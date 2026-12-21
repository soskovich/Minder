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
