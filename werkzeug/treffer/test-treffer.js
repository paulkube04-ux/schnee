// Treffer spürbar (blow, blowHit, blowSide, buzz): node test-treffer.js <Repo-Ordner> <Bilder-Ordner> <laptop|handy|clan>   · braucht playwright und three@0.128 (THREE_JS)
// laptop: Offline-Spiel mit Controller · handy: Offline-Spiel im Querformat · clan: clans/ am Handy, ohne Server. Keine Datenbank nötig, die drei können gleichzeitig laufen.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [ROOT, OUT, ART] = process.argv.slice(2), THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js', FONT = process.env.FONT || '';
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(d); }); }).listen(0);
let bad = 0; const ok = (w, c, x) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + ART + ' ' + w + (x !== undefined ? ' ' + JSON.stringify(x) : '')); };
(async () => {
  const touch = ART !== 'laptop', seite = ART === 'clan' ? 'clans/index.html' : 'index.html';
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const pg = await (await b.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 810 } })).newPage();
  pg.on('pageerror', e => { bad++; console.log('PAGEERR', e.message, (e.stack || '').split('\n')[1]); });
  await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ path: THREE, contentType: 'application/javascript' }); if (FONT && u.includes('fonts.googleapis')) return r.fulfill({ contentType: 'text/css', body: "@font-face{font-family:'Rubik Spray Paint';src:url(data:font/woff2;base64," + fs.readFileSync(FONT).toString('base64') + ")}" }); return u.startsWith('http://localhost') ? r.continue() : r.abort(); });
  // gezeichnet wird nur für die Bilder: der Testrechner hat keine Grafikkarte
  await pg.addInitScript(() => { window.__v = []; Object.defineProperty(navigator, 'vibrate', { value: p => { __v.push(p); return true; }, configurable: true }); const T = setInterval(() => { try { if (renderer.__r) return; const r = renderer.__r = renderer.render.bind(renderer); renderer.render = (a, c) => { if (window.__draw) r(a, c); }; clearInterval(T); } catch (e) { } }, 5); });
  await pg.goto('http://localhost:' + srv.address().port + '/' + seite); await pg.waitForFunction('window.READY === 1', null, { timeout: 240000 });
  await pg.evaluate(() => { P.tut = 2; P.night = 5; P.money = 500; P.g.owned.taxi = true; P.depotSeen = true; P.seen.rev = 1; for (const k in TIPS) P.seen['t' + k] = 1; auInit(); window.__s = []; const o = sfx; sfx = function (k, v) { __s.push(k); return o(k, v); }; window.__t = []; const q = toast; toast = function (t, c) { __t.push(t); return q(t, c); }; startShift(); G.nextOffer = 9999; G.offer = null; setInterval(() => { if (G.mode === 'info') document.querySelector('#info button').click(); }, 200); });
  await pg.waitForTimeout(1500); await pg.evaluate(() => document.fonts.load("40px 'Rubik Spray Paint'")).catch(() => { });
  const leer = () => pg.evaluate(() => { __v.length = __s.length = __t.length = 0; });
  // Bild genau im Moment: die Animationen werden angehalten, bis der langsame Testrechner gezeichnet hat
  const bild = async (n, at) => { await pg.evaluate(() => { clearTimeout(FEEL.off); window.__draw = true; }); await pg.waitForTimeout(700); await pg.evaluate(t => { for (const a of document.getAnimations()) if (/blow|hitfx|d-hit|lw-hit/.test(a.animationName || '')) { a.pause(); a.currentTime = t; } }, at || 330); await pg.screenshot({ path: path.join(OUT, 'treffer-' + ART + '-' + n + '.jpg'), type: 'jpeg', quality: 88, timeout: 120000 }); await pg.evaluate(() => { window.__draw = false; for (const a of document.getAnimations()) if (a.playState === 'paused') a.play(); if ($('blow')) FEEL.off = setTimeout(blowOff, 1200); }); };

  // 1. ich ziehe einen Läufer ab
  await leer(); let t = await pg.evaluate(() => {
    const r = REVIERE.find(r => r.crew !== 'du' && !revMine(r)); window.__rv = r; const s = spotNear(PL.x + 20, PL.y); const m = G.money; G.mode = 'play'; DLG = null; $('dialog').hidden = true; G.stock = 0;
    dlgRunner({ r, name: 'Test', loot: 3, cash: 85, n: 0, mk: mkMarker('runner', s, {}, 3), fig: { g: new THREE.Group() } }); choose(0); return { geld: G.money - m, ware: G.stock, wort: FEEL.last, s: __s.slice(), v: __v.slice(), t: __t.slice(), jagd: !!G.rev.chase };
  });
  ok('Abziehen: ein großes Wort mit Beute, Klang, Verfolger da', t.geld === 85 && t.ware === 3 && t.wort[1] === 'Abgezogen!' && /85.€ · 3 Päckchen/.test(t.wort[2]) && t.s.includes('zack') && t.jagd, t);
  ok('keine doppelten Meldungen daneben', !t.t.some(x => /nur noch bei|hinter dir her/.test(x)), t.t);
  if (touch) ok('das Handy vibriert', t.v.length === 1 && t.v[0].length === 3, t.v); await bild('1-abgezogen');
  await pg.waitForTimeout(2600); ok('das Wort ist wieder weg, der rote Kasten bleibt', await pg.evaluate(() => !$('blow') && (G.rev.chase ? !$('chase-warn').hidden : true)));
  // 2. die Bande erwischt mich
  await leer(); t = await pg.evaluate(() => { const C = G.rev.chase || (abzStart(__rv.crew, __rv.id, 1), G.rev.chase); for (const c of C.cars) { c.on = true; c.g.visible = true; c.near = 5; c.x = PL.x + 7; c.y = PL.y; } G.money = 240; G.stock = 3; C.frei = 0; C.ram = true; revTick(.01); return { titel: DLG && DLG.title, warn: DLG && DLG.warn, hit: $('dialog').classList.contains('d-hit'), s: __s.slice(), v: __v.slice(), seite: $('blow-fx').className, geld: G.money, loot: !!G.rev.loot }; });
  ok('Erwischt: das Fenster sagt groß, was weg ist', /Weg: .*€.*3 Päckchen/.test(t.titel || '') && t.hit && t.s.includes('slam') && t.seite.includes('ouch') && t.loot, t); if (touch) ok('das Handy vibriert dreimal', t.v[0] && t.v[0].length === 5, t.v); await bild('2-erwischt', 420);
  // 3. hinterher, rammen, alles zurück
  await leer(); t = await pg.evaluate(() => { choose(0); const L = G.rev.loot, m = G.money; L.via = null; L.car.x = PL.x + Math.cos(PL.a) * 6; L.car.y = PL.y + Math.sin(PL.a) * 6; revTick(.001); lootHit(); return { noch: $('pops').textContent, ring: !!document.querySelector('.blow-ring'), s: __s.slice(), v: __v.slice(), hp: L.hp }; });
  ok('Treffer beim Rammen: Ring, Schlag, wie viele noch fehlen', /Treffer! Noch \d/.test(t.noch) && t.ring && t.s.includes('punch') && t.hp < 1, t); await bild('3-treffer', 120);
  await pg.waitForTimeout(400); await leer(); t = await pg.evaluate(() => { const L = G.rev.loot; if (!L) return { keins: 1 }; const m = G.money; L.hp = .01; lootHit(); return { plus: G.money - m, ware: G.stock, wort: FEEL.last, fenster: !!DLG, modus: G.mode, s: __s.slice() }; });
  ok('zurückgeholt: großes Wort statt Fenster, das Spiel läuft weiter', t.plus > 0 && /zurück!/.test((t.wort || [])[1]) && !t.fenster && t.modus === 'play' && t.s.includes('zack'), t); await bild('4-zurueck');
  // 4. die Polizei rammt von links: der rote Schein kommt von dort, ein schwaches Rumpeln bricht das Muster nicht ab
  await pg.waitForTimeout(900); t = await pg.evaluate(() => { CAM.yaw = PL.a; camera.updateMatrixWorld(); const out = []; for (const w of [Math.PI / 2, -Math.PI / 2, 0, Math.PI]) { blowSide(PL.x + Math.cos(PL.a + w) * 4, PL.y + Math.sin(PL.a + w) * 4, 1); const f = $('blow-fx').style; out.push([parseFloat(f.getPropertyValue('--x')), parseFloat(f.getPropertyValue('--y'))]); } return out; });
  ok('der rote Schein kommt von der richtigen Seite', t[0][0] < 10 && t[1][0] > 90 && t[2][1] < 10 && t[3][1] > 90, t);
  t = await pg.evaluate(() => { for (const c of COPS) c.on = false; const c = COPS[0]; c.on = true; c.near = 4; c.x = PL.x - Math.sin(PL.a) * 4; c.y = PL.y + Math.cos(PL.a) * 4; G.copCd = 0; G.dmg = 0; __v.length = 0; FEEL.till = 0; copHit(9, 'sw', 1.2); const x = $('blow-fx').style.getPropertyValue('--x'); c.on = false; return { x, dmg: G.dmg, v: __v.slice() }; });
  ok('Streife rammt: Schaden und Schein von links', parseFloat(t.x) < 10 && t.dmg > 0 && (!touch || t.v.length === 1), t); await bild('5-gerammt', 60);
  t = await pg.evaluate(() => { __v.length = 0; FEEL.till = 0; buzz('ouch'); rumble(.8, .8, 200); const a = __v.length; FEEL.till = 0; rumble(.12, .3, 90); const b = __v.length; OPT.vib = false; buzz('hit'); const c = __v.length; delete OPT.vib; return [a, b, c]; });
  if (touch) ok('Muster läuft durch, kleine Kratzer vibrieren nicht, abschaltbar', t.join() === '1,1,1', t);
  // 5. Angriff auf mein Revier
  if (ART !== 'clan') {
    t = await pg.evaluate(() => { const r = __rv; P.rvo[r.id] = 1; G.rev.chase = null; G.rev.loot = null; chaseOff(); lootOff(); G.heat = 0; G.race = null; setTask(''); for (let i = 0; i < 20 && !G.rev.atk; i++) revAttack(); return DLG && { t: DLG.title, w: DLG.warn, n: DLG.warn[1].length }; });
    ok('Angriff aufs Revier: kurzes Fenster', t && t.n < 140, t); await bild('6-angriff'); await pg.evaluate(() => { choose(0); revTick(.05); }); await pg.waitForTimeout(500);
    ok('danach nur noch der rote Kasten', await pg.evaluate(() => !$('atk-warn').hidden && $('task').hidden)); await bild('7-kasten');
  }
  if (ART === 'laptop') {
    ok('Controller: jedes Muster kommt an', await pg.evaluate(async () => { window.__r = []; const p0 = { index: 0, id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: (a, o) => { __r.push(o.strongMagnitude); return Promise.resolve(); } } }; Object.defineProperty(navigator, 'getGamepads', { value: () => [p0, null, null, null], configurable: true }); setInterval(() => { PAD.act = true; }, 20); PAD.act = true; PAD.gp = p0; FEEL.till = 0; buzz('ouch'); await new Promise(r => setTimeout(r, 1300)); return __r; }).then(r => (t = r).filter(v => v >= .6).length === 3), t);
    await pg.evaluate(() => { const mk = i => ({ index: i, id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }), l = [null, mk(1), null, null]; Object.defineProperty(navigator, 'getGamepads', { value: () => l, configurable: true }); G.heat = 0; coopJoin(1, false); });
    t = await pg.evaluate(() => { blow('ouch', 'Erwischt', '−5 €'); return [$('blow').offsetWidth, $('blow-fx').offsetWidth]; }); ok('zu zweit: nur auf der Hälfte von Spieler 1', t.join() === '720,720', t);
    for (const k of ['punch', 'zack', 'slam']) { const w = await pg.evaluate(async k => { const c = new OfflineAudioContext(1, 44100 * 2, 44100), nb = c.createBuffer(1, 88200, 44100), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const old = { ...AU }; Object.defineProperty(c, 'state', { value: 'running' }); AU.ctx = c; AU.noise = nb; AU.fx = c.createGain(); AU.fx.connect(c.destination); AU.rad = c.createGain(); sfx(k, 1); Object.assign(AU, old); let p = 0; for (const v of (await c.startRendering()).getChannelData(0)) p = Math.max(p, Math.abs(v)); return +p.toFixed(2); }, k); ok('Klang ' + k + ' hörbar, übersteuert nicht', w > .25 && w < 1.3, w); }
  }
  console.log(ART, bad ? 'FEHLER ' + bad : 'alles bestanden'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(ART, 'ABBRUCH', e.message); process.exit(1); });
