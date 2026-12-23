/* Roboter-Taxifahrer, Teil 2 (nach flut.js, im Browser im fertigen Spiel): fährt mit dem echten Auto und der echten Fahrphysik
   auf jeden Hügel, durch jede Durchfahrt und auf zufälligen Wegen durch Höfe und Parks. Gemeldet wird, wo er hängen bleibt. */
const wegZu = (x, y) => { let k = Math.round((y - P1.y0) / G1) * nx1 + Math.round((x - P1.x0) / G1); if (Z[k] !== 1) { let f = -1; for (let r = 1; r < 6 && f < 0; r++) for (let i = -r; i <= r && f < 0; i++) for (let j = -r; j <= r; j++) if (Z[k + j * nx1 + i] === 1) { f = k + j * nx1 + i; break; } if (f < 0) return null; k = f; } const w = []; for (; k >= 0; k = vor[k]) w.push([P1.x0 + (k % nx1) * G1, P1.y0 + (k / nx1 | 0) * G1]); return w.reverse(); };
const sicht = (x0, y0, x1, y1) => { const L = hyp(x1 - x0, y1 - y0); for (let t = 0; t <= L; t += .6) { const x = x0 + (x1 - x0) * t / L, y = y0 + (y1 - y0) * t / L; if (Z[Math.round((y - P1.y0) / G1) * nx1 + Math.round((x - P1.x0) / G1)] !== 1) return false; } return true; };
/* faehrt den Weg w ab: immer auf den fernsten Punkt zu, der in gerader Linie frei ist */
const fahr = (w, vmax, max) => {
  PL.x = w[0][0]; PL.y = w[0][1]; PL.vx = PL.vy = 0; PL.deck = false; PL.ramp = null; PL.z = terrH(PL.x, PL.y); PL.acc = 11; PL.vmax = 27; PL.brk = 1; PL.grip = 7.5; PL.turn = 2.7; { const q = w[Math.min(w.length - 1, 8)]; PL.a = Math.atan2(q[1] - PL.y, q[0] - PL.x); }
  let i = 0, t = 0, fest = 0, rueck = 0, st = 0, bx = PL.x, by = PL.y; const dt = 1 / 40;
  for (; t < max; t += dt) {
    while (i < w.length - 1 && hyp(w[i][0] - PL.x, w[i][1] - PL.y) < 3) i++; for (let k = Math.min(w.length - 1, i + 22); k > i; k -= 3) if (sicht(PL.x, PL.y, w[k][0], w[k][1])) { i = k; break; }
    if (hyp(w[w.length - 1][0] - PL.x, w[w.length - 1][1] - PL.y) < 5) return [true, t]; const d = angDiff(Math.atan2(w[i][1] - PL.y, w[i][0] - PL.x), PL.a), sp = PL.speed(); let thr = sp < vmax * (Math.abs(d) > .5 ? .5 : 1) ? .9 : -.1, s = clamp(d * 2.6, -1, 1);
    if (rueck > 0) { rueck -= dt; thr = -.9; s = -s; } PL.step(dt, thr, s, false); PL.z = terrH(PL.x, PL.y);
    fest += dt; if (fest > 1.6) { if (hyp(PL.x - bx, PL.y - by) < 1.2) { rueck = 1.1; st++; } fest = 0; bx = PL.x; by = PL.y; } if (st > 7) break;
  }
  return [false, t, Math.round(PL.x), Math.round(PL.y), st];
};
const teil = (w, n) => w.slice(Math.max(0, w.length - n)); const huegel = [], passagen = [], wege = [];
if (ROBO.includes('h')) for (const g of TERR) { let m = 0, bx = 0, by = 0; for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const x = g.x0 + i * g.st, y = g.y0 + j * g.st, h = g.h[j * g.nx + i]; if (h > m && inKiez(x, y) && Z[Math.round((y - P1.y0) / G1) * nx1 + Math.round((x - P1.x0) / G1)] === 1) { m = h; bx = x; by = y; } } if (m < .5) continue; const w = wegZu(bx, by); huegel.push([+m.toFixed(1), Math.round(bx), Math.round(by), ...(w ? fahr(teil(w, 260), 13, 60) : ['kein Weg'])]); }
if (ROBO.includes('p')) for (const q of W.durch) { if (!inKiez(q.ax, q.ay) || !inKiez(q.bx, q.by)) continue; const L = hyp(q.bx - q.ax, q.by - q.ay), dx = (q.bx - q.ax) / L, dy = (q.by - q.ay) / L, w = []; for (let t = -5; t <= L + 5; t++) w.push([q.ax + dx * t, q.ay + dy * t]); const frei = [w[0], w[w.length - 1]].map(p => da(p[0], p[1], 1)); let r = frei[0] ? fahr(w, 8, 30) : [false, 'Anfang zu']; if (!r[0] && frei[1]) { const r2 = fahr(w.slice().reverse(), 8, 30); if (r2[0]) r = r2; } if (!r[0]) passagen.push([q.ax, q.ay, q.bx, q.by, frei.map(Number).join(''), ...r]); }
if (ROBO.includes('w')) for (let n = 0; n < ROBO_N; n++) { const k = st1[Math.floor(hsh(n * 3.7 + ROBO_S, n * 1.9 + 5) * st1.length)], x = P1.x0 + (k % nx1) * G1, y = P1.y0 + (k / nx1 | 0) * G1, w = teil(wegZu(x, y), 220), r = w.length > 20 ? fahr(w, 12, 60) : [true]; if (!r[0]) wege.push([Math.round(x), Math.round(y), ...r]); }
