/* onderhoud8 (v544): zes punten van de foutenlijst (76, 75, 73, 71, 74, 72). Geconstrueerde standen; de back-up van 9 dec staat in
 * v544-export.spec.js. */
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const fs = require('fs'), path = require('path');
const MAIN = 'NL01MAIN0000001111';

/* de era-wereld van onderhoud7 (punt 67), met een uitgave zonder budget in de vorige periode: Kapper Jan EUR 30 op Zorg, dat in dat venster
   geen potje had (het geval van Happy Hairstud op 9 dec, punt 75) */
async function era(page, o) {
  o = o || {};
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('_o8')) { localStorage.clear(); sessionStorage.setItem('_o8', '1'); } } catch (_) {} });
  await pinDatum(page, o.dag || '2026-12-08');
  if (o.breed) await page.setViewportSize({ width: o.breed, height: 800 });
  await page.goto('/index.html');
  await page.evaluate((o) => {
    TX.length = 0; for (const k in OVR) delete OVR[k];
    const add = (id, date, amount, name, desc, cat) => { const t = { id, date, amount, acc: o.MAIN, name, desc, typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] }; categorize(t); t.id = id; TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    for (const m of ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11']) { add('inc-' + m, m + '-24', 3000, 'Werkgever', 'SALARIS LOON'); add('spot-' + m, m + '-25', -10, 'Spotify', 'SEPA Incasso Spotify AB ' + m); }
    add('ah-v1', '2026-10-27', -100, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', 'boodschappen');
    add('sh-v1', '2026-10-30', -60, 'Shell Muntbergweg', 'BEA, BETAALPAS SHELL MUNTBERGWEG', 'vices');
    add('tg-v1', '2026-11-02', -90, 'Tango', 'BEA, BETAALPAS TANGO', 'vervoer');
    if (!o.zonderKapper) add('kap-v1', '2026-11-03', -30, 'Kapper Jan', 'BEA, BETAALPAS KAPPER JAN', 'zorg');   // zorg heeft in dat venster geen potje
    add('ah-n1', '2026-11-26', -130, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', 'boodschappen');
    add('sh-n1', '2026-11-28', -14, 'Shell Laarderhoogt', 'BEA, BETAALPAS SHELL LAARDERHOOGT', 'vervoer');
    add('tg-n1', '2026-12-01', -80, 'Tango', 'BEA, BETAALPAS TANGO', 'vervoer'); add('tg-n2', '2026-12-05', -80, 'Tango', 'BEA, BETAALPAS TANGO', 'vervoer');
    if (o.ritme) { for (const m of ['2026-10', '2026-11']) for (let i = 1; i <= 7; i++) add('ue-' + m + i, m + '-' + String(i + 2).padStart(2, '0'), -5, 'Cafe ' + i, 'BEA, BETAALPAS CAFE ' + i, 'uiteten');
      add('ue-n1', '2026-12-01', -20, 'Cafe Nu', 'BEA, BETAALPAS CAFE NU', 'uiteten'); }
    if (!o.zonderDoel) add('lb-n1', '2026-12-02', -400, 'Leen Bakker', 'BEA, BETAALPAS LEEN BAKKER', 'shopping');
    SET.budgets = Object.assign({ boodschappen: 400, vices: 60, vervoer: 300, shopping: 100, abonnement: 15 }, o.ritme ? { uiteten: 50 } : {}); SET.potWekelijks = { boodschappen: true, vices: true, vervoer: false, shopping: false };
    SET.wekGekozen = true;
    SET.goals = [{ id: 'ginr', naam: 'Inrichting woning', doel: 5000, gespaard: 3000, besteden: true, streefdatum: '2027-06' }];
    SET.uitDoel = o.zonderDoel ? {} : { 'lb-n1': { doel: 'ginr', bedrag: 400 } };
    try { applyOwnAccounts(); } catch (_) {} save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, Object.assign({ MAIN }, o));
}
const sheet = (page) => page.evaluate(() => { const T = periodeTegelData(), E = allesEruitGing(), C = eruitVergelijk(E), DS = potDagSet(T), nu = potjesIndeling(E, DS), vo = potjesIndeling(C.W, DS);
  go('ins'); renderIns(); openEruitSoort('potjes'); const g = document.querySelector('[data-potgedrag]');
  const o = { tempoUit: T.tempoUit, dag: [+g.dataset.potdagvorig, +g.dataset.potdag], keer: [+g.dataset.potkeervorig, +g.dataset.potkeer], somVo: C.W.soort.potjes, Gvo: vo.G,
    kpi: [...g.querySelectorAll('[data-potkpi]')].map((x) => x.dataset.potkpi), rijen: [...g.querySelectorAll('[data-potrij]')].map((x) => x.dataset.potrij), zin: g.querySelector('[data-potzin]').innerText };
  closeSheet(); return o; });

test.describe('punt 76 · Dagelijks in het sheet is de set van het tempo op de tegel', () => {
  test('a - dagelijks nu = tempoUit, voor en na een wissel van boodschappen naar per keer', async ({ page }) => {
    await era(page);
    const voor = await sheet(page);
    await page.evaluate(() => { SET.potWekelijks = Object.assign({}, SET.potWekelijks, { boodschappen: false }); });
    const na = await sheet(page);
    expect(voor.dag[1]).toBe(voor.tempoUit); expect(voor.dag[1]).toBe(130);
    expect(na.dag[1]).toBe(na.tempoUit); expect(na.dag[1]).toBe(0);
    expect(na.keer[1]).toBe(voor.keer[1] + 130);
  });
  test('b - een categorie zonder budget in een venster telt in dat venster niet mee (Kapper Jan EUR 30 op Zorg)', async ({ page }) => {
    await era(page);
    const r = await sheet(page);
    expect(r.rijen).not.toContain('zorg');
    expect([r.dag[0], r.keer[0], r.somVo]).toEqual([160, 90, 250]);   // zonder de EUR 30: boodschappen 100 + vices 60, vervoer 90
    const z = await page.evaluate(() => eruitVergelijk(allesEruitGing()).W.soort.zonder);
    expect(z).toBe(30);   // hij staat op de kaart onder Zonder budget
  });
});

test.describe('punt 76 · een potje zonder bevestigde soort', () => {
  /* Uit eten heeft geen bevestigde soort. Het voorstel (potRitme) leest de drie afgeronde maanden voor de maand van de dag: op de startdag van
     de periode (24 nov: aug, sep, okt) is dat "zelden" en dus per keer, vandaag (8 dec: sep, okt, nov) "vaak" en dus per dag. Het periodebudget
     legt de stand van de startdag vast (periodeBudgetOpStart), dus de tegel telt Uit eten per keer. Het sheet volgt de tegel, niet het
     voorstel van vandaag. */
  test('c - het sheet leest de set van het tempo, ook als het voorstel van vandaag iets anders zegt', async ({ page }) => {
    await era(page, { ritme: true });
    const r = await page.evaluate(() => { const T = periodeTegelData(); return { nu: potSoortEffectief('uiteten'), tegelDag: T.dagRij.some((x) => x.k === 'uiteten'), tegelKeer: T.keerRij.some((x) => x.k === 'uiteten'), tempoUit: T.tempoUit }; });
    expect(r).toEqual({ nu: 'dag', tegelDag: false, tegelKeer: true, tempoUit: 130 });   // invoermeting: de twee bronnen lopen hier uiteen
    const S = await sheet(page);
    expect(S.dag[1]).toBe(S.tempoUit);
  });
});

test.describe('punt 75 · geen groep uit alleen afrondingsverschil', () => {
  test('a - geen eenmalig-vak en geen eenmalig-rij als er geen eenmalige boeking is', async ({ page }) => {
    await era(page);
    const r = await sheet(page);
    expect(r.kpi).toEqual(['dag', 'keer', 'totaal']);
    expect(r.Gvo.eenmalig).toBe(0);
    expect(await page.evaluate(() => { openEruitSoort('potjes'); const n = document.querySelectorAll('[data-potgroep="eenmalig"]').length; closeSheet(); return n; })).toBe(0);
  });
});

test.describe('punt 73 · Alles wat eruit ging dichtgeklapt', () => {
  test('a - standaard dicht: kop, totaal en twee vakken; geen balk, zin, tabel of dag-regel', async ({ page }) => {
    await era(page);
    const r = await page.evaluate(() => { go('ins'); renderIns(); const el = document.getElementById('insEruit');
      return { open: el.dataset.eruitopen, tekst: el.innerText.replace(/\s+/g, ' ').trim(), tab: !!el.querySelector('.ins-eruittab'), balk: !!el.querySelector('.ins-eruitbalk'), zin: !!el.querySelector('[data-eruitzin]'),
        vakken: [...el.querySelectorAll('[data-eruitvak]')].map((x) => [x.dataset.eruitvak, +x.dataset.eruitvakbedrag, x.dataset.eruitvakdelta == null ? null : +x.dataset.eruitvakdelta]) }; });
    expect(r.open).toBe('0'); expect([r.tab, r.balk, r.zin]).toEqual([false, false, false]);
    expect(r.vakken).toEqual([['uitinkomen', 314, 54], ['doel', 400, null]]);
    expect(r.tekst).toBe('UITGEGEVEN › €714 €714 = €314 uit inkomen + €400 uit doel Inrichting woning Uit inkomen €314 10% van je salaris · plan 29% potjes +€54 tegen vorige Uit spaargeld €400 spaargeld op 24 nov onbekend Inrichting woning');
  });
  test('b - een tik klapt open, een tik op de kop dicht, en de stand blijft per toestel; een rij opent het sheet zonder dicht te klappen', async ({ page }) => {
    await era(page);
    const r = await page.evaluate(() => { go('ins'); renderIns(); const el = () => document.getElementById('insEruit');
      el().click(); const open = !!el().querySelector('.ins-eruittab'); renderIns(); const blijft = !!el().querySelector('.ins-eruittab');
      el().querySelector('[data-eruitrij="vast"]').click(); const sheetOpen = document.getElementById('sheetBg').classList.contains('show'), nogOpen = !!el().querySelector('.ins-eruittab'); closeSheet();
      el().querySelector('.ins-eruittab').click(); const tabTik = !!el().querySelector('.ins-eruittab');
      el().querySelector('[data-eruitkop]').click(); return { open, blijft, sheetOpen, nogOpen, tabTik, dicht: !el().querySelector('.ins-eruittab'), ls: localStorage.getItem('minder_eruitOpen') }; });
    expect(r).toEqual({ open: true, blijft: true, sheetOpen: true, nogOpen: true, tabTik: true, dicht: true, ls: '0' });
  });
  test('c - zonder uit spaargeld alleen het vak Uit inkomen, over de volle breedte', async ({ page }) => {
    await era(page, { zonderDoel: true });
    const r = await page.evaluate(() => { go('ins'); renderIns(); const v = [...document.querySelectorAll('#insEruit [data-eruitvak]')]; return v.map((x) => [x.dataset.eruitvak, x.style.gridColumn]); });
    expect(r).toEqual([['uitinkomen', '1 / -1']]);
  });
  test('d - geopend: de rij Totaal heet Uitgegeven, Zonder budget staat onder Uit inkomen en telt er niet in mee', async ({ page }) => {
    await era(page);
    const r = await page.evaluate(() => { localStorage.setItem('minder_eruitOpen', '1'); go('ins'); renderIns(); const el = document.getElementById('insEruit');
      const rij = (k) => el.querySelector(`[data-eruitrij="${k}"]`);
      return { volg: [...el.querySelectorAll('[data-eruitrij]')].map((x) => x.dataset.eruitrij), tot: rij('totaal').innerText.split('\n')[0],
        ui: [+rij('uitinkomen').dataset.eruitbedrag, +rij('uitinkomen').dataset.eruitvorig], pv: [+rij('potjes').dataset.eruitvorig, +rij('vast').dataset.eruitvorig], zv: +rij('zonder').dataset.eruitvorig, kop2: !!el.querySelector('[data-eruitkop2]') }; });
    expect(r.volg.slice(0, 5)).toEqual(['potjes', 'vast', 'uitinkomen', 'zonder', 'doel']);
    expect(r.tot).toBe('Uitgegeven'); expect(r.kop2).toBe(false);
    /* v546 (punt 78): Uit inkomen en Vaste lasten dragen geen vorige meer (NaN uit een ontbrekend attribuut); Zonder budget en Potjes wel */
    expect(r.zv).toBe(30); expect(r.pv[0]).toBe(250); expect([Number.isNaN(r.ui[1]), Number.isNaN(r.pv[1])]).toEqual([true, true]);
  });
  test('e - een opslag die gooit (privévenster) breekt de kaart niet: hij blijft dicht', async ({ page }) => {
    await era(page);
    const r = await page.evaluate(() => { const g = Storage.prototype.getItem, s = Storage.prototype.setItem;
      Storage.prototype.getItem = function (k) { if (k === 'minder_eruitOpen') throw new Error('x'); return g.apply(this, arguments); };
      Storage.prototype.setItem = function (k) { if (k === 'minder_eruitOpen') throw new Error('x'); return s.apply(this, arguments); };
      let ok = true; try { go('ins'); renderIns(); eruitZetOpen(true); } catch (_) { ok = false; }
      const open = document.getElementById('insEruit').dataset.eruitopen; Storage.prototype.getItem = g; Storage.prototype.setItem = s; return { ok, open }; });
    expect(r).toEqual({ ok: true, open: '0' });
  });
});

test.describe('punt 71 · de conclusiezin in het Potjes-sheet', () => {
  test('a - dagelijks met de drijver daarbinnen; het totaal alleen bij een ander teken', async ({ page }) => {
    await era(page);
    const r = await sheet(page);
    expect(r.zin).toBe('Je dagelijkse uitgaven liggen €30 lager (−19%), vooral door Vices (−€60). In het totaal (+€54) valt dat weg door Vervoer & auto (+€84).');
  });
  test('b - zelfde teken en minder dan EUR 50 verschil: geen tweede zin', async ({ page }) => {
    await era(page);
    await page.evaluate(() => { SET.potWekelijks = Object.assign({}, SET.potWekelijks, { vervoer: true }); });
    const r = await sheet(page);
    expect(r.zin).toBe('Je dagelijkse uitgaven liggen €54 hoger (+22%), vooral door Vervoer & auto (+€84).');
  });
  test('c - elk bedrag in de zin staat in een nowrap-span, ook op de kaart', async ({ page }) => {
    await era(page, { breed: 360 });
    const r = await page.evaluate(() => { localStorage.setItem('minder_eruitOpen', '1'); go('ins'); renderIns(); const k = document.querySelector('[data-eruitzin]');
      openEruitSoort('potjes'); const z = document.querySelector('[data-potzin]');
      const los = (el) => { const kopie = el.cloneNode(true); kopie.querySelectorAll('span').forEach((s) => s.remove()); return (kopie.textContent.match(/[€%]/g) || []).length; };
      const r = { kaart: los(k), sheet: los(z), nw: [...z.querySelectorAll('span'), ...k.querySelectorAll('span')].every((s) => s.style.whiteSpace === 'nowrap') }; closeSheet(); return r; });
    expect(r).toEqual({ kaart: 0, sheet: 0, nw: true });
  });
});

test.describe('punt 74 · Verschuivingen staat niet op Inzichten', () => {
  test('a - geen kaart, geen schakelaars; de rekensom blijft', async ({ page }) => {
    await era(page);
    const r = await page.evaluate(() => { go('ins'); renderIns(); return { kaart: !!document.getElementById('insVersch'), fns: ['insVerschuiving', 'verschuivingKies', 'verschuivingToggle', 'openVerschRij'].map((f) => typeof window[f]), som: typeof verschuiving }; });
    expect(r).toEqual({ kaart: false, fns: ['undefined', 'undefined', 'undefined', 'undefined'], som: 'function' });
  });
});

test.describe('punt 72 · de cache heet weer minder-vNNN', () => {
  test('a - sw.js draagt minder-v544, setVersieKies kiest hem en de voetregel in Instellingen toont v544', async ({ page }) => {
    const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
    expect(sw.match(/const CACHE='([^']+)'/)[1]).toMatch(/^minder-v\d{3}[a-z]?$/);   // v545: de vorm minder-vNNN, niet het nummer van deze ronde (de cache gaat elke ronde omhoog)
    await page.addInitScript(() => { try { Object.defineProperty(window, 'caches', { value: { keys: () => Promise.resolve(['minder-v544']), open: () => Promise.resolve({}), delete: () => Promise.resolve(true) }, configurable: true }); } catch (_) {} });
    await pinDatum(page, '2026-12-09'); await page.goto('/index.html');
    const r = await page.evaluate(async () => { const k = setVersieKies(['minder-v544']); go('set'); renderSet(); setVersie(); await new Promise((z) => setTimeout(z, 50));
      const el = document.getElementById('setVersie'); return { k, tekst: el ? el.textContent : null, oud: setVersieKies(['minder-onderhoud7', 'minder-v544']) }; });
    expect(r).toEqual({ k: 'minder-v544', tekst: ' · v544', oud: 'minder-v544' });
  });
});
