// Neuer Läufer über einen Gefallen: ein Browser gegen die lokale Wegwerf-Datenbank. node test-gefallen.js <Repo-Ordner> <Bilder-Ordner>
// Aufbau wie test-zwei-browser.js. Legt für die Prüfung selbst eine Ersatzfunktion ck_gefallen_probe an und räumt sie wieder weg.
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
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, kasse_at = null; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz','Paul','Lea')");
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

  const A = await open('Moritz', '1234', 2600);
  await A.evaluate(() => rvkMenu()); await A.waitForFunction('RVK.st !== null', null, { timeout: 15000 });
  await A.evaluate(() => rvkFound('SGB')); await A.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 });
  sql("update ck_ecken set wem = 'Moritz', stufe = 1, seit = now() where ecke = 'helmi'");
  await A.evaluate(() => rvkPlay()); await A.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 40000 }); await A.waitForTimeout(1500);
  ok('zu Beginn der Nacht steht die Frage früh an', await A.evaluate(() => FS.favT > 0 && FS.favT <= 90 && FS.favN === 0));
  ok('Stufe 1: niemand fragt', await A.evaluate(() => { FS.favT = 0; fsFavTick(.1); return !G.fav && fsFavRev() === null; }));
  sql("update ck_ecken set stufe = 2 where ecke = 'helmi'"); await A.evaluate(() => { RVK.t = 0; }); await A.waitForFunction("ECKEN.find(e => e.id === 'helmi').sv.st === 2", null, { timeout: 15000 });
  ok('Stufe 2 und Boss: dieses Revier kommt in Frage', await A.evaluate(() => fsFavRev().id === 'helmi'));
  await A.evaluate(() => { G.heat = 0; FS.favT = 0; }); await A.waitForFunction('!!G.fav', null, { timeout: 15000 });
  const f0 = await A.evaluate(() => ({ who: G.fav.f.who, rvk: G.fav.rvk, inRev: revAt(G.fav.spot.x, G.fav.spot.y).id, t: G.fav.t, mk: MK.includes(G.fav.mk) }));
  ok('jemand braucht Hilfe, im eigenen Revier', f0.rvk === 'helmi' && f0.inRev === 'helmi' && f0.mk && f0.t >= 60, f0);
  await A.waitForTimeout(2500); ok('die Zeit läuft', await A.evaluate(t => G.fav && G.fav.t < t, f0.t));
  await shot(A, 'gefallen-1-frage');
  ok('keine zweite Frage, solange eine offen ist', await A.evaluate(() => { const F = G.fav; FS.favT = 0; fsFavTick(.1); return G.fav === F; }));
  await A.evaluate(() => { PL.x = G.fav.spot.x; PL.y = G.fav.spot.y; PL.vx = PL.vy = 0; dlgFavor(); }); await A.waitForFunction('!!DLG', null, { timeout: 5000 });
  await A.evaluate(() => choose(DLG.opts.findIndex(x => x.label === 'Einsteigen lassen')));
  await A.waitForFunction("G.fav && G.fav.stage === 'drop'", null, { timeout: 8000 });
  await A.waitForTimeout(3500); await A.evaluate(() => { G.heat = 0; if (typeof COPS !== 'undefined') for (const c of COPS) c.on = false; PL.x = G.fav.spot.x; PL.y = G.fav.spot.y; PL.vx = PL.vy = 0; });
  await A.evaluate(() => { G.heat = 0; dlgFavor(); }); await A.waitForFunction('!G.fav && !!P.gef', null, { timeout: 8000 }); await A.waitForTimeout(800);
  ok('abgesetzt: die Person wartet, Name im Spielstand, bis der Server sie kennt', await A.evaluate(w => P.gef.e === 'helmi' && P.gef.who === w && fsFavRev() === null, f0.who));
  await shot(A, 'gefallen-2-geschafft');
  // the server learns the function: the name goes out and is gone from the save
  sql("create table if not exists ck_probe (ecke text, wer text, nm text)");
  sql("create or replace function public.ck_gefallen(p_name text, p_pin text, p_ecke text, p_wer text) returns jsonb language plpgsql security definer set search_path = public as 'begin insert into ck_probe values (p_ecke, p_wer, p_name); return public.ck_bild(null) - ''log'' || jsonb_build_object(''ok'', true, ''ich'', p_name, ''gast'', false); end'; grant execute on function public.ck_gefallen(text, text, text, text) to anon");
  await A.evaluate(() => { FS.gefT = 0; }); await A.waitForFunction('!P.gef', null, { timeout: 15000 });
  ok('Server bekommt Revier und Namen', sql("select ecke || '/' || wer || '/' || nm from ck_probe") === 'helmi/' + f0.who + '/Moritz', sql("select * from ck_probe"));
  ok('in dieser Nacht fragt niemand mehr', await A.evaluate(() => { FS.favT = 0; fsFavTick(.1); return !G.fav; }));
  ok('die Nacht läuft weiter', await A.evaluate(() => G.live && G.rvk && G.mode === 'play'));
  sql("drop function public.ck_gefallen(text, text, text, text); drop table ck_probe");
  console.log(bad ? bad + ' FEHLER' : 'alles ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FEHLER', e); process.exit(1); });
