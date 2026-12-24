/* Kartenprüfung für die Online-Version (online/index.html): node karte-online.js <Spielordner> ecken <three.min.js r128>
   Wie werkzeug/robo/robo.js, dazu karte-ecken.js: liegen alle 19 Ecken, Rennziele, Startplätze und Läuferplätze innen und sind erreichbar?
   Prüfroboter: öffnet das fertige Spiel in Chromium und sucht Fehler.
     node robo.js <Spielordner> <welt|flut|fahrt> <three.min.js r128> [Ausgabe.json]
   welt   schreibt Straßen, Sperren und Wände für rand.py
   flut   Grenze dicht? Alle Straßen und Durchfahrten frei? (rund 10 s)
   fahrt  zusätzlich fährt ein Auto mit der echten Fahrphysik auf alle Hügel, durch alle Durchfahrten und 300 zufällige Wege (rund 1 min) */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [,, ROOT, WAS, DREI, AUS] = process.argv, lies = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const WELT = `return { play: W.play, box: W.box, gates: W.gates, segs: W.segs.map(s => [s.ax, s.ay, s.bx, s.by, s.st.w, s.st.s, s.st.c, s.out ? 1 : 0, s.a, s.b, s.st.name || '']), ex: W.ex.map(v => Math.round(v * 100) / 100) };`;
const FLUT = lies('../robo/flut.js'), ENDE = `const bericht = { erreichbarAussen: aussen, lecks: [...lecks.values()], strasseZu: zuStr, durchfahrtZu: zuD, zieleAussen: ziel, zufallswert: RW() };`;
const ECK = WAS === 'ecken' ? lies('karte-ecken.js') : '';
const JS = WAS === 'ecken' ? FLUT + ECK + ENDE + 'return Object.assign(bericht, { ecken: eck.length, eckenSchlecht: schlecht, ohneRennziel: ohneZiel, laeufer, spotsAussen, weitestesZiel: Math.max(...eck.map(e => e.weit)), start: [Math.round(PL.x), Math.round(PL.y), inKiez(PL.x, PL.y)] });' : WAS === 'welt' ? WELT : WAS === 'flut' ? FLUT + ENDE + 'return bericht;' : "const ROBO = 'hpw', ROBO_N = 300, ROBO_S = 11;" + FLUT + lies('../robo/fahrt.js') + ENDE + 'return Object.assign(bericht, { huegel, passagenHaengt: passagen, wegeHaengt: wege });';
const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': /json/.test(q.url) ? 'application/json' : 'text/html' }); r.end(d); })).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage(), u0 = 'http://localhost:' + srv.address().port;
  await pg.route('**/*', r => { const u = r.request().url(); return u.includes('three.min.js') ? r.fulfill({ body: fs.readFileSync(DREI), contentType: 'application/javascript' }) : u.startsWith(u0) ? r.continue() : r.abort(); });
  pg.on('pageerror', e => console.log('Fehler im Spiel:', e.message));
  await pg.goto(u0 + '/online/index.html'); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 170000 });
  const erg = await pg.evaluate('(() => { window.requestAnimationFrame = () => 0; ' + JS + ' })()'); const txt = JSON.stringify(erg);
  if (AUS) fs.writeFileSync(AUS, txt); else console.log(txt.replace(/,"/g, ',\n"')); await b.close(); srv.close();
})();
