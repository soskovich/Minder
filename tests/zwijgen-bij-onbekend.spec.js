// v173: zeven plekken toonden een stellig getal of oordeel op data die er niet is. Er is één juist
// model en dat stond al in de app: de onbekend-hero op Home. Geen stellige nul, wel de reden, wel
// één volgende stap. Deze specs leggen per plek vast dat er gezwegen wordt in plaats van gerekend.
// De service worker staat globaal uit via playwright.config.js.
const { test, expect } = require('./klok');
/* v507: tests met "· voor de salarisperiode" in hun naam toetsen de wereld van VOOR de salarisperiode (de kalendermaand, de
   maandkaart en de Let op-route van voor 1 nov) en draaien op de standaardklok van tests/klok.js (31 okt 2026). Op de echte klok in
   november vielen ze, en terecht: in de periode toont de app een ander scherm. Het vangnet voor de periode is periode-vangnet.spec.js. */
const { kaalUit } = require('./bron-kaal');

const MAIN = 'NL01MAIN0000001111';
const SAV = 'NL01SAVE0000004323';
const now = new Date();
const ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const MS = [2, 1, 0].map((k) => ym(new Date(now.getFullYear(), now.getMonth() - k, 1)));
const CUR = MS[2];
const dagGeleden = (n) => { const d = new Date(now); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };

function seed(o = {}) {
  const tx = []; let i = 0;
  const add = (dt, a, n, ds, acc) => tx.push({ id: 'x' + (i++), date: dt, amount: a, acc: acc || MAIN,
    name: n, desc: ds, typ: '', ref: '', src: 'csv', accName: '', refNums: [] });
  if (o.oudeImport) {
    for (const m of MS.slice(0, 2)) { add(`${m}-02`, 3000, 'Werkgever', 'SALARIS LOON');
      add(`${m}-05`, -800, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN'); }
  } else {
    for (const m of (o.eenMaand ? [CUR] : MS)) {
      add(`${m}-02`, 3000, 'Werkgever', 'SALARIS LOON');
      add(`${m}-05`, -800, 'Albert Heijn', 'BEA, BETAALPAS ALBERT HEIJN');
      if (o.spaar) add(`${m}-26`, 200, 'Spaarpot', 'NAAR SPAREN', SAV);
    }
  }
  const bal = o.geenSaldo ? {} : { [MAIN]: 3000 };
  if (o.spaar && !o.geenSaldo) bal[SAV] = 4000;
  const set = Object.assign({ bufferNorm: 3, mode: 'begeleid', autoIncome: false, income: 3000, limit: 70,
    manualBal: bal, budgets: o.geenBudget ? {} : { boodschappen: 500, huur: 900 },
    goals: [{ id: 'g1', naam: 'Reis', doel: 5000, gespaard: 0, allocMode: 'auto' }],
    // Maand draagt de meermaands-grafiek; één reservering geeft dat scherm zijn body
    reserveringen: [{ id: 'r1', naam: 'Tandarts', bedrag: 300, vervalmaand: '2027-06', intervalM: 12 }],
  }, o.set || {});
  if (o.spaar && !o.geenSaldo) set.savingsEnds = ['4323'];
  return { minder_tx: JSON.stringify(tx), minder_ovr: '{}', minder_set: JSON.stringify(set),
    minder_own: JSON.stringify(o.spaar && !o.geenSaldo ? [MAIN, SAV] : [MAIN]),
    minder_accmeta: '{}', minder_plan: '{}' };
}
async function boot(page, payload) {
  await page.route('**/sw.js', (r) => r.abort());
  await page.addInitScript((d) => { for (const k in d) localStorage.setItem(k, d[k]); }, payload || seed());
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof safeToSpend === 'function');
}
const scherm = (page, n) => page.evaluate(async (x) => { go(x);
  await new Promise((r) => setTimeout(r, 90));
  return $('#s-' + x).innerText.replace(/\s+/g, ' '); }, n);
const plan = (page) => page.evaluate(() => { const d = document.createElement('div');
  d.innerHTML = renderPlan(true); return d.innerText.replace(/\s+/g, ' '); });

test.describe('1 · Vooruitblik zwijgt bij een onbekende bron', () => {
  test('geen voortgang, geen tempo, geen datum', async ({ page }) => {
    await boot(page, seed({ geenSaldo: true }));
    const t = await plan(page);
    /* v225: rechts in de rij staat sinds deze ronde het maandbedrag, dus 'onbekend' staat op de
       regel eronder in plaats van direct achter de naam. De eis is onveranderd: de rij zegt dat
       de stand onbekend is, en zegt verder niets. */
    const nfRij = await page.evaluate(() => {
      go('vooruit');   // v554: een scherm tekent pas als je het opent
      const r = [...document.querySelectorAll('#s-vooruit .plan-item')]
        .find((x) => /Noodfonds/.test(x.innerText));
      return r ? r.innerText.replace(/\s+/g, ' ') : '';
    });
    expect(nfRij).toMatch(/Noodfonds/);
    expect(nfRij).toMatch(/onbekend/);
    // een spaardoel op €0 is wel een echte toewijzing (je wees er niets aan toe); het gaat om de
    // noodfonds-rij, waar die 0 nooit is vastgesteld
    const rij = t.slice(t.indexOf('Noodfonds'), t.indexOf('Reis'));
    expect(rij).not.toMatch(/€0 toegewezen/);
    expect(rij).not.toMatch(/op dit tempo/);
    expect(rij).not.toMatch(/rond \w+ \d{4}/);
    // en geen voortgangsbalk in die rij (de rij van het spaardoel houdt de zijne)
    /* v380: de rij heeft een vaste vorm met een lege balk-baan ([data-rijbalk]); wat er niet mag staan is een vulling
       ([data-geldvat] of een bar-fill). En de datum heet nu "vol <maand jaar>" in [data-rijvol], en de stand "€X / €Y"
       in [data-rijgeld]: beide horen op een onbekende stand niet te staan (v173). */
    const r = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = renderPlan(true);
      const nf = d.querySelector('.plan-item[data-id="noodfonds"]'), reis = d.querySelector('.plan-item[data-id="g1"]');
      return { nf: !!nf, vulling: nf ? nf.querySelectorAll('.bar-fill, [data-geldvat]').length : -1,
        vol: nf ? nf.querySelector('[data-rijvol]').innerText : '', geld: nf ? nf.querySelector('[data-rijgeld]').innerText : '',
        reisBalk: reis ? reis.querySelectorAll('[data-rijbalk]').length : 0 }; });
    expect(r.nf).toBe(true);
    expect(r.vulling).toBe(0);
    expect(r.reisBalk).toBe(1);
    expect(r.vol).not.toMatch(/\b\w{3} \d{4}/);
    expect(r.geld).not.toMatch(/€0\s*\//);
  });

  test('Home en Vooruitblik zeggen op hetzelfde moment hetzelfde', async ({ page }) => {
    await boot(page, seed({ geenSaldo: true }));
    expect(await scherm(page, 'dash')).toMatch(/onbekend/);
    expect(await plan(page)).toMatch(/onbekend/);
  });

  test('met een bekend saldo staat alles er weer', async ({ page }) => {
    await boot(page, seed({ spaar: true }));
    const t = await plan(page);
    expect(t).toMatch(/toegewezen/);
    expect(t).not.toMatch(/Noodfonds\s*onbekend/);
  });
});

test.describe('2 · een afgeleide referentie heet niet mijn plan', () => {
  test('zonder budgets noemt de hero de inkomen-limiet bij naam · voor de salarisperiode', async ({ page }) => {
    await boot(page, seed({ geenBudget: true }));
    const t = await scherm(page, 'ins');
    // v359: de tegel Uitgegeven noemt zijn noemer
    expect(t).toMatch(/van €[\d.]+ inkomen-limiet/);
    expect(t).not.toMatch(/van €[\d.]+ budget/);
    // en het onderliggende getal blijft ongemoeid: dit is alleen de naam
    expect(await page.evaluate((m) => { const x = totals(m); return [x.budget, x.limit, x.potTotal]; }, CUR))
      .toEqual([2100, 2100, 0]);
  });

  test('met potjes heet het gewoon je maandbudget · voor de salarisperiode', async ({ page }) => {
    await boot(page);
    const t = await scherm(page, 'ins');
    // v382: de maandkaart heet "Maandbudget <maand>" en draagt "EUR X van EUR Y"
    expect(t).toMatch(/Maandbudget \w+ (vast sinds \d+ \w+ )?€[\d.]+ van €[\d.]+/i);   // v436: het label vast sinds
    expect(t).not.toMatch(/inkomen-limiet/);
  });
});

test.describe('3 · nul uitgaven is niet hetzelfde als geen data', () => {
  test('een import van vóór deze maand geeft onbekend, geen 0% · voor de salarisperiode', async ({ page }) => {
    await boot(page, seed({ oudeImport: true }));
    const t = await scherm(page, 'ins');
    /* v311: DEZE ASSERTIE PINDE DE WOORDORDE EN NIET DE EIGENSCHAP. Hij eiste letterlijk "onbekend
       uitgegeven", en sinds v311 draagt deze kaart het potjesbedrag als hoofdgetal met "uitgegeven:
       nog onbekend" eronder, zodat je potjes op een dag zonder boekingen niet van de pagina
       verdwijnen. Wat hij moet vasthouden is dat het woord ONBEKEND bij het uitgegeven-getal staat
       en dat er geen nul en geen percentage wordt beweerd; de volgorde van die twee woorden is dat
       niet. Hij is daarom herschreven en tegelijk STERKER: hij eist nu ook dat het potjesbedrag NIET
       als restant wordt gelabeld, want dat zou wel een meting claimen. */
    expect(t).toMatch(/uitgegeven[^.]{0,30}onbekend|onbekend[^.]{0,30}uitgegeven/);
    expect(t).not.toMatch(/€0 uitgegeven/);
    expect(t).not.toMatch(/\b0%/);
    expect(t).not.toMatch(/nog in potjes/i);                    // dat is het restant en dus een meting
    expect(t).toMatch(/In je potjes/);
    // v359: de reden en de stap om je gegevens bij te werken staan in de sheet achter de tegel
    const sh = await page.evaluate(() => { openInsTegel('uitgegeven'); return $('#sheet').innerText.replace(/\s+/g, ' '); });
    expect(sh).toMatch(/Nul uitgaven en geen data zijn niet hetzelfde/);
    expect(sh).toMatch(/Bestand toevoegen|Synchroniseer map/);  // dezelfde tik als de herinnering
  });

  test('één detectie, geen tweede: beide lezen laatsteImport', async ({ page }) => {
    await boot(page, seed({ oudeImport: true }));
    /* v382: de tegels (insTegelsNu) zijn weg; de onbekend-stand staat in de maandkaart (insMaandKaart) en de reden met
       de stap in de sheet (renderInsTegel). */
    const r = await page.evaluate(() => ({ L: laatsteImport(), cta: importCta() }));
    r.rem = await kaalUit(page, 'renderReminder');
    r.blok = await kaalUit(page, 'insMaandKaart', 'renderInsTegel');
    expect(r.rem).toContain('laatsteImport()');
    expect(r.blok).toContain('laatsteImport()');
    expect(r.blok).toContain('importCta()');
    expect(r.L.dagen).toBeGreaterThan(7);
    expect(r.cta.lab).toBeTruthy();
  });

  test('verse data rekent gewoon door · voor de salarisperiode', async ({ page }) => {
    await boot(page);
    const t = await scherm(page, 'ins');
    // v382: de maandkaart rekent: data-insmaand="nu" met EUR 800 uitgegeven
    expect(await page.evaluate(() => { const e = document.querySelector('#s-ins #insMaand'); return [e.dataset.insmaand, +e.dataset.insuit]; })).toEqual(['nu', 800]);
    expect(t).toMatch(/€800 van/);
    expect(t).not.toMatch(/onbekend/);
  });
});

/* v340: describe '4 · de drempel voor onvolledigheid' is vervallen. Hij toetste dat maandOordeel() bij te
   veel onbekende regels "Er ontbreekt te veel om een oordeel te geven." zei, met MAAND_DREMPEL.onbekendDeel
   en onbekendMin als grens. De oordeelzin is weg zonder opvolger, dus er is geen oordeel meer om bij
   onvolledigheid in te houden; een onbekende regel krijgt op Grip een grijze tegel. */

test.describe('5 · geen beweerde oorzaak meer', () => {
  test('de zin over twee doelen tegelijk bestaat niet meer', async ({ page }) => {
    await boot(page, seed({ spaar: true }));
    const bron = await page.evaluate(() => fetch('/index.html').then((r) => r.text()));
    expect(bron).not.toContain('zit nu bij twee doelen tegelijk');
    expect(bron).not.toContain('Je noodfonds-doel ging omhoog');
  });
});

test.describe('6 · één ingang per gat op Home', () => {
  test('de saldo-CTA en de vermogens-CTA gaan over verschillende gaten', async ({ page }) => {
    await boot(page, seed({ geenSaldo: true }));
    const r = await page.evaluate(() => {
      const html = $('#s-dash').innerHTML;
      return { saldo: (html.match(/openSaldoInvoer\(\)/g) || []).length,
        vermogen: (html.match(/go\('vermogen'\)/g) || []).length,
        kaart: vermogenCard() };
    });
    expect(r.saldo).toBe(1);                            // precies één ingang voor het saldo
    expect(r.vermogen).toBe(1);
    expect(r.kaart).not.toMatch(/€/);                   // die kaart claimt geen bedrag (v171)
    expect(r.kaart).not.toMatch(/saldo/i);              // en gaat dus niet over hetzelfde gat
  });
});

test.describe('7 · één keer melden dat er te weinig historie is', () => {
  test('bij één maand staat de mededeling precies één keer', async ({ page }) => {
    await boot(page, seed({ eenMaand: true }));
    await page.evaluate(() => { SET.kpiAllMaand = 1; save(); });
    // v178: de maandgrafiek die de zin draagt staat op Maand; de tegels staan op Inzichten
    // v232: de tegel staat op Vermogen, en bij één maand (geen afgeronde) staat hij daar niet eens
    const t = (await scherm(page, 'ins')) + ' ' + (await scherm(page, 'maand')) + ' ' + (await scherm(page, 'vermogen'));
    /* v382: de grafiek "Over de maanden" is weg, en daarmee zijn zin. De mededeling over te weinig historie op Inzichten
       staat nu bij de patronen ("na drie maanden boekingen"); de eis blijft precies een keer. */
    expect(t).not.toMatch(/staan je maanden hier naast elkaar|maanden zie je hier je verloop/i);
    expect((t.match(/na drie maanden boekingen/gi) || []).length).toBe(1);
    expect(await page.evaluate(() => document.querySelectorAll('#maandKpiBlok').length)).toBe(0);
  });
});

test.describe('r · regressie op een volledige dataset', () => {
  test('niets zwijgt wat wel bekend is · voor de salarisperiode', async ({ page }) => {
    await boot(page, seed({ spaar: true }));
    const ins = await scherm(page, 'ins');
    // v382: de maandkaart draagt "EUR 800 van EUR Y" en rekent (data-insmaand="nu")
    expect(ins).toMatch(/€800 van €[\d.]+/);
    expect(await page.evaluate(() => document.querySelector('#s-ins #insMaand').dataset.insmaand)).toBe('nu');
    expect(ins).not.toMatch(/onbekend/);
    expect(await plan(page)).toMatch(/toegewezen/);
    const dash = await scherm(page, 'dash');
    expect(dash).not.toMatch(/Veilig te besteden onbekend/);
    const R = await page.evaluate(() => maandRegels().map((x) => x.status));
    expect(R.filter((x) => x === 'onbekend').length).toBeLessThan(R.length);
  });
});
