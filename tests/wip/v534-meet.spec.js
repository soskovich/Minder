/* v534 DEEL 0, alleen meten. MINDER_EXPORT=<back-up 2 dec> WIP=1 TZ=Europe/Amsterdam npx playwright test tests/wip/v534-meet.spec.js */
const { test } = require('../klok');
const { lees, voorHerstel, laad, OPN, INRICHTING } = require('./v534-data');
const meet = (page) => page.evaluate(() => { const L = lagenData(); const T = lagenTegelData();
  const doelen = (SET.goals || []).map((g) => ({ naam: g.naam, gespaard: g.gespaard, besteed: besteedDoel(g.id), vrij: vrijDoel(g.id), laagGeld: L.SE.per[g.id] && L.SE.per[g.id].geld, zg: L.SE.TK.zg[g.id] || 0 }));
  const kpi = ['beschermen', 'doelen'].map((k) => { const K = lagenKpi(k, L, T); return { k, label: K.label, deze: K.deze, kop: K.kop }; });
  return { saldo: L.saldo, beschermen: L.beschermen, doelen: L.doelen, vrij: L.vrij, som: Math.round((L.beschermen + L.doelen + L.vrij) * 100) / 100, nfToe: SET.nfToegewezen, nfAf: SET.nfAfgetrokken,
    TK: { T: L.SE.TK.T, toe: L.SE.TK.toe }, doelen, kpi, tegel: T.lagen.map((l) => `${l.k} plan ${l.plan} gestort ${l.gestort} stand ${l.stand} aanv ${l.aanvulling}`), opnBron: Object.entries(SET.opnameBron).map(([k, v]) => `${k} ${JSON.stringify(v)}`) }; });
const plantekst = async (page) => page.evaluate(() => { go('vooruit'); const k = document.getElementById('planLagenKaart'); return k ? k.innerText : '(geen kaart)'; });
const kiezen = async (page) => page.evaluate(() => { go('maand'); try { gripKiesTab('kiezen'); } catch (_) {} const el = document.getElementById('gripInhoud'); return el ? el.innerText : ''; });
for (const fase of ['voor', 'na', 'b2']) {
  test('deel 0 ' + fase, async ({ page }) => {
    const raw = lees(); if (!raw) test.skip();
    const d = fase === 'b2' ? raw : voorHerstel(raw);
    await laad(page, d, '2026-12-02');
    if (fase === 'na') await page.evaluate(([a, b, i]) => { setOpnameBron(a, i); setOpnameBron(b, i); }, [OPN.a, OPN.b, INRICHTING]);
    console.log(`==== ${fase}\n` + JSON.stringify(await meet(page), null, 1));
    console.log(`---- Plan ${fase}\n` + await plantekst(page));
    if (fase === 'voor') console.log(`---- Kiezen ${fase}\n` + await kiezen(page));
  });
}
