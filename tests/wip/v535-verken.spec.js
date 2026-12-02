const { test } = require('../klok');
const S = require('../v535-stand');
test('verken', async ({ page }) => {
  await S.boot(page);
  const r = await page.evaluate(() => {
    const E = terugEenheden();
    return { E: E.map(u=>[u.key,u.label,u.periode, terugAfgesloten(u)]), K: E.map(u=>[u.key, terugKeuzes(u,E).map(k=>[k.naam,k.klasse,k.s,k.gebeurde,k.waarom])]), T: bijJouWerkt(),
      uit: catSpendMap('2026-11').uiteten, lat: afspraakMeetlat({cat:'uiteten'}), kies: gripCyc().kies.map(x=>x.id), vraag: (terugAfsluitVraag()||{}).key };
  });
  console.log(JSON.stringify(r, null, 1));
});
test('verken2', async ({ page }) => {
  await S.boot(page);
  await page.evaluate(() => { go('maand'); closeSheet(); terugAfsluitJa('2026-11'); gripKiesTab('terugblik'); });
  console.log(await page.evaluate(() => [...document.querySelectorAll('[data-terugspeelde]')].map(e=>e.dataset.terugspeelde + '|' + (e.closest('[id]')||{}).id + '|' + (e.closest('[data-terugperiode]')||{dataset:{}}).dataset.terugperiode)));
});
