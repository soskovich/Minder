/* v320: DE GESPREKSINGANG VAN EEN BESLISSING STAAT IN DE SHEET ACHTER DE REGEL.
 *
 * Tot v320 droeg de kaart 'Vraagt een beslissing' die ingang per regel, en ZES specs telden hem in
 * de HTML van het scherm (`coStart('maand','<m>','<key>')`). Die telling leest nu de sheets, en ze
 * staat hier op EEN plek: zes eigen lussen zouden bij de eerstvolgende wijziging uiteenlopen (v104).
 *
 * v340: GRIP IS EEN DASHBOARD. De lijstregels (`.row[data-beslis]`) onder 'Vraagt een beslissing' en
 * 'Vraagt aandacht' zijn weg; een regel is nu een TEGEL (`[data-tegel]`, met zijn status als kleur:
 * tekort rood, let op amber) of, bij een structureel signaal, een regel onder 'Let op'
 * (`[data-letop="str"]`). Beide openen dezelfde sheet (`openMaandBeslis(key)`). Deze helper loopt die
 * ingangen af in schermvolgorde en houdt alleen de regels die tot v339 in die twee kaarten stonden:
 * status `tekort` of `let op`, gelezen uit dezelfde zoekfunctie als de sheet (`maandBeslisZoek`).
 */

/* v387: DE TEGELS ZIJN WEG (Grip als regelkring). De regels dekking, buffer en doel hebben hun ingang in de sheet van de
 * Beleggen-meter (`[data-meterwv]`, die openMaandBeslis(key) opent); een structureel signaal staat onder 'Let op'. Deze
 * helper tekent die sheet, leest zijn ingangen en sluit hem weer, en daarna Let op. De kleur van een regel is zijn status
 * (tekort rood, let op amber, ok groen); er is geen tegel meer die hem draagt. */
const KLEUR_VAN = { tekort: 'rood', 'let op': 'amber', ok: 'groen' };
// de sleutels van de regels die een beslissing of aandacht vragen, in schermvolgorde
const BESLIS_KEYS_JS = `(() => {
  const uit = [], els = [];
  try { window._gripMeter = 'beleggen'; renderGripMeter(); els.push(...document.querySelectorAll('#gripMeterSheet [data-meterwv]')); } catch (_) {}
  const sheet = [...els].map((e) => e.getAttribute('onclick') || '');
  try { closeSheet(); } catch (_) {}
  /* v428: Let op bestaat niet meer; de handeling van een structureel signaal staat in Kiezen onder Te kiezen */
  els.length = 0; { const d = document.createElement('div'); d.innerHTML = gripKiezenHtml(); els.push(...d.querySelectorAll('[data-letop="str"]')); }
  for (const oc of sheet.concat([...els].map((e) => e.getAttribute('onclick') || ''))) {
    const el = { getAttribute: () => oc };
    const m = /openMaandBeslis\\('([^']*)'\\)/.exec(el.getAttribute('onclick') || '');
    if (!m || uit.includes(m[1])) continue;
    const r = maandBeslisZoek(m[1]);
    if (r && (r.status === 'tekort' || r.status === 'let op')) uit.push(m[1]);
  }
  return uit;
})()`;

const beslisKeys = (page) => page.evaluate(BESLIS_KEYS_JS);

// de sleutels die de knop in de sheet opent, per regel en in schermvolgorde
const beslisIngangen = async (page) => {
  const keys = await beslisKeys(page);
  return page.evaluate((keys) => {
    const uit = [];
    for (const k of keys) {
      openMaandBeslis(k);
      const h = document.querySelector('#sheet').innerHTML;
      for (const m of (h.match(/coStart\('maand','[^']*','[^']*'\)/g) || [])) {
        uit.push(/','([^']*)'\)$/.exec(m)[1]);
      }
      closeSheet();
    }
    return uit;
  }, keys);
};

// de tekst van de sheet achter een regel
const beslisTekst = (page, key) => page.evaluate((k) => {
  openMaandBeslis(k);
  const t = document.querySelector('#sheet').innerText;
  closeSheet();
  return t;
}, key);

// de tekst van alle sheets achter elkaar, voor een assertie over de regels samen
const beslisTekstAlles = async (page) => {
  const keys = await beslisKeys(page);
  return page.evaluate((keys) => {
    const uit = [];
    for (const k of keys) {
      openMaandBeslis(k);
      uit.push(document.querySelector('#sheet').innerText);
      closeSheet();
    }
    return uit.join('\n');
  }, keys);
};

/* Per regel wat hij op het scherm en in de sheet draagt: de status, de kleur van zijn tegel (of null
   bij een Let op-regel), de oorzaak en het bedrag uit de sheet (`[data-sheetbedrag]`), en de tekst
   van de sheet. Tot v340 stonden oorzaak en bedrag op de lijstregel zelf. */
const beslisRegels = async (page) => {
  const keys = await beslisKeys(page);
  return page.evaluate((keys) => keys.map((k) => {
    const r = maandBeslisZoek(k);
    const tegel = ['dekking', 'buffer', 'doel'].includes(k) ? { dataset: { kleur: ({ tekort: 'rood', 'let op': 'amber', ok: 'groen' })[r.status] || 'grijs' } } : null;
    openMaandBeslis(k);
    const sh = document.querySelector('#sheet');
    const b = sh.querySelector('[data-sheetbedrag]');
    const uit = { key: k, status: r.status, kleur: tegel ? tegel.dataset.kleur : null,
      bedrag: b ? b.innerText.split('\n').map((s) => s.trim()).filter(Boolean) : [],
      oorzaak: maandBeslisDeel(r).oorzaak,
      tekst: sh.innerText.replace(/\n/g, ' | ') };
    closeSheet();
    return uit;
  }), keys);
};

module.exports = { KLEUR_VAN, beslisKeys, beslisIngangen, beslisTekst, beslisTekstAlles, beslisRegels };

/* v387: de ingang naar de sheet van een regel, zoals de gebruiker hem neemt: een structureel signaal onder 'Let op', en
   dekking, buffer en doel via de sheet van de Beleggen-meter. */
async function openRegelUI(page, k) {
  await page.evaluate(() => gripKiesTab('kiezen'));   // v428: een structureel signaal staat als keuze in Kiezen
  const str = page.locator(`#s-maand [data-letop="str"][onclick*="'${k}'"]`);
  if (await str.count()) { await str.first().click(); return; }
  /* v526: de ingang staat in de sheet van de tegel Fundament: buffer en dekking als voorwaarde, het doel als "telt niet mee" met de ingang naar zijn regel */
  /* v537: de buffer staat in Fundament; dekking (Reserveren) en het doel (Doelen) in het sheet van de tegel Lagen */
  if (k === 'buffer') { await page.click('#s-maand [data-meter="fundament"]'); await page.click('#gripFundamentSheet [data-fundamentvw="buffer"]'); return; }
  await page.click('#s-maand [data-meter="lagen"]');
  await page.click(`#gripLagenSheet [data-lagenregel="${k}"]`);
}
// Grip op een tab: de tabs zijn een stand van het scherm, en Grip opent altijd op Zien
const gripOp = (page, tab) => page.evaluate((t) => { go('maand'); if (t && t !== 'zien') gripKiesTab(t); }, tab);
module.exports.openRegelUI = openRegelUI;
module.exports.gripOp = gripOp;

/* v387: per regel (dekking, buffer, doel) wat de tegel van v340 droeg, nu uit de sheet van de Beleggen-meter: de kleur
   (de status zoals Grip hem leest), de waarde, de maat, de tekst van de rij en de ingang. */
const regelTegels = (page) => page.evaluate(() => {
  const K = { tekort: 'rood', 'let op': 'amber', ok: 'groen' }, per = {};
  window._gripMeter = 'beleggen'; renderGripMeter();
  const RO = maandMetAfspraak(maandMetAccept(maandRegels()));
  for (const e of document.querySelectorAll('#gripMeterSheet [data-meterwv]')) {
    const k = e.dataset.meterwv, r = RO.find((x) => x.key === k);
    const w = e.querySelector('[data-meterwaarde]'), m = e.querySelector('[data-metermaat]');
    per[k] = { kleur: r ? (K[r.status] || 'grijs') : 'grijs', waarde: w ? w.innerText : '', maat: m ? m.innerText : '',
      tekst: e.innerText.replace(/\s+/g, ' '), onclick: e.getAttribute('onclick'),
      oorzaak: r ? ((maandBeslisDeel(r) || {}).oorzaak || '') : '' };
  }
  closeSheet();
  return per;
});
module.exports.regelTegels = regelTegels;

/* v388: een potje boven zijn grens is een signaal van een patroon in Begrijpen. Deze helper opent de signaalkaart
   (de kaart met de handelingen uit Let op) langs de echte route.
   v428: die route is Kiezen. In een patroon is het een eigen keuze ("<potje>: bijstellen of grens", data-kies="sig:<id>"),
   anders de keuze die tot v428 onder Let op stond (data-kies="lo:sig:<id>"). */
async function sigKaart(page, k) {
  k = k || await page.evaluate(() => (valtOpSignals(thisYM())[0] || {}).potjeId);
  const r = await page.evaluate((k) => { go('maand'); gripKiesTab('kiezen'); const id = valtOpId(thisYM(), k);
    return { id, inPatroon: gripPatronen().some((p) => (p.sig || []).some((g) => g.k === k)) }; }, k);
  /* v429: een signaal in een patroon is een gedragskeuze en staat pas onder Te kiezen als het patroon een bevestigde oorzaak
     heeft. Zonder oorzaak staat hij onder Wacht op oorzaak; dan beantwoordt de helper de vraag in Begrijpen langs de route
     van de app (oorzaakKies en oorzaakBevestig, met gevoel: die oorzaak is er altijd), zodat de kaart erachter dezelfde blijft. */
  if (r.inPatroon && !(await page.locator(`#s-maand [data-kies="sig:${r.id}"]`).count())) {
    /* v430: binnen de betaalrekening (spaargeld) is het potje een eigen symptoom (sig:<potje>); de helper beantwoordt de vraag
       van het symptoom waar de keuze onder wacht */
    await page.evaluate(({ k, id }) => { const p = gripPatronen().find((p) => (p.sig || []).some((g) => g.k === k));
      const w = (gripCyclusLees().wacht || []).find((x) => x.id === 'sig:' + id), sid = w && w.sym ? w.sym : 'pat:' + p.id;
      oorzaakKies(sid, 'gevoel'); oorzaakBevestig(sid); go('maand'); gripKiesTab('kiezen'); }, { k, id: r.id });
  }
  const sel = r.inPatroon ? `#s-maand [data-kies="sig:${r.id}"]` : `#s-maand [data-kies="lo:sig:${r.id}"]`;
  await page.locator(sel).click();
  return r.inPatroon;
}
module.exports.sigKaart = sigKaart;

/* v428: wat de kaart Let op droeg staat nu op twee plekken: het feit met zijn sub (het bewijs) in de drill van het symptoom
   (Begrijpen, via Signalen op Zien) en de handeling onder Te kiezen. Deze helper leest beide, in die volgorde. */
async function letOpTekst(page) {
  return page.evaluate(() => { go('maand'); const C = gripCyc(); let t = '';
    for (const s of C.sym.filter((x) => x.bron === 'letop')) { gripNaarSymptoom(s.id); const d = document.querySelector('#gripSymptoom'); t += '\n' + (d ? d.innerText : ''); }
    gripKiesTab('kiezen'); t += '\n' + ((document.querySelector('#gripTeKiezen') || {}).innerText || '');
    return t; });
}
module.exports.letOpTekst = letOpTekst;
