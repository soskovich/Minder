// v141: vierde coach-ingang, vanaf het maandscherm. Dit is het maandgesprek: het opent bij één
// regel, in de zin die daar al staat, en eindigt in een afspraak die je volgende maand
// terugziet. Anders dan 'lek' en 'horizon' mag dit onderwerp wél een afspraak wegschrijven.
// Kritiek: de oude afspraak verdwijnt pas op het moment dat de nieuwe er staat.
// De service worker staat globaal uit via playwright.config.js.
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const { seed, open, CUR } = require('./budget-fixture');
const { beslisIngangen, beslisKeys , openRegelUI, gripOp } = require('./beslis-sheet');   // v320: de ingang staat in de sheet

const overMaanden = (n) => {
  const d = new Date(); d.setMonth(d.getMonth() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};

function tweak(fn) {
  const p = seed();
  const set = JSON.parse(p.minder_set);
  fn(set);
  p.minder_set = JSON.stringify(set);
  return p;
}

const metDoel = (extra) => tweak((s) => {
  s.goals = [{ id: 'gA', naam: 'Kosten koper huis', doel: 12000, gespaard: 0,
    allocMode: 'fixed', perMaand: 100, streefdatum: overMaanden(6) }];
  s.planOrder = ['gA', 'noodfonds'];
  if (extra) extra(s);
});

// twee tekorten: de buffer van de fixture dekt maar twee maanden, en het doel haalt zijn datum
// niet. buffer staat vóór doel in MAAND_VOLGORDE, dus die hoort te winnen.
/* v305: de buffer komt hier werkelijk tekort. De basisfixture zet `nfToegewezen` hoog om de grendel
   open te houden, en tot v304 kon de bufferregel daarnaast een tekort melden omdat die het SALDO las.
   Sinds v305 lezen ze hetzelfde getal, dus een tekort is een LAGE toewijzing; het spaarsaldo draagt
   hem, dus de controle van besluit 2 zwijgt. `eenTekort` blijft werken zoals hij deed: daar is de
   toewijzing wel vol en dus de buffer in orde. */
const tweeTekorten = (extra) => metDoel((s) => { s.nfToegewezen = 500; if (extra) extra(s); });

// één tekort: met een ruime spaarrekening is de buffer op peil en blijft alleen het doel over
const eenTekort = (extra) => metDoel((s) => {
  s.manualBal = { NL01MAIN0000001111: 4000, NL01SAVE0000004323: 50000 };
  if (extra) extra(s);
});

async function maand(page, payload) {
  await open(page, payload || eenTekort());
  await page.evaluate(() => go('maand'));
  await page.waitForSelector('#s-maand .card');
}
/* v320: de weg naar het gesprek loopt sinds deze ronde via de sheet: de lijstregel is de knop en
   de vraag staat daarin. Twee tikken, dus het staat hier een keer in plaats van bij elke test. */
/* v340: de lijstregel is een tegel geworden (of een regel onder Let op); de eerste in schermvolgorde. */
async function opentGesprek(page) {
  const k = (await beslisKeys(page))[0];
  await openRegelUI(page, k);   // v387: via de sheet van de Beleggen-meter of Let op
  await page.locator('#sheet [data-beslisknop]').first().click();
}
const wachtKeuze = (page) => page.waitForFunction(
  () => document.querySelectorAll('#coCh .cch').length > 0, null, { timeout: 15000 });
async function kies(page, txt) {
  await page.waitForFunction((t) => [...document.querySelectorAll('#coCh .cch')].some((b) => b.innerText.indexOf(t) >= 0), txt, { timeout: 15000 });
  await page.locator('#coCh .cch', { hasText: txt }).first().click();
}
const log = (page) => page.evaluate(() => JSON.stringify(SET.coachLog || []));
const afspraken = async (page) => JSON.parse(await log(page)).filter((l) => l.type === 'afspraak');

/* v224: deze groep heette 'de ingang kiest de zwaarste regel'. Die ene ingang onder de kaart is
   vervallen: elke regel met een tekort draagt nu zijn eigen ingang, dus er valt niets meer te
   kiezen. coMaandZwaarste() bestaat wél nog, want coTopicMaand() valt erop terug wanneer het
   gesprek zonder sleutel wordt geopend; zijn rangorde wordt hieronder onverkort getoetst. */
test.describe('a · elke regel met een tekort draagt zijn eigen ingang', () => {
  test('één tekort: één ingang, op die regel', async ({ page }) => {
    await maand(page);
    const keys = await beslisIngangen(page);   // v320: de ingang staat in de sheet achter de regel
    expect(keys).toEqual(['doel']);
    // de rangorde zelf blijft bestaan voor het gesprek zonder sleutel
    const z = await page.evaluate(() => coMaandZwaarste(maandRegels()));
    expect(z.key).toBe('doel');
    expect(z.status).toBe('tekort');
  });

  test('meerdere tekorten: elk zijn eigen ingang, in schermvolgorde', async ({ page }) => {
    await maand(page, tweeTekorten());
    const st = await page.evaluate(() => maandRegels().map((r) => [r.key, r.status]));
    const tekorten = st.filter((x) => x[1] === 'tekort').map((x) => x[0]);
    expect(tekorten.length).toBeGreaterThan(1);

    const keys = await beslisIngangen(page);   // v320: de ingang staat in de sheet achter de regel
    expect(keys).toEqual(tekorten);           // geen keuze meer, ze staan er allemaal
    expect(keys).toContain('buffer');
    expect(keys).toContain('doel');

    // en de rangorde die het gesprek zonder sleutel gebruikt is ongewijzigd
    const z = await page.evaluate(() => coMaandZwaarste(maandRegels()));
    const eerste = await page.evaluate((ks) => ks.slice().sort((a, b) => MAAND_VOLGORDE.indexOf(a) - MAAND_VOLGORDE.indexOf(b))[0], tekorten);
    expect(z.key).toBe(eerste);
    expect(z.key).toBe('buffer');                            // buffer staat vóór doel
  });

  test('tekort weegt zwaarder dan let op', async ({ page }) => {
    await maand(page);
    const uit = await page.evaluate(() => coMaandZwaarste([
      { key: 'dekking', status: 'let op' }, { key: 'doel', status: 'tekort' }]));
    expect(uit.key).toBe('doel');
    // en binnen dezelfde status telt de schermvolgorde
    const uit2 = await page.evaluate(() => coMaandZwaarste([
      { key: 'doel', status: 'let op' }, { key: 'buffer', status: 'let op' }]));
    expect(uit2.key).toBe('buffer');
  });
});

test.describe('b · alles ok, en alleen onbekend', () => {
  test('alles ok geeft een rustige zin naar het gewone gesprek, zonder felicitatie', async ({ page }) => {
    await maand(page);
    const html = await page.evaluate(() => maandCoachIngang([{ key: 'buffer', status: 'ok' }, { key: 'doel', status: 'ok' }]));
    expect(html).toContain("coStart('algemeen'");
    expect(html).toMatch(/niets te beslissen/);
    /* v340: de regel draagt nu inline stijl met `padding-top` en `border-top`, dus de woordtoets loopt
       over de tekst die je leest en niet over de HTML. */
    const tekst = await page.evaluate((h) => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; }, html);
    expect(tekst).toMatch(/niets te beslissen/);
    expect(tekst).not.toMatch(/goed|knap|mooi|gefeliciteerd|top/i);
  });

  test('alleen onbekende regels geeft geen ingang', async ({ page }) => {
    await maand(page);
    expect(await page.evaluate(() => maandCoachIngang([{ key: 'dekking', status: 'onbekend' }]))).toBe('');
  });
});

test.describe('c · het gesprek', () => {
  test('opent bij die ene regel, in de zin van het scherm, zonder groet', async ({ page }) => {
    await maand(page);
    await opentGesprek(page);   // v320: eerst de lijstregel, dan de knop in de sheet
    await wachtKeuze(page);
    const draad = await page.locator('#coThr').innerText();
    const R = await page.evaluate(() => coMaandRegel('doel'));
    expect(draad).toContain(R.gevolg);
    expect(draad).not.toMatch(/waar werk je/i);
    expect(draad).not.toMatch(/dekking reserveringen/i);      // geen samenvatting van alle vijf
    expect(await page.evaluate(() => window._coOnderwerp)).toBe('maand');
  });

  /* v207: hier stond dat buffer één knop kreeg ('Mijn buffer verfijnen') en dat dekking en doel de
     generieke besparingsregels kregen (+EUR X/mnd). Elke vaste regel krijgt nu zijn eigen drie
     vormen: de inleg aanpassen, de norm aanpassen, of bewust niets doen. Dat is wat de kaart
     'Vraagt een beslissing' waarmaakt - een stand met een gevolgzin had geen keuze achter zich.
     De besparingsregels zijn niet verdwenen: coachRuleOptions() en hefboomZin() worden onverkort
     gelezen door coTopicLek en coTopicHorizon, waar ze over uitgavecategorieën gaan en dus op hun
     plaats zijn. Op het maandpad zijn ze vervangen door opties die over déze regel gaan. */
  test('buffer krijgt zijn drie vormen, met de norm-optie naar het bestaande paneel', async ({ page }) => {
    await maand(page, tweeTekorten());   // eenTekort() zet de buffer op peil, en dan is er niets te accepteren
    await page.evaluate(([m, k]) => coStart('maand', m, k), [CUR, 'buffer']);
    await wachtKeuze(page);
    const ks = await page.evaluate(() => [...document.querySelectorAll('#coCh .cch')].map((b) => b.innerText.trim()));
    expect(ks.some((x) => /maandbedrag verhogen/i.test(x))).toBe(true);      // inleg
    expect(ks.some((x) => /richtbedrag verlagen/i.test(x))).toBe(true);      // norm
    expect(ks.some((x) => /Accepteren/i.test(x))).toBe(true);                // bewust niets doen
    expect(ks.some((x) => /\/mnd\)/.test(x))).toBe(false);                   // geen generieke besparingsregels
  });

  test('dekking en doel krijgen hun eigen drie vormen', async ({ page }) => {
    await maand(page, tweeTekorten());
    const aanwezig = await page.evaluate(() => maandRegels().map((r) => r.key));
    const keys = ['dekking', 'doel'].filter((k) => aanwezig.includes(k));
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      await page.evaluate(([m, k]) => coStart('maand', m, k), [CUR, key]);
      await wachtKeuze(page);
      const ks = await page.evaluate(() => [...document.querySelectorAll('#coCh .cch')].map((b) => b.innerText.trim()));
      expect(ks.length).toBeGreaterThanOrEqual(4);                 // minstens twee vormen plus vastleggen en afbreken
      expect(ks.some((x) => /Accepteren/i.test(x))).toBe(true);
    }
  });
});

test.describe('d · de afspraak', () => {
  test('ontstaat pas bij de bevestigingsstap, en staat daarna op het scherm', async ({ page }) => {
    await maand(page);
    expect(await afspraken(page)).toEqual([]);
    await page.evaluate((m) => coStart('maand', m, 'doel'), CUR);
    await kies(page, 'Alleen vastleggen');
    await kies(page, 'Zo spreken we af');
    await page.waitForFunction(() => window._coLive === false, null, { timeout: 15000 });

    const af = await afspraken(page);
    expect(af.length).toBe(1);
    expect(af[0].regel).toBe('doel');
    expect(af[0].text).toMatch(/per maand extra opzij voor kosten koper huis/i);

    await gripOp(page, 'kiezen');   // v387: de lopende afspraken staan op Kiezen
    const t = await page.locator('#s-maand').innerText();
    expect(t).toMatch(/je afspraak deze maand/i);
    expect(t).toContain(af[0].text);
    expect(t).not.toMatch(/zullen we dat doorlopen/i);        // niet twee wegen naar een nieuwe
  });

  /* v207: hier stond dat een coachRule aanzetten nog geen afspraak is, en dat afbreken de regel
     liet staan zonder er een afspraak bij te schrijven. Die route bestaat op het maandpad niet meer
     (de generieke besparingsregels zijn vervangen door de drie vormen per regel), en op lek en
     horizon dekt de test in blok g hem al af.
     Wat er voor in de plaats komt is dezelfde invariant op het nieuwe pad, en die weegt zwaarder:
     een optie kiezen legt nog NIETS vast. Pas 'Zo spreken we af' schrijft de afspraak, en bij
     accepteren pas dan de acceptatie in SET.maandAccept. Breek je af, dan staat er niets. */
  test('een optie kiezen legt nog niets vast, ook geen acceptatie', async ({ page }) => {
    await maand(page, tweeTekorten());
    await page.evaluate((m) => coStart('maand', m, 'buffer'), CUR);
    await kies(page, 'Accepteren');
    await page.waitForFunction(() => [...document.querySelectorAll('#coCh .cch')].some((b) => /zo spreken we af/i.test(b.innerText)), null, { timeout: 15000 });
    expect(await afspraken(page)).toEqual([]);
    expect(await page.evaluate(() => JSON.stringify(SET.maandAccept || {}))).toBe('{}');

    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(600);
    expect(await afspraken(page)).toEqual([]);
    expect(await page.evaluate(() => JSON.stringify(SET.maandAccept || {}))).toBe('{}');
  });

  test('de bevestiging legt de afspraak en de acceptatie samen vast', async ({ page }) => {
    await maand(page, tweeTekorten());
    await page.evaluate((m) => coStart('maand', m, 'buffer'), CUR);
    await kies(page, 'Accepteren');
    await kies(page, 'Zo spreken we af');
    await page.waitForFunction(() => window._coLive === false, null, { timeout: 15000 });
    const af = (await afspraken(page))[0];
    expect(af.regel).toBe('buffer');
    expect(af.vorm).toBe('accepteer');
    expect(await page.evaluate(() => !!(SET.maandAccept || {}).buffer)).toBe(true);
  });

  /* v207: op het maandpad draagt de afspraak nu de regelKey en de VORM (inleg, norm of accepteer)
     in plaats van een uitgavecategorie: de opties gaan over deze regel en niet over een categorie.
     De categorie-tak bestaat onverkort voor coachRuleOptions in lek en horizon. */
  test('de tekst draagt de regelKey en de vorm', async ({ page }) => {
    await maand(page, tweeTekorten());
    await page.evaluate((m) => coStart('maand', m, 'doel'), CUR);
    await wachtKeuze(page);
    await page.locator('#coCh .cch').first().click();
    await kies(page, 'Zo spreken we af');
    await page.waitForFunction(() => window._coLive === false, null, { timeout: 15000 });

    const af = (await afspraken(page))[0];
    expect(af.regel).toBe('doel');
    expect(['inleg', 'norm', 'accepteer']).toContain(af.vorm);
    expect(af.text).toMatch(/kosten koper huis/i);   // leesbaar zonder de context van het gesprek
  });

  test('twee keer vastleggen geeft één afspraak deze maand', async ({ page }) => {
    await maand(page);
    for (let i = 0; i < 2; i++) {
      await page.evaluate((m) => coStart('maand', m, 'doel'), CUR);
      await kies(page, 'Alleen vastleggen');
      await kies(page, 'Zo spreken we af');
      await page.waitForFunction(() => window._coLive === false, null, { timeout: 15000 });
    }
    expect((await afspraken(page)).length).toBe(1);
  });
});

test.describe('e · het overschrijfpad', () => {
  const metAfspraak = () => eenTekort((s) => {
    s.coachLog = [{ ts: Date.now(), type: 'afspraak', text: 'oude afspraak', regel: 'buffer' }];
  });

  test('aanpassen en halverwege afbreken laat de oude afspraak staan', async ({ page }) => {
    await maand(page, metAfspraak());
    await gripOp(page, 'kiezen');   // v387: de lopende afspraken staan op Kiezen
    expect(await page.locator('#s-maand').innerText()).toContain('oude afspraak');

    await page.locator('#s-maand').getByText('Je afspraak deze maand · aanpassen').click();   // v364: niet de link "Budget aanpassen ›"
    await kies(page, 'Afspraak aanpassen');                    // hier wiste de oude code al
    await page.waitForTimeout(400);
    expect((await afspraken(page)).map((l) => l.text)).toEqual(['oude afspraak']);

    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(800);
    expect((await afspraken(page)).map((l) => l.text)).toEqual(['oude afspraak']);
    expect(await page.evaluate(() => (coachThisMonthAfspraak() || {}).text)).toBe('oude afspraak');
  });

  test('coAfspraakOpen wist niets meer vooraf', async ({ page }) => {
    await maand(page, metAfspraak());
    expect(await page.evaluate(() => /coachLog\s*=\s*\(SET\.coachLog/.test(coAfspraakOpen.toString()))).toBe(false);
    // wissen en schrijven zitten samen in coAfspraakSchrijf, zonder await ertussen
    const bron = await page.evaluate(() => coAfspraakSchrijf.toString());
    expect(bron).toContain('filter');
    expect(bron).toContain('coachLogAdd');
    expect(bron).not.toContain('await');
  });

  test('de nieuwe vervangt de oude pas als hij er staat', async ({ page }) => {
    await maand(page, metAfspraak());
    await page.evaluate((m) => coStart('maand', m, 'doel'), CUR);
    await kies(page, 'Alleen vastleggen');
    expect((await afspraken(page)).map((l) => l.text)).toEqual(['oude afspraak']);   // nog niet
    await kies(page, 'Zo spreken we af');
    await page.waitForFunction(() => window._coLive === false, null, { timeout: 15000 });
    const af = await afspraken(page);
    expect(af.length).toBe(1);
    expect(af[0].text).not.toBe('oude afspraak');
  });
});

test.describe('f · onderbreken', () => {
  test('de sheet dicht laat coachLog en coachRules onveranderd', async ({ page }) => {
    await maand(page);
    const regels = await page.evaluate(() => JSON.stringify(SET.coachRules || {}));
    await page.evaluate((m) => coStart('maand', m, 'doel'), CUR);
    await wachtKeuze(page);
    const logVoor = await log(page);

    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => ({ live: !!window._coLive, onderwerp: window._coOnderwerp }))).toEqual({ live: false, onderwerp: null });
    expect(await log(page)).toBe(logVoor);
    expect(await page.evaluate(() => JSON.stringify(SET.coachRules || {}))).toBe(regels);
  });

  test('"Nu even niet" bij de bevestiging schrijft niets', async ({ page }) => {
    await maand(page);
    await page.evaluate((m) => coStart('maand', m, 'doel'), CUR);
    await kies(page, 'Alleen vastleggen');
    await kies(page, 'Nu even niet');
    await page.waitForFunction(() => window._coLive === false, null, { timeout: 5000 });
    expect(await afspraken(page)).toEqual([]);
  });
});

test.describe('g · de andere ingangen blijven zoals ze waren', () => {
  test('lek en horizon mogen nog steeds geen afspraak schrijven', async ({ page }) => {
    await maand(page);
    expect(await page.evaluate(() => CO_ONDERWERPEN)).toEqual({
      algemeen: { afspraak: true }, lek: { afspraak: false }, horizon: { afspraak: false }, maand: { afspraak: true },
      koop: { afspraak: false } });   // v205: de koopcheck is ook een gesprek, en schrijft alleen beslis
    // de toets hangt aan een lopend gesprek; hier zetten we die staat zelf, want zonder lek in
    // deze fixture sluit coTopicLek meteen en is er niets meer om tegen te toetsen
    const uit = await page.evaluate(() => {
      const b = [window._coLive, window._coOnderwerp]; const r = {};
      for (const k of ['lek', 'horizon', 'maand', 'algemeen', 'koop']) { window._coLive = true; window._coOnderwerp = k; r[k] = coMagAfspraak(); }
      window._coLive = b[0]; window._coOnderwerp = b[1]; return r;
    });
    expect(uit).toEqual({ lek: false, horizon: false, maand: true, algemeen: true, koop: false });
  });

  for (const w of [360, 390]) {
    test(`geen horizontale overflow op ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 780 });
      await maand(page);
      await opentGesprek(page);   // v320: eerst de lijstregel, dan de knop in de sheet
      await wachtKeuze(page);
      const over = await page.evaluate(() => ({
        maand: document.querySelector('#s-maand').scrollWidth - document.querySelector('#s-maand').clientWidth,
        sheet: document.querySelector('#sheet').scrollWidth - document.querySelector('#sheet').clientWidth,
        body: document.body.scrollWidth - document.body.clientWidth,
      }));
      expect(over.maand).toBeLessThanOrEqual(1);
      expect(over.sheet).toBeLessThanOrEqual(1);
      expect(over.body).toBeLessThanOrEqual(1);
    });
  }
});
