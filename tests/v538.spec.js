/* v538 · Plan › Fundament › <dure schuld>: wat extra aflossen doet, in een vaste set scenario's.
 * Op tests/v538-stand.js (4 dec, GECONSTRUEERD): Auto Lease rest EUR 12.018,88 na de termijn van november, EUR 537,33, 10,5%, eerste
 * termijn december 2026; vakantiegeld EUR 1.185 in december; beleggingsinleg EUR 200 per periode; Kosten Koper zonder antwoord.
 *   TZ=Europe/Amsterdam npx playwright test tests/v538.spec.js
 * Elk scenario wordt hier ONAFHANKELIJK nagerekend met een eigen annuïteitslus (eerst de extra aflossing van die maand, dan de rente
 * over wat er staat, dan de termijn), binnen EUR 5 en 0 maanden.
 * a: A/B/C op de gemelde getallen (jan 2029 ≈1.415, okt 2028 ≈1.179, mei 2028 ≈1.006), en A is de datum van schuldVrij().
 * b: D: 3 x de plan-inleg van Beschermen, naar beneden op EUR 500, in de maand na de vol-datum van het noodfonds.
 * c: E = B + C; zonder eenmalig inkomen geen B en geen E; zonder beleggingsinleg geen C en geen E.
 * d: nooit iets uit het noodfonds onder de norm: een buffer die nooit vol raakt geeft geen D, en geen scenario heeft het noodfonds als bron.
 * e: leenruimte alleen met een woningdoel; de vraag "Is dit voor een woning?" een keer, zonder selectie.
 * f: het sheet: niets voorgeselecteerd; een tik toont tijdlijn, getallen en de uitleg (geen winst).
 * g: een keuze maakt een afspraak van de juiste soort, gemeten aan de gekoppelde termijnen; blok 3 en Terugblik.
 * h: de kaart op Plan en de breedte op 360 en 390 px. */
const { test, expect } = require('./klok');
const S = require('./v538-stand');

const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const ymPlus = (ym, k) => { const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
/* de eigen lus: maand 0 = de eerste termijn */
function reken(rest, per, jr, een, pm, vanK) { const r = jr / 100 / 12; let s = rest, rente = 0, k = 0;
  while (s > 0.005) { const e = Math.min(s, ((een || {})[k] || 0) + (pm && k >= vanK ? pm : 0)); s -= e; if (s <= 0.005) { k++; break; }
    const ri = s * r; rente += ri; s = s + ri - Math.min(s + ri, per); k++; }
  return { n: k, rente }; }
const REST = 12018.88, PER = 537.33, JR = 10.5, START = '2026-12';
const laatste = (n) => ymPlus(START, n - 1);
const lees = (page) => page.evaluate(() => { const S = aflosScenarios('lease'); return S && { start: S.start, rest: S.rest, V: S.V.ym, lijst: S.lijst.map((s) => ({ k: s.k, bron: s.bron, laatste: s.laatste, vrij: s.vrij, rente: s.rente, scheelt: s.scheelt, mnd: s.mnd, een: s.een || null, pm: s.pm || null })), lr: S.leenruimte && S.leenruimte.bedrag }; });

test('a · A, B en C: de gemelde getallen, onafhankelijk nagerekend', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  const r = await lees(page);
  expect(r.start, 'eerste termijn: december (de termijn van december is nog niet betaald)').toBe(START);
  expect(r.rest).toBeCloseTo(REST, 2);
  const A = reken(REST, PER, JR), B = reken(REST, PER, JR, { 0: 1000 }), C = reken(REST, PER, JR, null, 200, 1);
  const k = (x) => r.lijst.find((s) => s.k === x);
  expect(k('A').laatste).toBe('2029-01'); expect(laatste(A.n)).toBe('2029-01');
  expect(k('A').laatste, 'A is de datum van schuldVrij()').toBe(r.V);
  expect(Math.abs(k('A').rente - A.rente)).toBeLessThan(5); expect(Math.abs(k('A').rente - 1415)).toBeLessThan(5);
  expect(k('B').laatste).toBe(laatste(B.n)); expect(k('B').laatste).toBe('2028-10');
  expect(Math.abs(k('B').rente - B.rente)).toBeLessThan(5); expect(Math.abs(k('B').rente - 1179)).toBeLessThan(5);
  expect(k('B').een).toEqual({ ym: '2026-12', bedrag: 1000 });
  expect(k('C').laatste).toBe(laatste(C.n)); expect(k('C').laatste).toBe('2028-05');
  expect(Math.abs(k('C').rente - C.rente)).toBeLessThan(5); expect(Math.abs(k('C').rente - 1006)).toBeLessThan(5);
  expect(k('C').pm).toEqual({ ym: '2027-01', bedrag: 200 });
  for (const x of ['B', 'C']) { const s = k(x); expect(s.mnd, `${x}: maanden eerder`).toBe(A.n - (x === 'B' ? B.n : C.n)); expect(Math.abs(s.scheelt - (A.rente - (x === 'B' ? B.rente : C.rente)))).toBeLessThan(5); expect(s.vrij).toBe(ymPlus(s.laatste, 1)); }
  expect(k('A').vrij).toBe('2029-02');
});

test('b · D: bedrag volgens de regel, in de maand na de vol-datum, uitkomst nagerekend', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  const inv = await page.evaluate(() => { const nf = allocatePlan().find((p) => p.type === 'noodfonds'); const T = lagenTegelData(); const b = T.lagen.find((l) => l.k === 'beschermen');
    return { eta: nf.eta, plan: Math.round(+b.plan || 0), alloc: Math.round(nf.alloc), nu: thisYM() }; });
  expect(inv.eta, 'invoer: het noodfonds raakt vol in de projectie').toBeGreaterThan(0);
  const vol = ymPlus(inv.nu, inv.eta - 1), dYm = ymPlus(vol, 1), plan = inv.plan > 0 ? inv.plan : inv.alloc;
  const r = await lees(page); const D = r.lijst.find((s) => s.k === 'D');
  expect(D, 'D bestaat').toBeTruthy();
  expect(D.een.ym, 'de maand na de vol-datum van het noodfonds').toBe(dYm);
  expect(D.een.ym > vol, 'nooit voor of op de vol-datum').toBe(true);
  /* de restschuld op dat moment, met de eigen lus */
  let s = REST; const rr = JR / 100 / 12; const K = (() => { const [y1, m1] = START.split('-').map(Number), [y2, m2] = dYm.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); })();
  for (let i = 0; i < K; i++) { const ri = s * rr; s = s + ri - Math.min(s + ri, PER); }
  const bedrag = Math.min(Math.floor(3 * plan / 500) * 500, Math.floor(s * 100) / 100);
  expect(D.een.bedrag).toBe(bedrag);
  console.log(`V538 D: plan ${plan} x 3 = ${3 * plan} -> ${bedrag} in ${dYm} (vol ${vol})`);
  const R = reken(REST, PER, JR, { [K]: bedrag });
  expect(D.laatste).toBe(laatste(R.n)); expect(Math.abs(D.rente - R.rente)).toBeLessThan(5);
  expect(D.laatste).toBe('2028-02'); expect(Math.abs(D.rente - 565)).toBeLessThan(5);
});

test('c · E = B + C; zonder bron valt een scenario weg', async ({ page }) => {
  test.setTimeout(160000);
  await S.boot(page, {});
  let r = await lees(page); const E = r.lijst.find((s) => s.k === 'E'), RE = reken(REST, PER, JR, { 0: 1000 }, 200, 1);
  expect(E.laatste).toBe(laatste(RE.n)); expect(E.laatste).toBe('2028-04'); expect(Math.abs(E.rente - RE.rente)).toBeLessThan(5);
  expect(r.lijst.map((s) => s.k)).toEqual(['A', 'B', 'C', 'D', 'E']);
  await S.boot(page, { vakantie: false });
  r = await lees(page); expect(r.lijst.map((s) => s.k), 'zonder eenmalig inkomen: geen B en geen E').toEqual(['A', 'C', 'D']);
  await S.boot(page, { inleg: false });
  expect(await page.evaluate(() => fundamentLopendeInleg()), 'invoer: geen beleggingsinleg').toBe(0);
  r = await lees(page); expect(r.lijst.map((s) => s.k), 'zonder beleggingsinleg: geen C en geen E').toEqual(['A', 'B', 'D']);
  await page.evaluate(() => { closeSheet(); openAflossen('lease'); });
  expect(await page.evaluate(() => document.querySelectorAll('#aflosSheet [data-aflossc="C"]').length), 'C staat niet in het sheet').toBe(0);
});

test('d · nooit iets uit het noodfonds onder de norm', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, { nfDoel: 900000 });
  await page.evaluate(() => { SET.nfToegewezen = 0; save(); });
  const inv = await page.evaluate(() => { const nf = allocatePlan().find((p) => p.type === 'noodfonds'); return { eta: nf.eta, m: bufferMaanden(), norm: bufferNorm(), C: !!aflosBronC(), B: !!aflosBronB('2026-12') }; });
  expect(inv.m < inv.norm, 'invoer: de buffer staat onder de norm').toBe(true);
  expect(inv.B && inv.C, 'invoer: de andere bronnen bestaan wel').toBe(true);
  const r = await lees(page);
  expect(r.lijst.find((s) => s.k === 'D'), 'buffer onder de norm en niet vol voor de lease af is: geen D').toBeFalsy();
  expect(r.lijst.map((s) => s.k)).toEqual(['A', 'B', 'C', 'E']);
  for (const s of r.lijst) expect(s.bron, `${s.k}: geen bron uit het noodfonds`).not.toMatch(/noodfonds|buffer/i);
});

test('e · leenruimte alleen met een woningdoel; de vraag een keer, zonder selectie', async ({ page }) => {
  test.setTimeout(160000);
  await S.boot(page, {});
  await page.evaluate(() => { openAflossen('lease'); });
  expect(await page.evaluate(() => !!document.querySelector('#aflosSheet [data-leenruimte]')), 'geen woningdoel: geen leenruimte').toBe(false);
  /* de vraag in de doel-editor */
  await page.evaluate(() => { closeSheet(); openGoal('kk'); });
  const q = await page.evaluate(() => { const v = document.querySelector('[data-goalwoningvraag]'); return v && { tekst: v.innerText, knoppen: [...v.querySelectorAll('[data-goalwoningantw]')].map((b) => ({ k: b.getAttribute('data-goalwoningantw'), cls: b.className, pressed: b.getAttribute('aria-pressed') })) }; });
  expect(q && q.tekst).toMatch(/Is dit voor een woning\?/);
  expect(q.knoppen.map((b) => b.k)).toEqual(['ja', 'nee']);
  expect(new Set(q.knoppen.map((b) => b.cls)).size, 'ja en nee wegen even zwaar').toBe(1);
  expect(q.knoppen.every((b) => b.cls === 'btn sec' && !b.pressed), 'niets voorgeselecteerd').toBe(true);
  expect(await page.evaluate(() => SET.goals.find((g) => g.id === 'kk').woning), 'openen schrijft niets').toBeUndefined();
  await page.click('[data-goalwoningantw="ja"]');
  expect(await page.evaluate(() => SET.goals.find((g) => g.id === 'kk').woning)).toBe(true);
  expect(await page.evaluate(() => !!document.querySelector('[data-goalwoningvraag]')), 'na het antwoord geen vraag meer').toBe(false);
  await page.evaluate(() => { closeSheet(); openGoal('kk'); });
  expect(await page.evaluate(() => !!document.querySelector('[data-goalwoningvraag]')), 'een keer: opnieuw openen vraagt niet weer').toBe(false);
  await page.evaluate(() => { const v = document.getElementById('gNaam'); saveGoal('kk'); });
  expect(await page.evaluate(() => SET.goals.find((g) => g.id === 'kk').woning), 'opslaan houdt het antwoord').toBe(true);
  await page.evaluate(() => { closeSheet(); openAflossen('lease'); });
  const lr = await page.evaluate(() => { const e = document.querySelector('#aflosSheet [data-leenruimte]'); return e && { b: +e.getAttribute('data-leenruimte'), t: e.innerText }; });
  const r = 0.04 / 12, f = r / (1 - Math.pow(1 + r, -360)), X = Math.floor(PER / f / 5000) * 5000;
  expect(lr && lr.b).toBe(X); expect(X, '537,33 / 0,0047742 = 112.550, op EUR 5.000 naar beneden (v538b)').toBe(110000);
  expect(lr.t).toMatch(/Zolang Auto Lease loopt, telt een bank €537 per maand mee als vaste last\. Dat verlaagt je maximale hypotheek met ≈ €110\.000/);
  expect(lr.t).toMatch(/indicatief: bij 4% over 30 jaar; een adviseur rekent het precies/);
  expect(lr.t).toMatch(/leenruimte weer volledig vanaf\s+feb 2029/);
  await page.click('#aflosSheet [data-aflossc="C"]');
  expect(await page.evaluate(() => document.querySelector('#aflosSheet [data-leenruimtevrij]').getAttribute('data-leenruimtevrij')), 'per scenario').toBe('2028-06');
  /* nee: geen woningdoel, geen leenruimte */
  await S.boot(page, { woning: false });
  await page.evaluate(() => { openAflossen('lease'); });
  expect(await page.evaluate(() => !!document.querySelector('#aflosSheet [data-leenruimte]')), 'nee: geen leenruimte').toBe(false);
});

test('f · het sheet: niets voorgeselecteerd; een tik toont de getallen en de uitleg', async ({ page }) => {
  test.setTimeout(120000);
  await S.boot(page, {});
  await page.evaluate(() => { openAflossen('lease'); });
  const v = await page.evaluate(() => ({ gekozen: document.querySelectorAll('#aflosSheet [data-aflosgekozen]').length, detail: !!document.querySelector('#aflosDetail'), leeg: !!document.querySelector('[data-aflosgeenkeuze]'),
    stand: document.querySelector('[data-aflosstand]').innerText, n: document.querySelectorAll('#aflosSheet [data-aflossc]').length }));
  expect(v.gekozen, 'geen scenario voorgeselecteerd').toBe(0);
  expect(v.detail).toBe(false); expect(v.leeg).toBe(true); expect(v.n).toBe(5);
  expect(v.stand).toMatch(/restschuld nu\s+€12\.019/); expect(v.stand).toMatch(/termijn\s+€537,33 per maand/); expect(v.stand).toMatch(/rente nu\s+≈ €105 per maand/);
  await page.click('#aflosSheet [data-aflossc="C"]');
  const d = await page.evaluate(() => { const e = document.querySelector('#aflosDetail'); const g = (k) => e.querySelector(`[data-aflosdet="${k}"]`); return { k: e.getAttribute('data-aflosdetail'), t: e.innerText, laatste: g('laatste').getAttribute('data-v'), vrij: g('vrij').getAttribute('data-v'), mnd: +g('scheelt').getAttribute('data-mnd'), tl: !!e.querySelector('[data-aflostijdlijn]'), versch: e.querySelector('[data-aflosverschil]') && +e.querySelector('[data-aflosverschil]').getAttribute('data-aflosverschil') }; });
  expect(d.k).toBe('C'); expect(d.laatste).toBe('2028-05'); expect(d.vrij).toBe('2028-06'); expect(d.mnd).toBe(8); expect(d.tl).toBe(true); expect(d.versch).toBe(8);
  expect(d.t).toMatch(/Het extra geld is geen winst; de winst is de rente die je niet betaalt, plus de €537 per maand die eerder vrijkomt/);
  expect(d.t).toMatch(/bron\s+je beleggingsinleg/);
  expect(await page.evaluate(() => (SET.afspraken || []).filter((a) => a.soort === 'aflossen').length), 'een tik schrijft niets').toBe(0);
  await page.click('#aflosSheet [data-aflossc="A"]');
  const a = await page.evaluate(() => document.querySelector('#aflosDetail').innerText);
  expect(a).toMatch(/Je doet niets extra\. Auto Lease is in jan 2029 klaar; vanaf feb 2029 komt €537 per maand vrij\./);
  expect(await page.evaluate(() => !!document.querySelector('#aflosDetail [data-aflosafspreek]')), 'A is geen afspraak').toBe(false);
  const tekst = await page.evaluate(() => document.querySelector('#aflosSheet').innerText);
  expect(tekst).not.toMatch(/[!—]/);
});

test('g · een keuze wordt een afspraak van de juiste soort, gemeten aan de gekoppelde termijnen', async ({ page }) => {
  test.setTimeout(160000);
  await S.boot(page, {});
  await page.evaluate(() => { openAflossen('lease'); });
  await page.click('#aflosSheet [data-aflossc="C"]'); await page.click('#aflosDetail [data-aflosafspreek="C"]');
  let A = await page.evaluate(() => (SET.afspraken || []).filter((a) => a.soort === 'aflossen').map((a) => ({ vorm: a.vorm, bedrag: a.bedrag, van: a.van, tot: a.tot, schuld: a.schuld, klasse: afspraakKlasse(a), stand: afspraakStand(a).status })));
  expect(A).toEqual([{ vorm: 'vast', bedrag: 200, van: '2027-01', tot: '2028-05', schuld: 'lease', klasse: 'vanzelf', stand: 'loopt' }]);
  await page.evaluate(() => { openAflossen('lease'); });
  expect(await page.evaluate(() => document.querySelectorAll('#aflosSheet [data-aflosgekozen]').length), 'ook na een afspraak niets voorgeselecteerd').toBe(0);
  expect(await page.evaluate(() => !!document.querySelector('#aflosSheet [data-aflosafspraak]')), 'de afspraak staat in het sheet').toBe(true);
  await page.click('#aflosSheet [data-aflossc="B"]'); await page.click('#aflosDetail [data-aflosafspreek="B"]');
  A = await page.evaluate(() => (SET.afspraken || []).filter((a) => a.soort === 'aflossen' && a.vorm === 'eenmalig').map((a) => ({ bedrag: a.bedrag, van: a.van, tot: a.tot, stand: afspraakStand(a).status })));
  expect(A).toEqual([{ bedrag: 1000, van: '2026-12', tot: '2026-12', stand: 'loopt' }]);
  /* de meting: een gekoppelde betaling van termijn + 1.000 in december */
  await page.evaluate(() => { const t = { id: 'v538dec', date: '2026-12-03', amount: -1537.33, acc: TX[0].acc, name: 'Hiltermann Lease', desc: 'Hiltermann Lease extra', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); SET.schuldKoppel[t.id] = 'lease'; save(); });
  const st = await page.evaluate(() => { const a = SET.afspraken.find((x) => x.soort === 'aflossen' && x.vorm === 'eenmalig'); return afspraakStand(a); });
  expect(st.status).toBe('gezien'); expect(st.feit).toMatch(/€1\.000 extra afgelost in december/);
  /* blok 3 op Kiezen en de Terugblik lezen dezelfde afspraak */
  const blok3 = await page.evaluate(() => { closeSheet(); go('maand'); window._gripTab = 'kiezen'; renderMaand(); return [...document.querySelectorAll('[data-afspaflossen]')].map((e) => e.getAttribute('data-afspvorm')); });
  expect(blok3.sort()).toEqual(['eenmalig', 'vast']);
  /* de Terugblik leest dezelfde afspraak via afspraakStand() en afspraakKlasse() zodra de periode is afgesloten (terugKeuzes) */
  expect(await page.evaluate(() => SET.afspraken.filter((a) => a.soort === 'aflossen').every((a) => afspraakKlasse(a) === 'vanzelf' && !!afspraakStand(a)))).toBe(true);
});

test('h · de kaart op Plan, en de breedte op 360 en 390 px', async ({ page }) => {
  test.setTimeout(160000);
  for (const w of [360, 390]) {
    await page.setViewportSize({ width: w, height: 800 });
    await S.boot(page, { woning: true });
    await page.evaluate(() => { go('vooruit'); });
    const k = await page.evaluate(() => { const e = document.querySelector('#planFundament [data-planfundschuld="lease"]'); return e && e.innerText; });
    expect(k).toMatch(/Auto Lease/); expect(k).toMatch(/af in jan 2029/);
    expect(await page.evaluate(() => document.querySelectorAll('#planFundament [data-planfundschuld]').length), 'alleen de dure schuld (DUO 0% niet)').toBe(1);
    await page.click('#planFundament [data-planfundschuld="lease"]');
    await page.click('#aflosSheet [data-aflossc="E"]');
    const ov = await page.evaluate(() => { const s = document.querySelector('#sheet'); const r = s.getBoundingClientRect(); return [...s.querySelectorAll('#aflosSheet *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > r.right + 1 || b.left < r.left - 1); }).length; });
    expect(ov, `geen overloop op ${w}px`).toBe(0);
  }
});
