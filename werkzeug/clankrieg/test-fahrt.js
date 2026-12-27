// Die Entscheidungsfahrt mit zwei Browsern gegen eine lokale Wegwerf-Datenbank (siehe ../revierkampf/supabase-ersatz.js): vorlegen, verteidigen, abbrechen,
// Funkloch im Ziel, Aufräumen. node test-fahrt.js <Repo-Ordner> <Bilder-Ordner>   · Aufbau wie test-zwei-browser.js
// Gefahren wird von einem Testfahrer in schnellen Schritten; die Startzeit in der Datenbank wird dafür zurückgesetzt.
// node test-fahrt.js <Repo-Ordner> <Bilder-Ordner> runden   · fährt stattdessen alle 19 Runden einmal ab (nach Änderungen an der Karte)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], RUNDEN = process.argv[4] === 'runden', PORT = RUNDEN ? 8769 : 8768, THREE = '/tmp/mp/node_modules/three/build/three.min.js';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
}).listen(PORT);
let bad = 0; const ok = (w, c, x) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + w + (x !== undefined && (!c || RUNDEN) ? ' ' + JSON.stringify(x) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 82 });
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
window.efDrive = (p, gate) => { const R = EF.R; if (!R) return 'keine Fahrt'; if (R.bp !== p) { R.bp = p; R.bot = null; } let k = 0; while (EF.R === R && !R.over && R.gi < gate && k++ < 60 * 150) { if (G.mode !== 'play') return G.mode; if (!R.bot && R.go) R.bot = efBot(JSON.parse(p)); if (R.bot) R.bot(); simulate(1 / 60); } TCH.st = TCH.thr = 0; return R.over ? 'Ziel' : R.gi; };`;
const LANGSAM = JSON.stringify({ vc: 5, top: 13, br: 4 }), NORMAL = JSON.stringify({ vc: 6.5, top: 17, br: 5 }), SCHNELL = JSON.stringify({ vc: 9, top: 23, br: 7 });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), three = fs.readFileSync(THREE);
  const open = async (name, pin, vp) => {
    const pg = await (await b.newContext(Object.assign({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, vp || {}))).newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:' + PORT) || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => { bad++; console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
    await pg.goto('http://localhost:' + PORT + '/clans/index.html'); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(([n, p]) => { CLOUD.url = 'http://localhost:8790'; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = 900; P.g.owned.taxi = true; saveGame(false); clearTimeout(CL.t); }, [name, pin]);
    if (!RUNDEN) await pg.evaluate(async ([n, p]) => { await cloudCall('schnee_register', { p_name: n, p_pin: p }); }, [name, pin]);
    await pg.evaluate(BOT); return pg;
  };
  if (RUNDEN) {          // every lap once: all gates stand across the way, the way never runs backwards, nothing blocks it, and the length is the one the server knows
    const pg = await open('Runden', '0000'), W = JSON.parse(sql("select json_object_agg(e.ecke, json_build_array(s.laenge, s.vorgabe)) from ck_ecken e, lateral ck_fahrt_strecke(e.ecke) s"));
    const R = await pg.evaluate(async ([W, p]) => {
      cloudCall = async () => ({ err: 'test' }); startShift(true); await new Promise(f => setTimeout(f, 200)); window.requestAnimationFrame = () => 0; await new Promise(f => setTimeout(f, 200)); G.admin = false; G.rvk = true; RVK.st = { ich: 'x', spieler: [], clans: [], ecken: [], log: [], now: Date.now() / 1000 }; const out = {};
      for (const e of ECKEN) { e.sv = { e: e.id, w: 1 }; G.mode = 'play'; DLG = null; G.freeze = 0; let hits = 0; const c0 = crash; if (!efStart(e, { id: 0, f: { seite: 'a', zeit: W[e.id][1], ziel: W[e.id][1], heim: 0, n: 0, rest: 2, max: 3, bis: 9e9 } })) { out[e.id] = 'Aufbau'; continue; }
        crash = () => { hits++; }; const X = EF.R, r = efDrive(p, 99); crash = c0; out[e.id] = { r, t: Math.round(X.t * 10) / 10, m: Math.round(X.dist), soll: +W[e.id][0], vor: +W[e.id][1], hits, geist: X.split.every((q, i) => q != null && (!i || q > X.split[i - 1])) }; efStop(); }
      return out;
    }, [W, NORMAL]);
    for (const id in R) ok(id, R[id].r === 'Ziel' && Math.abs(R[id].m - R[id].soll) < 5 && R[id].t < R[id].vor && R[id].t > R[id].vor * .8 && !R[id].hits && R[id].geist, R[id]);
    ok('19 Runden', Object.keys(R).length === 19); await b.close(); console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); process.exit(bad ? 1 : 0);
  }

  sql("truncate ck_log, ck_fahrt_zeit, ck_fahrt_versuch; delete from ck_spieler; delete from ck_clans; update ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, kasse_at = null; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz','Paul')");
  // Moritz (Handy) hält die Gethsemanekirche, Paul (Laptop) greift an
  const A = await open('Moritz', '1234', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), B = await open('Paul', '4321');
  for (const [pg, n, p, c] of [[A, 'Moritz', '1234', 'SGB'], [B, 'Paul', '4321', 'Wölfe']]) await pg.evaluate(a => cloudCall('ck_gruenden', a), { p_name: n, p_pin: p, p_clan: c, p_car: 'taxi' });
  sql("update ck_spieler set naechte = 3; update ck_ecken set wem = 'Moritz', halt = 4, stufe = 2, seit = now() - interval '1 day' where ecke = 'gethse'");
  const ack = (pg, k) => pg.waitForFunction(k, null, { timeout: 30000 }), vor = () => sql("update ck_fahrt_versuch set at = at - interval '3 minutes' where t is null"), dlg = pg => pg.evaluate(() => $('dialog').hidden ? '' : $('dialog').innerText.replace(/\s+/g, ' '));
  const drive = async (pg, p) => { const r = await pg.evaluate(p => efDrive(p, EF.R.gates.length - 1), p); vor(); const f = await pg.evaluate(p => efDrive(p, 99), p); return r + '/' + f; };

  // Paul bringt das Revier zum Wackeln: das Angebot kommt von allein
  await B.bringToFront(); await B.evaluate(() => rvkPlay()); await ack(B, "G.mode === 'play' && G.rvk === true && G.t > 1"); await B.evaluate(() => { OPT.pro = false; const e = ECKEN.find(x => x.id === 'gethse'); G.stock = 5; G.money = 321; G.mate = 2; const s = spotNear(e.x + 30, e.y + 40); PL.x = s.x; PL.y = s.y; rvkHit(e, 6); });
  await ack(B, "G.mode === 'dialog' && DLG && DLG.tag === 'Entscheidungsfahrt'"); let t = await dlg(B);
  ok('Angebot an den Angreifer nach dem Wackeln', /Leg eine Zeit vor/.test(t) && t.includes('Bisher: 1:12,0') && t.includes('Versuch 1 von 3') && t.includes('gehört das Revier dir') && t.includes('Der Clan SGB muss sie bis'), t); await shot(B, 'ef-1-angebot');
  const p0 = await B.evaluate(() => [Math.round(PL.x), Math.round(PL.y), G.money, G.stock, G.mate, P.g.cur]);
  await B.evaluate(() => choose(0)); await ack(B, 'EF.on && EF.R && EF.R.t === 0');
  ok('Leihauto für alle gleich, eigenes Auto bleibt im Spielstand', await B.evaluate(() => GAR.cur === 'hatch' && P.g.cur === 'taxi' && !P.g.owned.hatch && G.cs.vmax === CARS.hatch.vmax && G.mate === 0));
  await B.waitForTimeout(900); await shot(B, 'ef-2-start');
  ok('nur das Tor steht, die Straße ist leer', await B.evaluate(() => MK.filter(m => m.g.visible).length === 1 && !TRAF.some(t => t.on) && !COPS.some(c => c.on) && TRAINS.filter(x => x.kind === 'tram').every(x => x.hid)));
  ok('Vorgabe fährt als Geist mit', await B.evaluate(() => EF.R.ghost.name === 'Vorgabe' && EF.R.split.every(x => x > 0) && Math.abs(EF.R.ghost.path.length * .1 - 72) < 1));
  ok('Schild, Alarm und Nebensachen sind weg, kein Tipp platzt dazwischen', await B.evaluate(async () => { P.seen.tvip = 0; tipOnce('vip'); await new Promise(f => setTimeout(f, 700)); const r = getComputedStyle($('sign')).display === 'none' && G.mode === 'play' && IQ.length === 1; IQ.length = 0; return r; }));
  const c0 = await B.evaluate(() => G.clock); await B.evaluate(p => efDrive(p, 1), NORMAL); await B.waitForTimeout(500); await shot(B, 'ef-3-unterwegs');
  ok('die Nacht steht solange', await B.evaluate(c => G.clock === c && Math.abs(G.dmg) < .01, c0));
  ok('Paul im Ziel', await drive(B, NORMAL) === '3/Ziel' || await B.evaluate(() => EF.R.over)); await ack(B, "G.mode === 'dialog'"); t = await dlg(B); await shot(B, 'ef-4-vorgelegt');
  ok('Zeit steht', /Vorgelegt: 1:0\d,\d/i.test(t) && t.includes('noch 2 Versuche') && sql("select name || ' ' || (t between 60 and 72) from ck_fahrt_zeit") === 'Paul true', t);
  await B.evaluate(() => choose(0)); await B.waitForTimeout(300);
  ok('danach ist alles wie vorher', await B.evaluate(p => !EF.on && !G.rm && GAR === P.g && GAR.cur === p[5] && Math.abs(PL.x - p[0]) < 3 && Math.abs(PL.y - p[1]) < 3 && G.money === p[2] && G.stock === p[3] && G.mate === p[4] && !document.body.classList.contains('rmode') && !document.body.classList.contains('efmode') && $('task').hidden && G.trT < 5, p0), await B.evaluate(() => [PL.x, PL.y, G.money, G.stock, G.mate, G.trT]).then(x => [x, p0]));
  ok('Säule zum Nachlegen steht noch', await B.evaluate(() => MK.filter(m => m.type === 'fight' && m.ref.ef && !m.off).length === 1 && mkLabel(Object.values(EF.mk)[0]).includes('Zeit vorlegen')));

  // Moritz sieht es im Menü und fährt von dort direkt los
  await A.bringToFront(); await A.evaluate(() => rvkMenu()); await ack(A, "document.querySelector('#rvk .ef-row button')"); t = await A.evaluate(() => document.querySelector('#rvk .ef-row').innerText.replace(/\s+/g, ' ')); const ziel = await A.evaluate(() => EF.f.gethse.ziel - EF.f.gethse.zeit);
  ok('Menü: was zu schlagen ist, mit Knopf', /Gethsemanekirche wackelt/.test(t) && /Zu schlagen: 1:\d\d,\d von Paul/.test(t) && t.includes('noch 3 Versuche') && t.includes('Verteidigen'), t); ok('Heimvorteil Stufe 2: 1,5 Sekunden', Math.abs(ziel - 1.5) < .001, ziel);
  ok('Menü: keine doppelte Zeile', await A.evaluate(() => (document.getElementById('rvk-body').innerText.match(/Gethsemanekirche wackelt/g) || []).length === 1)); await shot(A, 'ef-5-menue-handy');
  await A.evaluate(() => document.querySelector('#rvk .ef-row button').click()); await ack(A, 'EF.on && EF.R && EF.R.t === 0');
  ok('gegen Pauls Geisterwagen', await A.evaluate(() => EF.R.ghost.name === 'Paul' && EF.R.i.weg.length > 500)); await A.evaluate(p => efDrive(p, 1), LANGSAM); await A.waitForTimeout(400); await shot(A, 'ef-6-handy-unterwegs');
  // Pause: abbrechen wird erst gefragt, die Uhr steht
  await A.evaluate(() => setPause(true)); ok('Pause: Knopf Fahrt abbrechen', await A.evaluate(() => !$('p-end').hidden && $('p-end').textContent === 'Fahrt abbrechen')); await A.evaluate(() => $('p-end').click()); await ack(A, "G.mode === 'dialog'"); const r0 = await A.evaluate(() => EF.R.t); await A.waitForTimeout(500);
  ok('Nachfrage, Uhr steht', (await dlg(A)).includes('Der Versuch ist dann weg. Du hast danach noch 2 Versuche.') && await A.evaluate(t => EF.R.t === t, r0)); await A.evaluate(() => choose(0));
  await drive(A, LANGSAM); await ack(A, "G.mode === 'dialog'"); t = await dlg(A); await shot(A, 'ef-7-zu-langsam');
  ok('zu langsam: Abstand und Rest', /\d+,\d s zu langsam/i.test(t) && t.includes('Du hast noch 2 Versuche') && t.includes('Nochmal fahren'), t); ok('Revier wackelt weiter', sql("select halt || ' ' || (wackelt is not null) from ck_ecken where ecke = 'gethse'") === '0 true');
  // nochmal, diesmal schnell, und im Ziel ist das Netz weg
  await A.evaluate(() => choose(0)); await ack(A, 'EF.on && EF.R && EF.R.t === 0 && !EF.R.over'); await A.evaluate(p => efDrive(p, EF.R.gates.length - 1), SCHNELL); vor(); await A.evaluate(() => { window.__u = CLOUD.url; CLOUD.url = 'http://localhost:8791'; }); await A.evaluate(p => efDrive(p, 99), SCHNELL);
  await ack(A, "$('task-s').textContent.includes('Keine Verbindung')"); ok('Funkloch im Ziel: es wird weiter versucht', await A.evaluate(() => EF.on && EF.R.over)); await A.evaluate(() => { CLOUD.url = window.__u; }); await ack(A, "G.mode === 'dialog'"); t = await dlg(A); await shot(A, 'ef-8-gehalten');
  ok('gehalten', /Gehalten!/i.test(t) && t.includes('steht wieder bei 50 %') && sql("select wem || ' ' || halt || ' ' || (wackelt is null) from ck_ecken where ecke = 'gethse'") === 'Moritz 50 true', t);
  await A.evaluate(() => choose(0)); await A.waitForTimeout(300); ok('Moritz fährt die Nacht im eigenen Auto weiter', await A.evaluate(() => G.mode === 'play' && !EF.on && GAR.cur === 'taxi' && G.stats.def === 1 && !Object.keys(EF.mk).length));
  await B.bringToFront(); await B.evaluate(() => { RVK.t = 0; }); await B.waitForFunction("!ECKEN.find(x => x.id === 'gethse').sv.w && !Object.keys(EF.mk).length", null, { timeout: 15000 }); ok('bei Paul ist die Säule weg, er hat Bescheid', await B.evaluate(() => SMSLOG.some(m => m.from === 'Moritz' && m.text.includes('bleibt bei uns'))));

  // zweiter Kampf, Moritz ist schon in der Nacht: Nachricht, Säule, Fenster, abbrechen, und mitten in der Fahrt ins Menü
  sql("update ck_ecken set halt = 0, wackelt = now(), angreifer = 'Paul', stufe = 1 where ecke = 'gethse'"); await A.bringToFront(); await A.evaluate(() => { RVK.t = 0; }); await ack(A, 'Object.keys(EF.mk).length === 1');
  ok('in der Nacht: Nachricht und Säule an der Startlinie', await A.evaluate(() => { const m = EF.mk.gethse, k = EF_KURS.gethse[0]; return SMSLOG[0].from === 'Paul' && SMSLOG[0].text.includes('1:12,0') && hyp(m.x - k[0], m.y - k[1]) < 12 && G.gpsPick === m; }));
  await A.evaluate(() => { const m = EF.mk.gethse; PL.x = m.x; PL.y = m.y; PL.vx = PL.vy = 0; G.heat = 0; }); await ack(A, "G.useCtx === 'Entscheidungsfahrt'"); await A.waitForTimeout(400); await shot(A, 'ef-9-saeule');
  await A.evaluate(() => { G.heat = 1; openMarker(EF.mk.gethse); }); ok('mit Polizei am Hals geht es nicht los', await A.evaluate(() => !DLG && !EF.on)); await A.evaluate(() => { G.heat = 0; openMarker(EF.mk.gethse); }); await A.waitForTimeout(200); await shot(A, 'ef-10-fenster-verteidigen');
  ok('Fenster für den Verteidiger', (await dlg(A)).includes('Paul will euer Revier. Fahr die Runde schneller als die Vorgabe, dann bleibt es bei euch.'), await dlg(A)); await A.evaluate(() => choose(0)); await ack(A, 'EF.on && EF.R');
  await A.evaluate(() => efQuit()); await A.evaluate(() => choose(1)); ok('abgebrochen: Versuch weg, alles zurück', await A.evaluate(() => !EF.on && !G.rm && GAR.cur === 'taxi' && EF.f.gethse.rest === 2));
  await A.evaluate(() => efGo(ECKEN.find(x => x.id === 'gethse'))); await ack(A, 'EF.on && EF.R'); await A.evaluate(p => efDrive(p, 1), NORMAL); const m0 = await A.evaluate(() => P.money); await A.evaluate(() => toTitle());
  ok('mitten in der Fahrt ins Menü: nichts bleibt hängen', await A.evaluate(() => !EF.on && !EF.R && !G.rm && G.mode === 'title' && !document.body.classList.contains('rmode') && !MK.some(m => m.type === 'fight' || m.type === 'gate' || m.type === 'fin')));
  await A.evaluate(() => rvkPlay()); await ack(A, "G.mode === 'play' && G.rvk === true"); ok('nächste Nacht im eigenen Auto, Geld unverändert', await A.evaluate(m => GAR.cur === 'taxi' && !P.g.owned.hatch && Math.abs(G.money - m) < 1, m0), [await A.evaluate(() => G.money), m0]);
  await ack(A, 'Object.keys(EF.mk).length === 1'); ok('letzter Versuch steht noch da', await A.evaluate(() => EF.f.gethse.rest === 1));
  await b.close(); console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message); process.exit(1); });
