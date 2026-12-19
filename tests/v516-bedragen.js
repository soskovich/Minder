/* v516: de bedragen op Inzichten, Grip (vier tabs) en Plan, als lijst per scherm. Gedeeld door de generator (tests/wip) en de spec,
   zodat de twee dezelfde snede lezen (v104). */
async function bedragen(page) {
  return page.evaluate(() => {
    const re = /-?€\s?[\d.]+(?:,\d{2})?/g, uit = {};
    /* v525: de kaarten van de salarisverdeling (de vorm die v525 verandert) staan buiten de telling.
       v535 (deel 5a): de oude Te-kiezen-items staan nu in blok 1 ("Ook aan je budget") en tellen dus mee; alleen de v532-correcties, hun effect
       en een signaal zonder staaf (deel 5b, nieuw op Kiezen) blijven erbuiten.
       v532: de nieuwe Kiezen-kaarten (Laat je budget kloppen, de salaris-soortvraag) staan er op de goldens niet en blijven dus buiten de telling. */
    /* v551b (ronde 2): de kopregel op Kiezen en Terugblik ([data-gripkoptekst]) herhaalt in een regel wat de tegels en het budgetblok eronder zeggen; de tegels zelf tellen mee */
    const lees = (id) => { const el = document.getElementById(id); if (!el) return []; const c = el.cloneNode(true); for (const x of c.querySelectorAll('#salVoorstelKaart,[data-gripkoptekst],[data-salvmelding],[data-salvvolgend],[data-salmoment1],[data-meter="lagen"],[data-meter="fundament"],[data-meter="doelen"],[data-meter="beleggen"],[data-nietgebruikt],[data-meternuverwacht],[data-kies="lagen:res"],[data-kies^="fundament:"],#gripBudgetKloppen [data-budkloprij]:not([data-kies]),[data-budklopeffect],[data-kiessym],#gripSalarisSoort')) x.remove(); document.body.appendChild(c); const t = c.innerText || ''; c.remove(); return t.match(re) || []; };
    go('ins'); renderIns(); uit.ins = lees('s-ins');
    /* onderhoud8 (punt 74): de bedragen die de dichte kaart Verschuivingen op 07f7dab toonde (de kop met de grootste stap en de oorzaak bij
       Vast), uit dezelfde rekensom (verschuiving(), met de keuze van het standaardpaar en per 30 dagen zoals de kaart). De spec haalt ze van het
       ijkpunt af; de kaart zelf moet weg zijn (uit.verschKaart). */
    uit.verschKaart = !!document.querySelector('#s-ins #insVersch'); uit.verschWeg = [];
    try { const P = verschuivingParen(); if (P.length) { const af = P.map((p, i) => i).filter((i) => verschuivingAfgerond(P[i].b)), i = af.length ? af[af.length - 1] : P.length - 1;
      let p30 = false; try { const Pn = periodeVan(vandaagYMD()); p30 = !!(Pn && Pn.soort === 'periode' && volleperiodes() < 2); } catch (_) {}
      const V = verschuiving(P[i].a, P[i].b, p30), t = (V.grootste ? ' · ' + V.grootste.label + ' ' + (V.grootste.waarde > 0 ? '+' : '−') + euro0(Math.abs(V.grootste.waarde)) : '') + (V.oorzaak ? ' Vast: ' + V.oorzaak : '');
      uit.verschWeg = t.match(re) || []; } } catch (_) {}
    go('maand'); for (const t of ['zien', 'begrijpen', 'kiezen', 'terugblik']) { try { gripKiesTab(t); } catch (_) {}
      /* v534 (C5): Verhouding met je salaris staat sinds v534 in het Logboek en niet meer in Terugblik. De goldens zijn van daarvoor; hij komt
         voor de vergelijking terug op zijn oude plek (voor "Nog niet bepaald", anders achteraan), uit dezelfde bron. Elk bedrag blijft getoetst. */
      let vh = null; if (t === 'terugblik' && !document.querySelector('#gripInhoud #gripVerhouding')) { const H = (typeof verhoudingSalarisHtml === 'function') ? verhoudingSalarisHtml() : ''; if (H) { const w = document.createElement('div'); w.innerHTML = H; vh = w; const ob = document.querySelector('#gripInhoud [data-terugonbepaald]'); const host = ob ? ob.parentElement : null; if (host && host.parentElement) host.parentElement.insertBefore(w, host); else document.getElementById('gripInhoud').appendChild(w); } }
      uit['grip-' + t] = lees('s-maand'); if (vh) vh.remove(); }
    go('vooruit'); renderVooruit(); uit.plan = lees('s-vooruit');
    return uit;
  });
}
module.exports = { bedragen };
