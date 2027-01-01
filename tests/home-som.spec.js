/* v378: HOME LEEST ALS EEN SOM (mockup "Home saldo"): saldo, nog te ontvangen, vrij te besteden, verwacht eind.
   Het saldoblok is een tikplek, de uitleg over een oud saldo staat achter een i, Saldo nu telt op tot het totaal, en
   de eindstand van de maand komt uit EEN dagreeks (maandVerloop()), ook voor monthLiquidity().projected en de dagen
   van deze maand in liquidityDaily(). De stand is die van inzichten-stand.js (7 oktober 2026); GECONSTRUEERD. */
const { test, expect } = require('./klok');
const I = require('./inzichten-stand');
const MAIN = I.MAIN, SPAAR = I.SPAAR;
const OUD = { manualBalDatum: { [MAIN]: '2026-10-03' } };          // de nieuwste boeking op MAIN is van 6 oktober
const BONUS = { irregularIncome: [{ id: 'b1', naam: 'Bonus', ym: '2026-10', amount: 2500 }] };

async function home(page, o) { await I.boot(page, o); await page.evaluate(() => { go('dash'); renderDash(); }); }

test.describe('a · Home: volgorde en het saldoblok', () => {
  /* v439: vrij te besteden en Verwacht eind staan niet meer op Home (gevraagd door de gebruiker); het saldoblok blijft */
  test('Home draagt het saldoblok, en geen vrij te besteden, verwacht eind of Nog te ontvangen', async ({ page }) => {
    await home(page);
    expect(await page.locator('#s-dash [data-saldoblok]').count()).toBe(1);
    for (const sel of ['[data-vrij]', '[data-verwachteind]', '#homeOntvangen']) expect(await page.locator('#s-dash ' + sel).count()).toBe(0);
  });
  test('het saldoblok heeft precies een tikplek, en de regel bank en contant staat niet meer op Home', async ({ page }) => {
    await home(page, { set: OUD });
    const r = await page.evaluate(() => { const b = document.querySelector('[data-saldoblok]');
      const met = [b, ...b.querySelectorAll('[onclick]')].filter((e) => e.getAttribute('onclick'));
      const nav = met.filter((e) => !/showTip/.test(e.getAttribute('onclick')));
      return { nav: nav.map((e) => e.getAttribute('onclick')), ingang: (b.innerText.match(/\d+ rekening(en)?/g) || []).length,
        split: document.querySelectorAll('#s-dash [data-saldosplit]').length, tekst: document.getElementById('s-dash').innerText };
    });
    expect(r.nav).toEqual(['openBalances()']);
    expect(r.ingang).toBe(1);   // v566: "N rekeningen" is de ene ingang, zonder chevron
    expect(r.split).toBe(0);
    expect(r.tekst).not.toContain('op de bank');
  });
  test('een tik op het saldo opent Saldo nu', async ({ page }) => {
    await home(page);
    await page.click('[data-totaalsaldo]');
    await expect(page.locator('[data-saldonukop]')).toBeVisible();
  });
});

test.describe('b · bijgewerkt-label', () => {
  test('zonder oud saldo geen label', async ({ page }) => {
    await home(page);
    expect(await page.locator('#s-dash [data-bijgewerkt]').count()).toBe(0);
  });
  test('met een oud saldo Home zonder label; de datum en de uitleg staan in het overzicht', async ({ page }) => {
    await home(page, { set: OUD });
    /* v566: de versheid staat in het overzicht achter "N rekeningen", met de uitleg eronder */
    await expect(page.locator('#s-dash [data-bijgewerkt]')).toHaveCount(0);
    const dash = await page.locator('#s-dash').innerText();
    expect(dash).not.toContain('Wat daar tussenin gebeurde');
    await page.click('[data-rekeningen]');
    expect(await page.locator('#sheet [data-bijgewerkt]').innerText()).toContain('bijgewerkt 3 okt');
    expect(await page.locator('#sheet [data-saldoachterzin]').innerText()).toContain('Wat daar tussenin gebeurde zit hier nog niet in');
  });
});

/* v438: het inkomen dat nog komt staat in de sheet "Verwacht eind" (dezelfde bron, monthLiquidity().incDue), de verwachte bonus in de
   kaart "Verwacht saldo eind <maand>" op Inzichten */
const veInkomen = page => page.evaluate(() => { openVerwachtEind(); const r = document.querySelector('#verwachtEindSheet [data-veterm="inkomen"]'); const v = { v: +r.dataset.bedrag, t: r.innerText }; closeSheet(); return v; });
test.describe('c · Nog te ontvangen (v438: in de sheet Verwacht eind en op Inzichten)', () => {
  test('het bedrag staat een keer, met de bron', async ({ page }) => {
    await home(page);
    const r = await veInkomen(page);
    expect(r.v).toBe(5216); expect(r.v).toBe(await page.evaluate(() => monthLiquidity().incDue));
    expect(r.t).toContain('Werkgever');
  });
  test('een verwachte bonus is een grijze regel op Inzichten en telt niet mee in vrij te besteden of verwacht eind', async ({ page }) => {
    await home(page);
    const zonder = await page.evaluate(() => ({ safe: safeToSpend().safe, eind: maandVerloop().eind }));
    await home(page, { set: BONUS });
    const r = await page.evaluate(() => { go('ins'); const b = document.querySelector('#insSaldoEind [data-insbonus]');
      return { b: b && b.innerText, safe: safeToSpend().safe, eind: maandVerloop().eind }; });
    expect((await veInkomen(page)).v).toBe(5216);
    expect(r.b).toBe('+ bonus €2.500 · eenmalig · telt mee zodra binnen');
    expect(r.safe).toBe(zonder.safe); expect(r.eind).toBe(zonder.eind);
  });
  test('een deel van het salaris binnen verlaagt het bedrag', async ({ page }) => {
    await home(page, { extraTx: [{ id: 'sd1', date: '2026-10-05', amount: 2000, name: 'Werkgever', desc: 'SALARIS LOON' }] });
    expect((await veInkomen(page)).v).toBe(3216);
  });
  test('alles binnen en geen bonus verwacht: geen inkomen meer en geen bonusregel; met een bonus wel de regel', async ({ page }) => {
    const sal = [{ id: 'sd1', date: '2026-10-05', amount: 5216, name: 'Werkgever', desc: 'SALARIS LOON' }];
    await home(page, { extraTx: sal });
    expect((await veInkomen(page)).v).toBe(0);
    expect(await page.evaluate(() => { go('ins'); return document.querySelectorAll('#insSaldoEind [data-insbonus]').length; })).toBe(0);
    await home(page, { extraTx: sal, set: BONUS });
    expect(await page.evaluate(() => { go('ins'); return document.querySelectorAll('#insSaldoEind [data-insbonus]').length; })).toBe(1);
  });
});

/* d · de i bij vrij te besteden: vervallen bij v439, want vrij te besteden staat niet meer op Home en die i had geen andere plek. */

test.describe('e · Saldo nu', () => {
  test('de rijen tellen op tot de kop en tot Totaal saldo op Home, contant is een eigen rij', async ({ page }) => {
    await home(page, { set: OUD });
    const home_ = +(await page.locator('[data-totaalsaldo]').getAttribute('data-totaalsaldo'));
    await page.evaluate(() => openBalances());
    const r = await page.evaluate(() => { const S = document.getElementById('sheet');
      const rijen = [...S.querySelectorAll('[data-saldorij]')].map((e) => +e.dataset.saldorij);
      return { rijen, som: rijen.reduce((a, b) => a + b, 0), kop: +S.querySelector('[data-saldonukop]').dataset.saldonukop,
        totaal: +S.querySelector('[data-saldototaal]').dataset.saldototaal, contant: !!S.querySelector('[data-contantrij]'),
        tekst: S.innerText, tb: Math.round(totalBalance().sum * 100) }; });
    expect(r.contant).toBe(true);
    /* v464 (punt 1): de kop en het totaal zijn de bank; contant is een eigen regel en telt niet in de kop (totalBalance telt hem nog wel) */
    expect(r.som).toBe(r.kop); expect(r.kop).toBe(r.totaal); expect(r.kop).toBe(r.tb - 8000);
    expect(Math.round(r.kop / 100)).toBe(home_);
    expect(r.tekst).toContain('contant €80 · geteld');
    expect(r.tekst).not.toContain('naam aanpassen');
    expect(r.tekst).toMatch(/saldo 3 okt · boekingen tot 6 okt/);
    expect(r.tekst).toMatch(/geteld \d+ \w+ · bijwerken/);
  });
  test('een rekening met EUR 0 is een rij, en een tik op een rij opent de rekening', async ({ page }) => {
    await home(page, { set: { manualBal: { [MAIN]: 3000, [SPAAR]: 0 } } });
    await page.evaluate(() => openBalances());
    expect(await page.locator(`#sheet [data-rek="${SPAAR}"]`).count()).toBe(1);
    expect(await page.locator(`#sheet [data-rek="${SPAAR}"]`).getAttribute('onclick')).toContain('acctRenameOpen');
  });
});

test.describe('f · Verwacht eind van de maand', () => {
  test('eindstand is saldo + inkomen - vaste lasten - potjes, en de rijen tellen op tot de eindregel', async ({ page }) => {
    await home(page, { set: OUD });
    const r = await page.evaluate(() => { const L = monthLiquidity(), V = maandVerloop();
      return { V, som: Math.round(totalBalance().sum) + L.incDue - L.fixDue - varPotjesReserve(thisYM()), proj: L.projected,
        saldo: +document.querySelector('[data-totaalsaldo]').dataset.totaalsaldo,
        ins: (go('ins'), +document.querySelector('#s-ins [data-inssaldoeind]').dataset.inssaldoeind) }; });
    expect(r.V.eind).toBe(r.som); expect(r.proj).toBe(r.V.eind); expect(r.ins).toBe(r.V.eind);   // v439: het staat in de maandkaart op Inzichten
    expect(r.V.start).toBe(r.saldo + 80);   // v464: Home toont de bank, de vooruitrekening telt contant nog mee
    expect(r.V.eind).toBe(14326);   // 12.080 + 5.216 - 817 - 2.153 op deze stand
    await page.click('#s-ins [data-inssaldoeind]');
    const s = await page.evaluate(() => { const S = document.getElementById('verwachtEindSheet');
      const t = [...S.querySelectorAll('[data-veterm]')].map((e) => ({ k: e.dataset.veterm, v: +e.dataset.bedrag }));
      return { t, eind: +S.querySelector('[data-veeind]').dataset.veeind, tekst: S.innerText }; });
    expect(s.t.map((x) => x.k)).toEqual(['start', 'inkomen', 'vast', 'potjes']);
    expect(s.t.reduce((a, x) => a + x.v, 0)).toBe(s.eind);
    expect(s.t[0].v).toBe(r.saldo + 80);   // v464: totaal saldo nu in deze sheet is bank + contant, de rekensom is ongewijzigd
    expect(s.tekst).toContain('bijgewerkt 3 okt');
    expect(s.tekst).toContain('Sparen verlaagt dit getal niet');
    expect(s.tekst).toMatch(/waarvan op je spaarrekening ≈ €11\.431 \(€9\.000 nu \+ €2\.431 inleg deze maand\)/);   // v397: de EUR 231 uit vrij spaargeld gaat standaard terug
    expect(s.tekst).not.toContain('met de bonus erbij');
  });
  test('de bonus staat apart en zit niet in de eindstand', async ({ page }) => {
    await home(page, { set: BONUS });
    await page.evaluate(() => go('ins'));
    await page.click('#s-ins [data-inssaldoeind]');
    const r = await page.evaluate(() => { const S = document.getElementById('verwachtEindSheet');
      return { eind: +S.querySelector('[data-veeind]').dataset.veeind, bonus: +S.querySelector('[data-vebonus]').dataset.vebonus, V: maandVerloop().eind }; });
    expect(r.eind).toBe(r.V); expect(r.bonus).toBe(r.eind + 2500); expect(r.eind).toBe(14326);
  });
  test('de laagste stand ligt niet boven de eindstand en niet boven het startpunt, met een datum', async ({ page }) => {
    await home(page);
    const V = await page.evaluate(() => maandVerloop());
    expect(V.laagste.bedrag).toBeLessThanOrEqual(V.eind);
    expect(V.laagste.bedrag).toBeLessThanOrEqual(V.start);
    expect(V.laagste.ymd).toMatch(/^2026-10-\d\d$/);
    // de potjes gelijk over de dagen na vandaag, met de noemer van het dagbedrag
    const n = await page.evaluate(() => maandDagenOver(thisYM()));
    expect(Math.round(V.perDag * n)).toBe(V.pot);
  });
  test('een rekening zonder saldo maakt het onvolledig, en de sheet noemt hem', async ({ page }) => {
    await home(page, { extraTx: [{ id: 'leeg1', date: '2026-10-02', amount: -5, name: 'Bakker', desc: 'BEA, BETAALPAS BAKKER', acc: 'NL01LEEG0000009999' }] });
    expect(await page.evaluate(() => totalBalance().missing)).toBe(1);
    await page.evaluate(() => go('ins'));
    expect(await page.locator('#s-ins [data-inssaldoeind]').innerText()).toContain('onvolledig');
    await page.click('#s-ins [data-inssaldoeind]');
    await expect(page.locator('[data-veontbreekt]')).toContainText('Zonder bekend saldo');
  });
});

test.describe('g · liquidityDaily leest de dagreeks van deze maand', () => {
  test('de dagen van deze maand zijn de standen van maandVerloop()', async ({ page }) => {
    await home(page);
    const r = await page.evaluate(() => { const V = maandVerloop(), L = liquidityDaily(45);
      return { a: V.dagen.map((x) => Math.round(x.stand)), b: L.bal.slice(0, V.dagen.length).map(Math.round) }; });
    expect(r.b).toEqual(r.a);
  });
  test('"te weinig saldo" volgt de nieuwe dagreeks, ook waar de oude toets zweeg', async ({ page }) => {
    // 13 oktober: de lease (537, de 14e) en Netflix (43, de 15e) vallen in het venster van drie dagen
    await I.boot(page, { dag: '2026-10-13', set: { manualBal: { [MAIN]: 700, [SPAAR]: 0 } } });
    const r = await page.evaluate(() => { const Lq = liquidityDaily(3), tb = totalBalance();
      const t0 = new Date(); t0.setHours(0, 0, 0, 0); const hz = new Date(t0); hz.setDate(hz.getDate() + 2);
      const due = Lq.events.filter((e) => { const d = new Date(e.date); d.setHours(0, 0, 0, 0); return e.amt < 0 && d >= t0 && d <= hz; });
      const dueAmt = due.reduce((s, e) => s - e.amt, 0);
      return { oud: tb.sum < dueAmt, min: Math.min(...Lq.bal.slice(0, 3)), V: maandVerloop().dagen.slice(0, 3).map((x) => x.stand),
        lowbal: scoreNotifs().some((n) => /^lowbal-/.test(n.key)) }; });
    expect(r.oud).toBe(false);            // saldo 780 tegen 580 aan posten: de oude toets vuurde niet
    expect(r.min).toBeLessThan(0);        // met de potjes erbij zakt de dagreeks onder nul
    expect(r.min).toBe(Math.min(...r.V));
    expect(r.lowbal).toBe(true);
  });
});

/* v379: DE SALARISDAG BIJ EEN EERDERE BETALING. recurringSchedule() eist twee betalingen; maandVerloop() valt
   bij een betaling terug op de dag van die laatste betaling, met dezelfde weekendregel. De fixture zet het
   salaris op de 25e; 25 oktober 2026 is een zondag, dus beide routes geven maandag 26 oktober. */
test.describe('h · de salarisdag', () => {
  const dagVan = (page) => page.evaluate(() => { const V = maandVerloop(); return { dag: V.incDag, bron: V.incBron, inc: V.inc,
    schema: recurringSchedule().filter((r) => r.type === 'income').length }; });
  test('een betaling op 25 sep geeft 26 okt, gelijk aan twee betalingen', async ({ page }) => {
    await I.boot(page, { vanaf: '2026-09-01' });
    const een = await dagVan(page);
    expect(een.schema).toBe(0);                     // het schema kent de bron niet: de terugval draagt het
    expect(een).toMatchObject({ dag: '2026-10-26', bron: 'betaling' });
    await I.boot(page, { vanaf: '2026-08-01' });
    const twee = await dagVan(page);
    expect(twee.schema).toBe(1);
    expect(twee).toMatchObject({ dag: '2026-10-26', bron: 'schema' });
  });
  test('een betaling op een doordeweekse dag houdt die dag, zonder verschuiving', async ({ page }) => {
    await I.boot(page, { zonderInkomen: true, extraTx: [{ id: 'sx', date: '2026-09-16', amount: 5216, name: 'Werkgever', desc: 'SALARIS LOON' }] });
    const r = await dagVan(page);
    expect(r).toMatchObject({ dag: '2026-10-16', bron: 'betaling' });   // 16 oktober 2026 is een vrijdag
  });
  test('twee betalingen in dezelfde maand: de laatste wint, en het schema telt ze als een', async ({ page }) => {
    await I.boot(page, { zonderInkomen: true, extraTx: [
      { id: 's1', date: '2026-09-03', amount: 5216, name: 'Werkgever', desc: 'SALARIS LOON' },
      { id: 's2', date: '2026-09-16', amount: 5216, name: 'Werkgever', desc: 'SALARIS LOON' }] });
    const r = await dagVan(page);
    expect(r.schema).toBe(0);
    expect(r).toMatchObject({ dag: '2026-10-16', bron: 'betaling' });   // de 3e zou op vandaag (7 okt) vallen
  });
  test('een meevaller die je als onregelmatig vlagde is geen salarisbetaling', async ({ page }) => {
    await I.boot(page, { zonderInkomen: true, extraTx: [{ id: 'mv', date: '2026-09-16', amount: 2500, name: 'Bonus', desc: 'SALARIS BONUS' }] });
    const r = await page.evaluate(() => { const t = TX.find((x) => x.name === 'Bonus');
      const voor = maandVerloop(); SET.onregelmatig = { [t.id]: 2500 }; save();
      const V = maandVerloop(); return { voor: { dag: voor.incDag, bron: voor.incBron }, na: { dag: V.incDag, bron: V.incBron } }; });
    expect(r.voor).toEqual({ dag: '2026-10-16', bron: 'betaling' });   // ongevlagd telt hij wel: de vlag doet het werk
    expect(r.na).toEqual({ dag: '2026-10-31', bron: null });
  });
  test('zonder eerdere betaling de laatste dag, en de sheet zegt dat als observatie zonder link', async ({ page }) => {
    await I.boot(page, { zonderInkomen: true });
    const r = await dagVan(page);
    expect(r.inc).toBeGreaterThan(0);
    expect(r).toMatchObject({ dag: '2026-10-31', bron: null });
    await page.evaluate(() => openVerwachtEind());
    const s = page.locator('[data-vesalaris]');
    await expect(s).toHaveText('salarisdatum onbekend · gerekend op de laatste dag');
    expect(await s.evaluate((e) => !!e.closest('a,button') || !!e.getAttribute('onclick'))).toBe(false);
  });
  test('met een bekende dag staat de observatie er niet', async ({ page }) => {
    await I.boot(page, { vanaf: '2026-09-01' });
    await page.evaluate(() => openVerwachtEind());
    expect(await page.locator('[data-vesalaris]').count()).toBe(0);
  });
});
