/* v558b: WAT OVER DE LOPENDE PERIODE GAAT LEEST DE AFSPRAAK VAN DIE PERIODE, WAT VOORUITKIJKT DE NIEUWSTE. Stand tests/v558b-stand.js
   (GECONSTRUEERD). Sabotages: tools/v558b-sab.json. */
const fs = require('fs'), path = require('path');
const { test, expect } = require('./klok');
const S = require('./v558b-stand');
const { kaalBron } = require('./bron-kaal');
const { NU, LATER } = S;
const plat = (t) => String(t || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
const meet = (page) => page.evaluate(() => { const O = opzijPeriode(), plan = (L) => Object.fromEntries(L.map((l) => [l.k, l.plan])), G = lagenGestort(), E = eraEenheidNu();
  return { opzij: O.doel, start: O.start, res: resInlegPerMaand().bedrag, marge: plan(margeData().lagen), inleg: margeData().inleg, m: margeData().marge, aanvoer: margeData().aanvoer, lagen: plan(lagenTegelData().lagen), opzijPlan: G.planOpzij,
    meter: gripMeterDoelen().opzij, terugblik: gripSpaardoelEenheid(E).doel, actief: salTekortActief(), cap: planCapacity(), vooruit: resInlegVooruit().bedrag, dek: dekking(12).laagste.inleg, eta: allocatePlan().find((p) => p.type === 'noodfonds').eta }; });
const periode = (r, V) => { expect(r.opzij).toBe(V.opzij); expect(r.res).toBe(V.res); expect(r.marge).toMatchObject({ beschermen: V.opzij, reserveren: V.res }); expect(r.lagen).toMatchObject({ beschermen: V.opzij, reserveren: V.res });
  expect(r.opzijPlan).toBe(V.opzij); expect(r.meter).toBe(V.opzij); expect(r.terugblik).toBe(V.opzij); expect(r.actief, 'de krap-meldingen blijven aan').toBe(true); };
const teksten = (page) => page.evaluate(() => { const u = {}, sheet = () => document.getElementById('sheet').textContent;
  openLagenKpi('beschermen'); u.kpi = sheet(); openLaagBeschermen(); u.laag = sheet(); openGripFundament(); u.fundament = sheet(); openPlanDoel(PLAN_NF); u.doel = sheet(); closeSheet();
  go('vooruit'); u.plan = document.querySelector('#s-vooruit [data-laag="beschermen"] [data-laagvol]').textContent; u.dekking = dekkingTekst(dekking(12)); return u; });

test.describe('T1 · a: de lopende periode leest haar eigen afspraak', () => {
  for (const later of ['vorige', 'oud']) test(`29 dec, de latere afspraak bewaard als '${later}': 98 en 359`, async ({ page }) => {
    await S.boot(page, '2026-12-29', { later }); const r = await meet(page); expect(r.start).toBe('2026-12-21'); periode(r, NU);
    await S.boot(page, '2026-12-29', { later: null }); const z = await meet(page); periode(z, NU);
    expect(r.m, 'de Marge verandert niet door een afspraak voor later').toBe(z.m); expect(r.m).toBeCloseTo(r.aanvoer - r.inleg, 2);
  });
  test('Plan, Grip en het Lagen-sheet zeggen "van €98" en "van €359"', async ({ page }) => {
    await S.boot(page, '2026-12-29', { post: true, resSaldo: 100 }); const u = await page.evaluate(() => { go('vooruit'); const p = document.getElementById('s-vooruit'), k = (x) => p.querySelector(`[data-lagenkpi="${x}"][data-lagenkpiplan]`).dataset.lagenkpiplan, vlag = p.querySelector('[data-reserverenflag]'); const uit = { b: k('beschermen'), r: k('reserveren'), vlag: vlag && vlag.dataset.reserverenflag };
      openGripLagen(); uit.sheet = document.querySelector('#gripLagenSheet [data-lagenrij="reserveren"]').textContent; uit.afs = document.querySelector('#gripLagenSheet [data-lagenresafspraak]').textContent; return uit; });
    expect(u).toMatchObject({ b: '98', r: '359' }); if (u.vlag) expect(u.vlag).toBe('359'); expect(plat(u.sheet)).toContain('€359');
    expect(plat(u.afs), 'naast de behoefte voor januari staat de afspraak voor januari, met de datum').toContain('je afspraak €1.664 vanaf 25 jan');
  });
  test('is alleen een latere afspraak bekend, dan heeft deze periode er geen', async ({ page }) => {
    await S.boot(page, '2026-12-29'); await page.evaluate(() => { delete SET.salVerdeling.vorige; }); await S.vers(page);
    const r = await page.evaluate(() => ({ doel: opzijPeriode().doel, res: resInlegPerMaand(), plan: lagenGestort().planOpzij, cap: planCapacity() })); expect(r).toEqual({ doel: null, res: { bedrag: 0, bron: 'geen' }, plan: 0, cap: 628 });
  });
  test('de laatste dag van de periode: de terugblik op de verdeling gaat over december', async ({ page }) => {
    await S.boot(page, '2027-01-24'); const r = await page.evaluate(() => { const M = salMoment2(); return M && { ym: M.PV.ym, opzij: M.opzijAdvies, res: M.resAdvies }; }); expect(r).toEqual({ ym: '2026-12', opzij: NU.opzij, res: NU.res });
  });
});

test.describe('T2 · b: vooruitkijken leest de nieuwste afspraak', () => {
  test('met een latere afspraak: 628, en de tekst noemt waarop het rust', async ({ page }) => {
    await S.boot(page, '2026-12-29'); const r = await meet(page); expect(r).toMatchObject({ cap: LATER.opzij, vooruit: LATER.res, dek: LATER.res });
    /* v560 (deel e): deze maand telt nog de afspraak van de lopende periode, daarna de nieuwste */ expect(r.eta).toBe(1 + Math.ceil((2000 - NU.opzij) / LATER.opzij)); const u = await teksten(page);
    for (const k of ['kpi', 'laag', 'fundament', 'doel', 'plan']) expect(plat(u[k]), k).toContain('bij €628 per maand, je verdeling vanaf 25 jan');
    expect(plat(u.dekking)).toContain('€1.664 per periode (je verdeling vanaf 25 jan)');
  });
  test('zonder latere afspraak: 98, zonder datum', async ({ page }) => {
    await S.boot(page, '2026-12-29', { later: null }); const r = await meet(page); expect(r).toMatchObject({ cap: NU.opzij, vooruit: NU.res, dek: NU.res }); expect(r.eta).toBe(Math.ceil(2000 / NU.opzij));
    const u = await teksten(page); for (const k of ['kpi', 'laag', 'fundament']) { expect(plat(u[k]), k).toContain('bij €98 per maand, je verdeling'); expect(plat(u[k]), k).not.toContain('verdeling vanaf'); }
    expect(plat(u.dekking)).not.toContain('verdeling vanaf');
  });
  for (const [later, zin] of [['vorige', 'bij €628 per maand, je verdeling vanaf 25 jan.'], [null, 'bij €98 per maand, je verdeling.']]) test(`de Vermogensreis noemt "${zin}"`, async ({ page }) => {
    await S.boot(page, '2026-12-29', { later, reis: true }); expect(plat(await page.evaluate(() => { go('fire'); return document.querySelector('#s-fire [data-volbij]').textContent; }))).toBe('Je noodfonds en doelen vullen zich ' + zin);
    expect(await page.evaluate(() => fireInputs().planCap)).toBe(later ? LATER.opzij : NU.opzij);
  });
  for (const [w, h] of [[393, 740], [360, 700]]) test(`Plan loopt niet over op ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await S.boot(page, '2026-12-29'); await page.setViewportSize({ width: w, height: h });
    const r = await page.evaluate(() => { go('vooruit'); planLaagKlap('beschermen'); const e = document.querySelector('#s-vooruit [data-lagenkpi="beschermen"]'), b = e.getBoundingClientRect(); return { breed: document.documentElement.scrollWidth - innerWidth, rechts: b.right <= innerWidth, kap: e.scrollWidth - e.clientWidth }; });
    expect(r).toEqual({ breed: 0, rechts: true, kap: 0 });
  });
});

test.describe('T3 · na het salaris van de latere afspraak', () => {
  for (const later of ['vorige', 'oud']) test(`26 jan ('${later}'): elke lezer rekent met 628 en 1.664`, async ({ page }) => {
    await S.boot(page, '2027-01-26', { later, jan: true }); const r = await meet(page); expect(r.start).toBe('2027-01-25'); periode(r, LATER);
    expect(r).toMatchObject({ cap: LATER.opzij, vooruit: LATER.res }); expect(plat((await teksten(page)).kpi)).not.toContain('verdeling vanaf');
  });
  test('de Terugblik houdt voor december de afspraak van december', async ({ page }) => {
    await S.boot(page, '2027-01-26', { later: 'oud', jan: true }); expect(await page.evaluate(() => gripSpaardoelEenheid({ soort: 'periode', ym: '2026-12', start: '2026-12-24', eind: '2027-01-24' }).doel)).toBe(NU.opzij);
  });
});

test('c: elke lezer van de afspraak heeft een rij in CLAUDE.md, en een periode-lezer leest niet rechtstreeks de nieuwste', () => {
  const lees = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
  const tabel = Object.fromEntries([...lees('CLAUDE.md').matchAll(/^\| `(\w+)` \| (periode|nieuwste|voorstel|bron|rekening) \|/gm)].map((m) => [m[1], m[2]]));
  const bron = {}; let f = '(los)';
  for (const l of kaalBron(lees('index.html')).split('\n')) { const m = /^(?:async )?function (\w+)\(/.exec(l); if (m) f = m[1]; else if (/^(const|let|var)\b/.test(l)) f = '(los)';
    if (/SET\.salVerdeling\b|salAfspraak(Van|Nu)\(|salAfspraakPeriode\(|resInleg(PerMaand|Vooruit)\(/.test(l)) bron[f] = (bron[f] || '') + l; }
  expect(Object.keys(bron).length, 'de invoer').toBeGreaterThan(30); expect(Object.keys(bron).sort()).toEqual(Object.keys(tabel).sort());
  /* deze vier hebben een benoemde terugval op de nieuwste als er voor die periode geen afspraak bekend is, of zetten hem ernaast */
  const terugval = ['opzijInhalen', 'eenmaligAlVerdeeld', 'voorbeeldVerdeling', 'diagMaandBudget'];
  for (const [n, k] of Object.entries(tabel)) if (k === 'periode' && !terugval.includes(n)) expect(/SET\.salVerdeling\b/.test(bron[n]), n).toBe(false);
});
