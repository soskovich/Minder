/* v535: de ijklijsten van de schermen (v518-v521) zijn van voor v535. Twee dingen zijn sindsdien verhuisd, en die staan hier op EEN plek:
   - grip-kiezen (deel 5a): de oude Te-kiezen-items staan in blok 1 bovenaan Kiezen; dezelfde bedragen, een andere volgorde (gesorteerd vergeleken).
   - grip-terugblik (deel 1): Terugblik toont alleen afgesloten periodes. GEMETEN op 60290fe (dezelfde helpers, eigen testpoort): de tien bedragen
     die wegvallen zijn de regel van september (een kalendermaand van voor de era, nu in het logboek: Reservering EUR 280, EUR 0 van EUR 280) en
     de tussenstand van oktober (de lopende periode: Spaardoel gestort EUR 0, eruit EUR 450, netto -EUR 450 van EUR 3.666; Reservering EUR 280,
     EUR 0 van EUR 280). De rest moet gelijk blijven, en er mag niets bijkomen. */
const TERUG_WEG = ['€280', '€0', '€280', '€0', '€450', '-€450', '€3.666', '€280', '€0', '€280'];
function zonder(L, weg) { const r = [...L]; for (const w of weg) { const i = r.indexOf(w); if (i < 0) throw new Error('ijk: ' + w + ' stond niet in het ijkpunt'); r.splice(i, 1); } return r; }
/* v535b (punt 1): elk item heeft EEN plek op Grip, en die plek kan een andere tab zijn dan voor v535b (een vraag over je gegevens van Kiezen
   naar Zien, Vaste lasten gestegen naar de staaf op Begrijpen, Na je salaris naar Terugblik). Met de volle bedragen (N, V) vergelijkt de ijk
   daarom Grip als geheel: de vier tabs samen, gesorteerd, met TERUG_WEG eraf; per tab staat er dan niets meer apart. GRIP_WEG is wat v535b
   werkelijk weghaalde (gemeten, zie de spec die hem gebruikt); leeg als er niets weg is. */
const GRIP = ['grip-zien', 'grip-begrijpen', 'grip-kiezen', 'grip-terugblik'];
/* GEMETEN op deze standen: de acht bedragen van de salarisbalk van september op Terugblik (salaris 5.216, vast 1.237, potjes 925, buiten 100,
   opzij 0 met gestort/eruit 1.050, rest 4.004). September is een kalendermaand die niet is afgesloten, en die staat sinds v535b (punt 2) niet
   op Terugblik; na afsluiten komt hij terug. Verder verdwijnt er niets en komt er niets bij. */
const GRIP_WEG = ['€5.216', '€1.237', '€925', '€100', '€0', '€1.050', '€1.050', '€4.004'];
function ijk(k, nu, voor, N, V) {
  if (N && V && GRIP.includes(k)) {
    if (k !== 'grip-zien') return [[], []];
    const a = [].concat(...GRIP.map((g) => N[g] || [])).sort();
    const b = zonder([].concat(...GRIP.map((g) => g === 'grip-terugblik' ? zonder(V[g] || [], TERUG_WEG) : (V[g] || []))), GRIP_WEG.concat(N.vragen || [])).sort();   // v566: wat op Home als vraag staat, stond op Grip en is daar weg
    return [a, b];
  }
  if (k === 'grip-kiezen') return [[...nu].sort(), [...voor].sort()];
  if (k === 'grip-terugblik') return [nu, zonder(voor, TERUG_WEG)];
  return [nu, voor];
}
module.exports = { ijk, TERUG_WEG, GRIP_WEG };
