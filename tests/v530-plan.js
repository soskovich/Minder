/* v567 (ronde 2): wat v530 e op Plan toetst, gedeeld door de test op de back-up van 29 nov (v530.spec.js) en zijn tegenhanger met verzonnen bedragen
   (v567.spec.js). lees() leest de zin en de uitklap per laag en daarnaast de functies die niet onder test staan; toets() legt ze naast elkaar. */
const LAGEN = ['beschermen', 'reserveren', 'doelen', 'groeien'];
const lees = (page) => page.evaluate((LAGEN) => {
  closeSheet(); go('vooruit'); renderVooruit();
  const T = lagenTegelData(), L = lagenData(), M = (v) => (Math.round(v * 10) / 10).toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), uit = { lagen: {} };
  for (const k of LAGEN) { const e = document.querySelector(`#s-vooruit [data-laag="${k}"]`), d = e.querySelector('.ldet'), K = lagenKpi(k), l = T.lagen.find((x) => x.k === k), w = (s) => { const x = d.querySelector(s + ' .w'); return x ? x.textContent.replace(/\s+/g, ' ').trim() : null; };
    uit.lagen[k] = { zinnen: [...e.querySelectorAll('.ls')].map((x) => x.textContent), soort: e.querySelector('.ls').dataset.laagzin, dicht: d.offsetHeight === 0, kpi: d.querySelectorAll('[data-lagenkpi]').length, deze: w('[data-lagenkpi]'), plan: l.plan, gestort: l.gestort, stand: l.stand,
      buffer: w('[data-lagenkpitekst]'), vol: w('[data-laagvol]'), vrij: w('[data-laagvrijdoel]'), achter: d.querySelectorAll('[data-lagenkpiachter]').length,
      K: { buffer: K.mnd != null ? `${M(K.mnd)} van ${K.norm} ${K.norm === 1 ? 'maand' : 'maanden'}` : null, vol: K.vol || null, graad: K.graad, achter: (K.achterL || []).length, gespaard: K.gespaard } }; }
  uit.vrij = `${euro0(L.doelen)} van ${euro0(uit.lagen.doelen.K.gespaard)}`; uit.stort = lagenStortTekst(uit.lagen.groeien.gestort, uit.lagen.groeien.plan);
  uit.regels = [...document.querySelectorAll('#planLagenKaart .lregel')].map((e) => e.textContent).join(' | '); uit.tekst = document.getElementById('s-vooruit').textContent; uit.flag = document.querySelectorAll('#s-vooruit [data-doelenvol],#s-vooruit [data-kpivol]').length;
  openLagenKpi('reserveren'); uit.sheet = document.getElementById('sheet').textContent; closeSheet(); return uit; }, LAGEN);
function toets(expect, r) {
  for (const k of LAGEN) { const l = r.lagen[k]; expect(l.zinnen.length, k).toBe(1); expect(l.zinnen[0].length, k).toBeGreaterThan(2); expect(l.dicht, k).toBe(true); expect(l.kpi, k).toBe(1); expect(l.deze, k).toBeTruthy(); }
  const { beschermen: b, reserveren: s, doelen: d, groeien: g } = r.lagen;
  expect(b.buffer).toBe(b.K.buffer || 'onbekend'); expect(!!b.vol).toBe(!!b.K.vol); if (b.K.vol) expect(b.vol).toContain(b.K.vol.slice(-4));
  expect(s.deze).toMatch(/^Netto /); if (s.K.graad != null) expect(r.sheet).toContain(`${s.K.graad}%`);
  if (d.K.gespaard > 0) expect(d.vrij).toBe(r.vrij); expect(d.achter).toBe(d.K.achter); if (d.K.achter && d.soort !== 'nietgedekt') expect(d.soort).toBe('achter');
  expect(g.deze).toBe(r.stort.split(' · ').join('')); if (g.gestort > 0.5) expect(g.zinnen[0]).not.toMatch(/^(Geen|Nog niet)/); else expect(g.zinnen[0]).not.toMatch(/€[\d.]+ ingelegd/);
  /* dicht staat er geen percentage, buffermaat of vrij bedrag op de regel, en nergens meer "voor je streefdatum" */
  expect(r.regels).not.toMatch(/%| van \d+ maand|vrij van/); expect(r.tekst).not.toMatch(/voor je streefdatum/); expect(r.flag).toBe(0);
}
module.exports = { lees, toets, LAGEN };
