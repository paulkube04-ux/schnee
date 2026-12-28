// Die Rekordstrecken mit zwei Browsern gegen eine lokale Wegwerf-Datenbank (siehe ../revierkampf/supabase-ersatz.js): Rekord fahren, um den Topf setzen,
// verlieren, gewinnen, abbrechen. Fährt nebenbei beide Strecken ganz ab. node test-rekord.js <Repo-Ordner> <Bilder-Ordner>   · Aufbau wie test-fahrt.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], PORT = 8765, THREE = '/tmp/mp/node_modules/three/build/three.min.js';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
const { BOT, LANGSAM, MITTEL, SCHNELL } = require(path.join(ROOT, 'werkzeug/clankrieg/test-fahrer.js'));
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
}).listen(PORT);
let bad = 0; const ok = (w, c, x) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + w + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 82 });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), three = fs.readFileSync(THREE);
  const open = async (name, pin, vp) => {
    const pg = await (await b.newContext(Object.assign({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, vp || {}))).newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:' + PORT) || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => { bad++; console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
    await pg.goto('http://localhost:' + PORT + '/clans/index.html'); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(async ([n, p]) => { CLOUD.url = 'http://localhost:8790'; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = 900; P.g.owned.taxi = true; saveGame(false); clearTimeout(CL.t); await cloudCall('schnee_register', { p_name: n, p_pin: p }); }, [name, pin]);
    await pg.evaluate(BOT); return pg;
  };
  sql("truncate ck_log, ck_rekord_lauf, ck_rekord_topf; delete from ck_spieler; delete from ck_clans; update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz','Paul')");
  const A = await open('Moritz', '1234', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), B = await open('Paul', '4321');
  for (const [pg, n, p, c] of [[A, 'Moritz', '1234', 'SGB'], [B, 'Paul', '4321', 'Wölfe']]) await pg.evaluate(a => cloudCall('ck_gruenden', a), { p_name: n, p_pin: p, p_clan: c, p_car: 'taxi' });
  const ack = (pg, k) => pg.waitForFunction(k, null, { timeout: 30000 }), vor = () => sql("update ck_rekord_lauf set at = at - interval '5 minutes' where t is null"), dlg = pg => pg.evaluate(() => $('dialog').hidden ? '' : $('dialog').innerText.replace(/\s+/g, ' '));
  const drive = async (pg, p) => { await pg.evaluate(p => efDrive(p, EF.R.gates.length - 1), p); vor(); const r = await pg.evaluate(p => efDrive(p, 99), p); await ack(pg, "G.mode === 'dialog' && !DLG.t0"); return r; };

  // Tore und Längen: Spiel und Server müssen dasselbe wissen
  const W = JSON.parse(sql("select json_object_agg(id, json_build_array(laenge, vorgabe, tore)) from ck_rekord_strecken()")), K = await B.evaluate(() => RK_KURS);
  ok('Tore stehen im Spiel wie im SQL', Object.keys(W).sort().join() === Object.keys(K).sort().join() && Object.keys(W).every(s => JSON.stringify(W[s][2]) === JSON.stringify(K[s].slice(1).concat([K[s][0]]))));

  // Paul in der Nacht: zwei Säulen, Fenster, ohne Einsatz los
  await B.bringToFront(); await B.evaluate(() => rvkPlay()); await ack(B, "G.mode === 'play' && G.rvk === true && Object.keys(RK.mk).length === 2");
  ok('zwei Säulen in der Stadt, auch auf der Karte beschriftet', await B.evaluate(() => MK.filter(m => m.type === 'rekord').length === 2 && mkLabel(RK.mk.kast) === 'Rekordstrecke: Kastanienrunde' && useName(RK.mk.kast) === 'Rekordstrecke'));
  await B.evaluate(() => { OPT.pro = false; const m = RK.mk.kast; PL.x = m.x; PL.y = m.y; PL.vx = PL.vy = 0; G.money = 321; }); await ack(B, "G.useCtx === 'Rekordstrecke'"); await B.waitForTimeout(400); await shot(B, 'rk-1-saeule');
  await B.evaluate(() => openMarker(RK.mk.kast)); let t = await dlg(B); await shot(B, 'rk-2-fenster');
  ok('Fenster: Vorgabe, Topf, Einsatz oder nicht', t.includes('noch hält keiner den Rekord') && t.includes('Im Topf liegen 100 €') && t.includes('Rekord: 1:08,0') && t.includes('50 € setzen') && t.includes('Rekord = 150 € für dich') && t.includes('Ohne Einsatz fahren'), t);
  await B.evaluate(() => choose(1)); await ack(B, 'EF.on && EF.R && EF.R.t === 0');
  ok('Leihauto, leere Straße, Geist der Vorgabe', await B.evaluate(() => GAR.cur === 'hatch' && P.g.cur === 'taxi' && EF.R.ghost.name === 'Vorgabe' && !TRAF.some(q => q.on) && MK.filter(m => m.g.visible).length === 1 && $('task-t').textContent !== ''));
  await drive(B, MITTEL); t = await dlg(B); await shot(B, 'rk-3-rekord'); const zeit = +sql("select t from ck_rekord_lauf where rekord");
  ok('Rekord ohne Einsatz: der Topf bleibt liegen', /Neuer Rekord!/i.test(t) && t.includes('Du hattest nichts gesetzt, die 100 € im Topf bleiben liegen.') && t.includes('Ab jetzt fahren alle gegen deinen Geisterwagen.') && Math.abs(zeit - W.kast[1] / 1.08) < 2, [t, zeit]);
  ok('auf den eigenen Rekord setzt keiner', !t.includes('setzen') && t.includes('Rekord verbessern')); await B.evaluate(() => choose(DLG.opts.length - 1)); await B.waitForTimeout(300);
  ok('danach ist alles wie vorher', await B.evaluate(() => !EF.on && !G.rm && GAR.cur === 'taxi' && G.money === 321 && G.mode === 'play' && !document.body.classList.contains('efmode') && MK.filter(m => m.type === 'rekord' && m.g.visible).length === 2));

  // Moritz am Handy: im Menü sieht er Pauls Zeit, fährt von dort hin und setzt 50 €
  await A.bringToFront(); await A.evaluate(() => rvkMenu()); await ack(A, "[...document.querySelectorAll('#rvk .rvk-row')].some(r => /Kastanienrunde/.test(r.textContent))");
  t = await A.evaluate(() => [...document.querySelectorAll('#rvk .rvk-row')].filter(r => /Kastanienrunde|Alleenring/.test(r.textContent)).map(r => r.innerText.replace(/\s+/g, ' ')));
  ok('Menü: beide Strecken mit Rekord und Topf', t.length === 2 && /Kastanienrunde · 1:0\d,\d von Paul/.test(t[0]) && t[0].includes('100 € im Topf') && /Alleenring · 1:55,0 Vorgabe/.test(t[1]), t);
  ok('Menü: Neuigkeit', (await A.evaluate(() => $('rvk-body').innerText)).includes('Paul fährt Rekord auf der Kastanienrunde')); await A.evaluate(() => { const r = [...document.querySelectorAll('#rvk .lab')].find(x => /Rekordstrecken/i.test(x.textContent)); r.scrollIntoView(); }); await A.waitForTimeout(200); await shot(A, 'rk-4-menue-handy');
  await A.evaluate(() => [...document.querySelectorAll('#rvk .rvk-row')].find(r => /Kastanienrunde/.test(r.textContent)).querySelector('button').click()); await ack(A, "G.mode === 'dialog' && DLG.title === 'Kastanienrunde'"); await A.evaluate(() => { G.money = 200; }); await A.waitForTimeout(300); await shot(A, 'rk-5-fenster-handy');
  t = await dlg(A); ok('Fenster gleich nach dem Start', t.includes('Fahr gegen den Geisterwagen von Paul') && t.includes('von Paul, gilt bis'), t);
  ok('Fenster passt aufs Handy', await A.evaluate(() => { const r = $('dialog').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && $('dialog').scrollHeight <= $('dialog').clientHeight + 2; }), await A.evaluate(() => [$('dialog').getBoundingClientRect().top, $('dialog').scrollHeight, $('dialog').clientHeight]));
  await A.evaluate(() => choose(0)); await ack(A, 'EF.on && EF.R && EF.R.t === 0'); ok('50 € sind weg und stehen auch so im Spielstand', await A.evaluate(() => G.money === 150 && P.money === 150) && sql("select stand from ck_rekord_topf where strecke = 'kast'") === '50');
  ok('Pauls Geisterwagen fährt mit', await A.evaluate(() => EF.R.ghost.name === 'Paul' && EF.R.i.weg.length > 500)); await A.evaluate(p => efDrive(p, 2), LANGSAM); await A.waitForTimeout(500); await shot(A, 'rk-6-handy-unterwegs');
  await drive(A, LANGSAM); t = await dlg(A); await shot(A, 'rk-7-zu-langsam'); ok('zu langsam: Einsatz liegt im Topf', /zu langsam/i.test(t) && t.includes('Aber deine neue Bestzeit.') && t.includes('Deine 50 € liegen jetzt im Topf.') && t.includes('Nochmal, 50 € setzen') && t.includes('Rekord = 200 € für dich'), t);
  await A.evaluate(() => choose(0)); await ack(A, 'EF.on && EF.R && EF.R.t === 0 && !EF.R.over'); ok('nochmal um Geld', await A.evaluate(() => G.money === 100));
  await drive(A, SCHNELL); t = await dlg(A); await shot(A, 'rk-8-topf'); ok('gewonnen: der ganze Topf, sofort im Spielstand', /Neuer Rekord!|Beste Zeit aller Zeiten!/i.test(t) && t.includes('Der ganze Topf gehört dir: 200 €.') && await A.evaluate(() => G.money === 300 && P.money === 300), [t, await A.evaluate(() => [G.money, P.money])]);
  await A.evaluate(() => choose(DLG.opts.length - 1)); await A.waitForTimeout(300); ok('Moritz fährt im eigenen Auto weiter, mit dem Gewinn', await A.evaluate(() => !EF.on && GAR.cur === 'taxi' && G.money === 300));

  // Paul erfährt es; der Alleenring, Abbrechen kostet den Einsatz, von vorn geht ohne
  await B.bringToFront(); await B.evaluate(() => { RVK.t = 0; }); await ack(B, "SMSLOG.some(m => m.from === 'Moritz' && m.text.includes('Dein Rekord ist Geschichte'))"); ok('Paul bekommt Bescheid', true);
  await B.evaluate(() => { G.heat = 0; rkOffer('allee'); choose(0); }); await ack(B, 'EF.on && EF.R && EF.R.t === 0'); await B.evaluate(p => efDrive(p, 2), MITTEL); await B.waitForTimeout(400); await shot(B, 'rk-9-alleenring');
  await B.evaluate(() => efQuit()); t = await dlg(B); ok('Abbrechen sagt vorher, was es kostet', t.includes('Deine 50 € bleiben dann im Topf.'), t); await B.evaluate(() => choose(1)); await ack(B, 'EF.on && EF.R && EF.R.t === 0 && !EF.R.over && EF.R.x.e === 0');
  await drive(B, MITTEL); t = await dlg(B); ok('Alleenring ganz gefahren', /Neuer Rekord!/i.test(t) && t.includes('150 € im Topf bleiben liegen'), t); ok('Länge und Vorgabe passen', await B.evaluate(w => Math.abs(EF.R.dist - w[0]) < 5 && EF.R.t < w[1] && EF.R.t > w[1] * .85, W.allee), await B.evaluate(() => [EF.R.dist, EF.R.t]));
  await B.evaluate(() => choose(DLG.opts.length - 1)); await B.evaluate(() => { G.money = 20; RK.t = 0; }); await B.waitForTimeout(600); await B.evaluate(() => rkOffer('kast')); t = await dlg(B); ok('ohne Geld kein Einsatz, aber fahren geht', t.includes('so viel hast du nicht dabei') && await B.evaluate(() => DLG.opts[0].dis === true && !DLG.opts[1].dis), t); await B.evaluate(() => choose(2));
  await B.evaluate(() => toTitle()); ok('im Menü bleibt nichts hängen', await B.evaluate(() => !EF.on && !MK.some(m => m.type === 'rekord') && !Object.keys(RK.mk).length));
  await b.close(); console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message); process.exit(1); });
