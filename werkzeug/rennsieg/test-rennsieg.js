// Rennsieg-Feier (winShow): node test-rennsieg.js <Repo-Ordner> <Bilder-Ordner> <laptop|handy|clan>   · braucht playwright und three@0.128 (THREE_JS)
// laptop: Offline-Spiel mit Boss, Splitscreen, Rennmodus und Klang · handy: online/ im Querformat · clan: clans/ (Duell). Keine Datenbank nötig, die drei können gleichzeitig laufen.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [ROOT, OUT, ART] = process.argv.slice(2), THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js', FONT = process.env.FONT || '';
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(d); }); }).listen(0);
let bad = 0; const ok = (w, c, x) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + ART + ' ' + w + (x !== undefined ? ' ' + JSON.stringify(x) : '')); };
(async () => {
  const seite = { laptop: 'index.html', handy: 'online/index.html', clan: 'clans/index.html' }[ART], touch = ART === 'handy';
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const pg = await (await b.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 810 } })).newPage();
  pg.on('pageerror', e => { bad++; console.log('PAGEERR', e.message, (e.stack || '').split('\n')[1]); });
  await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ path: THREE, contentType: 'application/javascript' }); if (FONT && u.includes('fonts.googleapis')) return r.fulfill({ contentType: 'text/css', body: "@font-face{font-family:'Rubik Spray Paint';src:url(data:font/woff2;base64," + fs.readFileSync(FONT).toString('base64') + ")}" }); return u.startsWith('http://localhost') ? r.continue() : r.abort(); });
  // gezeichnet wird nur für die Bilder: der Testrechner hat keine Grafikkarte
  await pg.addInitScript(() => { const T = setInterval(() => { try { if (renderer.__r) return; const r = renderer.__r = renderer.render.bind(renderer); renderer.render = (a, c) => { if (window.__draw) r(a, c); }; clearInterval(T); } catch (e) { } }, 5); });
  await pg.goto('http://localhost:' + srv.address().port + '/' + seite); await pg.waitForFunction('window.READY === 1', null, { timeout: 240000 });
  await pg.evaluate(() => { P.tut = 2; P.night = 5; P.money = 500; P.g.owned.taxi = true; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; auInit(); window.__s = []; const o = sfx; sfx = function (k, v) { __s.push(k); return o(k, v); }; startShift(); setInterval(() => { if (G.mode === 'info') document.querySelector('#info button').click(); }, 200); });
  await pg.waitForTimeout(1200); await pg.evaluate(() => document.fonts.load("40px 'Rubik Spray Paint'")).catch(() => { });
  const bild = async n => { await pg.evaluate(() => { window.__draw = true; }); await pg.waitForTimeout(900); await pg.screenshot({ path: path.join(OUT, 'sieg-' + ART + '-' + n + '.jpg'), type: 'jpeg', quality: 88, timeout: 120000 }); await pg.evaluate(() => { window.__draw = false; }); };
  const weg = () => pg.waitForFunction(() => !document.querySelector('.win') && !$('win-c') && !WIN.raf, null, { timeout: 40000 }).then(() => true, () => false);
  const text = s => pg.evaluate(s => $('win' + s) && $('win' + s).innerText, s);

  if (ART === 'clan') {
    const r = await pg.evaluate(() => { DUEL.rc = { id: 7, bet: 100, st: 'go', pot: 1, gates: [], gi: 0 }; __s.length = 0; const a = G.money; duelEnd(true, { n: 'Paul' }, 61000); return { plus: G.money - a, s: __s.slice() }; });
    ok('Duell: ganzer Topf und Fanfare', r.plus === 200 && r.s.includes('win'), r); await pg.waitForTimeout(1500);
    const t = await text(0); ok('Duell: Betrag und Gegner', /\+100 €/.test((t || '').replace(/\s/g, ' ')) && t.includes('Paul'), t); await bild('duell');
    await pg.evaluate(() => { DUEL.rc = { id: 7, bet: 100, st: 'go', pot: 1, gates: [], gi: 0 }; }); await weg();
    ok('verloren: keine Feier', await pg.evaluate(() => { duelEnd(false, { n: 'Paul' }); return !$('win0'); }));
  } else {
    const r = await pg.evaluate(() => { G.mode = 'play'; G.heat = 0; const R = RACERS[0], m = mkMarker('race', randomSpot(), { who: R.who, R }, 4.6); startRace(m, 60); const a = G.money, w = P.wins || 0; G.race.go = true; __s.length = 0; endRace(true); return { plus: G.money - a, siege: P.wins - w, s: __s.slice(), mode: G.mode, tap: getComputedStyle($('win0')).pointerEvents }; });
    ok('Straßenrennen: Geld, Klang, Spiel läuft weiter', r.plus >= 120 && r.siege === 1 && r.s.includes('win') && r.mode === 'play' && r.tap === 'none', r); await pg.waitForTimeout(1500);
    const t = await text(0); ok('Betrag hochgezählt', /\+60 €/.test((t || '').replace(/\s/g, ' ')), t); await bild('rennen'); ok('danach alles wieder weg', await weg());
    ok('verloren: keine Feier', await pg.evaluate(() => { const R = RACERS[0], m = mkMarker('race', randomSpot(), { who: R.who, R }, 4.6); G.mode = 'play'; startRace(m, 60); endRace(false, 'x'); return !$('win0'); }));
    const q = await pg.evaluate(() => { const sp = SPECIAL.find(x => x.prize && x.prize.startsWith('Dr.')), m = mkMarker('race', randomSpot(), { who: sp.who, R: sp, sp }, 5); G.mode = 'play'; startRace(m, 0); G.race.go = true; __s.length = 0; endRace(true); return { mode: G.mode, s: __s.slice(), t: $('win0').innerText }; });
    ok('Boss: Preis steht da, kein Klingeln in die Fanfare', q.mode === 'talk' && !q.s.includes('ring') && q.t.includes('Schlupfloch'), q); await pg.waitForTimeout(700); await bild('boss');
    await pg.evaluate(() => { talkClear(); G.mode = 'play'; }); await weg();
  }
  if (ART === 'laptop') {
    await pg.evaluate(() => { const mk = i => ({ index: i, id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }), l = [null, mk(1), null, null]; Object.defineProperty(navigator, 'getGamepads', { value: () => l, configurable: true }); G.heat = 0; coopJoin(1, false); });
    const c = await pg.evaluate(() => { coopRace(); G.freeze = 0; const g = gatePassed; gatePassed = p => p === PL2; coopRaceTick(.01); gatePassed = g; const e = $('win2'); return { l: !!$('win1'), x: e && e.offsetLeft, t: e && e.innerText }; });
    ok('zu zweit: nur die Hälfte des Siegers feiert', !c.l && c.x === 720, c); await pg.waitForTimeout(700); await bild('zuzweit');
    ok('Konfetti nur in seiner Hälfte', await pg.evaluate(() => !!$('win-c') && !$('win-c').getContext('2d').getImageData(0, 0, 705, 810).data.some(v => v))); await weg();
    // übereinander: Spieler 2 unten, dann Spieler 1 oben
    for (const w of [2, 1]) {
      const c = await pg.evaluate(w => { splitSet(true); coopRace(); G.freeze = 0; const g = gatePassed; gatePassed = p => p === (w === 1 ? PL : PL2); coopRaceTick(.01); gatePassed = g; const e = $('win' + w); return { andere: !!$('win' + (3 - w)), y: e.offsetTop, b: e.offsetWidth, ende: e.offsetTop + e.offsetHeight }; }, w);
      ok('übereinander: Spieler ' + w + ' feiert in seinem Streifen', !c.andere && c.b === 1440 && (w === 1 ? c.ende < 405 : c.y > 405 && c.ende < 810), c); await pg.waitForTimeout(700); await bild('quer' + w);
      ok('Konfetti nur in seinem Streifen', await pg.evaluate(w => !!$('win-c') && !$('win-c').getContext('2d').getImageData(0, w === 1 ? 420 : 0, 1440, 390).data.some(v => v), w)); await weg();
    }
    await pg.evaluate(() => splitSet(false));
    // Rennmodus: gegen den Computer, dann zu zweit
    const cfg = m => `rmLaunch({ track: rmTracks()[0], mode: '${m}', ki: 0, hard: 1, p1: { car: 'taxi', lv: { motor: 0, fahrwerk: 0, panzer: 0 }, mate: 0 }, p2: ${m === 'duo' ? "{ car: 'pappe', lv: { motor: 0, fahrwerk: 0, panzer: 0 }, mate: 0 }" : 'null'} })`;
    const ki = await pg.evaluate(c => { eval(c); const R = G.rm; localStorage.setItem(RM_TIMES_KEY, JSON.stringify({ [R.cfg.track.id]: [{ n: 'x', car: 'taxi', t: 1, d: '' }] })); R.go = true; R.t = 50; R.pl[1].gi = R.gates.length; R.pl[1].done = 50; __s.length = 0; rmFinish(); return { h: $('rr-h').textContent, s: __s.slice(), k: WIN.P.length }; }, cfg('ki'));
    ok('Rennmodus gegen Computer', ki.h === 'Gewonnen!' && ki.s.includes('win') && ki.k > 0, ki); await pg.waitForTimeout(700); await bild('rennmodus');
    const ko = await pg.evaluate(c => { WIN.P = []; $('rmres').hidden = true; toTitle(); eval(c); const R = G.rm; R.go = true; R.opp.done = 40; R.pl[1].done = 50; WIN.P = []; __s.length = 0; rmFinish(); return { h: $('rr-h').textContent, s: __s.slice(), k: WIN.P.length }; }, cfg('ki'));
    ok('Rennmodus verloren: keine Feier', /gewinnt/.test(ko.h) && !ko.s.includes('win') && !ko.k, ko);
    const duo = await pg.evaluate(c => { $('rmres').hidden = true; toTitle(); eval(c); const R = G.rm; if (!R.pl[2]) return 'kein Spieler 2'; R.go = true; __s.length = 0; R.pl[2].done = 50; rmDone(R, 2); rmDone(R, 2); const n = __s.filter(k => k === 'win').length; R.pl[1].done = 60; rmDone(R, 1); return { a: document.querySelector('#rm-done2 .rd-h').textContent, b: document.querySelector('#rm-done1 .rd-h').textContent, n, m: __s.filter(k => k === 'win').length }; }, cfg('duo'));
    ok('Rennmodus zu zweit: nur der Erste gewinnt, Fanfare einmal', duo.a === 'Gewonnen!' && duo.b === 'Im Ziel' && duo.n === 1 && duo.m === 1, duo);
    const w = await pg.evaluate(async () => { const c = new OfflineAudioContext(1, 44100 * 4, 44100), nb = c.createBuffer(1, 88200, 44100), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const old = { ...AU }; Object.defineProperty(c, 'state', { value: 'running' }); AU.ctx = c; AU.noise = nb; AU.fx = c.createGain(); AU.fx.connect(c.destination); AU.rad = c.createGain(); sfx('win', 1); Object.assign(AU, old); let p = 0; for (const v of (await c.startRendering()).getChannelData(0)) p = Math.max(p, Math.abs(v)); return +p.toFixed(2); });
    ok('Fanfare übersteuert nicht', w < 1 && w > .2, w);
  }
  console.log(ART, bad ? 'FEHLER ' + bad : 'alles bestanden'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(ART, 'ABBRUCH', e.message); process.exit(1); });
