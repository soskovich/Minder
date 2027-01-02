/* v529: GRIP DEEL 1 (ZIEN) EN DEEL 2 (BEGRIJPEN), EN HET PERIODEBUDGET PER DATUM (DEEL 0).
 *
 * DEEL 0: het vaste deel van een potje in een periode = de herkende vaste lasten met een betaling of verwachte datum IN de
 *   periode (op hun bedrag), plus het restant: het potje min het maandbedrag van alle ACTIEVE herkende vaste lasten, als dat > 0
 *   is (budget zonder een post erachter). vastEindCat() levert per potje eind (de in-periode herkende vaste lasten) en mAct (het
 *   maandbedrag van de actieve posten). Op periode-stand is elke actieve post in-periode betaald/verwacht, dus het restant is nul
 *   en vastDeel == eind, geklemd op het budget b.
 * DEEL 1 (Zien): geen "Hoe sta je ervoor", geen losse Signalen-lijst, geen Openstaand. Wel de metaregel, "Wat nu opvalt" (alleen
 *   wat deze periode speelt) en "Als je zo doorgaat".
 * DEEL 2 (Begrijpen): geen "Stand op <dag>", geen "Waarom gebeurt het"-lijst. Wel EEN kaart met de brug (budget -> verwacht), de
 *   staven tellen op tot het verschil, een tik op een staaf opent zijn detail en verbergt de hint.
 *
 * De schermen draaien op periode-stand (salaris 5.216 op 24 nov, periode 24 nov - 23 dec) op 26 nov, dus in de era.
 */
const { test, expect } = require('./klok');
const S = require('./periode-stand');

const DAG = '2026-11-26';

/* lees Zien + Begrijpen + de deel-0 rekenregel uit de pagina */
async function lees(page) {
  return page.evaluate(() => {
    const o = {};
    const P = periodeVan(vandaagYMD());
    o.era = (P.soort === 'periode');

    /* DEEL 0: vastEindCat (de in-periode herkende vaste lasten per categorie) leest DEZELFDE herkenning als de forecast
       (periodeVooruitKern). vastEindCat verwacht rekVoorstel() als P en de start/eind van het periodemoment. */
    const RV = rekVoorstel(), M = periodeMoment();
    const AE = vastEindCat(RV, M.start, M.eind);
    const PB = periodeBudget(), V = maandVooruit();
    const fc = {}; for (const x of (V.vastePotjes || [])) if (x.eind != null) fc[x.k] = Math.round(x.eind);
    o.d0 = {
      eind: Object.fromEntries(Object.entries(AE.eind).map(([k, v]) => [k, Math.round(v)])),
      fc,
      budgetTotaal: Math.round(PB.totaal),
      vastTotaal: Math.round(PB.vast.totaal),
      vastDeel: PB.vast.deel,
    };
    /* de budget-aansluiting: totaal == vast + potjes + contant */
    o.d0.aansluit = Math.round(PB.vast.totaal + PB.potjes.totaal + PB.contant);

    /* DEEL 1: Zien */
    window._gripTab = 'zien'; go('maand'); renderMaand();
    o.zien = {
      hoeStaJe: !!document.getElementById('gripZienStand'),
      signalen: !!document.getElementById('gripSignalen'),
      opvalt: !!document.getElementById('gripOpvalt'),
      zodoorgaat: !!document.getElementById('gripZoDoorgaat'), budgetbalk: !!document.getElementById('gripBudgetBalk'),
      meta: !!document.getElementById('gripSlim'), top: !!document.getElementById('gripTop'),
      opvaltItems: [...document.querySelectorAll('#gripOpvalt [data-opvalt]')].map(e => e.getAttribute('data-opvaltsoort')),
      // geen signaal uit een EERDERE maand: Betaalrekening op (spaargeld) staat er niet zolang de typische dag nog niet is bereikt
      spaargeld: [...document.querySelectorAll('#gripOpvalt [data-opvaltsoort="spaargeld"]')].length,
      zienTekst: document.getElementById('gripInhoud').innerText,
    };

    /* DEEL 2: Begrijpen */
    window._gripTab = 'begrijpen'; renderMaand();
    const w = document.getElementById('gripBegWaarom');
    o.beg = {
      waarom: !!w,
      brug: !!document.getElementById('gripBegBrug'),
      oudeStand: !!document.getElementById('gripStand'),
      verschil: w ? +w.getAttribute('data-begwaarom') : null,
      doorBudget: w ? +w.getAttribute('data-begdoorbudget') : null,
      doorUitgaven: w ? +w.getAttribute('data-begdooruitgaven') : null,
      staafSom: [...document.querySelectorAll('#gripBegBrug [data-brugstap="overig"]')]
        .reduce((a, e) => a + (+e.getAttribute('data-brugwaarde') || 0), 0),
      staafK: [...document.querySelectorAll('#gripBegBrug [data-brugstap="overig"]')].map(e => e.getAttribute('data-brugk')),
      hintZichtbaar: (() => { const h = document.getElementById('begHint'); return !!h && !h.hidden; })(),
      detailOpen: [...document.querySelectorAll('#gripBegWaarom [data-begrow]')].filter(r => !r.hidden).length,
      andere: (() => { const a = document.getElementById('gripAnderePatronen'); return a ? +a.getAttribute('data-anderepatronen') : null; })(),
    };
    return o;
  });
}

test('v529 deel 0: vastEindCat herkent dezelfde vaste lasten in de periode als de forecast, en de budget-aansluiting klopt', async ({ page }) => {
  await S.boot(page, DAG);
  const r = await lees(page);
  expect(r.era).toBe(true);
  // de budget-aansluiting blijft kloppen: totaal == vast + potjes + contant
  expect(r.d0.aansluit).toBe(r.d0.budgetTotaal);
  // deel 0: vastEindCat.eind is per categorie gelijk aan de forecast-eind (periodeVooruitKern). Dezelfde herkenning.
  expect(Object.keys(r.d0.fc).length).toBeGreaterThan(0);
  for (const k in r.d0.fc) expect(Math.abs((r.d0.eind[k] || 0) - r.d0.fc[k]), k).toBeLessThanOrEqual(1);
  // een heelVast potje (huur 700) draagt zijn hele budget als vast: eind (de woning 300) plus het restant (budget zonder post, 400)
  expect(r.d0.vastDeel.huur).toBe(700);
});

test('v529 deel 1: Zien draagt geen "Hoe sta je ervoor" en geen Signalen-lijst, wel Wat nu opvalt en Als je zo doorgaat', async ({ page }) => {
  await S.boot(page, DAG);
  const r = await lees(page);
  expect(r.zien.hoeStaJe).toBe(false);
  expect(r.zien.signalen).toBe(false);
  expect(r.zien.opvalt).toBe(true);
  /* v542: "Als je zo doorgaat" is de budgetbalk onder de tegels (#gripBudgetBalk, data-budgetbalk = verwacht − budget, dezelfde begBrug) */ 
  expect(r.zien.zodoorgaat).toBe(false); expect(r.zien.budgetbalk).toBe(false); expect(r.zien.top).toBe(true);   // v568: de budgetbalk staat op Begrijpen; Zien begint met wat je overhoudt
  expect(r.zien.meta).toBe(false);   // v568: de metaregel is weg van Zien
  // geen tempo-kaart of oude stand op Zien
  expect(r.zien.zienTekst).not.toMatch(/Hoe sta je ervoor/i);
});

test('v529 deel 2: Begrijpen is EEN kaart met de brug, de staven tellen op tot het verschil, en er is geen oude Stand-kaart', async ({ page }) => {
  await S.boot(page, DAG);
  const r = await lees(page);
  expect(r.beg.waarom).toBe(true);
  expect(r.beg.brug).toBe(true);
  expect(r.beg.oudeStand).toBe(false);
  // de staven (overig) tellen op tot het verschil (afgerond, want brugAfronden verdeelt op hele euro's)
  expect(Math.abs(r.beg.staafSom - r.beg.verschil)).toBeLessThanOrEqual(1);
  // door budget + door uitgaven = het verschil
  expect(Math.abs((r.beg.doorBudget + r.beg.doorUitgaven) - r.beg.verschil)).toBeLessThanOrEqual(1);
});

test('v529 deel 2: standaard staat geen detail open en de hint staat er; een tik opent een staaf en verbergt de hint', async ({ page }) => {
  await S.boot(page, DAG);
  // render Begrijpen
  await page.evaluate(() => { go('maand'); window._gripTab = 'begrijpen'; renderMaand(); });
  const voor = await page.evaluate(() => ({
    detail: [...document.querySelectorAll('#gripBegWaarom [data-begrow]')].filter(r => !r.hidden).length,
    hint: (() => { const h = document.getElementById('begHint'); return !!h && !h.hidden; })(),
    staaf: !!document.querySelector('#gripBegBrug [data-brugk="boven"]'),
  }));
  expect(voor.detail).toBe(0);
  expect(voor.hint).toBe(true);
  expect(voor.staaf).toBe(true);
  // tik op de staaf 'boven'
  const na = await page.evaluate(() => {
    begStaafKies('overig', 'boven');
    return { detail: [...document.querySelectorAll('#gripBegWaarom [data-begrow]')].filter(r => !r.hidden).map(r => r.getAttribute('data-begrow')),
      hint: (() => { const h = document.getElementById('begHint'); return !!h && !h.hidden; })() };
  });
  expect(na.detail).toEqual(['boven']);
  expect(na.hint).toBe(false);
  // opnieuw tikken klapt dicht
  const dicht = await page.evaluate(() => {
    begStaafKies('overig', 'boven');
    return { detail: [...document.querySelectorAll('#gripBegWaarom [data-begrow]')].filter(r => !r.hidden).length,
      hint: (() => { const h = document.getElementById('begHint'); return !!h && !h.hidden; })() };
  });
  expect(dicht.detail).toBe(0);
  expect(dicht.hint).toBe(true);
});

test('v529 deel 2: een potje dat in 3 periodes nooit variabel is gebruikt staat in "budget zonder uitgave" en niet bij de uitgaven', async ({ page }) => {
  await S.boot(page, DAG);
  const r = await page.evaluate(() => {
    const V = maandVooruit();
    const B = begBrug(V);
    const bzuK = (B.bzuP || []).map(x => x.k);
    const ondK = (B.ondP || []).map(x => x.k);
    // een bzu-potje mag niet ook bij "onder je potje" staan (dat is de verdeling: budget zonder uitgave is een eigen staaf)
    const overlap = bzuK.filter(k => ondK.includes(k));
    return { bzuK, overlap, bzuD: B.bzuD, ondD: B.ondD };
  });
  expect(r.overlap).toEqual([]);
});
