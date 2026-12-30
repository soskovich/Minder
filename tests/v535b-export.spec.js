/* v535b op de echte back-ups (nooit in de repo). Zonder de variabele skipt de test.
     MINDER_EXPORT_29NOV=C:/Users/Vincent/Downloads/minder-backup-2026-11-29.json \
     MINDER_EXPORT_2DEC=C:/Users/Vincent/Downloads/minder-backup-2026-12-02.json TZ=Europe/Amsterdam npx playwright test tests/v535b-export.spec.js
   MINDER_EXPORT werkt ook: de test met de datum uit de bestandsnaam (2026-11-29 of 2026-12-02) gebruikt hem.
   a: blok 1 draagt alleen correcties (een rij per correctie, elk met een staaf, geen "Ook aan je budget"); geen item uit punt 1 staat op
      Kiezen; op 2 dec staat blok 1 er alleen als gripBudgetCorrecties() er een open heeft.
   b: stilstaand geld op 2 dec (v535c): zolang de dubbel-vragen (EUR 826 en EUR 1.000) open zijn geen stilstaand geld en geen signaal;
      na de bronnen (beide Inrichting) stil ≤ 0 en geen signaal.
   c: "Wat bij jou werkt" op 2 dec telt alleen keuzes van eenheden die afgesloten zijn (oktober en eerder); de namen worden los afgeleid uit
      SET.gripKeuze en SET.afspraken; een nieuwe uitgave in november verandert niets tot november (1–23) is afgesloten.
   d: oktober heeft één score op elke plek: 0 van 2 (v535c). Buffer laten staan (16 okt, tot het salaris van 26 okt): niet gehaald met
      drie opnames, de verhuizing valt buiten dat venster. */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');

function bestand(dag) { const e = dag === '2026-11-29' ? process.env.MINDER_EXPORT_29NOV : process.env.MINDER_EXPORT_2DEC; if (e) return e;
  const p = process.env.MINDER_EXPORT; return p && p.includes(dag) ? p : null; }
async function laad(page, dag) {
  const p = bestand(dag); if (!p) return false; const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
  return true; }

const PUNT1 = /^(herz:|lo:zonderpot:|lo:lekcat:|lo:uit:|lo:str:|pat:spaargeld$|pat:beleggen$|fundament:|beleg:|vastpost:|vast:gestegen$|inkomen:|salm2:herzien$)/;

for (const dag of ['2026-11-29', '2026-12-02']) test(`a (${dag}): blok 1 alleen correcties, geen item uit punt 1 op Kiezen`, async ({ page }) => {
  test.setTimeout(120000);
  if (!(await laad(page, dag))) { test.skip(); return; }
  const r = await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('kiezen'); const I = document.getElementById('gripInhoud'), L = kiesKeuzes(gripCyc()); openKiesKaart('kiesbudget'); const B = document.getElementById('sheet');   // v558: de correcties staan in de kaart achter hun keuze
    const G = (gripBudgetCorrecties() || { correcties: [] }).correcties;
    return { G: G.map((c) => [c.id, c.staaf, c.delta, c.naam]), rijen: [...B.querySelectorAll('#kiesKaart [data-budkloprij]')].map((e) => [e.dataset.budkloprij, e.dataset.staaf || null, e.hasAttribute('data-kies')]),
      blok: !!B.querySelector('#kiesKaart #gripBudgetKloppen'), ook: document.querySelectorAll('[data-budklopook]').length, kies: [...I.querySelectorAll('[data-kies]')].map((e) => e.dataset.kies).concat(L.flatMap((x) => [x.id].concat(x.src))),
      ids: [...I.querySelectorAll('.card')].map((k) => k.id || '(zonder id)'), plek: gripCyc().plek, t: I.innerText }; });
  console.log(dag, 'CORRECTIES', JSON.stringify(r.G)); console.log(dag, 'PLEK', JSON.stringify(r.plek)); console.log(dag, 'KAARTEN', JSON.stringify(r.ids));
  expect(r.ook).toBe(0); expect(r.t).not.toMatch(/Ook aan je budget/);
  expect(r.rijen.map((x) => x[0])).toEqual(r.G.map((x) => x[0]));
  for (const x of r.rijen) { expect(x[1], x[0]).toBeTruthy(); expect(x[2], x[0]).toBe(false); }
  expect(r.blok).toBe(r.G.length > 0);
  expect(r.kies.filter((id) => PUNT1.test(id))).toEqual([]);
  expect(r.t).not.toMatch(/Stilstaand geld naast rente|Overig herzien|Verzorging zonder budget|Uitgesloten incasso|Vaste lasten gestegen|Na je salaris|Beleggen vóór fundament|Betaalrekening op/);
  if (dag === '2026-11-29') expect(r.G.length, 'v532 a: vier correcties').toBe(4);
});

test('b (2026-12-02): geen stilstaand geld zolang de dubbel-vragen openstaan, en na de bronnen (beide Inrichting) stil ≤ 0', async ({ page }) => {
  test.setTimeout(120000);
  if (!(await laad(page, '2026-12-02'))) { test.skip(); return; }
  /* v535c: toestand 1, zoals de back-up is: twee dubbel-vragen open (EUR 826 en EUR 1.000), dus geen stilstaand geld en geen signaal */
  const A = await page.evaluate(() => { const rente = () => scoreNotifs({ negeerSnooze: true }).filter((x) => String(x.key).startsWith('rente-')).map((x) => x.l1); const D = stilstaandDelen();
    return { D, vragen: opnameDubbelVragen().map((v) => [String(v.t.date), Math.round(v.bedrag), v.doelNaam]), sig: !!mentalAccountingSignal(), bel: rente() }; });
  console.log('STILSTAAND (open)', JSON.stringify(A.D)); console.log('DUBBEL-VRAGEN', JSON.stringify(A.vragen));
  expect(A.vragen.map((v) => v[1]).sort((a, b) => a - b)).toEqual([826, 1000]);
  for (const v of A.vragen) expect(v[2]).toMatch(/Inrichting/);
  expect(A.D.wacht).toBe(true); expect(A.D.stil).toBe(null); expect(A.sig).toBe(false); expect(A.bel).toEqual([]);
  /* toestand 2: beide bronnen Inrichting ("Ja" op beide vragen) */
  const B = await page.evaluate(() => { const rente = () => scoreNotifs({ negeerSnooze: true }).filter((x) => String(x.key).startsWith('rente-')).map((x) => x.l1);
    for (const v of opnameDubbelVragen()) opnameDubbelKies(v.id, 'ja'); closeSheet(); try { runMemoVergeten(); } catch (_) {}
    const D = stilstaandDelen(); return { D, vragen: opnameDubbelVragen().length, sig: !!mentalAccountingSignal(), bel: rente() }; });
  console.log('STILSTAAND (na de bronnen)', JSON.stringify(B.D));
  expect(B.vragen).toBe(0); expect(B.D.wacht, B.D.reden).toBeFalsy();
  expect(B.D.stil).toBeLessThanOrEqual(0); expect(B.sig).toBe(false); expect(B.bel).toEqual([]);
});

test('c (2026-12-02): "Wat bij jou werkt" telt alleen afgesloten eenheden, en verandert niet tot november is afgesloten', async ({ page }) => {
  test.setTimeout(120000);
  if (!(await laad(page, '2026-12-02'))) { test.skip(); return; }
  const r = await page.evaluate(() => {
    const E = terugEenheden(), tel = (U) => !U.periode || terugAfgesloten(U);
    /* los afgeleid: de namen van de keuzes per eenheid, uit SET.gripKeuze (per maand) en SET.afspraken (van), los van terugKeuzes */
    const telt = E.filter(tel).map((u) => u.key), nietTelt = E.filter((u) => !tel(u)).map((u) => u.key);
    const namenTelt = [];
    for (const ym of Object.keys(SET.gripKeuze || {})) if (telt.includes(ym)) for (const k of Object.values(SET.gripKeuze[ym] || {})) if (k && !k.bewust && !k.schuift) namenTelt.push(k.titel);
    for (const a of SET.afspraken || []) if (telt.includes(a.van) && a.soort === 'gedrag' && a.oorzaak !== 'verdelen') namenTelt.push(a.titel || a.wat);
    const T = bijJouWerkt(), alle = [...T.vanzelf.ja, ...T.vanzelf.nee, ...T.regel.ja, ...T.regel.nee];
    return { telt, nietTelt, namenTelt, alle, n: T.vanzelf.n + T.regel.n, T: { vanzelf: [T.vanzelf.ok, T.vanzelf.n, T.vanzelf.ja, T.vanzelf.nee], regel: [T.regel.ok, T.regel.n, T.regel.ja, T.regel.nee] } }; });
  console.log('TELT', JSON.stringify(r.telt), 'NIET', JSON.stringify(r.nietTelt)); console.log('NAMEN (los)', JSON.stringify(r.namenTelt)); console.log('TELLING', JSON.stringify(r.T));
  expect(r.nietTelt).toContain('2026-11');
  for (const n of r.alle) expect(r.namenTelt, n).toContain(n);   // alles wat telt komt uit een eenheid die telt
  const voor = r.T;
  await page.evaluate(() => { const acc = (OWN || [])[0]; const t = { id: 'v535bx', date: '2026-11-21', amount: -40, acc, name: 'Restaurant Test', desc: 'BEA Restaurant Test', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'uiteten'; save(); try { runMemoVergeten(); } catch (_) {} });
  const na = await page.evaluate(() => { const T = bijJouWerkt(); return { vanzelf: [T.vanzelf.ok, T.vanzelf.n, T.vanzelf.ja, T.vanzelf.nee], regel: [T.regel.ok, T.regel.n, T.regel.ja, T.regel.nee] }; });
  expect(na).toEqual(voor);
});

test('d (2026-12-02): oktober heeft één score op elke plek', async ({ page }) => {
  test.setTimeout(120000);
  if (!(await laad(page, '2026-12-02'))) { test.skip(); return; }
  const r = await page.evaluate(() => { go('maand'); closeSheet(); gripKiesTab('terugblik');
    const m = (document.querySelector('[data-teruglog="2026-10"]') || {}).dataset || {}, mee = (document.querySelector('[data-terugmee]') || {}).dataset || {};
    const t = document.getElementById('gripInhoud').innerText; openGripMee(); const sh = (document.getElementById('gripMeeSheet') || {}).innerText || ''; closeSheet();
    const a = afsprakenLijst().find((x) => /buffer/i.test(x.titel || '') && /laten staan/i.test(x.titel || '')); const S = a ? afspraakStand(a) : null;
    return { m: m.eenheidscore, mee: mee.eenheidscore, meeE: mee.terugmeeeenheid, t, sh, buffer: a ? { titel: a.titel, op: a.op, status: S.status, feit: S.feit, opn: (S.opnames || []).length, opnames: (S.opnames || []).map((x) => [x.date, Math.round(x.bedrag)]), verhuis: (S.verhuis || []).map((x) => x.date) } : null, zaad: (SET.kennis425 || {}).verhuis535b || null }; });
  console.log('OKTOBER', r.m, r.mee, r.meeE); console.log('BUFFER LATEN STAAN', JSON.stringify(r.buffer));
  expect(r.t).not.toMatch(/\d,5 van \d/); expect(r.sh).not.toMatch(/\d,5 van \d/);
  /* v535c: de echte uitkomst. De afspraak "Buffer van €265 laten staan" is van 16 okt, het venster loopt tot het salaris van 26 okt, en
     daarin staan drie opnames (17 okt €300, 21 okt €100, 23 okt €100): niet gehaald. De verhuisopnames vallen buiten dat venster en
     veranderen er niets aan. Oktober is 0 van 2 op elke plek. */
  expect(r.buffer, 'de afspraak Buffer laten staan').toBeTruthy();
  expect(r.buffer.op).toBe('2026-10-16'); expect(r.buffer.status).toBe('nietgezien');
  expect(r.buffer.opnames).toEqual([['2026-10-17', 300], ['2026-10-21', 100], ['2026-10-23', 100]]);
  expect(r.buffer.verhuis).toEqual([]);
  expect(r.m).toBe('0/2'); if (r.meeE === '2026-10') expect(r.mee).toBe('0/2');
});
