/* onderhoud8 (v544) · op je eigen back-up van 9 dec. Zonder MINDER_EXPORT_9DEC skipt de test. De back-up staat nooit in de repo.
 *   MINDER_EXPORT_9DEC=C:/Users/Vincent/Downloads/minder-backup-2026-12-09.json TZ=Europe/Amsterdam npx playwright test tests/v544-export.spec.js --reporter=line */
const fs = require('fs');
const { test, expect } = require('./klok');
const { pinDatum } = require('./vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_9DEC; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, dag) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, dag);
  await page.goto('/index.html');
}
/* het Potjes-sheet en de tegel, met de stand van SET.potWekelijks van dat moment (de vingerafdruk legt het periodebudget opnieuw vast) */
const sheet = () => { const T = periodeTegelData(), E = allesEruitGing(), C = eruitVergelijk(E), DS = potDagSet(T), nu = potjesIndeling(E, DS), vo = potjesIndeling(C.W, DS);
  go('ins'); renderIns(); openEruitSoort('potjes'); const g = document.querySelector('[data-potgedrag]');
  const o = { tempoUit: T.tempoUit, dag: [+g.dataset.potdagvorig, +g.dataset.potdag], keer: [+g.dataset.potkeervorig, +g.dataset.potkeer], G: [vo.G, nu.G], rauw: [vo.rauw, nu.rauw],
    kpi: [...g.querySelectorAll('[data-potkpi]')].map((x) => x.dataset.potkpi), zin: g.querySelector('[data-potzin]').innerText,
    groep: Object.fromEntries([...g.querySelectorAll('[data-potrij]')].map((x) => [x.dataset.potrij, 1])), dagRijen: [], keerRijen: [] };
  let cur = null; for (const x of g.querySelectorAll('[data-potgroep], [data-potrij]')) { if (x.dataset.potgroep) cur = x.dataset.potgroep; else if (cur === 'dag') o.dagRijen.push(x.dataset.potrij); else if (cur === 'keer') o.keerRijen.push(x.dataset.potrij); }
  closeSheet(); return o; };

test('punt 76/75 · 9 dec: Dagelijks is de set van het tempo, voor en na de wissel van Overig; vorige zonder Verzorging en zonder eenmalig-vak', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-09');
  const R = await page.evaluate((src) => { const sheet = eval('(' + src + ')'); const voor = sheet();
    const oud = JSON.parse(JSON.stringify(SET.potWekelijks)); SET.potWekelijks = Object.assign({}, oud, { overig: false }); const na = sheet(); SET.potWekelijks = oud;
    return { voor, na }; }, sheet.toString());
  console.log('V544 76 ' + JSON.stringify(R));
  expect([R.voor.dag[1], R.voor.tempoUit]).toEqual([509, 509]);
  expect([R.na.dag[1], R.na.tempoUit]).toEqual([374, 374]);
  expect(R.voor.dagRijen).toContain('overig'); expect(R.na.keerRijen).toContain('overig'); expect(R.na.dagRijen).not.toContain('overig');
  /* 75: vorige 26 okt – 10 nov zonder Happy Hairstud (Verzorging had toen geen potje): 423 + 448 = 871, geen eenmalig */
  expect([R.voor.dag[0], R.voor.keer[0], R.voor.dag[0] + R.voor.keer[0]]).toEqual([423, 448, 871]);
  expect(R.voor.kpi).toEqual(['dag', 'keer', 'totaal']);
  expect(R.voor.groep.e_verzorging).toBeUndefined();
  /* brugAfronden() verschuift op 9 dec alleen afronding: elke groep minder dan EUR 1 van zijn ruwe som */
  for (const w of [0, 1]) for (const k of ['dag', 'keer', 'eenmalig']) expect(Math.abs(R.voor.G[w][k] - R.voor.rauw[w][k])).toBeLessThan(1);
});

test('punt 73 · 9 dec: dicht EUR 3.473, Uit inkomen EUR 1.278 (−EUR 51), Uit spaargeld EUR 2.195 Inrichting woning; tik open, tik op de kop dicht', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-09');
  const R = await page.evaluate(() => { try { localStorage.removeItem('minder_eruitOpen'); } catch (_) {} go('ins'); renderIns(); const el = () => document.getElementById('insEruit');
    const vak = (k) => { const v = el().querySelector(`[data-eruitvak="${k}"]`); return v ? v.innerText.replace(/\s+/g, ' ').trim() : null; };
    const dicht = { totaal: el().querySelector('[data-eruittotaal]').innerText, in: vak('uitinkomen'), doel: vak('doel'), tab: !!el().querySelector('.ins-eruittab'), balk: !!el().querySelector('.ins-eruitbalk'), zin: !!el().querySelector('[data-eruitzin]'), kop2: !!el().querySelector('[data-eruitkop2]') };
    el().click(); const open = { tab: !!el().querySelector('.ins-eruittab'), balk: !!el().querySelector('.ins-eruitbalk'), uitIn: +el().querySelector('[data-eruitrij="uitinkomen"]').dataset.eruitbedrag,
      volg: [...el().querySelectorAll('[data-eruitrij]')].map((x) => x.dataset.eruitrij), tot: el().querySelector('[data-eruitrij="totaal"]').innerText.split('\n')[0], ls: localStorage.getItem('minder_eruitOpen') };
    el().querySelector('[data-eruitrij="potjes"]').click(); const sheetOpen = document.getElementById('sheetBg').classList.contains('show'), nogOpen = !!el().querySelector('.ins-eruittab'); closeSheet();
    el().querySelector('[data-eruitkop]').click(); const na = { tab: !!el().querySelector('.ins-eruittab'), ls: localStorage.getItem('minder_eruitOpen') };
    return { dicht, open, sheetOpen, nogOpen, na }; });
  console.log('V544 73 ' + JSON.stringify(R));
  /* v546 (punt 78/79), AFGELEID (de back-up van 9 dec was bij v546 niet beschikbaar): het vak vergelijkt de potjes (861 tegen 871: −10, het
     totaal van het Potjes-sheet hieronder) en draagt de verhouding (1.278 / 5.216 = 25%; 2.195 / 3.826 = 57%) */
  expect(R.dicht.in).toMatch(/^Uit inkomen €1\.278 25% van je salaris · plan \d+% potjes −€10 tegen vorige$/);
  expect(Object.assign({}, R.dicht, { in: '' })).toEqual({ totaal: '€3.473', in: '', doel: 'Uit spaargeld €2.195 57% van je spaargeld op 24 nov Inrichting woning', tab: false, balk: false, zin: false, kop2: false });
  expect(R.open.tab).toBe(true); expect(R.open.balk).toBe(true); expect(R.open.ls).toBe('1');
  expect(R.open.uitIn).toBe(1278);   // 861 + 417, zonder Zonder budget
  expect(R.open.volg.slice(0, 4)).toEqual(['potjes', 'vast', 'uitinkomen', 'zonder']);
  expect(R.open.tot).toBe('Uitgegeven');
  expect(R.sheetOpen).toBe(true); expect(R.nogOpen).toBe(true);
  expect(R.na).toEqual({ tab: false, ls: '0' });
});

test('punt 71 · 9 dec: de conclusiezin in het Potjes-sheet', async ({ page }) => {
  const d = lees(); if (!d) { test.skip(); return; }
  test.setTimeout(180000);
  await laad(page, d, '2026-12-09');
  const zin = await page.evaluate(() => { go('ins'); renderIns(); openEruitSoort('potjes'); const z = document.querySelector('[data-potzin]').innerText; closeSheet(); return z; });
  expect(zin).toBe('Je dagelijkse uitgaven liggen €86 hoger (+20%), vooral door Overig (+€106). In het totaal (−€10) valt dat weg door Belasting & boetes (−€146).');
});

for (const w of [360, 390]) {
  test(`punt 71/73 · 9 dec op ${w}px: geen bedrag breekt over twee regels, niets loopt over`, async ({ page }) => {
    const d = lees(); if (!d) { test.skip(); return; }
    test.setTimeout(180000);
    await page.setViewportSize({ width: w, height: 800 });
    await laad(page, d, '2026-12-09');
    const r = await page.evaluate(() => { const breekt = (root) => [...root.querySelectorAll('span')].filter((s) => s.style.whiteSpace === 'nowrap' && /€/.test(s.textContent) && s.getClientRects().length > 1).length;
      try { localStorage.setItem('minder_eruitOpen', '0'); } catch (_) {} go('ins'); renderIns(); const E = document.getElementById('insEruit'), dicht = E.scrollWidth - E.clientWidth;
      try { localStorage.setItem('minder_eruitOpen', '1'); } catch (_) {} renderIns(); const E2 = document.getElementById('insEruit');
      const kaart = breekt(E2.querySelector('[data-eruitzin]')), over = E2.scrollWidth - E2.clientWidth, nBed = E2.querySelector('[data-eruitzin]').querySelectorAll('span').length;
      openEruitSoort('potjes'); const z = document.querySelector('[data-potzin]'), sheet = breekt(z), nZin = z.querySelectorAll('span').length; closeSheet();
      return { dicht, over, kaart, sheet, nBed, nZin, body: document.body.scrollWidth - document.body.clientWidth }; });
    expect(r.nBed).toBeGreaterThan(0); expect(r.nZin).toBeGreaterThan(3);
    expect({ dicht: r.dicht, over: r.over, kaart: r.kaart, sheet: r.sheet, body: r.body }).toEqual({ dicht: 0, over: 0, kaart: 0, sheet: 0, body: 0 });
  });
}
