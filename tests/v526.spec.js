/* v526: Grip-tegels Budget, Lagen en Fundament (mockup "Grip KPI v3").
   Stand: tests/v526-stand.js op 27 nov 2026 (GECONSTRUEERD naar de vorm van het toestel: de back-up staat niet in de repo). Elke test heeft een
   sabotage in index.html die hem rood zet (gedraaid met tools/sabotage.py, plan in tests/wip/v526-sabotage.json).
   Test h vergelijkt met de vorige main (278655e, git show; tot de rebase op onderhoud 4 was dat 4ce6ffa), dus de spec draait in een checkout met die commit. */
const { execSync } = require('child_process');
const { test, expect } = require('./klok');
require('./grip-tegels').probe(test);   // v568: in de periode staan er geen ringen op Zien; de inhoud van de tegels in een probe
const S = require('./v526-stand');
const MAIN_HTML = (() => { try { return execSync('git show 278655e:index.html', { cwd: __dirname + '/..', maxBuffer: 64 << 20 }).toString(); } catch (_) { return null; } })();

const tegels = (page) => page.evaluate(() => { go('maand'); gripKiesTab('zien'); closeSheet(); const opZien = document.querySelectorAll('#s-maand [data-meter]').length; __tegels();
  const d = (k) => { const e = document.querySelector(`#gripMeters [data-meter="${k}"]`); return e ? { t: e.innerText.replace(/\s+/g, ' ').trim(), ring: e.querySelector('.gm-ring').innerText.trim(), v: e.querySelector('.gm-v').innerText.trim(), s: e.querySelector('.gm-s').innerText.trim() } : null; };
  return { opZien, budget: d('budget'), marge: d('marge'), lagen: d('lagen'), fundament: d('fundament'), doelen: d('doelen'), beleggen: d('beleggen'), n: document.querySelectorAll('#gripMeters [data-meter]').length }; });

test.describe('v526', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });

  test('a: Lagen 2/3, groot EUR 36, "Reserveren niet gestort"; Groeien "nog niet" is geen tekort', async ({ page }) => {
    await S.boot(page, '2026-11-27');
    const r = await tegels(page);
    expect(r.opZien, 'v568: in de periode geen ringen op Zien').toBe(0);
    expect(r.n).toBe(3);
    expect(r.doelen).toBe(null); expect(r.beleggen).toBe(null);   // Doelen en Beleggen zijn vervangen
    /* v568: de tegel van v541 is weg; buiten de periode is de eerste tegel Budget */
    expect(r.marge).toBe(null); expect(r.budget).not.toBe(null);
    /* v537: Lagen is Reserveren, Doelen en Groeien: 1 van 3 op plan (Doelen), groot de laag die het meest achter ligt (Reserveren, niet
       gestort); Groeien "nog niet" is geen achterstand en gaat na Reserveren */
    expect(r.lagen.ring).toBe('1/3');
    expect(r.lagen.v).toBe('€36');
    expect(r.lagen.s).toBe('Reserveren achter · 1/3 op plan');
    const T = await page.evaluate(() => lagenTegelData().lagen.map((l) => [l.k, l.stand]));
    expect(T).toEqual([['beschermen', 'gehaald'], ['doelen', 'gehaald'], ['reserveren', 'tekort'], ['groeien', 'nognie']]);
    /* invoer: Groeien heeft een plan (EUR 300) en er is niets gestort; zonder de moment-regel was het een tekort van EUR 300 */
    const g = await page.evaluate(() => { const l = lagenGestort().lagen.find((x) => x.k === 'groeien'); return [l.plan, l.gestort]; });
    expect(g).toEqual([300, 0]);
    /* na het moment (de laatste dag van de periode plus de werkdagen) is "nog niet" wel een tekort */
    await S.boot(page, '2026-12-23');
    const na = await page.evaluate(() => { const GM = lagenGroeienMoment(lagenPeriode()); return { moment: GM.moment, vd: vandaagYMD(), st: lagenTegelData().lagen.find((l) => l.k === 'groeien').stand }; });
    expect(na.vd >= na.moment).toBe(true); expect(na.st).toBe('tekort');
  });

  test('b: de sheet Lagen toont per laag plan en gestort uit lagenGestort(), een keer (onderhoud5: blok 2 staat niet meer op Plan)', async ({ page }) => {
    await S.boot(page, '2026-11-27');
    const r = await page.evaluate(() => {
      go('vooruit'); renderVooruit(); const opPlan = !!document.querySelector('#s-vooruit [data-gestortlaag], #s-vooruit #planGestort');
      const plan = lagenGestort().lagen.map((l) => [l.k, Math.round(+l.plan), Math.round(+l.gestort)]);
      go('maand'); openGripLagen();
      const grip = [...document.querySelectorAll('#gripLagenSheet [data-lagenrij]')].map((e) => [e.dataset.lagenrij, Math.round(+e.dataset.plan), Math.round(+e.dataset.gestort)]);
      const link = !!document.querySelector('#gripLagenSheet [data-lagennaarplan]'), waarom = document.querySelectorAll('#gripLagenSheet [data-waaromrij]').length;
      const tabellen = document.querySelectorAll('#gripLagenSheet [data-gestortlaag]').length;
      closeSheet(); return { plan, grip, link, waarom, opPlan, tabellen };
    });
    expect(r.plan.length).toBe(4);   // Plan houdt vier lagen
    expect(r.grip).toEqual(['reserveren', 'doelen', 'groeien'].map((k) => r.plan.find((x) => x[0] === k)));   // v537: het Lagen-sheet drie, zonder Beschermen
    expect(r.opPlan).toBe(false); expect(r.tabellen).toBe(0);   // een tabel per laag, niet ook die van blok 2
    expect(r.link).toBe(true);   // de link naar de stand op Plan blijft; de waarom-uitleg staat sinds onderhoud5 in dit sheet (alleen met een salarissplitsing)
  });

  /* v537: TOT v537 droeg Fundament de voorwaarde "reserveringen gedekt" (met een inleg die pas telt als hij gestort is of zijn moment nog
     komt). Reserveringen zijn sinds v537 geen voorwaarde van het fundament meer: ze staan bij Reserveren in Lagen, met de pot en wat ze per
     periode nodig hebben. Plan leest de dekkingstoets nog (fundamentReserveringen, het oordeel van de laag Reserveren). */
  test('c (v537): Fundament draagt geen reserveringen; de pot staat bij Reserveren in Lagen', async ({ page }) => {
    await S.boot(page, '2026-11-27');
    const a = await page.evaluate(() => { const F = fundamentData(); openGripFundament(); const dek = !!document.querySelector('#gripFundamentSheet [data-fundamentvw="dekking"]'); closeSheet();
      openGripLagen(); const pot = document.querySelector('#gripLagenSheet [data-lagenrij="reserveren"] [data-lagenpot]'); const out = { keys: F.vw.map((v) => v.key), dek, pot: pot ? +pot.dataset.lagenpot : null, FR: fundamentReserveringen().gehaald, saldo: resSaldo() }; closeSheet(); return out; });
    expect(a.keys).toEqual(['buffer']);
    expect(a.dek).toBe(false);
    expect(a.pot).toBe(a.saldo); expect(a.pot).toBe(0);
    expect(a.FR, 'Plan leest de dekkingstoets nog').toBe(false);
  });

  test('d: een doel is geen voorwaarde, en staat niet (ook niet als "telt niet mee") in Fundament (v537)', async ({ page }) => {
    await S.boot(page, '2026-11-27');   // Inrichting vol (3.000 van 3.000)
    const vol = await page.evaluate(() => { const F = fundamentData(); openGripFundament(); const g = document.querySelectorAll('#gripFundamentSheet [data-fundamentgeen]').length, t = document.getElementById('gripFundamentSheet').innerText; closeSheet();
      return { keys: F.vw.map((v) => v.key), n: F.n, geen: g, t, oud: beleggenKlaar(maandRegels()).voorwaarden.map((v) => v.key) }; });
    expect(vol.keys).toEqual(['buffer']);
    expect(vol.n).toBe(1);
    expect(vol.geen).toBe(0); expect(vol.t).not.toContain('telt niet mee');
    expect(vol.oud).toContain('doel');   // invoer: beleggenKlaar (buiten Grip ongewijzigd) noemt het doel nog wel
    expect(await page.evaluate(() => belegVoorwaardenNietGehaald().map((v) => v.key).includes('doel'))).toBe(false);
  });

  test('e: Fundament groot = het tekort tot je norm, de ring "x van norm"; met een opbouwpad tegen de ondergrens van nu', async ({ page }) => {
    await S.boot(page, '2026-11-27', { nf: 1000 });
    const r = await page.evaluate(() => { const B = fundamentBufferNorm();
      go('maand'); gripKiesTab('zien'); __tegels(); const e = document.querySelector('#gripMeters [data-meter="fundament"]');
      return { B, groot: +e.querySelector('[data-fundamentgroot]').dataset.fundamentgroot, sub: e.querySelector('[data-fundamentsub]').innerText, ring: e.querySelector('.gm-ring').innerText.trim() }; });
    expect(r.B.gehaald).toBe(false);
    expect(r.groot).toBe(r.B.nodig - r.B.teller);
    expect(r.ring).toBe(`${String(r.B.maanden).replace('.', ',')} van ${r.B.norm}`);
    expect(r.sub).toBe(r.B.vol ? 'vol ' + r.B.vol : 'tot je norm');
    /* met een opbouwpad (van 1 naar 2 maanden per kwartaal, gestart deze maand): het tekort tegen de ondergrens van nu (1 maand) */
    const p = await page.evaluate(() => { SET.bufferPad = { modus: 'kwartaal', van: 1, start: thisYM() }; save(); try { runMemoVergeten(); } catch (_) {}
      const b = fundamentData().vw.find((v) => v.key === 'buffer'); let ess = 0; try { ess = noodfondsModel().essCrisis; } catch (_) {} return { norm: b.norm, pad: b.pad, bedrag: b.bedrag, nodig: b.nodig, ess: Math.round(ess), teller: b.teller }; });
    expect(p.norm).toBe(1); expect(p.pad).toBe(true);
    expect(p.nodig).toBe(p.ess);
    expect(p.bedrag).toBe(Math.max(p.nodig - p.teller, 0));
  });

  test('f: de keuzes staan in de sheets en bij Kiezen, niets voorgekozen, een keer per periode, geen dubbele vraag', async ({ page }) => {
    await S.boot(page, '2026-11-27');
    /* v537: reserveringen zijn geen voorwaarde van het fundament meer, dus de keuze per belegging (bewust doorlaten / zelf stilzetten) komt
       hier van een buffer onder een norm van 10 maanden */
    await page.evaluate(() => { SET.bufferNorm = 10; save(); try { runMemoVergeten(); } catch (_) {} });
    const r = await page.evaluate(() => {
      const kies = () => gripCyclus().kiesAlle.filter((x) => gripCyclus().plek[x.id] === 'kiezen').map((x) => x.id);
      const k0 = kies(), C0 = gripCyclus(), alle0 = [C0.kiesAlle.filter((x) => x.id === 'lagen:res').length, C0.plek['lagen:res'], C0.gegevens.some((x) => x.id === 'lagen:res')];
      openGripLagen(); const lk = [...document.querySelectorAll('#gripLagenSheet [data-lagenkeuze]')].map((b) => ({ k: b.dataset.lagenkeuze, st: getComputedStyle(b).borderColor, aan: b.getAttribute('aria-pressed') || b.dataset.aan || '' }));
      closeSheet(); openGripFundament(); const fk = [...document.querySelectorAll('#gripFundamentSheet [data-fundamentkeuze]')].map((b) => ({ k: b.dataset.fundamentkeuze, a: b.dataset.asset, st: getComputedStyle(b).borderColor, aan: b.getAttribute('aria-pressed') || b.dataset.aan || '' }));
      closeSheet(); openGripLagen(); const open = [...document.querySelectorAll('#gripLagenSheet [data-lagengroeien]')].map((e) => e.dataset.lagengroeien);   // v537: de inleg per belegging staat onder Groeien in Lagen
      closeSheet();
      lagenResKies('zelf'); const k1 = kies(); openGripLagen(); const gek = (document.querySelector('[data-lagengekozen]') || {}).dataset; const nog = document.querySelectorAll('[data-lagenkeuze]').length; closeSheet();
      fundamentKies('saxo', 'door'); const k2 = kies();
      return { k0, alle0, lk, fk, open, k1, gek: gek ? gek.lagengekozen : null, nog, k2, saved: (SET.lagenKeuze || {})[lagenPeriode().perStart] };
    });
    /* v535b (punt 1): de keuze over Reserveren staat in het Lagen-sheet (lk hieronder), niet op Kiezen en niet op Zien */
    expect(r.k0.filter((x) => x === 'lagen:res').length).toBe(0);
    expect(r.alle0).toEqual([1, 'weg', false]);
    expect(r.k0.filter((x) => x === 'fundament:saxo').length).toBe(0);   // v535 (deel 3): Beleggen vóór fundament staat in het Fundament-sheet (fk hieronder), niet op Kiezen
    expect(r.lk.map((x) => x.k)).toEqual(['zelf', 'volgende', 'overslaan']);
    expect(new Set(r.lk.map((x) => x.st)).size).toBe(1);   // geen knop anders gekleurd: niets voorgekozen
    expect(r.lk.every((x) => !x.aan)).toBe(true);
    expect(r.fk.map((x) => [x.k, x.a])).toEqual([['door', 'saxo'], ['pauze', 'saxo']]);   // alleen Saxo: daarvoor gelden de voorwaarden
    expect(new Set(r.fk.map((x) => x.st)).size).toBe(1);
    expect(r.open).toContain('jelani');   // v537: Peaks Jelani staat in de Groeien-lijst (de vraag of de voorwaarden gelden is een gegevensvraag)
    expect(r.k1).not.toContain('lagen:res');   // gekozen: weg bij Kiezen
    expect(r.gek).toBe('zelf'); expect(r.nog).toBe(0);
    expect(r.saved.res.keuze).toBe('zelf');
    expect(r.k2).not.toContain('fundament:saxo');
    /* een keer per periode: na de keuze komt hij in dezelfde periode niet terug, wel in de volgende */
    const vlg = await page.evaluate(() => { const ps = lagenPeriode().perStart; SET.lagenKeuze = { '2026-10-24': SET.lagenKeuze[ps] }; save(); try { runMemoVergeten(); } catch (_) {} return gripCyclus().kiesAlle.map((x) => x.id).includes('lagen:res'); });
    expect(vlg).toBe(true);
    /* geen dubbele vraag: gaat de surplus-vraag van v524 (lagenOverVraag) al over Reserveren, dan geen tweede; en een belegging met een
       keuze uit belegVragen (beleg:<id>) krijgt geen fundament-keuze ernaast */
    const dub = await page.evaluate(() => { const o = lagenOverVraag; window.lagenOverVraag = () => ({ bedrag: 36, naar: 'reserveren' }); delete SET.lagenKeuze; save();
      const k = gripCyclus().kies.map((x) => x.id); window.lagenOverVraag = o; return k; });
    expect(dub).not.toContain('lagen:res');
    /* geboekte inleg naar Saxo deze maand: Kiezen heeft dan al de vraag uit belegVragen (het patroon "Beleggen vóór fundament"), dus geen
       tweede fundament-keuze voor dezelfde belegging */
    await S.boot(page, '2026-11-27');
    const bel = await page.evaluate(() => { SET.bufferNorm = 10;   // v537: de buffer is de voorwaarde die faalt
      const t = { id: 'v526saxo', date: '2026-11-26', amount: -100, acc: [...OWN][0], name: 'Saxo Bank', desc: 'SAXO BANK INLEG', typ: '', ref: '', src: 'csv', accName: '', refNums: [] };
      categorize(t); TX.push(t); OVR[t.id] = 'sparen'; save(); zetBezitKoppel(t.id, 'saxo'); save(); try { runMemoVergeten(); } catch (_) {}
      const k = gripCyclus().kies.map((x) => x.id); const f = document.createElement('div'); f.innerHTML = fundamentBeleggenRegel(); return { bv: belegVragen().map((v) => v.asset.id), saxo: k.filter((x) => /saxo|beleggen/.test(x)), fund: f.innerText }; });
    expect(bel.bv).toEqual(['saxo']);   // invoer: belegVragen ziet de inleg
    /* het patroon "Beleggen vóór fundament" en zijn keuze per belegging stonden er al (v388/v428); er komt geen derde bij */
    /* v535 (deel 3): Beleggen vóór fundament staat in het Fundament-sheet; op Kiezen staat er voor Saxo niets meer, in het sheet een regel */
    expect(bel.saxo).toEqual([]);
    expect(bel.fund).toMatch(/\S/);
  });

  test('g: de twee regels onder de tegels zijn weg', async ({ page }) => {
    /* v542 (migratie): de tekstcontrole laat de budgetbalk weg; zijn chip "budget niet gebruikt" is gevraagd en is niet de oude regel onder de tegels */
    await S.boot(page, '2026-11-27');
    const r = await page.evaluate(() => { go('maand'); gripKiesTab('zien'); const m = document.getElementById('s-maand');
      let TR = []; try { TR = gripMeterBudget().TR || []; } catch (_) {}
      return { niet: m.querySelectorAll('[data-nietgebruikt]').length, nu: m.querySelectorAll('[data-meternuverwacht]').length, doelenTekst: /Doelen: opzij|niet gebruikt/.test((() => { const c = m.cloneNode(true); for (const e of c.querySelectorAll('#gripBudgetBalk')) e.remove(); return c.innerText; })()), tr: TR.length,
        fn: typeof gripNietGebruiktRegel + typeof gripDoelenNuTekst }; });
    expect(r.niet).toBe(0); expect(r.nu).toBe(0); expect(r.doelenTekst).toBe(false);
    expect(r.fn).toBe('undefinedundefined');   // de twee functies zijn weg (geen lezer meer)
    expect(r.tr).toBeGreaterThan(0);   // invoer: er IS een te ruim potje, de oude regel zou er staan
    /* de te ruime potjes blijven bereikbaar: de sheet van de Budget-meter (via Begrijpen) draagt ze met de ingang naar openTeRuim */
    const rij = await page.evaluate(() => { openGripMeter('budget'); const e = document.querySelectorAll('#gripMeterSheet [data-meterruim]').length; closeSheet(); return e; });
    expect(rij).toBeGreaterThan(0);
  });

  test('h: elk bedrag buiten Grip is gelijk aan de vorige main (278655e) op dezelfde stand', async ({ browser }) => {
    test.skip(!MAIN_HTML, '278655e niet beschikbaar');
    test.setTimeout(180000);
    const lees = async (html) => {
      const page = await browser.newPage(); await page.setViewportSize({ width: 390, height: 844 });
      if (html) await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
      const out = {};
      for (const [dag, o] of [['2026-11-25', {}], ['2026-11-27', {}], ['2026-11-27b', { nf: 1000, besteden: true, iwGespaard: 1000 }]]) {
        await S.boot(page, dag.slice(0, 10), o);
        out[dag] = await page.evaluate(() => {
          const re = /-?€\s?[\d.]+(?:,\d{2})?/g;
          const lees = (id) => (document.getElementById(id).innerText.match(re) || []);
          const u = {}; go('dash'); renderDash(); { const dash = document.getElementById('s-dash').cloneNode(true); dash.querySelectorAll('.homelist,[data-saldolegenda],#homeVragen').forEach((e) => e.remove()); u.home = (dash.innerText.match(re) || []); }   // v528: de recent-lijst (3 → tot 7 rijen) is bewust veranderd, de saldo-kant niet
          go('ins'); renderIns(); u.ins = lees('s-ins');
          go('vooruit'); renderVooruit(); u.doelTerug = [...document.querySelectorAll('#s-vooruit [data-doelterug]')].map((e) => e.innerText); u.resFlag = [...document.querySelectorAll('#s-vooruit [data-reserverenflag]')].map((e) => e.innerText);
          /* onderhoud5: blok 2 (Naar je lagen, Waarom, Verschuivingen, Bijsturen) staat niet meer op Plan (punt 8), het label bij Reserveren alleen bij een afwijking (punt 7) en "vol" alleen als het geld het doel haalt (punt 4); die gaan buiten de vergelijking van de stand en komen apart terug */
          /* v534: slotregel, niet gedekt en besteed uit een doel zijn nieuw en staan in v534.spec */ /* v540b: spaarVrijLine (.spaar-vrij) is van het scherm; vrij geld staat in de regel van v540 */ /* v557: de laag Reserveren op Plan noemt zijn posten niet meer (EUR 159 en EUR 123 in de opsomming) maar draagt het oordeel over je betalingen (data-liqmelding); beide staan in v557.spec */ for (const e of document.querySelectorAll('#s-vooruit [data-laag="reserveren"] [data-laagsub], #s-vooruit [data-liqmelding], #s-vooruit [data-spaarslot], #s-vooruit [data-spaarvrij], #s-vooruit [data-spaarnietsluit], #s-vooruit .spaar-vrij, #s-vooruit [data-nietgedekt], #s-vooruit [data-lagenbesteed], #s-vooruit [data-doelterug], #s-vooruit [data-reserverenflag], #s-vooruit [data-lagenkpi], #s-vooruit #planGestort, #s-vooruit #planWaarom, #s-vooruit [data-verschuivingenlink], #s-vooruit [data-gestortbijsturen], #s-vooruit [data-laag="doelen"] .row > span[style*="margin-left"], #s-vooruit [data-laag="doelen"] .lr, #s-vooruit .ldet, #s-vooruit .laag .ls, #s-vooruit .laag .lv, #s-vooruit [data-laag="doelen"] .lb')) e.remove(); u.plan = lees('s-vooruit');   /* v530: de KPI-regels per laag (data-lagenkpi) zijn nieuw en vergelijken niet mee (geen bedrag verandert); v530b (fix 3): de Doelen-kop toont sindsdien "€vrij vrij van €gespaard" i.p.v. "€geld / €doelbedrag" (DEEL 2: vrij = gespaard − besteed − toegezegd). Het hele Doelen-waardevak valt buiten de vergelijking; de laag-geld-waarde is daarmee niet meer de kop. Fix 2 (Beschermen-subregel → alleen "Noodfonds") raakt deze €-vergelijking niet (de subregel draagt geen bedrag). */   /* onderhoud5 (punt 4): een doel dat niet vol is zegt sindsdien wat er staat en wat nog terug moet in plaats van "vol"; die tekst gaat buiten de vergelijking en komt apart terug (u.doelTerug) */ go('vermogen'); renderVermogen(); u.verm = lees('s-vermogen');
          const P = rekVoorstel(), G = lagenGestort(), D = dekking(12);
          u.f = { safe: safeToSpend().safe, P: P.ok ? [P.opzij, P.reserveringen, P.rek.map((r) => [r.acc, Math.round(r.laten)])] : null, G: G ? G.lagen.map((l) => [l.k, l.plan, l.gestort]) : null,
            D: [D.gedektTot, D.gat && D.gat.tekort, D.nodigPerMaand], RP: (() => { const R = resSheetPeriode(); return [R.per, R.gestort, R.komt, R.telt]; })(), nw: netWorth() };
          return u; });
      }
      await page.close(); return out;
    };
    const oud = await lees(MAIN_HTML), nu = await lees(null);
    /* v527: Inzichten (drie tegels in de periode) en Grip (de vooruitblik kent de vaste lasten die nog komen, de stand op het einde van de periode,
       de Budget-tegel boven elke tab) veranderen bewust; die worden afgedrukt en niet vergeleken. Home, Plan en Vermogen blijven gelijk. */
    for (const dag of Object.keys(oud)) if (JSON.stringify(nu[dag].ins) !== JSON.stringify(oud[dag].ins)) console.log('v527', dag, 'ins', JSON.stringify({ oud: oud[dag].ins, nu: nu[dag].ins }));
    for (const dag of Object.keys(oud)) for (const k of Object.keys(oud[dag])) if (k === 'plan') { /* v567: dicht draagt Plan alleen de kop en een bedrag per laag; er komt geen bedrag bij en er verandert er geen */ let i = 0; for (const x of oud[dag].plan) if (x === nu[dag].plan[i]) i++; expect([nu[dag].plan.length > 3, i], `${dag} plan ${nu[dag].plan} tegen ${oud[dag].plan}`).toEqual([true, nu[dag].plan.length]); } else if (k !== 'doelTerug' && k !== 'resFlag' && k !== 'ins') expect(JSON.stringify(nu[dag][k]), `${dag} ${k}`).toBe(JSON.stringify(oud[dag][k]));
    for (const dag of Object.keys(oud)) expect(oud[dag].doelTerug, dag).toEqual([]);   // op 278655e bestaat de regel niet
    console.log('onderhoud5 doelTerug/resFlag', JSON.stringify(Object.fromEntries(Object.keys(nu).map((d) => [d, { nu: [nu[d].doelTerug, nu[d].resFlag], oud: oud[d].resFlag }]))));
  });

  test('i: "vanaf de volgende periode" zet het bedrag in de verdeling van de volgende periode (openPeriodeStart)', async ({ page }) => {
    await S.boot(page, '2026-11-27');
    const Y = await page.evaluate(() => { lagenResKies('volgende'); const r = SET.lagenKeuze[lagenPeriode().perStart].res; return { Y: r.Y, vs: r.volgendStart, sv: SET.salVerdeling.reserveringen }; });
    expect(Y.Y).toBeGreaterThan(0); expect(Y.vs).toBe('2026-12-24');
    expect(Y.sv).toBe(36);   // de keuze verandert de afspraak van deze periode niet
    expect(await page.evaluate((s) => lagenResVolgende(s), '2026-11-24')).toBe(null);   // niet in deze periode
    expect(await page.evaluate((s) => lagenResVolgende(s), '2026-12-24')).toBe(Y.Y);
    expect(await page.evaluate((s) => lagenResVolgende(s), '2027-01-24')).toBe(null);   // alleen de periode direct erna
  });
});
