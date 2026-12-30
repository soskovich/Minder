/* v554: EEN STAND OP TOESTEL-OMVANG, GECONSTRUEERD (verzonnen namen en bedragen; niets uit een back-up). Op tests/v553-stand.js (salaris,
   vaste lasten, reserveringen met een partij, doelen, een vroeg salaris op 21 dec) komen zo'n 3.400 boekingen over 14 maanden: vaste
   incasso's, boodschappen, horeca, winkels, Tikkies (betaald en ontvangen), opnames, betalingen uit een doel en uit een reservering
   (SET.uitDoel / SET.uitReservering), een partij die een reservering herkent, en overboekingen tussen eigen rekeningen met beide kanten,
   ook van de spaarrekening naar de reserveringsrekening (verschuivingen) en van de spaarrekening naar een betaalrekening (opnames).
   Het toeval komt uit een vaste rij (mulberry32), dus elke run geeft dezelfde stand.
   De stand wordt EEN KEER opgebouwd met de code van main (REF) en daarna als localStorage in elke versie geladen: zo lezen de oude en de
   nieuwe code precies dezelfde bytes en kan een verschil alleen uit de code komen. laad() knipt de boekingen af op de gevraagde dag. */
const { execSync } = require('child_process');
const S = require('./v553-stand');
const { pinDatum } = require('./vaste-dag');
const REF = '5e11f17';   // v560: main voor die ronde (v558 t/m v558c staan erin)
let _main = null;
const mainHtml = () => (_main = _main || execSync(`git show ${REF}:index.html`, { cwd: __dirname + '/..', maxBuffer: 64 << 20 }).toString());
const DAGEN = ['2026-11-24', '2026-12-15', '2026-12-21', '2026-12-22', '2026-12-24', '2027-01-20'];

/* draait in de pagina; geen verwijzing naar buiten */
function vul({ RESV, LEEF, MAIN, BET, SPAAR }) {
  let z = 554; const rnd = () => { z |= 0; z = (z + 0x6D2B79F5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const kies = (L) => L[Math.floor(rnd() * L.length)], bed = (a, b) => Math.round((a + rnd() * (b - a)) * 100) / 100;
  const heeft = new Set(TX.map((t) => t.id)); let n = 0;
  const add = (acc, d, a, naam, desc, cat) => { const t = { id: '', date: d, amount: a, acc, name: naam, desc: desc + ' R' + (n++), typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); if (heeft.has(t.id)) return null; heeft.add(t.id); TX.push(t); if (cat) OVR[t.id] = cat; return t; };
  const over = (van, naar, d, a, woord) => { add(van, d, -a, 'Eigen overboeking', 'OVERBOEKING NAAR ' + woord, 'intern'); add(naar, d, a, 'Eigen overboeking', 'OVERBOEKING VAN ' + woord, 'intern'); };
  const WINKEL = [['Albert Heijn 1521', 6, 70], ['Jumbo Centrum', 5, 60], ['Lidl 233 Zuid', 5, 45], ['Kiosk De Hoek', 3, 15], ['Pizzeria Roma', 14, 55], ['Cafe Het Anker', 6, 40], ['Bakkerij Smit', 2, 14], ['Shell Station Noord', 30, 85],
    ['Etos 4410', 4, 30], ['Kruidvat 7781', 3, 28], ['HEMA Winkelhof', 4, 45], ['Bol.com', 9, 90], ['IKEA', 12, 180], ['Zeeman Textiel', 5, 35], ['Action 1123', 3, 30], ['Restaurant De Markt', 18, 80], ['Tabakszaak Oost', 5, 20], ['Praxis Bouwmarkt', 8, 70], ['NS Reizigers', 4, 28], ['Apotheek Linden', 5, 40]];
  const PLAATS = ['AMSTERDAM', 'Amstelveen NLD', 'DIEMEN', 'Haarlem'];
  const VAST = [['Energie Noord', 142.5, 3], ['Waterbedrijf Zuid', 21.35, 5], ['Verzekeraar Delta', 138.9, 2], ['Internet Plus BV', 49.5, 8], ['Sportclub Actief', 34.99, 12], ['Streamdienst Vier', 13.99, 17], ['Mobiel Direct', 22.5, 20], ['Parkeerbeheer Oost', 38, 27], ['Goede Doelen Fonds', 10, 28]];
  const MENS = ['J. de Groot', 'Sanne Bakker', 'R. Visser', 'Fatima El Amrani', 'T. Mulder'];
  for (const r of SET.reserveringen || []) if (r.id === 'kla' || r.id === 'iko') r.vanaf = '2026-01';
  SET.uitDoel = SET.uitDoel || {}; SET.uitReservering = SET.uitReservering || {};
  for (let i = 0; i < 446; i++) {
    const d = new Date(2025, 10, 1 + i, 12), ymd = ymdVan(d), dag = d.getDate(); if (ymd > '2027-01-20') break;
    for (const [naam, b, op] of VAST) if (dag === op) add(BET, ymd, -b, naam, 'SEPA Incasso algemeen doorlopend ' + naam + ' Incassant NL00ZZZ');
    if (dag === 1) add(BET, ymd, -1250, 'Woningstichting Linde', 'SEPA Periodieke overb. huur Woningstichting Linde');
    const k = 4 + Math.floor(rnd() * 5);
    for (let j = 0; j < k; j++) { const [naam, a, b] = kies(WINKEL), acc = rnd() < 0.6 ? LEEF : BET;
      const t = add(acc, ymd, -bed(a, b), naam, `BEA, Betaalpas ${naam},PAS${100 + (i % 7)} NR:${1000 + i}, ${String(dag).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getFullYear()).slice(2)}/${String(8 + j).padStart(2, '0')}:1${j} ${kies(PLAATS)}`);
      if (t && naam === 'IKEA' && ymd >= '2026-11-01' && rnd() < 0.5) SET.uitDoel[t.id] = { doel: 'iw', bedrag: Math.min(-t.amount, 40) };
      if (t && naam === 'Praxis Bouwmarkt' && rnd() < 0.3) SET.uitReservering[t.id] = Math.round(-t.amount * 50) / 100; }
    if (i % 5 === 0) { const m = kies(MENS); add(LEEF, ymd, -bed(4, 35), 'Tikkie', `SEPA iDEAL Tikkie ${m} via Tikkie Etentje NL66ABNA0444444444`); }
    if (i % 9 === 0) { const m = kies(MENS); add(LEEF, ymd, bed(4, 30), 'Tikkie', `SEPA Overboeking Tikkie van ${m} Lunch`); }
    if (i % 12 === 0) add(LEEF, ymd, -(20 + 10 * Math.floor(rnd() * 6)), 'Geldmaat Centrum', 'GEA, BETAALPAS Geldmaat Centrum');
    if (i % 23 === 0) add(BET, ymd, bed(10, 60), 'Bol.com', 'SEPA Overboeking terugbetaling Bol.com');
    if (d.getDay() === 1) over(MAIN, LEEF, ymd, 175 + 25 * Math.floor(rnd() * 3), 'LEEFGELD');
    if (dag === 25) { add(MAIN, ymd, ymd < '2026-09-01' ? 3800 : 0.01, 'Vorige Werkgever', 'SALARIS LOON Vorige Werkgever'); over(MAIN, BET, ymd, 2100, 'BETAALREKENING'); over(MAIN, SPAAR, ymd, 350, 'SPAARREKENING'); over(MAIN, RESV, ymd, 60, 'RESERVERINGEN'); }
    if (dag === 14) over(SPAAR, RESV, ymd, 40 + (d.getMonth() % 3) * 10, 'RESERVERINGEN');
    if (dag === 19) over(SPAAR, BET, ymd, 80 + (d.getMonth() % 4) * 15, 'BETAALREKENING');
    if (dag === 9 && d.getMonth() % 3 === 0) add(BET, ymd, -bed(80, 190), 'Klarna Bank AB', 'SEPA iDEAL Klarna Bank AB');
  }
  for (const k in SET.uitDoel) if (!SET.uitDoel[k]) delete SET.uitDoel[k];
  TX.sort((a, b) => a.date.localeCompare(b.date)); applyOwnAccounts(); buildAccMeta(); save();
}
let _dump = null;
/* de pagina met een vaste HTML (null = de werkkopie) */
async function html(page, h) { await page.unroute('**/index.html*').catch(() => {}); if (h) await page.route('**/index.html*', (r) => r.fulfill({ body: h, contentType: 'text/html; charset=utf-8' })); }
async function dump(buiten) {
  if (_dump) return _dump;
  /* een eigen context: een onderliggende stand gebruikt addInitScript, en dat zou in de pagina van de test bij elke goto terugkomen */
  const ctx = await buiten.context().browser().newContext({ baseURL: 'http://localhost:' + (Number(process.env.MINDER_TEST_PORT) || 5599), serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await html(page, mainHtml());
  await S.boot(page, {});
  await page.evaluate(vul, { RESV: S.RESV, LEEF: S.LEEF, MAIN: S.MAIN, BET: S.BET, SPAAR: S.SPAAR });
  _dump = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  await ctx.close();
  return _dump;
}
/* laad de stand op een dag; h: de HTML (null = werkkopie) */
async function laad(page, dag, h, view) {
  const D = Object.assign({}, await dump(page));
  D.minder_tx = JSON.stringify(JSON.parse(D.minder_tx).filter((t) => String(t.date).slice(0, 10) <= dag));
  D.minder_view = view || 'dash';
  await html(page, h || null);
  await pinDatum(page, dag);
  await page.goto('/manifest.webmanifest');
  await page.evaluate((o) => { localStorage.clear(); sessionStorage.clear(); for (const k in o) localStorage.setItem(k, o[k]); }, D);
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof TX !== 'undefined' && TX.length > 0);
}
module.exports = { REF, DAGEN, mainHtml, laad, dump, html, S };
