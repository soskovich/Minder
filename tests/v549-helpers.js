/* v549 · gedeelde lader voor de back-up van 15 dec (MINDER_EXPORT_15DEC), klok 15 dec, 390 x 844. De back-up staat nooit in de repo. */
const fs = require('fs');
const { pinDatum } = require('./vaste-dag');
const lees = () => { const p = process.env.MINDER_EXPORT_15DEC; return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
async function laad(page, d, w, h, pre, dag) {
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript(([o, pre]) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); if (pre) for (const k in pre) localStorage.setItem(k, pre[k]); sessionStorage.setItem('rep', '1'); } }, [ls, pre || null]);
  await page.setViewportSize({ width: w || 390, height: h || 844 });
  await pinDatum(page, dag || '2026-12-15');
  await page.goto('/index.html');
  await page.waitForTimeout(400);
  await page.evaluate(() => { try { closeSheet(); } catch (_) {} });
}
async function naar(page, s) { await page.evaluate((s) => { go(s); }, s); await page.waitForTimeout(250); await page.evaluate(() => { try { closeSheet(); } catch (_) {} }); await page.waitForTimeout(150); }
/* de onderkant van de zichtbare inhoud tegen de grens (de onderbalk, of op Grip de koopbalk) */
const pas = (page, s) => page.evaluate((s) => { const root = document.getElementById('s-' + s); let max = 0;
  const kb = document.getElementById('gripKoopbalk'), nav = document.querySelector('.nav');
  const grens = s === 'maand' && kb ? kb.getBoundingClientRect().top : nav.getBoundingClientRect().top;
  for (const el of root.querySelectorAll('*')) { if (el.closest('#gripKoopbalk')) continue; const dt = el.closest('details'); if (dt && !dt.open && !el.closest('summary')) continue;   /* een dichte sectie: Chromium geeft de inhoud wel een box, maar tekent hem niet */ const r = el.getBoundingClientRect(), cs = getComputedStyle(el); if (r.height > 0 && r.width > 0 && cs.visibility !== 'hidden') max = Math.max(max, r.bottom - parseFloat(cs.paddingBottom || 0) - parseFloat(cs.borderBottomWidth || 0)); }   /* de opvulling onder een blok (bij Grip de ruimte voor de koopbalk) is geen inhoud */
  return { bodem: Math.round(max), grens: Math.round(grens), scrollH: document.documentElement.scrollHeight, clientH: document.documentElement.clientHeight }; }, s);
/* elk bedrag dat over twee regels breekt: per tekstknoop met een euroteken de rects van het bedrag */
const breuken = (page, s) => page.evaluate((s) => { const root = document.getElementById(s === 'sheet' ? 'sheet' : 's-' + s), uit = [];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.nodeValue; const re = /[-+−]?\s?€\s?[\d.,]+/g; let m;
    while ((m = re.exec(t))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const R = [...r.getClientRects()].filter((x) => x.width > 0); if (!R.length) continue;
      const tops = new Set(R.map((x) => Math.round(x.top))); if (tops.size > 1) uit.push(m[0] + ' in ' + t.slice(0, 60)); } }
  return uit; }, s);
/* onderhoud 12 (punt 2): na laden heeft geen element met hoogte > 0 zijn onderkant onder de viewport, behalve de vaste onderbalk en de
   koopbalk (position: fixed, en wat erin staat). Anders dan pas() slaat dit de inhoud van een dichte sectie NIET over: die mag geen hoogte
   hebben (gemeten door de gebruiker op Grip: de dichte kaart "Je salarisverdeling" met een knop en een kleine regel tot 928 px, zonder
   tekst). html en body vallen erbuiten: hun hoogte is de scrollHeight, en die toetst pas(). */
const onderViewport = (page, s) => page.evaluate((s) => { const root = document.getElementById('s-' + s), vh = innerHeight, uit = [];
  const vast = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') return true; return false; };
  for (const el of [root, ...root.querySelectorAll('*')]) { const r = el.getBoundingClientRect(); if (!(r.height > 0 && r.width > 0)) continue;
    const bodem = r.bottom + scrollY; if (bodem <= vh + 0.5 || vast(el)) continue;
    uit.push(`${el.tagName}.${String(el.className || '').trim().replace(/\s+/g, '.')}${el.closest('details') ? ' in ' + (el.closest('details').getAttribute('data-vak') || 'details') + (el.closest('details').open ? '' : ' (dicht)') : ''} tot ${Math.round(bodem)}`); }
  return uit.slice(0, 8); }, s);
/* v567 (ronde 2): Home scrolt met vragen erbij (het ontwerp van v566). Wat telt is dat het totaal saldo en de bovenste vraag helemaal binnen het eerste
   scherm staan, boven de onderbalk. vraag = null zonder open vragen. */
const homeEerst = (page) => page.evaluate(() => { scrollTo(0, 0); const b = (s) => { const e = document.querySelector('#s-dash ' + s); if (!e) return null; const r = e.getBoundingClientRect(); return r.height > 0 ? Math.round(r.bottom) : null; };
  return { saldo: b('[data-totaalsaldo]'), vraag: b('[data-vraagrij]'), n: +((document.getElementById('homeVragen') || { dataset: {} }).dataset.vragenn || 0), grens: Math.round(document.querySelector('.nav').getBoundingClientRect().top) }; });
const homeFout = (h) => [h.saldo == null ? 'Home: geen totaal saldo' : h.saldo > h.grens ? `Home: totaal saldo eindigt op ${h.saldo}, onder het eerste scherm (${h.grens})` : null,
  h.n > 0 && h.vraag == null ? 'Home: open vragen maar geen vraag in beeld' : h.vraag != null && h.vraag > h.grens ? `Home: de bovenste vraag eindigt op ${h.vraag}, onder het eerste scherm (${h.grens})` : null].filter(Boolean);
module.exports = { homeEerst, homeFout, lees, laad, naar, pas, breuken, onderViewport };
