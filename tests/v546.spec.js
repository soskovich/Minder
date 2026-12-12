/* v546 · onderhoud 9: punten 77, 78, 79, 81 en 83 van de foutenlijst. Geconstrueerde standen; de back-up van 11 dec staat in
 * v546-export.spec.js. */
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const { kaalBron } = require('./bron-kaal');
const fs = require('fs'), path = require('path');
const BRON = kaalBron(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
const MAIN = 'NL01MAIN0000001111';

/* een era-wereld (de vorm van onderhoud7 punt 67): salaris op de 24e, boodschappen (dag) en vervoer (keer) in beide perioden, een lease
   van EUR 537 op de 11e van elke maand (een herkende vaste last), en een aankoop uit een spaardoel in de lopende periode. */
async function era(page, o) {
  o = o || {};
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('_v546')) { localStorage.clear(); sessionStorage.setItem('_v546', '1'); } } catch (_) {} });
  await pinDatum(page, o.dag || '2026-12-11');
  await page.goto('/index.html');
  await page.evaluate((o) => {
    TX.length = 0; for (const k in OVR) delete OVR[k];
    const add = (id, date, amount, name, desc, cat) => { const t = { id, date, amount, acc: o.MAIN, name, desc, typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] }; categorize(t); t.id = id; TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    const mnds = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
    for (const m of mnds) add('inc-' + m, m + '-24', 3000, 'Werkgever', 'SALARIS LOON');
    for (const m of mnds) add('lease-' + m, m + '-11', -537, 'Hiltermann Lease', 'SEPA Incasso Hiltermann Lease ' + m, 'vervoer');
    if (!o.zonderDecLease && o.leaseDec) add('lease-2026-12', '2026-12-11', -537, 'Hiltermann Lease', 'SEPA Incasso Hiltermann Lease 2026-12', 'vervoer');
    add('ah-v1', '2026-10-27', -100, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', 'boodschappen');
    add('tg-v1', '2026-11-02', -90, 'Tango', 'BEA, BETAALPAS TANGO', 'vervoer');
    add('ah-n1', '2026-11-26', -130, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', 'boodschappen');
    add('tg-n1', '2026-12-01', -80, 'Tango', 'BEA, BETAALPAS TANGO', 'vervoer');
    if (!o.zonderDoel) add('lb-n1', '2026-12-02', -400, 'Leen Bakker', 'BEA, BETAALPAS LEEN BAKKER', 'shopping');
    SET.budgets = { boodschappen: 400, vervoer: 900, shopping: 100 }; SET.potWekelijks = { boodschappen: true, vervoer: false, shopping: false }; SET.wekGekozen = true;
    SET.goals = [{ id: 'ginr', naam: 'Inrichting woning', doel: 5000, gespaard: 3000, besteden: true, streefdatum: '2027-06' }];
    SET.uitDoel = o.zonderDoel ? {} : { 'lb-n1': { doel: 'ginr', bedrag: 400 } };
    try { applyOwnAccounts(); } catch (_) {} save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, Object.assign({ MAIN }, o));
}
const lees = (page, open) => page.evaluate((open) => { localStorage.setItem('minder_eruitOpen', open ? '1' : '0'); go('ins'); renderIns(); const el = document.getElementById('insEruit');
  const rij = (k) => { const r = el.querySelector(`[data-eruitrij="${k}"]`); return r ? { bedrag: +r.dataset.eruitbedrag, vorig: r.dataset.eruitvorig == null ? null : +r.dataset.eruitvorig, delta: r.dataset.eruitdelta == null ? null : +r.dataset.eruitdelta,
    stand: r.dataset.eruitplanstand || null, plan: r.dataset.eruitplan == null ? null : +r.dataset.eruitplan, tekst: r.innerText.replace(/\s+/g, ' ').trim(), sub: ((r.querySelector('[data-eruitverh]') || {}).innerText || '').replace(/\s+/g, ' ').trim() } : null; };
  return { tekst: el.innerText.replace(/\s+/g, ' ').trim(), zin: ((el.querySelector('[data-eruitzin]') || {}).innerText || '').replace(/\s+/g, ' ').trim(),
    potjes: rij('potjes'), vast: rij('vast'), ui: rij('uitinkomen'), totaal: rij('totaal'), onder: ((el.querySelector('[data-eruitonder]') || {}).innerText || '').trim(),
    vakIn: ((el.querySelector('[data-eruitvak="uitinkomen"]') || {}).innerText || '').replace(/\s+/g, ' ').trim(), vakDoel: ((el.querySelector('[data-eruitvak="doel"]') || {}).innerText || '').replace(/\s+/g, ' ').trim() }; }, open);

test.describe('punt 78 · vaste lasten tegen het plan', () => {
  test('a - 11 dec: de lease van 11 dec is nog niet gezien en telt als op plan, met "verwacht 11 dec"; geen vorige, geen verschil op vaste lasten en Uit inkomen', async ({ page }) => {
    await era(page);
    const K = await lees(page, true);
    expect([K.vast.vorig, K.vast.delta, K.vast.stand]).toEqual([null, null, 'op']);
    expect(K.vast.tekst).toContain('op plan');
    expect(K.vast.sub).toContain('(verwacht 11 dec)');
    expect(K.vast.sub).toMatch(/Hiltermann Lease €537/);
    expect([K.ui.vorig, K.ui.delta, K.totaal.vorig, K.totaal.delta]).toEqual([null, null, null, null]);
    expect(K.potjes.vorig).not.toBeNull();
    expect(K.onder).toBe('Potjes en spaardoelen: dag 1–18 tegen dag 1–18 vorige periode. Vaste lasten: tegen het plan, want ze vallen op hun eigen datum.');
  });
  test('b - de speling is 3 werkdagen: 16 dec (wo, de derde werkdag na vr 11 dec) op plan, 17 dec "EUR 537 achter · <naam>"', async ({ page }) => {
    await era(page, { dag: '2026-12-16' });
    expect((await lees(page, true)).vast.stand).toBe('op');
    await era(page, { dag: '2026-12-17' });
    const K = await lees(page, true);
    expect(K.vast.stand).toBe('achter');
    expect(K.vast.tekst).toContain('€537 achter');
    expect(K.vast.sub).toContain('€537 achter · Hiltermann Lease');
  });
  test('c - weekend en feestdagen tellen niet: een termijn op 24 dec (do) is tot en met 30 dec op plan (25 dec is kerst, 26 en 27 dec weekend)', async ({ page }) => {
    await era(page);
    const r = await page.evaluate(() => [werkdagPlus('2026-12-11', 3), werkdagPlus('2026-12-24', 3)]);
    expect(r).toEqual(['2026-12-16', '2026-12-30']);
  });
  test('d - betaald (de lease van 11 dec geboekt): geen "verwacht", gewoon op plan, en het bedrag zit in nu', async ({ page }) => {
    await era(page, { leaseDec: true });
    const K = await lees(page, true);
    expect(K.vast.stand).toBe('op');
    expect(K.vast.bedrag).toBeGreaterThanOrEqual(537);
    expect(K.vast.sub).not.toContain('Hiltermann Lease €537 (verwacht');
  });
  test('e - dicht: het vak Uit inkomen vergelijkt de potjes ("potjes ... tegen vorige")', async ({ page }) => {
    await era(page);
    const K = await lees(page, false);
    expect(K.vakIn).toMatch(/potjes [+−]€\d+ tegen vorige/);
  });
  test('f - de Δ van vaste lasten komt uit vastPlanStand, niet uit een vergelijking met vorige', async () => {
    const f = BRON.slice(BRON.indexOf('function insEruitGing('), BRON.indexOf('const ERUIT_OPEN_KEY'));
    expect(f).toMatch(/rij\('vast','Vaste lasten',S\.vast,0,\{[^}]*geenVorige:1/);
    expect(f).toMatch(/dIn=C\?S\.potjes-V\.potjes/);
  });
});

test.describe('punt 77 · de conclusiezin rekent met de getallen van de tabel', () => {
  test('a - het spaardoel, het potjesverschil van de rij en de vaste lasten tegen het plan; geen Uit inkomen tegen vorige', async ({ page }) => {
    await era(page);
    const K = await lees(page, true);
    const d = K.potjes.delta;
    expect(K.zin).toBe(`Het verschil komt uit Inrichting woning. Je potjes liggen €${Math.abs(d)} ${d < 0 ? 'lager' : 'hoger'} dan vorige periode op dag 18. Je vaste lasten lopen volgens plan.`);
    expect(K.zin).not.toMatch(/Zonder spaardoel|Uit inkomen/);
  });
  test('b - 17 dec: de vaste lasten lopen EUR 537 achter op plan', async ({ page }) => {
    await era(page, { dag: '2026-12-17' });
    expect((await lees(page, true)).zin).toContain('Je vaste lasten lopen €537 achter op plan.');
  });
  test('c - zonder spaardoel: geen zin over een doel; is het potjesverschil het grootste, dan alleen de potjes en de vaste lasten', async ({ page }) => {
    await era(page, { zonderDoel: true });
    const K = await lees(page, true);
    expect(K.zin).toMatch(/^Je potjes liggen €\d+ (lager|hoger) dan vorige periode op dag 18\. Je vaste lasten lopen volgens plan\.$/);
  });
});

test.describe('punt 79 · verhouding in de vakken', () => {
  test('a - Uit inkomen tegen salaris met de plan-streep, Uit spaargeld tegen het spaargeld aan het begin van de periode; dezelfde noemers als de tabel', async ({ page }) => {
    await era(page);
    const r = await page.evaluate(() => { localStorage.setItem('minder_eruitOpen', '0'); go('ins'); renderIns(); const E = allesEruitGing(), N = eruitNoemers(E), S = E.soort;
      const v = (k) => document.querySelector(`#insEruit [data-eruitvak="${k}"]`); const pct = (k) => (v(k).querySelector('[data-eruitvakpct]') || {}).innerText || '';
      return { sal: N.sal, spaar: N.spaar, plan: N.potPlan + N.vastPlan, uitIn: S.potjes + S.vast, doel: S.doel, pIn: pct('uitinkomen'), pDoel: pct('doel'),
        balkIn: v('uitinkomen').querySelector('[data-eruitvakbalk]').dataset, balkDoel: (v('doel').querySelector('[data-eruitvakbalk]') || {}).dataset || null }; });
    const P = (a, b) => Math.round(a / b * 100);
    expect(r.pIn).toBe(`${P(r.uitIn, r.sal)}% van je salaris · plan ${P(r.plan, r.sal)}%`);
    expect([+r.balkIn.eruitvakbalk, +r.balkIn.eruitvakplan]).toEqual([P(r.uitIn, r.sal), P(r.plan, r.sal)]);
    if (r.spaar > 0) { expect(r.pDoel).toBe(`${P(r.doel, r.spaar)}% van je spaargeld op 24 nov`); expect(+r.balkDoel.eruitvakbalk).toBe(P(r.doel, r.spaar)); }
    else expect(r.pDoel).toBe('spaargeld op 24 nov onbekend');
  });
  test('b - zonder salaris geen percentage onder Uit inkomen (onbekend blijft onbekend)', async ({ page }) => {
    await era(page);
    const r = await page.evaluate(() => { for (let i = TX.length - 1; i >= 0; i--) if (/^inc-/.test(TX[i].id)) TX.splice(i, 1); save(); try { runMemoVergeten(); } catch (_) {}
      localStorage.setItem('minder_eruitOpen', '0'); go('ins'); renderIns(); const v = document.querySelector('#insEruit [data-eruitvak="uitinkomen"]'); return v ? !!v.querySelector('[data-eruitvakpct]') : 'geen kaart'; });
    expect([false, 'geen kaart']).toContain(r);
  });
});
