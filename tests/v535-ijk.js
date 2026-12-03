/* v535: de ijklijsten van de schermen (v518-v521) zijn van voor v535. Twee dingen zijn sindsdien verhuisd, en die staan hier op EEN plek:
   - grip-kiezen (deel 5a): de oude Te-kiezen-items staan in blok 1 bovenaan Kiezen; dezelfde bedragen, een andere volgorde (gesorteerd vergeleken).
   - grip-terugblik (deel 1): Terugblik toont alleen afgesloten periodes. GEMETEN op 60290fe (dezelfde helpers, eigen testpoort): de tien bedragen
     die wegvallen zijn de regel van september (een kalendermaand van voor de era, nu in het logboek: Reservering EUR 280, EUR 0 van EUR 280) en
     de tussenstand van oktober (de lopende periode: Spaardoel gestort EUR 0, eruit EUR 450, netto -EUR 450 van EUR 3.666; Reservering EUR 280,
     EUR 0 van EUR 280). De rest moet gelijk blijven, en er mag niets bijkomen. */
const TERUG_WEG = ['€280', '€0', '€280', '€0', '€450', '-€450', '€3.666', '€280', '€0', '€280'];
function zonder(L, weg) { const r = [...L]; for (const w of weg) { const i = r.indexOf(w); if (i < 0) throw new Error('ijk: ' + w + ' stond niet in het ijkpunt'); r.splice(i, 1); } return r; }
function ijk(k, nu, voor) {
  if (k === 'grip-kiezen') return [[...nu].sort(), [...voor].sort()];
  if (k === 'grip-terugblik') return [nu, zonder(voor, TERUG_WEG)];
  return [nu, voor];
}
module.exports = { ijk, TERUG_WEG };
