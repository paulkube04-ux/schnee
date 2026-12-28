// Fahren die anderen flüssig und ohne Verzögerung? Rechnet ohne Browser: ein Auto fährt (Gas, Bremse, Kurven, Schleudern, Anfahren),
// seine Meldungen gehen über eine nachgemachte Leitung (Laufzeit, Schwankung, Aussetzer), und gemessen wird, was der andere sieht.
// Schneidet den Block <netz-gleiten> aus online/index.html, "alt" ist der Stand davor. node test-fluessig.js <Repo-Ordner>
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(process.argv[2] || '.', 'online/index.html'), 'utf8'), A0 = src.indexOf('/* <netz-gleiten>'), A1 = src.indexOf('/* </netz-gleiten> */');
const TAU = Math.PI * 2, hyp = Math.hypot, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const N = new Function('hyp', 'clamp', 'angDiff', 'netWall', src.slice(A0, A1) + '; return { netAhead, netClock, netTake, netGlide, netOff };')(hyp, clamp, angDiff, () => { });
let seed = 1; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
/* the drive: pulls away, bends, brakes hard, stands, off again; 120 steps a second, 90 s */
function drive() {
  const L = []; let x = 0, y = 0, a = 0, v = 0, st = 0, t = 0; const H = 1 / 120;
  while (t < 90) {
    const p = t % 15, gas = p < 5 ? 9 : p < 6 ? -14 : p < 9 ? 7 : p < 11 ? 0 : p < 13 ? -12 : 0, want = p > 3 && p < 4 ? 1.1 : p > 6 && p < 7.2 ? -1.6 : p > 9 && p < 10.5 ? .8 : p > 1.5 && p < 1.9 ? .5 : 0;
    v = clamp(v + gas * H, 0, 24); st += (want - st) * H * 7; const w = v > 1 ? st : 0; a += w * H; x += Math.cos(a) * v * H; y += Math.sin(a) * v * H; t += H; L.push({ t: t * 1000, x, y, a, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v, w });
  }
  return L;
}
const D = drive(), at = ms => D[clamp(Math.round(ms / 1000 * 120) - 1, 0, D.length - 1)];
/* the line: base travel time, usual scatter, now and then a hiccup; in order, as on a websocket */
function line(base, jit, hic) { let last = 0; return t => { const d = base + (rnd() + rnd()) * jit / 2 + (rnd() < hic ? 80 + rnd() * 170 : 0); last = Math.max(last, t + d); return last; }; }
function run(neu, net, fps) {
  seed = 7; const go = line(...net), Q = [], F = 1000 / fps, OFF = 51234.5; let sent = null, lastT = -1e9, n = 0; const r = v => Math.round(v * 100) / 100;
  for (let t = 200; t < 88000; t += F) {
    const s = at(t); let due;
    if (neu) { const me = { x: s.x, y: s.y, a: s.a }, lo = 2 * 2 * 1000 / 70, hi = s.v < .5 ? 1000 : 220; due = t - lastT >= hi || (t - lastT >= lo && sent && N.netOff(sent, me, t) > .12) || !sent; } else due = t - lastT >= 1000 / (s.v < .5 ? 2 : 10);
    if (!due) continue; lastT = t; n++; sent = neu ? { at: t, x: r(s.x), y: r(s.y), a: Math.round(s.a * 1000) / 1000, vx: r(s.vx), vy: r(s.vy), w: Math.round(s.w * 100) / 100, k: Math.round(s.w * 100) / 100 } : { x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10, a: Math.round(s.a * 100) / 100, vx: Math.round(s.vx * 10) / 10, vy: Math.round(s.vy * 10) / 10 };
    Q.push(Object.assign({}, sent, { ts: t - OFF, arr: go(t) + rnd() * 4 }));
  }
  const p = { q: [] }, clk = {}; let i = 0, prev = null, jumps = [], err = [], back = 0;
  for (let t = 1000.3; t < 88000; t += F) {
    while (i < Q.length && Q[i].arr <= t) {
      const m = Q[i++], s = Object.assign({}, m);
      if (neu) { s.at = m.ts + N.netClock(clk, m.ts, m.arr) - net[0] * 1.08; N.netTake(p, s); } else { s.t = m.arr; p.q.push(s); if (p.q.length > 8) p.q.shift(); }
    }
    if (neu) N.netGlide(p, t, false);
    else { const q = p.q, rt = t - 170; let a = q[0], b = q[0]; for (let j = 0; j < q.length - 1; j++) if (q[j + 1].t >= rt) { a = q[j]; b = q[j + 1]; break; } else a = b = q[j + 1]; if (a === b) { const ex = clamp((rt - a.t) / 1000, 0, .25); p.x = a.x + a.vx * ex; p.y = a.y + a.vy * ex; } else { const k = clamp((rt - a.t) / (b.t - a.t || 1), 0, 1); p.x = a.x + (b.x - a.x) * k; p.y = a.y + (b.y - a.y) * k; } }
    const s = at(t); err.push(hyp(p.x - s.x, p.y - s.y));
    if (prev) { const stp = [p.x - prev[0], p.y - prev[1]]; if (prev[2]) { jumps.push(hyp(stp[0] - prev[2][0], stp[1] - prev[2][1])); if (s.v > 4 && stp[0] * s.vx + stp[1] * s.vy < -.01 * s.v) back++; } prev = [p.x, p.y, stp]; } else prev = [p.x, p.y];
  }
  const q = (L, f) => { const a = L.slice().sort((x, y) => x - y); return +a[Math.floor((a.length - 1) * f)].toFixed(2); };
  return { ruck_max_m: q(jumps, 1), ruck_ueber_10cm: jumps.filter(j => j > .1).length, abstand_mittel_m: +(err.reduce((a, b) => a + b) / err.length).toFixed(2), abstand_max_m: q(err, 1), rueckwaerts: back, meldungen_je_s: +(n / 87.8).toFixed(1) };
}
let bad = 0; const ok = (w, c) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + w); };
for (const [name, net, fps, lim] of [['gutes WLAN', [35, 20, .0], 60, [.12, .3]], ['normales Netz', [50, 60, .02], 60, [.2, .45]], ['wackliges Handynetz', [80, 140, .05], 30, [.6, .9]]]) {
  const o = run(false, net, fps), n = run(true, net, fps); console.log('\n' + name); console.table({ vorher: o, jetzt: n });
  ok('kein Ruck über ' + lim[0] + ' m', n.ruck_max_m <= lim[0]); ok('im Mittel höchstens ' + lim[1] + ' m neben der echten Stelle', n.abstand_mittel_m <= lim[1]); ok('nicht mehr Meldungen als vorher', n.meldungen_je_s <= o.meldungen_je_s);
}
process.exit(bad ? 1 : 0);
