// In-browser bevestiging van de drie openstaande changelog-punten:
//   v53  potjes leidend, inkomen-limiet als spiegel
//   v54  liquiditeit: potjes-plan naast forecast (labels + spiegel)
//   v55  vast = herkende herhaling (gedeelde fixed/variabel-grens, geen dubbeltelling)
//
// De vm-tests toetsen de formules los; deze spec draait de ECHTE app in Chromium en leest de
// live functies en de gerenderde DOM. De fixture staat in budget-fixture.js en is bewust
// kalender-onafhankelijk. Alleen varDue (tempo x resterende dagen) beweegt met de datum;
// daarvoor toetsen we invarianten in plaats van vaste getallen.
const { test, expect } = require('./klok');
/* v507: tests met "· voor de salarisperiode" in hun naam toetsen de wereld van VOOR de salarisperiode (de kalendermaand, de
   maandkaart en de Let op-route van voor 1 nov) en draaien op de standaardklok van tests/klok.js (31 okt 2026). Op de echte klok in
   november vielen ze, en terecht: in de periode toont de app een ander scherm. Het vangnet voor de periode is periode-vangnet.spec.js. */
const F = require('./budget-fixture.js');
const { open, seed, CUR, LIMIET, POTJES, SPEND_CUR, FIXDUE, VARPLAN, SALDO, SPAAR_SALDO, SAVE_REMAINING, SAFE } = F;
/* v308: DE DAG STAAT VAST voor de test die de twee modellen naast elkaar zet. De tempo-som klemt
   sinds v308 op de resterende dagen, en op de laatste dag van de maand is hij nul; de prognose is
   daar ook nul, en dan is "twee modellen, bewust niet gelijkgetrokken" niet meer te meten. */
const { pinDag } = require('./vaste-dag');

const text = (page, sel) => page.locator(sel).innerText();

// Opent een sheet en wacht tot hij echt zichtbaar is (innerText van een verborgen sheet is leeg).
async function sheet(page, call) {
  await page.evaluate(call);
  await page.waitForSelector('#sheetBg.show');
  return text(page, '#sheet');
}

test('fixture landt met de bedoelde categorieen (bewaakt de keyword-regels)', async ({ page }) => {
  await open(page);
  const cats = await page.evaluate((cur) => {
    const of = (frag) => { const t = TX.find((x) => x.desc.includes(frag) && x.date.startsWith(cur)); return t ? catOf(t) : null; };
    return { salaris: of('SALARIS'), huur: (() => { const t = TX.find((x) => x.desc.includes('HUURBETALING')); return t && catOf(t); })(),
      gift: of('MAANDELIJKSE GIFT'), sport: of('BASIC FIT'), boodschappen: of('ALBERT HEIJN'), uiteten: of('RESTAURANT'), sparen: of('NAAR SPAREN') };
  }, CUR);
  expect(cats).toEqual({ salaris: 'inkomen', huur: 'huur', gift: 'goededoel', sport: 'sport',
    boodschappen: 'boodschappen', uiteten: 'uiteten', sparen: 'sparen' });
});

/* ============================ v53: potjes leidend ============================ */
test.describe('v53 potjes leidend, inkomen-limiet als spiegel', () => {
  test('maandtotaal is de potjes-som, niet de inkomen-limiet', async ({ page }) => {
    await open(page);
    const t = await page.evaluate((m) => totals(m), CUR);
    expect(t.budget).toBe(POTJES);      // 2400 = som van je potjes
    expect(t.potTotal).toBe(POTJES);
    expect(t.limit).toBe(LIMIET);       // 2100 = referentie, geen plafond meer
    expect(Math.round(t.spend)).toBe(SPEND_CUR);
  });

  test('potjes worden niet meer naar de limiet geschaald', async ({ page }) => {
    await open(page);
    const e = await page.evaluate((m) => effectiveBudgets(m), CUR);
    expect(e.out).toEqual({ huur: 900, goededoel: 20, sport: 25, boodschappen: 800, uiteten: 400, shopping: 255 });
    expect(e.scaleV).toBe(1);
    expect(e.room).toBe(POTJES);
    expect(e.fixedB).toBe(920);         // recurring categorieen (huur + goededoel)
    expect(e.varRoom).toBe(1480);       // de rest = basis voor het dag-/weektempo
  });

  test('budgetkaart toont het potjesdeel, niet de limiet', async ({ page }) => {
    await open(page);
    await page.evaluate(() => go('ins'));
    const t = await text(page, '#s-ins');
    /* v382: de grafiek is weg; het budget staat in de kop van de maandkaart. v440 sectie 8: de kop gaat over je potjes, dus
       de noemer is het potjesDEEL (potDeel = budget min de vaste lasten), niet het hele potjes-totaal en niet de limiet. */
    const potDeel = await page.evaluate(() => insMaandStand().potDeel);
    expect(+(await page.locator('#insMaand').getAttribute('data-insbudget'))).toBe(potDeel);
    expect(await text(page, '#insMaand [data-insmaandkop]')).toContain('van €' + potDeel.toLocaleString('nl-NL') + ' potjes');
    /* v178: de limiet-spiegel was een oordeel over je plan en verhuisde naar Maand; v228 liet hem
       daar vervallen (tests/vaststellen-zonder-gevolg.spec.js). De limiet zelf blijft een meting. */
    expect(t).not.toContain('inkomen-limiet');
    expect(t).not.toContain('€2.100');   // de limiet staat nergens als maandbudget
  });

  test('Instellingen spiegelt dezelfde overschrijding, met de geplande som als noot', async ({ page }) => {
    await open(page);
    // v180: de budget-sheet opent met openBudgetEditor(); openSet('budget') was onbereikbaar
    await page.evaluate(() => { go('set'); openBudgetEditor(); });
    const t = await text(page, '#potGridTotal');
    expect(t).toContain('boven je inkomen-limiet');
    expect(t).toContain('€2.400');                       // nu-actief = hoofdgetal (v56)
    expect(t).toContain('€2.450 vanaf volgende maand');   // geplande laag als gelabelde noot
  });
});

/* ===================== v54: potjes-plan naast forecast ===================== */
test.describe('v54 liquiditeit: plan naast forecast', () => {
  /* v170: L.varPlan is weg. Hij voedde de spiegel op de liquiditeitskaart en die verviel, dus
     sindsdien las niemand hem. Het plan komt uit varPlanRemaining(), de enige bron; de forecast
     blijft een apart model. */
  test('het plan komt uit varPlanRemaining; de forecast blijft apart', async ({ page }) => {
    await pinDag(page);                                    // v308: voor de goto in open()
    await open(page);
    const r = await page.evaluate(() => ({ L: monthLiquidity(), plan: varPlanRemaining(curMonth),
      reserve: varPotjesReserve(curMonth) }));
    const L = r.L;
    expect(L.varPlan).toBe(undefined);                     // geen tweede plek meer waar het staat
    /* v308: hier stond r.plan === VARPLAN. Die constante is de RESERVERING (zie budget-fixture.js);
       de tempo-som klemt sinds v308 op de resterende dagen en hangt dus aan de dag van de maand.
       Wat vastligt is dat de reservering die constante is en dat de tempo-som er niet boven komt. */
    expect(r.reserve).toBe(VARPLAN);                       // potjes-kant
    expect(r.plan).toBeLessThanOrEqual(r.reserve);
    expect(L.fixDue).toBe(FIXDUE);
    expect(L.sum).toBe(SALDO);
    /* v378: de eindstand is de dagreeks van maandVerloop(): saldo + inkomen - vast - wat er in je potjes zit.
       Het tempo (varDue) blijft bestaan, maar telt niet meer in de eindstand. */
    expect(L.projected).toBe(Math.round(L.sum) + L.incDue - L.fixDue - r.reserve);
    expect(L.varDue).not.toBe(r.plan);                     // twee modellen, bewust niet gelijkgetrokken
  });

  test('de labels benoemen welk model je ziet · voor de salarisperiode', async ({ page }) => {
    await open(page);
    // v164: renderLiquidityKPI(), vooruitOpbouw() en vooruitDeep() waren al onbereikbaar en zijn
    // opgeruimd. Het label leeft nog in nogDezeMaandBody(), dus daar bewaken we het.
    /* v359: nogDezeMaandCard() is vervallen; de posten zijn tegels op Inzichten. */
    await page.evaluate(() => go('ins'));   // v144: de tegels wonen alleen nog in de Inzichten-hero
    /* v169: het variabele deel kwam uit L.varDue, een extrapolatie van je tempo. Dat is nu het
       plan (varPlanRemaining), en het staat als eigen regel onder de tegel in plaats van opgeteld
       bij de waargenomen vaste lasten.
       v250: de regel hangt niet meer aan dat plan maar aan varBudget(). Op de laatste dag van de
       maand geeft potjeRest() voor een overschreden potje nul terug, en dan verdween de regel
       precies wanneer hij het meest te zeggen had. Heb je potjes, dan staat hij er; heb je ze
       niet, dan niet. De assertie volgt die poort en niet meer de kalender. */
    const potjes = await page.evaluate(() => { try { return varBudget(); } catch (_) { return 0; } });
    const t = await text(page, '#s-ins');
    expect(t).not.toMatch(/\(tempo\)/);                  // het tempo is geen grondslag meer
    const plan = await page.evaluate((m) => varPlanRemaining(m), await page.evaluate(() => curMonth));
    /* v204: die regel is de tegel 'Nog uit je potjes' geworden; zelfde bedrag, zelfde bron.
       v241: lijstregel in plaats van tegel, dus label en bedrag staan naast elkaar op één regel.
       v309: de post is naar het HOOFDGETAL van de stand-kaart verhuisd en heet daar "nog in je
       potjes". Het bedrag staat nu VOOR het label in plaats van erachter, want het is het grote
       getal geworden; de bron is onveranderd varBudget() min varPotjeStand().gebruikt. */
    /* v359: de tegel "Nog in potjes" staat er altijd; zonder budgets zegt hij dat. */
    expect(t).not.toContain('Verwacht over einde maand');
    /* v382: de tegel is weg; wat er nog in je potjes zit is de rij [data-insleg="nogpot"] in de legenda van de
       maandkaart, met het getal van varPotjeStand().nog. Een nulrij staat er niet. */
    const nog = await page.evaluate(() => varPotjeStand(thisYM()).nog);
    const rij = page.locator('#insMaand [data-insleg="nogpot"]');
    if (potjes > 0 && nog !== 0) {
      expect(await rij.getAttribute('data-v')).toBe(String(nog));
      expect(await rij.innerText()).toMatch(/(in potjes|te veel in potjes)\s*€[\d.]+/);
    } else await expect(rij).toHaveCount(0);
    expect(plan).toBeGreaterThanOrEqual(0);
  });

  test('spiegel vuurt op drempel max(€50, 20%) en spreekt plan vs tempo aan', async ({ page }) => {
    await open(page);
    const r = await page.evaluate(() => ({
      ruim: varTempoMirror(100, 200, 'card'),        // gat 100 >= max(50, 40) -> vuurt
      klein: varTempoMirror(100, 130, 'card'),       // gat 30 < 50 -> stil
      relatief: varTempoMirror(1000, 1200, 'card'),  // gat 200 < 20% van 1200 -> stil
      safe: varTempoMirror(100, 200, 'safe'),
      omgekeerd: varTempoMirror(500, 200, 'card'),   // plan boven tempo -> stil
    }));
    expect(r.ruim).toContain('is je tempo boven je plan');
    expect(r.ruim).toContain('€100');
    expect(r.klein).toBe('');
    expect(r.relatief).toBe('');
    expect(r.omgekeerd).toBe('');
    expect(r.safe).toContain('Je variabele potjes hebben nog');
  });

  test('kaart en opbouw-sheet tonen de spiegel precies wanneer de drempel haalt', async ({ page }) => {
    await open(page);
    await page.evaluate(() => openSafeToSpend());
    await page.waitForSelector('#sheetBg.show');
    const r = await page.evaluate(() => {
      const S = safeToSpend();
      return {
        safeFires: varTempoMirror(S.reserved, S.varForecast, 'safe') !== '',
        safeShows: document.getElementById('sheet').innerHTML.includes('Je variabele potjes hebben nog'),
      };
    });
    // de 'card'-kant had zijn lezer al verloren met renderLiquidityKPI(); alleen 'safe' rendert nog
    expect(r.safeShows).toBe(r.safeFires);
  });
});

/* ================== v55: vast = herkende herhaling ================== */
test.describe('v55 vast = herkende herhaling', () => {
  test('categorie bepaalt niet langer vast/variabel', async ({ page }) => {
    await open(page);
    const r = await page.evaluate((cur) => {
      const of = (frag) => TX.find((x) => x.desc.includes(frag) && x.date.startsWith(cur));
      return {
        sportIsFixedCat: FIXED_CATS.has('sport'),
        sportIsFixed: isFixed(of('BASIC FIT')),           // kaart-abonnement -> variabel
        giftIsFixedCat: FIXED_CATS.has('goededoel'),
        giftIsFixed: isFixed(of('MAANDELIJKSE GIFT')),    // periodieke overboeking -> vast
        boodschappenIsFixed: isFixed(of('ALBERT HEIJN')),
        huurIsFixed: isFixed(TX.find((x) => x.desc.includes('HUURBETALING'))),
        recurringCats: [...recurringCats()].sort(),
        split: splitFixedVar(cur),
      };
    }, CUR);
    expect(r.sportIsFixedCat).toBe(true);
    expect(r.sportIsFixed).toBe(false);     // de flip: een FIXED_CATS-post per kaart telt niet meer als vast
    expect(r.giftIsFixedCat).toBe(false);
    expect(r.giftIsFixed).toBe(true);       // de flip andersom: standing order buiten FIXED_CATS is wel vast
    expect(r.huurIsFixed).toBe(true);
    expect(r.boodschappenIsFixed).toBe(false);
    expect(r.recurringCats).toEqual(['goededoel', 'huur']);
    expect(r.split).toEqual({ fixed: 20, vari: 425 });
  });

  // Greenpeace komt hier binnen via het vangnet-pad in monthLiquidity ("robuust vangnet"), niet via het
  // strikte schema. Deze test bewaakt dat ook die route de betaalvorm meegeeft, niet alleen het bedrag.
  test('fixDue telt incasso en periodieke overboeking', async ({ page }) => {
    await pinDag(page);                                    // v495: de huur (voorspeld, maandelijks) valt na ~de 28e buiten zijn due-tolerantie; pin de dag zodat de fixture altijd klopt
    await open(page, seed({ giftCharged: false }));
    const r = await page.evaluate(() => {
      const L = monthLiquidity();
      return { fixDue: L.fixDue, items: L.fixDueItems.map((s) => ({ name: s.name, amount: s.amount, incasso: !!s.incasso, periodic: !!s.periodic })) };
    });
    expect(r.fixDue).toBe(FIXDUE + 20);
    expect(r.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Woningcorporatie', amount: 900, incasso: true }),
      expect.objectContaining({ name: 'Greenpeace', amount: 20, periodic: true }),
    ]));
  });

  test('geen dubbeltelling: recurring potjes lopen via fixDue, niet via de reservering', async ({ page }) => {
    await pinDag(page);                                    // v495: zie hierboven (huur-due hangt aan de dag)
    await open(page);
    const S = await page.evaluate(() => safeToSpend());
    expect(S.fixDue).toBe(FIXDUE);
    expect(S.reserved).toBe(VARPLAN);          // huur (900) en goededoel (20) zitten hier NIET in
    expect(S.fixDueBudgetExtra).toBeUndefined();   // v327: het veld is vervallen (het stond per constructie op nul)
    expect(S.saveReserved).toBe(SAVE_REMAINING);
    expect(S.savedBal).toBe(SPAAR_SALDO);
    expect(S.safe).toBe(SAFE);
  });

  test('opbouw-sheet toont dezelfde posten, zonder de vervallen budget-post', async ({ page }) => {
    await pinDag(page);                                    // v495: zie hierboven (huur-due hangt aan de dag)
    await open(page);
    const t = await sheet(page, () => openSafeToSpend());
    expect(t).toContain('Vrij te besteden');   // v367: de opbouw eindigt op vrij te besteden
    expect(t).toContain('€1.945');
    expect(t).toContain('Vaste lasten die nog komen');
    expect(t).toContain('€900');
    expect(t).toContain('Gereserveerd in je potjes');
    expect(t).toContain('€1.055');
    expect(t).not.toContain('Vaste lasten uit je budget');
  });
});

/* ============ v57 (meegenomen): budgetrijen openen hun eigen detail ============ */
test('budgetrij "Uitgegeven" opent het maand-detail vanaf Inzichten', async ({ page }) => {
  await open(page);
  await page.evaluate(() => go('ins'));
  /* v382: de kop van de maandkaart opent de opbouw van uitgegeven, en "Per categorie ›" daarin het maand-detail. */
  await page.click('#insMaand [data-insmaandkop]');
  await page.waitForSelector('#sheetBg.show');
  expect(await text(page, '#sheet')).toContain('€445');
  await page.locator('#sheet >> text=Per categorie').click();
  const t = await text(page, '#sheet');
  expect(t).toContain('Boodschappen');
});
