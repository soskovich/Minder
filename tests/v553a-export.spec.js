/* v553a OP JE EIGEN BACK-UP VAN 24 DEC (MINDER_EXPORT_24DEC, het pad naar het json-bestand; de back-up staat nooit in de repo). Zonder die
   variabele slaat hij over. Er staan geen bedragen of namen uit de back-up in deze spec: elke bewering is een verband tussen getallen van de app. */
const { test, expect } = require('./klok');
const fs = require('fs');
const H = require('./v549-helpers');
const pad = process.env.MINDER_EXPORT_24DEC;
const boot = (page, dag) => H.laad(page, JSON.parse(fs.readFileSync(pad, 'utf8')), 390, 844, null, dag);
test.describe('v553a op de back-up van 24 dec', () => {
  test.skip(!pad, 'MINDER_EXPORT_24DEC is niet gezet');
  test('de sheet telt niets dubbel en Vastleggen kan', async ({ page }) => {
    await boot(page, '2026-12-24');
    const r = await page.evaluate(() => { go('maand'); render(); const kaart = !!document.querySelector('#s-maand [data-salvmelding]'); openPeriodeStart(); const P = salVerdeelP(), G = salAlGedaan(P), A = salAfspraakBedragen(P, window._salv), s = document.getElementById('sheet');
      return { kaart, nog: overboekVerwacht().filter((x) => x.nog > 0.5).length, tekst: s.textContent, dicht: s.querySelector('[data-salvakkoord]').disabled, rek: G && G.rek, vast: A.vast, sal: P.salAcc, start: periodeMoment() }; });
    expect(r.rek, 'er is al overgemaakt').toBeTruthy(); expect(r.dicht).toBe(false); expect(r.tekst).not.toContain('meer dan je salaris');
    if (!r.nog) { expect(r.kaart).toBe(false); for (const a in r.rek) if (a !== r.sal) expect(r.vast.rek[a]).toBe(r.rek[a]); }
  });
  test('een betaling die helemaal uit een doel kwam zit in geen patroon', async ({ page }) => {
    await boot(page, '2026-12-24');
    const fout = await page.evaluate(() => { const uit = new Set(TX.filter((t) => t.amount < 0 && uitDoelBedrag(t) > 0 && uitgaveNorm(t) <= 0.5).map(recurKey)); const n = (k) => TX.filter((t) => t.amount < 0 && recurKey(t) === k && uitgaveNorm(t) > 0.5).length;
      const alleen = [...uit].filter((k) => k && !n(k)); return { alleen: alleen.length, inSchema: recurringSchedule(true).filter((s) => alleen.includes(s.key)).length, vast: rekVoorstel().vastAlle.filter((x) => alleen.includes(x.key)).length }; });
    expect(fout.inSchema).toBe(0); expect(fout.vast).toBe(0);
  });
  test('Grip past op 390 x 844', async ({ page }) => {
    await boot(page, '2026-12-24'); await H.naar(page, 'maand'); const p = await H.pas(page, 'maand'); expect(p.bodem).toBeLessThanOrEqual(p.grens); expect(p.scrollH).toBeLessThanOrEqual(p.clientH); expect(await H.breuken(page, 'maand')).toEqual([]);
  });
});

/* RONDE 2: DE OORZAAK VAN DE TWEE VERSCHOVEN PINS, op de back-up zelf en naast main 46abe04 (git show): elke post die in het schema anders is, heeft een
   betaling uit een doel of reservering, en een potje heeft alleen een ander vast deel als zo'n post erin valt.
   RONDE 3: daarnaast "alleen de correctie": main zonder de volledig gedekte boekingen van precies die posten. Het vaste deel per potje en "laten staan" per
   rekening horen daaraan gelijk te zijn; de regel ALLEEN DE CORRECTIE noemt dat bedrag. En de terugval (posten van vorige maand buiten het schema) staat er bij
   naam met zijn dekking: ronde 2 haalde daar posten weg die niet in `posten` stonden, dus die stonden nergens in de uitvoer. */
const oudeHtml = () => require('child_process').execSync('git show 46abe04:index.html', { maxBuffer: 1 << 26 }).toString();
for (const [env, dag, pin] of [['MINDER_EXPORT_11DEC1', '2026-12-14', 'v548 de vakken'], ['MINDER_EXPORT_11DEC', '2026-12-11', 'v545 het voorstel']]) test(`oorzaak · ${pin} (${env})`, async ({ page, context }) => {
  if (!process.env[env]) { test.skip(); return; }
  test.setTimeout(240000);
  const lees = async (pg, html, zonder) => { if (html) await pg.route(/index\.html/, (r) => r.fulfill({ contentType: 'text/html', body: html })); await H.laad(pg, JSON.parse(fs.readFileSync(process.env[env], 'utf8')), 390, 844, null, dag);
    return pg.evaluate((zonder) => { if (zonder) { TX = TX.filter((t) => !(t.amount < 0 && zonder.includes(recurKey(t)) && uitgaveNorm(t) <= 0.5)); SET.periodeBudgetVast = {}; save(); buildAccMeta(); } runMemoVergeten(); window._rekV = null; const S = {}, V = {}, sp = {}, gedekt = {}, cats = {};
      for (const s of recurringSchedule().filter((x) => x.type === 'fixed')) S[s.key] = Math.round(s.amount * 100) / 100;
      const R = rekVoorstel(); for (const x of R.vastAlle) V[x.key] = [Math.round(x.termijn * 100) / 100, rekNaam(x.acc)];
      const B = budgetVoorPeriode(periodeVan('2026-12-28')).split; for (const k in B) sp[k] = B[k].vast;
      for (const t of TX) if (t.amount < 0) { const k = recurKey(t); (cats[k] = cats[k] || {})[catOf(t)] = 1; const d = uitDoelBedrag(t) + uitReserveringBedrag(t); if (d > 0) (gedekt[k] = gedekt[k] || []).push([String(t.date).slice(0, 10), Math.round(-t.amount * 100) / 100, Math.round(d * 100) / 100]); }
      const ym = vandaagYMD().slice(0, 7), nog = monthLiquidity().fixDueItems.map((x) => ({ key: x.key, naam: x.name, cat: x.cat, bedrag: Math.round(x.amount * 100) / 100, terugval: !!x.terugval, vorige: TX.filter((t) => t.amount < 0 && recurKey(t) === x.key && String(t.date).slice(0, 7) === prevYM(ym)).map((t) => [String(t.date).slice(0, 10), Math.round(-t.amount * 100) / 100, 'doel ' + uitDoelBedrag(t), 'reservering ' + uitReserveringBedrag(t)]) }));
      return { nog, patroon: typeof patroonBedrag === 'function', S, V, sp, gedekt, cats: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, Object.keys(v)])), rek: Object.fromEntries(R.rek.map((r) => [rekNaam(r.acc), r.laten])) }; }, zonder || null); };
  const nu = await lees(page), p2 = await context.newPage(), oud = await lees(p2, oudeHtml());
  expect([nu.patroon, oud.patroon], 'de tweede pagina draait main').toEqual([true, false]);
  const anders = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const posten = [...new Set([...anders(oud.S, nu.S), ...anders(oud.V, nu.V)])], potjes = anders(oud.sp, nu.sp);
  for (const k of posten) console.log(`V553A2 ${env} ${k}: schema ${oud.S[k]} -> ${nu.S[k]}, voorstel ${oud.V[k]} -> ${nu.V[k]}, gedekt ${JSON.stringify(nu.gedekt[k] || [])}`);
  for (const k of potjes) console.log(`V553A2 ${env} vast deel van potje ${k}: ${oud.sp[k]} -> ${nu.sp[k]}`);
  console.log(`V553A2 ${env} laten staan ${JSON.stringify(oud.rek)} -> ${JSON.stringify(nu.rek)}`);
  for (const x of oud.nog.filter((x) => x.terugval)) console.log(`V553A3 ${env} terugval op main: ${x.naam} [${x.cat}] ${x.bedrag}, nu ${JSON.stringify((nu.nog.find((y) => y.key === x.key) || {}).bedrag)}, vorige maand ${JSON.stringify(x.vorige)}`);
  const p3 = await context.newPage(), ref = await lees(p3, oudeHtml(), posten);
  console.log(`V553A3 ${env} ALLEEN DE CORRECTIE (${posten.join(', ')}): laten staan ${JSON.stringify(ref.rek)}, vast deel ${JSON.stringify(ref.sp)}`);
  expect(nu.rek, 'laten staan: alleen de correctie').toEqual(ref.rek); expect(nu.sp, 'het vaste deel per potje: alleen de correctie').toEqual(ref.sp);
  for (const x of oud.nog.filter((x) => x.terugval && !posten.includes(x.key))) expect((nu.nog.find((y) => y.key === x.key) || {}).bedrag, `${x.naam} blijft in nog te betalen`).toBe(x.bedrag);
  for (const k of posten) expect((nu.gedekt[k] || []).length, `${k} heeft een betaling uit een doel of reservering`).toBeGreaterThan(0);
  for (const c of potjes) expect(posten.some((k) => (nu.cats[k] || []).includes(c)), `potje ${c} hoort bij zo'n post`).toBe(true);
});
