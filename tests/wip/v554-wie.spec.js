/* v554: wie roept wat aan (WIP=1). Per functie: aantal, eigen tijd, ingesloten tijd, en directe catOf/telbareTx-aanroepen. ACT = de actie. */
const { test } = require('../klok');
const S = require('../v554-stand');
test('wie', async ({ page }) => {
  test.setTimeout(600000);
  await page.setViewportSize({ width: 390, height: 844 });
  await S.laad(page, process.env.DAG || '2026-12-24', process.env.MAIN ? S.mainHtml() : null);
  const r = await page.evaluate((act) => {
    closeSheet(); const N = {}, st = [], oud = {};
    for (const x of Object.keys(window)) { const f = window[x]; if (typeof f !== 'function' || /^[A-Z]/.test(x) || !/^function|^async function/.test(Function.prototype.toString.call(f)) || /native code/.test(String(f))) continue; oud[x] = f;
      const M = N[x] = { n: 0, incl: 0, self: 0, cat: 0, tel: 0, ouders: {} };
      window[x] = function () { const p = st[st.length - 1]; M.n++; if (p) { const o = N[p.x]; if (x === 'catOf') o.cat++; if (x === 'telbareTx') o.tel++; M.ouders[p.x] = (M.ouders[p.x] || 0) + 1; }
        const me = { x, kind: 0 }; st.push(me); const t0 = performance.now(); try { return f.apply(this, arguments); } finally { const d = performance.now() - t0; st.pop(); M.incl += d; M.self += d - me.kind; if (p) p.kind += d; } }; }
    try { eval(act); } finally { for (const x in oud) window[x] = oud[x]; }
    return Object.entries(N).filter((e) => e[1].n).map(([k, v]) => [k, v.n, +v.incl.toFixed(1), +v.self.toFixed(1), v.cat, v.tel, Object.entries(v.ouders).sort((a, b) => b[1] - a[1]).slice(0, 5).map((e) => e.join(':')).join(' ')]);
  }, process.env.ACT || "save(); go('maand')");
  const top = (i, n) => r.slice().sort((a, b) => b[i] - a[i]).slice(0, n).map((x) => x.join('  ')).join('\n');
  console.log('EIGEN TIJD\n' + top(3, 45) + '\n\nCATOF DIRECT\n' + top(4, 40) + '\n\nTELBARETX DIRECT\n' + top(5, 40));
  if (process.env.F) for (const f of process.env.F.split(',')) console.log(f, JSON.stringify(r.find((x) => x[0] === f)));
});
