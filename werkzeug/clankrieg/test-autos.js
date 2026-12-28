// Verschobene Autos online: gleicher Stand bei allen, Aufräumen nur, wo niemand ist. Drei Browser (einer im Handyformat) gegen eine lokale
// Wegwerf-Datenbank. node test-autos.js <Repo-Ordner>   · Aufbau wie test-zwei-browser.js, supabase-ersatz.js muss laufen
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
}).listen(8767);
let bad = 0; const ok = (w, c, x) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + w + (x !== undefined ? ' ' + JSON.stringify(x) : '')); };
(async () => {
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, kasse_at = null; delete from saves where name in ('Moritz','Paul','Lea')");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), three = fs.readFileSync(THREE);
  const open = async (name, pin, vp) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 }, vp || {})), pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8767') || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => { bad++; console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
    await pg.goto('http://localhost:8767/clans/index.html'); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(async ([n, p]) => {
      CLOUD.url = 'http://localhost:8790'; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.g.owned.taxi = true; saveGame(false); clearTimeout(CL.t);
      Object.assign(PKS, { WAY: 4, REST: 12, LATE: 5 }); await cloudCall('schnee_register', { p_name: n, p_pin: p }).catch(() => 0);
      window.at = (x, y) => { PL.x = x; PL.y = y; PL.vx = PL.vy = PL.vf = PL.vr = 0; };
      window.car = k => W.parked.find(p => pksKey(p.x0, p.y0) === k); window.st = k => { const p = car(k); return { x: p.x, y: p.y, a: p.a, moved: p.moved, on: p.on, by: p.by }; };
    }, [name, pin]); return pg;
  };
  const A = await open('Moritz', '1234'), B = await open('Paul', '4321', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), all = [A, B];
  const sums = await Promise.all(all.map(p => p.evaluate(() => { pksMap(); let h = 0; for (const k of PKS.map.keys()) for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return [W.parked.length, PKS.map.size, h, SPAR]; })));
  ok('Laptop und Handy haben dieselben Autos', sums[0].slice(0, 3).join() === sums[1].slice(0, 3).join(), sums);
  const menu = async pg => { await pg.evaluate(() => rvkMenu()); await pg.waitForFunction('RVK.st !== null', null, { timeout: 15000 }); await pg.waitForTimeout(300); };
  const start = async pg => { await pg.bringToFront(); await pg.evaluate(() => rvkPlay()); await pg.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 40000 }); };
  await menu(A); await A.evaluate(() => rvkFound('SGB')); await A.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 });
  await menu(B); await B.evaluate(() => rvkFound('Pberg king')); await B.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 });
  await start(A); await start(B); const run = async (ms, l) => { for (let t = 0; t < ms; t += 500 * (l || all).length) for (const p of l || all) { await p.bringToFront(); await p.waitForTimeout(500); } };
  // three cars far from each other; everybody stands 25 m from the first
  const K = await A.evaluate(() => { const c = W.parked.filter(p => p.car && !pksInWay(p) && inPlay(p.x, p.y) && p.x0 > W.play.x0 + 300 && p.x0 < W.play.x1 - 300), a = c[Math.floor(c.length / 2)], far = c.filter(p => hyp(p.x - a.x, p.y - a.y) > 900), d = far[0], e = far.find(p => hyp(p.x - d.x, p.y - d.y) > 700) || far[far.length - 1]; return [a, d, e].map(p => pksKey(p.x0, p.y0)); });
  ok('geparkte Autos gelten nicht als „auf der Fahrbahn“', await A.evaluate(() => { const c = W.parked.filter(p => p.car); return c.filter(pksInWay).length / c.length; }) < .03, await A.evaluate(() => { const c = W.parked.filter(p => p.car); return [c.filter(pksInWay).length, c.length]; }));
  const near = (k, d) => all.map(p => p.evaluate(([k, d]) => { const c = car(k), n = nearestSeg(c.x0, c.y0, true, 1), s = n.seg; at(c.x0 + s.dx * d, c.y0 + s.dy * d); }, [k, d]));
  await Promise.all(near(K[0], 25)); await run(4000);
  ok('beide sehen sich', (await Promise.all(all.map(p => p.evaluate(() => [...NET.peers.values()].filter(q => q.q.length).length)))).join() === '1,1');
  // Moritz rams the first car for real
  await A.bringToFront(); await A.evaluate(k => { const c = car(k); PL.x = c.x0 - Math.cos(c.a0) * 5; PL.y = c.y0 - Math.sin(c.a0) * 5; PL.a = c.a0; PL.vx = Math.cos(c.a0) * 14; PL.vy = Math.sin(c.a0) * 14; PL.vf = 14; }, K[0]);
  await A.waitForFunction(k => car(k).moved && !car(k).on, K[0], { timeout: 60000 }); await run(3000);
  const cmp = async (k, w) => { const s = await Promise.all(all.map(p => p.evaluate(k => st(k), k))), d = Math.hypot(s[0].x - s[1].x, s[0].y - s[1].y); ok(w, s[0].moved && s[1].moved && d < .05 && Math.abs(s[0].a - s[1].a) < .01, [s, +d.toFixed(3)]); return s; };
  await cmp(K[0], 'gerammtes Auto steht bei beiden gleich');
  ok('Auto wurde wirklich verschoben', await A.evaluate(k => { const c = car(k); return hyp(c.x - c.x0, c.y - c.y0) > .5; }, K[0]));
  // both push the same car at once
  await Promise.all(all.map((p, i) => p.evaluate(([k, i]) => { const c = car(k); c.vx = i ? 3 : -2; c.vy = i ? -1 : 2; c.va = i ? 1 : -1; if (!c.on) { c.on = true; PARKED_ACTIVE.push(c); } pksHit(c); }, [K[0], i]))); await run(9000);
  const s2 = await Promise.all(all.map(p => p.evaluate(k => st(k), K[0]))); ok('beide schieben zugleich: am Ende gleich', Math.hypot(s2[0].x - s2[1].x, s2[0].y - s2[1].y) < .05, s2);
  // it stays while somebody is near, long after its time
  await run(14000); ok('bleibt stehen, solange jemand in der Nähe ist', (await Promise.all(all.map(p => p.evaluate(k => st(k).moved, K[0])))).every(Boolean));
  await A.evaluate(k => { const c = car(k); at(c.x0, c.y0); }, K[1]); await run(9000);
  ok('bleibt stehen, solange nur der andere da ist', (await Promise.all(all.map(p => p.evaluate(k => st(k).moved, K[0])))).every(Boolean));
  // chase: Paul 250 m off, looking away. Hot: stays. Cooled down: goes
  await B.evaluate(k => { const c = car(k); at(c.x0 + 200, c.y0 + 100); PL.a = 0; window.__h = pksHot; COPS.push(window.__c = { on: true, mode: 'chase', x: 1e5, y: 1e5, update() { }, kill() { this.on = false; }, m: null }); }, K[0]).catch(() => 0);
  const hot = await B.evaluate(() => { const r = pksHot(); COPS.splice(COPS.indexOf(window.__c), 1); return r; }); ok('Verfolgung wird erkannt', hot);
  await B.evaluate(() => { DUEL.rc = null; window.__g = GOONS.length; GOONS.push(window.__c = { on: true, leave: false, x: 1e5, y: 1e5, kill() { }, update() { return 0; } }); PKS.tidyT = 0; pksTick(); }); await A.waitForFunction('[...NET.peers.values()].some(p => p.hotT > performance.now())', null, { timeout: 8000 });
  ok('Moritz weiß, dass Paul gejagt wird, und lässt alles in dessen Sicht stehen', await A.evaluate(k => { const c = car(k); return pksSeen(c.x, c.y); }, K[0]));
  await B.evaluate(() => { GOONS.splice(GOONS.indexOf(window.__c), 1); });
  await B.evaluate(k => { const c = car(k); at(c.x0, c.y0); }, K[2]); await run(16000);
  const s3 = await Promise.all(all.map(p => p.evaluate(k => { const c = car(k); return [c.moved, c.x === c.x0 && c.y === c.y0 && c.a === c.a0, W.phash.get(hkey(Math.floor(c.x0 / PC), Math.floor(c.y0 / PC))).filter(q => q === c).length]; }, K[0])));
  ok('niemand da: bei beiden genau auf dem Parkplatz', s3.every(q => !q[0] && q[1] && q[2] === 1), s3);
  // on the carriageway sooner than at the kerb
  await A.evaluate(k => { const c = car(k), L = W.parked.filter(p => p.car && p !== c && !p.moved && !pksInWay(p) && inPlay(p.x, p.y) && !pksSeen(p.x, p.y) && !pksSeen(p.x + 30, p.y)); const w = L[3], g = L[60]; window.__w = pksKey(w.x0, w.y0); window.__e = pksKey(g.x0, g.y0); const n = nearestSeg(w.x, w.y, true, 1), s = n.seg, t = (w.x - s.ax) * s.dx + (w.y - s.ay) * s.dy; pksSet(w, s.ax + s.dx * t, s.ay + s.dy * t, 1, 0, 0, 0); pksHit(w); pksSet(g, g.x0 + .3, g.y0, g.a0, 0, 0, 0); pksHit(g); PKS.WAY = 4; PKS.REST = 25; }, K[1]);
  const [kw, ke] = await A.evaluate(() => [window.__w, window.__e]); await B.evaluate(() => { PKS.REST = 25; }); await run(3000); ok('beide kennen die zwei neuen Autos', (await B.evaluate(([a, b]) => [st(a).moved, st(b).moved], [kw, ke])).every(Boolean)); await run(8000);
  const s4 = await Promise.all(all.map(p => p.evaluate(([a, b]) => [st(a).moved, st(b).moved], [kw, ke]))); ok('Fahrbahn ist frei, das Auto am Rand steht noch', s4.every(q => !q[0] && q[1]), s4);
  // Paul leaves and comes back into a new night: he gets what is still out of place
  for (const p of all) await p.evaluate(() => { PKS.WAY = PKS.REST = 9999; });
  await A.evaluate(k => { const c = car(k); pksSet(c, c.x0 + 2, c.y0 + 1, 1, 0, 0, 0); pksHit(c); }, K[0]); await run(3000);
  await B.evaluate(() => { parkedReset(); }); ok('neue Nacht: bei Paul erst alles zurück', await B.evaluate(k => !st(k).moved, K[0])); await run(6000); await cmp(K[0], 'danach steht bei Paul, was bei Moritz steht');
  // somebody new, after the one who moved it is gone
  await A.evaluate(() => { netLeave(); G.live = false; }); const C = await open('Lea', '7777'); await C.evaluate(() => { PKS.WAY = PKS.REST = 9999; }); await menu(C); await C.evaluate(() => rvkFound('Neu')); await C.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 }); await start(C); await B.evaluate(() => { RVK.t = 0; }); await run(22000, [B, C]);
  ok('wer neu dazukommt, sieht auch, was ein Gegangener verschoben hat', await C.evaluate(k => st(k).moved, K[0]));
  const n = await (await fetch('http://localhost:8790/stats')).json(); console.log('Nachrichten', JSON.stringify(n));
  // offline game: nothing of this
  ok('ohne Runde ist alles aus', await A.evaluate(() => { G.rvk = false; const c = W.parked.find(p => p.car && !p.moved); c.pt = c.pd = 0; pksHit(c); return !pksOn() && !c.pd; }));
  console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e); process.exit(1); });
