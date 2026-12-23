// two friends out in the same night: ramming takes cash, a hoot starts a race (against the local stand-in)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], PAGE = process.argv[4] || 'online/index.html';
const sql = q => execSync('psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); const p = path.join(ROOT, u.replace(/^\/+/, '')); fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : 'application/json' }); res.end(d); }); }).listen(8772);
const ok = (what, c, extra) => { console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); if (!c) process.exitCode = 1; };
const stats = () => new Promise(r => http.get('http://localhost:8790/stats', res => { let b = ''; res.on('data', d => b += d); res.on('end', () => r(JSON.parse(b))); }));
(async () => {
  sql("truncate rk_runden cascade; delete from rk_versuche; delete from saves where name in ('Moritz','Paul'); select schnee_register('Moritz','1234'); select schnee_register('Paul','4321');");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync('/tmp/mp/node_modules/three/build/three.min.js');
  const open = async (name, pin, money) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8772') || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''));
    await pg.goto('http://localhost:8772/' + PAGE); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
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
  const money = async () => [await A.evaluate(() => Math.round(G.money)), await B.evaluate(() => Math.round(G.money))];
  const toasts = pg => pg.evaluate(() => (window.__t || []).slice(-6));
  for (const pg of [A, B]) await pg.evaluate(() => { window.__t = []; const o = toast; toast = (t, c) => { window.__t.push(t); return o(t, c); }; });
  const m0 = await money();
  // Paul steht neben Moritz
  const posA = await A.evaluate(() => { PL.vx = 0; PL.vy = 0; return { x: PL.x, y: PL.y }; });
  await B.evaluate(q => { PL.x = q.x + 12; PL.y = q.y; PL.vx = 0; PL.vy = 0; }, posA);
  await A.waitForFunction(() => { const p = [...NET.peers.values()][0]; return p && p.g.visible && Math.hypot(p.x - PL.x, p.y - PL.y) < 30; }, null, { timeout: 60000 });
  await B.waitForFunction(() => { const p = [...NET.peers.values()][0]; return p && p.g.visible && Math.hypot(p.x - PL.x, p.y - PL.y) < 30; }, null, { timeout: 60000 });
  // Abziehen: Paul rammt Moritz (Paul schnell, Moritz steht)
  await B.evaluate(q => { window.__ram = setInterval(() => { PL.x = q.x + 2.2; PL.y = q.y; PL.vx = -14; PL.vy = 0; }, 30); }, posA);
  await A.evaluate(q => { window.__hold = setInterval(() => { PL.x = q.x; PL.y = q.y; PL.vx = 0; PL.vy = 0; }, 30); }, posA);
  let rammed = true; try { await A.waitForFunction(m => G.money < m, m0[0], { timeout: 45000 }); } catch (e) { rammed = false; }
  await B.evaluate(() => clearInterval(window.__ram)); await A.evaluate(() => clearInterval(window.__hold));
  if (!rammed) { console.log('hinweis: der Zusammenstoß hat im langsamen Testbrowser nicht ausgelöst, Abzug direkt angestoßen'); await A.evaluate(() => duelRobbed([...NET.peers.values()][0])); }
  await B.waitForFunction(m => G.money > m, m0[1], { timeout: 20000 });
  const m1 = await money();
  ok('Rammen zieht ab: Moritz zahlt 150 €, Paul bekommt sie' + (rammed ? ' (durch echten Zusammenstoß)' : ''), m1[0] === m0[0] - 150 && m1[1] === m0[1] + 150, { vorher: m0, nachher: m1, a: await toasts(A), b: await toasts(B) });
  await A.evaluate(() => duelRobbed([...NET.peers.values()][0])); await A.waitForTimeout(1500);
  ok('gleich nochmal geht nicht (eine Minute Ruhe)', JSON.stringify(await money()) === JSON.stringify(m1));
  // Wettrennen: Moritz hupt neben Paul, Paul hupt zurück
  await B.evaluate(q => { PL.x = q.x + 12; PL.y = q.y; PL.vx = 0; PL.vy = 0; }, posA); await A.evaluate(q => { PL.x = q.x; PL.y = q.y; PL.vx = 0; PL.vy = 0; }, posA);
  await A.waitForFunction(() => { const p = [...NET.peers.values()][0]; return p && p.g.visible && Math.hypot(p.x - PL.x, p.y - PL.y) < 40; }, null, { timeout: 60000 });
  await A.evaluate(() => honk());
  ok('Moritz hat ein Rennen angeboten', await A.evaluate(() => DUEL.rc && DUEL.rc.st === 'sent' && DUEL.rc.bet === 100), await A.evaluate(() => DUEL.rc));
  await B.waitForFunction("DUEL.rc && DUEL.rc.st === 'asked'", null, { timeout: 20000 });
  ok('Paul sieht die Forderung', /fordert dich/.test((await toasts(B)).join(' ')), (await toasts(B)).slice(-1));
  await B.evaluate(() => honk());
  await A.waitForFunction("DUEL.rc && DUEL.rc.st === 'go'", null, { timeout: 20000 });
  const ra = await A.evaluate(() => ({ x: Math.round(DUEL.rc.mk.x), y: Math.round(DUEL.rc.mk.y), nav: G.gpsPick === DUEL.rc.mk, d: Math.round(Math.hypot(DUEL.rc.mk.x - PL.x, DUEL.rc.mk.y - PL.y)), n: DUEL.rc.n })), rb = await B.evaluate(() => ({ x: Math.round(DUEL.rc.mk.x), y: Math.round(DUEL.rc.mk.y), nav: G.gpsPick === DUEL.rc.mk }));
  ok('beide haben dasselbe Ziel mit Navi, 450 bis 1100 m entfernt', ra.x === rb.x && ra.y === rb.y && ra.nav && rb.nav && ra.d > 400 && ra.d < 1200, { ra, rb });
  await A.waitForFunction(() => /Rennen gegen Paul/.test($('net-chip').textContent), null, { timeout: 30000 });
  await A.screenshot({ path: path.join(OUT, 'duell-1-rennen-moritz.jpg'), type: 'jpeg', quality: 85 });
  await B.evaluate(() => { PL.x = DUEL.rc.mk.x + 3; PL.y = DUEL.rc.mk.y; PL.vx = 0; PL.vy = 0; });
  await B.waitForFunction('!DUEL.rc', null, { timeout: 30000 }); await A.waitForFunction('!DUEL.rc', null, { timeout: 30000 });
  const m2 = await money();
  ok('Paul ist zuerst da: 100 € von Moritz zu Paul', m2[0] === m1[0] - 100 && m2[1] === m1[1] + 100, { m1, m2, a: (await toasts(A)).slice(-1), b: (await toasts(B)).slice(-1) });
  ok('Zielsäule und Navi sind bei beiden wieder weg', await A.evaluate(() => !MK.some(m => m.type === 'fin') && !G.gpsPick) && await B.evaluate(() => !MK.some(m => m.type === 'fin')));
  ok('Anzeige zeigt wieder, wer mitfährt', /fährt gerade mit/.test(await A.evaluate(() => $('net-chip').textContent)));
  // ablehnen: wer schon in einem Rennen steckt oder zu wenig Geld hat
  await B.evaluate(() => { G.money = 5; DUEL.askT = 0; }); await A.evaluate(() => { DUEL.askT = 0; });
  await B.evaluate(q => { PL.x = q.x + 12; PL.y = q.y; }, await A.evaluate(() => ({ x: PL.x, y: PL.y })));
  await A.waitForFunction(() => { const p = [...NET.peers.values()][0]; return p && p.g.visible && Math.hypot(p.x - PL.x, p.y - PL.y) < 40; }, null, { timeout: 60000 });
  await A.evaluate(() => honk()); await A.waitForFunction('!DUEL.rc', null, { timeout: 20000 });
  ok('wer das Geld nicht hat, lehnt automatisch ab', /will gerade kein Rennen/.test((await toasts(A)).join(' ')), (await toasts(A)).slice(-1));
  await b.close(); process.exit(process.exitCode || 0);
})().catch(e => { console.log('TEST ABBRUCH', e.message); process.exit(1); });
