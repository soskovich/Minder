/* v548 · Kan ik dit betalen? compacter, en de inleg per salaris (foutenlijst 85 en 86). Fixture v538-stand (GECONSTRUEERD) op 14 dec, met
 * reserveringen van EUR 1.500 op 21 dec en 24 jan (zoals v547.spec.js); de getallen van het toestel toetst tests/v548-export.spec.js
 * (MINDER_EXPORT_11DEC1). Sabotages in tools/v548-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v538-stand');

async function boot(page, o) {
  o = o || {};
  if (o.w) await page.setViewportSize({ width: o.w, height: 800 });
  await S.boot(page, { dag: o.dag || '2026-12-14' });
  await page.evaluate(() => {
    SET.reserveringen = (SET.reserveringen || []).filter((v) => !/^v54[78]/.test(v.id));
    SET.reserveringen.push({ id: 'v548a', naam: 'Advocaat', bedrag: 1500, vervalmaand: '2026-12', dag: 21, intervalM: 0, cat: '' });
    SET.reserveringen.push({ id: 'v548b', naam: 'Advocaat januari', bedrag: 1500, vervalmaand: '2027-01', dag: 24, intervalM: 0, cat: '' });
    SET.periodeKeuze = {}; save(); try { runMemoVergeten(); } catch (_) {} render();
  });
}
/* de reeks per dag (betaal en totaal) bij de keuze die nu bewaard is */
const reeks = (page) => page.evaluate(() => { const L = liqVooruit(liqKeuzeHuidig().opties); return { sal: L.sal, inleg: L.inleg.map((x) => ({ s: x.s, ks: x.keuzeStart, b: x.b, g: x.g, pb: x.I.beschermen, pg: x.I.groeien })),
  dagen: L.dagen.map((x) => [x.d, x.betaal, x.totaal]) }; });

test.describe('v548', () => {
  test('a · standaard volgens plan: elke cel op het plan, geen vinkje aan, geen stappen', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { openKanIkBetalen(); const sh = document.querySelector('#kanIkBetalen'), L = liqVooruit({});
      return { cellen: [...sh.querySelectorAll('[data-liqcel]')].map((c) => [c.dataset.liqcel, +c.dataset.plan, c.dataset.afwijk, c.querySelector('select') ? c.querySelector('select').value : null]),
        inleg: L.inleg.map((x) => [x.keuzeStart, x.I.beschermen, x.I.groeien]), vink: [...sh.querySelectorAll('[data-liqvink]')].map((x) => x.checked),
        sInleg: sh.querySelector('[data-liqsectie="inleg"] [data-liqsectiestatus]').textContent, sOpt: sh.querySelector('[data-liqsectie="opties"] [data-liqsectiestatus]').textContent,
        open: [...sh.querySelectorAll('[data-liqsectie]')].map((x) => [x.dataset.liqsectie, x.dataset.open]), stappen: sh.querySelectorAll('[data-liqstap]').length, keuze: Object.keys(SET.periodeKeuze || {}).length }; });
    expect(r.inleg.length).toBe(2);
    expect(r.cellen.length).toBe(4);
    for (const [start, pb, pg] of r.inleg) {
      const b = r.cellen.find((c) => c[0] === start + '|beschermen'), g = r.cellen.find((c) => c[0] === start + '|groeien');
      expect(b[1]).toBe(pb); expect(g[1]).toBe(pg); if (pb > 0) expect([b[2], b[3]]).toEqual(['0', 'plan']); if (pg > 0) expect([g[2], g[3]]).toEqual(['0', 'plan']);
    }
    expect(r.vink.length).toBeGreaterThan(0); expect(r.vink.every((x) => x === false)).toBe(true);
    expect([r.sInleg, r.sOpt]).toEqual(['volgens plan', 'niets gekozen']);
    expect(r.open).toEqual([['inleg', '1'], ['opties', '0']]);
    expect(r.stappen).toBe(0); expect(r.keuze).toBe(0);
  });

  test('b · een keuze per salaris: 21 jan op EUR 300 raakt 21 dec niet, en het verschil is precies plan min gekozen vanaf 21 jan', async ({ page }) => {
    await boot(page);
    const A = await reeks(page);
    const s2 = A.inleg[1], s1 = A.inleg[0];
    expect(s2.pb).toBeGreaterThan(300);
    await page.evaluate((k) => liqInlegZet(k, 'beschermen', 300), s2.ks);
    const B = await reeks(page);
    expect(B.inleg[0].b).toBe(s1.pb); expect(B.inleg[1].b).toBe(300);
    const d = s2.pb - 300;
    for (let i = 0; i < A.dagen.length; i++) { const [dag, ba, ta] = A.dagen[i], [, bb, tb] = B.dagen[i];
      expect(Math.round((bb - ba) * 100) / 100).toBe(dag >= s2.s ? d : 0); expect(Math.round((tb - ta) * 100) / 100).toBe(0); }
    const k = await page.evaluate(() => JSON.parse(JSON.stringify(SET.periodeKeuze)));
    expect(Object.keys(k)).toEqual([s2.ks]); expect(k[s2.ks].inleg).toEqual({ beschermen: 300 });
    /* het eerste salaris op EUR 0, Groeien van het tweede op EUR 0: elk verschil telt vanaf zijn eigen salaris */
    await page.evaluate(([a, b]) => { liqInlegZet(a, 'beschermen', 0); liqInlegZet(b, 'groeien', 0); }, [s1.ks, s2.ks]);
    const C = await reeks(page);
    for (let i = 0; i < A.dagen.length; i++) { const [dag, ba, ta] = A.dagen[i], [, bc, tc] = C.dagen[i];
      const v = (dag >= s1.s ? s1.pb : 0) + (dag >= s2.s ? d + s2.pg : 0), t = dag >= s2.s ? s2.pg : 0;
      expect(Math.round((bc - ba) * 100) / 100).toBe(v); expect(Math.round((tc - ta) * 100) / 100).toBe(t); }
  });

  test('c · een bedrag boven het plan (of onder nul) wordt niet bewaard, met de reden; plan zelf haalt de sleutel weg', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { openKanIkBetalen(); const L = liqVooruit({}), x = L.inleg[0], k = x.keuzeStart;
      const r1 = liqInlegZet(k, 'beschermen', x.I.beschermen + 1), k1 = JSON.stringify(SET.periodeKeuze), r2 = liqInlegZet(k, 'beschermen', -5), k2 = JSON.stringify(SET.periodeKeuze);
      liqInlegKies(k, 'beschermen', 'eigen'); const r3 = liqInlegZet(k, 'beschermen', '99999'); const reden = (document.querySelector(`[data-liqcel="${k}|beschermen"] [data-liqcelreden]`) || {}).textContent;
      const r4 = liqInlegZet(k, 'beschermen', 125.5), k4 = JSON.parse(JSON.stringify(SET.periodeKeuze)); liqInlegZet(k, 'beschermen', 'plan');
      return { r1, k1, r2, k2, r3, reden, r4, k4, k: k, eind: Object.keys(SET.periodeKeuze || {}).length, plan: x.I.beschermen }; });
    expect(r.r1).toMatch(/^Kies een bedrag van €0 tot €/); expect(r.k1).toBe('{}');
    expect(r.r2).toMatch(/^Kies een bedrag/); expect(r.k2).toBe('{}');
    expect(r.r3).toMatch(/^Kies een bedrag/); expect(r.reden).toBe(r.r3);
    expect(r.r4).toBe(null); expect(r.k4[r.k].inleg).toEqual({ beschermen: 125.5 });
    expect(r.eind).toBe(0);
  });

  test('d · de opbouw van een vak leest de stappen van liqVooruit() en telt op tot het vak (in centen)', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => { const L = liqVooruit({}); liqInlegZet(L.inleg[0].keuzeStart, 'beschermen', 0); });
    /* v557 (gemigreerd): het sheet rekent met het betaalplan (v553), en dat plan haalt hier een tekort van EUR 264 uit Reserveren (soort plan); de bron is
       daarom dezelfde projectie met het plan */
    const r = await page.evaluate(() => { openKanIkBetalen(); const L = liqVooruit(Object.assign({}, liqKeuzeHuidig().opties, { plan: { betalingen: betaalPlan().betalingen } })), V = liqVakken(L), uit = [];
      for (const v of V) { liqVakKies(v.i); const sh = document.querySelector('#kanIkBetalen'), ob = sh.querySelector(`[data-liqopbouw="${v.i}"]`);
        const rijen = [...ob.querySelectorAll('[data-liqopbouwrij]')].map((x) => [x.dataset.liqopbouwrij, +x.dataset.bedrag]), eind = +ob.querySelector('[data-liqopbouweind]').dataset.bedrag;
        const vanaf = v.van === L.vd ? rekDag(L.vd, 1) : v.van, bron = {};
        for (const x of L.stappen) if (x.d >= vanaf && x.d <= v.krap.d) bron[x.soort] = Math.round(((bron[x.soort] || 0) + x.betaal) * 100) / 100;
        const vorige = v.van === L.vd ? null : L.dagen.filter((x) => x.d < v.van).pop();
        uit.push({ vak: +sh.querySelector(`[data-liqvak="${v.i}"]`).dataset.krapbetaal, rijen, eind, bron, begin: vorige ? vorige.betaal : L.begin.betaal,
          rand: sh.querySelector(`[data-liqvak="${v.i}"]`).style.borderColor, band: !!sh.querySelector(`[data-liqvakband="${v.i}"]`) }); }
      liqVakKies(V[V.length - 1].i); const dicht = !document.querySelector('[data-liqopbouw]');
      return { uit, dicht, n: V.length, sal: L.sal.length, kops: V.map(liqVakKop) }; });
    expect(r.n).toBe(r.sal + 1); expect(r.kops[r.kops.length - 1]).toBe('Daarna');
    for (const v of r.uit) {
      expect(v.rijen[0]).toEqual(['begin', v.begin]);
      let som = v.rijen[0][1]; for (const [k, b] of v.rijen.slice(1)) { expect(b).toBe(v.bron[k]); som += b; }
      for (const k of Object.keys(v.bron)) if (Math.abs(v.bron[k]) >= 0.005) expect(v.rijen.some((x) => x[0] === k)).toBe(true);
      expect(Math.round(som * 100) / 100).toBe(v.eind); expect(v.eind).toBe(v.vak);
      expect(v.rand).not.toBe('transparent'); expect(v.band).toBe(true);
    }
    expect(r.dicht).toBe(true);
  });

  test('e · de keuze landt in het plan, de marge en de salarisverdeling van de juiste periode; terugdraaien zet ze terug', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const PW = lagenPeriode(), b = () => lagenTegelData().lagen.find((l) => l.k === 'beschermen').plan, P = rekVoorstel();
      const p0 = b(), m0 = margeData().inleg, o0 = salKaartData(P).opzijAfspraak;
      SET.periodeKeuze = { [PW.perStart]: { opties: {}, inleg: { beschermen: 300 }, op: vandaagYMD() } }; save(); try { runMemoVergeten(); } catch (_) {}
      const p1 = b(), m1 = margeData().inleg, o1 = salKaartData(rekVoorstel()).opzijAfspraak;
      SET.periodeKeuze = { [P.start]: { opties: {}, inleg: { beschermen: 300 }, op: vandaagYMD() } }; save(); try { runMemoVergeten(); } catch (_) {}
      const p2 = b(), o2 = salKaartData(rekVoorstel()).opzijAfspraak;
      SET.periodeKeuze = {}; save(); try { runMemoVergeten(); } catch (_) {}
      return { p0, p1, p2, p3: b(), m0, m1, m3: margeData().inleg, o0, o1, o2, o3: salKaartData(rekVoorstel()).opzijAfspraak, zelfde: PW.perStart === P.start }; });
    expect(r.p0).toBeGreaterThan(300); expect(r.p1).toBe(300); expect(r.p3).toBe(r.p0);
    expect(Math.round((r.m0 - r.m1) * 100) / 100).toBe(r.p0 - 300); expect(r.m3).toBe(r.m0);
    if (!r.zelfde) { expect(r.p2).toBe(r.p0); if (r.o0 != null) { expect(r.o1).toBe(r.o0); expect(r.o2).toBe(Math.max(r.o0 - (r.p0 - 300), 0)); expect(r.o3).toBe(r.o0); } }
  });

  test('f · de keuze van v547 (opties.beschermen = overslaan) leest als inlegbedrag 0, en de stap noemt het bedrag', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const L = liqVooruit({}), k = L.inleg[0].keuzeStart;
      SET.periodeKeuze = { [k]: { opties: { beschermen: true, groeien: true }, op: vandaagYMD() } }; save(); try { runMemoVergeten(); } catch (_) {}
      const K = periodeKeuze(k), L2 = liqVooruit(liqKeuzeHuidig().opties); openKanIkBetalen(); const sh = document.querySelector('#kanIkBetalen');
      return { dag: liqDag(L.inleg[0].s), inleg: K.inleg, opties: K.opties, b: L2.inleg[0].b, g: L2.inleg[0].g, stappen: [...sh.querySelectorAll('[data-liqstap]')].map((x) => x.textContent),
        status: sh.querySelector('[data-liqsectie="inleg"] [data-liqsectiestatus]').textContent, badge: (sh.querySelector('[data-liqbadge]') || {}).textContent }; });
    expect(r.inleg).toEqual({ beschermen: 0, groeien: 0 }); expect(r.opties).toEqual({});
    expect([r.b, r.g]).toEqual([0, 0]);
    expect(r.status).toBe('2 aangepast'); expect(r.badge).toBe('2');
    expect(r.stappen[0]).toMatch(new RegExp(`Jij: .+ · overboeking naar je noodfonds van ${r.dag}: uitzetten`));
    expect(r.stappen[1]).toMatch(/Jij: Peaks · inleg december: uitzetten/);
  });

  test('g · terug van je spaarrekening: van spaar naar betaal op de gekozen dag (totaal gelijk); meer dan je spaarsaldo wordt niet bewaard', async ({ page }) => {
    await boot(page);
    const A = await reeks(page);
    const r = await page.evaluate(() => { const L = liqVooruit({}), dag = liqTerugDagen(L)[0], sp = liqSpaarDoelRek(), max = +accBalance(sp);
      const te = liqOptZet('terug', true, { bedrag: max + 1, dag }), k0 = JSON.stringify(SET.periodeKeuze);
      liqOptZet('terug', true, { bedrag: 300, dag }); openKanIkBetalen(); const sh = document.querySelector('#kanIkBetalen');
      return { dag, te, k0, terug: liqKeuzeHuidig().opties.terug, aan: sh.querySelector('[data-liqvink="terug"]').checked, stap: (sh.querySelector('[data-liqstap="terug"]') || {}).textContent,
        status: sh.querySelector('[data-liqsectie="opties"] [data-liqsectiestatus]').textContent, dagen: liqTerugDagen(L), sal: L.sal }; });
    expect(r.te).toMatch(/^Hooguit €/); expect(r.k0).toBe('{}');
    expect(r.terug).toEqual({ bedrag: 300, dag: r.dag }); expect(r.aan).toBe(true); expect(r.status).toBe('1 gekozen');
    expect(r.stap).toContain(`€300 van `); expect(r.stap).toContain('naar je betaalrekening, op ');
    for (const s of r.sal) expect(r.dagen).toContain(new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + 1)).toISOString().slice(0, 10));
    const B = await reeks(page);
    for (let i = 0; i < A.dagen.length; i++) { const [dag, ba, ta] = A.dagen[i], [, bb, tb] = B.dagen[i];
      expect(Math.round((bb - ba) * 100) / 100).toBe(dag >= r.dag ? 300 : 0); expect(Math.round((tb - ta) * 100) / 100).toBe(0); }
  });

  test('h · de regel Noodfonds na het laatste salaris volgt de gekozen inleg', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => { const D = lagenData(), L = liqVooruit({}), N0 = liqNoodfondsNa(L); liqInlegZet(L.inleg[0].keuzeStart, 'beschermen', 0); const N1 = liqNoodfondsNa(liqVooruit({}));
      openKanIkBetalen(); return { A: D.beschermen, Y: D.beschermenDoel, som: L.inleg.reduce((a, x) => a + x.b, 0), N0, N1, b0: L.inleg[0].I.beschermen, tekst: document.querySelector('[data-liqnoodfondsna]').textContent }; });
    expect(r.N0.stand).toBe(Math.round(Math.min(r.A + r.som, r.Y) * 100) / 100);
    expect(r.N1.stand).toBe(Math.round(Math.min(r.A + r.som - r.b0, r.Y) * 100) / 100);
    expect(r.tekst).toMatch(/^Noodfonds na \d+ \w+ €[\d.]+ van €[\d.]+( · vol ≈ \w+ \d{4})?$/);
  });

  for (const w of [360, 390]) {
    test(`i · ${w}px: niets loopt over, de vakken blijven bovenaan bij scrollen, geen bedrag breekt`, async ({ page }) => {
      await boot(page, { w });
      const r = await page.evaluate(() => { const L = liqVooruit({}); liqInlegZet(L.inleg[0].keuzeStart, 'beschermen', 0); liqInlegZet(L.inleg[1].keuzeStart, 'beschermen', 300);
        liqOptZet('terug', true, { bedrag: 300, dag: liqTerugDagen(L)[0] }); openKanIkBetalen(); liqSectie('opties'); liqSectie('stappen'); liqVakKies(1);
        const sh = document.querySelector('#sheet'), rr = sh.getBoundingClientRect();
        const over = [...sh.querySelectorAll('*')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > rr.right + 1).map((e) => e.tagName).slice(0, 5);
        const breek = [...sh.querySelectorAll('span[style*="nowrap"], b')].filter((e) => /€/.test(e.textContent) && e.getBoundingClientRect().height > 28 && /^[−+]?€[\d.]+$/.test(e.textContent.trim())).length;
        const vak = sh.querySelector('[data-liqvakken]'), top0 = vak.getBoundingClientRect().top; sh.scrollTop = sh.scrollHeight; const top1 = vak.getBoundingClientRect().top;
        return { over, sw: sh.scrollWidth, cw: sh.clientWidth, breek, top0, top1, sheetTop: rr.top, scroll: sh.scrollTop, hoog: document.querySelector('[data-liqgrafiek]').getBoundingClientRect().height }; });
      expect(r.over).toEqual([]); expect(r.sw).toBeLessThanOrEqual(r.cw); expect(r.breek).toBe(0);
      expect(r.scroll).toBeGreaterThan(100); expect(Math.abs(r.top1 - r.sheetTop)).toBeLessThan(3);
      expect(r.hoog).toBeGreaterThan(90); expect(r.hoog).toBeLessThan(130);
    });
  }
});
