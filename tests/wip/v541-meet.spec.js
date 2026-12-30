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
      try { if (CATS[c] && CATS[c].type === 'expense' && buitenUitgave(c)) return 'persoonlijk zonder budget: ' + c; } catch (_) {}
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

/* v541 · NA DE BESLUITEN OP DEEL 0. Besluit 1: contant opnemen is geen uitstroom (contant begin = contant nu + opnames in de periode
 * − contant gemeten uitgegeven). Besluit 3b: een betaling uit een reservering telt terug in de aanvoer als "gepland", naast een
 * uitgave uit een spaardoel. Besluit 2: wat er dan van X overblijft, per boeking met de reden waarom uitgegevenStand() hem anders
 * telt. Besluit 3a: de koppelregel met termen uit bestaande bronnen, en of hij tot op EUR 1 sluit. Alleen meten, niets toetsen. */
test('v541 deel 0b · besluiten 1–3 op je back-up (geen toetsen)', async ({ page }) => {
  const d = data(); if (!d) { test.skip(); return; }
  test.setTimeout(300000);
  await laad(page, d);
  const R = await page.evaluate(() => {
    const r2 = (x) => Math.round((+x || 0) * 100) / 100;
    const vd = vandaagYMD(), S = periodeStandEind(), T = S.T, P = S.P, V = T.V, L = lagenTegelData();
    const act = OWN.filter((a) => rekActief(a)), inPer = (t) => { const x = String(t.date).slice(0, 10); return x >= P.start && x <= vd; };
    const geboekt = TX.filter((t) => act.includes(t.acc) && inPer(t) && !t.pending);
    let rekNu = 0, sinds = 0;
    for (const a of act) { const b = accBalance(a); if (b == null) continue; rekNu += b; const bd = accBalanceDatum(a);
      for (const t of geboekt) if (t.acc === a && !(bd && String(t.date).slice(0, 10) > bd)) sinds += t.amount; }
    const rekBegin = rekNu - sinds;
    /* besluit 1 */
    const C = contantRegelData(), contantNu = C ? +C.bedrag || 0 : 0;
    const opnTx = geboekt.filter((t) => isOpnameTx(t)), opn = opnTx.reduce((a, t) => a - t.amount, 0);
    const U = uitgegevenStand({ start: P.start, eind: vd });
    const kasUit = U.kas ? +U.kas.uitgegeven || 0 : 0, kasCorr = U.kasCorrectie ? +U.kasCorrectie.bedrag || 0 : 0;
    const contantBegin = contantNu + opn - kasUit;
    const begin = rekBegin + contantBegin, nu = +totalBalance().sum || 0;
    /* de benoemde termen */
    const salK = salBron().key, salTx = geboekt.filter((t) => t.amount > 0 && recurKey(t) === salK), salaris = salTx.reduce((a, t) => a + t.amount, 0);
    const resAcc = resAccId();
    const resVan = (t) => { if (uitDoelBedrag(t) > 0) return { b: 0 }; const f = uitReserveringBedrag(t) || 0;
      const c = catOf(t), op = (resAcc && t.acc === resAcc && t.amount < 0 && CATS[c] && CATS[c].type === 'expense') ? -t.amount : 0;
      return { b: Math.max(f, op), vlag: f, rek: op }; };
    let uitDoel = 0, res = 0, resVlag = 0, resRek = 0, uitgeleend = 0, terug = 0; const resRij = [];
    for (const t of geboekt) { uitDoel += uitDoelBedrag(t); const r = resVan(t); if (r.b > 0) { res += r.b; resVlag += r.vlag; resRek += r.rek; resRij.push(`${t.date} ${t.name} ${r2(t.amount)} ${catOf(t)} vlag ${r2(r.vlag)} rek ${r2(r.rek)}`); }
      if (catOf(t) === 'uitgeleend') { if (t.amount < 0) uitgeleend -= t.amount; else terug += t.amount; } }
    const lg = (L.lagen || []).find((l) => l.k === 'groeien'), groeien = lg ? +lg.gestort || 0 : 0;
    const vastBet = T.vastBet, vastNog = S.vastR, potNog = S.potR + S.zonderR, eind = S.eind;
    /* eind: de verwachte stand ZONDER de opname-verschuiving: periodeStandEind telt contant als de stand nu, en die blijft staan */
    const netto = eind - begin, aanvoer = netto + uitDoel + uitgeleend - terug + groeien + res;
    const inleg = (L.lagen || []).reduce((a, l) => a + (+l.plan || 0), 0), marge = aanvoer - inleg;
    const potGemeten = -((nu - begin) - salaris + vastBet + uitDoel + groeien + uitgeleend - terug + res);
    /* besluit 2: per boeking wat de kasstroom (na de benoemde termen) telt tegen wat uitgegevenStand() telt */
    const uTel = new Map(); for (const g of ['vast', 'potjes', 'zonder', 'buiten', 'kasNieuw']) for (const t of (U.tx[g] || [])) {
      if (isOpnameTx(t)) continue;   // de opnames van de contant-telling dragen kas.uitgegeven, niet per boeking
      const k = catOf(t); uTel.set(t.id, (CATS[k] && CATS[k].type === 'expense' && geenNormTx(t)) ? -t.amount : uitgaveNorm(t)); }
    const salIds = new Set(salTx.map((t) => t.id));
    const reden = (t) => { const c = catOf(t), ct = CATS[c] || {};
      if (t.amount > 0 && ct.type === 'income') return 'inkomen naast je salaris';
      if (ct.type === 'internal') return 'intern, zonder tegenkant op een actieve eigen rekening (' + c + ')';
      try { if (ct.type === 'expense' && buitenUitgave(c)) return 'persoonlijk zonder budget (' + c + ')'; } catch (_) {}
      if (ct.type !== 'expense') return 'geen uitgavencategorie (' + c + ')';
      if (t.amount > 0) return 'terugstorting in ' + c;
      return 'telt niet als uitgave (' + c + ')'; };
    /* een overboeking tussen twee actieve eigen rekeningen heft zichzelf op in de kasstroom: hetzelfde bedrag de andere kant op, op een
       andere actieve rekening, binnen 3 dagen. Die paren staan niet in de lijst (ze tellen netto nul) maar worden wel geteld. */
    const gepaard = new Set(); let nPaar = 0;
    for (const t of geboekt) { if (gepaard.has(t.id) || isOpnameTx(t) || salIds.has(t.id)) continue;
      const m = geboekt.find((x) => !gepaard.has(x.id) && x.id !== t.id && x.acc !== t.acc && Math.abs(x.amount + t.amount) < 0.005 && Math.abs(salDagenTussen(String(x.date).slice(0, 10), String(t.date).slice(0, 10))) <= 3 && !(uTel.get(x.id) || uTel.get(t.id)));
      if (m) { gepaard.add(t.id); gepaard.add(m.id); nPaar++; } }
    const lijst = []; let kasSom = 0, uSom = 0;
    for (const t of geboekt) { if (salIds.has(t.id) || isOpnameTx(t)) continue;
      let k = -t.amount; k -= uitDoelBedrag(t); k -= resVan(t).b; if (catOf(t) === 'uitgeleend') k = 0; if (SET.bezitKoppel && SET.bezitKoppel[t.id]) k = 0;
      const u = uTel.get(t.id) || 0; kasSom += k; uSom += u; const diff = k - u; if (Math.abs(diff) < 0.005 || gepaard.has(t.id)) continue;
      lijst.push({ datum: t.date, naam: t.name, rek: String(t.acc).slice(-4), bedrag: r2(t.amount), cat: catOf(t), kas: r2(k), uitgegeven: r2(u), verschil: r2(diff), reden: reden(t) }); }
    lijst.sort((a, b) => Math.abs(b.verschil) - Math.abs(a.verschil));
    /* de interne paren tussen actieve eigen rekeningen heffen elkaar op: geef de netto som per reden */
    const perReden = {}; for (const x of lijst) perReden[x.reden] = r2((perReden[x.reden] || 0) + x.verschil);
    const BB = buitenBudget({ start: P.start, eind: vd });
    const brug = begBrug(maandVooruit());
    /* de koppelregel. X = wat de marge aan uitgaven telt min de verwachting van de budgetkaart. */
    const margeUit = vastBet + potGemeten + vastNog + potNog;
    const X = margeUit - brug.P;
    const termUV = U.totaal - V.uitTotNu - (U.cent.buiten + U.cent.kasNieuw);   // wat uitgegevenStand en de verwachting anders tellen, buiten buitenBudget
    const termLijst = lijst.reduce((a, x) => a + x.verschil, 0);
    const termKas = kasUit + kasCorr;   // contant gemeten: zit in uitgegevenStand via kas.uitgegeven; de correctie telt daar niet
    const som = (U.cent.buiten + U.cent.kasNieuw) + termUV + termLijst;
    const nogVerschil = (vastNog + potNog) - (brug.P - V.uitTotNu);
    const regel = (salaris - brug.Bud - inleg) + (brug.Bud - brug.P) - (som + nogVerschil);
    return { begin: r2(begin), rekBegin: r2(rekBegin), contantNu: r2(contantNu), opn: r2(opn), opnTx: opnTx.map((t) => `${t.date} ${t.name} ${r2(t.amount)}`), kasUit: r2(kasUit), kasCorr: r2(kasCorr), contantBegin: r2(contantBegin),
      salaris: r2(salaris), vastBet, potGemeten: r2(potGemeten), uitDoel: r2(uitDoel), res: r2(res), resVlag: r2(resVlag), resRek: r2(resRek), resRij, groeien: r2(groeien), uitgeleend: r2(uitgeleend), terug: r2(terug),
      nu: r2(nu), vastNog, potNog, eind, onder: S.onder, netto: r2(netto), aanvoer: r2(aanvoer), inleg, marge: r2(marge),
      brug: { Bud: brug.Bud, P: brug.P }, VuitTotNu: r2(V.uitTotNu), U: { totaal: U.totaal, cent: U.cent }, buitenBudget: BB,
      X: r2(X), termen: { buitenBudget: r2(U.cent.buiten + U.cent.kasNieuw), uitgegevenTegenVerwachting: r2(termUV), boekingen: r2(termLijst), nogVerschil: r2(nogVerschil) },
      kasSom: r2(kasSom), uSom: r2(uSom), nPaar, lijst, perReden, regel: r2(regel), sluit: Math.abs(regel - marge) <= 1, verschilRegel: r2(regel - marge) }; });
  console.log('V541B KASSTROOM ' + JSON.stringify({ begin: R.begin, rekBegin: R.rekBegin, contantNu: R.contantNu, opn: R.opn, opnTx: R.opnTx, kasUit: R.kasUit, kasCorr: R.kasCorr, contantBegin: R.contantBegin, salaris: R.salaris, vastBet: R.vastBet, potGemeten: R.potGemeten, uitDoel: R.uitDoel, res: R.res, resVlag: R.resVlag, resRek: R.resRek, resRij: R.resRij, groeien: R.groeien, uitgeleend: R.uitgeleend, terug: R.terug, nu: R.nu, vastNog: R.vastNog, potNog: R.potNog, eind: R.eind, onder: R.onder, netto: R.netto, aanvoer: R.aanvoer, inleg: R.inleg, marge: R.marge }, null, 1));
  console.log('V541B BRUG ' + JSON.stringify({ brug: R.brug, VuitTotNu: R.VuitTotNu, U: R.U, buitenBudget: R.buitenBudget, X: R.X, termen: R.termen, kasSom: R.kasSom, uSom: R.uSom, paren: R.nPaar }, null, 1));
  console.log('V541B PER REDEN ' + JSON.stringify(R.perReden, null, 1));
  for (const x of R.lijst) console.log(`V541B BOEKING ${x.datum} · ${x.naam} · ··${x.rek} · ${x.bedrag} · ${x.cat} · kas ${x.kas} · uitgegevenStand ${x.uitgegeven} · verschil ${x.verschil} · ${x.reden}`);
  console.log(`V541B KOPPELREGEL marge ${R.marge} · regel ${R.regel} · ${R.sluit ? 'SLUIT (binnen EUR 1)' : 'SLUIT NIET, verschil ' + R.verschilRegel}`);
});
