/* onderhoud 11 (punt 44): EEN LENING-ID IS UNIEK, OOK BINNEN DEZELFDE MILLISECONDE. v420 "uitgeleend" was 1 op ~100 tot ~1700 rood:
 * de test markeert drie leningen in een evaluate, de klok staat in die stand stil (Date.now() is binnen en tussen de aanroepen gelijk,
 * gemeten), en de id was 'l' + Date.now() + een van 1000 achtervoegsels. Kregen Western Union en een andere lening dezelfde id, dan vond
 * loanRepay(id) de eerste lening met die id en bleef Western Union open (405,99 in plaats van 0). Deze test maakt dat deterministisch:
 * Math.random geeft steeds hetzelfde getal, dus zonder de unieke-id-toets hebben alle drie de leningen dezelfde id. */
const { test, expect } = require('./klok');
const S = require('./grip-v409-stand');

test('drie leningen in dezelfde milliseconde met hetzelfde toeval: drie ids, en een terugbetaling landt op de gekozen lening', async ({ page }) => {
  await S.boot(page);
  const r = await page.evaluate((MAIN) => {
    const ids = [];
    for (const [d, a, n] of [['2026-07-30', -300, 'Renate Galdeij'], ['2026-08-06', -45, 'A. Buiten'], ['2026-09-09', -405.99, 'Western Union']]) {
      const t = { date: d, amount: a, name: n, desc: n.toUpperCase(), typ: '', ref: '', src: 'csv', accName: '', refNums: [], acc: MAIN }; categorize(t); TX.push(t); ids.push(t.id); }
    TX.sort((a, b) => a.date.localeCompare(b.date)); applyOwnAccounts(); buildAccMeta(); save();
    const echt = Math.random; Math.random = () => 0.5;
    const t0 = Date.now();
    try { for (const id of ids) markLoan(id, 'uit', 'lening'); } finally { Math.random = echt; }
    const L = loans(), wu = L.find((l) => l.naam === 'Western Union');
    const uit = { zelfdeMs: Date.now() === t0, ids: L.map((l) => l.id), uniek: new Set(L.map((l) => l.id)).size };
    loanRepay(wu.id, 405.99, null);
    uit.open = loans().map((l) => [l.naam, l.open]);
    return uit;
  }, S.MAIN);
  expect(r.zelfdeMs, 'de klok staat stil in deze stand (de voorwaarde voor de botsing)').toBe(true);
  expect(r.ids.length).toBe(3);
  expect(r.uniek, 'drie verschillende ids').toBe(3);
  expect(r.open).toEqual([['Renate Galdeij', 300], ['A. Buiten', 45], ['Western Union', 0]]);
});
