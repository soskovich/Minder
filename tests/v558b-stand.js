/* v558b: TWEE AFSPRAKEN, GECONSTRUEERD op tests/v553a-stand.js (salaris van 21 dec, die dag al verdeeld). De afspraak van de lopende periode
   (salYM 2026-12): opzij 98, reserveringen 359. o.later: daarna een afspraak voor het salaris van 25 jan: opzij 628, reserveringen 1.664;
   'vorige' = in de vorm van voor v558a (alleen in SET.salVerdeling.vorige), 'oud' = in SET.salVerdelingOud. o.jan: het salaris van 25 jan is
   binnen. Aan het noodfonds (doel 4.000) is 2.000 toegewezen, zodat er een vol-datum is. */
const S = require('./v553a-stand');
const { MAIN, LEEF, BET, SPAAR, RES } = S;
const NU = { opzij: 98, res: 359 }, LATER = { opzij: 628, res: 1664 };
async function boot(page, dag, o) {
  o = Object.assign({ later: 'vorige' }, o || {});
  await S.boot(page, dag, o);
  await page.evaluate(({ dag, o, NU, LATER, MAIN, LEEF, BET, SPAAR }) => {
    const dec = { op: '2026-12-25', rek: { [MAIN]: 700, [BET]: 3400, [LEEF]: 1443 }, opzij: NU.opzij, reserveringen: NU.res };
    SET.salVerdeling = Object.assign({}, SET.salVerdeling, dec, { salYM: '2026-12', start: '2026-12-21', eind: '2027-01-24' }); delete SET.salVerdeling.vorige; delete SET.salVerdelingOud;
    if (o.later) { const oud = SET.salVerdeling;
      SET.salVerdeling = Object.assign({}, oud, { op: '2026-12-29', salYM: '2027-01', start: '2027-01-25', eind: '2027-02-23', rek: { [MAIN]: 0, [BET]: 1474, [LEEF]: 1450 }, opzij: LATER.opzij, reserveringen: LATER.res });
      if (o.later === 'vorige') SET.salVerdeling.vorige = dec; else SET.salVerdelingOud = { '2026-12': oud }; }
    SET.nfToegewezen = 2000;
    if (o.reis) { SET.goals = [{ id: 'v558bdoel', naam: 'Verbouwing', doel: 9000, gespaard: 0, streefdatum: '2029-06', allocMode: 'auto' }];   // in sep, okt en nov ging er 3.000 opzij, dus de Vermogensreis verdeelt over Plan
      for (const d of ['2026-09-10', '2026-10-10', '2026-11-10']) for (const [acc, a] of [[MAIN, -3000], [SPAAR, 3000]]) { const t = { id: '', date: d, amount: a, acc, name: 'Eigen overboeking', desc: 'OVERBOEKING ' + d + a, typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); OVR[t.id] = 'intern'; TX.push(t); } }
    if (o.post) SET.reserveringen = (SET.reserveringen || []).concat([{ id: 'v558bpost', naam: 'Verzekering', bedrag: 600, vervalmaand: '2027-06', intervalM: 12 }]);
    if (o.jan) { const t = { id: '', date: '2027-01-25', amount: 6000, acc: MAIN, name: 'Werkgever', desc: 'SALARIS LOON', typ: '', ref: '', src: 'csv', accName: '', refNums: [] }; categorize(t); TX.push(t); }
    save(); buildAccMeta(); try { runMemoVergeten(); } catch (_) {} window._rekV = null; window._gripCyc = null;
  }, { dag, o, NU, LATER, MAIN, LEEF, BET, SPAAR });
}
module.exports = { boot, vers: S.vers, NU, LATER, MAIN, LEEF, BET, SPAAR, RES };
