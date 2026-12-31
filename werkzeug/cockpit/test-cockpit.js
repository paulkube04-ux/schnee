// Fahrersicht von innen (COCK in index.html): node test-cockpit.js <Repo-Ordner> <three.min.js r128> [index.html | online/index.html | clans/index.html] [handy]
// Baut alle 13 Fahrzeuge, zählt Zeichenaufrufe und Dreiecke, prüft Lenkrichtung, Zeiger und Taxameter, und dass das Cockpit nur in der Fahrersicht gezeichnet wird.
// Bilder dazu: bild.js im selben Ordner.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [ROOT, THREE, SEITE = 'index.html', ART = ''] = process.argv.slice(2), HANDY = ART === 'handy';
const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': /html/.test(q.url) ? 'text/html' : 'application/octet-stream' }); r.end(d); })).listen(0);
let bad = 0; const ok = (w, c, x) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + w + (x !== undefined ? ' ' + JSON.stringify(x) : '')); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext(HANDY ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } })).newPage();
  pg.on('pageerror', e => { bad++; console.log('PAGEERR', e.message, (e.stack || '').split('\n')[1]); });
  await pg.route('**/*', r => { const u = r.request().url(); return u.includes('three.min.js') ? r.fulfill({ path: THREE, contentType: 'application/javascript' }) : u.startsWith('http://localhost') ? r.continue() : r.fulfill({ status: 200, body: '' }); });
  await pg.goto('http://localhost:' + srv.address().port + '/' + SEITE); await pg.waitForFunction('window.READY === 1', null, { timeout: 240000 });
  const r = await pg.evaluate(() => {
    const o = {}; window.requestAnimationFrame = () => 0; $('xask').hidden = true; P.tut = 2; P.night = 8; P.depotSeen = true; P.seen = Object.assign({ kalle: 1 }, P.seen || {}); P.g.owned.taxi = true; P.g.cur = 'taxi'; startShift(false);
    let n = 0; const d = COCK.draw; COCK.draw = () => { n++; d(); }; const bild = () => { G.t += .034; coopRender(); return [renderer.info.render.calls, renderer.info.render.triangles]; }, auto = t => { P.g.owned[t] = true; GAR.cur = t; buildPlayerCar(); setCam(0, true); };
    const alle = Object.keys(CARS), mem = () => [renderer.info.memory.geometries, renderer.info.memory.textures]; o.autos = {}; for (const t of alle) { auto(t); bild(); o.autos[t] = bild().concat(COCK.key.split(',')[0] === t); }
    // beim Autowechsel bleiben auch ohne Cockpit Formen vom alten Auto liegen (buildPlayerCar), deshalb zählt der Unterschied
    const runde = c => { const v = mem(); for (const t of alle) { auto(t); setCam(c, true); bild(); } auto('taxi'); setCam(c, true); bild(); const n = mem(); return [n[0] - v[0], n[1] - v[1]]; }; runde(0); runde(2); o.mem = [runde(2), runde(0)];
    // lenken: st > 0 heißt links
    auto('taxi'); PL.steer = .5; bild(); o.radLinks = COCK.rad.rotation.x < 0; auto('roller'); PL.steer = .5; bild(); o.lenkerLinks = COCK.lenk.rotation.y > 0; PL.steer = 0;
    // Zeiger und Taxameter
    auto('taxi'); const zeiger = () => { const q = COCK.dyn.nd.find(e => e.was === 'v'), a = COCK.dyn.a.array; return [a[q.at * 3 + 1], a[q.at * 3 + 2]].map(v => Math.round(v * 1e4)); }; PL.vf = 0; bild(); const z0 = zeiger(); PL.vf = 25; bild(); const z1 = zeiger(); o.zeiger = [z0, z1, z1[1] > z0[1]];
    G.fare = { p: { n: 'T' }, dest: { x: 0, y: 0 }, dname: 'T', pay: 23.5, dist: 9, par: 9, t: 0, hits: 0 }; bild(); o.taxameter = COCK.dyn.zi.find(e => e.was === 'fahrt').alt; G.fare = null; PL.vf = 0;
    // nur in der Fahrersicht, nicht in der Garage, nicht auf der Titelseite
    n = 0; for (const c of [1, 2, 3]) { setCam(c, true); bild(); } o.andereSicht = n; setCam(0, true); const calls = () => { const c = bild()[0]; return c; }; const mode = G.mode; o.innen = calls() < 12; G.mode = 'title'; o.titel = calls() > 12; G.mode = 'garage'; o.garage = calls() > 12; G.mode = mode;
    const gl = renderer.getContext(); bild(); o.tiefe = [...gl.getParameter(gl.DEPTH_RANGE)]; o.loeschen = renderer.autoClear; o.fehler = gl.getError(); return o;
  });
  for (const t in r.autos) ok(t, r.autos[t][2] && r.autos[t][0] <= 6 && r.autos[t][1] > 800 && r.autos[t][1] < 5000, r.autos[t].slice(0, 2)); ok('Fahrzeuge', Object.keys(r.autos).length >= 13, Object.keys(r.autos).length);
  ok('das Cockpit lässt beim Autowechsel nichts im Speicher liegen', r.mem[1][0] <= r.mem[0][0] + 4 && r.mem[1][1] <= r.mem[0][1] + 1, r.mem); ok('Lenkrad dreht nach links, wenn man links lenkt', r.radLinks); ok('Lenker am Roller auch', r.lenkerLinks); ok('Tachonadel steigt', r.zeiger[2], r.zeiger); ok('Taxameter zeigt den Fahrpreis in Cent', r.taxameter === 2350, r.taxameter);
  ok('in den anderen drei Ansichten kein Cockpit', r.andereSicht === 0, r.andereSicht); ok('in der Fahrersicht ja, auf Titelseite und in der Garage nein', r.innen && r.titel && r.garage, [r.innen, r.titel, r.garage]); ok('Tiefenbereich und Löschen wieder wie vorher, kein Grafikfehler', r.tiefe.join() === '0,1' && r.loeschen === true && r.fehler === 0, [r.tiefe, r.loeschen, r.fehler]);
  console.log(bad ? bad + ' FEHLER' : 'alles gut'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
