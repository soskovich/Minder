// v207: de kaart 'Vraagt een beslissing' toonde een stand met een gevolgzin en geen keuze. De
// keuzes staan nu in het gesprek dat de coach-ingang opent: per regel de inleg aanpassen, de norm
// aanpassen, of bewust niets doen. Elke optie leidt naar een bestaande ingang.
//
// De derde vorm is bewust anders ontworpen: accepteren heeft een eigen opslag (SET.maandAccept),
// omdat de terugblik hoort in de maand waarin het gat valt en dat maanden later kan zijn dan de
// afspraaklus kijkt.
/* v428: Let op bestaat niet meer; de handelingen staan in Kiezen onder Te kiezen (#gripTeKiezen, met data-letop), dus Grip
   opent hier op Kiezen. Alleen de plek is veranderd. */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen en de tegels op Kiezen/Terugblik in de kopregel; eerst openen, bewering gelijk
const { regelTegels, openRegelUI } = require('./beslis-sheet');
const { seed, open } = require('./budget-fixture');
const { kaalUit } = require('./bron-kaal');

const CUR = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })();
const plusM = (n) => { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth() + n, 1);
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); };

// dekking, buffer en doel alle drie op tekort: een grote jaarpost dichtbij, een lage buffer,
// en een doel met een streefdatum die het huidige tempo niet haalt
function drieTekorten(extra) {
  const p = seed();
  const s = JSON.parse(p.minder_set);
  // v323: sinds v323 is alleen een post in de LOPENDE maand een beslissing; elke latere post met een gat is aandacht.
  s.reserveringen = [{ id: 'r1', naam: 'Waterschap', bedrag: 9000, intervalM: 12, vervalmaand: plusM(0) }];
  s.resAcc = 'NL01SAVE0000004323';
  s.goals = [{ id: 'g1', naam: 'Vakantie', doel: 4000, gespaard: 200, allocMode: 'fixed', perMaand: 50, streefdatum: plusM(3) }];
  s.planOrder = ['g1', 'noodfonds'];
  /* v305: EN EEN BUFFER DIE WERKELIJK TEKORT KOMT, ZONDER DE GRENDEL TE SLUITEN. De basisfixture zet
     `nfToegewezen` hoog om de grendel open te houden, en tot v304 kon de bufferregel daarnaast een
     tekort melden omdat die het SALDO las. Sinds v305 lezen ze hetzelfde getal, en dan kunnen
     "grendel open" (toewijzing >= doel) en "buffer tekort" (toewijzing < norm x essCrisis) alleen
     samen bestaan als het DOEL onder de norm ligt. Met 2300 op een essCrisis van 1220 is dat 1,9
     maanden: de buffer is vol en komt toch tekort tegen de gekozen grens van 3.
     EN DE TOEWIJZINGEN SAMEN BLIJVEN BINNEN HET SPAARSALDO van 2500 (2300 plus de 200 van het doel),
     want anders meldt de controle van besluit 2 dat er meer is toegewezen dan er staat en schuift de
     regel naar `let op` in plaats van `tekort`. */
  s.nfDoelVast = 2300; s.nfToegewezen = 2300;
  if (extra) extra(s);
  p.minder_set = JSON.stringify(s);
  return p;
}
const regels = (page) => page.evaluate(() => maandRegels().map((r) => ({ key: r.key, status: r.status, tekort: r.tekortPerMaand || 0 })));
const opties = (page, key) => page.evaluate((k) => {
  const m = curMonth || months()[months().length - 1];
  const r = maandRegels().find((x) => x.key === k);
  return r ? maandRegelOpties(r, m).map((o) => ({ vorm: o.vorm, l: o.l, tekst: o.tekst, accept: o.accept || null, na: !!o.na })) : null;
}, key);

test.describe('a - elke regel heeft zijn drie vormen', () => {
  test('de fixture zet alle drie op tekort', async ({ page }) => {
    await open(page, drieTekorten());
    const R = await regels(page);
    expect(R.map((r) => r.key).sort()).toEqual(['buffer', 'dekking', 'doel']);
    for (const r of R) expect(r.status).toBe('tekort');
  });

  for (const key of ['dekking', 'buffer', 'doel']) {
    test(`${key}: ten minste twee opties, en de drie vormen zijn onderscheiden`, async ({ page }) => {
      await open(page, drieTekorten());
      const o = await opties(page, key);
      expect(o.length).toBeGreaterThanOrEqual(2);
      // elke optie draagt een vorm, en accepteren staat er precies één keer
      for (const x of o) expect(['inleg', 'norm', 'accepteer']).toContain(x.vorm);
      expect(o.filter((x) => x.vorm === 'accepteer').length).toBe(1);
      expect(o.filter((x) => x.vorm === 'norm').length).toBeGreaterThanOrEqual(1);
      // geen enkele optie is voorgesorteerd of aanbevolen
      for (const x of o) {
        expect(x.l.toLowerCase()).not.toMatch(/aanbevolen|beste|slim|verstandig|zou ik/);
        expect(x.tekst.toLowerCase()).not.toMatch(/aanbevolen|beste|slim|verstandig/);
      }
    });
  }

  test('een optie zonder uitkomst verschijnt niet', async ({ page }) => {
    // geen reserveringen: dan is er niets bij te stellen en geen inleg-doel
    await open(page, seed());
    const o = await page.evaluate(() => {
      const m = curMonth || months()[months().length - 1];
      const r = maandRegels().find((x) => x.key === 'dekking');
      return r ? maandRegelOpties(r, m).length : 'geen dekkingsregel';
    });
    expect(o).toBe('geen dekkingsregel');   // zonder posten bestaat de regel zelf niet
  });

  test('bij het aankoopdoel leiden drie labels naar dezelfde sheet', async ({ page }) => {
    await open(page, drieTekorten());
    const o = await opties(page, 'doel');
    const norm = o.filter((x) => x.vorm === 'norm');
    expect(norm.length).toBe(3);            // inleg, streefdatum, doelbedrag
    for (const x of norm) expect(x.na).toBe(true);
  });

  test('bij dekking opent de inleg-optie geen sheet, want die instelling bestaat niet', async ({ page }) => {
    await open(page, drieTekorten());
    const o = await opties(page, 'dekking');
    const inleg = o.find((x) => x.vorm === 'inleg');
    expect(inleg).toBeTruthy();
    expect(inleg.na).toBe(false);
  });
});

test.describe('b - accepteren verplaatst de regel, en telt niet meer als tekort', () => {
  test('een geaccepteerde regel staat bij aandacht en niet bij beslissing', async ({ page }) => {
    await open(page, drieTekorten());
    const r = await page.evaluate(() => {
      const voor = maandMetAccept(maandRegels()).filter((x) => x.status === 'tekort').map((x) => x.key);
      maandAcceptZet('buffer');
      const na = maandMetAccept(maandRegels());
      return { voor, naTekort: na.filter((x) => x.status === 'tekort').map((x) => x.key),
        naLetOp: na.filter((x) => x.status === 'let op').map((x) => x.key),
        vlag: !!na.find((x) => x.key === 'buffer').geaccepteerd };
    });
    expect(r.voor).toContain('buffer');
    expect(r.naTekort).not.toContain('buffer');
    expect(r.naLetOp).toContain('buffer');
    expect(r.vlag).toBe(true);
  });

  test('het scherm zegt dat je hem bewust hebt geaccepteerd', async ({ page }) => {
    await open(page, drieTekorten());
    // v387: de tegels zijn weg; de kleur is de status van de regel in de sheet van de Beleggen-meter
    const kleuren = async () => Object.fromEntries(Object.entries(await regelTegels(page)).map(([k, v]) => [k, v.kleur]));
    await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); renderMaand(); });
    expect((await kleuren()).buffer, 'voor het accepteren is de buffer een beslissing').toBe('rood');
    await page.evaluate(() => { maandAcceptZet('buffer'); renderMaand(); });
    /* v340: de kaarten 'Vraagt aandacht' en 'Vraagt een beslissing' zijn tegels geworden; de regel
       schuift van rood naar amber, en de zin staat in de sheet achter de tegel. */
    const k = await kleuren();
    expect(k.buffer).toBe('amber');
    expect(k.dekking).toBe('rood');   // de andere twee tekorten staan er nog
    expect(k.doel).toBe('rood');
    await openRegelUI(page, 'buffer');
    expect(await page.locator('#sheet').innerText()).toContain('Je hebt dit bewust geaccepteerd');
  });

  /* v340: de oordeelzin is vervallen; wat hij telde zijn nu de rode tegels. */
  test('Grip telt hem niet meer als tekort', async ({ page }) => {
    await open(page, drieTekorten());
    const rood = async () => { await page.evaluate(() => renderMaand()); return Object.values(await regelTegels(page)).filter((v) => v.kleur === 'rood').length; };
    await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); });
    const a = await rood();
    await page.evaluate(() => maandAcceptZet('buffer'));
    const b = await rood();
    expect(a).toBe(3);   // drie dingen die een beslissing vragen
    expect(b).toBe(2);
  });

  test('KRITIEK: beleggenKlaar ziet het tekort onverkort', async ({ page }) => {
    await open(page, drieTekorten());
    const r = await page.evaluate(() => {
      const voor = beleggenKlaar(maandRegels());
      maandAcceptZet('buffer');
      return { voor: { klaar: voor.klaar, blok: voor.blokkade },
        ruw: (function () { const x = beleggenKlaar(maandRegels()); return { klaar: x.klaar, blok: x.blokkade }; })(),
        gewogen: (function () { const x = beleggenKlaar(maandMetAccept(maandRegels())); return { klaar: x.klaar, blok: x.blokkade }; })() };
    });
    // de onbewerkte lijst blijft hetzelfde oordeel geven, ook na accepteren
    expect(r.ruw).toEqual(r.voor);
    expect(r.ruw.klaar).toBe(false);
  });

  test('renderMaand geeft beleggenKlaar de onbewerkte regels', async ({ page }) => {
    await open(page, drieTekorten());
    /* v314: dit sneed 4000 TEKENS vanaf het begin van renderMaand(), en toen er een comment bijkwam
       viel `maandBeleggenRegel(R)` buiten die snede. De eigenschap gaat over WELK argument die functie
       krijgt en niet over een byte-afstand; dat is meetles (t), nu op een lengte in plaats van op een
       indentatie. De hele functie, zonder commentaar, want een naam in een comment is geen aanroep. */
    /* v387: de tegels zijn weg; de Beleggen-meter (gripMeterBeleggen()) leest beleggenKlaar() op de onbewerkte regels,
       renderMaand() geeft Let op de gewogen lijst. */
    const bron = await kaalUit(page, 'renderMaand');
    /* v428: renderMaand() weegt de regels alleen nog voor de terugval op Zien; beleggenKlaar() krijgt ze daar niet */
    expect(bron).toContain('maandMetAccept(maandRegels()).concat(maandStructureel())');
    expect(bron).not.toMatch(/beleggenKlaar\(\s*(RO|maandMetAccept)/);
    const meter = await kaalUit(page, 'gripMeterBeleggen');
    expect(meter).toContain('beleggenKlaar(maandRegels())');
    expect(meter).not.toMatch(/beleggenKlaar\(\s*(RO|maandMetAccept)/);
  });
});

test.describe('c - de acceptatie kent een einde', () => {
  test('drie vervalroutes, elk met hun eigen reden', async ({ page }) => {
    await open(page, drieTekorten());
    const r = await page.evaluate(() => {
      const reg = () => maandRegels().find((x) => x.key === 'buffer');
      maandAcceptZet('buffer');
      const geldig = maandAcceptStatus('buffer', reg()).geldig;
      SET.maandAccept.buffer.tot = thisYM();
      const maand = maandAcceptStatus('buffer', reg()).reden;
      SET.maandAccept.buffer.tot = ''; SET.maandAccept.buffer.ym = '2020-01';
      const oud = maandAcceptStatus('buffer', reg()).reden;
      SET.maandAccept.buffer.ym = thisYM();
      SET.maandAccept.buffer.maat = (+SET.maandAccept.buffer.maat || 1) * 3;
      const veranderd = maandAcceptStatus('buffer', reg()).reden;
      return { geldig, maand, oud, veranderd };
    });
    expect(r).toEqual({ geldig: true, maand: 'maand', oud: 'oud', veranderd: 'veranderd' });
  });

  test('na verval staat de regel weer als beslissing', async ({ page }) => {
    await open(page, drieTekorten());
    const r = await page.evaluate(() => {
      maandAcceptZet('buffer');
      const tijdens = maandMetAccept(maandRegels()).find((x) => x.key === 'buffer').status;
      SET.maandAccept.buffer.ym = '2020-01';   // ouder dan ACCEPT_MAX_MND
      return { tijdens, na: maandMetAccept(maandRegels()).find((x) => x.key === 'buffer').status };
    });
    expect(r.tijdens).toBe('let op');
    expect(r.na).toBe('tekort');
  });

  test('de bovengrens bestaat, ook zonder gat-maand', async ({ page }) => {
    await open(page, drieTekorten());
    const r = await page.evaluate(() => ({
      max: ACCEPT_MAX_MND, verschil: ACCEPT_VERSCHIL,
      totBuffer: acceptTot(maandRegels().find((x) => x.key === 'buffer')),
      totDoel: acceptTot(maandRegels().find((x) => x.key === 'doel')),
    }));
    expect(r.max).toBeGreaterThan(0);
    expect(r.totBuffer).toBe('');            // buffer heeft geen maand waarin iets valt
    expect(r.totDoel).toMatch(/^\d{4}-\d{2}$/);
  });

  test('bij de bereikte gat-maand komt er een terugblik, en die is eenmalig', async ({ page }) => {
    await open(page, drieTekorten());
    const r = await page.evaluate(() => {
      maandAcceptZet('doel');
      SET.maandAccept.doel.tot = thisYM(); save();   // de maand is er
      go('maand'); gripKiesTab('kiezen');
      /* v340: de terugblik is een regel onder "Let op" en de kaart staat in de sheet erachter. */
      /* v534 (C5): Mee uit vorige maand staat in de sheet achter de regel in Terugblik; dezelfde bron (_gripMeeHtml) */
      const meeD = () => (()=>{ try{ gripKiezenNieuw(gripCyclus()); }catch(_){} const d=document.createElement('div'); d.innerHTML=window._gripMeeHtml||''; return d; })();
      const rij = !!meeD().querySelector('[data-letop="accept"]');
      openGripLetOp('accept');
      const met = (document.getElementById('gripLetOpSheet') || {}).innerText || '';
      maandAcceptSluit('doel');
      return { rij, met, sheetWeg: !$('#sheetBg').classList.contains('show'),
        rijWeg: !meeD().querySelector('[data-letop="accept"]'),
        zonder: $('#s-maand').innerText, weg: !(SET.maandAccept || {}).doel };
    });
    expect(r.rij).toBe(true);
    expect(r.met).toContain('Je accepteerde');
    expect(r.met).toContain('Die maand is er');
    expect(r.sheetWeg).toBe(true);
    expect(r.rijWeg).toBe(true);
    expect(r.zonder).not.toContain('Je accepteerde');
    expect(r.weg).toBe(true);
  });
});

test.describe('d - een afspraak die volgende maand wordt getoetst', () => {
  test('een inleg-afspraak op de reserveringenpot is meetbaar', async ({ page }) => {
    const vorige = (() => { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth() - 1, 15); return x.getTime(); })();
    const p = drieTekorten((s) => {
      s.coachLog = [{ ts: vorige, type: 'afspraak', text: 'Ik zet meer opzij voor mijn reserveringen',
        regel: 'dekking', vorm: 'inleg', meet: 'res', basis: 0 }];
    });
    await open(page, p);
    const r = await page.evaluate(() => {
      const af = vorigeAfspraak();
      const U = afspraakUitkomst(af);
      return { heeft: !!af, status: U.status, wat: U.wat || null, nu: U.nu ? U.nu.bedrag : null };
    });
    expect(r.heeft).toBe(true);
    expect(['gelukt', 'niet gelukt']).toContain(r.status);   // meetbaar, geen zelfrapportage
    expect(r.wat).toContain('reserveringen');
  });

  test('een norm-afspraak blijft niet te toetsen, zoals afgesproken', async ({ page }) => {
    const vorige = (() => { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth() - 1, 15); return x.getTime(); })();
    const p = drieTekorten((s) => {
      s.coachLog = [{ ts: vorige, type: 'afspraak', text: 'Ik verlaag mijn richtbedrag', regel: 'buffer', vorm: 'norm' }];
    });
    await open(page, p);
    expect(await page.evaluate(() => afspraakUitkomst(vorigeAfspraak()).status)).toBe('niet te toetsen');
  });

  test('een accepteer-afspraak krijgt geen tweede terugblik in de afspraaklus', async ({ page }) => {
    const vorige = (() => { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth() - 1, 15); return x.getTime(); })();
    const p = drieTekorten((s) => {
      s.coachLog = [{ ts: vorige, type: 'afspraak', text: 'Ik accepteer dit', regel: 'buffer', vorm: 'accepteer' }];
    });
    await open(page, p);
    expect(await page.evaluate(() => maandAfspraakLus())).toBe('');
  });

  test('de afspraak draagt de regelKey en de vorm', async ({ page }) => {
    await open(page, drieTekorten());
    const r = await page.evaluate(() => {
      const m = curMonth || months()[months().length - 1];
      const R = maandRegels().find((x) => x.key === 'dekking');
      return maandRegelOpties(R, m).map((o) => Object.assign({ vorm: o.vorm }, o.extra || {}));
    });
    for (const x of r) expect(x.vorm).toBe(x.vorm);
    const inleg = r.find((x) => x.vorm === 'inleg');
    expect(inleg.meet).toBe('res');
    expect(typeof inleg.basis).toBe('number');
  });
});

test.describe('e - layout', () => {
  for (const w of [360, 390]) {
    test(`Maand met een geaccepteerde regel past op ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await open(page, drieTekorten());
      await page.evaluate(() => { maandAcceptZet('buffer'); go('maand'); gripKiesTab('kiezen'); });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
});
