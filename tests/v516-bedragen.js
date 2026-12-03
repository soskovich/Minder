/* v516: de bedragen op Inzichten, Grip (vier tabs) en Plan, als lijst per scherm. Gedeeld door de generator (tests/wip) en de spec,
   zodat de twee dezelfde snede lezen (v104). */
async function bedragen(page) {
  return page.evaluate(() => {
    const re = /-?€\s?[\d.]+(?:,\d{2})?/g, uit = {};
    /* v525: de kaarten van de salarisverdeling (de vorm die v525 verandert) staan buiten de telling.
       v535 (deel 5a): de oude Te-kiezen-items staan nu in blok 1 ("Ook aan je budget") en tellen dus mee; alleen de v532-correcties, hun effect
       en een signaal zonder staaf (deel 5b, nieuw op Kiezen) blijven erbuiten.
       v532: de nieuwe Kiezen-kaarten (Laat je budget kloppen, de salaris-soortvraag) staan er op de goldens niet en blijven dus buiten de telling. */
    const lees = (id) => { const el = document.getElementById(id); if (!el) return []; const c = el.cloneNode(true); for (const x of c.querySelectorAll('#salVoorstelKaart,[data-salvmelding],[data-salvvolgend],[data-salmoment1],[data-meter="lagen"],[data-meter="fundament"],[data-meter="doelen"],[data-meter="beleggen"],[data-nietgebruikt],[data-meternuverwacht],[data-kies="lagen:res"],[data-kies^="fundament:"],#gripBudgetKloppen [data-budkloprij]:not([data-kies]),[data-budklopeffect],[data-kiessym],#gripSalarisSoort')) x.remove(); document.body.appendChild(c); const t = c.innerText || ''; c.remove(); return t.match(re) || []; };
    go('ins'); renderIns(); uit.ins = lees('s-ins');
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
