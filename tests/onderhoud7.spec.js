/* onderhoud7: zes punten van de foutenlijst (68, 67, 66, 59, 60, 65). Geconstrueerde standen; de back-up van 8 dec staat in
 * onderhoud7-export.spec.js. */
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const { kaalBron } = require('./bron-kaal');
const fs = require('fs'), path = require('path');
const BRON = kaalBron(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
const MAIN = 'NL01MAIN0000001111', LEEF = 'NL03LEEF0000003333', SAV = 'NL02SAVE0000002222', G = 'ginr';

/* ===== punt 68 · een terugkerende eigen overboeking is geen schakel in opnameKeten() ===== */
function seed68(o) {
  o = o || {};
  const wk = (o.weekDagen || ['2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04']).flatMap((d, i) => [
    { id: 'w' + i + 'a', date: d, amount: -25, acc: MAIN, name: 'Week overboeking' }, { id: 'w' + i + 'b', date: d, amount: 25, acc: LEEF, name: 'Week overboeking' }]);
  const tx = [{ id: 'i1', date: '2026-11-25', amount: 4000, acc: MAIN, name: 'Werkgever', desc: 'SALARIS LOON' },
    { id: 'op1', date: '2026-12-02', amount: -1000, acc: SAV, name: 'From Savings to Main' }, { id: 'op2', date: '2026-12-02', amount: 1000, acc: MAIN, name: 'From Savings to Main' },
    { id: 'k1', date: '2026-12-02', amount: -1000, acc: MAIN, name: 'Meubelzaak', uit: true },
    { id: 'a1', date: '2026-12-07', amount: -17.97, acc: LEEF, name: 'Action 1408', uit: true },
    { id: 'ov1', date: '2026-12-08', amount: -17.97, acc: SAV, name: 'From Savings to Leefgeld' }, { id: 'ov2', date: '2026-12-08', amount: 17.97, acc: LEEF, name: 'From Savings to Leefgeld' }].concat(wk);
  const set = { limit: 70, mode: 'begeleid', autoIncome: false, income: 4000, budgets: { boodschappen: 400 },
    manualBal: { [MAIN]: 3000, [LEEF]: 200, [SAV]: 2000 }, savingsAcc: { [SAV]: true }, nfToegewezen: 0, nfToegewezenMigrated: true, bufferNorm: 3,
    goals: [{ id: G, naam: 'Inrichting woning', doel: 5000, gespaard: 3017.97, besteden: true, streefdatum: '2027-06' }] };
  return { minder_tx: JSON.stringify(tx.map(({ uit, ...t }) => Object.assign({ src: 'csv', refNums: [], desc: t.name + (uit ? ' UITDOEL' : '') }, t))), minder_ovr: '{}',
    minder_set: JSON.stringify(set), minder_own: JSON.stringify([MAIN, LEEF, SAV]), minder_accmeta: '{}', minder_plan: '{}' };
}
async function boot68(page, o) {
  await page.addInitScript((d) => { if (!sessionStorage.getItem('b')) { for (const k in d) localStorage.setItem(k, d[k]); sessionStorage.setItem('b', '1'); } }, seed68(o));
  await pinDatum(page, '2026-12-08');
  await page.goto('/index.html'); await page.waitForFunction(() => typeof opnameKoppelingen === 'function' && typeof TX !== 'undefined');
  await page.evaluate(() => { SET.uitDoel = {}; for (const t of TX) if (/UITDOEL/.test(t.desc || '')) { OVR[t.id] = 'shopping'; SET.uitDoel[t.id] = { doel: 'ginr', bedrag: -t.amount }; } save(); });
}
const koppel68 = (page) => page.evaluate(() => opnameKoppelingen().map((k) => [String(k.t.date).slice(0, 10), k.bedrag,
  k.bestedingen.map((b) => [String(b.t.date).slice(0, 10), b.bedrag, !!b.achteraf]), (k.keten.txs || []).length]));

test.describe('punt 68 - een terugkerende eigen overboeking is geen schakel', () => {
  test('a - de week-overboeking van EUR 25 komt vier keer terug, dus de aankoop hangt aan de overboeking van 8 dec', async ({ page }) => {
    await boot68(page);
    const r = await page.evaluate(() => [...terugkerendeOverboekingen()].map((k) => k.split('|')));
    expect(r).toEqual([['NL01MAIN0000001111', 'NL03LEEF0000003333', '2500']]);
    const K = await koppel68(page);
    /* 2 dec: alleen de landing op Main (een schakel), de meubels van Main; 8 dec: Action van 7 dec, achteraf, rest 0 */
    expect(K).toEqual([['2026-12-02', 1000, [['2026-12-02', 1000, false]], 1], ['2026-12-08', 17.97, [['2026-12-07', 17.97, true]], 1]]);
  });
  test('b - twee keer is geen terugkeer: dan is de overboeking wel een schakel (de keten van v534 blijft)', async ({ page }) => {
    await boot68(page, { weekDagen: ['2026-11-27', '2026-12-04'] });
    expect(await page.evaluate(() => terugkerendeOverboekingen().size)).toBe(0);
    const K = await koppel68(page);
    expect(K[0][2]).toEqual([['2026-12-02', 1000, false], ['2026-12-07', 17.97, false]]);
    expect(K[0][3]).toBe(2);
  });
  test('c - de sleutel is van, naar en bedrag; de naam doet niet mee', async () => {
    const f = BRON.slice(BRON.indexOf('function terugkerendeOverboekingen('), BRON.indexOf('function opnameKeten('));
    expect(f).toMatch(/y\.acc\+'\|'\+z\.acc\+'\|'\+c/);
    expect(f).not.toMatch(/\.name|\.desc|recurKey|Weekly/i);
    expect(BRON).toMatch(/const TERUG_OVERBOEK_MIN=3;/);
  });
});

/* ===== punt 67 · alles wat eruit ging, tegen dezelfde dagen van vorige periode ===== */
/* een era-wereld (v528): salaris op de 24e (24 okt 2026 is een zaterdag, maar het salaris kwam die dag binnen), boodschappen (dag) en
   vervoer (keer) in beide perioden, een vaste last, en een aankoop uit een spaardoel in de lopende periode. */
async function era67(page, o) {
  o = o || {};
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('_o7')) { localStorage.clear(); sessionStorage.setItem('_o7', '1'); } } catch (_) {} });
  await pinDatum(page, o.dag || '2026-12-08');
  await page.goto('/index.html');
  await page.evaluate((o) => {
    TX.length = 0; for (const k in OVR) delete OVR[k];
    const add = (id, date, amount, name, desc, cat, acc) => { const t = { id, date, amount, acc: acc || o.MAIN, name, desc, typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] }; categorize(t); t.id = id; TX.push(t); if (cat) OVR[t.id] = cat; return t; };
    const mnds = o.alleenNu ? ['2026-11'] : ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
    for (const m of mnds) add('inc-' + m, m + '-24', 3000, 'Werkgever', 'SALARIS LOON');
    for (const m of mnds) add('spot-' + m, m + '-25', -10, 'Spotify', 'SEPA Incasso Spotify AB ' + m);
    if (!o.alleenNu) { add('ah-v1', '2026-10-27', -100, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', 'boodschappen');
      add('sh-v1', '2026-10-30', -60, 'Shell Muntbergweg', 'BEA, BETAALPAS SHELL MUNTBERGWEG', 'vices');
      add('tg-v1', '2026-11-02', -90, 'Tango', 'BEA, BETAALPAS TANGO', 'vervoer');
      add('ah-v2', '2026-11-20', -500, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', 'boodschappen'); }   // na dag 15: telt niet mee
    add('ah-n1', '2026-11-26', -130, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN', 'boodschappen');
    add('sh-n1', '2026-11-28', -14, 'Shell Laarderhoogt', 'BEA, BETAALPAS SHELL LAARDERHOOGT', 'vervoer');
    add('tg-n1', '2026-12-01', -80, 'Tango', 'BEA, BETAALPAS TANGO', 'vervoer'); add('tg-n2', '2026-12-05', -80, 'Tango', 'BEA, BETAALPAS TANGO', 'vervoer');
    add('lb-n1', '2026-12-02', -400, 'Leen Bakker', 'BEA, BETAALPAS LEEN BAKKER', 'shopping');
    SET.budgets = { boodschappen: 400, vices: 60, vervoer: 300, shopping: 100, abonnement: 15 }; SET.potWekelijks = { boodschappen: true, vices: true, vervoer: false, shopping: false };
    SET.wekGekozen = true;
    SET.goals = [{ id: 'ginr', naam: 'Inrichting woning', doel: 5000, gespaard: 3000, besteden: true, streefdatum: '2027-06' }];
    SET.uitDoel = { 'lb-n1': { doel: 'ginr', bedrag: 400 } };
    try { applyOwnAccounts(); } catch (_) {} save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, Object.assign({ MAIN }, o));
}
const kaart67 = (page) => page.evaluate(() => { try { localStorage.setItem('minder_eruitOpen', '1'); } catch (_) {} /* onderhoud8 (punt 73): opengeklapt */ go('ins'); renderIns(); const el = document.getElementById('insEruit'), E = allesEruitGing(), C = eruitVergelijk(E), T = periodeTegelData();
  const rij = (k) => { const r = el.querySelector(`[data-eruitrij="${k}"]`); return r ? [+r.dataset.eruitbedrag, r.dataset.eruitvorig == null ? null : +r.dataset.eruitvorig] : null; };
  const nu = potjesIndeling(E), vo = C && potjesIndeling(C.W);
  return { Q: C && [C.Q.start, C.Q.eind, C.W.start, C.W.tot], rijen: ['potjes', 'vast', 'uitinkomen', 'doel', 'eenmalig', 'totaal'].map(rij), soorten: Object.keys(E.soort).filter((k) => E.soort[k]),
    zin: (el.querySelector('[data-eruitzin]') || {}).innerText || '', geen: !!el.querySelector('[data-eruitgeenvorige]'), kop2: !!el.querySelector('[data-eruitkop2]'),
    dag: nu.G.dag, keer: nu.G.keer, dagV: vo && vo.G.dag, keerV: vo && vo.G.keer, tempoUit: T.tempoUit, potUit: T.potUit, verh: [...el.querySelectorAll('[data-eruitverh]')].map((x) => x.dataset.eruitverh + ': ' + x.innerText) }; });

test.describe('punt 67 - alles wat eruit ging tegen vorige periode', () => {
  test('d - de vorige periode is de salarisperiode van oktober (salPeriodeVan, dezelfde regel), dag 1–15', async ({ page }) => {
    await era67(page);
    const r = await page.evaluate(() => ({ P: periodeVan('2026-12-08'), Q: vorigePeriode(periodeVan('2026-12-08')), v7: periodeVan('2026-11-07').soort }));
    expect([r.P.start, r.P.eind]).toEqual(['2026-11-24', '2026-12-23']);
    expect(r.v7).toBe('maand');   // periodeVan kent voor 7 nov alleen de korte maand november 1–23
    expect([r.Q.start, r.Q.eind, r.Q.ym]).toEqual(['2026-10-24', '2026-11-23', '2026-10']);
    const K = await kaart67(page);
    expect(K.Q).toEqual(['2026-10-24', '2026-11-23', '2026-10-24', '2026-11-07']);
  });
  test('e - de tabel: nu en vorige per regel, Uit inkomen = potjes + vaste lasten, Totaal = alles', async ({ page }) => {
    await era67(page);
    const K = await kaart67(page);
    const [p, v, ui, d, e, t] = K.rijen;
    /* v546 (punt 78): vaste lasten staan tegen het plan, en Uit inkomen en Uitgegeven dragen geen vorige meer */
    expect(p).toEqual([304, 250]); expect(v).toEqual([10, null]); expect(d).toEqual([400, 0]); expect(e).toEqual([0, 0]);
    expect(ui).toEqual([p[0] + v[0], null]);   // zonder het spaardoel
    expect(t).toEqual([714, null]);
    expect(K.kop2).toBe(false);   // onderhoud8 (punt 73): de regel "dag X van Y · vorige periode op dag X" is vervallen
    /* v546 (punt 77): de zin rekent met de getallen van de tabel (potjes 304 tegen 250 op dag 15) en zet de vaste lasten tegen het plan */
    expect(K.zin).toBe('Het verschil komt uit Inrichting woning. Je potjes liggen €54 hoger dan vorige periode op dag 15. Je vaste lasten lopen volgens plan.');
  });
  test('f - Dagelijks en Per keer met de indeling van potSoortEffectief, in beide vensters; Dagelijks = tempoUit van de tegel', async ({ page }) => {
    await era67(page);
    const K = await kaart67(page);
    expect([K.dagV, K.keerV, K.dag, K.keer]).toEqual([160, 90, 130, 174]);
    expect(K.dag + K.keer).toBe(K.potUit);
    expect(K.dag).toBe(K.tempoUit);
  });
  test('g - het sheet: KPI, conclusiezin, pivot, drijvers en Indeling checken (Shell vorige keer Vices, nu Vervoer)', async ({ page }) => {
    await era67(page);
    const S = await page.evaluate(() => { go('ins'); renderIns(); openEruitSoort('potjes'); const el = document.querySelector('[data-potgedrag]');
      return { kpi: [...el.querySelectorAll('[data-potkpi]')].map((x) => [x.dataset.potkpi, +x.dataset.delta]), zin: el.querySelector('[data-potzin]').innerText,
        groep: [...el.querySelectorAll('[data-potgroep]')].map((x) => x.dataset.potgroep), drijf: [...el.querySelectorAll('[data-potdrijver]')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()),
        check: (el.querySelector('[data-potindeling]') || {}).innerText || '', som: +document.getElementById('insEruitSheet').dataset.eruitsheetsom }; });
    expect(S.kpi).toEqual([['dag', -30], ['keer', 84], ['totaal', 54]]);
    /* onderhoud8 (punt 71): de eerste zin met de drijver binnen dagelijks, de tweede over het totaal omdat dat een ander teken heeft */
    expect(S.zin).toBe('Je dagelijkse uitgaven liggen €30 lager (−19%), vooral door Vices (−€60). In het totaal (+€54) valt dat weg door Vervoer & auto (+€84).');
    expect(S.groep).toEqual(['dag', 'keer', 'totaal']);
    expect(S.drijf[0]).toBe('+€84 Vervoer & auto · 2× Tango à €80 tegen €90 · Shell Laarderhoogt €14');
    expect(S.drijf[1]).toBe('−€60 Vices · vorige periode Shell Muntbergweg €60');
    expect(S.check).toBe('Indeling checken: Shell (€60) stond vorige keer bij Vices, nu bij Vervoer & auto.');
    expect(S.som).toBe(304);
  });
  test('h - zonder vorige periode: geen kolommen, geen gedragsblok, wel een regel', async ({ page }) => {
    await era67(page, { alleenNu: true });
    const K = await kaart67(page);
    expect(K.Q).toBe(null); expect(K.geen).toBe(true); expect(K.rijen[0]).toEqual([K.potUit, null]);   // zonder historie is Spotify nog geen herkende vaste last en telt hij in een potje expect(K.kop2).toBe('dag 15 van 30');
    const g = await page.evaluate(() => { openEruitSoort('potjes'); return document.querySelector('[data-potgedrag]').innerText; });
    expect(g).toBe('Potjes · nog geen vorige periode om mee te vergelijken');
  });
});

/* ===== punt 66 · de Potjes-tegel: subregel, balk en streepje lezen tempoUit tegen het tempo ===== */
test.describe('punt 66 - de subregel van de Potjes-tegel', () => {
  test('i - "tempo: tempoUit van tempo tot vandaag", het verschil is de statusregel; balk en streepje op dezelfde schaal', async ({ page }) => {
    await era67(page);
    const r = await page.evaluate(() => { go('ins'); renderIns(); const k = document.getElementById('insMaand'), T = periodeTegelData(), sub = k.querySelector('[data-instemposub]');
      openInsPotjesPeriode(); const sh = document.getElementById('insPotjesSheet').innerText; closeSheet();
      return { sub: sub.innerText, a: +sub.dataset.tempouit, b: +sub.dataset.tempo, d: +k.dataset.instempoverschil, status: k.querySelector('[data-instempotxt]').innerText, groot: k.querySelector('[data-insgetal]').innerText,
        balk: +k.querySelector('[data-insseg="potjes"]').dataset.balkpct, streep: +k.querySelector('[data-instempostreep]').dataset.streeppct, T: { uit: T.tempoUit, tempo: T.tempo, bud: T.tempoBud, pot: T.potUit }, tegelTxt: k.innerText, sh }; });
    expect(r.sub).toBe(`tempo: €${r.T.uit} van €${r.T.tempo} tot vandaag`);
    expect(r.a - r.b).toBe(r.d);
    expect(r.status).toBe(r.d > 0 ? `€${r.d} boven tempo` : r.d < 0 ? `€${-r.d} onder tempo` : 'op tempo');
    expect(r.groot).toBe(`€${r.T.pot}`);   // het grote getal blijft alle potjes
    expect(r.balk).toBeCloseTo(Math.min(r.T.uit / r.T.bud * 100, 100), 2); expect(r.streep).toBeCloseTo(Math.min(r.T.tempo / r.T.bud * 100, 100), 2);
    expect(r.tegelTxt).not.toMatch(/contant inbegrepen/);
  });
});

/* ===== punt 59, 60 en 65 · weg wat naar niets meer wijst ===== */
test.describe('punt 59/60/65 - opgeruimd', () => {
  test('j - geen Andere patronen en geen "telt ook mee in" meer in de bron', async () => {
    expect(BRON).not.toMatch(/function gripAnderePatronen|function begAndereToggle|function gripTeltOokMee|function gripSymMetStaaf/);
    expect(BRON).not.toMatch(/data-anderepatron|data-teltookmee/);
  });
});

module.exports = { MAIN, LEEF, SAV };
