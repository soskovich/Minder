/* v549b · ELKE PAGINA PAST, OP ELKE BESCHIKBARE BACK-UP (gevraagd door de gebruiker na de suite met al zijn back-ups).
 * SINDS v567 (ronde 2) MAG HOME SCROLLEN (met vragen erbij, het ontwerp van v566): daar staan het totaal saldo en de bovenste vraag binnen het eerste
 * scherm. Inzichten, Plan (elke laag dicht) en Grip blijven op een scherm. Zonder back-up draait hetzelfde in v566.spec.js 15 en v567.spec.js 14.
 * Per back-up en per pagina (Home, Inzichten, Plan, Grip) op 390 x 844: de onderkant van het laatste zichtbare element ligt boven de
 * koopbalk (Grip) of boven de onderbalk (de andere drie), en de pagina scrolt niet (scrollHeight <= clientHeight). Een dichte sectie telt
 * niet mee (Chromium tekent zijn inhoud niet). De back-ups staan nooit in de repo; elk heeft een eigen variabele, en zonder die variabele
 * skipt die back-up met zijn naam. MINDER_EXPORT (zonder achtervoegsel) is per spec een andere back-up: hij telt hier als de back-up van de
 * dag in zijn eigen tijdstempel (ts), tenzij die dag al een eigen variabele heeft.
 *   MINDER_EXPORT_29NOV=<pad> MINDER_EXPORT_1202=<pad> ... MINDER_EXPORT_22DEC=<pad> TZ=Europe/Amsterdam npx playwright test tests/v549b-fit.spec.js --reporter=line */
const fs = require('fs');
const { test, expect } = require('./klok');
const H = require('./v549-helpers');

const BACKUPS = [
  { naam: '29 nov', dag: '2026-11-29', vars: ['MINDER_EXPORT_29NOV'] },
  { naam: '2 dec', dag: '2026-12-02', vars: ['MINDER_EXPORT_1202', 'MINDER_EXPORT_2DEC'] },
  { naam: '4 dec', dag: '2026-12-04', vars: ['MINDER_EXPORT_4DEC'] },
  { naam: '6 dec', dag: '2026-12-06', vars: ['MINDER_EXPORT_6DEC'] },
  { naam: '8 dec', dag: '2026-12-08', vars: ['MINDER_EXPORT_8DEC'] },
  { naam: '9 dec', dag: '2026-12-09', vars: ['MINDER_EXPORT_9DEC'] },
  { naam: '11 dec', dag: '2026-12-11', vars: ['MINDER_EXPORT_11DEC'] },
  { naam: '11 dec_1', dag: '2026-12-11', vars: ['MINDER_EXPORT_11DEC1'] },
  { naam: '15 dec', dag: '2026-12-15', vars: ['MINDER_EXPORT_15DEC'] },
  { naam: '17 dec', dag: '2026-12-17', vars: ['MINDER_EXPORT_17DEC'] },
  /* v552 ronde 2 (punt 3): de back-up van 22 dec, na het salaris van 21 dec en voor de periodestart (24 dec); ook op 23 dec (RONDE3) */
  { naam: '22 dec', dag: '2026-12-22', vars: ['MINDER_EXPORT_22DEC'] },
];
const amsDag = (ms) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' });
/* MINDER_EXPORT: de dag uit zijn tijdstempel vult een back-up zonder eigen variabele */
(() => { const p = process.env.MINDER_EXPORT; if (!p) return; let d = null; try { d = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return; }
  const dag = d && d.ts ? amsDag(d.ts) : null; if (!dag) return;
  const b = BACKUPS.find((x) => x.dag === dag && !x.vars.some((v) => process.env[v]));
  if (b) b.vars.push('MINDER_EXPORT'); else if (!BACKUPS.some((x) => x.dag === dag)) BACKUPS.push({ naam: dag, dag, vars: ['MINDER_EXPORT'] }); })();
/* de dag van MINDER_EXPORT (uit zijn tijdstempel), zodat een gepinde dag van een back-up ook via MINDER_EXPORT draait als die back-up die dag is */
const EXPORT_DAG = (() => { const p = process.env.MINDER_EXPORT; if (!p) return null; try { const d = JSON.parse(fs.readFileSync(p, 'utf8')); return d && d.ts ? amsDag(d.ts) : null; } catch (_) { return null; } })();
const pad = (b) => { for (const v of b.vars) if (process.env[v]) return process.env[v]; if (b.bronDag && EXPORT_DAG === b.bronDag && process.env.MINDER_EXPORT) return process.env.MINDER_EXPORT; return null; };
const PAG = { dash: 'Home', ins: 'Inzichten', vooruit: 'Plan', maand: 'Grip' };

test('welke back-ups ontbreken (een melding, geen toets)', async ({}, ti) => {
  const mist = BACKUPS.filter((b) => !pad(b)).map((b) => `${b.naam} (${b.vars.join(' of ')})`);
  ti.annotations.push({ type: 'ontbreekt', description: mist.length ? mist.join(', ') : 'geen' });
  console.log('V549B ontbrekende back-ups:', mist.length ? mist.join(', ') : 'geen');
});

/* v549b (punt 1): BENADERINGEN ROND HET SALARIS: een back-up op een gepinde latere dag (de klok, niet de gegevens). Ligt de dag voor de
   tijdstempel van de back-up, dan skipt hij met die reden (een back-up kan geen dag van voor zijn eigen export dragen). */
const GEPIND = [
  ...['2026-12-17', '2026-12-19', '2026-12-21', '2026-12-22'].map((dag) => ({ naam: `15 dec op ${dag.slice(8)} dec`, dag, vars: ['MINDER_EXPORT_15DEC'], gepind: true })),
  ...['2026-11-25', '2026-11-27'].map((dag) => ({ naam: `29 nov op ${dag.slice(8)} nov`, dag, vars: ['MINDER_EXPORT_29NOV'], gepind: true })),
];
/* onderhoud 11 (punt 88): DE BACK-UP VAN 15 DEC OP 19 EN 23 DEC (de laatste sync 4 en 8 dagen oud): Home, Inzichten, Plan en Grip passen,
   en de waarschuwing over de oude sync staat als EEN regel bovenaan Home, zichtbaar, met het aantal dagen ("Niet bijgewerkt sinds ... · N
   dagen ›"). Tot onderhoud 11 droegen deze dagen twee losse meldingen en liep Home tot 846 px tegen 772 (v549c). */
/* onderhoud 12 (punt 2): ook de back-up van 11 dec_1 op 19 en 23 dec (gemeten door de gebruiker: Grip scrolde 32 px, inhoud tot 694 tegen
   de koopbalk op 699, scrollHeight 876; onder de pagina een leeg DIV.vak-in met een BUTTON.btn.sec, de dichte kaart "Je salarisverdeling").
   Op deze dagen toetst de fit ook dat na laden geen element met hoogte > 0 onder de viewport ligt, behalve de vaste balken (H.onderViewport):
   de inhoud van een dichte sectie telt daar wel mee, en mag dus geen hoogte hebben. */
const OUDESYNC = [['15 dec', 'MINDER_EXPORT_15DEC'], ['11 dec_1', 'MINDER_EXPORT_11DEC1']].flatMap(([b, v]) => ['2026-12-19', '2026-12-23']
  .map((dag) => ({ naam: `${b} op ${dag.slice(8)} dec (oude sync)`, dag, vars: [v], gepind: true, alle: true })));
/* v551 (deel 2, ronde 3): DE DAGEN WAAROP DE GEBRUIKER GRIP ECHT GEBRUIKT, rond salaris en afsluiting (gemeten door de gebruiker op c9a21ee: Kiezen tot
   735 tegen de koopbalk op 699, Terugblik op 23 dec tot 935 met de kaart "Hoeveel contant heb je nog?" onder de viewport). Grip op 19, 22 en 23 dec
   voor de back-ups van 15 dec, 17 dec en 11 dec_1: 15 dec op 19, 22 en 23 dec staan al in GEPIND en OUDESYNC, 11 dec_1 op 19 en 23 in OUDESYNC; hier komen 17 dec op
   19, 22 en 23 en 11 dec_1 op 22 erbij. */
const RONDE3 = [['17 dec', ['MINDER_EXPORT_17DEC'], '2026-12-17', ['2026-12-19', '2026-12-22', '2026-12-23']],
  ['11 dec_1', ['MINDER_EXPORT_11DEC1'], null, ['2026-12-22']], ['22 dec', ['MINDER_EXPORT_22DEC'], '2026-12-22', ['2026-12-23']]].flatMap(([b, vars, bronDag, dagen]) => dagen
  .map((dag) => ({ naam: `${b} op ${dag.slice(8)} dec`, dag, vars, bronDag, gepind: true })));
/* de eerste melding van Wat nu opvalt staat volledig boven de koopbalk */
const eersteMelding = (page) => page.evaluate(() => { const o = document.querySelector('#gripOpvalt [data-opvalt]'); const kb = document.getElementById('gripKoopbalk');
  if (!o || !kb) return null; return { bodem: Math.round(o.getBoundingClientRect().bottom), grens: Math.round(kb.getBoundingClientRect().top) }; });

for (const b of [...BACKUPS, ...GEPIND, ...OUDESYNC, ...RONDE3]) {
  test(`fit · ${b.naam}: ${b.gepind && !b.alle ? 'Grip past' : 'Inzichten, Plan en Grip passen, Home toont saldo en eerste vraag'} op 390 x 844`, async ({ page }, ti) => {
    const p = pad(b); if (!p) { ti.skip(true, `back-up ${b.naam} ontbreekt: zet ${b.vars.join(' of ')}`); return; }
    test.setTimeout(120000);
    const d = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (b.gepind && d.ts && amsDag(d.ts) > b.dag) { console.log('V549B gepind overgeslagen', b.naam, 'tijdstempel', amsDag(d.ts)); ti.skip(true, `${b.naam}: de dag ligt voor de tijdstempel van de back-up (${amsDag(d.ts)})`); return; }
    await H.laad(page, d, 390, 844, null, b.dag);
    const fout = [];
    /* een gepinde dag is een benadering van Grip rond het salaris: de gegevens blijven van de exportdag, dus Home draagt daar de
       meldingen over een oude sync (niet bijgewerkt sinds, data is N dagen oud) die op een echte back-up van die dag niet staan */
    for (const s of (b.gepind && !b.alle ? ['maand'] : Object.keys(PAG))) { await H.naar(page, s); const r = await H.pas(page, s);
      console.log('V549B fit', b.naam, PAG[s], JSON.stringify(r));
      if (s === 'dash') { const h = await H.homeEerst(page); console.log('V549B home', b.naam, JSON.stringify(h)); fout.push(...H.homeFout(h)); continue; }   // v566: Home scrolt met vragen erbij (het ontwerp)
      if (r.bodem > r.grens) fout.push(`${PAG[s]}: onderkant ${r.bodem} onder de ${s === 'maand' ? 'koopbalk' : 'onderbalk'} (${r.grens})`);
      if (r.scrollH > r.clientH) fout.push(`${PAG[s]}: scrollHeight ${r.scrollH} > ${r.clientH}`);
      if (b.alle) { const o = await H.onderViewport(page, s); if (o.length) fout.push(`${PAG[s]}: onder de viewport: ${o.join(', ')}`); }
      if (s === 'maand') { const m = await eersteMelding(page); console.log('V549B eerste melding', b.naam, JSON.stringify(m));
        if (m && m.bodem > m.grens) fout.push(`Grip: eerste melding van Wat nu opvalt eindigt op ${m.bodem}, onder de koopbalk (${m.grens})`); }
      /* v551 (deel 2, punt 90): ook Kiezen en Terugblik passen boven de koopbalk (de meting schuift rijen naar "nog N"); na laden niets onder de viewport */
      if (s === 'maand') for (const t of ['terugblik']) {   // v565: Kiezen scrolt (keuze van de gebruiker)
        await page.evaluate((t) => { try { closeSheet(); } catch (_) {} gripKiesTab(t); }, t); await page.waitForTimeout(250);
        await page.evaluate(() => { try { closeSheet(); } catch (_) {} }); const r2 = await H.pas(page, 'maand'); console.log('V549B fit', b.naam, 'Grip ' + t, JSON.stringify(r2));
        if (r2.bodem > r2.grens) fout.push(`Grip ${t}: onderkant ${r2.bodem} onder de koopbalk (${r2.grens})`);
        if (r2.scrollH > r2.clientH) fout.push(`Grip ${t}: scrollHeight ${r2.scrollH} > ${r2.clientH}`);
        const o2 = await H.onderViewport(page, 'maand'); if (o2.length) fout.push(`Grip ${t}: onder de viewport: ${o2.join(', ')}`);
        /* v551b (punt 1): niet alles wegduwen. Kiezen: minstens twee open keuzes en twee afspraakrijen met chip zichtbaar (als ze er zijn);
           Terugblik: de vakjes en minstens twee gemeten keuzes zichtbaar (als er twee zijn). Zichtbaar = een rij buiten "nog N". */
        const z = await page.evaluate(() => { const zien = (() => { try { return gripOpenAantal(gripCyc()); } catch (_) { return null; } })();
          const ao = document.getElementById('gripKiesOpen'), ap = document.getElementById('gripAfsprakenPeriode');
          return { openN: ao ? +ao.dataset.kiesopenn : 0, openZicht: document.querySelectorAll('#gripKiesOpen > [data-kiesopen]').length, zien,
            afspN: ap ? +ap.dataset.afsprakenperiode : 0, afspZicht: [...document.querySelectorAll('#gripAfsprakenPeriode > details[data-afsprij]')].filter((d) => d.querySelector('[data-afsprijstatus]') && d.querySelector('[data-afsprijstips]')).length,
            terugN: document.querySelectorAll('[data-terugperiode] details[data-terugrij]').length, terugZicht: document.querySelectorAll('[data-terugperiode] > details[data-terugrij]').length,
            vakjes: document.querySelectorAll('[data-terugvakje]').length, periode: !!document.querySelector('[data-terugperiode]') }; });
        console.log('V551B zicht', b.naam, t, JSON.stringify(z));
        /* v551 (ronde 3): de afsluitvraag is een compacte rij, de contant-vraag staat niet in de Terugblik, en "staat sinds … open" staat in de rij van zijn keuze */
        const q = await page.evaluate(() => { const a = document.querySelector('[data-terugafsluitvraag]'); return { afsH: a ? Math.round(a.getBoundingClientRect().height) : 0,
          kasTerug: !!document.querySelector('#s-maand [data-terugblik]') && !!document.querySelector('#s-maand #kasVraag'),
          ligtLos: [...document.querySelectorAll('[data-stapligt]')].filter((e) => !e.closest('[data-kiesopen] [data-kies]')).length + (/staat sinds .* open/.test(document.getElementById('s-maand').textContent) ? 1 : 0) }; });
        if (t === 'terugblik') { if (q.afsH > 44) fout.push(`Terugblik: de afsluitvraag is ${q.afsH} px hoog, geen compacte rij`); if (q.kasTerug) fout.push('Terugblik: de contant-vraag staat als kaart in de Terugblik'); }
        if (t === 'kiezen' && q.ligtLos) fout.push('Kiezen: "staat sinds … open" als losse regel');
        if (t === 'kiezen') { if (z.openZicht < Math.min(2, z.openN)) fout.push(`Kiezen: ${z.openZicht} open keuzes zichtbaar van ${z.openN}`);
          if (z.afspZicht < Math.min(2, z.afspN)) fout.push(`Kiezen: ${z.afspZicht} afspraakrijen met chip zichtbaar van ${z.afspN}`);
          if (z.zien != null && z.zien !== z.openN) fout.push(`Kiezen: Open · ${z.openN} tegen ${z.zien} op Zien`); }
        else if (z.periode) { if (z.vakjes !== 2) fout.push('Terugblik: geen vakjes Vanzelf en Regel'); if (z.terugZicht < Math.min(2, z.terugN)) fout.push(`Terugblik: ${z.terugZicht} gemeten keuzes zichtbaar van ${z.terugN}`); } } }
    if (b.alle) { await H.naar(page, 'dash');
      const w = await page.evaluate(() => { const e = document.querySelector('#s-dash [data-homeversheid]'); if (!e) return null; const r = e.getBoundingClientRect();
        return { tekst: e.innerText.replace(/\s+/g, ' ').trim(), eerste: document.getElementById('s-dash').firstElementChild === e, top: Math.round(r.top), bodem: Math.round(r.bottom), h: Math.round(r.height), warn: e.classList.contains('warn') }; });
      console.log('V549B oude sync', b.naam, JSON.stringify(w));
      if (!w) fout.push('Home: geen waarschuwingsregel over de oude sync');
      else { if (!/^Niet bijgewerkt sinds \d+ \w+ · \d+ dagen? ›$/.test(w.tekst)) fout.push(`Home: de regel noemt geen datum en aantal dagen: "${w.tekst}"`);
        if (!w.eerste || !w.warn || w.h <= 0 || w.bodem > 844) fout.push(`Home: de regel staat niet zichtbaar bovenaan (${JSON.stringify(w)})`); } }
    expect(fout, b.naam).toEqual([]);
  });
}

/* v549b (punt 2): DE BUDGET-REGEL OP GRIP STAAT VOLLEDIG IN BEELD op 360 en 390 px: geen horizontale overloop, en "onder budget" / "boven
   budget" ligt binnen de rechterrand van de kaart (een Range rond het woord, niet innerText: die leest ook afgekapte tekst). */
for (const b of [...BACKUPS, { naam: '15 dec op 21 dec', dag: '2026-12-21', vars: ['MINDER_EXPORT_15DEC'], gepind: true }]) {
  for (const w of [360, 390]) {
    test(`budget-regel in beeld · ${b.naam} · ${w}px`, async ({ page }, ti) => {
      const p = pad(b); if (!p) { ti.skip(true, `back-up ${b.naam} ontbreekt: zet ${b.vars.join(' of ')}`); return; }
      test.setTimeout(90000);
      await H.laad(page, JSON.parse(fs.readFileSync(p, 'utf8')), w, 844, null, b.dag); await H.naar(page, 'maand');
      const r = await page.evaluate(() => { const c = document.querySelector('#gripBudgetBalk [data-budgetchips]'); if (!c) return null;
        const kaart = document.getElementById('gripBudgetBalk').getBoundingClientRect(), uit = [], woorden = [];
        if (c.scrollWidth > c.clientWidth) uit.push(`scrollWidth ${c.scrollWidth} > clientWidth ${c.clientWidth}`);
        const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n;
        while ((n = tw.nextNode())) { const re = /(onder|boven) budget/g; let m; while ((m = re.exec(n.nodeValue))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
          for (const q of rg.getClientRects()) { if (!q.width) continue; woorden.push(m[0]); if (q.right > kaart.right + 0.5 || q.left < kaart.left - 0.5) uit.push(`"${m[0]}" buiten de kaart (${Math.round(q.right)} > ${Math.round(kaart.right)})`); } } }
        return { uit, woorden, tekst: c.textContent }; });
      if (!r) { ti.skip(true, `${b.naam}: geen budget-regel op deze dag`); return; }
      console.log('V549B budget-regel', b.naam, w, JSON.stringify(r));
      expect(r.woorden.length, 'de richting staat in woorden').toBeGreaterThan(0);
      expect(r.uit, `${b.naam} ${w}px`).toEqual([]);
    });
  }
}
