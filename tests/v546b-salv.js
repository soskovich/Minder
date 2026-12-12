/* v546b (punt 3): een te late vaste last blijft in de vooruitblik voor de periode erna. In de stand van v518-bedragen (16 okt) is
 * Stichting Beheer Derdengelden (EUR 3, verwacht 6 okt, niet betaald) verlopen; hij telt nu in het salarisvoorstel voor de komende
 * periode. De salarisverdeling verschuift daardoor precies met die EUR 3: een rij erbij, en de bedragen die hem dragen (laten staan
 * 1.167 -> 1.170, de rekensom 233 -> 234, buffer 33 -> 30, 83 -> 80). Alle andere bedragen blijven gelijk aan de vorige main. */
const MAP = { '€1.167': '€1.170', '€233': '€234', '€33': '€30', '€83': '€80' };
exports.salvV546b = (salv) => [...(salv || []).map((x) => MAP[x] || x), '€3'];
exports.gepland546b = (rij) => [...(rij || []), 'Stichting Beheer Derdeng'];
/* gepland per rekening: dezelfde rijen in dezelfde volgorde, plus precies een keer de te late post (op zijn eigen datum) */
exports.geplandZonder546b = (g) => { const uit = {}; let n = 0; for (const k in (g || {})) { uit[k] = g[k].filter((x) => { if (x === 'Stichting Beheer Derdeng') { n++; return false; } return true; }); } return { uit, n }; };
