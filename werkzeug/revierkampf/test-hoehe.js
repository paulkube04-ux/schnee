// friends see each other at the right height: on a hill, up on the U2 track and falling off it (against the local stand-in)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], PAGE = process.argv[4] || 'online/index.html';
const sql = q => execSync('psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); const p = path.join(ROOT, u.replace(/^\/+/, '')); fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : 'application/json' }); res.end(d); }); }).listen(8774);
const ok = (what, c, extra) => { console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); if (!c) process.exitCode = 1; };
const stats = () => new Promise(r => http.get('http://localhost:8790/stats', res => { let b = ''; res.on('data', d => b += d); res.on('end', () => r(JSON.parse(b))); }));
(async () => {
  sql("truncate rk_runden cascade; delete from rk_versuche; delete from saves where name in ('Moritz','Paul'); select schnee_register('Moritz','1234'); select schnee_register('Paul','4321');");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync('/tmp/mp/node_modules/three/build/three.min.js');
  const open = async (name, pin, money) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8774') || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''));
    await pg.goto('http://localhost:8774/' + PAGE); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(([n, p, m]) => { CLOUD.url = 'http://localhost:8790'; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.money = m; P.g.owned.taxi = true; P.g.owned.benz = true; P.g.cur = n === 'Paul' ? 'benz' : 'taxi'; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; saveGame(false); clearTimeout(CL.t); renderTitle(); setInterval(() => { if (G.mode === 'info') { const x = document.querySelector('#info button'); if (x) x.click(); } }, 400); }, [name, pin, money]);
    return pg;
  };
  const A = await open('Moritz', '1234', 2600), B = await open('Paul', '4321', 480);
  await A.evaluate(() => $('t-rvk').click()); await A.waitForFunction('RVK.list !== null'); await A.waitForTimeout(200);
  await A.evaluate(() => { [...document.querySelectorAll('#rvk .rk-name button')].find(x => x.textContent === 'Gründen').click(); }); await A.waitForTimeout(150);
  await A.evaluate(() => { [...document.querySelectorAll('.rvk-eck button')].find(x => x.textContent === 'Helmholtzplatz').click(); }); await A.waitForTimeout(150);
  await A.evaluate(() => { document.querySelector('#rvk .rvk-ok').click(); }); await A.waitForFunction('RVK.view === true', null, { timeout: 15000 });
  const code = await A.evaluate(() => RVK.code);
  await B.evaluate(c => rvkMenu(c), code); await B.waitForFunction('RVK.pick && RVK.pick.st', null, { timeout: 15000 });
  await B.evaluate(() => { [...document.querySelectorAll('.rvk-eck button')].find(x => x.textContent === 'Mauerpark').click(); }); await B.waitForTimeout(100);
  await B.evaluate(() => { document.querySelector('#rvk .rvk-ok').click(); }); await B.waitForFunction('RVK.view === true', null, { timeout: 15000 });
  // Moritz fährt allein los
  await A.evaluate(() => rvkPlay()); await A.waitForFunction("G.rvk && (G.mode === 'play' || G.mode === 'info')", null, { timeout: 60000 });
  await A.waitForFunction('NET.sb && NET.ws && NET.ws.readyState === 1', null, { timeout: 20000 });
  ok('Moritz ist im Kanal der Runde, allein', await A.evaluate(() => NET.id === 1 && NET.peers.size === 0 && $('net-chip').hidden), await A.evaluate(() => ({ id: NET.id, room: NET.room })));
  // Paul kommt dazu
  await B.evaluate(() => rvkPlay()); await B.waitForFunction("G.rvk && (G.mode === 'play' || G.mode === 'info')", null, { timeout: 60000 });
  await A.waitForFunction('NET.peers.size === 1 && [...NET.peers.values()][0].q.length > 1', null, { timeout: 60000 }); await B.waitForFunction('NET.peers.size === 1 && [...NET.peers.values()][0].q.length > 1', null, { timeout: 60000 });
  const pa = await A.evaluate(() => { const p = [...NET.peers.values()][0]; return { id: p.id, n: p.n, c: p.c, chip: $('net-chip').textContent, hidden: $('net-chip').hidden }; });
  const pb = await B.evaluate(() => { const p = [...NET.peers.values()][0]; return { id: p.id, n: p.n, c: p.c, chip: $('net-chip').textContent }; });
  ok('Moritz sieht Paul mit Namen und Benz', pa.id === 2 && pa.n === 'Paul' && pa.c === 'benz' && !pa.hidden && /Paul fährt gerade mit/.test(pa.chip), pa);
  ok('Paul sieht Moritz mit Namen und Taxi', pb.id === 1 && pb.n === 'Moritz' && pb.c === 'taxi', pb);
  const pin = (pg, q) => pg.evaluate(q => { clearInterval(window.__pin); window.__q = q; window.__pin = setInterval(() => { const q = window.__q; PL.x = q.x; PL.y = q.y; PL.vx = PL.vy = 0; PL.vf = PL.vr = 0; if (q.deck) { PL.deck = true; PL.fall = false; PL.z = q.z; } }, 30); }, q);
  const seen = () => A.evaluate(() => { const p = [...NET.peers.values()][0]; return { vis: p.g.visible, x: Math.round(p.x), y: Math.round(p.y), h: +p.g.position.y.toFixed(2), deck: !!p.deck, fall: !!p.fall, boden: +terrH(p.x, p.y).toFixed(2), stoss: carCar({ x: PL.x, y: PL.y, a: PL.a, vx: 0, vy: 0, mass: 1, cl: 1, cr: 1, z: PL.z, deck: PL.deck, fall: PL.fall }, Object.assign({}, p)) }; });
  // 1. Paul steht oben auf dem Hügel am Wasserturm, Moritz unten daneben
  const top = await B.evaluate(() => { let b = null; for (const g of TERR) for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const h = g.h[j * g.nx + i]; if (!b || h > b.h) b = { h, x: g.x0 + i * g.st, y: g.y0 + j * g.st }; } return b; });
  await pin(B, { x: top.x, y: top.y }); await pin(A, { x: top.x + 30, y: top.y + 30 });
  await A.waitForFunction(q => { const p = [...NET.peers.values()][0]; return p && p.g.visible && Math.hypot(p.x - q.x, p.y - q.y) < 1.5; }, top, { timeout: 90000 });
  let v = await seen(); const zB = await B.evaluate(() => PL.z);
  ok('auf dem Hügel: Paul steht bei Moritz oben auf dem Boden, nicht darin', top.h > 1.5 && Math.abs(v.h - zB) < .3 && Math.abs(v.h - v.boden) < .05, { huegel: +top.h.toFixed(2), beiPaul: +zB.toFixed(2), beiMoritz: v.h });
  await A.screenshot({ path: path.join(OUT, 'hoehe-1-huegel.jpg'), type: 'jpeg', quality: 85 });
  // 2. Paul fährt oben auf dem U2-Viadukt, Moritz steht genau darunter
  const via = await B.evaluate(() => { const o = {}; let b = null; for (let s = 20; s < 2500; s += 5) { const h = W.viaH(s); if (!(h > 0)) continue; if (!b || h > b.z) { W.via.at(s, 1, 0, o); b = { x: o.x, y: o.y, z: h, s }; } if (b && b.z > 5.5) break; } return b; });
  await pin(B, Object.assign({ deck: true }, via)); await pin(A, { x: via.x, y: via.y });
  await A.waitForFunction(q => { const p = [...NET.peers.values()][0]; return p && p.g.visible && p.deck && Math.hypot(p.x - q.x, p.y - q.y) < 1.5; }, via, { timeout: 90000 });
  v = await seen();
  ok('auf dem Viadukt: Paul fährt bei Moritz oben auf den Gleisen', via.z > 4 && Math.abs(v.h - via.z) < .3 && v.deck, { viadukt: +via.z.toFixed(2), beiMoritz: v.h });
  ok('wer oben fährt, rempelt den darunter nicht an', v.stoss === 0 && await A.evaluate(() => !PL.deck), v.stoss);
  await A.screenshot({ path: path.join(OUT, 'hoehe-2-viadukt.jpg'), type: 'jpeg', quality: 85 });
  // 3. Paul bricht durch die Brüstung und fällt: Moritz sieht ihn fallen und unten landen
  await pin(A, { x: via.x + 25, y: via.y + 25 });
  await B.evaluate(() => { clearInterval(window.__pin); PL.deck = false; PL.fall = true; PL.vz = 0; window.__hs = []; });
  await A.evaluate(() => { window.__hs = []; window.__rec = setInterval(() => { const p = [...NET.peers.values()][0]; if (p) window.__hs.push(+p.g.position.y.toFixed(2)); }, 60); });
  await B.waitForFunction('!PL.fall', null, { timeout: 120000 });
  await A.waitForFunction(() => { const p = [...NET.peers.values()][0]; return p && !p.deck && !p.fall && Math.abs(p.g.position.y - terrH(p.x, p.y)) < .05; }, null, { timeout: 60000 });
  const hs = await A.evaluate(() => { clearInterval(window.__rec); return window.__hs; }), mid = hs.filter(h => h > .3 && h < via.z - .3).length;
  v = await seen();
  ok('beim Sturz sieht Moritz Paul fallen und auf der Straße landen', mid >= 1 && v.h < .2 && !v.fall && !v.deck, { zwischenhoehen: mid, amEnde: v.h });
  await b.close(); process.exit(process.exitCode || 0);
})().catch(e => { console.log('TEST ABBRUCH', e.message); process.exit(1); });
