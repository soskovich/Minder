/* v541 · DEEL 0, ALLEEN METEN. Op je eigen back-up van 4 dec rekent deze spec de marge na met de bronnen die deel 1 zou gebruiken
 * (periodeStandEind(), periodeTegelData(), lagenTegelData(), SET.uitDoel, de categorie uitgeleend), splitst het verschil met "Als je zo
 * doorgaat" uit per boeking (0.2), en leest de salarisdatum van december uit (0.3). Hij verandert niets en toetst niets: zonder
 * MINDER_EXPORT skipt hij, met de back-up schrijft hij een rapport ("V541 ..." in de uitvoer). De back-up komt nooit in de repo.
 *   MINDER_EXPORT=C:/Users/Vincent/Downloads/minder-backup-2026-12-04.json TZ=Europe/Amsterdam npx playwright test tests/wip/v541-meet.spec.js --reporter=line
 * MINDER_DAG zet een andere dag (standaard 2026-12-04). */
const fs = require('fs');
const { test } = require('../klok');
const { pinDatum } = require('../vaste-dag');
const data = () => { const p = process.env.MINDER_EXPORT; if (!p) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); };
const DAG = process.env.MINDER_DAG || '2026-12-04';
async function laad(page, d) {
  await page.route('**/sw.js', (r) => r.abort());
  const ls = { minder_tx: JSON.stringify(d.tx || []), minder_ovr: JSON.stringify(d.ovr || {}), minder_own: JSON.stringify(d.own || []),
    minder_accmeta: JSON.stringify(d.accmeta || {}), minder_plan: JSON.stringify(d.plan || {}), minder_set: JSON.stringify(d.set || {}) };
  await page.addInitScript((o) => { if (!sessionStorage.getItem('rep')) { for (const k in o) localStorage.setItem(k, o[k]); sessionStorage.setItem('rep', '1'); } }, ls);
  await pinDatum(page, DAG);
  await page.goto('/index.html');
}

test('v541 deel 0 · meten op je back-up (geen toetsen)', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(300000);
  await laad(page, d);
  const R = await page.evaluate(() => {
    const r2 = (x) => Math.round((+x || 0) * 100) / 100, r0 = (x) => Math.round(+x || 0);
    const vd = vandaagYMD(), S = periodeStandEind(), T = S.T, P = S.P, V = T.V, L = lagenTegelData();
    /* --- 0.1: de kasstroom van deze periode --- */
    const act = OWN.filter((a) => rekActief(a));
    const rek = act.map((a) => ({ acc: a, saldo: accBalance(a), datum: accBalanceDatum ? accBalanceDatum(a) : null }));
    const inPer = (t) => { const x = String(t.date).slice(0, 10); return x >= P.start && x <= vd; };
    const txP = TX.filter((t) => act.includes(t.acc) && inPer(t));
    const pend = txP.filter((t) => t.pending);
    const geboekt = txP.filter((t) => !t.pending);
    /* het beginsaldo: het saldo nu min de geboekte boekingen sinds de start, per rekening tot de dag van zijn saldo */
    let rekNu = 0, sinds = 0, naSaldo = 0;
    for (const x of rek) { if (x.saldo == null) continue; rekNu += x.saldo;
      for (const t of geboekt) { if (t.acc !== x.acc) continue; if (x.datum && String(t.date).slice(0, 10) > x.datum) { naSaldo += t.amount; continue; } sinds += t.amount; } }
    const C = contantRegelData(); const contant = C ? r2(C.bedrag) : 0;
    const tb = totalBalance();
    const begin = r2(rekNu - sinds + contant), nu = r2(tb.sum);
    /* de delen */
    const ink = T.ink;
    /* het salaris: de stortingen van je salarisbron in deze periode (salBron().key), niet alle inkomen: ander inkomen en interne
       boekingen die als inkomen staan vallen in de rest ('potjes en contant'), net als in de mockup */
    const salK = (() => { try { return salBron().key; } catch (_) { return null; } })();
    const salTx = geboekt.filter((t) => t.amount > 0 && salK && recurKey(t) === salK);
    const salaris = r2(salTx.reduce((a, t) => a + t.amount, 0));
    let uitDoel = 0; const uitDoelRij = {};
    for (const t of geboekt) { const b = uitDoelBedrag(t); if (b > 0) { uitDoel += b; const id = uitDoelVan(t), g = (SET.goals || []).find((x) => x.id === id); const n = g ? g.naam : id; uitDoelRij[n] = r2((uitDoelRij[n] || 0) + b); } }
    const lg = (L && L.lagen || []).find((l) => l.k === 'groeien'); const groeien = lg ? r2(lg.gestort) : 0;
    let uitgeleend = 0, uitgeleendTerug = 0; const uitgeleendRij = [];
    for (const t of geboekt) { if (catOf(t) !== 'uitgeleend') continue; if (t.amount < 0) uitgeleend += -t.amount; else uitgeleendTerug += t.amount; uitgeleendRij.push(`${t.date} ${t.name} ${r2(t.amount)}`); }
    const vastBet = T.vastBet;
    const vastNog = S.vastR, potNog = S.potR + S.zonderR;
    const delta = r2(nu - begin);   // gemeten tot nu
    const potGemeten = r2(-(delta - salaris + vastBet + uitDoel + groeien + uitgeleend - uitgeleendTerug));
    const eind = S.eind, onder = S.onder;
    const netto = r2(eind - begin);
    const aanvoer = r2(netto + uitDoel + uitgeleend - uitgeleendTerug + groeien);
    const plan = (L && L.lagen || []).map((l) => ({ k: l.k, plan: l.plan, gestort: l.gestort }));
    const inleg = plan.reduce((a, l) => a + l.plan, 0);
    const marge = r2(aanvoer - inleg);
    /* --- 0.2: "Als je zo doorgaat" (begBrug) tegen de marge --- */
    const B = begBrug(maandVooruit());
    const PB = periodeBudget();
    let BB = null; try { BB = buitenBudget({ start: P.start, eind: vd }); } catch (_) {}
    let US = null; try { const u = uitgegevenStand({ start: P.start, eind: vd }); US = { totaal: r2(u.totaal), r: u.r }; } catch (_) {}
    /* per boeking: wat de kasstroom telt (het bedrag) en wat de verwachting telt (uitgaveNorm, als V hem meetelt: dezelfde lus als
       periodeVooruitKern: inNorm, en heelVast / piekInScope / isFixed-zonder-eenmalig) */
    const heelVast = (c) => { try { return potHeelVast(c); } catch (_) { return false; } };
    const inNorm = (c) => !!(CATS[c] && CATS[c].type === 'expense' && !geenNorm(c)) && !buitenUitgave(c);   // dezelfde als in periodeVooruitKern
    const vTelt = (t) => { const c = catOf(t); if (!inNorm(c)) return 0; if (heelVast(c)) return uitgaveNorm(t);
      if (piekInScope(t)) return uitgaveNorm(t); if (isFixed(t) && !eenmaligLabel(t)) return uitgaveNorm(t); return 0; };
    const eTx = eenheidTx({ start: P.start, eind: vd });
    const eIds = new Set(eTx.map((t) => t.id));
    const salKey = (() => { try { return salBron().key; } catch (_) { return null; } })();
    const reden = (t) => { const c = catOf(t), ct = CATS[c] || {};
      if (t.amount > 0 && ct.type === 'income') return 'inkomen';
      if (uitDoelBedrag(t) > 0) return 'uit een spaardoel';
      if (c === 'uitgeleend') return 'uitgeleend';
      try { if (SET.bezitKoppel && SET.bezitKoppel[t.id]) return 'naar Groeien (bezitting)'; } catch (_) {}
      if (isOpnameTx(t)) return 'contant opnemen (intern)';
      if (uitReserveringBedrag(t) > 0) return 'uit een reservering';
      if (ct.type === 'internal') return 'intern: ' + c;
      try { if (CATS[c] && CATS[c].type === 'expense' && buitenUitgave(c)) return 'persoonlijk zonder potje: ' + c; } catch (_) {}
      if (!inNorm(c)) return (geenNorm(c) ? 'geen norm: ' : 'niet in de norm: ') + c;
      if (geenNormTx(t)) return 'eenmalig label: ' + c;
      if (!eIds.has(t.id)) return 'niet in eenheidTx: ' + c;
      return 'niet geteld door de verwachting: ' + c; };
    const groep = {}; let kas = 0, vv = 0;
    for (const t of geboekt) { const k = -t.amount, v = eIds.has(t.id) ? vTelt(t) : 0; kas += k; vv += v; const diff = r2(k - v);
      if (Math.abs(diff) < 0.005) continue; const rd = reden(t); const g = groep[rd] = groep[rd] || { som: 0, n: 0, tx: [] }; g.som = r2(g.som + diff); g.n++; if (g.tx.length < 6) g.tx.push(`${t.date} ${(t.name || '').slice(0, 28)} ${r2(t.amount)} (V ${r2(v)})`); }
    /* --- 0.3: de salarisdatum van december --- */
    const Bs = salBron(), Rs = salRegel(Bs), Ss = salStortingen(Bs, Rs);
    const dec = salarisVerwacht('2026-12', Rs), vorig = Ss['2025-12'] || null, vorigV = salarisVerwacht('2025-12', Rs);
    const sp = salPeriode();
    let meta = null; try { const C2 = gripCyc(); const h = gripZienMetaRegel(C2); const m = /data-salrond="([^"]+)"/.exec(h); meta = m ? m[1] : null; } catch (_) {}
    const Pdec = periodeVan('2026-12-24'), Pvoor = periodeVan('2026-12-20');
    return {
      d01: { periode: P.label, el: T.el, dagen: T.dagen, begin, rekNu: r2(rekNu), sinds: r2(sinds), naSaldo: r2(naSaldo), pendN: pend.length, pendSom: r2(pend.reduce((a, t) => a + t.amount, 0)),
        rek: rek.map((x) => `${x.acc} ${x.saldo == null ? '?' : r2(x.saldo)} (${x.datum || '-'})`), contant, contantSchatting: !!(C && C.schatting),
        ink, salaris, salTx: salTx.map((t) => `${t.date} ${r2(t.amount)}`), vastBet, potGemeten, uitDoel: r2(uitDoel), uitDoelRij, groeien, uitgeleend: r2(uitgeleend), uitgeleendTerug: r2(uitgeleendTerug), uitgeleendRij,
        nu, tbMissing: tb.missing, vastNog, potNog, potR: S.potR, zonderR: S.zonderR, eind, onder, netto, aanvoer, plan, inleg, marge,
        sal: S.sal },
      d02: { brug: B ? { Bud: B.Bud, P: B.P, verschil: B.verschil, doorBudget: B.doorBudget, doorUitgaven: B.doorUitgaven } : null,
        PB: PB ? { totaal: r0(PB.totaal), vast: r0(PB.vast && PB.vast.totaal), potjes: r0(PB.potjes && PB.potjes.totaal), contant: r0(PB.contant) } : null,
        V: { projectie: V.projectie, budget: V.budget, uitTotNu: r2(V.uitTotNu), nogVerwacht: r2(V.nogVerwacht), vast: V.vast, zonder: V.zonder },
        buitenBudget: BB, uitgegevenStand: US, X: r2(vastBet + potGemeten - V.uitTotNu),
        margeUit: r2(vastBet + potGemeten + vastNog + potNog), kasGeboekt: r2(kas), vGeboekt: r2(vv), groep },
      d03: { regel: Rs, dagen: Bs.dagen.slice(-14), stort: Ss, dec, vorig, vorigV, meta, sp: sp ? { cur: sp.cur, volg: sp.volg, era: sp.era } : null,
        periodeDec: Pdec, periodeVoor20: Pvoor, salStand: S.sal }
    };
  });
  console.log('V541 0.1 ' + JSON.stringify(R.d01, null, 1));
  console.log('V541 0.2 ' + JSON.stringify(R.d02, null, 1));
  console.log('V541 0.3 ' + JSON.stringify(R.d03, null, 1));
  const v = R.d01, ver = { begin: 5081, salaris: 5727, vast: 417, pot: 993, uitDoel: 2095, groeien: 200, uitgeleend: 500, nu: 6603, vastNog: 643, potNog: 1546, eind: 4414, onder: 3801, netto: -667, aanvoer: 2128, inleg: 1866, marge: 262 };
  const mijn = { begin: v.begin, salaris: v.salaris, vast: v.vastBet, pot: v.potGemeten, uitDoel: v.uitDoel, groeien: v.groeien, uitgeleend: v.uitgeleend, nu: v.nu, vastNog: v.vastNog, potNog: v.potNog, eind: v.eind, onder: v.onder, netto: v.netto, aanvoer: v.aanvoer, inleg: v.inleg, marge: v.marge };
  for (const k in ver) { const dd = Math.round((mijn[k] - ver[k]) * 100) / 100; console.log(`V541 VERGELIJK ${k.padEnd(10)} verwacht ${ver[k]} · gemeten ${mijn[k]} · ${Math.abs(dd) <= 1 ? 'binnen EUR 1' : 'AFWIJKING ' + dd}`); }
});
