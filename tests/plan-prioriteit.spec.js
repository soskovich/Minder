// Vooruitblik (v64): prioriteit-gerangschikte doelen met waterfall-allocatie,
// en het optionele dure-schuld-advies bij een nieuw doel.
// De service worker staat globaal uit via playwright.config.js.
const { test, expect } = require('./klok');
/* onderhoud3 (punt 1): de doelenlijst staat in de sheet van de laag Doelen; LD opent die sheet als hij nog niet open is */
const LD = async (page) => { await page.evaluate(() => { if (!document.querySelector('#sheetBg.show #laagDoelen')) openLaagDoelen(); }); return page; };
const { seed, open, SPAAR_SALDO } = require('./budget-fixture');

// spaarruimte in de fixture: savingMode 'amount', savingAmount 300 -> monthlySavingTarget() = 300
const CAP = 300;

function tweak(fn) {
  const p = seed();
  const set = JSON.parse(p.minder_set);
  /* v242: de grendel. Zolang het noodfonds niet vol is gaat de hele spaarinleg daarheen en valt er
     niets te verdelen. De meeste tests hier gaan over de verdeling zelf, dus staat de buffer vol en
     de grendel open; dat was de voorwaarde die er altijd al impliciet was. De tests die juist over
     de gesloten grendel gaan zetten nfToegewezen zelf terug. */
  set.nfToegewezen = 9e7; set.nfToegewezenMigrated = true;   // planMap klemt op het doel
  /* v380: toegewezen zonder geld telt. De klem zette de buffer op zijn doel van 4.880 bij 2.500 op de spaarrekening,
     en dan vult de inleg vanaf volgende maand eerst die 2.380 aan (gemeten: gA van 5 naar 13 maanden, gB van 3 naar
     11). Een volle buffer is hier een buffer op het geld dat er staat, dus het doel is het spaarsaldo van de fixture.
     De tests die de echte toewijzing willen (echt() hieronder) halen dit weer weg. */
  set.nfDoelVast = SPAAR_SALDO;
  fn(set);
  p.minder_set = JSON.stringify(set);
  return p;
}

const doelen = () => ([
  { id: 'gA', naam: 'Kosten koper huis', doel: 1000, perMaand: 100, gespaard: 0 },
  { id: 'gB', naam: 'Vakantie', doel: 500, perMaand: 0, gespaard: 0 },
]);

async function openV(page, payload) {
  await open(page, payload || tweak((s) => { s.goals = doelen(); }));
  await page.evaluate(() => go('vooruit'));
  await page.waitForSelector('#laagDoelen .plan-item, #s-vooruit .card');
}

// de planlijst zit achter de zone "Mijn plan"; expert-modus klapt hem standaard open
// v380: de zonebalk is vervallen; de rijen staan er meteen
async function openPlanZone(page) {
  await page.evaluate(() => { if (!document.querySelector('#sheetBg.show #laagDoelen')) openLaagDoelen(); }); await page.waitForSelector('#laagDoelen .plan-item');
}

test.describe('a · planItems en de waterfall', () => {
  /* v242 GEEFT DIT ZIJN EIGEN NAAM. Tot v241 slurpte het noodfonds de spaarruimte op omdat het
     bovenaan stond en modus 'auto' had: hetzelfde gedrag, maar als gevolg van een volgorde die je
     zelf kon omgooien. Sinds v242 is het de grendel: zolang de buffer niet vol is gaat de hele
     inleg daarheen, en de doelen eronder wachten daar zichtbaar op in plaats van op capaciteit. */
  test('de buffer is niet vol: de grendel zit dicht en de hele inleg gaat daarheen', async ({ page }) => {
    await openV(page, tweak((s) => { s.nfToegewezen = 0; s.goals = doelen(); }));
    expect(await page.evaluate(() => !!planGrendel())).toBe(true);
    const P = await page.evaluate(() => allocatePlan());
    expect(P.map((x) => x.id)).toEqual(['noodfonds', 'gA', 'gB']);
    expect(await page.evaluate(() => planCapacity())).toBe(CAP);

    expect(P[0].type).toBe('noodfonds');
    expect(P[0].alloc).toBe(CAP);
    expect(P[1].alloc).toBe(0);
    expect(P[1].status).toBe('wacht op de buffer');
    expect(P[2].alloc).toBe(0);
  });

  test('een expliciet maandbedrag wordt gerespecteerd en de rest zakt door', async ({ page }) => {
    await openV(page, tweak((s) => { s.goals = doelen(); s.planOrder = ['gA', 'gB', 'noodfonds']; }));
    const P = await page.evaluate(() => allocatePlan());
    expect(P.map((x) => x.id)).toEqual(['gA', 'gB', 'noodfonds']);

    expect(P[0].alloc).toBe(100);                     // perMaand 100 wordt niet overschreden
    /* v307: DE TERUGVAL. Tot v306 stond hier 10 (1000 / 100). gB is na 3 maanden vol en maakt daarbij
       zijn 200 vrij, dus gA gaat van 100 naar 300 per maand: 200 na twee maanden, 400 na de derde
       (waarin er 100 doorzakt) en dan 300 per maand tot 1.000. GEMETEN 5 maanden. */
    expect(P[0].eta).toBe(5);
    expect(P[0].eta).toBeLessThan(10);
    expect(P[1].alloc).toBe(200);                     // zonder perMaand: wat er overblijft
    expect(P[1].eta).toBe(3);                         // ceil(500 / 200), en onder hem valt niets vrij
    expect(P[2].alloc).toBe(0);                       // niets meer over
    // v242: met een open grendel is de buffer per definitie vol, dus dit item is 'bereikt'
    expect(P[2].status).toBe('bereikt');
    expect(P[0].alloc + P[1].alloc + P[2].alloc).toBe(CAP);
  });

  test('een pauze slaat het item over zonder capaciteit te verbruiken', async ({ page }) => {
    await openV(page, tweak((s) => { s.goals = doelen(); s.planOrder = ['gA', 'gB', 'noodfonds']; s.planPaused = { gA: true }; }));
    const P = await page.evaluate(() => allocatePlan());
    expect(P[0].status).toBe('gepauzeerd');
    expect(P[0].alloc).toBe(0);
    expect(P[1].alloc).toBe(Math.min(500, CAP));      // gB krijgt de volle ruimte
  });

  test('zonder spaarruimte wacht alles op capaciteit', async ({ page }) => {
    // minimale data: alleen inkomen + huur + boodschappen, dus geen comfort-uitgaven om op terug te vallen
    const now = new Date();
    const ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const MAIN = 'NL01MAIN0000001111';
    const tx = [];
    for (const back of [2, 1, 0]) {
      const m = ym(new Date(now.getFullYear(), now.getMonth() - back, 1));
      tx.push({ id: 'i' + m, date: m + '-05', amount: 2000, acc: MAIN, name: 'Werkgever', desc: 'SALARIS LOON', typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] });
      tx.push({ id: 'h' + m, date: m + '-02', amount: -900, acc: MAIN, name: 'Woningcorporatie', desc: 'SEPA INCASSO HUURBETALING', typ: '', ref: '', src: 'csv', accName: 'Main', refNums: [] });
    }
    await open(page, {
      minder_tx: JSON.stringify(tx), minder_ovr: JSON.stringify({}),
      minder_set: JSON.stringify({ limit: 100, hideInternal: true, autoIncome: false, income: 2000, savingMode: 'amount', savingAmount: 0, salVerdeling: { rek: { 'NL01MAIN0000001111': 1 }, opzij: 0 }, goals: doelen() }),
      minder_own: JSON.stringify([MAIN]), minder_accmeta: JSON.stringify({}), minder_plan: JSON.stringify({}),
    });
    expect(await page.evaluate(() => planCapacity())).toBe(0);
    const P = await page.evaluate(() => allocatePlan());
    expect(P.every((x) => x.alloc === 0)).toBe(true);
    // v242: zonder capaciteit beweegt er niets, of de grendel nu dicht zit of niet
    expect(P.every((x) => ['wacht op capaciteit', 'wacht op de buffer', 'bereikt'].includes(x.status))).toBe(true);
  });
});

test.describe('b · herordenen en het plan', () => {
  // v242: 'standaard' is een buffer die nog niet vol is; dan is het noodfonds het bovenste lopende
  // item en volgt savingsModel() dat. Met een volle buffer schuift het model door naar het volgende
  // doel, en dat is bestaand gedrag (zie 'een bereikt #1 schuift door' hieronder).
  test('standaard volgt het model het noodfonds, precies als voorheen', async ({ page }) => {
    await openV(page, tweak((s) => { s.nfToegewezen = 0; }));
    const S = await page.evaluate(() => ({ src: savingsModel().goalSrc, goal: savingsModel().goal, nf: Math.round(noodfondsModel().doel) }));
    expect(S.src).toBe('nood');
    expect(S.goal).toBe(S.nf);
    // v80: de spaardoel-hero is weg; het bovenste plan-item draagt het doel
    expect(await page.locator('#s-vooruit .vooruit').count()).toBe(0);
    await openPlanZone(page);
    expect(await (await LD(page)).locator('#laagDoelen .plan-item').first().getAttribute('data-id')).toBe('noodfonds');
  });

  test('een plek in de doel-editor verandert SET.planOrder en de hero volgt het nieuwe #1', async ({ page }) => {
    await openV(page);
    await openPlanZone(page);

    /* v317: dit tikte het pijltje omhoog van de tweede kaart. De pijltjes zijn van het scherm; de
       plek zet je in de editor van de bestemming, met dezelfde poort erachter. */
    await page.evaluate(() => openGoal('gA'));
    await page.locator('#planOrdeChips .chip[data-plek="0"]').click();
    expect(await page.evaluate(() => SET.planOrder)).toEqual(['gA', 'noodfonds', 'gB']);

    const S = await page.evaluate(() => savingsModel());
    expect(S.goalSrc).toBe('plan');
    expect(S.goal).toBe(1000);
    expect(S.planNaam).toBe('Kosten koper huis');
    expect(S.planAlloc).toBe(100);                                  // ETA op het eigen maandbedrag
    expect(Math.round(S.monthsLeft)).toBe(10);

    const eerste = (await LD(page)).locator('#laagDoelen .plan-item').first();
    expect(await eerste.getAttribute('data-id')).toBe('gA');
    const tekst = await eerste.innerText();
    expect(tekst).toContain('Kosten koper huis');
    expect(tekst).toContain('€1.000');
  });

  test('een bereikt #1 schuift door naar het volgende item', async ({ page }) => {
    await openV(page, tweak((s) => {
      s.goals = [{ id: 'gA', naam: 'Kosten koper huis', doel: 1000, perMaand: 100, gespaard: 1000 }, doelen()[1]];
      s.planOrder = ['gA', 'gB', 'noodfonds'];
    }));
    const P = await page.evaluate(() => allocatePlan());
    expect(P[0].status).toBe('bereikt');
    expect(P[0].alloc).toBe(0);
    expect(P[1].alloc).toBe(CAP > 500 ? 500 : CAP);                 // volle ruimte naar #2

    const S = await page.evaluate(() => savingsModel());
    expect(S.planNaam).toBe('Vakantie');                            // hero schuift door
    expect(S.goal).toBe(500);
  });
});

test.describe('c · het noodfonds', () => {
  test('is herordenbaar maar niet verwijderbaar', async ({ page }) => {
    await openV(page);
    await openPlanZone(page);
    const nf = (await LD(page)).locator('#laagDoelen .plan-item[data-id="noodfonds"]');
    await expect(nf).toHaveCount(1);
    /* v380: de knoppen staan achter een tik op de rij, in de detailsheet; wat er dan staat is onveranderd */
    await nf.locator('text=Noodfonds').click();
    const sh = page.locator('#planDoelSheet[data-doel="noodfonds"]');
    await expect(sh.locator('[data-doelpauze]')).toHaveText('Pauzeren');   // pauzeren mag wel
    expect(await sh.innerText()).not.toMatch(/uit plan halen/i);         // geen verwijder-affordance
    await page.evaluate(() => closeSheet());

    // ook programmatisch blijft hij staan
    await page.evaluate(() => planRemove('noodfonds'));
    expect(await page.evaluate(() => planItems().some((x) => x.id === 'noodfonds'))).toBe(true);

    // v242: zakken kan zolang de grendel open is, dus met een volle buffer
    await page.evaluate(() => planPlekZet('noodfonds', 1));
    expect(await page.evaluate(() => planItems()[0].id)).toBe('gA');
  });

  /* v242 KEERT EEN DEEL VAN DEZE REGEL OM. Herordenen mocht altijd; nu mag het niet langs een lege
     buffer heen. Dat is de hele grendel: zonder die regel lekt er geld langs je noodfonds zodra je
     hem naar beneden schuift, en dat is precies wat de vorige vorm toeliet. Verwijderen kon al niet
     en kan nog steeds niet. */
  test('met een lege buffer is hij niet te verslepen', async ({ page }) => {
    await openV(page, tweak((s) => { s.nfToegewezen = 0; s.goals = doelen(); }));
    expect(await page.evaluate(() => !!planGrendel())).toBe(true);
    const voor = await page.evaluate(() => planItems().map((x) => x.id));
    await page.evaluate(() => planPlekZet('noodfonds', 1));
    expect(await page.evaluate(() => planItems().map((x) => x.id))).toEqual(voor);
    await page.evaluate(() => planPlekZet('gA', 0));
    expect(await page.evaluate(() => planItems().map((x) => x.id))).toEqual(voor);
  });
});

test.describe('d/e · dure-schuld-advies bij een nieuw doel', () => {
  const metSchuld = (rente) => tweak((s) => {
    s.goals = doelen();
    s.debts = [{ id: 'd1', naam: 'Creditcard', type: 'lening', rest: 2000, perMaand: 50, rente }];
  });

  test('dure schuld: de kaart verschijnt met de juiste framing', async ({ page }) => {
    await openV(page, metSchuld(14));
    await page.evaluate(() => openGoal());
    await page.waitForSelector('#sheetBg.show');
    const card = page.locator('#debtNudge');
    await expect(card).toHaveCount(1);
    const t = await card.innerText();
    expect(t).toContain('Creditcard');
    expect(t).toContain('14%');
    expect(t).toContain('Je noodbuffer blijft staan');
    expect(t).toMatch(/suggestie, geen advies/i);
    expect(t).toContain('Aflossen als doel #1');
    expect(t).toContain('Nee, ik wil sparen');
  });

  test('"Aflossen als doel #1" maakt een aflos-item bovenaan het plan', async ({ page }) => {
    await openV(page, metSchuld(14));
    await page.evaluate(() => openGoal());
    await page.waitForSelector('#debtNudge');
    await page.locator('#debtNudge >> text=Aflossen als doel #1').click();
    await page.waitForSelector('#sheetBg.show', { state: 'detached' });

    expect((await page.evaluate(() => SET.planOrder))[0]).toBe('af:d1');
    const P = await page.evaluate(() => allocatePlan());
    expect(P[0].type).toBe('aflossen');
    expect(P[0].debtId).toBe('d1');
    expect(P[0].naam).toContain('Creditcard');
    expect(P[0].doel).toBe(2000);
    expect(P[0].alloc).toBe(CAP);
    // ETA via payoffMonths over de eigen aflossing + de allocatie
    expect(P[0].eta).toBe(await page.evaluate(() => payoffMonths(2000, 50 + 300, 14) + 1));   // v370: zie plan-doorzakken

    // de onderliggende schuld is niet aangeraakt
    expect(await page.evaluate(() => SET.debts[0])).toMatchObject({ id: 'd1', rest: 2000, perMaand: 50, rente: 14 });
    // en uit het plan halen laat de schuld staan
    await page.evaluate(() => planRemove('af:d1'));
    expect(await page.evaluate(() => (SET.debts || []).length)).toBe(1);
    expect(await page.evaluate(() => planItems().some((x) => x.type === 'aflossen'))).toBe(false);
  });

  test('"Nee, ik wil sparen" verbergt de kaart, onthoudt dat, en laat het formulier staan', async ({ page }) => {
    await openV(page, metSchuld(14));
    await page.evaluate(() => openGoal());
    await page.waitForSelector('#debtNudge');
    await page.locator('#gNaam').fill('Vakantiegeld');

    await page.locator('#debtNudge >> text=Nee, ik wil sparen').click();
    await expect(page.locator('#debtNudge')).toHaveCount(0);
    expect(await page.locator('#gNaam').inputValue()).toBe('Vakantiegeld');   // niet opnieuw opgebouwd
    expect(await page.evaluate(() => SET.debtNudge.debtId)).toBe('d1');
    expect(await page.evaluate(() => SET.debtNudge.rente)).toBe(14);

    // en hij komt niet meteen terug
    await page.evaluate(() => { closeSheet(); openGoal(); });
    expect(await page.locator('#debtNudge').count()).toBe(0);
    // bij een duurdere schuld wél weer
    await page.evaluate(() => { SET.debts.push({ id: 'd2', naam: 'Rood staan', type: 'lening', rest: 800, perMaand: 25, rente: 19 }); closeSheet(); openGoal(); });
    expect(await page.locator('#debtNudge').count()).toBe(1);
    expect(await page.locator('#debtNudge').innerText()).toContain('Rood staan');
  });

  test('goedkope schuld zwijgt, en zonder schuld ook', async ({ page }) => {
    await openV(page, metSchuld(2));                                  // studieschuld-achtig: onder de drempel
    await page.evaluate(() => openGoal());
    await page.waitForSelector('#sheetBg.show');
    expect(await page.locator('#debtNudge').count()).toBe(0);
    expect(await page.evaluate(() => duurSchuldNudge())).toBeNull();

    await page.evaluate(() => { SET.debts = []; closeSheet(); openGoal(); });
    expect(await page.locator('#debtNudge').count()).toBe(0);
  });

  test('bij bewerken van een bestaand doel verschijnt de kaart niet', async ({ page }) => {
    await openV(page, metSchuld(14));
    await page.evaluate(() => openGoal('gA'));
    await page.waitForSelector('#sheetBg.show');
    expect(await page.locator('#debtNudge').count()).toBe(0);
  });
});

// v67: hero en noodfonds-plan-item lazen twee verschillende bronnen voor dezelfde voortgang.
// Sinds spaarSaldo() delen ze er één, inclusief de terugval op je totale saldo.
test.describe('f · noodfonds-voortgang: hero en plan-item zijn het eens', () => {
  const meet = (page) => page.evaluate(() => ({
    hero: Math.round(savingsModel().cur),
    item: planItems().find((x) => x.id === 'noodfonds').gespaard,
    doel: Math.round(noodfondsModel().doel),
    spaar: spaarSaldo(),
    ts: totalSaved(),
    bank: totalBalance().sum,
  }));

  // v242: deze drie vergelijken de voortgang van het plan-item met je spaarsaldo, dus daar hoort
  // de echte toewijzing te staan en niet de volle buffer die tweak() standaard zet.
  const echt = (fn) => tweak((s) => { delete s.nfToegewezen; delete s.nfToegewezenMigrated; delete s.nfDoelVast; if (fn) fn(s); });

  test('met een gemarkeerde spaarrekening', async ({ page }) => {
    await openV(page, echt());
    const r = await meet(page);
    expect(r.ts.n).toBeGreaterThan(0);
    expect(r.spaar.bron).toBe('spaarrekening');
    expect(r.spaar.cur).toBe(r.ts.sum);
    expect(r.item).toBe(Math.min(r.spaar.cur, r.doel));
    expect(r.hero).toBe(r.item);                         // noodfonds is #1 en nog niet vol
  });

  // nfMaanden 12 houdt het noodfonds onvol, zodat het #1 blijft en de hero het écht toont
  // (een bereikt item schuift door naar het volgende doel, zie hierboven).
  /* v168: hier stond dat beide kanten terugvielen op je totale banksaldo. Dat is je
     betaalrekening en geen buffer, en het cijfer voedde de bufferregel op Maand en daarmee
     beleggenKlaar(). Zonder aangewezen spaarrekening is het nu onbekend, en dat blijft het:
     hero en plan-item zeggen nog steeds hetzelfde, alleen zeggen ze nu dat ze het niet weten. */
  test('zonder gemarkeerde spaarrekening is het buffersaldo onbekend, geen banksaldo', async ({ page }) => {
    await openV(page, echt((s) => { s.savingsEnds = []; s.nfMaanden = 12; s.goals = doelen(); }));
    const r = await meet(page);
    expect(r.ts.n).toBe(0);
    expect(r.spaar.bron).toBe('geen');
    expect(r.spaar.missing).toBe(true);
    expect(r.spaar.cur).not.toBe(r.bank);                // geen terugval op je betaalrekening
    expect(r.bank).toBeGreaterThan(0);                   // die is wel degelijk bekend
    expect(r.hero).toBe(r.item);                         // hero en plan-item blijven het eens
    const rij = await page.evaluate(() => {
      const d = document.createElement('div'); d.innerHTML = renderPlan(true);
      return d.innerText.replace(/\s+/g, ' ');
    });
    // v172: het onbekende zit in de vergelijking ertegen, met de volgende stap erbij
    /* v540b: zonder herkende spaarrekening zegt de lagen-hero het (v524); spaarVrijLine() is van het scherm, dus de reden
       staat er een keer en niet twee keer */
    expect(rij).toContain('Minder kent nog geen spaarrekening');
    expect(rij).toMatch(/wijs je spaarrekening aan/i);
    expect(rij).not.toContain('We weten niet wat er op je spaarrekening staat');
    /* v380: de rij zegt geen "toegewezen" meer (geen rekensom in de rij). Wat de rij nu draagt is dat de stand
       onbekend is, in de status en in de kleine regel (v173). */
    const nf = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = renderPlan(true);
      const e = d.querySelector('.plan-item[data-id="noodfonds"]');
      return { st: e.querySelector('[data-planstatus]').textContent.trim(), sub: e.querySelector('[data-rijsub]').textContent.trim(), status: e.dataset.status }; });
    expect(nf).toEqual({ st: 'stand onbekend', sub: 'wat er al staat is niet bekend', status: 'onbekend' });
  });

  test('extra spaargeld telt aan beide kanten mee', async ({ page }) => {
    await openV(page, echt((s) => { s.extraSavings = 500; s.goals = doelen(); }));
    const r = await meet(page);
    expect(r.spaar.cur).toBe(r.ts.sum + 500);
    expect(r.item).toBe(Math.min(r.spaar.cur, r.doel));
    expect(r.hero).toBe(r.item);
  });

  // v68: ook noodfondsModel().spaar volgt nu spaarSaldo(), zodat de FIRE-mijlpaal en de
  // coach-regel "Je noodfonds staat op X" hetzelfde bedrag noemen als de Vooruitblik.
  test('ook het noodfonds-model en de FIRE-mijlpaal lezen dezelfde bron', async ({ page }) => {
    await openV(page, tweak((s) => { s.extraSavings = 500; s.goals = doelen(); }));
    const r = await page.evaluate(() => ({
      model: noodfondsModel().spaar,
      spaar: Math.round(spaarSaldo().cur),
      ts: totalSaved().sum,
      fire: fireInputs().nfCur,
      pct: noodfondsModel().pct,
      doel: Math.round(noodfondsModel().doel),
    }));
    expect(r.spaar).toBe(r.ts + 500);
    expect(r.model).toBe(r.spaar);                       // was totalSaved().sum, zonder extra spaargeld
    expect(r.fire).toBe(r.spaar);                        // FIRE-noodfonds-mijlpaal volgt mee
    expect(r.pct).toBe(Math.min(100, Math.round(r.spaar / r.doel * 100)));
  });

  /* v168: het model volgde de terugval op je banksaldo. Nu geeft noodfondsModel().spaar null bij
     onbekend, en daar hangt de hele keten aan: bufferMaanden() geeft null, de bufferregel valt weg
     van het maandscherm, en beleggenKlaar() komt daardoor op volledig:false uit. */
  test('zonder gemarkeerde spaarrekening geeft het model null, en de keten zwijgt', async ({ page }) => {
    await openV(page, tweak((s) => { s.savingsEnds = []; s.nfMaanden = 12; delete s.nfDoelVast; s.goals = doelen(); }));   // v380: zonder vast doel, anders telt nfMaanden niet
    const r = await page.evaluate(() => {
      const R = maandRegels(), B = beleggenKlaar(R);
      return { model: noodfondsModel().spaar, pct: noodfondsModel().pct, bank: totalBalance().sum,
        fire: fireInputs().nfCur, buffer: bufferMaanden(),
        bufferRegels: R.filter((x) => x.key === 'buffer').length,
        volledig: B.volledig, klaar: B.klaar, blok: B.blokkade && B.blokkade.key,
        item: planItems().find((x) => x.id === 'noodfonds') };
    });
    expect(r.model).toBe(null);                          // niet je betaalrekening
    expect(r.pct).toBe(null);                            // en dus ook geen percentage
    expect(r.bank).toBeGreaterThan(0);                   // het banksaldo is wel bekend
    expect(r.buffer).toBe(null);                         // bufferMaanden sluit daarop aan
    expect(r.bufferRegels).toBe(0);                      // de regel valt weg van het maandscherm
    expect(r.volledig).toBe(false);                      // beleggenKlaar zwijgt
    expect(r.klaar).toBe(false);
    expect(r.blok).toBe('buffer');
    // v172: de rij draagt geen spaarOnbekend meer; hij toont jouw toewijzing, en het plan zegt
    // erboven waarom het die niet tegen een saldo kan afzetten
    expect(r.item.spaarOnbekend).toBe(undefined);
    expect(typeof r.item.gespaard).toBe('number');
    /* Bekend en niet opgelost: fireInputs() geeft nfCur 0 in plaats van onbekend, want laag B is
       puur en rekent met getallen (v32). De noodfonds-mijlpaal op het vermogensscherm toont daardoor
       0% in plaats van onbekend. Dat is een aparte beslissing, geen opruiming. */
    expect(r.fire).toBe(0);
  });
});
