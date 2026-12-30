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
    /* v560 (deel d): de lijst staat alleen achter de tegel; in Uitgegeven een regel met het aantal en de eerstvolgende */
    expect(K.vast.sub).toMatch(/nog €[\d.]+ in \d+ post(en)? · eerstvolgende /);
    const tegel = await page.evaluate(() => { openInsVast(); const t = document.getElementById('sheet').innerText.replace(/\s+/g, ' '); closeSheet(); return t; });
    expect(tegel).toMatch(/Hiltermann Lease 11 dec · verwacht vandaag €537/);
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

/* punt 81: een potje Huur van EUR 71 op vast, gevuld door Shurgard (EUR 71 op de 1e), die jij op gestopt zette na de betaling van 1 dec,
   en een verwachte huur van EUR 1.666 vanaf 25 dec (SET.vastVerwacht, een schatting). */
async function huurWereld(page, o) {
  o = o || {};
  await era(page, { dag: o.dag || '2026-12-24' });
  await page.evaluate((o) => {
    const add = (id, date, amount, name, desc, cat) => { const t = { id, date, amount, acc: 'NL01MAIN0000001111', name, desc, typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] }; categorize(t); t.id = id; TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    for (const m of ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']) { if (o.zonderDec && m === '2026-12') continue; add('sh-' + m, m + '-01', -71, 'Shurgard Nl', 'SEPA Incasso Shurgard Nl ' + m, 'huur'); }
    if (o.oud) for (const m of ['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08']) add('mm-' + m, m + '-24', -675, 'Ml Macnack', 'SEPA Incasso Ml Macnack huur ' + m, 'huur');
    SET.budgets = Object.assign({}, SET.budgets, { huur: 71 }); SET.potAard = { huur: 'vast' };
    SET.postStatus = o.actief ? {} : { 'SHURGARD NL': { status: 'gestopt', op: '2026-12-03', laatste: o.zonderDec ? '2026-11-01' : '2026-12-01' } };
    if (o.oud) { const tm = TX.find((t) => t.id === 'mm-2026-08'), k = tm ? recurKey(tm) : null; window._mmKey = k; if (k) SET.postStatus[k] = { status: 'gestopt', op: '2026-09-10', laatste: '2026-08-24' }; }
    SET.vastVerwacht = o.zonderHuur ? [] : [{ id: 'vvhuur', naam: 'Huur', bedrag: 1666, ritme: 1, eerste: '2026-12-25', laatste: '2029-01-01', rest: null, cat: 'huur', acc: 'NL01MAIN0000001111', schatting: true, op: '2026-12-11' }];
    SET.periodeBudgetVast = {};
    try { applyOwnAccounts(); } catch (_) {} save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, o);
  /* v546c: o.komend rekent de periode die nog niet begonnen is (24 dec – 23 jan, vanaf een dag ervoor): daar werkt de gestopte-post-regel;
     in de lopende periode gaat jouw correctie in blok 1 voor. */
  if (o.komend) await page.evaluate(() => { const pv = periodeVan('2026-12-24'); window.periodeMoment = () => ({ ym: pv.ym, start: pv.start, eind: pv.eind }); });
  return page.evaluate((o) => { const PB = o.opStart ? periodeBudgetOpStart(periodeVan(vandaagYMD()).start) : periodeBudgetKern(); return { mm: window._mmKey || null, start: PB.start, huur: PB.vastDeel.huur || 0, los: PB.vasteLasten.filter((x) => x.cat === 'huur').length, vlSom: PB.vlSom, vast: PB.vast.totaal, potjes: PB.potjes.totaal, totaal: PB.totaal }; }, o);
}
test.describe('punt 81 · gestopte vaste last uit het potjesbudget, de verwachte huur een keer', () => {
  test('a - 24 dec: Huur is EUR 1.666 vast deel, geen losse vaste last, en het totaal stijgt precies met 1.666 - 71', async ({ page }) => {
    const met = await huurWereld(page), zonder = await huurWereld(page, { zonderHuur: true, actief: true });
    expect([met.start, met.huur, met.los, met.vlSom]).toEqual(['2026-12-24', 1666, 0, 0]);
    expect(zonder.huur).toBe(71);
    expect(met.vast - zonder.vast).toBe(1666 - 71);
    expect(met.totaal - zonder.totaal).toBe(1666 - 71);
    expect(met.potjes).toBe(zonder.potjes);
  });
  test('b - zonder verwachte huur: in de komende periode (24 dec) draagt de gestopte Shurgard geen budget meer (Huur 0); actief blijft hij EUR 71', async ({ page }) => {
    const gestopt = await huurWereld(page, { dag: '2026-12-20', zonderHuur: true, komend: true }), actief = await huurWereld(page, { dag: '2026-12-20', zonderHuur: true, actief: true, komend: true });
    expect([gestopt.start, gestopt.huur, actief.huur]).toEqual(['2026-12-24', 0, 71]);
  });
  test('c - 11 dec: deze periode blijft Huur EUR 71, want Shurgard is op 1 dec betaald', async ({ page }) => {
    const r = await huurWereld(page, { dag: '2026-12-11' });
    expect([r.start, r.huur]).toEqual(['2026-11-24', 71]);
  });
  /* v546b (export-run van de gebruiker op 4 en 6 dec): de vastlegging van 24 nov ziet de betaling van 1 dec nog niet. Shurgard loopt dan
     nog (laatste betaling in deze periode, of de verwachte datum), en een post die al sinds aug gestopt is (Macnack, EUR 675) eet zijn
     deel niet op. Tot v546b was Huur daar 0 en verloor de lopende periode EUR 71. */
  test('d - de vastlegging op 24 nov: Shurgard loopt nog en houdt EUR 71, ook naast een post die al sinds aug gestopt is', async ({ page }) => {
    const r = await huurWereld(page, { dag: '2026-12-11', oud: true, opStart: true });
    expect(r.mm, 'de fixture draagt een tweede gestopte post in Huur').toBeTruthy();
    expect([r.start, r.huur]).toEqual(['2026-11-24', 71]);
    const n = await huurWereld(page, { dag: '2026-12-11', oud: true });
    expect(n.huur).toBe(71);
  });
  test('f - de back-up is van voor de laatste betaling (1 dec niet binnen, bewaard 1 nov, gestopt 3 dec): de verwachte datum geldt, Huur blijft 71', async ({ page }) => {
    const r = await huurWereld(page, { dag: '2026-12-11', zonderDec: true });
    expect([r.start, r.huur]).toEqual(['2026-11-24', 71]);
    const n = await huurWereld(page, { dag: '2026-12-20', zonderHuur: true, zonderDec: true, komend: true });
    expect([n.start, n.huur], 'in de komende periode (24 dec) valt hij wel weg').toEqual(['2026-12-24', 0]);
  });
  test('e - in de komende periode (24 dec) valt Shurgard weg, ook met de oude gestopte post erbij (Huur 0 zonder verwachte huur)', async ({ page }) => {
    const r = await huurWereld(page, { dag: '2026-12-20', zonderHuur: true, oud: true, komend: true });
    expect([r.start, r.huur]).toEqual(['2026-12-24', 0]);
  });
  /* v546c (export-run van de gebruiker op 29 nov): in de LOPENDE periode gaat jouw correctie voor. De gestopte post blijft in het restant,
     blok 1 toont hem als correctie, en toepassen haalt hem precies een keer weg (op het toestel: oude huur -EUR 300, budget 3.651 -> 3.351). */
  test('g - lopende periode (24 dec): Huur houdt EUR 71, blok 1 biedt "oude huur" -EUR 71, en toepassen laat het periodebudget precies EUR 71 dalen', async ({ page }) => {
    const r0 = await huurWereld(page, { zonderHuur: true });
    expect([r0.start, r0.huur], 'de gestopte post staat nog in het restant').toEqual(['2026-12-24', 71]);
    const r1 = await huurWereld(page, { dag: '2027-01-05', zonderHuur: true });
    expect([r1.start, r1.huur], 'ook midden in de lopende periode, niet alleen op de startdag').toEqual(['2026-12-24', 71]);
    await huurWereld(page, { zonderHuur: true });
    const r = await page.evaluate(() => { const R = (n) => Math.round(+n || 0); SET.periodeBudgetVast = {}; save(); try { runMemoVergeten(); } catch (_) {}
      const pb0 = R(periodeBudget().totaal), G = gripBudgetCorrecties(), c = G && G.correcties.find((x) => x.id === 'huur:huur');
      const eff = G ? G.budget : null; gripBudgetKlopPas('huur:huur'); try { runMemoVergeten(); } catch (_) {}
      return { pb0, delta: c ? c.delta : null, staaf: c ? c.staaf : null, eff, pbNa: R(periodeBudget().totaal), huur: (SET.budgets || {}).huur || 0 }; });
    expect([r.staaf, r.delta], 'de correctie "oude huur" staat er met haar volle bedrag').toEqual(['vast', -71]);
    expect(r.pb0 - r.pbNa, 'toepassen haalt hem een keer weg').toBe(71);
    expect(r.pb0 + r.delta, 'het bedrag vooraf is wat toepassen doet').toBe(r.pbNa);
    expect(r.huur).toBe(0);
  });
});

/* v546b punt 3: een vaste last die deze periode nog niet gevallen is, blijft in de vooruitblik voor de volgende periode. De lease van 11 dec
   ontbreekt; op 24 dec is hij verlopen (11 dec + speling voorbij). De termijn van 11 jan blijft dan staan. */
const leaseVooruit = (page) => page.evaluate(() => { const k = recurKey(TX.find((t) => t.id === 'lease-2026-11')), T = periodeTegelData(), PB = periodeBudgetKern();
  return { k, st: postStatus(k).status, telt: postTelt(k), recent: postVerlopenRecent(k, PB.start), vl: (T.vastLijst || []).filter((x) => /hilter/i.test(x.naam || '')).map((x) => [x.datum, x.bedrag]),
    vervoer: PB.vastDeel.vervoer || 0, start: PB.start, inVoorstel: rekVoorstel().vastAlle.some((x) => x.key === k) }; });
test.describe('punt 3 (v546b) · een te late vaste last blijft in de vooruitblik', () => {
  test('a - 24 dec, de lease van 11 dec niet gezien: verlopen, maar 11 jan staat in de vaste lasten en in het vaste deel van Vervoer', async ({ page }) => {
    await era(page, { dag: '2026-12-24' });
    const r = await leaseVooruit(page);
    expect([r.start, r.st, r.telt, r.recent]).toEqual(['2026-12-24', 'verlopen', false, true]);
    expect(r.vl).toEqual([['2027-01-11', 537]]);
    expect([r.vervoer, r.inVoorstel]).toEqual([537, true]);
  });
  test('b - een post die al een periode eerder verlopen is, valt wel weg (geen eeuwige vooruitblik)', async ({ page }) => {
    await era(page, { dag: '2027-01-26' });
    const r = await leaseVooruit(page);
    expect([r.st, r.recent, r.inVoorstel]).toEqual(['verlopen', false, false]);
    expect(r.vl).toEqual([]);
  });
});

test.describe('punt 83 · jaartal bij een datum in een ander jaar', () => {
  test('a - dagKortJ: hetzelfde jaar als vandaag zonder jaartal, een ander jaar met', async ({ page }) => {
    await era(page);
    const r = await page.evaluate(() => [dagKortJ('2026-12-25'), dagKortJ('2029-01-01'), dagKortJ('2025-02-04'), dagKortJ('')]);
    expect(r).toEqual(['25 dec', '1 jan 2029', '4 feb 2025', '']);
  });
  test('b - Verwacht vanaf een datum: "vanaf 25 dec t/m 1 jan 2029"', async ({ page }) => {
    await era(page);
    const t = await page.evaluate(() => { SET.vastVerwacht = [{ id: 'vvhuur', naam: 'Huur', bedrag: 1666, ritme: 1, eerste: '2026-12-25', laatste: '2029-01-01', rest: null, cat: 'huur', acc: 'NL01MAIN0000001111', schatting: true, op: '2026-12-11' }];
      return vvSectie().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); });
    expect(t).toContain('vanaf 25 dec t/m 1 jan 2029');
  });
  test('c - de lijst nog te betalen (Inzichten) en de laatste betaling van een post lezen dagKortJ', async () => {
    const vv = BRON.slice(BRON.indexOf('function vvSectie('), BRON.indexOf('function vvSectie(') + 1200);
    expect(vv).toMatch(/vanaf \$\{esc\(dagKortJ\(x\.eerste\)\)\}/);
    expect(vv).not.toMatch(/dagKort\(/);
    expect(BRON).toMatch(/function resBetaaldLabel\(v\)\{[^\n]*dagKortJ\(B\.op\)/);
  });
});
