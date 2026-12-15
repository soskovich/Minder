/* v549 deel 0 · alleen meten. MINDER_EXPORT_15DEC=<pad> WIP=1 TZ=Europe/Amsterdam npx playwright test tests/wip/v549-meet.spec.js */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const P = process.env.MINDER_EXPORT_15DEC;
test('v549 meten', async ({ page }) => {
  if (!P) { test.skip(); return; }
  test.setTimeout(300000);
  const d = JSON.parse(fs.readFileSync(P, 'utf8'));
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await page.setViewportSize({ width: 390, height: 844 });
  await pinDatum(page, '2026-12-15');
  await page.goto('/index.html');
  await page.waitForTimeout(800);
  // sluit een eventuele pop-up
  await page.evaluate(() => { try { closeSheet(); } catch (_) {} });
  const uit = {};
  for (const [nm, sc] of [['dash', 'dash'], ['ins', 'ins'], ['vooruit', 'vooruit'], ['maand', 'maand']]) {
    await page.evaluate((s) => { go(s); }, sc);
    await page.waitForTimeout(500);
    await page.evaluate(() => { try { closeSheet(); } catch (_) {} });
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.__diep = 3; });
    uit[nm] = await page.evaluate((s) => {
      const nav = document.querySelector('.nav').getBoundingClientRect();
      const kb = document.querySelector('.grip-koopbalk'); const kbr = kb && kb.offsetParent ? kb.getBoundingClientRect() : null;
      const root = document.getElementById('s-' + s);
      const header = document.querySelector('header, .head, #head');
      const blokken = [];
      const zicht = (el) => { const st = getComputedStyle(el); return st.display !== 'none' && el.getBoundingClientRect().height > 0; };
      const walk = (el, diepte) => {
        for (const c of el.children) { if (!zicht(c)) continue; const r = c.getBoundingClientRect();
          const attrs = [...c.attributes].filter(a => a.name === 'id' || a.name.startsWith('data-') || a.name === 'class').map(a => a.name + '=' + String(a.value).slice(0, 40)).join(' ');
          const txt = c.innerText.replace(/\s+/g, ' ').trim();
          const getallen = (txt.match(/[-+−]?€\s?[\d.,]+|\d+(?:[.,]\d+)?\s?%/g) || []);
          blokken.push({ diepte, top: Math.round(r.top + scrollY), h: Math.round(r.height), attrs, tekst: txt.slice(0, 160), getallen: getallen.slice(0, 30) });
          if (diepte < (window.__diep||1) && r.height > 60 && c.children.length > 1) walk(c, diepte + 1); } };
      walk(root, 0);
      return { scrollH: document.documentElement.scrollHeight, vh: innerHeight, navTop: Math.round(nav.top), koopbalkTop: kbr ? Math.round(kbr.top) : null,
        rootTop: Math.round(root.getBoundingClientRect().top + scrollY), rootH: Math.round(root.getBoundingClientRect().height),
        headH: header ? Math.round(header.getBoundingClientRect().height) : null, blokken };
    }, sc);
  }
  uit.check = await page.evaluate(() => { const D=gripBudgetBalkData(); const e=document.getElementById('insEruit'); go('ins'); const e2=document.getElementById('insEruit'); return { bb: D && {uit:D.uit, budget:D.budget, verwacht:D.verwacht}, eruit: e2 && Object.fromEntries([...e2.attributes].map(a=>[a.name,a.value])) }; });
  fs.writeFileSync('/tmp/claude-0/s/521269883482/scratchpad/meet.json', JSON.stringify(uit, null, 1));
});
