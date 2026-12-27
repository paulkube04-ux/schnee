/* Rechnet nach, ob die Schärfe-Regelung am Handy Bilder kostet:   node takt.js <neu.html> [alt.html]
   Holt paceGo/paceTick (und SHARP) aus der Datei und lässt sie gegen erfundene Handys laufen, drei Spielstarts nacheinander (der Speicher bleibt).
   Ein Handy: fest + jePunkt ms Grafikchip je Bild (jePunkt = Kosten bei einfacher Dichte), cpu ms Prozessor, dazu wahlweise Erwärmung und Bildschirmtakt.
   Für die neue Fassung rechnet es zweimal: mit der erwarteten Ersparnis (Schatten fragt weniger, Schattenbild jedes zweite Mal) und ganz ohne,
   falls ein Chip davon nichts hat. Kantenglättung kostet hier vorsichtig 25 % auf die Bildpunkte, bei einem Handy absichtlich das Doppelte.
   Geprüft wird: Nach dem Einpendeln nie weniger Bilder pro Sekunde als die alte Fassung, und Probeschritte kosten nur kurz Bilder. */
const fs = require('fs'), vm = require('vm');
const CHIPS = [['sehr schnell', 2, .8, 4], ['schnell', 3, 1.5, 5], ['gut', 4, 2.5, 6], ['mittel', 5, 4, 7], ['knapp 60', 6, 6, 7.5], ['knapp daneben', 7, 8, 8], ['schwach', 9, 9, 8], ['sehr schwach', 14, 14, 10], ['am Limit', 20, 18, 12],
  ['Prozessor bremst', 3, 1, 18], ['Prozessor knapp', 3, 1.5, 9.5], ['wird heiß', 4, 2.5, 6, t => t > 60 ? 2.2 : 1], ['wird langsam heiß', 5, 3, 6, t => 1 + Math.min(1.2, t / 150)], ['Stromsparmodus (30 Hz)', 3, 1, 5, null, 2], ['120-Hz-Bildschirm', 3, 1.5, 5, null, .5], ['Glättung teuer', 4, 5, 6, null, 1, 2], ['Glättung teuer, schwach', 9, 9, 8, null, 1, 2]];
function session(file, chip, sec, st, save) {
  const s = fs.readFileSync(file, 'utf8'), a = s.indexOf('const PHONE = (() =>'), b0 = s.indexOf('/* The shadow picture is a second drawing'), b = b0 > 0 ? b0 : s.indexOf('/* shadows away without touching');
  const ctx = vm.createContext({ matchMedia: q => ({ matches: q === '(pointer: coarse)' }), localStorage: { getItem: k => st[k] || null, setItem: (k, v) => { st[k] = String(v); } }, window: { devicePixelRatio: 3 }, clamp: (v, l, h) => Math.max(l, Math.min(h, v)), G: { mode: 'play' }, SPAR: true, LEAN: false, _last: 0, shadowsOn() { ctx.noShadow = 1; }, noShadow: 0, renderer: { capabilities: { isWebGL2: true }, state: { bindXRFramebuffer() { } }, getContext: () => ({ blitFramebuffer: 1, MAX_SAMPLES: 0, getParameter: () => 4, getContextAttributes: () => ({ antialias: false }) }) }, Date: { now: () => st.__now } });
  vm.runInContext(s.slice(a, b) + '\nthis.go = paceGo; this.tick = paceTick; this.P = PACE; this.S = typeof SHARP === "undefined" ? null : SHARP; if (this.S) sharpInit(); this.R = () => this.S ? sharpRatio(844, 390) : 1;', ctx);
  const [, fix, px, cpu, heat, hz, aak] = chip, V = 1000 / 60 * (hz || 1), neu = !!ctx.S; let v = 0, busy = 0, n = 0, late = 0, rs = 0, out = [], mark = 1e4, tail = 0, tailN = 0;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  while (v * V < sec * 1000) {                       // jeder Durchlauf = eine Bildschirm-Auffrischung, an der der Browser weiterrechnen darf
    const now = v * V; st.__now += V; if (now > mark) { out.push(Math.round(n / 10) + (neu ? '@' + (rs / (n || 1)).toFixed(2) : '')); if (mark > (sec - 60) * 1000) { tail += n; tailN += 10; } n = 0; rs = 0; mark += 1e4; }
    if (busy > now + V * .9) { v++; continue; }
    if (ctx.go(now)) {
      const gap = now - ctx._last; ctx._last = now; if (ctx.S) ctx.S.dirty = false; const aa = ctx.S && ctx.S.L[ctx.S.lv][1];
      const r = ctx.R(), fast = ctx.P.fast, k = neu && save ? .55 : 1, c = cpu * (neu && save && fast ? .85 : 1) * (.9 + rnd() * .2);
      const g = (fix * (neu && save && fast ? .87 : 1) + px * k * r * r * (aa ? aak || 1.25 : 1)) * (heat ? heat(now / 1000) : 1) * (.9 + rnd() * .2);
      busy = Math.max(busy, now + c) + g; ctx.tick(gap, c); n++; rs += r; if (gap > 1.3 * Math.max(V, ctx.P.fast ? 16.67 : 33.33)) late++;          // zu spät gemessen am Takt, den das Spiel gerade halten will
      if (c > V) v += Math.floor(c / V);
    } v++;
  }
  return { verlauf: out, spaet: late, schatten: !ctx.noShadow, ende: tail / tailN, aa: ctx.S ? !!ctx.S.L[ctx.S.lv][1] : false, lv: ctx.S ? ctx.S.lv : 0 };
}
const [NEU, ALT] = process.argv.slice(2); let bad = 0;
for (const c of CHIPS) {
  const alt = ALT ? (() => { const st = { __now: 1.7e12 }; let r; for (let i = 0; i < 3; i++) { r = session(ALT, c, 300, st); st.__now += 36e5; } return r; })() : null;
  if (alt) console.log(c[0].padEnd(24), 'alt'.padEnd(16), 'zum Schluss', alt.ende.toFixed(1).padStart(5), 'Bilder/s | zu spät', String(alt.spaet).padStart(4), alt.schatten ? '' : '| Schatten aus');
  for (const save of [true, false]) {
    const st = { __now: 1.7e12 }, R = []; for (let i = 0; i < 3; i++) { R.push(session(NEU, c, 300, st, save)); st.__now += 36e5; }
    const z = R[2], schlecht = alt && z.ende < alt.ende - 1.5; if (schlecht) bad++;
    console.log(''.padEnd(24), ('neu ' + (save ? 'mit Ersparnis' : 'ohne')).padEnd(16), 'zum Schluss', z.ende.toFixed(1).padStart(5), 'Bilder/s | zu spät', R.map(r => String(r.spaet).padStart(4)).join(' '), '| Schärfe', R.map(r => r.verlauf[r.verlauf.length - 1].split('@')[1]).join(' '), '| Kantenglättung', R.map(r => r.aa ? 'an' : 'aus').join(' '), z.schatten ? '' : '| Schatten aus', schlecht ? '  <<< LANGSAMER ALS ALT' : '');
    if (process.env.VERLAUF) for (const r of R) console.log('   ', r.verlauf.join(' '));
  }
}
console.log(bad ? bad + ' Fälle langsamer als die alte Fassung' : 'Kein Fall langsamer als die alte Fassung.'); process.exit(bad ? 1 : 0);
