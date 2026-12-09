/* onderhoud1: Verschuivingen aanklikbaar, Peaks servicekosten apart, woning bij Vaste lasten. Fixture tests/onderhoud1-stand.js
   (GECONSTRUEERD, 25 nov 2026). Waar een test zegt "gelijk aan bc2bafd" draait dezelfde fixture op de index.html van bc2bafd
   (git show, in het geheugen) naast de huidige. */
const { test, expect } = require('./klok');
const { execSync } = require('child_process');
const S = require('./onderhoud1-stand');
const { kaalUit } = require('./bron-kaal');
const OUD = execSync('git show bc2bafd:index.html', { cwd: __dirname + '/..', maxBuffer: 64 * 1024 * 1024 }).toString();
const letOp = (page) => page.evaluate(() => gripLetOpItems(maandMetAfspraak(maandMetAccept(maandRegels()).concat(maandStructureel())), valtOpSignals(thisYM()), [])
  .map(x => ({ soort: x.soort, key: x.key || '', naam: x.naam })));
/* v528: november is afgerond zodra zijn korte maand (1–23 nov) voorbij is, dus het standaardpaar is op 25 nov okt → nov in plaats van
   sep → okt. De mechanica van deze ronde (een rij opent zijn boekingen, de kop noemt de oorzaak) wordt op het sep→okt-paar getoetst, dat
   de oktober-boekingen draagt; dat paar wordt expliciet gekozen. */

test.describe('punt 1 · Verschuivingen', () => {
  /* onderhoud8 (punt 74): de kaart Verschuivingen en de sheet achter een rij (openVerschRij) staan niet meer op Inzichten. catLijstSheet blijft,
     want openCategory() tekent er nog mee. De rekensom verschuiving() blijft en wordt hieronder (b, c) direct gelezen. */
  test('verschuiving a: de kaart en de sheet achter een rij zijn weg, de sheet van een categorie niet', async ({ page }) => {
    await S.boot(page);
    const r = await page.evaluate(() => { closeSheet(); go('ins'); renderIns(); const kaart = !!document.getElementById('insVersch');
      const cat = typeof catLijstSheet === 'function';
      return { kaart, rij: typeof window.openVerschRij, toggle: typeof window.verschuivingToggle, cat }; });
    expect(r).toEqual({ kaart: false, rij: 'undefined', toggle: 'undefined', cat: true });
    expect(await kaalUit(page, 'openCategory')).toContain('catLijstSheet(');   // openCategory tekent nog met catLijstSheet
  });
  test('verschuiving b: Vast +EUR 100 en Online shopping +EUR 60: de kop noemt Vast met de oorzaak', async ({ page }) => {
    await S.boot(page);
    const V = await page.evaluate(() => verschuiving('2026-09', '2026-10'));
    expect(V.stappen.map(s => [s.k, s.waarde])).toEqual([['~vast', 100], ['shopping', 60]]);   // invoermeting
    expect(V.grootste).toEqual({ k: '~vast', label: 'Vast', waarde: 100 });
    expect(V.oorzaak).toBe('Peaks Jelani €100 nieuw');
    /* per 30 dagen (v527) blijft Vast de grootste stap met dezelfde oorzaak */
    const V30 = await page.evaluate(() => verschuiving('2026-09', '2026-10', true));
    expect([V30.grootste.k, V30.oorzaak]).toEqual(['~vast', 'Peaks Jelani €100 nieuw']);
  });
  test('verschuiving c: is de oorzaak niet te bepalen, dan staat er geen oorzaakregel', async ({ page }) => {
    await S.boot(page, { diffuus: true });
    const V = await page.evaluate(() => verschuiving('2026-09', '2026-10'));
    expect(V.stappen.map(s => [s.k, s.waarde])).toEqual([['~vast', 120], ['shopping', 60]]);   // invoermeting: drie posten van 40, geen draagt de helft
    expect(V.grootste.k).toBe('~vast');
    expect(V.oorzaak).toBe(null);
    const V30 = await page.evaluate(() => verschuiving('2026-09', '2026-10', true));   // v527: per 30 dagen, zie b
    expect([V30.grootste.k, V30.oorzaak]).toEqual(['~vast', null]);
  });
});

test.describe('punt 2 · een tegenpartij, meer reeksen', () => {
  test('peaks a: EUR 100 eind van de maand en EUR 2,99 rond de 3e zijn twee reeksen (plus de gestopte wekelijkse)', async ({ page }) => {
    await S.boot(page);
    const R = await page.evaluate(() => postReeksen('STICHTING BEHEER DER').map(r => ({ key: r.key, bedrag: r.amount, n: r.n, cadans: r.cadans, laatste: r.lastDate })));
    expect(R).toEqual([
      { key: 'STICHTING BEHEER DER', bedrag: 100, n: 6, cadans: 'maand', laatste: '2026-10-30' },
      { key: 'STICHTING BEHEER DER~10', bedrag: 10, n: 18, cadans: 'week', laatste: '2026-08-31' },
      { key: 'STICHTING BEHEER DER~2.99', bedrag: 2.99, n: 7, cadans: 'maand', laatste: '2026-11-03' }]);
    /* het schema (en dus elk bedrag) blijft EEN post */
    expect(await page.evaluate(() => recurringSchedule(true).filter(s => /STICHTING/.test(s.key)).map(s => s.key))).toEqual(['STICHTING BEHEER DER']);
  });
  test('peaks b: de EUR 100- en EUR 2,99-reeks lopen, dus geen "gestopt?" voor die twee', async ({ page }) => {
    await S.boot(page);
    const st = await page.evaluate(() => Object.fromEntries(Object.entries(postStatusMap()).filter(([k]) => /STICHTING/.test(k)).map(([k, P]) => [k, P.status])));
    expect(st).toEqual({ 'STICHTING BEHEER DER': 'actief', 'STICHTING BEHEER DER~2.99': 'actief', 'STICHTING BEHEER DER~10': 'verlopen' });
    const lo = (await letOp(page)).filter(x => x.soort === 'verlopen');
    expect(lo.map(x => x.key)).toEqual(['STICHTING BEHEER DER~10']);   // alleen de gestopte wekelijkse inleg, en die terecht
    expect(lo[0].naam).toBe('Stichting Beheer Derdengelden (€10) gestopt? · €10 per week · niet betaald sinds 31 aug');
  });
  test('peaks b2: de vorm van de melding. Is de partij zelf gemeten gestopt, dan EEN signaal voor de partij (gelijk aan bc2bafd) en geen voor haar deelreeksen', async ({ page }) => {
    await S.boot(page, { melding: true, html: OUD });
    const oud = (await letOp(page)).filter(x => x.soort === 'verlopen').map(x => x.naam);
    expect(oud).toEqual(['Stichting Beheer Derdengelden gestopt? · €3 per maand · niet betaald sinds 5 okt']);   // invoermeting: dit is de gemelde regel
    const p2 = await page.context().newPage();
    await S.boot(p2, { melding: true });
    expect(await p2.evaluate(() => postReeksen('STICHTING BEHEER DER').length)).toBe(2);   // invoermeting: er zijn reeksen om te splitsen
    expect((await letOp(p2)).filter(x => x.soort === 'verlopen').map(x => x.naam)).toEqual(oud);   // onderhoud1b: de partij is gestopt (sinds 5 okt niets), dus geen splitsing
    expect(await p2.evaluate(() => postStatus('STICHTING BEHEER DER~10').status)).toBe('verlopen');   // de deelreeks erft
  });
  test('peaks e: partij door jou gestopt, deelreeks verlopen: geen signaal, de deelreeks erft "gestopt"', async ({ page }) => {
    await S.boot(page);
    expect((await letOp(page)).filter(x => x.soort === 'verlopen').map(x => x.key)).toEqual(['STICHTING BEHEER DER~10']);   // invoermeting: zonder antwoord vuurt de deelreeks
    await page.evaluate(() => { SET.postStatus = Object.assign({}, SET.postStatus, { 'STICHTING BEHEER DER': { status: 'gestopt', op: '2026-11-10', laatste: '2026-11-03' } }); save(); });
    expect((await letOp(page)).filter(x => x.soort === 'verlopen')).toEqual([]);
    expect(await page.evaluate(() => [postStatus('STICHTING BEHEER DER').status, postStatus('STICHTING BEHEER DER~10').status, postStatus('STICHTING BEHEER DER~2.99').status]))
      .toEqual(['gestopt', 'gestopt', 'gestopt']);   // een antwoord op de partij geldt voor alle reeksen
  });
  test('peaks f: een deelreeks met 2 betalingen is geen eigen reeks (geen sleutel, geen signaal)', async ({ page }) => {
    await S.boot(page, { extra: ['2026-07-12', '2026-08-12'] });
    expect(await page.evaluate(() => TX.filter(t => t.amount === -25).length)).toBe(2);   // invoermeting
    const keys = await page.evaluate(() => postReeksen('STICHTING BEHEER DER').map(r => r.key));
    expect(keys).toEqual(['STICHTING BEHEER DER', 'STICHTING BEHEER DER~10', 'STICHTING BEHEER DER~2.99']);
    expect(await page.evaluate(() => Object.keys(postStatusMap()).filter(k => /~25/.test(k)))).toEqual([]);
    expect((await letOp(page)).filter(x => x.soort === 'verlopen').map(x => x.key)).toEqual(['STICHTING BEHEER DER~10']);
  });
  test('peaks g: een deelreeks met zijn laatste betaling 8 maanden geleden is geen eigen reeks', async ({ page }) => {
    await S.boot(page, { extra: ['2026-01-15', '2026-02-15', '2026-03-15'] });
    expect(await page.evaluate(() => TX.filter(t => t.amount === -25).length)).toBe(3);   // invoermeting: 3 betalingen, laatste 15 mrt (ruim 8 maanden voor 25 nov)
    const keys = await page.evaluate(() => postReeksen('STICHTING BEHEER DER').map(r => r.key));
    expect(keys).toEqual(['STICHTING BEHEER DER', 'STICHTING BEHEER DER~10', 'STICHTING BEHEER DER~2.99']);
    expect((await letOp(page)).filter(x => x.soort === 'verlopen').map(x => x.key)).toEqual(['STICHTING BEHEER DER~10']);
  });
  test('peaks c: EUR 2,99 twee maanden niet gezien geeft wel het signaal', async ({ page }) => {
    await S.boot(page, { servStop: '2026-09' });
    const lo = (await letOp(page)).filter(x => x.soort === 'verlopen').map(x => x.key).sort();
    expect(lo).toEqual(['STICHTING BEHEER DER~10', 'STICHTING BEHEER DER~2.99']);
    const p2 = await page.context().newPage();
    await S.boot(p2, { servStop: '2026-10' });   // een keer gemist: nog geen signaal
    expect((await letOp(p2)).filter(x => x.soort === 'verlopen').map(x => x.key)).toEqual(['STICHTING BEHEER DER~10']);
  });
  test('peaks d: na "Ja, gestopt" bij de gestopte reeks komt het signaal niet terug, ook niet na herladen', async ({ page }) => {
    await S.boot(page);
    await page.evaluate(() => openPostStatus('STICHTING BEHEER DER~10'));
    await page.locator('[data-postzet="gestopt"]').click();
    expect((await letOp(page)).filter(x => x.soort === 'verlopen')).toEqual([]);
    await page.reload(); await page.waitForFunction(() => typeof TX !== 'undefined' && TX.length > 0);
    expect(await page.evaluate(() => postStatus('STICHTING BEHEER DER~10').status)).toBe('gestopt');
    expect((await letOp(page)).filter(x => x.soort === 'verlopen')).toEqual([]);
    expect(await page.evaluate(() => postStatus('STICHTING BEHEER DER').status)).toBe('actief');   // de andere reeksen blijven staan
  });
  test('de bedragen blijven gelijk aan bc2bafd (vaste lasten, nog te betalen, de vooruitblik)', async ({ page }) => {
    const meet = () => { const V = maandVooruit(); return { vls: vasteLastenStand(), fixDue: monthLiquidity().fixDue, vaste: V.vaste, proj: V.projectie, safe: safeToSpend().safe }; };
    for (const o of [{}, { melding: true }, { servStop: '2026-09' }, { extra: ['2026-07-12', '2026-08-12'] }, { extra: ['2026-01-15', '2026-02-15', '2026-03-15'] }]) {
      const p1 = await page.context().newPage(), p2 = await page.context().newPage();
      await S.boot(p1, Object.assign({ html: OUD }, o)); await S.boot(p2, o);
      expect(JSON.stringify(await p2.evaluate(meet))).toBe(JSON.stringify(await p1.evaluate(meet)));
    }
  });
});

test.describe('punt 3 · de woning bij Vaste lasten', () => {
  const samen = (page) => page.evaluate(() => { const m = document.querySelector('#sheet').innerText.match(/samen €([\d.]+)/); return m ? +m[1].replace(/\./g, '') : null; });
  test('woning a: Vaste lasten toont de woning een keer; de totalen zijn gelijk aan bc2bafd', async ({ page }) => {
    const meet = () => { const V = maandVooruit(); return { vls: vasteLastenStand(), fixDue: monthLiquidity().fixDue, vaste: V.vaste, proj: V.projectie }; };
    for (const o of [{}, { woningIncasso: true }]) {
      const p1 = await page.context().newPage(), p2 = await page.context().newPage();
      await S.boot(p1, Object.assign({ html: OUD }, o)); await S.boot(p2, o);
      expect(JSON.stringify(await p2.evaluate(meet))).toBe(JSON.stringify(await p1.evaluate(meet)));
      await p1.evaluate(() => openVasteLasten()); await p2.evaluate(() => openVasteLasten());
      const oudTxt = await p1.locator('#sheet').innerText(), oudSamen = await samen(p1), nuSamen = await samen(p2);
      await expect(p2.locator('[data-vastwoning]')).toHaveCount(1);
      expect(await p2.locator('[data-vastwoning]').innerText()).toContain('€300 per maand · dag 1');
      const cath = (await p2.locator('#sheet').innerText()).match(/Cathalina/g).length;
      expect(cath).toBe(1);   // een keer, ook als de huur als incasso in het schema staat
      if (o.woningIncasso) { expect(oudTxt).toContain('Nathaniel Cathalina'); expect(nuSamen).toBe(oudSamen); }   // de schema-rij is de woning-rij geworden
      else { expect(oudTxt).not.toContain('Cathalina'); expect(nuSamen).toBe(oudSamen + 300); }                   // de woning komt er een keer bij
    }
  });
  test('woning b: Wijzigen EUR 371 naar EUR 71 bewaart de post met EUR 71 (ook vanuit Wat Minder van jou weet)', async ({ page }) => {
    await S.boot(page, { woningBedrag: 371 });
    await page.evaluate(() => openVasteLasten());
    expect(await page.locator('[data-vastwoning]').innerText()).toContain('€371 per maand');
    await page.locator('[data-woningwijzig]').click();
    await page.locator('[data-wwbedrag]').fill('71');
    await page.locator('[data-woningbewaar]').click();
    expect(await page.evaluate(() => { const E = kennisGet('woning|CATHALINA'); return E && [E.bedrag, E.dag, E.ja, kennisWoningKey()]; })).toEqual([71, 1, true, 'CATHALINA']);
    expect(await page.locator('[data-vastwoning]').innerText()).toContain('€71 per maand');
    expect(await page.evaluate(() => woningForecast('2026-12').bedrag)).toBe(71);
    /* in Wat Minder van jou weet opent Wijzigen hetzelfde scherm en vergeet niets */
    await page.evaluate(() => kennisWijzig('k:woning|CATHALINA'));
    await expect(page.locator('#woningWijzig')).toHaveCount(1);
    expect(await page.evaluate(() => !!kennisGet('woning|CATHALINA'))).toBe(true);
  });
  test('woning c: Vergeten vraagt eerst bevestiging in de app; Annuleren laat de post staan', async ({ page }) => {
    await S.boot(page);
    let dialoog = false; page.on('dialog', d => { dialoog = true; d.dismiss(); });
    await page.evaluate(() => openVasteLasten());
    await page.locator('[data-woningvergeet]').click();
    expect(await page.locator('[data-woningvergeettekst]').innerText()).toContain('je woonhuur van €300 per maand');
    expect(await page.evaluate(() => !!kennisGet('woning|CATHALINA'))).toBe(true);   // openen schrijft niets
    await page.locator('[data-woningvergeetterug]').click();
    expect(await page.evaluate(() => !!kennisGet('woning|CATHALINA'))).toBe(true);
    await expect(page.locator('[data-vastwoning]')).toHaveCount(1);
    await page.locator('[data-woningvergeet]').click();
    await page.locator('[data-woningvergeetzet]').click();
    expect(await page.evaluate(() => kennisGet('woning|CATHALINA'))).toBe(null);
    await expect(page.locator('[data-vastwoning]')).toHaveCount(0);
    expect(dialoog).toBe(false);
  });
});
