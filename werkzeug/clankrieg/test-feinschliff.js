// Feinschliff am Clankrieg: Verbindung, zweites Gerät, neue Version, Clan-Menü, Namensschild. Vier Browser gegen eine lokale Wegwerf-Datenbank
// (siehe ../revierkampf/supabase-ersatz.js). node test-feinschliff.js <Repo-Ordner> <Bilder-Ordner>   · Aufbau wie test-zwei-browser.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], THREE = '/tmp/mp/node_modules/three/build/three.min.js';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
}).listen(8767);
let bad = 0; const ok = (w, c, x) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + w + (x !== undefined ? ' ' + JSON.stringify(x) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 80 });
(async () => {
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, kasse_at = null; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz','Paul','Lea'); select schnee_register('Moritz','1234'); select schnee_register('Paul','4321'); select schnee_register('Lea','7777')");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync(THREE);
  const open = async (name, pin, money, q, vp) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, vp || {}));
    const pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8767') || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''));
    await pg.goto('http://localhost:8767/clans/index.html' + (q || ''));
    await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(([n, p, m]) => { CLOUD.url = 'http://localhost:8790'; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = m; P.g.owned.taxi = true; saveGame(false); clearTimeout(CL.t); }, [name, pin, money]);
    await pg.evaluate(async ([n, p]) => { await cloudCall('schnee_register', { p_name: n, p_pin: p }).catch(() => 0); }, [name, pin]);
    return pg;
  };

  const VT = path.join(ROOT, 'clans', 'version.txt'), v0 = fs.readFileSync(VT, 'utf8');
  const A = await open('Moritz', '1234', 2600), B = await open('Paul', '4321', 480, '', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), C = await open('Lea', '7777', 300);
  const menu = async pg => { await pg.evaluate(() => rvkMenu()); await pg.waitForFunction('RVK.st !== null', null, { timeout: 15000 }); await pg.waitForTimeout(300); };
  for (const [pg, clan] of [[A, 'SGB'], [B, 'Pberg king']]) { await menu(pg); await pg.evaluate(c => rvkFound(c), clan); await pg.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 }); }
  await menu(C); await C.evaluate(() => rvkJoin(RVK.st.clans.find(c => c.name === 'SGB').id)); await C.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 });
  sql("update ck_spieler set gesehen = now() - interval '3 hours' where name = 'Lea'");
  sql("update ck_log set at = now() - interval '50 minutes' where art = 'clan_neu'");
  await menu(A); const t = await A.evaluate(() => $('rvk-body').innerText);
  ok('Menü: erste Schritte', /euer erstes revier/i.test(t) && t.includes('Bei 0 %'));
  ok('Menü: Neuigkeiten mit Zeit', /Lea ist jetzt bei SGB\.\s*gerade eben/.test(t) && /Paul gründet den Clan Pberg king\.\s*vor 50 Min\./.test(t), t.slice(0, 500));
  ok('Menü: zuletzt aktiv', t.includes('Lea') && t.includes('zuletzt vor 3 Std.') && !/Moritz \(du\)[^\n]*\n[^\n]*zuletzt/.test(t));
  ok('Menü: Regeln eingeklappt', await A.evaluate(() => { const d = document.querySelector('#rvk .fs-fold'); return !!d && !d.open && d.querySelectorAll('p').length >= 2 && d.nextElementSibling === null; }));
  await shot(A, 'fs-1-menue');
  await menu(B); await shot(B, 'fs-2-menue-handy');
  // the job of the day and the clan's job of the week, in the menu
  ok('Menü: Tagesauftrag offen, noch keine Flamme', await A.evaluate(() => { const b = document.querySelector('#rvk .fs-job'); return !!b && /Tagesauftrag/i.test(b.textContent) && /0\/\d+/.test(b.textContent) && !b.textContent.includes('🔥'); }));
  await A.waitForFunction('FS.wk && FS.wk.ok', null, { timeout: 10000 }); await A.waitForTimeout(300);
  await A.evaluate(() => fsWeek()); await A.waitForTimeout(300);
  ok('Menü: Clan-Aufgabe 0/5 mit beiden Namen', await A.evaluate(() => { const b = document.querySelectorAll('#rvk .fs-job')[1]; return !!b && b.textContent.includes('0/5') && b.textContent.includes('Moritz 0') && b.textContent.includes('Lea 0'); }));
  sql("insert into ck_log (wer, art, ecke) values ('Lea','nimmt','helmi'),('Lea','haelt','helmi'),('Moritz','wackelt','gethse'),('Paul','nimmt','koll'); update ck_spieler set flamme = 4, flamme_tag = (now() at time zone 'Europe/Berlin')::date where name = 'Lea'");
  await A.evaluate(() => fsWeek()); await A.waitForTimeout(300);
  ok('Menü: Clan-Aufgabe zählt nur den eigenen Clan, Leas Flamme steht am Namen', await A.evaluate(() => { const b = document.querySelectorAll('#rvk .fs-job')[1].textContent; return b.includes('3/5') && b.includes('Lea 2') && b.includes('Moritz 1') && [...document.querySelectorAll('#rvk .rvk-row b')].some(x => x.textContent === 'Lea 🔥 4'); }), await A.evaluate(() => document.querySelectorAll('#rvk .fs-job')[1].textContent));
  await shot(A, 'fs-7-auftraege');
  ok('keine neue Version: kein Knopf', await A.evaluate(() => !document.querySelector('.fs-neu') && typeof FS_BUILD === 'string' && FS_BUILD.length === 12));
  fs.writeFileSync(VT, 'abcdef012345\n'); await A.evaluate(() => fsVer()); await A.waitForTimeout(300);
  ok('neue Version: Knopf im Menü', await A.evaluate(() => { const b = document.querySelector('#rvk-body > .fs-neu'); return !!b && b === $('rvk-body').firstElementChild; }));
  await shot(A, 'fs-3-neue-version'); fs.writeFileSync(VT, v0); await A.evaluate(() => { FS.neu = false; });

  // into the night
  for (const pg of [A, B]) { await pg.bringToFront(); await pg.evaluate(() => rvkPlay()); await pg.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 40000 }); await pg.waitForTimeout(1200); }
  const pos = await A.evaluate(() => [PL.x, PL.y, PL.a]);
  await B.evaluate(p => { const s = spotNear(p[0] + Math.cos(p[2]) * 13, p[1] + Math.sin(p[2]) * 13); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; }, pos);
  for (let i = 0; i < 6; i++) { await B.bringToFront(); await B.waitForTimeout(600); await A.bringToFront(); await A.waitForTimeout(600); }
  ok('Paul ist bei Moritz zu sehen', await A.evaluate(() => [...NET.peers.values()].some(p => p.n === 'Paul' && p.g.visible)));
  await A.evaluate(() => { const p = [...NET.peers.values()][0]; PL.a = Math.atan2(p.y - PL.y, p.x - PL.x); }); await A.waitForTimeout(1500); await shot(A, 'fs-4-namensschild');
  ok('kein Schild ohne Störung', await A.evaluate(() => $('fs-chip').hidden));
  // server away
  await A.evaluate(() => { window.__u = CLOUD.url; CLOUD.url = 'http://localhost:8791'; RVK.t = 0; });
  await A.waitForFunction('FS.bad >= 1', null, { timeout: 15000 }); ok('ein Fehler: noch kein Schild', await A.evaluate(() => $('fs-chip').hidden && RVK.t <= 8));
  await A.evaluate(() => { RVK.t = 0; }); await A.waitForFunction('FS.down === true', null, { timeout: 15000 }); await A.waitForTimeout(200);
  ok('zwei Fehler: Schild', await A.evaluate(() => !$('fs-chip').hidden && $('fs-chip').textContent.includes('Keine Verbindung')));
  await shot(A, 'fs-5-keine-verbindung');
  await A.evaluate(() => { CLOUD.url = window.__u; RVK.t = 0; }); await A.waitForFunction('FS.down === false', null, { timeout: 15000 }); await A.waitForTimeout(200);
  ok('wieder da: Schild weg', await A.evaluate(() => $('fs-chip').hidden));
  // live channel drops: comes back, also after many tries
  await A.evaluate(() => { NET.tries = 11; NET.ws.close(); }); await A.waitForFunction('!NET.ws', null, { timeout: 5000 });
  ok('nach vielen Fehlversuchen wird weiter versucht', await A.evaluate(() => NET.sb && NET.tries === 12));
  await A.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await A.waitForFunction('NET.ws && NET.ws.readyState === 1', null, { timeout: 8000 });
  ok('zurück im Spiel: sofort neu verbunden', await A.evaluate(() => NET.tries === 0 && RVK.t <= .5 || NET.tries === 0));
  await A.evaluate(() => { NET.ws.onmessage = null; NET.inT = performance.now() - 80000; }); const w0 = await A.evaluateHandle(() => NET.ws); await A.waitForFunction(w => NET.ws !== w, w0, { timeout: 8000 }); await A.waitForFunction('NET.ws && NET.ws.readyState === 1', null, { timeout: 12000 });
  ok('tote Leitung wird erkannt und ersetzt', true);
  for (let i = 0; i < 4; i++) { await B.bringToFront(); await B.waitForTimeout(600); await A.bringToFront(); await A.waitForTimeout(600); }
  ok('Paul danach wieder zu sehen', await A.evaluate(() => [...NET.peers.values()].some(p => p.n === 'Paul' && p.g.visible)));
  ok('Paul: Moritz weiter da, kein Rauswurf bei fremdem Konto', await B.evaluate(() => G.rvk && G.live && [...NET.peers.values()].some(p => p.n === 'Moritz')));
  // the job of the day in the night: done once, the flame grows from day to day and goes out after a day left out
  ok('Nacht: Tagesauftrag statt Schichtziel', await A.evaluate(() => $('fs-gl').textContent === 'Tagesauftrag' && G.goals.length === 1 && G.goals[0].tag && P.tag.d === fsDate() && $('goals').textContent.includes('0/')));
  const m0 = await A.evaluate(() => G.money);
  await A.evaluate(() => { if (P.tag.id === 'weak') fsHit(P.tag.id === 'weak' ? 30 : 0); else G.stats[G.goals[0].g.s] += 9; }); await A.waitForFunction('P.tag.ok === true && P.tag.fl === 1', null, { timeout: 10000 }).catch(async () => console.log('STAND', await A.evaluate(() => JSON.stringify([P.tag, G.goals.map(g => [g.tag, g.done, g.g.v()]), G.mode, G.live, G.rvk, !!DLG, document.hidden])))); await A.waitForTimeout(600);
  ok('geschafft: 150 €, Flamme 1, Punkte für den Clan', await A.evaluate(m => G.money === m + 150 && $('fs-gl').textContent === 'Tagesauftrag · 🔥 1' && $('goals').textContent.includes('erledigt'), m0) && sql("select flamme || '/' || punkte::int from ck_spieler where name = 'Moritz'") === '1/6', sql("select flamme || '/' || punkte from ck_spieler where name = 'Moritz'"));
  await shot(A, 'fs-8-tagesauftrag-geschafft');
  ok('zweimal am selben Tag zählt nicht', (await A.evaluate(() => rvkCall('ck_tag', {}))).punkte === 0 && sql("select flamme from ck_spieler where name = 'Moritz'") === '1');
  sql("update ck_spieler set flamme_tag = flamme_tag - 1 where name = 'Moritz'");
  await A.evaluate(() => { P.tag.d = P.tag.last = fsDate(-1); fsGoal(); renderGoals(); });
  ok('nächster Tag: neuer Auftrag, Flamme bleibt', await A.evaluate(() => !P.tag.ok && P.tag.n === 0 && !G.goals[0].done && $('fs-gl').textContent === 'Tagesauftrag · 🔥 1'));
  await A.evaluate(() => { if (P.tag.id === 'weak') fsHit(30); else G.stats[G.goals[0].g.s] += 9; }); await A.waitForFunction('P.tag.ok === true && P.tag.fl === 2', null, { timeout: 10000 });
  await A.waitForTimeout(1500);
  ok('zweiter Tag in Folge: Flamme 2', sql("select flamme from ck_spieler where name = 'Moritz'") === '2');
  ok('ein Tag ausgelassen: Flamme aus', await A.evaluate(() => { const t = Object.assign({}, P.tag, { last: fsDate(-2) }); return fsFlame(t) === 0 && fsFlame(P.tag) === 2; }));
  // the clan's job of the week pays everybody once
  sql("insert into ck_log (wer, art, ecke) values ('Lea','nimmt','koll'),('Moritz','haelt','gethse')");
  const m1 = await A.evaluate(() => G.money); await A.evaluate(() => fsWeek().then(fsWeekPay)); await A.waitForFunction('P.wk > 0', null, { timeout: 8000 });
  await A.evaluate(() => fsWeek().then(fsWeekPay)); await A.waitForTimeout(500);
  ok('Clan-Aufgabe geschafft: 400 €, nur einmal', await A.evaluate(m => G.money === m + 400, m1));

  // the same account on a second device
  const D = await open('Moritz', '1234', 2600); await D.waitForTimeout(1200); await menu(D); await D.bringToFront(); await D.evaluate(() => rvkPlay()); await D.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 40000 });
  for (let i = 0; i < 8 && await A.evaluate(() => G.live); i++) { await D.bringToFront(); await D.waitForTimeout(900); await A.bringToFront(); await A.waitForTimeout(900); }
  ok('zweites Gerät: Nacht auf dem ersten beendet', await A.evaluate(() => !G.live && G.mode === 'title' && !$('rvk').hidden && $('rvk-msg').textContent.includes('anderen Gerät')), await A.evaluate(() => [G.mode, $('rvk-msg').textContent]));
  ok('zweites Gerät fährt weiter', await D.evaluate(() => G.live && G.rvk && G.mode === 'play'));
  await A.waitForTimeout(500); await shot(A, 'fs-6-zweites-geraet');
  await D.bringToFront(); await D.waitForTimeout(5000); ok('zweites Gerät bleibt drin', await D.evaluate(() => G.live && G.rvk));
  console.log(bad ? bad + ' FEHLER' : 'alles ok'); process.exitCode = bad ? 1 : 0;
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FEHLER', e); process.exit(1); });
