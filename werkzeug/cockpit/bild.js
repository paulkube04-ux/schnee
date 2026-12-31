// Bilder aus der Fahrersicht: node bild.js <Repo-Ordner> <three.min.js r128> <Zielordner> [handy] [auto auto …]     ohne Auto: alle 13. Je Auto eine Datei
// Ort und Tempo ändern: ORT="x y winkel" TEMPO=12 LENKUNG=0.1
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [ROOT, THREE, OUT, ...rest] = process.argv.slice(2), HANDY = rest[0] === 'handy', AUTOS = HANDY ? rest.slice(1) : rest, [X, Y, A] = (process.env.ORT || '-419 300 1.62').split(' ').map(Number), V = +(process.env.TEMPO || 12), ST = +(process.env.LENKUNG || 0);
const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': /html/.test(q.url) ? 'text/html' : 'application/octet-stream' }); r.end(d); })).listen(0); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext(HANDY ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1600, height: 900 } })).newPage(); pg.on('pageerror', e => console.log('PAGEERR', e.message));
  await pg.route('**/*', r => { const u = r.request().url(); return u.includes('three.min.js') ? r.fulfill({ path: THREE, contentType: 'application/javascript' }) : u.startsWith('http://localhost') ? r.continue() : r.fulfill({ status: 200, body: '' }); });
  // die Bildschleife läuft von Hand, damit der langsame Testrechner nicht die Schärfe herunterregelt
  await pg.addInitScript(() => { const R = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => window.MAN ? (window.__f = f, 1) : R(f); });
  await pg.goto('http://localhost:' + srv.address().port + '/index.html'); await pg.waitForFunction('window.READY === 1', null, { timeout: 240000 });
  await pg.evaluate(() => { window.MAN = true; $('xask').hidden = true; P.tut = 2; P.night = 8; P.depotSeen = true; P.seen = Object.assign({ kalle: 1 }, P.seen || {}); startShift(false); paceTick = () => { }; SHARP.lv = 0; SHARP.dirty = true; }); await pg.waitForTimeout(300);
  let t = await pg.evaluate(() => performance.now() + 60000); const alle = AUTOS.length ? AUTOS : await pg.evaluate(() => Object.keys(CARS));
  for (const [i, a] of alle.entries()) {
    for (let k = 0; k < (i ? 7 : 30); k++) { t += 34; await pg.evaluate(([a, x, y, w, v, s, t]) => { if (GAR.cur !== a) { P.g.owned[a] = true; GAR.cur = a; buildPlayerCar(); } if (CAM.mode) setCam(0, true); Object.assign(PL, { x, y, a: w, vf: v, vr: 0, vx: Math.cos(w) * v, vy: Math.sin(w) * v, steer: s }); CAM.yaw = w; G.dmg = G.heat = 0; const f = window.__f; window.__f = null; f && f(t); }, [a, X, Y, A, V, ST, t]); }
    await pg.screenshot({ path: path.join(OUT, a + '.png') }); console.log(a);
  }
  await b.close(); srv.close();
})();
