/* online: corners, race finishes and runner spots on the new map (runs after flut.js in the finished online game) */
const eck = ECKEN.map(e => {
  const s = spotNear(e.x, e.y) || e; CIRC.x = s.x; CIRC.y = s.y; const wand = !!collide(CIRC, 1.05);
  return { id: e.id, ort: inKiez(e.x, e.y), ziel: [Math.round(s.x), Math.round(s.y)], weit: Math.round(hyp(s.x - e.x, s.y - e.y)), zielInnen: inKiez(s.x, s.y), zielFrei: !wand, zielErreichbar: da(s.x, s.y, 2), mitteInnen: inKiez(e.cx, e.cy) };
});
/* the place itself may lie behind the border wall (Arnswalder Platz does): what counts is the spot where you start, finish and deliver */
const schlecht = eck.filter(e => !(e.zielInnen && e.zielFrei && e.zielErreichbar && e.mitteInnen));
/* every corner is a race finish for some other corner 450 to 1100 m away? */
const ohneZiel = ECKEN.filter(a => !ECKEN.some(b => { const d = hyp(a.x - b.x, a.y - b.y); return d >= 450 && d <= 1100; })).map(e => e.id);
/* runner spots per corner: 200 tries each as the game does it, counted when inside, free and reachable */
const R0 = REVIERE; REVIERE = ECKEN;
const laeufer = ECKEN.map(e => { const B = e.bb; let gut = 0, aussen = 0, zu = 0, n = 0; for (let k = 0; k < 400; k++) { const s = spotNear(B[0] + 60 + (B[2] - B[0] - 120) * ((k * 7919) % 400) / 400, B[1] + 60 + (B[3] - B[1] - 120) * ((k * 104729) % 397) / 397); if (revAt(s.x, s.y) !== e) continue; n++; CIRC.x = s.x; CIRC.y = s.y; if (!inKiez(s.x, s.y)) aussen++; else if (collide(CIRC, .6) || !da(s.x, s.y, 3)) zu++; else gut++; } return e.id + ' ' + gut + '/' + n + (aussen ? ' aussen ' + aussen : '') + (zu ? ' zu ' + zu : ''); });
REVIERE = R0;
const spotsAussen = W.spotSegs.filter(s => !inKiez((s.ax + s.bx) / 2, (s.ay + s.by) / 2)).length + '/' + W.spotSegs.length;
