/* v331: HET LOGBOEK ALS EIGEN SCHERM, EEN REGEL OF DE VRAAG OP GRIP, DE HERHAALDE UITZONDERING, EN
   JE UITZONDERINGEN OVER DRIE MAANDEN. De fixture is september van het toestel (logboek-scherm.fixture.js). */
const { test, expect } = require('./klok');
require('./grip-open').alles(test);   // v551 (deel 2): Grip staat in dichte rijen; eerst openen, bewering gelijk
const { boot, R, U, SEPTEMBER, AUG, SEP, OKT, JUL } = require('./logboek-scherm.fixture');

/* v340: Grip draagt geen logboekkaart meer. De open vraag staat bovenaan het logboek (en in de pop-up
   van de afsluiting zolang de maand open is). Deze helper leest Grip en de vraag in het logboek. */
const grip = async page => { await page.evaluate(()=>{ closeSheet(); go('logboek'); });
  const v = await page.evaluate(()=>{ const k=document.getElementById('logVraag'); const t=e=>e?e.innerText.replace(/\s+/g,' ').trim():'';
    return {vraag:k&&k.querySelector('[data-vraag]')?k.querySelector('[data-vraag]').dataset.vraag:null,
      herhaling:k&&k.querySelector('[data-herhaling]')?k.querySelector('[data-herhaling]').dataset.herhaling:null,
      vraagTekst:t(k&&k.querySelector('[data-vraag]')), knoppen:k?[...k.querySelectorAll('[data-vraag] button')].map(t):[]}; });
  await page.evaluate(()=>go('maand'));
  const g = await page.evaluate(()=>{ const s=document.getElementById('s-maand'); const t=e=>e?e.innerText.replace(/\s+/g,' ').trim():'';
    return {kaart:t(s), logInGrip:!!s.querySelector('#valtOpLog'), maandInGrip:s.querySelectorAll('.vl-maand').length, vraagInGrip:s.querySelectorAll('[data-vraag]').length}; });
  return Object.assign(g, v); };
const logboek = async page => { await page.evaluate(()=>go('logboek'));
  return page.evaluate(()=>{ const s=document.getElementById('s-logboek'); const t=e=>e?e.innerText.replace(/\s+/g,' ').trim():'';
    return {alles:t(s), maanden:[...s.querySelectorAll('.vl-maand')].map(b=>({m:b.dataset.maand, kop:+b.querySelector('[data-maandboven]').dataset.maandboven,
      kopTekst:t(b.querySelector('.vl-kop')), boven:[...b.querySelectorAll('.vl-lijst [data-boven]')].map(e=>+e.dataset.boven),
      antwoorden:[...b.querySelectorAll('[data-antwoord]')].map(e=>e.dataset.keuze), rest:t(b.querySelector('.vl-rest summary')), feit:t(b.querySelector('.vl-uitzfeit'))})),
      vraag:s.querySelectorAll('[data-vraag]').length, tel:t(s.querySelector('.vl-tel')),
      uitz:s.querySelector('#valtOpUitz')?{gem:+s.querySelector('#valtOpUitz').dataset.gem, tel:s.querySelector('[data-uitzteller]').dataset.uitzteller, t:t(s.querySelector('#valtOpUitz')),
        knoppen:[...s.querySelectorAll('#valtOpUitz button')].map(t)}:null,
      zichtbaar:document.getElementById('s-logboek').classList.contains('active')}; }); };/* ===== a) GRIP DRAAGT GEEN LOGBOEK, DE POP-UP EN HET LOGBOEK WEL ===== */
test('a1 mijn september: de pop-up zegt €381 boven je potjes, alle 3 een uitzondering', async ({page})=>{
  await boot(page, SEPTEMBER(true));
  const g=await grip(page);
  expect(g.vraag).toBe(null);
  expect(g.logInGrip).toBe(false);
  expect(g.maandInGrip).toBe(0);
  await page.evaluate(()=>openAfsluiting(afsluitMaand()));
  const T=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-afsluittegel]')].map(e=>[e.dataset.afsluittegel, e.innerText.replace(/\s+/g,' ').trim()])));
  expect(T.boven).toBe('Boven potjes €381 3 van 5 potjes');
  expect(T.antwoord).toBe('Uitzondering 3 van 3 beantwoord');
});test('a2 de link op Grip opent het logboek als eigen scherm, en terug brengt je op Grip', async ({page})=>{
  await boot(page, SEPTEMBER(true));
  await page.evaluate(()=>{ closeSheet(); go('maand'); gripKiesTab('terugblik'); });   // v387: het logboek staat op Terugblik
  await page.click('#gripNaarLogboek');
  expect(await page.evaluate(()=>document.getElementById('s-logboek').classList.contains('active'))).toBe(true);
  await page.evaluate(()=>terug());
  expect(await page.evaluate(()=>document.getElementById('s-maand').classList.contains('active'))).toBe(true);
});test('a3 het feit noemt een gemengd antwoord als telling, in de maand in het logboek', async ({page})=>{
  const log=SEPTEMBER(true); log[1].antwoord={keuze:'past_niet', op:'2026-10-02'}; delete log[2].antwoord; log[2].antwoord={keuze:'past_niet',op:'2026-10-02'};
  await boot(page, log);
  const f=await page.evaluate(()=>{ openLogMaand('2026-09'); return document.querySelector('#logMaand [data-logfeit]').innerText; });
  expect(f).toContain('3 boven · 1 uitzondering · 2× potje past niet');
});/* ===== b) DE OPEN VRAAG ===== */
test('b1 met een open vraag staat de vraag bovenaan het logboek en in de pop-up, en niet op Grip', async ({page})=>{
  await boot(page, SEPTEMBER(false));
  const g=await grip(page);
  expect(g.vraag).toBe(SEP+'|uiteten');
  expect(g.vraagTekst).toContain('Uit eten & café bleef ook met een grens boven je potje.');
  expect(g.knoppen).toEqual(['Potje past niet','Uitzondering']);
  expect(g.vraagInGrip).toBe(0);
  expect(g.herhaling).toBe(null);
  await page.evaluate(()=>openAfsluiting(afsluitMaand()));
  expect(await page.evaluate(()=>document.querySelector('#afsluitSheet [data-vraag]').dataset.vraag)).toBe(SEP+'|uiteten');
});test('b2 het logboek draagt de vraag een keer, en het record als rij', async ({page})=>{
  await boot(page, SEPTEMBER(false));
  const L=await logboek(page);
  expect(L.vraag).toBe(1);
  expect(L.maanden[0].boven).toEqual([194,103,84]);
  expect(L.alles).toContain('vraag staat bovenaan');
});


/* ===== c) HET LOGBOEK ===== */
test('c1 de maand met kop, regels, rest, feit en telregel', async ({page})=>{
  await boot(page, SEPTEMBER(true));
  const L=await logboek(page);
  expect(L.zichtbaar).toBe(true);
  expect(L.maanden.length).toBe(1);
  const s=L.maanden[0];
  expect(s.kop).toBe(381);
  expect(s.kopTekst).toContain('3 van de 5');
  expect(s.boven).toEqual([194,103,84]);
  expect(s.boven.reduce((a,b)=>a+b,0)).toBe(s.kop);
  expect(s.antwoorden).toEqual(['uitzondering','uitzondering','uitzondering']);
  expect(s.rest).toContain('4 binnen of vervallen');
  expect(s.feit).toBe('Alle 3 waren een uitzondering. Is een potje volgende maand weer een uitzondering, dan vraagt Minder je of dat nog zo is.');
  expect(L.tel).toContain('grens gezet');
});
test('c2 het feit staat er niet als een antwoord geen uitzondering is', async ({page})=>{
  const log=SEPTEMBER(true); log[0].antwoord={keuze:'past_niet', op:'2026-10-02'};
  await boot(page, log);
  expect((await logboek(page)).maanden[0].feit).toBe('');
});
test('c3 alle afgesloten maanden staan in het logboek, nieuwste eerst, ook meer dan drie', async ({page})=>{
  const MEI='2026-05', JUN='2026-06';
  const log=SEPTEMBER(true).concat([R(MEI,'uiteten','Uit eten & café',{actie:'geen',over_eind_maand:30,over_oorspronkelijk:30,antwoord:U('2026-06-02')}),
    R(JUN,'uiteten','Uit eten & café',{actie:'geen',over_eind_maand:0,over_oorspronkelijk:0}),
    R(JUL,'uiteten','Uit eten & café',{actie:'geen',over_eind_maand:0,over_oorspronkelijk:0}),
    R(AUG,'uiteten','Uit eten & café',{actie:'geen',over_eind_maand:0,over_oorspronkelijk:0})]);
  await boot(page, log);
  expect((await logboek(page)).maanden.map(m=>m.m)).toEqual([SEP,AUG,JUL,JUN,MEI]);
});
test('c4 de lopende maand en de poort-inhoud staan in het logboek en niet op Grip', async ({page})=>{
  const log=SEPTEMBER(true).concat([R(OKT,'uiteten','Uit eten & café',{}),
    R(JUL,'uiteten','Uit eten & café',{actie:'geen',over_eind_maand:20,over_oorspronkelijk:20}),
    R(AUG,'uiteten','Uit eten & café',{actie:'geen',over_eind_maand:20,over_oorspronkelijk:20})]);
  await boot(page, log);
  const g=await grip(page);
  expect(g.kaart).not.toContain('uitkomst na');
  expect(g.kaart).not.toMatch(/wat bij jou werkt/i);
  const L=await logboek(page);
  expect(L.alles).toContain('uitkomst na 31 oktober');
  expect(L.alles).toMatch(/wat bij jou werkt/i);
  expect(L.alles).toContain('Uit eten & café eindigde in juli, augustus en september boven je potje.');
});

/* ===== d) DE HERHAALDE UITZONDERING ===== */
const NOV='2026-11-04';
const OKTOBER=()=>[
  R(OKT,'uiteten','Uit eten & café',{actie:'geen', over_eind_maand:160, over_oorspronkelijk:160}),
  R(OKT,'kleding','Kleding',{actie:'geen', over_eind_maand:50, over_oorspronkelijk:50}),
];
test('d1 een tweede uitzondering op hetzelfde potje krijgt de herhaalvraag', async ({page})=>{
  await boot(page, SEPTEMBER(true).concat(OKTOBER()), {}, NOV);
  const g=await grip(page);
  expect(g.vraag).toBe(OKT+'|uiteten');
  expect(g.herhaling).toBe(SEP);
  expect(g.vraagTekst).toContain('Uit eten & café was in september ook een uitzondering.');
  expect(g.vraagTekst).toContain('Is het nog een uitzondering, of past het potje niet?');
  expect(g.knoppen).toEqual(['Potje past niet','Nog steeds']);
});
test('d2 "Nog steeds" bewaart het antwoord met het feit dat het een herhaling was', async ({page})=>{
  await boot(page, SEPTEMBER(true).concat(OKTOBER()), {}, NOV);
  await grip(page); await page.evaluate(()=>go('logboek')); await page.click('#logVraag [data-vraag] button:has-text("Nog steeds")');
  const a=await page.evaluate(()=>SET.valtOpLog['2026-10|uiteten'].antwoord);
  expect(a).toMatchObject({keuze:'uitzondering', herhaling:true, vorige:'2026-09'});
  /* de volgende vraag (Kleding) heeft geen uitzondering ervoor en is de gewone vorm */
  const g=await grip(page);
  expect(g.vraag).toBe(OKT+'|kleding');
  expect(g.herhaling).toBe(null);
  expect(g.knoppen).toEqual(['Potje past niet','Uitzondering']);
  const L=await logboek(page);
  expect(L.alles).toContain('nog steeds een uitzondering');
});
test('d3 ook "Potje past niet" op een herhaalvraag bewaart de herhaling', async ({page})=>{
  await boot(page, SEPTEMBER(true).concat(OKTOBER()), {}, NOV);
  await grip(page); await page.evaluate(()=>go('logboek')); await page.click('#logVraag [data-vraag] button:has-text("Potje past niet")');
  const a=await page.evaluate(()=>SET.valtOpLog['2026-10|uiteten'].antwoord);
  expect(a).toMatchObject({keuze:'past_niet', herhaling:true, vorige:'2026-09'});
});
test('d4 geen herhaling als het vorige antwoord geen uitzondering was', async ({page})=>{
  const log=SEPTEMBER(true); log[0].antwoord={keuze:'past_niet', op:'2026-10-02'};
  await boot(page, log.concat(OKTOBER()), {}, NOV);
  const g=await grip(page);
  expect(g.vraag).toBe(OKT+'|uiteten');
  expect(g.herhaling).toBe(null);
});

/* ===== e) JE UITZONDERINGEN OVER DRIE MAANDEN ===== */
const AUGUSTUS=()=>[
  R(AUG,'uiteten','Uit eten & café',{actie:'geen', over_eind_maand:120, over_oorspronkelijk:120, antwoord:U('2026-09-02')}),
  R(AUG,'vices','Vices',{actie:'geen', over_eind_maand:60, over_oorspronkelijk:60, antwoord:{keuze:'past_niet',op:'2026-09-02'}}),
];
const OKT_BEANTWOORD=()=>{ const o=OKTOBER(); o[0].antwoord={keuze:'uitzondering',op:'2026-11-02',herhaling:true,vorige:SEP}; o[1].antwoord={keuze:'past_niet',op:'2026-11-02'}; return o; };
test('e1 met twee maanden geen uitzonderingenkaart', async ({page})=>{
  await boot(page, SEPTEMBER(true).concat(OKT_BEANTWOORD()), {}, NOV);
  expect((await logboek(page)).uitz).toBe(null);
});
test('e2 met drie maanden met elk een uitzondering wel, met het gemiddelde en de telling', async ({page})=>{
  await boot(page, AUGUSTUS().concat(SEPTEMBER(true), OKT_BEANTWOORD()), {}, NOV);
  const L=await logboek(page);
  /* (120 + 381 + 160) / 3 = 220,33; 5 van de 6 overschrijdingen (aug 2, sep 3, okt 2 waarvan 1 uitz) */
  expect(L.uitz.gem).toBe(220);
  expect(L.uitz.tel).toBe('5/7');
  expect(L.uitz.t).toMatch(/je uitzonderingen · 3 maanden/i);
  expect(L.uitz.t).toContain('5 van de 7 overschrijdingen noemde je een uitzondering');
  expect(L.uitz.t).toContain('aug €120');
  expect(L.uitz.knoppen).toEqual(['Zo laten']);
  /* de kaart staat in het logboek en niet op Grip */
  expect((await grip(page)).kaart).not.toMatch(/je uitzonderingen/i);
});
test('e3 een maand zonder uitzondering in het venster geeft geen kaart', async ({page})=>{
  const aug=AUGUSTUS(); aug[0].antwoord={keuze:'past_niet',op:'2026-09-02'};
  await boot(page, aug.concat(SEPTEMBER(true), OKT_BEANTWOORD()), {}, NOV);
  expect((await logboek(page)).uitz).toBe(null);
});
test('e4 "Zo laten" haalt de kaart weg, schrijft geen potje, en staat op de nieuwste maand van het venster', async ({page})=>{
  await boot(page, AUGUSTUS().concat(SEPTEMBER(true), OKT_BEANTWOORD()), {}, NOV);
  await logboek(page);
  const voor=await page.evaluate(()=>JSON.stringify([SET.budgets,SET.budgetsNext||{}]));
  await page.click('#valtOpUitz button');
  const r=await page.evaluate(()=>({g:SET.valtOpUitzGelaten, b:JSON.stringify([SET.budgets,SET.budgetsNext||{}])}));
  expect(r.g.tot).toBe(OKT);
  expect(r.b).toBe(voor);
  expect((await logboek(page)).uitz).toBe(null);
});
test('e5 renderen schrijft niets', async ({page})=>{
  await boot(page, AUGUSTUS().concat(SEPTEMBER(true), OKT_BEANTWOORD()), {}, NOV);
  const voor=await page.evaluate(()=>JSON.stringify([SET.budgets,SET.budgetsNext||{},SET.valtOpUitzGelaten||null]));
  await logboek(page); await page.evaluate(()=>{ go('maand'); renderMaand(); go('logboek'); });
  expect(await page.evaluate(()=>JSON.stringify([SET.budgets,SET.budgetsNext||{},SET.valtOpUitzGelaten||null]))).toBe(voor);
});/* ===== f) GRIP DRAAGT GEEN LOGBOEK ===== */
/* v340: de logboekkaart is van Grip af; daar staat alleen de link (zie grip-dashboard.spec.js voor de hoogte). */
test('f Grip draagt geen logboekkaart en geen vraag, alleen de link', async ({page})=>{
  await boot(page, SEPTEMBER(false));
  const g=await grip(page);
  expect(g.vraagInGrip).toBe(0);
  expect(await page.evaluate(()=>!!document.querySelector('#s-maand #valtOpGrip'))).toBe(false);
  // v387: de link staat op Terugblik
  expect(await page.evaluate(()=>{ gripKiesTab('terugblik'); return document.getElementById('s-maand').innerText; })).toContain('Logboek ›');
});
