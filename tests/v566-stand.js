/* v566: GECONSTRUEERD op tests/v557-stand.js (klok 22 dec 2026, salaris 5.216 op 21 dec); verzonnen namen en bedragen, niets uit een back-up.
   o.vragen = precies zoveel open vragen: de eerste blijven staan, de rest staat op "Niet meer tonen" (de eigen weg van de app).
   o.split = een salaris met EUR 216 extra; o.dubbel = een betaling die twee keer binnenkwam met een andere schrijfwijze. */
const S = require('./v557-stand');
async function boot(page, o) {
  o = o || {}; await S.boot(page, o);
  await page.evaluate((o) => {
    const vers = () => { save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null; };
    const t0 = TX.find((t) => t.amount < 0 && t.acc);
    const bij = (x) => { const t = Object.assign({ typ: '', ref: '', accName: '', refNums: [], src: 'psd2', acc: t0.acc }, x); categorize(t); TX.push(t); return t; };
    if (o.split) { const s = TX.filter((t) => t.amount > 5000).sort((a, b) => b.date.localeCompare(a.date))[0]; SET.salSplit = { vast: 5000, key: recurKey(s), naam: 'Werkgever', vergAan: true, vergMax: 100, marge: 0 }; for (const x of salSplitStortingen(45)) if (x.id !== s.id) SET.salSplitAntw = Object.assign({}, SET.salSplitAntw, { [x.id]: { verg: 216 } }); }
    if (o.dubbel) { bij({ date: '2026-12-15', amount: -26, name: 'Cafe Jan & Piet', desc: 'Cafe Jan & Piet PMNT' }); bij({ date: '2026-12-15', amount: -26, name: 'Cafe Jan _ Piet', desc: 'Cafe Jan _ Piet PMNT' }); }
    if (o.lang) bij({ date: '2026-12-22', amount: -12345.67, name: 'Stichting Voorbeeld voor Buitengewoon Lange Namen en Omschrijvingen Nederland', desc: 'Stichting Voorbeeld voor Buitengewoon Lange Namen PMNT' });
    TX.sort((a, b) => a.date.localeCompare(b.date)); vers();
    if (o.vragen != null) { SET.nietTonen = {}; vers(); const T = gegevensTelling(), L = T.Q.map((q) => [q.qkey, '']).concat(T.G.map((x) => [x.id, nietTonenV(x)])); for (const [id, v] of L.slice(o.vragen)) SET.nietTonen[id] = { reden: 'niet', op: vandaagYMD(), naam: id, v }; vers(); }
    SET.theme = 'prive'; applyTheme(); closeSheet(); go('dash'); render(); closeSheet();
  }, o);
}
/* grotere letters op de telefoon: elke tekstmaat maal 1,3 */
const groot = (page) => page.evaluate(() => { const E = [...document.querySelectorAll('.app-head,.app-head *,.screen.active,.screen.active *,.nav,.nav *')].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]); for (const [e, f] of E) e.style.fontSize = f * 1.3 + 'px'; });
/* alle zichtbare tekst in een vak: loopt iets over de rand van het scherm, en liggen twee stukken tekst over elkaar? Wat met een ellipsis wordt afgekapt telt voor het zichtbare deel. */
const botsing = (page, sel) => page.evaluate((sel) => { const R = [], uit = [];
  for (const w of document.querySelectorAll(sel)) { const T = document.createTreeWalker(w, 4); let n; while ((n = T.nextNode())) { if (!n.data.trim()) continue; const e = n.parentElement; if (!e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') continue; const g = document.createRange(); g.selectNodeContents(n); let kl = -1e9, kr = 1e9; for (let p = e; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible' && getComputedStyle(p).display !== 'inline') { const b = p.getBoundingClientRect(); kl = Math.max(kl, b.left); kr = Math.min(kr, b.right); }
      for (const r of g.getClientRects()) if (r.width > 1 && r.height > 1 && Math.min(r.right, kr) - Math.max(r.left, kl) > 1) R.push({ n, t: n.data.trim().slice(0, 30), l: Math.max(r.left, kl), r: Math.min(r.right, kr), b: r.top + r.height * 0.15, o: r.bottom - r.height * 0.15 }); } }
  const W = document.documentElement.clientWidth; for (const a of R) if (a.l < -0.5 || a.r > W + 0.5) uit.push('rand: ' + a.t);
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.n !== b.n && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.o, b.o) - Math.max(a.b, b.b) > 1) uit.push(`over elkaar: ${a.t} / ${b.t}`); }
  return { n: R.length, uit }; }, sel);
module.exports = Object.assign({}, S, { boot, groot, botsing });
