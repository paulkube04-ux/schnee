/* Rechnet nach, ob die Schärfe-Regelung am Handy Bilder kostet: node takt.js index.html [alt.html]
   Holt paceGo/paceTick (und SHARP) aus der Datei und lässt sie gegen erfundene Grafikchips laufen.
   Chip: fest + jePixel ms pro Bild (jePixel = Kosten der einfachen Auflösung 844x390), cpu ms Prozessor. */
const fs = require('fs'), vm = require('vm');
const CHIPS = [['schnell (iPhone 13+)', 3, 1, 5], ['gut', 4, 2.2, 6], ['mittel', 6, 4, 7], ['schwach', 9, 7, 8], ['sehr schwach', 14, 14, 10], ['am Limit', 20, 18, 12], ['Prozessor bremst', 3, 1, 18], ['wird heiß', 4, 2.2, 6, t => t > 60 ? 2.4 : 1], ['Stromsparmodus (30 Hz)', 3, 1, 5, null, 2]];
function run(file, chip, sec) {
  const s = fs.readFileSync(file, 'utf8'), a = s.indexOf('const PHONE = (() =>'), b = s.indexOf('/* shadows away without touching'), st = {};
  const ctx = vm.createContext({ matchMedia: q => ({ matches: q === '(pointer: coarse)' }), localStorage: { getItem: k => st[k] || null, setItem: (k, v) => { st[k] = String(v); } }, window: { devicePixelRatio: 3 }, clamp: (v, l, h) => Math.max(l, Math.min(h, v)), G: { mode: 'play' }, SPAR: true, LEAN: false, _last: 0, shadowsOn() { ctx.noShadow = 1; }, noShadow: 0 });
  vm.runInContext(s.slice(a, b) + '\nthis.go = paceGo; this.tick = paceTick; this.P = PACE; this.S = typeof SHARP === "undefined" ? null : SHARP; if (this.S) sharpInit(); this.R = () => this.S ? sharpRatio(844, 390) : 1;', ctx);
  const [, fix, px, cpu, heat, hz] = chip, V = 1000 / 60 * (hz || 1); let v = 0, busy = 0, n = 0, late = 0, rs = 0, out = [], mark = 1e4;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  while (v * V < sec * 1000) {                       // jeder Durchlauf = eine Bildschirm-Auffrischung, an der der Browser weiterrechnen darf
    const now = v * V; if (now > mark) { out.push(Math.round(n / 10) + '@' + (rs / (n || 1)).toFixed(2)); n = 0; rs = 0; mark += 1e4; }
    if (busy > now + V * .9) { v++; continue; }
    if (ctx.go(now)) {
      const gap = now - ctx._last; ctx._last = now; if (ctx.S) ctx.S.dirty = false;
      const r = ctx.R(), c = cpu * (.9 + rnd() * .2), g = (fix + px * r * r * (ctx.S && ctx.S.aa ? 1.15 : 1)) * (heat ? heat(now / 1000) : 1) * (.9 + rnd() * .2);
      busy = Math.max(busy, now + c) + g; ctx.tick(gap, c); n++; rs += r; if (gap > 1.6 * V * ctx.P.every) late++;
      if (c > V) v += Math.floor(c / V);
    } v++;
  }
  return { verlauf: out, spaet: late, schatten: !ctx.noShadow };
}
for (const c of CHIPS) for (const f of process.argv.slice(2)) { const r = run(f, c, 180); console.log(c[0].padEnd(22), f.split('/').slice(-2).join('/').padEnd(24), 'Bilder/s@Schärfe je 10 s:', r.verlauf.join(' '), '| zu spät', r.spaet, r.schatten ? '' : '| Schatten aus'); }
