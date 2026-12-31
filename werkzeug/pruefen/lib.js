// Startet das Spiel für die Prüfungen in diesem Ordner. Braucht NODE_PATH und THREE (siehe umgebung.sh)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const THREE = process.env.THREE || process.env.THREE_JS || 'three.min.js';
/* zwei Controller, die es nicht gibt: __addPad(0), __btn(0, Knopf, 1) */
const PADS = () => { const mk = i => ({ id: 'Xbox Wireless Controller ' + i, index: i, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0, touched: false })) }); window.__pads = []; window.__addPad = i => { __pads[i] = mk(i); }; window.__btn = (i, b, v) => { const p = __pads[i]; p.buttons[b].value = v; p.buttons[b].pressed = v > .5; }; navigator.getGamepads = () => __pads.slice(); };
module.exports = async (ROOT, o = {}) => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': /json/.test(q.url) ? 'application/json' : /html|\/$/.test(q.url) ? 'text/html' : 'application/octet-stream' }); r.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), u0 = 'http://localhost:' + srv.address().port;
  const ctx = await b.newContext(o.handy ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: o.dsf || 2 } : { viewport: o.vp || { width: 1280, height: 720 } }), pg = await ctx.newPage(), fehler = [];
  pg.on('pageerror', e => fehler.push((e.stack || e.message).slice(0, 400)));
  await pg.route('**/*', r => { const u = r.request().url(); return u.includes('three.min.js') ? r.fulfill({ path: THREE, contentType: 'application/javascript' }) : u.startsWith(u0) ? r.continue() : u.includes('supabase') ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"err":"netz"}' }) : r.fulfill({ status: 200, body: '' }); });
  await pg.addInitScript(s => { try { if (!localStorage.getItem('schneetreiben-opt')) localStorage.setItem('schneetreiben-opt', s); } catch (e) { } }, JSON.stringify(Object.assign({ v: 3, fake: false, xq: true }, o.opt))); if (o.pads) await pg.addInitScript(PADS); if (o.init) await pg.addInitScript(o.init);
  await pg.goto(u0 + '/' + (o.seite || 'index.html')); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 }); if (await pg.evaluate('window.READY') !== 1) fehler.push('Start: ' + await pg.evaluate("$('start-why').textContent"));
  const zu = async () => { await b.close(); srv.close(); }, warte = s => pg.waitForTimeout(s * 1000), bis = async (js, s = 15) => { for (let i = 0; i < s * 2; i++) { if (await pg.evaluate(js)) return true; await warte(.5); } return false; };
  let schlecht = 0; const ok = (w, c, x) => { if (!c) schlecht++; console.log((c ? 'ok: ' : 'FEHLER: ') + w + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 400) : '')); return c; };
  const ende = async () => { ok('keine Fehler im Spiel', !fehler.length, fehler.length ? fehler.slice(0, 4) : undefined); await zu(); console.log(schlecht ? schlecht + ' FEHLER' : 'alles gut'); process.exit(schlecht ? 1 : 0); };
  return { pg, E: (f, a) => pg.evaluate(f, a), warte, bis, ok, ende, zu, fehler };
};
/* eine normale Nacht mit allem frei, ohne Einführung */
module.exports.NACHT = () => { if ($('xask')) $('xask').hidden = true; P.tut = 2; P.night = 8; P.depotSeen = true; P.seen = Object.assign({ kalle: 1 }, P.seen || {}); P.g.owned.taxi = true; P.g.cur = 'taxi'; startShift(false); G.money = 500; };
