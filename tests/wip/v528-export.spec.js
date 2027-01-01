/* v528 OP JOUW EXPORT (de back-up staat niet in de repo, dus dit draait alleen bij jou):
     MINDER_EXPORT=<pad naar je back-up van 27 nov> WIP=1 TZ=Europe/Amsterdam npx playwright test tests/wip/v528-export.spec.js
   Test a (Home, 27 nov): de recent-lijst is de laatste 7 boekingen zonder eigen overboekingen, de kastelling of een gemarkeerde
     dubbele opname; nieuwste eerst; het salaris draagt "· salaris", een vaste last "· vaste last". Drukt de namen af, zodat je ze ziet.
   Test b (Inzichten · Alles wat eruit ging, 27 nov): Potjes EUR 173 + Vaste lasten EUR 244 + Uit spaardoelen EUR 0 + Eenmalig EUR 0 =
     EUR 417. De som van de soorten is de onafhankelijke som van alle uitgaven (zonder eigen overboekingen en sparen). v528b: die
     onafhankelijke som telt contant via de kastelling (opnames + begin − stand = EUR 35), niet de opname van EUR 250 zelf. Drukt alles af.
   Test c (Verschuivingen, 27 nov): opent op okt → nov met november als 1–23 nov, per 30 dagen. v528b: de vaste last is GEEN dagbedrag,
     dus de stap Vast vergelijkt de werkelijke bedragen (okt 1.308, nov 1–23 2.305 → +997), niet per 30 dagen opgeschaald (dat was +1.741).
     Drukt de vaste-lastenboekingen per maand af.
   Test r (de repetitie): Home (zonder de recent-lijst, want die vorm is bewust veranderd), Plan, Vermogen, de Lagen, lagenGestort en
     het voorstel zijn op 25, 27 en 30 nov gelijk aan 228b3b1 (v527e) op dezelfde export. Inzichten verandert (het nieuwe blok) en wordt
     oud/nieuw afgedrukt, niet getoetst. SABOTAGE: CONTANT=0 zet het potje Contant (alleen aan de huidige kant) op 0; dan wordt hij rood. */
const fs = require('fs');
const { execSync } = require('child_process');
const { test, expect } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const MAIN_HTML = () => execSync('git show 228b3b1:index.html', { cwd: __dirname + '/../..', maxBuffer: 64 * 1024 * 1024 }).toString();
async function laad(page, html, data, dag, contant, vp) {
  await page.route('**/sw.js', (r) => r.abort());
  if (html) await page.route('**/index.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  if (vp) await page.setViewportSize(vp);
  const ls = { minder_tx: JSON.stringify(data.tx || []), minder_ovr: JSON.stringify(data.ovr || {}), minder_own: JSON.stringify(data.own || []),
    minder_accmeta: JSON.stringify(data.accmeta || {}), minder_plan: JSON.stringify(data.plan || {}), minder_set: JSON.stringify(data.set || {}) };
  await page.addInitScript((d) => { if (!sessionStorage.getItem('rep')) { for (const k in d) localStorage.setItem(k, d[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
  if (contant != null) await page.evaluate((c) => { SET.budgets = Object.assign({}, SET.budgets, { contant: c }); save(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; }, contant);
}
const data = () => { const pad = process.env.MINDER_EXPORT; if (!pad) return null; return JSON.parse(fs.readFileSync(pad, 'utf8')); };
const DAG = process.env.REPETITIE_DAG || '2026-11-27';

test('a: Home recent = de laatste 7 zonder eigen overboekingen, kastelling of gemarkeerde dubbele opname; nieuwste eerst', async ({ page }) => {
  const d = data(); if (!d) test.skip();
  await laad(page, null, d, DAG);
  const r = await page.evaluate(() => {
    let salKey = null; try { const B = salBron(); salKey = B ? B.key : null; } catch (_) {}
    const k = homeRecentKandidaten();
    go('dash'); renderDash();
    const list = document.getElementById('homeRecent');
    const namen = list ? [...list.querySelectorAll('[data-recentrij] .nm')].map((e) => e.textContent) : [];
    const subs = list ? [...list.querySelectorAll('[data-recentrij] .cat')].map((e) => e.textContent) : [];
    return { n: k.length, intern: k.some((t) => (CATS[catOf(t)] || {}).type === 'internal'), kas: k.some((t) => t.src === 'contant' && !t.acc),
      gesorteerd: k.every((t, i) => i === 0 || String(k[i - 1].date).slice(0, 10) >= String(t.date).slice(0, 10)),
      salaris: k.some((t) => salKey && recurKey(t) === salKey && (CATS[catOf(t)] || {}).type === 'income'),
      namen, subs, info: k.map((t) => `${String(t.date).slice(0, 10)} ${txNaam(t)} ${t.amount}`) };
  });
  console.log('HOME RECENT', JSON.stringify(r, null, 1));
  expect(r.n).toBe(7);
  expect(r.intern).toBe(false);
  expect(r.kas).toBe(false);
  expect(r.gesorteerd).toBe(true);
  // het salaris van 25 nov draagt "· salaris"
  expect(r.subs.some((s) => /· salaris/.test(s))).toBe(true);
});

test('b: Alles wat eruit ging = Potjes 173 + Vaste 244 + Uit spaardoelen 0 + Eenmalig 0 = 417; de som is de onafhankelijke som', async ({ page }) => {
  const d = data(); if (!d) test.skip();
  await laad(page, null, d, DAG);
  const r = await page.evaluate(() => {
    go('ins'); renderIns();
    const E = allesEruitGing();
    const som = Object.values(E.soort).reduce((a, v) => a + v, 0);
    /* v528b: de onafhankelijke som telt contant ZOALS Minder: met een potje Contant komt contant uit de kastelling
       (contantUitgegeven = opnames + begin − stand), niet uit de opname zelf. Dus de CONTANT_CAT-boekingen (de opname)
       overslaan en het contant-bedrag over het venster bijtellen. Zonder budget Contant verandert er niets. */
    const kasF = (() => { try { return contantPotje(); } catch (_) { return false; } })();
    let indep = 0; for (const t of telbareTx()) { const dd = String(t.date).slice(0, 10); if (dd < E.P.start || dd > E.tot) continue;
      if (kasF && catOf(t) === CONTANT_CAT) continue;
      if (t.amount < 0 && isUitgave(t)) indep += -t.amount; }
    if (kasF) { try { const K = contantUitgegeven(E.P.start, E.tot); if (K && K.uitgegeven > 0) indep += K.uitgegeven; } catch (_) {} }
    const el = document.getElementById('insEruit');
    return { soort: E.soort, totaal: E.totaal, som, indep: Math.round(indep), potUit: E.potUit, vastBet: E.vastBet,
      domTotaal: el ? +el.getAttribute('data-eruit') : null, domPotjes: el ? +el.getAttribute('data-eruitpotjes') : null, domVast: el ? +el.getAttribute('data-eruitvast') : null };
  });
  console.log('ALLES WAT ERUIT GING', JSON.stringify(r, null, 1));
  expect(r.som).toBe(r.totaal);
  expect(r.totaal).toBe(r.indep);
  expect(r.soort.potjes).toBe(173);
  expect(r.soort.vast).toBe(244);
  expect(r.soort.doel).toBe(0);
  expect(r.soort.eenmalig).toBe(0);
  expect(r.totaal).toBe(417);
  expect(r.domTotaal).toBe(417);
});

test('c: Verschuivingen opent op okt → nov · per 30 dagen · Vast +€997 (vaste lasten NIET per 30 dagen)', async ({ page }) => {
  const d = data(); if (!d) test.skip();
  await laad(page, null, d, DAG);
  const r = await page.evaluate(() => {
    window._verschPaar = null; window._verschOpen = true;
    go('ins'); renderIns();
    const el = document.getElementById('insVersch');
    const kopg = el ? (el.querySelector('[data-verschkopg]') || {}).textContent || '' : '';
    const bkort = el ? (el.querySelector('[data-verschbkort]') || {}).textContent || '' : '';
    const stap = el ? el.querySelector('[data-verschk="~vast"]') : null, vast = stap ? +stap.getAttribute('data-verschstap') : null;
    // de vaste-lastenboekingen per maand afdrukken (okt vol, nov 1–23), zodat je ziet dat de stap de werkelijke bedragen vergelijkt
    const Pr = verschuivingParen(), af = Pr.map((p, i) => i).filter((i) => verschuivingAfgerond(Pr[i].b)), i = af.length ? af[af.length - 1] : Pr.length - 1;
    const vastM = (m) => { const W = verschuivingVenster(m), U = uitgegevenStand(W.totDag != null ? { m, totDag: W.totDag } : { m });
      return { m, totDag: W.totDag, som: Math.round((U.tx.vast || []).reduce((s, t) => s - t.amount, 0)),
        tx: (U.tx.vast || []).map((t) => `${String(t.date).slice(0, 10)} ${txNaam(t)} ${(-t.amount).toFixed(2)}`) }; };
    return { kopg, bkort, vast, okt: vastM(Pr[i].a), nov: vastM(Pr[i].b) };
  });
  console.log('VERSCHUIVINGEN VAST', JSON.stringify(r, null, 1));
  expect(r.kopg).toMatch(/okt → nov/);
  expect(r.bkort).toMatch(/1–23 nov/);
  expect(r.kopg).toMatch(/per 30 dagen/);
  expect(r.vast).toBe(997);                       // de vaste last is NIET per 30 dagen opgeschaald (2305 − 1308 = 997, niet 1741)
  expect(r.kopg).toMatch(/Vast \+€\s?997/);
});

/* v528c test e (Grip › Zien, 27 nov): de enige openstaande uitgeleende post op de back-up is een BORG (soort 'borg', terug
   leeg), en een borg zonder verstreken terugdatum telt op Grip niet als uitgeleend. Dus er staat geen Openstaand-kaart meer.
   Drukt de uitgeleende posten af, zodat je ziet dat het de borg is die wegvalt. */
test('e: geen Openstaand-kaart op Grip › Zien (de borg telt daar niet als uitgeleend)', async ({ page }) => {
  const d = data(); if (!d) test.skip();
  await laad(page, null, d, DAG);
  const r = await page.evaluate(() => {
    window._gripTab = 'zien'; go('maand'); renderMaand();
    const card = document.getElementById('gripOpenstaand');
    const open = gripOpenLeningen().map((x) => ({ id: x.l.id, naam: x.l.naam, soort: x.l.soort, terug: x.l.terug || '', open: Math.round(x.S.open) }));
    const uit = loans().filter((l) => l.richting !== 'in' && l.soort !== 'bewaar').map((l) => ({ id: l.id, naam: l.naam, soort: l.soort, terug: l.terug || '', open: l.open }));
    return { heeftKaart: !!card, kaart: card ? card.innerText.replace(/\s+/g, ' ').trim() : '', open, uit };
  });
  console.log('OPENSTAAND', JSON.stringify(r, null, 1));
  expect(r.heeftKaart).toBe(false);
});

/* v528c test f (Grip › Begrijpen, 27 nov): "Grote uitgaven zonder budget" leest de vorige en de lopende salarisperiode (1–23 nov
   en 24 nov – 23 dec), niet de kalendermaanden okt/nov. De Laserbehandeling van 9 okt valt in geen van beide en staat er niet
   meer. Drukt de benoem-rijen af. */
test('f: geen Laserbehandeling in Begrijpen (per salarisperiode, niet per kalendermaand)', async ({ page }) => {
  const d = data(); if (!d) test.skip();
  await laad(page, null, d, DAG);
  const r = await page.evaluate(() => {
    go('maand'); gripKiesTab('begrijpen');
    const el = document.querySelector('[data-begrijpenbenoem]');
    const teksten = el ? [...el.querySelectorAll('[data-benoemrij]')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()) : [];
    const P = (() => { try { return periodeVan(vandaagYMD()); } catch (_) { return null; } })();
    return { teksten, laser: el ? /Laserbehandeling/i.test(el.innerText) : false, soort: P ? P.soort : null, start: P ? P.start : null, eind: P ? P.eind : null };
  });
  console.log('BEGRIJPEN BENOEM', JSON.stringify(r, null, 1));
  expect(r.laser).toBe(false);
});

test('r: de repetitie: Home (zonder recent), Plan, Vermogen, de Lagen, lagenGestort en het voorstel gelijk aan 228b3b1 (25, 27 en 30 nov)', async ({ browser }) => {
  const d = data(); if (!d) test.skip();
  test.setTimeout(400000);
  const contant = process.env.CONTANT != null ? +process.env.CONTANT : null;
  const meet = async (html, c) => { const out = {};
    for (const dag of ['2026-11-25', '2026-11-27', '2026-11-30']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage();
      await laad(page, html, d, dag, c);
      out[dag] = await page.evaluate(() => { const re = /-?€\s?[\d.]+(?:,\d{2})?/g, lees = (id) => (document.getElementById(id).innerText.match(re) || []), u = {};
        // Home ZONDER de recent-lijst (.homelist): die vorm is bewust veranderd (3 → tot 7 rijen), de saldo-kant niet
        go('dash'); renderDash(); const dash = document.getElementById('s-dash').cloneNode(true); dash.querySelectorAll('.homelist,#homeVragen').forEach((e) => e.remove()); u.home = (dash.innerText.match(re) || []);
        go('vooruit'); renderVooruit(); u.plan = lees('s-vooruit'); go('vermogen'); renderVermogen(); u.verm = lees('s-vermogen');
        const P = rekVoorstel(), G = lagenGestort(), L = lagenData();
        u.f = { P: P.ok ? [P.opzij, P.reserveringen, P.rek.map((r) => [r.acc, Math.round(r.laten)])] : null, G: G ? G.lagen.map((l) => [l.k, l.plan, l.gestort]) : null, L: [L.beschermen, L.doelen, L.saldo] };
        u.veranderd = { safe: safeToSpend().safe };
        go('ins'); renderIns(); u.veranderd.ins = lees('s-ins');   // Inzichten verandert (nieuw blok), alleen afdrukken
        return u; });
      await ctx.close(); }
    return out; };
  const oud = await meet(MAIN_HTML(), null), nu = await meet(null, contant);
  for (const dag of Object.keys(oud)) { console.log('VERANDERD', dag, JSON.stringify({ oud: oud[dag].veranderd, nu: nu[dag].veranderd }));
    for (const k of ['home', 'plan', 'verm', 'f']) expect(JSON.stringify(nu[dag][k]), `${dag} ${k}`).toBe(JSON.stringify(oud[dag][k])); }
});
