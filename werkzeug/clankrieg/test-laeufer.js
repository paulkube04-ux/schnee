// Clankrieg, Läufer und Bunker: zwei Browser gegen eine eigene Wegwerf-Datenbank, damit der große Test daneben laufen kann.
// node test-laeufer.js <Repo-Ordner> <Bilder-Ordner>   · Datenbank "lauf" auf /tmp/pg:5544, supabase-ersatz.js dafür auf 8791
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js', DB = process.env.CK_DB || 'lauf', SHIM = 'http://localhost:' + (process.env.CK_SHIM || 8791), PORT = 8771;
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d ' + DB + ' -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : p.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(d); });
}).listen(PORT);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 85 });
(async () => {
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, ruhe_at = null, fang = 0, aus = '{}'::jsonb, bunker_at = null; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz','Paul'); select schnee_register('Moritz','1234'); select schnee_register('Paul','4321');");
  sql("select ck_gruenden('Moritz','1234','SGB','taxi'); select ck_gruenden('Paul','4321','Wedding','benz'); update ck_spieler set naechte = 3; update ck_ecken set wem = 'Moritz', stufe = 3, seit = now() - interval '6 hours', ruhe_at = now() where ecke = 'gethse'");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync(THREE);
  const open = async (name, pin, money) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:' + PORT) || u.startsWith(SHIM)) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => { bad++; console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
    await pg.goto('http://localhost:' + PORT + '/clans/index.html');
    await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(([n, p, m, u]) => { CLOUD.url = u; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = m; P.g.owned.taxi = true; P.g.owned.benz = true; P.g.cur = n === 'Paul' ? 'benz' : 'taxi'; saveGame(false); clearTimeout(CL.t); renderTitle(); setInterval(() => { if (RVK.sendT > 0) RVK.sendT = 0; }, 700); }, [name, pin, money, SHIM]);
    await pg.evaluate(() => $('t-rvk').click()); await pg.waitForFunction('RVK.st !== null && !!rvkMyClan()', null, { timeout: 20000 });
    await pg.evaluate(() => rvkPlay()); await pg.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 40000 }); await pg.waitForTimeout(1500);
    return pg;
  };
  const A = await open('Moritz', '1234', 900), B = await open('Paul', '4321', 600); global.PAGES = [A, B];
  await A.waitForFunction('NET.peers.size === 1', null, { timeout: 30000 }); await B.waitForFunction('NET.peers.size === 1', null, { timeout: 30000 });

  // Paul sieht in Moritz' Revier keine Standfigur mehr, sondern dessen drei Läufer, und statt der Säule einen Bunker
  await B.bringToFront();
  const s1 = await B.evaluate(() => { const L = RVK.lauf.gethse, p = RVK.posts.gethse; return { n: L ? L.list.length : 0, foe: L && L.foe, steh: G.rev.runners.filter(x => x.r.id === 'gethse').length, bande: G.rev.runners.filter(x => x.r.id === 'wasser').length, bunker: p && p.mk ? p.mk.type : '', sicht: L ? L.list.filter(r => r.fig.g.visible).length : -1, mk: L ? L.list.filter(r => r.mk).length : -1, wache: rvkGuards(revById('gethse')) }; });
  ok('fremdes Revier: drei Läufer statt der Standfigur, die Säule ist der Bunker, Bandenreviere wie immer', s1.n === 3 && s1.foe === true && s1.steh === 0 && s1.bande >= 1 && s1.bunker === 'bunker' && s1.wache === 3, s1);
  await B.evaluate(() => { const e = revById('gethse'); let far = null; for (let k = 0; k < 400 && !far; k++) { const s = randomSpot(); if (RVK.lauf.gethse.list.every(r => hyp(s.x - r.x, s.y - r.y) > 320)) far = s; } PL.x = far.x; PL.y = far.y; PL.vx = PL.vy = 0; }); await B.waitForTimeout(700);
  ok('von weitem sieht man die fremden Läufer nicht', await B.evaluate(() => RVK.lauf.gethse.list.every(r => !r.fig.g.visible && !r.mk)));
  const near = async i => { await B.evaluate(k => { const r = RVK.lauf.gethse.list[k]; rvkLaufAt(r, rvkNow()); const s = spotNear(r.x, r.y); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; }, i); await B.waitForFunction(k => { const r = RVK.lauf.gethse.list[k]; return !!r.mk && hyp(r.mk.x - r.x, r.mk.y - r.y) < .5; }, i, { timeout: 8000 }).catch(() => { }); };
  await near(0);
  const s2 = await B.evaluate(() => { const r = RVK.lauf.gethse.list[0]; return { sicht: r.fig.g.visible, mk: !!r.mk, typ: r.mk && r.mk.type, bei: r.mk ? +hyp(r.mk.x - r.x, r.mk.y - r.y).toFixed(2) : -1, d: Math.round(hyp(r.x - PL.x, r.y - PL.y)), karte: MK.filter(m => m.type === 'runner' && m.ref.lauf).length }; });
  ok('aus der Nähe: Läufer in Clanfarbe, die Säule zum Abziehen läuft mit ihm mit', s2.sicht && s2.mk && s2.typ === 'runner' && s2.bei < .5, s2);
  await B.waitForTimeout(800); await shot(B, 'lauf-1-fremder-laeufer');
  const m0 = await B.evaluate(() => { openMarker(RVK.lauf.gethse.list[0].mk); return { tag: DLG && DLG.tag, opt: DLG && DLG.opts[0].sub, warn: DLG && DLG.warn ? DLG.warn.join(' | ') : '', cash: RVK.lauf.gethse.list[0].cash, loot: RVK.lauf.gethse.list[0].loot, m: G.money, st: G.stock }; });
  ok('Fenster: Läufer von Moritz, zwei andere jagen dann, er fällt 5 Minuten aus', m0.tag === 'Läufer von Moritz' && /2 Läufer jagen dich dann/.test(m0.warn) && /5 Minuten/.test(m0.warn) && m0.opt.includes(String(m0.cash)), m0);
  await shot(B, 'lauf-2-abziehen');
  await B.evaluate(() => choose(0));
  await B.waitForFunction("(() => { const k = revById('gethse').sv; return !!(k.x && +k.x[0] > rvkNow()) && k.h === 95; })()", null, { timeout: 30000 });
  const s3 = await B.evaluate(m => { const r = RVK.lauf.gethse.list[0], C = G.rev.chase; return { plus: Math.round(G.money - m.m), ware: G.stock - m.st, weg: !r.fig.g.visible && !r.mk, jagd: C ? C.cars.length : 0, wache: rvkGuards(revById('gethse')), tempo: C ? C.cars.map(c => c.up) : [] }; }, m0);
  ok('abgezogen: Geld und Päckchen sind da, der Läufer ist weg, zwei jagen Paul, das Revier verliert 5', s3.plus === m0.cash && s3.ware === Math.min(m0.loot, 6 - m0.st) && s3.weg && s3.jagd === 2 && s3.wache === 2 && sql("select halt || ' ' || (aus ? '0') from ck_ecken where ecke = 'gethse'") === '95 true', s3);
  // beim Boss: Alarm, auf der Karte fehlt ein Punkt, am Posten steht es
  await A.bringToFront(); await A.evaluate(() => { RVK.t = 0; }); await A.waitForFunction("(() => { const k = revById('gethse').sv; return !!(k.x && +k.x[0] > rvkNow()); })()", null, { timeout: 20000 });
  const a1 = await A.evaluate(() => { let dots = 0; rvkLaufMini({ beginPath() { }, arc() { dots++; }, fill() { }, stroke() { } }, (x, y) => [x, y]); const e = revById('gethse'); rvkPost(e); const o = { dots, sicht: RVK.lauf.gethse.list.map(r => r.fig.g.visible), warn: DLG && DLG.warn ? DLG.warn[0] : '', alarm: !!RVK.watch || !$('rvk-alarm').hidden }; if (DLG) closeDialog(); return o; });
  ok('beim Boss: Alarm, nur noch zwei Punkte auf der Karte, am Posten steht, dass einer ausfällt', a1.dots === 2 && a1.sicht[0] === false && a1.sicht[1] === true && /Ein Läufer fällt gerade aus/.test(a1.warn) && a1.alarm, a1);
  // die anderen zwei auch: beim letzten jagt keiner mehr
  await B.bringToFront(); await B.evaluate(() => { if (G.rev.chase) abzEnd(false); if (DLG) closeDialog(); });
  for (const i of [1, 2]) {
    await near(i); await B.evaluate(k => { if (G.rev.chase) abzEnd(false); if (DLG) closeDialog(); const r = RVK.lauf.gethse.list[k]; G.stock = 0; openMarker(r.mk); window.__w = DLG && DLG.warn ? DLG.warn[0] : ''; const R = Math.random; Math.random = () => 0; choose(0); Math.random = R; window.__c = G.rev.chase ? G.rev.chase.cars.length : 0; }, i);          // counted right away: on a slow machine the hunt can be over before the server has answered
    await B.waitForFunction(k => { const s = revById('gethse').sv; return !!(s.x && +s.x[k] > rvkNow()); }, i, { timeout: 30000 });
    if (i === 1) { ok('zweiter Läufer: nur noch einer jagt', await B.evaluate(() => window.__c === 1 && /Ein Läufer jagt dich dann/.test(window.__w)), await B.evaluate(() => [window.__w, window.__c])); }
  }
  const s4 = await B.evaluate(() => { const R = Math.random, o = { jagd: window.__c, w: window.__w, wache: rvkGuards(revById('gethse')) }; Math.random = () => .99; o.nie = rvkHelp(0); Math.random = () => 0; o.doch = rvkHelp(0); o.zwei = rvkHelp(2); Math.random = R; if (G.rev.chase) abzEnd(false); return o; });
  ok('dritter Läufer: sonst passt keiner auf, er ruft Hilfe und einer jagt (Regel lauf_hilfe, nicht jedes Mal)', s4.jagd === 1 && /Kann sein, dass er Hilfe ruft/.test(s4.w) && s4.wache === 0 && s4.nie === 0 && s4.doch === 1 && s4.zwei === 2 && sql("select halt from ck_ecken where ecke = 'gethse'") === '85', s4);

  // der Bunker: ein Viertel der Kasse, alle drei jagen (auch die abgezogenen), danach leer
  await B.evaluate(() => { const p = RVK.posts.gethse.mk; PL.x = p.x; PL.y = p.y; PL.vx = PL.vy = 0; }); await B.waitForTimeout(600);
  const b0 = await B.evaluate(() => { openMarker(RVK.posts.gethse.mk); return { tag: DLG && DLG.tag, sub: DLG && DLG.opts[0].sub, dis: DLG && DLG.opts[0].dis, meta: DLG && DLG.meta, warn: DLG && DLG.warn ? DLG.warn[0] : '', m: G.money, ka: rvkKasse(revById('gethse').sv) }; });
  ok('Bunker: Fenster zeigt die Kasse (6 h mal 40 € = 240 €) und ein Viertel davon', b0.tag === 'Bunker' && b0.ka >= 240 && b0.ka <= 243 && /\+60/.test(b0.sub) && !b0.dis && /24\d/.test(b0.meta) && /Alle 3 Läufer/.test(b0.warn), b0);
  await shot(B, 'lauf-3-bunker');
  await B.evaluate(() => choose(0)); await B.waitForFunction("G.money === " + (b0.m + 60) + " && !!G.rev.chase", null, { timeout: 20000 });
  const b1 = await B.evaluate(() => ({ jagd: G.rev.chase.cars.length, halt: P.rvh.gethse, b: revById('gethse').sv.b > 0 }));
  ok('Bunker ausgeräumt: +60 €, alle drei jagen, das Revier verliert 10', b1.jagd === 3 && b1.halt === 75 && b1.b && sql("select halt || ' ' || (bunker_at is not null) from ck_ecken where ecke = 'gethse'") === '75 true' && sql("select wert from ck_log where art = 'bunker'") === '60', b1);
  await B.waitForTimeout(900); await shot(B, 'lauf-4-bunker-jagd');
  const b2 = await B.evaluate(() => { abzEnd(false); if (DLG) closeDialog(); openMarker(RVK.posts.gethse.mk); const o = { dis: DLG && DLG.opts[0].dis, sub: DLG && DLG.opts[0].sub }; if (DLG) closeDialog(); return o; });
  ok('Bunker danach: leer geräumt, wieder in 20 Minuten', b2.dis === true && /Wieder in (19|20) Min/.test(b2.sub), b2);
  await A.bringToFront(); await A.evaluate(() => { RVK.t = 0; }); await A.waitForFunction("revById('gethse').sv.h === 75", null, { timeout: 20000 }); await A.waitForTimeout(2500);
  const a2 = await A.evaluate(() => { const e = revById('gethse'); rvkPost(e); const o = { sub: DLG ? DLG.opts[0].sub : '', sms: [...document.querySelectorAll('#phone .sms, #sms .sms, .sms')].map(x => x.textContent).join(' | ').slice(-400) }; if (DLG) closeDialog(); return o; });
  ok('beim Boss: drei Viertel sind noch in der Kasse', /\+18[0-4]/.test(a2.sub), a2);
  await A.evaluate(() => { toggleMap(); }); await A.waitForTimeout(1200); await shot(A, 'lauf-5-karte-boss'); await A.evaluate(() => { toggleMap(); });
  console.log(bad ? 'FEHLER: ' + bad : 'ALLES BESTANDEN'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message.split('\n')[0]); process.exit(2); });
