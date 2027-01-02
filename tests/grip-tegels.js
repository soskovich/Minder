/* v568: DE RINGEN BUITEN DE SALARISPERIODE. In de salarisperiode staat op Zien geen ring meer (gripZienTop); gripMeters() tekent ze nog
   buiten die periode. Een spec die over de INHOUD van een tegel gaat (Lagen, Fundament) op een stand binnen de periode, zet hem met
   __tegels() in een probe onder het scherm en leest hem daar; dat Zien hem niet draagt staat in v568.spec.js.
     const T = require('./grip-tegels'); T.probe(test);   en in de pagina: __tegels(); */
exports.probe = (test) => test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { window.__tegels = () => { const oud = document.getElementById('tegelProbe'); if (oud) oud.remove();
    if (document.querySelector('#gripMeters')) throw new Error('Zien draagt zelf ringen: lees die');
    const p = document.createElement('div'); p.id = 'tegelProbe'; p.innerHTML = gripMeters(); document.querySelector('#s-maand').appendChild(p); return p; }; });
});
