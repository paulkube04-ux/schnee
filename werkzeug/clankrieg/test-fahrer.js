// Der Testfahrer für test-fahrt.js und test-rekord.js: BOT wird in der Seite ausgeführt.
/* the driver: follows the lap from gate to gate and brakes for the corners. vc = speed round a right angle, top = top speed, br = how late it brakes */
const BOT = `window.efBot = p => {
  const R = EF.R, q = []; let px = PL.x, py = PL.y, pts = []; for (const g of R.gates) { pts = pts.concat(routeBetween(px, py, g.x, g.y).pts); px = g.x; py = g.y; }
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = hyp(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s++) q.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]); }
  { const n = q.length, a = q[n - 6], b = q[n - 1], L = hyp(b[0] - a[0], b[1] - a[1]) || 1; for (let s = 1; s < 60; s++) q.push([b[0] + (b[0] - a[0]) / L * s, b[1] + (b[1] - a[1]) / L * s]); }
  const n = q.length, S = q.map((_, i) => { let x = 0, y = 0, c = 0; for (let k = Math.max(0, i - 4); k <= Math.min(n - 1, i + 4); k++) { x += q[k][0]; y += q[k][1]; c++; } return [x / c, y / c]; });
  const A = i => { i = clamp(i, 3, n - 4); return Math.atan2(S[i + 3][1] - S[i - 3][1], S[i + 3][0] - S[i - 3][0]); };
  const vm = S.map((_, i) => { const d = Math.abs(angDiff(A(i + 7), A(i - 7))); return d < .12 ? p.top : Math.min(p.top, p.vc * Math.sqrt(1.4 / d)); }); for (let i = n - 2; i >= 0; i--) vm[i] = Math.min(vm[i], Math.sqrt(vm[i + 1] * vm[i + 1] + 2 * p.br));
  let at = 0; return () => {
    let b = 1e9, bi = at; for (let i = Math.max(0, at - 5); i < Math.min(n, at + 40); i++) { const d = hyp(S[i][0] - PL.x, S[i][1] - PL.y); if (d < b) { b = d; bi = i; } } at = bi;
    const v = PL.speed(), t = S[Math.min(n - 1, at + Math.round(5 + v * .5))], d = angDiff(Math.atan2(t[1] - PL.y, t[0] - PL.x), PL.a), lim = vm[Math.min(n - 1, at + Math.round(v * .12))];
    TCH.st = clamp(d * 2.2, -1, 1); TCH.thr = v < lim - .3 ? 1 : v > lim + 1.2 ? -1 : 0;
  };
};
/* drive on in fixed steps until the gate with this number is the next one (or the finish is reached) */
window.efDrive = (p, gate) => { const R = EF.R; if (!R) return 'keine Fahrt'; if (R.bp !== p) { R.bp = p; R.bot = null; } let k = 0; while (EF.R === R && !R.over && R.gi < gate && k++ < 60 * 290) { if (G.mode !== 'play') return G.mode; if (!R.bot && R.go) R.bot = efBot(JSON.parse(p)); if (R.bot) R.bot(); simulate(1 / 60); } TCH.st = TCH.thr = 0; return R.over ? 'Ziel' : R.gi; };`;
const MITTEL = JSON.stringify({ vc: 8, top: 21, br: 6 }), LANGSAM = JSON.stringify({ vc: 5, top: 13, br: 4 }), NORMAL = JSON.stringify({ vc: 6.5, top: 17, br: 5 }), SCHNELL = JSON.stringify({ vc: 9, top: 23, br: 7 });
module.exports = { BOT, MITTEL, LANGSAM, NORMAL, SCHNELL };
