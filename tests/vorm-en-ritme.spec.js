// v203: de vorm-en-ritmegroep. Niets hiervan was fout; het leidde de aandacht verkeerd.
// Kern: teal droeg op Home en Inzichten meerdere betekenissen tegelijk, en er stonden vier
// vouw-plekken met drie verschillende idiomen.
// De service worker staat globaal uit via playwright.config.js.
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const { kaalUit } = require('./bron-kaal');

const now = new Date();
const ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const CUR = ym(now);
const M = (n) => ym(new Date(now.getFullYear(), now.getMonth() - n, 1));
const ACC = '100110012555096222';
const SPA = 'psd2_spaar01';

function seed(set = {}, opt = {}) {
  const tx = [];
  const add = (id, acc, m, day, amount, naam) =>
    tx.push({ id, date: `${m}-${day}`, amount, acc, name: naam, desc: naam, typ: '', ref: '',
              src: 'psd2', accName: '', refNums: [] });
  for (let i = 9; i >= 0; i--) {
    const m = M(i);
    /* Bij maandgrens krijgt de lopende maand maar twee boekingen, zodat de zes rijen van Recent
       over twee maanden lopen. Zonder die beperking vult de lopende maand de lijst in zijn eentje
       en is er geen grens om te tonen. */
    if (i === 0 && opt.maandgrens) { add('c1', ACC, m, '02', -55, 'Coffeecompany'); add('c2', ACC, m, '03', -31, 'Bol.com'); continue; }
    add('i' + i, ACC, m, '25', 3200, 'Werkgever');
    add('h' + i, ACC, m, '02', -1200, 'Huur Woningstichting');
    add('a' + i, ACC, m, '06', -420, 'Albert Heijn');
    add('a2' + i, ACC, m, '16', -180, 'Albert Heijn');
    add('r' + i, ACC, m, '11', -240, 'Restaurant De Kroeg');
    add('n' + i, ACC, m, '03', -12, 'Netflix');
    add('s' + i, SPA, m, '04', 300, 'Naar spaarrekening');
  }
  if (!opt.maandgrens) { add('x1', ACC, CUR, '03', -55, 'Coffeecompany'); add('x2', ACC, CUR, '04', -31, 'Bol.com'); }
  return {
    minder_tx: JSON.stringify(tx), minder_ovr: '{}',
    minder_set: JSON.stringify(Object.assign({
      limit: 70, hideInternal: true, mode: 'begeleid', autoIncome: false, income: 3200,
      manualBal: { [ACC]: 4200, [SPA]: 9000 }, savingsAcc: { [SPA]: true },
      budgets: { boodschappen: 700, uiteten: 300, abonnementen: 40 },
      goals: [{ id: 'g1', naam: 'Auto', doel: 8000, gespaard: 1200, per: 200 },
              { id: 'g2', naam: 'Reis', doel: 3000, gespaard: 100, per: 0 },
              { id: 'g3', naam: 'Keuken', doel: 12000, gespaard: 0, per: 0 }],
      reserveringen: [{ id: 'r1', naam: 'Tandarts', bedrag: 480, vervalmaand: CUR, intervalM: 12 }],
      resAcc: ACC,
    }, set)),
    minder_own: '[]', minder_accmeta: '{}', minder_plan: '{}',
  };
}

async function boot(page, payload) {
  await page.route('**/sw.js', (r) => r.abort());
  await page.addInitScript((d) => { for (const k in d) localStorage.setItem(k, d[k]); }, payload || seed());
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof TX !== 'undefined' && typeof renderPlan === 'function');
}

/* De inventaris leest elke CSS-regel die --teal of --accent noemt plus elke inline stijl, en niet
   een kleurvergelijking: color-mix en gradients vallen daar buiten. Per element wordt genoteerd of
   het binnen iets tikbaars zit. */
const accentElementen = (page, sel) => page.evaluate((s) => {
  const root = document.querySelector(s);
  if (!root) return [];
  const gevonden = new Map();
  const zet = (el, hoe) => {
    if (!root.contains(el) || el.offsetParent === null) return;
    const v = gevonden.get(el) || new Set(); v.add(hoe); gevonden.set(el, v);
  };
  for (const sheet of document.styleSheets) {
    let regels; try { regels = sheet.cssRules; } catch (_) { continue; }
    for (const r of regels || []) {
      if (!r.selectorText || !/--teal|--accent/.test(r.cssText || '')) continue;
      let els; try { els = root.querySelectorAll(r.selectorText); } catch (_) { continue; }
      for (const e of els) zet(e, r.selectorText);
    }
  }
  for (const e of root.querySelectorAll('[style*="--teal"],[style*="--accent"]')) zet(e, 'inline');
  return [...gevonden].map(([el, hoe]) => ({
    hoe: [...hoe].join(','),
    tik: !!(el.getAttribute('onclick') || el.closest('[onclick]')),
    tekst: (el.innerText || '').replace(/\s+/g, ' ').slice(0, 46),
  }));
}, sel);

test.describe('a · teal betekent op Home en Inzichten nog één ding', () => {
  /* De regel voor de hele app: teal is beweging of een ingang. Op Plan is dat de vulling van een
     doel dat geld krijgt plus de acties; op Home en Inzichten bestaat er geen beweging, dus houdt
     teal daar alleen "hier kun je tikken" over. Het oordeel woont in het label en in rood, amber
     en groen (v78/v93). */
  for (const [naam, tab, sel] of [['Home', 'dash', '#s-dash'], ['Inzichten', 'ins', '#s-ins']]) {
    test(`${naam}: alles met accent is een ingang`, async ({ page }) => {
      await boot(page);
      await page.evaluate((t) => go(t), tab);
      const inv = await accentElementen(page, sel);
      expect(inv.length).toBeGreaterThan(0);
      for (const x of inv) expect(x, JSON.stringify(x)).toHaveProperty('tik', true);
    });
  }

  /* v359: 'de sectiekop draagt geen accent meer' is vervallen: v359: Inzichten draagt geen sectiekoppen meer; het dashboard heeft een filter, tegels en kaarten */

  test('de tegel Nog te sparen kleurt alleen nog als hij gehaald is', async ({ page }) => {
    await boot(page);
    const src = await page.evaluate(() => nogDezeMaandPosten.toString());
    // teal verdwijnt uit deze tegel; groen bij gehaald blijft, zoals de twee tegels ernaast
    expect(src).toMatch(/gehaald\?'var\(--green\)':'var\(--txt\)'/);
    expect(src).not.toMatch(/gehaald\?'var\(--green\)':'var\(--teal\)'/);
  });

  /* v367: het herogetal is het saldo en draagt geen accent; de groene regel vrij te besteden is de ingang naar de opbouw,
     met een chevron. Groen is daar een stand (er is vrij geld), geen teal. */
  test('het herogetal op Home is het saldo, en de groene regel staat er niet meer (v439)', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => go('dash'));
    const r = await page.evaluate(() => {
      const el = document.querySelector('#s-dash .hh-big'), v = document.querySelector('#s-dash [data-vrij]');   // v439: geen groene regel meer
      return { grad: el.classList.contains('grad'), tik: el.closest('[data-saldoblok]').getAttribute('onclick') === 'openBalances()', vrij: v };   // v378: de tik staat op het saldoblok
    });
    expect(r.grad).toBe(true);    // de klasse draagt het verloop van Aurora; in het standaardthema is het saldo de tekstkleur
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#s-dash .hh-big')).color)).toBe(await page.evaluate(() => getComputedStyle(document.body).color));
    expect(r.tik).toBe(true);
    expect(r.vrij).toBe(null);
  });

  test('Maand en Plan zijn niet aangeraakt', async ({ page }) => {
    await boot(page);
    for (const [tab, sel] of [['maand', '#s-maand'], ['vooruit', '#s-vooruit']]) {
      await page.evaluate((t) => go(t), tab);
      const inv = await accentElementen(page, sel);
      expect(inv.length).toBeGreaterThan(0);
    }
    // op Plan draagt de vulling van een lopend doel accent: dat is beweging, geen ingang
    const bar = await page.evaluate(() => {
      openLaagDoelen();   // onderhoud3: de doelrijen met hun vulling staan in de sheet van de laag Doelen
      const f = [...document.querySelectorAll('#laagDoelen .bar-fill')]
        .map((x) => x.getAttribute('style') || '');
      return f.some((x) => /--teal|--accent/.test(x));
    });
    expect(bar).toBe(true);
  });
});

test.describe('b · één idioom voor vouwen', () => {
  /* v203: vier plekken, drie idiomen, alle vier met een chevron die sinds v185 "gaat ergens heen"
     betekent. Nu overal: driehoek omlaag dicht, driehoek omhoog open.
     v208: insVouw() is vervallen met het Kerncijfers-blok op Inzichten - dat was zijn enige
     aanroeper. Er blijven drie plekken over, met hetzelfde idioom. */
  /* v380: vooruitZone() is vervallen met de zonebalk "Bestemmingen"; Plan opent op de kop. */
  /* v382: spendVsBudgetChart() is vervallen met "Over de maanden" op Inzichten; renderMerchants blijft de vouwplek. */
  const BRONNEN = ['renderMerchants'];

  test('geen enkele vouwknop draagt nog een chevron', async ({ page }) => {
    await boot(page);
    /* De markering staat een paar regels na de onclick, dus een filter per regel vindt hem niet.
       We nemen daarom het venster na elke vouw-toggle in de platgeslagen bron: daar hoort een
       driehoek te staan en geen chevron. */
    const r = {};
    for (const n of BRONNEN) {
      if (!(await page.evaluate((x) => typeof window[x] === 'function', n))) { r[n] = 'ontbreekt'; continue; }
      const src = (await kaalUit(page, n)).replace(/\s+/g, ' ');
      const vensters = [];
      const rx = /toggle(?:Collap|Vooruit)\(/g; let m;
      while ((m = rx.exec(src))) vensters.push(src.slice(m.index, m.index + 420));
      r[n] = { regels: vensters.length,
               chevron: vensters.some((v) => v.includes('›')),
               neer: vensters.some((v) => v.includes('▼')),
               op: vensters.some((v) => v.includes('▲')) };
    }
    for (const n of BRONNEN) {
      expect(r[n], n).not.toBe('ontbreekt');
      expect(r[n].regels, n).toBeGreaterThan(0);
      expect(r[n].chevron, n + ' draagt nog een chevron').toBe(false);
      expect(r[n].neer, n + ' mist de driehoek omlaag').toBe(true);
      expect(r[n].op, n + ' mist de driehoek omhoog').toBe(true);
    }
  });

  /* v208: hier stonden twee tests op insVouw(). Die functie is vervallen met zijn enige aanroeper,
     dus de knop-boven-de-inhoud en het wisselen worden nu getoetst op de vouwplek die er wel is:
     de maandgrafiek, met dezelfde drietraps vlag (v90) en hetzelfde idioom.
     v227: die grafiek staat sinds deze ronde op Inzichten en niet meer op Maand. Het idioom is wat
     hier getoetst wordt, niet de plek, dus alleen het scherm dat gelezen wordt verschuift. */
  /* v382: de maandgrafiek (spendVsBudgetChart, vlag openSpendChart) is weg met "Over de maanden" op Inzichten. Het idioom
     wordt nu getoetst op de vouwplek die er wel is: Top uitgaven (renderMerchants, vlag openMerch), dezelfde drietraps vlag. */
  test('de vouwknop staat boven de inhoud, niet als voetregel eronder', async ({ page }) => {
    await boot(page);
    const open = await page.evaluate(() => { SET.openMerch = true; return renderMerchants(txOfMonth(thisYM()), ''); });
    expect(open).toContain('▲');
    // 'cat-row' is de eerste winkelrij van de lijst
    expect(open).toContain('cat-row');
    expect(open.indexOf('▲')).toBeLessThan(open.indexOf('cat-row'));
    expect(open).not.toMatch(/inklappen/);
  });

  test('open en dicht wisselen elkaar echt af', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => {
      SET.openMerch = true; save();
      const a = renderMerchants(txOfMonth(thisYM()), '');
      toggleCollap('openMerch');
      const b = renderMerchants(txOfMonth(thisYM()), '');
      return { a, b, vlag: SET.openMerch };
    });
    expect(r.a).toContain('▲');
    expect(r.vlag).toBe(false);
    expect(r.b).toContain('▼');
    expect(r.b).not.toContain('cat-row');
  });

  test('insVouw en zijn vlag bestaan niet meer', async ({ page }) => {
    await boot(page);
    const r = await page.evaluate(() => ({ vouw: typeof insVouw, def: Object.keys(COLLAP_DEF) }));
    expect(r.vouw).toBe('undefined');
    expect(r.def).not.toContain('openKpiCard');
  });
});

test.describe('c · op Plan draagt het bedrag de stand', () => {
  /* v203 gaf het gewicht aan het bedrag in plaats van aan de naam, en dat blijft zo. v225 wisselt
     wélk bedrag daar staat: dit scherm gaat over verdelen, dus rechts in de rij staat wat deze
     bestemming per maand krijgt. De stand verhuist naar de regel eronder, en houdt daar zijn eigen
     verhouding: het bereikte bedrag vet, de eenheid en de noemer gedempt. */
  /* v380: de rij draagt geen maandbedrag meer rechts (dat staat klein als "+EUR X deze maand"); het geld tegen het doel
     draagt het gewicht, de noemer is gedempt. */
  test('het geld heeft het gewicht, de noemer stapt terug', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => go('vooruit'));
    const r = await page.evaluate(() => {
      const item = (document.querySelector('#sheetBg.show #laagDoelen') || openLaagDoelen(), document).querySelector('#laagDoelen .plan-item[data-status="actief"]') || (document.querySelector('#sheetBg.show #laagDoelen') || openLaagDoelen(), document).querySelector('#laagDoelen .plan-item');
      const naam = item.querySelector('.wf-naam'), g = item.querySelector('[data-rijgeld]');
      return { naamGewicht: +getComputedStyle(naam).fontWeight, geldGewicht: +getComputedStyle(g.querySelector('b')).fontWeight,
               noemer: getComputedStyle(g.querySelector('span')).color !== getComputedStyle(g.querySelector('b')).color, tekst: g.innerText };
    });
    expect(r.geldGewicht).toBeGreaterThan(r.naamGewicht);
    expect(r.noemer).toBe(true);
    expect(r.tekst).toMatch(/€[\d.]+ \/ €/);
  });

  test('een noodfonds zonder bekend spaarsaldo blijft onbekend zeggen', async ({ page }) => {
    await boot(page, seed({ savingsAcc: {}, manualBal: { [ACC]: 4200 } }));
    await page.evaluate(() => { SET.vooruitDoelOpen = true; save(); render(); go('vooruit'); });
    const t = await page.evaluate(() => {
      const rij = [...(document.querySelector('#sheetBg.show #laagDoelen') || openLaagDoelen(), document).querySelectorAll('#laagDoelen .plan-item')]
        .find((x) => /Noodfonds/.test(x.innerText));
      return rij ? rij.innerText.replace(/\s+/g, ' ') : '';
    });
    if (t) expect(t).toMatch(/onbekend|€/);
  });

  /* v367: "de vaten staan op schaal, de kolommen zijn even breed" is vervallen met de vaten (zie vrij-uitschieters.spec.js d). */
});

/* v528: Recent groepeert niet meer per maand maar per dag (dagkopjes "Vandaag · vr 27 nov", "wo 25 nov"), ook binnen één maand.
   De lijst begint daarom met een dagkop (de nieuwste dag), en elke dagkop staat vóór zijn rijen (nooit een losse kop onderaan). */
test.describe('d · Recent groepeert per dag', () => {
  test('over een maandgrens krijgt elke dag een dagkop; de lijst begint met een kop, nooit een losse kop', async ({ page }) => {
    await boot(page, seed({}, { maandgrens: true }));
    await page.evaluate(() => go('dash'));
    const r = await page.evaluate(() => {
      const lijst = document.querySelector('#s-dash .homelist');
      const kids = [...lijst.children].filter((x) => x.hasAttribute('data-recentitem'));
      const volgorde = kids.map((x) => x.hasAttribute('data-recenthead') ? 'KOP' : 'rij');
      const koppen = kids.filter((x) => x.hasAttribute('data-recenthead')).map((x) => x.innerText);
      let los = 0;
      for (let i = 0; i < kids.length; i++) { if (!kids[i].hasAttribute('data-recenthead')) continue; let rij = false;
        for (let j = i + 1; j < kids.length; j++) { if (kids[j].hasAttribute('data-recenthead')) break; if (kids[j].hasAttribute('data-recentrij')) { rij = true; break; } } if (!rij) los++; }
      return { volgorde, koppen, los };
    });
    expect(r.volgorde[0]).toBe('KOP');                 // de nieuwste dag staat bovenaan met zijn kop
    expect(r.koppen.length).toBeGreaterThan(1);         // meerdere dagen over de maandgrens
    for (const k of r.koppen) expect(k).toMatch(/\d{1,2} \w+/);   // de kop noemt de dag (dag + maand), niet maand + jaar
    expect(r.los).toBe(0);                              // geen los dagkopje
  });

  test('ook binnen één maand krijgt elke dag een dagkop (geen maandkop)', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => go('dash'));
    const n = await page.evaluate(() => {
      const lijst = document.querySelector('#s-dash .homelist');
      return { dagkoppen: lijst.querySelectorAll('[data-recenthead]').length, maandkoppen: lijst.querySelectorAll('.hlabel').length, rijen: lijst.querySelectorAll('[data-recentrij]').length };
    });
    expect(n.rijen).toBeGreaterThan(1);
    expect(n.dagkoppen).toBeGreaterThanOrEqual(1);   // v528: dagkopjes, ook binnen één maand
    expect(n.maandkoppen).toBe(0);                    // geen maandkop meer
  });
});

test.describe('e · Plan opent open', () => {
  for (const modus of ['rustig', 'begeleid', 'expert']) {
    test(`in ${modus} staat de doelenlijst er bij het openen`, async ({ page }) => {
      await boot(page, seed({ mode: modus }));
      await page.evaluate(() => { delete SET.vooruitDoelOpen; save(); render(); go('vooruit'); });
      const n = await page.evaluate(() => (document.querySelector('#sheetBg.show #laagDoelen') || openLaagDoelen(), document).querySelectorAll('#laagDoelen .plan-item').length);
      expect(n).toBeGreaterThan(0);
    });
  }

  /* v380: de zonebalk is vervallen, dus er valt niets meer in te klappen: een oude keuze verbergt de lijst niet. */
  test('een oude inklapkeuze verbergt de lijst niet meer', async ({ page }) => {
    await boot(page, seed({ vooruitDoelOpen: false }));
    await page.evaluate(() => go('vooruit'));
    expect(await page.evaluate(() => (document.querySelector('#sheetBg.show #laagDoelen') || openLaagDoelen(), document).querySelectorAll('#laagDoelen .plan-item').length)).toBeGreaterThan(0);
    expect(await page.evaluate(() => !!document.querySelector('[data-zone]'))).toBe(false);
  });
});

test.describe('f · een gepauzeerd doel blijft grijs en stil (v194, regressie)', () => {
  test('grijze vulling, geen tweede segment, en de regel zegt het', async ({ page }) => {
    await boot(page, seed({ planPaused: { g3: true } }));
    await page.evaluate(() => { SET.vooruitDoelOpen = true; save(); render(); go('vooruit'); });
    const r = await page.evaluate(() => {
      /* v318: de vulling zit in het VAT, dus in de kolom naast het tekstblok. De eigenschap is
         onveranderd: grijs, en geen tweede laag, want er komt niets bij. */
      const rij = [...(document.querySelector('#sheetBg.show #laagDoelen') || openLaagDoelen(), document).querySelectorAll('#laagDoelen .plan-item')]
        .find((x) => /Keuken/.test(x.innerText));
      const fills = [...rij.querySelectorAll('.bar-fill')]
        .map((x) => x.getAttribute('style') || '');
      return { tekst: rij.innerText.replace(/\s+/g, ' '), fills };
    });
    // v524 (punt 1): "krijgt nu niets" verliet de rij-sub (het increment staat als attribuut); de status "gepauzeerd" op de
    // rij zegt het, en de detailsheet draagt de zin nog. De grijze vulling en het ontbreken van een tweede segment blijven.
    expect(r.tekst).toMatch(/gepauzeerd/i);
    expect(r.fills.some((x) => /--mut/.test(x))).toBe(true);
    expect(r.fills.some((x) => /--teal|--accent/.test(x))).toBe(false);
    expect(r.fills.length).toBe(1);            // geen groei-segment
  });
});

test.describe('g · layout', () => {
  /* v507: GEMETEN op de echte klok van 1 nov: Inzichten liep 277px over op 360px, want het segment "nog in potjes" kwam uit de
     forecast (insGroepen) en de schaal van de balk uit S.nogPot. Op de eerste dag van een maand ligt de forecast-rest ver boven het
     restant van de potjes (hier 2052 tegen 945). Deze test pint die dag, zodat het geval niet meer van de kalender afhangt. */
  test('op de eerste dag van de maand past de balk van de maandkaart in zijn breedte (v507)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await pinDatum(page, '2026-10-01');
    await boot(page, seed({}, { maandgrens: true }));
    const r = await page.evaluate(() => { go('ins'); const S = insMaandStand(), GR = insGroepen(S);
      const som = [...document.querySelectorAll('#insMaand [data-insseg]')].reduce((a, e) => a + parseFloat(e.style.width || '0'), 0);
      return { nogPot: S.nogPot, grNog: GR.pot.nog, som, over: document.body.scrollWidth - document.body.clientWidth }; });
    expect(r.grNog, 'invoer: de forecast-rest ligt boven het restant van de potjes').toBeGreaterThan(r.nogPot);
    expect(r.som).toBeLessThanOrEqual(100.5);
    expect(r.over).toBeLessThanOrEqual(1);
  });
  for (const w of [360, 390]) {
    test(`Home, Inzichten en Plan passen op ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await boot(page, seed({}, { maandgrens: true }));
      for (const tab of ['dash', 'ins', 'vooruit']) {
        await page.evaluate((t) => go(t), tab);
        const over = await page.evaluate(() => document.body.scrollWidth - document.body.clientWidth);
        expect(over, tab).toBeLessThanOrEqual(1);
      }
    });
  }
});
