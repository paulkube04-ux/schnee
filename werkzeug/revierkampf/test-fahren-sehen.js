// two friends in a round see each other drive (realtime channel), against the local stand-in
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], PAGE = process.argv[4] || 'online/index.html';
const sql = q => execSync('psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); const p = path.join(ROOT, u.replace(/^\/+/, '')); fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : 'application/json' }); res.end(d); }); }).listen(8771);
const ok = (what, c, extra) => { console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); if (!c) process.exitCode = 1; };
const stats = () => new Promise(r => http.get('http://localhost:8790/stats', res => { let b = ''; res.on('data', d => b += d); res.on('end', () => r(JSON.parse(b))); }));
(async () => {
  sql("truncate rk_runden cascade; delete from rk_versuche; delete from saves where name in ('Moritz','Paul'); select schnee_register('Moritz','1234'); select schnee_register('Paul','4321');");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync('/tmp/mp/node_modules/three/build/three.min.js');
  const open = async (name, pin, money) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8771') || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''));
    await pg.goto('http://localhost:8771/' + PAGE); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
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
  const s0 = await stats(); await A.waitForTimeout(9000); const s1 = await stats();
  ok('allein nur ein Lebenszeichen alle paar Sekunden', s1.sent - s0.sent >= 1 && s1.sent - s0.sent <= 5, s1.sent - s0.sent);
  // Paul kommt dazu
  await B.evaluate(() => rvkPlay()); await B.waitForFunction("G.rvk && (G.mode === 'play' || G.mode === 'info')", null, { timeout: 60000 });
  await A.waitForFunction('NET.peers.size === 1 && [...NET.peers.values()][0].q.length > 1', null, { timeout: 60000 }); await B.waitForFunction('NET.peers.size === 1 && [...NET.peers.values()][0].q.length > 1', null, { timeout: 60000 });
  const pa = await A.evaluate(() => { const p = [...NET.peers.values()][0]; return { id: p.id, n: p.n, c: p.c, chip: $('net-chip').textContent, hidden: $('net-chip').hidden }; });
  const pb = await B.evaluate(() => { const p = [...NET.peers.values()][0]; return { id: p.id, n: p.n, c: p.c, chip: $('net-chip').textContent }; });
  ok('Moritz sieht Paul mit Namen und Benz', pa.id === 2 && pa.n === 'Paul' && pa.c === 'benz' && !pa.hidden && /Paul fährt gerade mit/.test(pa.chip), pa);
  ok('Paul sieht Moritz mit Namen und Taxi', pb.id === 1 && pb.n === 'Moritz' && pb.c === 'taxi', pb);
  // weit auseinander: langsamer Takt; Paul fährt zu Moritz: schneller Takt, und er steht dort, wo er wirklich ist
  const far0 = await stats(); await A.waitForTimeout(8000); const far1 = await stats();
  await B.evaluate(() => { window.__go = setInterval(() => { PL.vx = 6; PL.vy = 0; }, 50); });
  const posA = await A.evaluate(() => ({ x: PL.x, y: PL.y })); await B.evaluate(q => { PL.x = q.x + 14; PL.y = q.y + 6; }, posA);
  await A.waitForFunction(() => { const p = [...NET.peers.values()][0]; return p && p.g.visible && Math.hypot(p.x - PL.x, p.y - PL.y) < 120; }, null, { timeout: 60000 });
  const near0 = await stats(); await A.waitForTimeout(8000); const near1 = await stats();
  const see = await A.evaluate(() => { const p = [...NET.peers.values()][0]; return { vis: p.g.visible, x: Math.round(p.x), y: Math.round(p.y), gx: Math.round(p.g.position.x), d: Math.round(Math.hypot(p.x - PL.x, p.y - PL.y)) }; });
  const real = await B.evaluate(() => ({ x: Math.round(PL.x), y: Math.round(PL.y) }));
  ok('Pauls Auto steht bei Moritz dort, wo Paul wirklich ist', see.vis && Math.hypot(see.x - real.x, see.y - real.y) < 25, { see, real });
  ok('in der Nähe wird öfter gesendet als aus der Ferne', (near1.by[2] - near0.by[2]) > (far1.by[2] - far0.by[2]), { fern: far1.by[2] - far0.by[2], nah: near1.by[2] - near0.by[2] });
  await A.screenshot({ path: path.join(OUT, 'live-1-moritz-sieht-paul.jpg'), type: 'jpeg', quality: 85 });
  await B.screenshot({ path: path.join(OUT, 'live-2-paul-sieht-moritz.jpg'), type: 'jpeg', quality: 85 });
  // Paul macht Feierabend und geht ins Menü: sein Auto verschwindet bei Moritz
  await B.evaluate(() => { clearInterval(window.__go); toTitle(); });
  ok('Paul hat den Kanal verlassen', await B.evaluate(() => !NET.sb && !NET.ws && NET.peers.size === 0 && $('net-chip').hidden));
  await A.waitForFunction(() => { const p = [...NET.peers.values()][0]; return !p || !p.g.visible; }, null, { timeout: 30000 });
  await A.waitForFunction('NET.peers.size === 0', null, { timeout: 60000 });
  ok('bei Moritz ist Paul weg, die Anzeige auch', await A.evaluate(() => $('net-chip').hidden));
  ok('Karriere und Runde laufen weiter', await A.evaluate(() => G.rvk && G.live));
  await b.close(); process.exit(process.exitCode || 0);
})().catch(e => { console.log('TEST ABBRUCH', e.message); process.exit(1); });
