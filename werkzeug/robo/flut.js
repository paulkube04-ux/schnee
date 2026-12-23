/* Roboter-Taxifahrer, Teil 1 (läuft im Browser im fertigen Spiel): flutet die Karte vom Startplatz aus mit einem Kreis in Autobreite.
   Zäune und Hecken, die man umfahren kann, zählen als offen. Gemeldet wird, was außerhalb der Grenze erreichbar ist, was innen nicht erreichbar ist,
   und jede Durchfahrt, in der ein Auto hängen bliebe. */
const G1 = 1, R1 = .95, P1 = W.play, nx1 = Math.ceil((P1.x1 - P1.x0) / G1), ny1 = Math.ceil((P1.y1 - P1.y0) / G1), Z = new Uint8Array(nx1 * ny1);
const fen = new Set(W.fen.map(f => f.e)), E1 = W.ex, ne = E1.length / 4;
for (let e = 0; e < ne; e++) {                                      // 2 = zu nah an einer festen Wand
  if (fen.has(e)) continue; const ax = E1[4 * e], ay = E1[4 * e + 1], ex = E1[4 * e + 2] - ax, ey = E1[4 * e + 3] - ay, LL = ex * ex + ey * ey || 1e-9;
  const i0 = Math.max(0, Math.floor((Math.min(ax, ax + ex) - R1 - P1.x0) / G1)), i1 = Math.min(nx1 - 1, Math.ceil((Math.max(ax, ax + ex) + R1 - P1.x0) / G1)), j0 = Math.max(0, Math.floor((Math.min(ay, ay + ey) - R1 - P1.y0) / G1)), j1 = Math.min(ny1 - 1, Math.ceil((Math.max(ay, ay + ey) + R1 - P1.y0) / G1));
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const x = P1.x0 + i * G1, y = P1.y0 + j * G1; let t = ((x - ax) * ex + (y - ay) * ey) / LL; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = x - ax - ex * t, b = y - ay - ey * t; if (a * a + b * b < R1 * R1) Z[j * nx1 + i] = 2; }
}
const st1 = [Math.round((PL.y - P1.y0) / G1) * nx1 + Math.round((PL.x - P1.x0) / G1)]; Z[st1[0]] = 1; const vor = new Int32Array(nx1 * ny1).fill(-1);
for (let h = 0; h < st1.length; h++) { const k = st1[h], i = k % nx1; for (const [d, ok] of [[1, i < nx1 - 1], [-1, i > 0], [nx1, true], [-nx1, true]]) { const q = k + d; if (ok && q >= 0 && q < Z.length && !Z[q]) { Z[q] = 1; vor[q] = k; st1.push(q); } } }
// 1. außerhalb der Grenze erreichbar: wo führt der erste Weg hinaus?
const lecks = new Map(); let aussen = 0; for (const k of st1) { const x = P1.x0 + (k % nx1) * G1, y = P1.y0 + (k / nx1 | 0) * G1; if (inKiez(x, y)) continue; aussen++; const v = vor[k]; if (v >= 0 && inKiez(P1.x0 + (v % nx1) * G1, P1.y0 + (v / nx1 | 0) * G1)) { const key = Math.round(x / 8) + ',' + Math.round(y / 8); if (!lecks.has(key)) lecks.set(key, [Math.round(x), Math.round(y)]); } }
const da = (x, y, r) => { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Z[Math.round((y - P1.y0) / G1 + j) * nx1 + Math.round((x - P1.x0) / G1 + i)] === 1) return true; return false; };
// 2. offene Straßen: kommt man überall durch?
const zuStr = []; let str = 0; for (const s of W.segs) { if (s.out || s.st.c > 3) continue; for (let t = 1; t < s.len; t += 4) { str++; const x = s.ax + s.dx * t, y = s.ay + s.dy * t; if (!da(x, y, 1)) zuStr.push([Math.round(x), Math.round(y), s.st.name || '']); } }
// 3. Durchfahrten: hindurch, und an beiden Enden bis auf freies Gelände
const zuD = []; for (const q of W.durch) { const L = hyp(q.bx - q.ax, q.by - q.ay), dx = (q.bx - q.ax) / L, dy = (q.by - q.ay) / L; if (!inKiez(q.ax, q.ay) || !inKiez(q.bx, q.by)) continue; let bad = 0; for (let t = 0; t <= L; t += .5) { CIRC.x = q.ax + dx * t; CIRC.y = q.ay + dy * t; if (collide(CIRC, 1.05)) { bad = 1; break; } } if (bad || !da(q.ax - dx * 2, q.ay - dy * 2, 2) || !da(q.bx + dx * 2, q.by + dy * 2, 2)) zuD.push([q.ax, q.ay, q.bx, q.by, bad]); }
// 4. Ziele (Kunden, Läden, Sammelsachen …) außerhalb der Grenze
const ziel = {}; const pr = (n, l) => { const b = (l || []).filter(o => o && isFinite(o.x) && !inKiez(o.x, o.y)); if (b.length) ziel[n] = b.length + '/' + l.length + ' ' + b.slice(0, 4).map(o => (o.name || '') + '@' + Math.round(o.x) + ',' + Math.round(o.y)).join(' '); };
for (const k in W) if (Array.isArray(W[k]) && W[k].length && W[k][0] && typeof W[k][0] === 'object' && isFinite(W[k][0].x)) pr('W.' + k, W[k]);
for (const k in CITY) if (Array.isArray(CITY[k]) && CITY[k].length && CITY[k][0] && typeof CITY[k][0] === 'object' && isFinite(CITY[k][0].x)) pr('CITY.' + k, CITY[k]);
const spots = W.spotSegs.filter(s => !inKiez((s.ax + s.bx) / 2, (s.ay + s.by) / 2)).length;
