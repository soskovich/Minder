/* v563: het icoon boven zijn label, de systeembalken in de kleur van het thema, en de schreefletter alleen op het hoofdbedrag. Geen getal. */
const fs = require('fs'), path = require('path');
const { test, expect } = require('./klok');
const S = require('./v540-stand');
const TABS = [['dash', 'Home'], ['ins', 'Inzichten'], ['vooruit', 'Plan'], ['maand', 'Grip']];
const naar = (page, tab, thema) => page.evaluate(({ tab, thema }) => { SET.theme = thema; applyTheme(); closeSheet(); go(tab); closeSheet(); }, { tab, thema });
/* elk zichtbaar element met eigen tekst in een schreefletter, in de kop, het scherm en de menubalk */
const schreef = (page) => page.evaluate(() => [...document.querySelectorAll('.app-head *,.screen.active *,.nav *')].filter((e) => e.getClientRects().length && /Georgia/.test(getComputedStyle(e).fontFamily)
  && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => ({ tekst: e.textContent.trim(), plek: ['data-totaalsaldo', 'data-eruittotaal', 'data-lagenkoptekst', 'data-kpigeldtekst', 'data-insgetal', 'data-kiestekort', 'data-gripover'].find((a) => e.hasAttribute(a)) || (e.closest('[data-bbkop]') ? 'data-bbkop' : '?') })));

for (const w of [360, 412]) test(`a · ${w}px: icoon boven label, gecentreerd en gelijk op alle vier de tabs`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 844 });
  await S.boot(page, {});
  for (const [tab] of TABS) {
    await naar(page, tab, 'prive');
    const r = await page.evaluate(() => [...document.querySelectorAll('.nav a')].map((a) => { const b = a.getBoundingClientRect(), i = a.querySelector('.i').getBoundingClientRect(), g = document.createRange(); g.selectNode(a.lastChild); const t = g.getBoundingClientRect();
      return { naam: a.textContent.trim(), midI: i.left + i.width / 2 - b.left - b.width / 2, midT: t.left + t.width / 2 - b.left - b.width / 2, iY: i.top - b.top, tY: t.top - b.top, onder: t.top - i.bottom, h: b.height, w: b.width, past: t.left >= b.left && t.right <= b.right }; }));
    expect(r.map((x) => x.naam)).toEqual(TABS.map((x) => x[1]));
    for (const x of r) { expect(Math.abs(x.midI), x.naam).toBeLessThan(1); expect(Math.abs(x.midT), x.naam).toBeLessThan(1); expect(x.onder, x.naam).toBeGreaterThanOrEqual(0); expect(x.past, x.naam).toBe(true);
      for (const k of ['iY', 'tY', 'h', 'w']) expect(Math.abs(x[k] - r[0][k]), x.naam + ' ' + k).toBeLessThan(0.5); }
    expect(await page.evaluate(() => document.querySelector('.nav').offsetHeight)).toBe(73);
  }
});

test('b · de statusbalk en de menubalk hebben in elk thema de kleur van de app-achtergrond; het manifest is creme', async ({ page }) => {
  await S.boot(page, {});
  const gezien = [];
  for (const thema of ['standaard', 'prive', 'aurora']) {
    await naar(page, 'dash', thema);
    const r = await page.evaluate(() => { const v = document.createElement('i'); v.style.color = document.querySelector('meta[name="theme-color"]').content; document.body.append(v); const meta = getComputedStyle(v).color; v.remove();
      return { meta, nav: getComputedStyle(document.querySelector('.nav')).backgroundColor, bg: getComputedStyle(document.documentElement).backgroundColor }; });
    expect(r.meta, thema).toBe(r.bg); expect(r.nav, thema).toBe(r.bg); gezien.push(r.bg);
  }
  expect(new Set(gezien).size).toBe(3);   // invoermeting: de drie thema's hebben drie achtergronden
  expect(gezien[1]).toBe('rgb(246, 242, 233)');
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.webmanifest'), 'utf8'));
  expect([m.theme_color, m.background_color]).toEqual(['#f6f2e9', '#f6f2e9']);
});

test('b2 · na herladen staat de statusbalk meteen op je bewaarde thema', async ({ page }) => {
  await S.boot(page, {});
  /* de stand zet zijn opslag bij elke laadbeurt terug; dit script draait daarna en zet je bewaarde thema erin */
  await page.addInitScript(() => { const s = JSON.parse(localStorage.getItem('minder_set') || '{}'); s.theme = 'aurora'; localStorage.setItem('minder_set', JSON.stringify(s)); });
  await page.reload();
  await page.waitForFunction(() => typeof SET !== 'undefined' && SET.theme === 'aurora');
  expect(await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content)).toBe('#0a0e17');
});

test('c · Prive: precies een schreefbedrag per tab, op zijn eigen plek; donker: geen', async ({ page }) => {
  await S.boot(page, {});
  const plek = { dash: 'data-totaalsaldo', ins: 'data-eruittotaal', vooruit: 'data-lagenkoptekst', maand: 'data-gripover' };   // v568: op Zien is het hoofdbedrag wat je overhoudt
  for (const [tab] of TABS) {
    await naar(page, tab, 'prive');
    const r = await schreef(page);
    expect(r.map((x) => x.plek), tab).toEqual([plek[tab]]);
    expect(r[0].tekst, tab).toMatch(/^-?€[\d.]+$/);
    await naar(page, tab, 'standaard');
    expect(await schreef(page), tab).toEqual([]);
  }
});

test('c2 · koppen zijn schreefloos, ook op de andere tabs van Grip en op de schermen zonder tab', async ({ page }) => {
  await S.boot(page, {});
  await naar(page, 'maand', 'prive');
  let koppen = 0;
  for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) {
    await page.evaluate((t) => { gripKiesTab(t); closeSheet(); }, t);
    koppen += await page.locator('#s-maand .hlabel').count();
    /* de budgetbalk staat alleen op Zien en Begrijpen (v549) */
    expect((await schreef(page)).map((x) => x.plek), t).toEqual(t === 'zien' ? ['data-gripover'] : t === 'begrijpen' ? ['data-bbkop'] : t === 'kiezen' && await page.locator('[data-kiestekort]').count() ? ['data-kiestekort'] : []);   // v565: het tekort op Kiezen
  }
  expect(koppen).toBeGreaterThan(3);      // invoermeting: er staan koppen
  for (const s of ['vermogen', 'set', 'tx', 'logboek']) { await naar(page, s, 'prive'); expect(await schreef(page), s).toEqual([]); }
});

test('c3 · de maandkaart van een afgesloten maand draagt het schreefbedrag; de budgetbalk houdt zijn tekst', async ({ page }) => {
  await S.boot(page, {});
  await naar(page, 'ins', 'prive');
  await page.evaluate(() => { curMonth = '2026-10'; renderIns(); });
  expect(await page.locator('#insMaand[data-insmaand="af"]').count()).toBe(1);   // invoermeting
  expect((await schreef(page)).map((x) => x.plek)).toEqual(['data-insgetal']);
  const r = await page.evaluate(() => { const D = gripBudgetBalkData(), m = (kop) => { const d = document.createElement('div'); d.innerHTML = budgetBalkHtml(Object.assign({}, D, { kop })); const k = d.querySelector('[data-bbkop]'); return [k.textContent, (k.querySelector('.hoofdbedrag') || {}).textContent || null]; };
    return [m('€1.937 onder'), m('€12 boven'), m('op budget')]; });
  expect(r).toEqual([['€1.937 onder', '€1.937'], ['€12 boven', '€12'], ['op budget', null]]);
});
