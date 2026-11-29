#!/usr/bin/env node
/* Windows-veilige sabotage-runner (node tools/sab-win.js <plan.json>).
   Leest {specs, timeout(s), sabotages:[{naam,zoek,vervang}]}. Per sabotage: eist dat `zoek`
   precies een keer in index.html staat, past de vervanging toe, draait de specs, en EIST dat de
   suite ROOD wordt (exit != 0). Herstelt index.html in een finally en bij elke exit (sha-check),
   zodat een afgebroken run nooit een sabotage laat staan. */
'use strict';
const fs = require('fs'), cp = require('child_process'), crypto = require('crypto'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SRC = path.join(ROOT, 'index.html');
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const specs = plan.specs, timeout = (plan.timeout || 180) * 1000;
const schoon = fs.readFileSync(SRC, 'utf8');
const schoonSha = crypto.createHash('sha256').update(schoon).digest('hex');
let hersteld = false;
function herstel(reden) {
  if (hersteld) return;
  try {
    const nu = fs.readFileSync(SRC, 'utf8');
    if (crypto.createHash('sha256').update(nu).digest('hex') !== schoonSha) fs.writeFileSync(SRC, schoon);
  } catch (_) {}
  hersteld = true;
  if (reden && reden !== 'klaar') console.error('[sab-win] hersteld bij ' + reden);
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) { try { process.on(sig, () => { herstel(sig); process.exit(1); }); } catch (_) {} }
process.on('exit', () => herstel('exit'));

const uit = [];
try {
  for (const s of plan.sabotages) {
    const n = schoon.split(s.zoek).length - 1;
    if (n !== 1) { uit.push([s.naam, 'OVERGESLAGEN: zoektekst ' + n + 'x (verwacht 1)']); continue; }
    fs.writeFileSync(SRC, schoon.replace(s.zoek, s.vervang));
    const sp = s.specs || specs;
    let rood = false, detail = '';
    try {
      cp.execSync('npx playwright test ' + sp.join(' ') + ' --reporter=line',
        { cwd: ROOT, timeout, stdio: 'pipe', env: Object.assign({}, process.env, { TZ: 'Europe/Amsterdam' }) });
      detail = 'GROEN (sabotage beet niet)';
    } catch (e) {
      rood = true;
      const out = ((e.stdout || '') + '').toString();
      const m = out.match(/\d+ failed/);
      detail = 'ROOD' + (m ? ' (' + m[0] + ')' : '');
    } finally {
      fs.writeFileSync(SRC, schoon);   // meteen terug voor de volgende sabotage
    }
    uit.push([s.naam, (rood ? 'OK ' : 'FOUT ') + detail]);
  }
} finally { herstel('klaar'); }

let alleRood = true;
console.log('\n=== sab-win resultaat ===');
for (const [naam, res] of uit) { console.log((res.startsWith('OK') ? '  OK   ' : '  FOUT ') + naam + ' -> ' + res); if (!res.startsWith('OK')) alleRood = false; }
const naSha = crypto.createHash('sha256').update(fs.readFileSync(SRC, 'utf8')).digest('hex');
console.log(naSha === schoonSha ? '\nindex.html byte-gelijk hersteld.' : '\nWAARSCHUWING: index.html WIJKT AF na de run!');
process.exit(alleRood && naSha === schoonSha ? 0 : 1);
