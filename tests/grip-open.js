/* v551 (deel 2): Kiezen, Terugblik en Wat nu opvalt staan sinds punt 90 in dichte rijen (vak(), <details>); innerText leest een dichte rij niet.
   Een spec die tekst uit die tabs las, opent eerst alles (de migratie "eerst openen, bewering gelijk", zoals v549/v549c). Na elke renderMaand
   gaan alle <details> in #gripInhoud open (en sinds v551b ronde 2 de kopregel met de tegels, #gripKopRegel), zonder dat de stand in localStorage verandert (ontoggle eraf). Gebruik: require('./grip-open').alles(test). */
const WRAP = () => { const open = () => { try { const g = document.getElementById('gripInhoud'); if (!g || !['kiezen', 'terugblik'].includes(g.getAttribute('data-griptabinhoud'))) return; const k = document.getElementById('gripKopRegel'); for (const d of [...g.querySelectorAll('details')].concat(k ? [k] : [])) { d.removeAttribute('ontoggle'); d.open = true; } } catch (_) {} };
  const wrap = () => { if (typeof window.renderMaand !== 'function' || window.renderMaand.__open) return; const o = window.renderMaand; const w = function () { const r = o.apply(this, arguments); open(); return r; }; w.__open = true; w.toString = () => o.toString(); window.renderMaand = w;   /* een bronzoekende test (kaalUit) leest de echte renderMaand */ };
  document.addEventListener('DOMContentLoaded', wrap); window.addEventListener('load', wrap); };
function alles(test) { test.beforeEach(async ({ page }) => { await page.addInitScript(WRAP); }); }
module.exports = { alles, WRAP };
