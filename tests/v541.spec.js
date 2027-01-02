/* v541 · de Marge-tegel op Grip (vervangt Budget in de salarisperiode), het Marge-sheet, "Als je zo doorgaat" zonder "Totaal saldo op",
 * de melding "Tempo boven plan" en de getoonde salarisdatum (0.3). Fixture v538-stand (4 dec, GECONSTRUEERD); de getallen van het toestel
 * toetst tests/v541-export.spec.js (MINDER_EXPORT). Elke test heeft een sabotage in tools/v541-sab.json. */
const { test, expect } = require('./klok');
const S = require('./v538-stand');

/* een boeking erbij verplaatst ook het saldo van zijn rekening (de fixture draagt handmatige saldi, SET.manualBal) */
async function boot(page, o) { await S.boot(page, Object.assign({}, o || {}));
  await page.evaluate(() => { window.__bal = (acc, d) => { if (SET.manualBal && SET.manualBal[acc] != null) SET.manualBal[acc] = +SET.manualBal[acc] + d; else ACCMETA[acc].balance = (+ACCMETA[acc].balance || 0) + d; };
    /* het saldo geldt vanaf vandaag (anders valt een boeking na de saldodatum buiten het beginsaldo) */
    window.__balVandaag = (acc) => { SET.manualBalDatum = Object.assign({}, SET.manualBalDatum || {}); SET.manualBalDatum[acc] = vandaagYMD(); save(); };
    window.__acc = (niet) => OWN.filter((a) => rekActief(a)).find((a) => a !== niet && accBalance(a) != null); }); }
const md = (page) => page.evaluate(() => { const M = margeData(); return M && { begin: M.begin, netto: M.netto, aanvoer: M.aanvoer, inleg: M.inleg, marge: M.marge, stand: M.stand,
  salaris: M.salaris, salVerwacht: M.salVerwacht, potGemeten: M.potGemeten, kasUit: M.kasUit, opn: M.opn, contantNu: M.contantNu, res: M.res, uitDoel: M.uitDoel, eind: M.eind, nu: M.nu, koppel: M.koppel }; });

test.describe('v541', () => {
  test('a · de stand: Rustig bij marge > 0, Let op bij marge ≤ 0 met aanvoer > 0, Zorg bij aanvoer ≤ 0 (de grenzen)', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => [margeStand(1, 100), margeStand(0, 100), margeStand(-1, 100), margeStand(-1, 1), margeStand(-1, 0), margeStand(5, 0), margeStand(0.5, 0.5)]);
    expect(r).toEqual(['rustig', 'letop', 'letop', 'letop', 'zorg', 'zorg', 'rustig']);
  });

  /* v568: de tegel is weg; het hoofdbedrag staat bovenaan Zien (#gripTop) en het oordeel in het sheet. Deze stand heeft geen eenmalig geld van voor de
     periode, dus het hoofdbedrag (over) is de marge. */
  const top = (page) => page.evaluate(() => { go('maand'); gripKiesTab('zien'); const t = document.querySelector('#gripTop'); const r = { over: +t.dataset.over, tekst: t.innerText, kleur: t.querySelector('[data-gripover]').getAttribute('style'), tegels: document.querySelectorAll('#s-maand [data-meter]').length };
    openMarge(); r.label = document.querySelector('#margeSheet [data-margestandlabel]').innerText; closeSheet(); return r; });
  test('b · Rustig op de stand: het bedrag staat bovenaan Zien, zonder tegels (v568)', async ({ page }) => {
    await boot(page);
    const M = await md(page);
    expect(M.stand).toBe('rustig');
    expect(Math.abs(M.marge - (M.aanvoer - M.inleg))).toBeLessThan(0.01);
    const r = await top(page);
    expect(r.tegels).toBe(0); expect(r.over).toBe(Math.round(M.marge));
    expect(r.tekst).toMatch(/^Dit houd je over\s+€/); expect(r.tekst).not.toMatch(/marge/i); expect(r.kleur).toContain('--green'); expect(r.label).toBe('Rustig');
  });

  test('c · Let op: een inleg boven de aanvoer (aanvoer > 0) geeft een tekort', async ({ page }) => {
    await boot(page);
    const v = await md(page);
    await page.evaluate((extra) => { SET.salVerdeling = Object.assign({}, SET.salVerdeling || {}, { opzij: Math.round((+(SET.salVerdeling || {}).opzij || 0) + extra) }); save(); render(); }, v.marge + 50);
    const M = await md(page);
    expect(M.aanvoer).toBeGreaterThan(0); expect(M.marge).toBeLessThanOrEqual(0); expect(M.stand).toBe('letop');
    const t = await top(page);
    expect(t.over).toBe(Math.round(M.marge)); expect(t.tekst).toMatch(/^Dit kom je tekort\s+€/); expect(t.kleur).toContain('--red'); expect(t.label).toBe('Let op');
  });

  test('d · Zorg: een uitgave die de aanvoer onder nul zet', async ({ page }) => {
    await boot(page);
    const v = await md(page);
    await page.evaluate((x) => { const acc = rekBetaal().find((a) => accBalance(a) != null);   // v561 ronde 4: van een betaalrekening; wat je van je spaarrekening betaalt is uit je reserves
      const t = { id: 'v541zorg', date: '2026-11-28', amount: -x, acc, name: 'Garage Groot', desc: 'BEA, Betaalpas Garage Groot', typ: '', ref: '', src: 'csv', accName: '', refNums: [] };
      categorize(t); TX.push(t); OVR[t.id] = 'vervoer'; __bal(acc, -x); save(); render(); }, Math.ceil(v.aanvoer) + 200);
    const M = await md(page);
    expect(M.aanvoer).toBeLessThanOrEqual(0); expect(M.stand).toBe('zorg');
    expect((await top(page)).label).toBe('Zorg');
  });

  test('e · de som: begin + delen = nu, netto = eind − begin, aanvoer = netto + spaardoel + reservering + uitgeleend + Groeien', async ({ page }) => {
    await boot(page);
    const M = await page.evaluate(() => margeData());
    const stappen = M.begin + M.salaris - M.vastBet - M.potGemeten - M.uitDoel - M.res - M.groeien - M.uitgeleend + M.terug;
    expect(Math.abs(stappen - M.nu)).toBeLessThan(0.02);
    expect(Math.abs(M.netto - (M.eind - M.begin))).toBeLessThan(0.02);
    expect(Math.abs(M.aanvoer - (M.netto + M.uitDoel + M.res + M.uitgeleend - M.terug + M.groeien))).toBeLessThan(0.02);
    expect(M.uitDoel).toBeGreaterThan(0);   // de stand draagt een uitgave uit Inrichting (invoermeting)
    /* de koppelregel sluit per constructie: marge = buiten + onder + rest, en de rest is de som van zijn delen */
    const K = M.koppel;
    expect(Math.abs(M.marge - (K.buiten + K.onder + K.rest))).toBeLessThan(0.02);
    expect(Math.abs(K.rest - (-K.bb - K.xG + K.afr))).toBeLessThan(0.02);
    expect(K.buiten).toBeCloseTo(M.salaris - K.budget - M.inleg, 1);
  });

  test('f · een salaris van de volgende periode (20 dec) telt niet in de aanvoer van 24 nov – 23 dec', async ({ page }) => {
    await boot(page, { dag: '2026-12-22' });
    await page.evaluate(() => __balVandaag(TX.find((x) => x.amount > 0 && recurKey(x) === salBron().key).acc));
    const voor = await md(page);
    await page.evaluate(() => { const B = salBron(), t0 = TX.find((x) => x.amount > 0 && recurKey(x) === B.key && String(x.date).startsWith('2026-11'));
      const t = Object.assign({}, t0, { id: 'v541sal20', date: '2026-12-20', refNums: [] }); categorize(t); TX.push(t); __bal(t.acc, t.amount); save(); render(); });
    const na = await md(page);
    const P = await page.evaluate(() => { const P = periodeVan(vandaagYMD()); return { start: P.start, eind: P.eind, sal: periodeStandEind().sal }; });
    expect(P.start).toBe('2026-11-24'); expect(P.eind).toBe('2026-12-23');
    expect(P.sal && P.sal.binnen).toBe(true);   // invoermeting: hij is binnen en hoort bij de volgende periode
    expect(na.salaris).toBe(voor.salaris);
    expect(Math.abs(na.aanvoer - voor.aanvoer)).toBeLessThan(0.02);
    expect(Math.abs(na.marge - voor.marge)).toBeLessThan(0.02);
  });

  test('g · besluit 3b: de vlag "uit een reservering" en een afschrijving van de reserveringsrekening tellen elk een keer terug', async ({ page }) => {
    await boot(page);
    const voor = await md(page);
    const r = await page.evaluate(() => { const ra = resAccId(); const bet = __acc(ra);
      const mk = (id, acc, a, n) => { const t = { id, date: '2026-11-29', amount: -a, acc, name: n, desc: 'BEA, Betaalpas ' + n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'zorg'; __bal(acc, -a); return t; };
      const t1 = mk('v541res1', bet, 120, 'Tandarts Wit'); SET.uitReservering = Object.assign({}, SET.uitReservering || {}); SET.uitReservering[t1.id] = 120;
      const t2 = mk('v541res2', ra, 80, 'Fysio Groen');
      save(); render(); return { ra, f1: margeReservering(t1), f2: margeReservering(t2) }; });   // categorize() geeft een boeking een hash-id: lees de objecten zelf
    expect(r.ra).toBeTruthy();   // invoermeting: er is een reserveringsrekening
    expect(r.f1).toBe(120); expect(r.f2).toBe(80);
    const na = await md(page);
    expect(Math.round((na.res - voor.res) * 100) / 100).toBe(200);
    /* de twee uitgaven (200) gaan van het saldo af en tellen als gepland terug: de aanvoer verandert niet */
    expect(Math.abs(na.aanvoer - voor.aanvoer)).toBeLessThan(0.02);
    const sh = await page.evaluate(() => { openMarge(); const e = document.querySelector('[data-margesom="res"]'); return e ? e.innerText : null; });
    expect(sh).toMatch(/gepland/);
  });

  test('h · contant opnemen is geen uitstroom: twee opnames van 250 en een telling van 300 geven contant begin 0 en 200 contant uitgegeven', async ({ page }) => {
    await boot(page);
    const voor = await md(page);
    expect(voor.contantNu).toBe(0); expect(voor.opn).toBe(0);   // invoermeting: geen contant aan het begin, geen opname
    await page.evaluate(() => { const acc = __acc(resAccId());
      for (const n of [1, 2]) { const t = { id: 'v541opn' + n, date: '2026-11-25', amount: -250, acc, name: 'Geldmaat', desc: 'GEA, BETAALPAS Geldmaat ' + n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); __bal(acc, -250); }
      contantOpslaan(300, 'jij'); save(); render(); });
    const na = await md(page);
    expect(na.opn).toBe(500); expect(na.contantNu).toBe(300); expect(na.kasUit).toBe(200);   // invoermeting: de telling zegt 200 uitgegeven
    /* het beginsaldo verandert niet (er was geen contant op 24 nov) en "potjes en contant" stijgt alleen met de 200 die contant uitging */
    expect(Math.abs(na.begin - voor.begin)).toBeLessThan(0.02);
    expect(Math.abs((na.potGemeten - voor.potGemeten) - 200)).toBeLessThan(0.02);
  });

  /* v568: test i ("Tempo boven plan" per week) is vervallen: die melding is "Potjes gaan te snel" met wat je uitgaf en wat gepland was (v568.spec.js 12) */
  test('j · 0.3: 20 dec ingevuld geeft "salaris rond 21 dec" (weekendregel) en de periode blijft 24 nov – 23 dec', async ({ page }) => {
    await boot(page);
    const voor = await page.evaluate(() => { openMarge(); const r = { meta: document.querySelector('[data-margevolgendsalaris],[data-margesalverwacht]').innerText, P: periodeVan(vandaagYMD()) }; closeSheet(); return r; });   // v568: de datum staat in Je kasstroom en niet meer als regel op Zien
    expect(voor.meta).toMatch(/24 dec/);   // zonder instelling de regeldatum (niets voorgeselecteerd)
    const r = await page.evaluate(() => { salTonenZet('2026-12', '2026-12-20'); go('maand'); render(); const P = periodeVan(vandaagYMD());
      return { rond: salTonenDatum('2026-12'), P: { start: P.start, eind: P.eind },
        regel: salarisVerwacht('2026-12').datum, volgend: periodeVan('2026-12-24').start, pDec20: periodeVan('2026-12-20').start, sp: salPeriode().cur.eind }; });
    expect(r.rond).toBe('2026-12-21');
    expect(r.P).toEqual({ start: '2026-11-24', eind: '2026-12-23' });
    expect(r.regel).toBe('2026-12-24'); expect(r.volgend).toBe('2026-12-24'); expect(r.pDec20).toBe('2026-11-24'); expect(r.sp).toBe('2026-12-23');
    const s = await page.evaluate(() => { openMarge(); const e = document.querySelector('[data-margevolgendsalaris],[data-margesalverwacht]'); return e && e.innerText; });
    expect(s).toMatch(/21 dec/);
    const i = await page.evaluate(() => { go('set'); openSetSub('inkomen'); const e = document.querySelector('#salTonenInstel'); return e && e.innerText; });
    expect(i).toMatch(/21 dec/); expect(i).toMatch(/23 dec/);
  });

  test('k · de budget-uitkomst staat in de budgetbalk (v542, was "Als je zo doorgaat"), zonder "Totaal saldo op"', async ({ page }) => {
    await boot(page);
    /* v542: "Als je zo doorgaat" is de budgetbalk onder de tegels (#gripBudgetBalk, data-budgetbalk = verwacht − budget, dezelfde begBrug) */ 
    const r = await page.evaluate(() => { go('maand'); gripKiesTab('begrijpen'); const e = document.querySelector('#gripBudgetBalk'); return { t: e.innerText, oud: !!document.querySelector('#gripZoDoorgaat'), v: !!e.querySelector('[data-bbkop]') }; });
    expect(r.t).not.toMatch(/Totaal saldo op/); expect(r.oud).toBe(false); expect(r.v).toBe(true);
  });

  test('l · het Marge-sheet: kop met stand, twee kaarten, de som, de koppelregel en de voetnoot; past op 360 en 390', async ({ page }) => {
    for (const w of [360, 390]) {
      await page.setViewportSize({ width: w, height: 800 });
      await boot(page);
      const r = await page.evaluate(() => { openMarge(); const s = document.querySelector('#margeSheet'), sh = document.querySelector('#sheet'), M = margeData();
        return { stand: s.querySelector('[data-margestandlabel]').innerText, kaarten: [!!s.querySelector('[data-margedagen] svg[data-margegrafiek]'), !!s.querySelector('[data-margewaterval]')],
          stappen: [...s.querySelectorAll('[data-margestap]')].map((e) => e.dataset.margestap), marge: +s.querySelector('[data-margesom="marge"]').innerText.replace(/[^\d-−]/g, '').replace('−', '-'),
          aanvoer: s.querySelector('[data-margesom="aanvoer"]').innerText, koppel: s.querySelector('[data-margekoppel]').innerText, voet: s.querySelector('[data-margevoet]').innerText,
          over: sh.scrollWidth > sh.clientWidth + 1, M: Math.round(M.marge), band: !!s.querySelector('[data-margedoelband]'), sal: !!s.querySelector('[data-margesalaris]'),
          zdv: (() => { closeSheet(); go('maand'); gripKiesTab('begrijpen'); const z = document.querySelector('#gripBudgetBalk'); return z ? +z.dataset.budgetbalk : null; })() }; });   // v542: de budgetbalk
      expect(r.stand).toBe('Rustig'); expect(r.kaarten).toEqual([true, true]);
      expect(r.stappen.filter((k) => !['vergoeding', 'eenmalig', 'inkoverig'].includes(k)).slice(0, 4)).toEqual(['begin', 'salaris', 'vast', 'potjes']); expect(r.stappen).toContain('nu');   // v568: overig inkomen is een eigen stap en Nu staat ertussen
      expect(r.stappen).toContain('doel'); expect(r.stappen.slice(-3)).toEqual(['vastnog', 'potnog', 'eind']);
      expect(r.marge).toBe(r.M); expect(r.koppel).toMatch(/^Waarom €/); expect(r.koppel).toMatch(/onder budget/);
      /* het bedrag onder budget in de koppelregel is dat van "Als je zo doorgaat" (de export-run op 7961872: €178 op beide) */
      expect(r.zdv).not.toBeNull(); expect(+(r.koppel.match(/€([\d.]+) onder budget\.$/) || [])[1].replace(/\./g, '')).toBe(-r.zdv);   // v541b: het derde deel van de koppelregel
      expect(r.voet).toMatch(/^Dit is geld zonder bestemming\. Het is een verwachting op je uitgavenpatroon: elke boeking tot 23 dec kan het groter of kleiner maken\.$/);
      expect(r.over).toBe(false); expect(r.band).toBe(true); expect(r.sal).toBe(true);
    }
  });
  test('m · uitgeleend (komt terug) en de inleg naar Groeien gaan van het saldo af en tellen terug: de aanvoer verandert niet', async ({ page }) => {
    await boot(page);
    const voor = await page.evaluate(() => { const M = margeData(); return { aanvoer: M.aanvoer, groeien: M.groeien, uitgeleend: M.uitgeleend, netto: M.netto }; });
    await page.evaluate(() => { const acc = __acc(resAccId());
      const mk = (id, a, n, c) => { const t = { id, date: '2026-11-30', amount: -a, acc, name: n, desc: n, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = c; __bal(acc, -a); return t; };
      mk('v541leen', 100, 'Ma Bos', 'uitgeleend');
      const g = mk('v541groei', 200, 'Stichting Peaks', 'sparen'); SET.bezitKoppel = Object.assign({}, SET.bezitKoppel || {}); SET.bezitKoppel[g.id] = 'kay';
      save(); render(); });
    const na = await page.evaluate(() => { const M = margeData(); return { aanvoer: M.aanvoer, groeien: M.groeien, uitgeleend: M.uitgeleend, netto: M.netto }; });
    expect(na.uitgeleend - voor.uitgeleend).toBe(100);
    expect(na.groeien - voor.groeien).toBe(200);   // invoermeting: Groeien (lagenTegelData) ziet de inleg
    expect(Math.round(na.netto - voor.netto)).toBe(-300);
    expect(Math.abs(na.aanvoer - voor.aanvoer)).toBeLessThan(0.02);
    const st = await page.evaluate(() => { openMarge(); return [...document.querySelectorAll('[data-margestap]')].map((e) => e.dataset.margestap); });
    expect(st).toContain('uitgeleend'); expect(st).toContain('groeien');
  });
  test('n · nacontrole: "Potjes en contant" zonder opnemen, eigen kleur voor gepland en komt terug, terug als instroom, de regel Rest pas boven EUR 5', async ({ page }) => {
    await boot(page);
    const R = await page.evaluate(() => { const M0 = margeData();
      const M = Object.assign({}, M0, { uitDoelPer: { Inrichting: 120 }, res: 40,
        uitgeleendTx: [{ date: '2026-11-30', amount: -100 }], terugTx: [{ date: '2026-12-02', amount: 60 }] });
      const box = document.createElement('div'); box.innerHTML = margeWaterval(M);
      const kl = (k) => { const e = box.querySelector(`[data-margestap="${k}"] i`); return e ? e.style.background : null; };
      const pot = box.querySelector('[data-margestap="potjes"]').innerText;
      const sheet = (rest) => { const K = Object.assign({}, M0.koppel, { rest }); const b = document.createElement('div');
        b.innerHTML = margeSheetHtml(Object.assign({}, M0, { koppel: K })); return !!b.querySelector('[data-margerest]'); };
      return { pot, doel: kl('doel'), res: kl('res'), uit: kl('uitgeleend'), terug: kl('terug'), vast: kl('vast'),
        r174: sheet(1.74), r5: sheet(5), r501: sheet(5.01), rmin6: sheet(-6) }; });
    expect(R.pot).toMatch(/Potjes en contant/); expect(R.pot).not.toMatch(/opnemen/);
    expect(R.vast).toBe('var(--red)');
    expect(R.doel).toBe('var(--blue)'); expect(R.uit).toBe('var(--violet)'); expect(R.res).toBe('var(--teal)');
    expect(R.terug).toBe('var(--green)');
    expect(R.r174).toBe(false); expect(R.r5).toBe(false); expect(R.r501).toBe(true); expect(R.rmin6).toBe(true);
  });
});
