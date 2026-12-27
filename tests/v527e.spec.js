/* v527e: INZICHTEN TOONT DE DRIE TEGELS (Potjes, Deze week, Vaste lasten) NAAST ELKAAR, zoals de mockup (design/mockups/
   Minder_Maandkaart_Mockup_v5.html, deel 1). Alleen weergave: periodeTegelData() en weekTegelBron() zijn niet aangeraakt, de getallen
   blijven gelijk (dat toetst v527.spec.js en tests/wip/v527-export.spec.js). Deze spec toetst de LAYOUT en de statuskleur op 390px.
   Elke test zegt in zijn comment wat hij toetst en toetst die bewering. */
const { test, expect } = require('./klok');
const S = require('./v527-stand');

async function ins(page) { await page.evaluate(() => { go('ins'); renderIns(); window.scrollTo(0, 0); }); }

test('de drie tegels staan naast elkaar: gelijke bovenkant (binnen 1px) en elk ongeveer een derde van de breedte', async ({ page }) => {
  /* toetst: in de era draagt Inzichten een grid .ins-tegels met drie tegels (#insMaand, #insWeek, #insVast), met dezelfde top (y) en
     elk ~1/3 van de gridbreedte. SABOTAGE: het grid op 1 kolom zet de tegels onder elkaar en breekt de gelijke-top-eis. */
  await page.setViewportSize({ width: 390, height: 844 });
  await S.boot(page);
  await ins(page);
  const r = await page.evaluate(() => {
    const grid = document.querySelector('#s-ins .ins-tegels'); if (!grid) return null;
    const tiles = [...grid.children], rects = tiles.map((t) => t.getBoundingClientRect());
    return { n: tiles.length, ids: tiles.map((t) => t.id), tops: rects.map((x) => x.top), widths: rects.map((x) => x.width), gridW: grid.getBoundingClientRect().width };
  });
  expect(r.n).toBe(3);
  expect(r.ids).toEqual(['insMaand', 'insWeek', 'insVast']);
  expect(Math.max(...r.tops) - Math.min(...r.tops)).toBeLessThanOrEqual(1);
  for (const w of r.widths) expect(Math.abs(w - r.gridW / 3)).toBeLessThan(r.gridW * 0.1);
});

test('geen tegel en geen groot getal loopt over de rand op 390px (scrollWidth ≤ clientWidth), ook met het bedrag van €2.255 in de subregel', async ({ page }) => {
  /* toetst: de tegels en hun grote getal passen binnen hun breedte, en de body scrollt niet horizontaal. De sub draagt "van €2.255"
     (het potjesbudget van de stand). SABOTAGE: een minimumbreedte op de tegel laat de drie niet meer samen passen → body-overloop. */
  await page.setViewportSize({ width: 390, height: 844 });
  await S.boot(page);
  await ins(page);
  const r = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll('#s-ins .ins-tg')], over = (el) => el.scrollWidth - el.clientWidth;
    return { tiles: tiles.map(over), big: tiles.map((t) => { const b = t.querySelector('.tb'); return b.scrollWidth - b.clientWidth; }),
      body: document.body.scrollWidth - document.body.clientWidth, sub: document.querySelector('[data-instegel="potjes"] .ts').innerText };
  });
  /* onderhoud7 (punt 66): de sub is "tempo: tempoUit van tempo tot vandaag" (stond: "van €2.255", het potjesbudget). De overloop-eisen
     hieronder blijven; de langste vorm op de echte export van 8 dec ("tempo: €411 van €730 tot vandaag") staat in onderhoud7-export. */
  expect(r.sub).toMatch(/^tempo: €[\d.]+ van €[\d.]+ tot vandaag$/);
  expect(Math.max(...r.tiles)).toBeLessThanOrEqual(0);
  expect(Math.max(...r.big)).toBeLessThanOrEqual(0);
  expect(r.body).toBeLessThanOrEqual(1);
});

test('er staat geen donkergroene heldkaart (.ins-week) op Inzichten in de era; de week is een tegel in de card-stijl', async ({ page }) => {
  /* toetst: #s-ins draagt geen .ins-week meer; de week is #insWeek.ins-tg (de gewone tegelstijl). SABOTAGE: de week weer als heldkaart
     renderen (insWeekTegel zonder tegel-argument) brengt .ins-week terug. */
  await page.setViewportSize({ width: 390, height: 844 });
  await S.boot(page);
  await ins(page);
  const r = await page.evaluate(() => ({ hero: document.querySelectorAll('#s-ins .ins-week').length,
    weekTegel: document.querySelectorAll('#insWeek.ins-tg').length }));
  expect(r.hero).toBe(0);
  expect(r.weekTegel).toBe(1);
});

test('een tik op elke tegel opent zijn sheet; de hele tegel is de knop', async ({ page }) => {
  /* toetst: #insMaand → de Potjes-sheet, #insWeek → de week-sheet, #insVast → de Vaste-lasten-sheet. En de uitleg "tempo over de potjes
     van elke dag" staat sinds v527e in de Potjes-sheet, niet meer op de tegel. SABOTAGE: de onclick van de Potjes-tegel weghalen. */
  await page.setViewportSize({ width: 390, height: 844 });
  await S.boot(page);
  for (const [sel, sheetId] of [['#insMaand', 'insPotjesSheet'], ['#insWeek', 'weekSheet'], ['#insVast', 'insVastSheet']]) {
    await ins(page);
    await page.click(sel);
    await expect(page.locator('#' + sheetId)).toHaveCount(1);
    await page.evaluate(() => closeSheet());
  }
  const r = await page.evaluate(() => { go('ins'); renderIns();
    const tegel = document.querySelector('[data-instegel="potjes"]').innerText;
    openInsPotjesPeriode(); const sheet = document.getElementById('insPotjesSheet').innerText; closeSheet();
    return { tegel, sheet }; });
  expect(r.sheet).toMatch(/tempo over de potjes van elke dag/i);
  expect(r.tegel).not.toMatch(/tempo over de potjes van elke dag/i);
});

test('de status wisselt van kleur bij boven/onder tempo, bij een potje erover en bij een post die nog niet gezien is', async ({ page }) => {
  /* toetst: de statusregel is groen (.tlab.g) als er niets aan de hand is en amber (.tlab.w) als er iets is, voor alle drie de tegels,
     en groen en amber zijn verschillende kleuren. SABOTAGE: de tempo-status altijd groen maken. */
  await page.setViewportSize({ width: 390, height: 844 });
  const cls = (sel) => `(()=>{const e=document.querySelector('${sel} .tlab');return{cls:e.classList.contains('w')?'w':'g',col:getComputedStyle(e).color,txt:e.innerText};})()`;
  // (a) de standaardstand: de statusklasse volgt de data (tempoD, erover, achter)
  await S.boot(page);
  const def = await page.evaluate(() => { go('ins'); renderIns();
    const m = document.querySelector('#insMaand'), w = document.querySelector('#insWeek'), v = document.querySelector('#insVast');
    const c = (e) => e.querySelector('.tlab').classList.contains('w') ? 'w' : 'g';
    return { potD: +m.dataset.instempoverschil, potCls: c(m), weekErover: +w.dataset.weekerover, weekCls: c(w), vastAchter: +v.querySelector('[data-insvastachter]').dataset.insvastachter, vastCls: c(v),
      groenCol: getComputedStyle(v.querySelector('.tlab')).color }; });
  expect(def.potCls).toBe(def.potD > 0 ? 'w' : 'g');
  expect(def.weekCls).toBe(def.weekErover > 0 ? 'w' : 'g');
  expect(def.vastAchter).toBe(0);
  expect(def.vastCls).toBe('g');   // niets te betalen achterstallig op 27 nov: "alles op tijd"
  // (b) forceer boven tempo op een dag-potje → Potjes-status amber "boven tempo"
  const pot = await page.evaluate(() => { const k = periodeTegelData().dagRij[0].k, acc = TX.find((x) => x.name === 'Hiltermann Lease').acc;
    const t = { id: 'v527eovertempo', date: vandaagYMD(), amount: -3000, acc, name: 'Zzz', desc: 'BEA, BETAALPAS Zzz', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = k; save(); try { runMemoVergeten(); } catch (_) {} window._rekV = null;
    go('ins'); renderIns(); const e = document.querySelector('#insMaand .tlab'); return { cls: e.classList.contains('w') ? 'w' : 'g', col: getComputedStyle(e).color, txt: e.innerText }; });
  expect(pot.cls).toBe('w');
  expect(pot.txt).toMatch(/boven tempo/);
  expect(pot.col).not.toBe(def.groenCol);
  // (c) forceer een potje erover in de week → Deze week-status amber "erover"
  await S.boot(page);
  const wk = await page.evaluate(() => { const k = weekTegelBron(true).N.potjes[0].k, acc = TX.find((x) => x.name === 'Hiltermann Lease').acc;
    const t = { id: 'v527eweekover', date: vandaagYMD(), amount: -3000, acc, name: 'Yyy', desc: 'BEA, BETAALPAS Yyy', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = k; save(); try { runMemoVergeten(); } catch (_) {} window._rekV = null;
    go('ins'); renderIns(); const e = document.querySelector('#insWeek .tlab'); return { erover: +document.querySelector('#insWeek').dataset.weekerover, cls: e.classList.contains('w') ? 'w' : 'g', col: getComputedStyle(e).color, txt: e.innerText }; });
  expect(wk.erover).toBeGreaterThan(0);
  expect(wk.cls).toBe('w');
  expect(wk.txt).toMatch(/erover/);
  expect(wk.col).not.toBe(def.groenCol);
  // (d) een verwachte vaste last die niet gezien is (cjib) → Vaste lasten-status amber "nog niet gezien"
  /* v555 (deel 3a): verwacht do 26 nov, en een post is pas "nog niet gezien" na twee bankwerkdagen (ma 30 nov). Op 27 nov dus nog niets, op 1 dec wel */
  await S.boot(page, { cjib: true });
  expect(await page.evaluate(() => { go('ins'); renderIns(); return +document.querySelector('#insVast [data-insvastachter]').dataset.insvastachter; }), '27 nov: nog binnen de marge').toBe(0);
  await S.boot(page, { cjib: true, dag: '2026-12-01' });
  const vast = await page.evaluate(() => { go('ins'); renderIns(); const v = document.querySelector('#insVast'), e = v.querySelector('.tlab');
    return { achter: +v.querySelector('[data-insvastachter]').dataset.insvastachter, cls: e.classList.contains('w') ? 'w' : 'g', col: getComputedStyle(e).color, txt: e.innerText }; });
  expect(vast.achter).toBeGreaterThan(0);
  expect(vast.cls).toBe('w');
  expect(vast.txt).toMatch(/nog niet gezien/);
  expect(vast.col).not.toBe(def.groenCol);
});
