// offline game (/) and online edition (/online/) in the same browser: neither touches the other's saves
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.argv[2]; const miss = [];
http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const p = path.join(ROOT, u.replace(/^\/+/, '')); fs.readFile(p, (e, d) => { if (e) { if (!/\.mp3$/.test(u)) miss.push(u); res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.png') ? 'image/png' : 'application/json' }); res.end(d); }); }).listen(8770);
const ok = (what, c, extra) => { console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync('/tmp/mp/node_modules/three/build/three.min.js'); const ext = [];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), pg = await ctx.newPage();
  await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8770')) return r.continue(); ext.push(u); return r.abort(); });
  pg.on('pageerror', e => console.log('PAGEERR', e.message));
  const ready = () => pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
  const dump = () => pg.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  const only = (o, pre) => Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith(pre)));
  // 1. the offline game
  await pg.goto('http://localhost:8770/'); await ready();
  await pg.evaluate(() => { P.tut = 2; P.night = 7; P.money = 4321; P.g.owned.taxi = true; P.g.cur = 'taxi'; P.depotSeen = true; saveGame(false); clearTimeout(CL.t); });
  const off1 = only(await dump(), 'schneetreiben-');
  ok('Offline-Spiel: kein Knopf „Mit Freunden“, Spielstand gespeichert', await pg.evaluate(() => !document.getElementById('t-rvk')) && Object.keys(off1).length > 0, Object.keys(off1));
  // 2. the online edition next to it
  miss.length = 0; await pg.goto('http://localhost:8770/online/'); await ready();
  const on0 = await pg.evaluate(() => ({ rvk: !!document.getElementById('t-rvk'), night: P ? P.night : null, money: P ? P.money : null, tut: P ? P.tut : null, title: document.title, top: document.querySelector('.t-top').textContent, map: typeof MAP !== 'undefined' || G.mode }));
  ok('Online-Version lädt, hat den Knopf und beginnt ohne den Offline-Spielstand', on0.rvk && on0.money !== 4321 && on0.night !== 7 && /Online/.test(on0.title) && /Online-Version/.test(on0.top), on0);
  ok('nichts fehlt (Karte, Icons, Manifest)', miss.length === 0, miss);
  await pg.evaluate(() => { P.tut = 2; P.night = 4; P.money = 900; P.g.owned.taxi = true; P.g.cur = 'taxi'; P.depotSeen = true; saveGame(false); clearTimeout(CL.t); renderTitle(); });
  await pg.evaluate(() => $('t-rvk').click()); await pg.waitForTimeout(200);
  await pg.evaluate(() => { [...document.querySelectorAll('#rvk button')].find(x => /Proberunde/.test(x.textContent)).click(); }); await pg.waitForTimeout(200);
  await pg.evaluate(() => { [...document.querySelectorAll('.rvk-eck button')].find(x => x.textContent === 'Kollwitzplatz').click(); }); await pg.waitForTimeout(100);
  await pg.evaluate(() => { document.querySelector('#rvk .rvk-ok').click(); }); await pg.waitForFunction('RVK.view === true');
  ext.length = 0; await pg.evaluate(async () => { CL.name = 'Test'; CL.pin = '1234'; const c0 = cloudCall; window.SY = []; cloudCall = async (fn, a) => { SY.push([fn, a.p_ed]); return { err: 'netz' }; }; await cloudSync(); cloudCall = c0; CL.name = ''; CL.pin = ''; clearTimeout(CL.t); });
  const sy = await pg.evaluate(() => SY); ok('Online-Version speichert im Konto nur auf ihrem eigenen Platz', sy.length > 0 && sy.every(x => x[0] === 'schnee_sync' && x[1] === 'online'), sy);
  const all = await dump(), off2 = only(all, 'schneetreiben-'), on = Object.keys(all).filter(k => !k.startsWith('schneetreiben-'));
  ok('Offline-Spielstände unverändert, während online gespielt wird', JSON.stringify(off1) === JSON.stringify(off2));
  ok('Online-Version speichert nur unter eigenen Namen', on.length > 0 && on.every(k => k.startsWith('schnee-online-')), on);
  const onSave = only(all, 'schnee-online-');
  // 3. back in the offline game
  await pg.goto('http://localhost:8770/'); await ready();
  const off3 = await pg.evaluate(() => ({ money: P.money, night: P.night }));
  await pg.evaluate(() => { saveGame(false); clearTimeout(CL.t); });
  const all3 = await dump();
  ok('zurück im Offline-Spiel: Spielstand wie vorher', off3.money === 4321 && off3.night === 7, off3);
  ok('Online-Spielstände unverändert, während offline gespielt wird', JSON.stringify(only(all3, 'schnee-online-')) === JSON.stringify(onSave));
  await b.close(); process.exit(process.exitCode || 0);
})().catch(e => { console.log('TEST ABBRUCH', e.message); process.exit(1); });
