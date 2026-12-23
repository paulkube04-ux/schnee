// "Mit Freunden" without an account: log in or make one right there (against the local stand-in)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3];
const sql = q => execSync('psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const p = path.join(ROOT, u.replace(/^\/+/, '')); fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : 'application/json' }); res.end(d); }); }).listen(8773);
const ok = (what, c, extra) => { console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); if (!c) process.exitCode = 1; };
(async () => {
  sql("truncate rk_runden cascade; delete from rk_versuche; delete from saves where name in ('Moritz','Paul','Neuling'); select schnee_register('Moritz','1234');");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync('/tmp/mp/node_modules/three/build/three.min.js');
  const open = async (vp, q) => {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 }), pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8773') || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => console.log('PAGEERR', e.message));
    await pg.addInitScript(() => { window.__shim = true; });
    await pg.goto('http://localhost:8773/online/' + (q || '')); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(() => { CLOUD.url = 'http://localhost:8790'; const st = document.createElement('style'); st.textContent = '#xask{display:none!important}'; document.head.append(st); });
    return pg;
  };
  // a real career profile for the account, as the offline game would have saved it
  const Z = await open({ width: 1280, height: 720 });
  const prof = await Z.evaluate(() => { P.tut = 2; P.night = 6; P.money = 2222; P.g.owned.taxi = true; P.g.cur = 'taxi'; P.depotSeen = true; saveGame(false); clearTimeout(CL.t); return localStorage.getItem(SLOTKEY + SLOT); });
  fs.writeFileSync('/tmp/mp/prof.json', JSON.stringify({ v: 1, slots: { 1: JSON.parse(prof) } }));
  execSync("psql -h /tmp/pg -p 5544 -U postgres -d postgres -q -c \"update saves set data = pg_read_file('/tmp/mp/prof.json')::jsonb where name = 'Moritz'\"");
  await Z.context().close();
  // 1. Desktop: einloggen mit vorhandenem Konto
  const A = await open({ width: 1280, height: 720 });
  await A.evaluate(() => $('t-rvk').click()); await A.waitForTimeout(300);
  ok('Name, PIN, Einloggen und Neues Konto stehen direkt unter „Mit Freunden“', await A.evaluate(() => !!$('rvk-name') && !!$('rvk-pin') && ['Einloggen', 'Neues Konto'].every(t => [...document.querySelectorAll('#rvk button')].some(x => x.textContent === t)) && $('opts').hidden));
  await A.screenshot({ path: path.join(OUT, 'anmeldung-1-desktop.jpg'), type: 'jpeg', quality: 85 });
  await A.fill('#rvk-name', 'Moritz'); await A.fill('#rvk-pin', '9999'); await A.click('#rvk .cl-form button');
  await A.waitForFunction(() => /Falsche PIN/.test($('rvk-msg').textContent), null, { timeout: 20000 });
  ok('falsche PIN: Meldung steht im selben Fenster, Name bleibt stehen', await A.evaluate(() => $('rvk-name').value === 'Moritz' && !$('rvk').hidden), await A.evaluate(() => $('rvk-msg').textContent));
  await A.fill('#rvk-pin', '1234'); await A.press('#rvk-pin', 'Enter');
  await A.waitForFunction(() => CL.name === 'Moritz' && RVK.list !== null, null, { timeout: 20000 });
  ok('eingeloggt (Enter im PIN-Feld), Karriere vom Konto geholt, Runde gründen ist offen', await A.evaluate(() => !$('rvk-name') && P.night === 6 && P.money === 2222 && [...document.querySelectorAll('#rvk .rk-name button')].some(x => x.textContent === 'Gründen')), await A.evaluate(() => ({ night: P.night, money: P.money })));
  await A.evaluate(() => { [...document.querySelectorAll('#rvk .rk-name button')].find(x => x.textContent === 'Gründen').click(); }); await A.waitForTimeout(150);
  await A.evaluate(() => { [...document.querySelectorAll('.rvk-eck button')].find(x => x.textContent === 'Helmholtzplatz').click(); }); await A.waitForTimeout(150);
  await A.evaluate(() => { document.querySelector('#rvk .rvk-ok').click(); }); await A.waitForFunction('RVK.view === true', null, { timeout: 15000 });
  const code = await A.evaluate(() => RVK.code);
  // 2. Handy quer, über den Einladungslink, neues Konto
  const B = await open({ width: 667, height: 375 }, '?runde=' + code);
  await B.waitForFunction(() => !$('rvk').hidden && !!$('rvk-name'), null, { timeout: 20000 });
  ok('Einladungslink ohne Konto: Anmeldung erscheint mit Hinweis', /erst einloggen oder ein Konto anlegen/.test(await B.evaluate(() => $('rvk-msg').textContent)));
  await B.screenshot({ path: path.join(OUT, 'anmeldung-2-handy.jpg'), type: 'jpeg', quality: 85 });
  const fit = await B.evaluate(() => { const vis = el => { el.scrollIntoView({ block: 'nearest' }); const q = el.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth; }; return [$('rvk-name'), $('rvk-pin'), ...[...document.querySelectorAll('#rvk .cl-form button')]].every(vis); });
  ok('im Handy-Querformat sind Felder und Knöpfe erreichbar', fit);
  await B.fill('#rvk-name', 'Neuling'); await B.fill('#rvk-pin', '5678'); await B.evaluate(() => { [...document.querySelectorAll('#rvk .cl-form button')].find(x => x.textContent === 'Neues Konto').click(); });
  await B.waitForFunction(() => CL.name === 'Neuling', null, { timeout: 20000 });
  await B.waitForFunction(() => RVK.pick && RVK.pick.st, null, { timeout: 20000 });
  ok('neues Konto angelegt und direkt in der Runde vom Link gelandet (Zuhause wählen)', await B.evaluate(c => RVK.pick.code === c && document.querySelectorAll('.rvk-eck button').length > 10, code), sql("select count(*) from saves where name = 'Neuling'"));
  await B.screenshot({ path: path.join(OUT, 'anmeldung-3-handy-runde.jpg'), type: 'jpeg', quality: 85 });
  await b.close(); process.exit(process.exitCode || 0);
})().catch(e => { console.log('TEST ABBRUCH', e.message); process.exit(1); });
