// v224: elke regel op de kaart droeg wel een suggestie ("€850 erbij brengt je pot op de stand die
// er nu bij hoort") maar geen ingang om er iets mee te doen. Er was één ingang onder de hele kaart,
// en die opende via coMaandZwaarste() alleen de zwaarste regel.
// Dat was het probleem: een structureel signaal valt buiten MAAND_VOLGORDE, krijgt daardoor index
// -1 en kwam dus altijd vóór dekking, buffer en doel, terwijl maandRegelOpties() daar geen drie
// vormen voor levert. De regels met opties waren zo onbereikbaar.
// Nu draagt elke regel met een tekort zijn eigen ingang, in de vorm die Plan al gebruikt
// (coHorizonVraag): een vraag met het bedrag en een chevron. Die functie zelf is niet
// herbruikbaar - hij opent 'horizon' en niet 'maand', leest doelTempo() in plaats van de maandregel
// en is één zin voor het hele plan - dus alleen de vorm is overgenomen.
// De service worker staat globaal uit via playwright.config.js.
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const { withOpzij } = require('./opzij-inject');
const { beslisIngangen } = require('./beslis-sheet');   // v320: de ingang staat in de sheet

const now = new Date();
const ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const MAIN = 'NL01MAIN0000001111';
const SPAAR = 'NL01SAVE0000004323';
const RES = 'NL01RESV0000009999';
/* v226: het knelmoment van de reservering ligt twee maanden vooruit en niet volgend jaar april.
   Sinds v226 vraagt een gat dat MAAND_DREMPEL.dekkingMarge maanden of verder weg ligt aandacht in
   plaats van een beslissing, en deze tests gaan over de ingang bij een tekort. Het bedrag schuift
   mee: benodigdeStand is 3000 x (12 - 2) / 12 = 2500 tegen 400 in de pot. */
/* v323: sinds v323 is alleen een post in de LOPENDE maand een beslissing; elke latere post met een gat is aandacht. Deze tests gaan over de
   regel bij een tekort, dus het knelmoment ligt in de lopende maand: benodigdeStand is dan de hele
   post (3000) tegen 400 in de pot. */
const KNEL = ym(new Date(now.getFullYear(), now.getMonth(), 1));
const DOELDATUM = ym(new Date(now.getFullYear() + 1, now.getMonth(), 1));

function seed(o) {
  o = o || {};
  const tx = [];
  const add = (id, acc, m, day, amount, naam, desc) =>
    tx.push({ id, date: m + '-' + day, amount, acc, name: naam, desc, typ: '', ref: '', src: 'csv', accName: '', refNums: [] });
  for (let i = 11; i >= 0; i--) {
    const m = ym(new Date(now.getFullYear(), now.getMonth() - i, 1));
    add('i' + m, MAIN, m, '05', 4000, 'Werkgever', 'SALARIS LOON');
    add('h' + m, MAIN, m, '02', -1500, 'Woningcorporatie', 'SEPA INCASSO HUURBETALING');
    add('a' + m, MAIN, m, '06', -900, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN');
    /* v226: één storting, in de oudste maand, zodat de spaarrekening bestaat maar er in het
       venster van bufferTempo() geen geld naartoe gaat. Met een maandelijkse storting ligt de
       buffer op tempo en vraagt hij juist geen beslissing; dat geval staat in op-tempo.spec.js. */
    if (i === 11) add('s' + m, SPAAR, m, '26', 300, 'Spaarpot', 'NAAR SPAREN');
    add('r' + m, RES, m, '10', 100, 'Reserveringen', 'NAAR RESERVERINGEN');
  }
  const set = Object.assign({
    /* v305: de ondergrens is sinds v305 een KEUZE en heeft geen default meer, dus de fixture kiest
       hem hier. Deze spec is geschreven toen drie maanden een vaste grens was; dat getal staat nu
       waar het thuishoort, in de gegevens van de gebruiker. */
    bufferNorm: 3,
    limit: 70, hideInternal: true, mode: 'begeleid', autoIncome: false, income: 4000,
    manualBal: { [MAIN]: 2000, [SPAAR]: o.spaar != null ? o.spaar : 3100, [RES]: 400 },
    budgets: { boodschappen: 900, huur: 1500 },
    savingMode: 'amount', savingAmount: 300,
    savingsAcc: { [SPAAR]: true }, resAcc: RES,
    nfDoelVast: 7200, nfToegewezen: 3100, nfToegewezenMigrated: true, nfMaanden: 3,
    goals: [{ id: 'g1', naam: 'Kosten Koper', doel: 20000, gespaard: 500, streefdatum: DOELDATUM, allocMode: 'fixed', perMaand: 0 }],
    reserveringen: [{ id: 'r1', naam: 'Aanslag', bedrag: 3000, vervalmaand: KNEL, intervalM: 12 }],
  }, o.set || {});
  return {
    minder_tx: JSON.stringify(tx), minder_ovr: '{}', minder_set: JSON.stringify(set),
    minder_own: JSON.stringify([MAIN, SPAAR, RES]), minder_accmeta: '{}', minder_plan: '{}',
  };
}
async function boot(page, o) {
  await page.addInitScript((d) => { for (const k in d) localStorage.setItem(k, d[k]); }, withOpzij(seed(o)));
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof maandIngang === 'function');
  await page.evaluate(() => go('maand'));
}
// overstreak vuurt bij twee maanden op rij boven budget
/* v406: overstreak staat er alleen nog als geen potje het verklaart (potBovenLijst() leeg). Daarom
   heeft boodschappen hier GEEN potje: de 900 per maand gaat boven het maandbudget van 1500 uit zonder
   dat een potje boven zijn eigen budget eindigt. Met boodschappen op 500 zou de potje-regel het dragen. */
const STRUCT = { set: { budgets: { huur: 1500 } } };

const ing = (page, key) => page.evaluate((k) => {
  const m = curMonth || thisYM();
  const r = maandMetAccept(maandRegels()).concat(maandStructureel()).find((x) => x.key === k);
  if (!r) return null;
  const h = maandIngang(r, m);
  const d = document.createElement('div'); d.innerHTML = h;
  return { status: r.status, html: h, tekst: d.textContent.trim(),
    opent: (h.match(/coStart\('maand','[^']*','([^']*)'\)/) || [])[1] || null };
}, key);

test.describe('a - elke regel met een tekort draagt zijn eigen ingang', () => {
  for (const [key, bedrag] of [['dekking', '€2.600'], ['buffer', '€4.100']]) {
    test(`${key} opent op zijn eigen sleutel, met zijn eigen bedrag`, async ({ page }) => {
      await boot(page);
      const r = await ing(page, key);
      expect(r.status).toBe('tekort');
      expect(r.opent).toBe(key);
      expect(r.tekst).toContain(bedrag);
    });
  }

  test('doel opent op zijn eigen sleutel, met zijn eigen bedrag', async ({ page }) => {
    await boot(page, { set: { nfToegewezen: 9e7 } });   // v243: een bedrag per maand vraagt een volle buffer
    const r = await ing(page, 'doel');
    expect(r.status).toBe('tekort');
    expect(r.opent).toBe('doel');
    // het anker is de regel, niet het getal: met een open grendel krijgt het doel de 300 die anders
    // naar de buffer ging, dus het tekort is 1.325
    const t = await page.evaluate(() => euro0(maandRegels().find((x) => x.key === 'doel').tekortPerMaand));
    expect(r.tekst).toContain(t);
  });

  /* v243: is de buffer niet vol en gaat de grendel pas na de streefdatum open, dan bestaat dat
     bedrag niet. De ingang mag daar niet mee wegvallen: dat zou hem laten verdwijnen bij precies de
     zwaarste regel. Hij krijgt dan dezelfde vorm als bij een structureel signaal, een vraag zonder
     bedrag. */
  test('doel: te laat houdt zijn ingang, zonder bedrag', async ({ page }) => {
    await boot(page);
    const r = await ing(page, 'doel');
    expect(r.status).toBe('tekort');
    expect(r.opent).toBe('doel');
    expect(r.tekst).toContain('Wil je kijken wat je met deze datum wilt?');
    expect(r.tekst).not.toMatch(/€/);
  });

  test('het bedrag komt uit dezelfde bron als de suggestie erboven', async ({ page }) => {
    await boot(page);
    for (const k of ['dekking', 'buffer']) {   // v243: doel heeft hier geen bedrag, zie de test erboven
      const uit = await page.evaluate((key) => {
        const m = curMonth || thisYM();
        const r = maandMetAccept(maandRegels()).find((x) => x.key === key);
        const T = maandTekort(r);
        const d = document.createElement('div'); d.innerHTML = maandIngang(r, m);
        return { euro: euro0(T.bedrag), sug: maandSuggestie(r, m), ingang: d.textContent };
      }, k);
      expect(uit.sug, k).toContain(uit.euro);
      expect(uit.ingang, k).toContain(uit.euro);
    }
  });

  /* v320: ze staan alle drie in de SHEET achter hun eigen lijstregel, en niet meer los op het
     scherm. De eigenschap is dezelfde: drie regels met een tekort, drie ingangen op hun eigen
     sleutel, in schermvolgorde. */
  test('en ze staan alle drie achter hun eigen regel', async ({ page }) => {
    await boot(page);
    const keys = await beslisIngangen(page);
    // v387: de volgorde is die van de sheet van de Beleggen-meter (buffer, dekking, doel); de tegels zijn weg
    expect(keys).toEqual(['buffer', 'dekking', 'doel']);
  });
});

test.describe('b - een structureel signaal krijgt een andere vraag', () => {
  test('het opent op zijn eigen sleutel en vraagt om een afspraak', async ({ page }) => {
    await boot(page, STRUCT);
    expect(await page.evaluate(() => potBovenLijst().length)).toBe(0);   // invoermeting: geen potje verklaart het
    const r = await ing(page, 'overstreak');
    expect(r.status).toBe('tekort');
    expect(r.opent).toBe('overstreak');
    expect(r.tekst).toContain('afspraak');
  });

  test('want daar levert maandRegelOpties geen vormen voor', async ({ page }) => {
    await boot(page, STRUCT);
    const n = await page.evaluate(() => {
      const r = maandStructureel().find((x) => x.key === 'overstreak');
      return maandRegelOpties(r, curMonth || thisYM()).length;
    });
    expect(n).toBe(0);
  });

  test('en de vraag noemt geen bedrag dat het signaal niet draagt', async ({ page }) => {
    await boot(page, STRUCT);
    const r = await ing(page, 'overstreak');
    expect(r.tekst).not.toMatch(/€/);
  });

  /* v406, de andere kant: dezelfde uitgaven, maar boodschappen heeft een potje van 500 en eindigt daar elke maand
     boven (900). Dan verklaart een potje de overschrijding: potBovenLijst() draagt boodschappen, overstreak staat
     nergens (niet in scoreNotifs, niet in maandStructureel, niet in Let op) en de potje-regel staat er wel.
     Invoermeting: het maandtotaal (2400) ligt hier net zo boven het maandbudget (2000) als in STRUCT, dus zonder de
     onderdrukking zou overstreak vuren. */
  const STRUCT_POT = { set: { budgets: { boodschappen: 500, huur: 1500 } } };
  test('v408: laat je het verklarende potje staan, dan komt overstreak niet terug in een andere vorm', async ({ page }) => {
    await boot(page, STRUCT_POT);
    const r = await page.evaluate(() => { const ym = thisYM(); SET.potHerzienLaten = { [ym]: { boodschappen: { op: vandaagYMD() } } }; save();
      return { laten: potLaten('boodschappen'), notif: scoreNotifs().some((n) => n.key === 'overstreak'), letop: gripLetOpItems([], [], []).some((x) => x.key === 'boodschappen') }; });
    expect(r.laten).toBe(true); expect(r.notif).toBe(false); expect(r.letop).toBe(false);
  });
  test('met een potje dat de overschrijding verklaart staat overstreak er niet, en de potje-regel wel', async ({ page }) => {
    await boot(page, STRUCT_POT);
    const r = await page.evaluate(() => {
      const m = valtOpYmPlus(thisYM(), -1), t = totals(m);
      return {
        boven: potBovenLijst().map((x) => x.k),
        spend: Math.round(t.spendNorm), budget: Math.round(t.budget),
        notif: scoreNotifs().some((n) => n.key === 'overstreak'),
        struct: maandStructureel().some((x) => x.key === 'overstreak'),
        letop: gripLetOpItems([], [], []).map((x) => x.soort + ':' + x.naam),
      };
    });
    expect(r.spend).toBeGreaterThan(r.budget);              // invoermeting: boven het maandbudget
    expect(r.boven).toEqual(['boodschappen']);              // invoermeting: een potje verklaart het
    expect(r.notif).toBe(false);
    expect(r.struct).toBe(false);
    expect(r.letop.join('|')).not.toContain('Maanden boven je grens');
    /* v408: de potje-regel staat er als eigen regel, of als verwijzing naar het patroon waarin boodschappen al staat */
    expect(r.letop.some((x) => /^(boven|patroon):/.test(x) && x.includes('Boodschappen'))).toBe(true);
  });
});

test.describe('c - geen ingang waar er niets te beslissen valt', () => {
  test('een regel op ok draagt er geen', async ({ page }) => {
    await boot(page, { spaar: 40000, set: { nfToegewezen: 40000 } });
    const r = await ing(page, 'buffer');
    expect(r.status).toBe('ok');
    expect(r.html).toBe('');
  });

  test('een bewust geaccepteerde regel ook niet', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => maandAcceptZet('buffer'));
    const r = await ing(page, 'buffer');
    expect(r.html).toBe('');
  });

  test('zonder enige tekort-regel staat er geen enkele gespreksingang op een regel', async ({ page }) => {
    await boot(page, { spaar: 40000, set: {
      nfToegewezen: 40000, goals: [], reserveringen: [], nfDoelVast: 100,
    } });
    const keys = await page.evaluate(() => {
      const m = curMonth || thisYM();
      return maandMetAccept(maandRegels()).concat(maandStructureel())
        .filter((r) => maandIngang(r, m) !== '').map((r) => r.key);
    });
    expect(keys).toEqual([]);
  });
});

test.describe('d - de oude ingang onder de kaart is weg, de andere takken niet', () => {
  test('geen uitnodiging "Zullen we ... doorlopen" meer', async ({ page }) => {
    await boot(page);
    const t = await page.locator('#s-maand').innerText();
    expect(t).not.toContain('doorlopen?');
  });

  /* Direct op de functie en niet via de DOM: deze test gaat over de vraag of de afspraak-tak
     bestaat, niet over wanneer renderMaand() hem plaatst. Dat laatste hangt aan condities die
     buiten deze ronde vallen, en een DOM-assertie zou die meemeten. */
  /* v340: de afspraak-kaart was een tak van maandCoachIngang(); hij is een rij bij de lopende
     afspraken onder 'Deze maand' geworden (`[data-afspraak="coach"]`). maandCoachIngang() zwijgt
     dan, want een afspraak per maand. De eigenschap blijft: de afspraak staat er, is aan te passen,
     en opent het gesprek zonder sleutel. */
  test('de afspraak-rij blijft, op Kiezen (v387)', async ({ page }) => {
    await boot(page);
    const h = await page.evaluate(() => {
      SET.coachLog = (SET.coachLog || []).concat([{ type: 'afspraak', ts: Date.now(), text: 'Ik zet 100 extra opzij' }]);
      save(); go('maand'); gripKiesTab('kiezen');
      const rij = document.querySelector('#s-maand #gripAlGekozen [data-afspraak="coach"]');
      return { gevonden: !!coachThisMonthAfspraak(), ingang: maandCoachIngang(maandMetAccept(maandRegels())),
        tekst: rij ? rij.innerText : '', onclick: rij ? rij.getAttribute('onclick') : '' };
    });
    expect(h.gevonden).toBe(true);
    expect(h.ingang).toBe('');
    expect(h.tekst).toContain('Ik zet 100 extra opzij');
    expect(h.tekst).toContain('Je afspraak deze maand');
    expect(h.tekst).toContain('aanpassen');
    // en die opent het gesprek zonder sleutel, het pad dat op coMaandZwaarste terugvalt
    expect(h.onclick).toMatch(/^coStart\('maand','[^']*'\)$/);
  });

  test('de derde tak blijft ook: een gesprek juist wanneer er niets te beslissen valt', async ({ page }) => {
    /* v305: het doel was 100 terwijl er 40.000 op de rekening stond, en dat gaf een buffer in orde
       zolang de teller het SALDO was. Sinds v305 is de teller de toewijzing, geklemd op het doel, dus
       een doel van 100 geeft een buffer van 100 en dus een tekort. Het doel is daarom het bedrag dat
       er ook werkelijk staat; wat deze test wil is een stand waarin geen enkele regel iets vraagt. */
    await boot(page, { spaar: 40000, set: { nfToegewezen: 40000, goals: [], reserveringen: [], nfDoelVast: 40000 } });
    const h = await page.evaluate(() => maandCoachIngang(maandMetAccept(maandRegels())));
    expect(h).toContain('niets te beslissen');
    expect(h).toContain("coStart('algemeen'");
  });

  test('coMaandZwaarste blijft bestaan, want coTopicMaand valt erop terug', async ({ page }) => {
    await boot(page);
    expect(await page.evaluate(() => typeof coMaandZwaarste)).toBe('function');
    // en het gesprek zonder sleutel gebruikt hem nog
    const bron = await page.evaluate(() => coTopicMaand.toString());
    expect(bron).toContain('coMaandZwaarste');
  });
});

test.describe('e - geen tweede tik op de rij (v193)', () => {
  test('de rij houdt precies één onclick, en dat is zijn editor', async ({ page }) => {
    await boot(page);
    const h = await page.evaluate(() => {
      const r = maandMetAccept(maandRegels()).find((x) => x.key === 'buffer');
      return maandRij(r, false);
    });
    /* De rij-div zelf, tot waar de ingang begint. Knippen op 'coStart' zou te laat zijn: het
       onclick van de ingang staat daar al vóór, met zijn stopPropagation. */
    const rijDeel = h.slice(0, h.indexOf('padding:0 0 10px 17px'));
    expect([...rijDeel.matchAll(/onclick=/g)].length).toBe(1);
    expect(rijDeel).toContain('openNoodfondsPanel');
    // en de ingang is een eigen element met zijn eigen tik
    expect(h).toContain('coStart');
    expect(h).toContain('event.stopPropagation()');
  });

  test('de compacte rij krijgt geen ingang', async ({ page }) => {
    await boot(page);
    const h = await page.evaluate(() => {
      const r = maandMetAccept(maandRegels()).find((x) => x.key === 'dekking');
      return maandRij(r, true);
    });
    expect(h).not.toContain('coStart');
  });
});

test.describe('f - layout', () => {
  for (const w of [360, 390]) {
    test(`Maand past op ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await boot(page);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over).toBeLessThanOrEqual(1);
    });
  }
});
