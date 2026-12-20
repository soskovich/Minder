/* v551z: dubbel ingelezen PSD2-boekingen, NAGEBOUWD op v535-stand (2 dec). GECONSTRUEERD met de namen die de gebruiker in zijn back-up
   van 17 dec mat; geen echte boekingen (die staan alleen op het toestel). Acht paren op de Betaalrekening, src psd2, zelfde dag en
   bedrag, een naam die alleen in codering verschilt; daarnaast wat NIET dubbel is: 4 x AAB INZ TIKKIE EUR 15, 3 x CJIB Verkeersboetes
   EUR 65 en 2 x Stichting Beheer Derdeng EUR 125 (zelfde naam, eigen omschrijving, dus eigen id), en een eigen overboeking met een
   gedrifte naam. H&M: allebei zelf ingedeeld, verschillend (op het toestel Kinderen en Overig; hier Online shopping en Overig, want Kinderen is daar een eigen categorie); Warrie: alleen de tweede zelf ingedeeld (Uit eten). */
const S = require('./v535-stand');
const PAREN = [
  ['h&m', '2026-11-28', 142.21, 'NL0142 - H&M PURMEREND', 'NL0142 - H_M PURMEREND'],
  ['warrie', '2026-11-27', 26, 'BCK*Rest.Warrie& Knarr', 'BCK*Rest.Warrie_ Knarr'],
  ['oostrom', '2026-11-29', 18.4, 'H.L van Oostrom & Co', 'H.L van Oostrom _ Co'],
  ['ccv', '2026-11-30', 12.5, 'CCV*Pieters Food & Eve', 'CCV*Pieters Food _ Eve'],
  ['mcd1', '2026-12-01', 9.85, "McDonald's Muntbergweg", 'McDonald_s Muntbergweg'],
  ['mcd2', '2026-11-26', 7.2, 'MCDONALD`S PURMEREND', 'MCDONALD S PURMEREND'],
  ['gm1', '2026-11-25', 250, 'Geldmaat Zwanebloem 9', 'Geldmaat GM Zwanebloe'],
  ['gm2', '2026-11-30', 100, 'Geldmaat Koestraat 13', 'Geldmaat GM Koestraat'],
];
async function boot(page, o) {
  o = o || {};
  await S.boot(page, { dag: o.dag || '2026-12-02' });
  await page.evaluate(({ PAREN, BET }) => {
    const mk = (d, a, n, ds) => { const t = { date: d, amount: -a, acc: BET, name: n, desc: ds || (n + ' PMNT'), src: 'psd2', refNums: [] }; categorize(t); TX.push(t); return t; };
    const ids = {};
    for (const [k, d, a, na, nb] of PAREN) ids[k] = [mk(d, a, na).id, mk(d, a, nb).id];
    OVR[ids['h&m'][0]] = 'shopping'; OVR[ids['h&m'][1]] = 'overig';
    OVR[ids.warrie[1]] = 'uiteten';
    const niet = [];
    for (let i = 0; i < 4; i++) niet.push(mk('2026-11-26', 15, 'AAB INZ TIKKIE', 'AAB INZ TIKKIE 00' + (1234560 + i) + ' Tikkie').id);
    for (let i = 0; i < 3; i++) niet.push(mk('2026-11-28', 65, 'CJIB Verkeersboetes', 'CJIB Verkeersboetes beschikking ' + (9876500 + i)).id);
    for (let i = 0; i < 2; i++) niet.push(mk('2026-11-27', 125, 'Stichting Beheer Derdeng', 'Stichting Beheer Derdeng kenmerk ' + (4455660 + i)).id);
    const e1 = mk('2026-11-29', 50, 'From Main to Buffer & Rust', 'From Main to Buffer & Rust'), e2 = mk('2026-11-29', 50, 'From Main to Buffer _ Rust', 'From Main to Buffer _ Rust');
    OVR[e1.id] = 'intern'; OVR[e2.id] = 'intern'; niet.push(e1.id, e2.id);
    TX.sort((a, b) => a.date.localeCompare(b.date));
    window.__dub = { ids, niet };
    save(); try { buildAccMeta(); } catch (_) {} try { runMemoVergeten(); } catch (_) {} render();
  }, { PAREN, BET: S.BET });
}
module.exports = { boot, PAREN, BET: S.BET };
