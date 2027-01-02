/* v567: Plan als rustige lijst. GECONSTRUEERD op tests/v557-stand.js (klok 22 dec 2026, volgend salaris 25 jan 2027) en tests/v560-stand.js; verzonnen namen en
   bedragen, niets uit een back-up.
   o.nood = de Betaalrekening komt dit bedrag onder nul en alleen je noodfonds kan het dragen (zoals in v565); o.keus = op Kiezen al gekozen ('nood' of 'laten');
   o.leeg = geen doelen, beleggingen en reserveringen; o.af = een doel dat je verwijderde nadat je er deze periode uit betaalde; o.veel = bedragen boven 10.000;
   o.min = meer toegewezen dan er op je spaarrekening staat; o.netto = stortingen op je reserveringsrekening en een bedrag dat er weer af ging; o.vrij = spaargeld zonder bestemming;
   o.advies = een verzonnen reservering van dit bedrag op 12 jan die geen bron kan dragen (een tekort op de betaaldag);
   o.groei = twee beleggingen van verzonnen namen: per = inleg per stuk, stort = deze periode 2x EUR 100, over = de inleg van deze periode overgeslagen, pauze = zoveel ervan op pauze. */
const S7 = require('./v557-stand'), S6 = require('./v560-stand'), V6 = require('./v566-stand');
const { BET, LEEF, MAIN, RESV, SPAAR } = S7;
const POSTEN = [['Kast', 46, '2026-12', 28], ['Lamp', 30, '2027-01', 7], ['Fietsbeurt', 55, '2027-01', 14], ['Tandarts', 60, '2027-01', 20]].map(([naam, bedrag, vervalmaand, dag], i) => ({ id: 'p567' + i, naam, bedrag, vervalmaand, dag, intervalM: 0, cat: 'shopping' }));
async function boot(page, o) {
  o = o || {};
  if (o.af) await S6.boot(page, '2026-12-28', { doel: 1, weg: 1 });
  else await S7.boot(page, Object.assign({}, o.nood ? { over: { [BET]: -o.nood, [LEEF]: 0, [MAIN]: 0 }, vrij: 0, res: [], rek: {} } : { over: { [BET]: 400, [LEEF]: 300, [MAIN]: 100 } }, o.stand || {}));
  await page.evaluate(({ o, SPAAR, RESV, BET, POSTEN }) => {
    const vers = () => { save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null; };
    const boek = (acc, d, a, n) => { const t = { id: '', date: d, amount: a, acc, name: n, desc: `${n} ${acc} ${a}`, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'intern'; };
    if (o.nood) { SET.goals = SET.goals.filter((g) => g.id === 'iw'); SET.nfDoelVast = 6000; SET.nfToegewezen = 3000; const g = SET.goals[0], som = POSTEN.reduce((a, p) => a + p.bedrag, 0);
      g.gespaard = Math.round((g.gespaard - vrijDoel('iw') + som) * 100) / 100; for (const a of n26SavingsAccounts()) SET.manualBal[a] = 0; SET.manualBal[SPAAR] = 3000 + som; if (resAccId()) SET.manualBal[resAccId()] = 0;
      SET.reserveringen = POSTEN.map((p) => Object.assign({ doel: 'iw' }, p)); SET.bpRek = {}; for (const p of POSTEN) SET.bpRek[p.id] = BET; vers();
      for (let i = 0; i < 6; i++) { const x = betaalPlan().perRek.find((r) => r.acc === BET), d = Math.round((-o.nood - x.laagst) * 100) / 100; if (Math.abs(d) < 0.01) break; SET.manualBal[BET] = Math.round((SET.manualBal[BET] + d) * 100) / 100; vers(); } }
    if (o.leeg) { SET.goals = []; SET.assets = []; SET.reserveringen = []; SET.doelArchief = {}; SET.uitDoel = {}; }
    if (o.veel) { SET.nfDoelVast = 45000; SET.nfToegewezen = 31250; const g = SET.goals[0]; if (g) { g.naam = 'Kosten koper voor de nieuwe woning in Voorbeeldstad'; g.doel = 125000; g.gespaard = 64800; } SET.manualBal[SPAAR] = 31250 + SET.goals.reduce((a, x) => a + (+x.gespaard || 0), 0); SET.manualBal[RESV] = 12480; }
    if (o.min) { SET.manualBal[SPAAR] = -120; }
    if (o.netto) { for (const [d, a] of [['2026-12-10', 300], ['2026-12-12', 200.5], ['2026-12-15', -150.25]]) { boek(RESV, d, a, a > 0 ? 'Eigen overboeking voor reserveringen' : 'Eigen overboeking terug'); boek(BET, d, -a, 'Eigen overboeking'); } }
    if (o.vrij != null) { const L = (vers(), lagenData()); SET.manualBal[SPAAR] = Math.round((SET.manualBal[SPAAR] + o.vrij - L.vrij) * 100) / 100; }
    if (o.advies) SET.reserveringen.push({ id: 'p567adv', naam: 'Advies voorbeeld', bedrag: o.advies, vervalmaand: '2027-01', dag: 12, intervalM: 0, cat: 'shopping' });
    for (const a of SET.assets || []) a.naam = 'Indexfonds Voorbeeld';
    if (o.groei) { const g = o.groei, st = lagenPeriode().perStart; SET.assets = ['aap', 'noot'].map((id, i) => Object.assign({ id, naam: 'Fonds ' + id, waarde: 1000, grow: true, per: g.per || 0 }, i < (g.pauze || 0) ? { pauze: { open: true, op: '2026-12-01' } } : {})); SET.bezitKoppel = {}; SET.bezitRegels = [];
      if (g.stort) SET.assets.forEach((a, i) => { const t = { id: '', date: '2026-12-1' + i, amount: -100, acc: BET, name: 'Stichting Voorbeeldfonds', desc: 'Inleg fonds ' + a.id, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); OVR[t.id] = 'sparen'; SET.bezitKoppel[t.id] = a.id; });
      SET.periodeKeuze = Object.assign({}, SET.periodeKeuze, { [st]: g.over ? { inleg: { groeien: 0 }, op: st } : undefined }); }
    vers();
    if (o.keus) { const k = kiesKeuzes(gripCyc()).find((x) => x.acc === BET); go('maand'); gripKiesTab('kiezen'); if (o.keus === 'laten') kiesLaat(k.id); else { kiesKies(k.id); window._567 = k.id; } vers(); }
    SET.theme = 'prive'; applyTheme(); closeSheet(); go('vooruit'); render(); closeSheet();
  }, { o, SPAAR, RESV, BET, POSTEN });
  if (o.keus === 'nood') { await page.evaluate(() => { go('maand'); gripKiesTab('kiezen'); kiesKies(window._567); }); await page.locator('[data-kiesfocus] [data-kiesoptie] input').first().check(); await page.click('[data-kiesbevestig]'); await page.evaluate(() => { closeSheet(); go('vooruit'); closeSheet(); }); }
}
const zinnen = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#planLagenKaart [data-laag]')].map((e) => [e.dataset.laag, [e.querySelector('.ls').textContent, e.querySelector('.ls').classList.contains('let') ? 1 : 0, e.querySelector('.ls').dataset.laagzin]])));
const STANDEN = { rustig: { open: ['beschermen', 'doelen', 'groeien'] }, tekort: { nood: 424, open: ['reserveren'] }, gekozen: { nood: 424, keus: 'nood', open: ['reserveren'] }, laten: { nood: 424, keus: 'laten', open: ['reserveren'] }, netto: { netto: 1, open: ['reserveren'] }, leeg: { leeg: 1, open: ['doelen'] }, afgerond: { af: 1, open: ['doelen'] }, veel: { veel: 1, open: ['doelen'] }, min: { min: 1, open: ['beschermen'] } };
module.exports = { boot, zinnen, STANDEN, POSTEN, groot: V6.groot, botsing: V6.botsing, BET, LEEF, MAIN, RESV, SPAAR };
