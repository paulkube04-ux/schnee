const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3];
const sql = q => execSync('psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
}).listen(8767);
const ok = (what, c, extra) => console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : ''));
(async () => {
  sql("truncate rk_runden cascade; delete from rk_versuche; delete from saves where name in ('Moritz','Paul'); select schnee_register('Moritz','1234'); select schnee_register('Paul','4321');");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync('/tmp/mp/node_modules/three/build/three.min.js');
  const open = async (name, pin, money) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8767') || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''));
    pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) console.log(name, 'CONSOLE', m.text().slice(0, 200)); });
    await pg.goto('http://localhost:8767/' + (process.argv[4] || 'index.html') + '');
    await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(([n, p, m]) => { CLOUD.url = 'http://localhost:8790'; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.money = m; P.g.owned.taxi = true; P.g.owned.benz = true; P.g.cur = n === 'Paul' ? 'benz' : 'taxi'; P.depotSeen = true; saveGame(false); clearTimeout(CL.t); renderTitle(); }, [name, pin, money]);
    return pg;
  };
  const A = await open('Moritz', '1234', 2600), B = await open('Paul', '4321', 480);
  // the headless renderer is slow, so game time crawls: keep the send timer from waiting on it
  for (const pg of [A, B]) await pg.evaluate(() => setInterval(() => { if (RVK.sendT > 0) RVK.sendT = 0; }, 700));
  const slotA = await A.evaluate(() => localStorage.getItem(SLOTKEY + SLOT));
  // Moritz gründet
  await A.evaluate(() => $('t-rvk').click()); await A.waitForFunction('RVK.list !== null'); await A.waitForTimeout(200);
  await A.screenshot({ path: path.join(OUT, 'rvk-1-menue.jpg'), type: 'jpeg', quality: 85 });
  await A.evaluate(() => { [...document.querySelectorAll('#rvk .rk-name button')].find(x => x.textContent === 'Gründen').click(); }); await A.waitForTimeout(150);
  await A.evaluate(() => { [...document.querySelectorAll('.rvk-eck button')].find(x => x.textContent === 'Helmholtzplatz').click(); }); await A.waitForTimeout(150);
  await A.screenshot({ path: path.join(OUT, 'rvk-2-zuhause.jpg'), type: 'jpeg', quality: 85 });
  await A.evaluate(() => { document.querySelector('#rvk .rvk-ok').click(); }); await A.waitForFunction('RVK.view === true', null, { timeout: 15000 });
  const code = await A.evaluate(() => RVK.code); ok('Runde gegründet', /^[A-HJ-NP-Z2-9]{5}$/.test(code), code);
  // Paul tritt über den Link bei
  await B.evaluate(c => rvkMenu(c), code); await B.waitForFunction('RVK.pick && RVK.pick.st', null, { timeout: 15000 });
  ok('Paul sieht Moritz’ Zuhause als vergeben', await B.evaluate(() => [...document.querySelectorAll('.rvk-eck button')].find(x => x.textContent.startsWith('Helmholtzplatz')).disabled));
  await B.evaluate(() => { [...document.querySelectorAll('.rvk-eck button')].find(x => x.textContent === 'Mauerpark').click(); }); await B.waitForTimeout(100);
  await B.evaluate(() => { document.querySelector('#rvk .rvk-ok').click(); }); await B.waitForFunction('RVK.view === true', null, { timeout: 15000 });
  // Moritz spielt
  await A.bringToFront(); await A.evaluate(() => rvkPlay()); await A.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 30000 }); await A.waitForTimeout(1500);
  const a1 = await A.evaluate(() => ({ eck: REVIERE === ECKEN, mine: ECKEN.filter(revMine).map(e => e.id), runners: G.rev.runners.length, crews: [...new Set(ECKEN.map(e => e.crew))], money: G.money, car: GAR.cur, night: P.night, home: revAt(PL.x, PL.y).id, f1: CREWS.f1 && CREWS.f1.kurz, hud: $('sign-rv').textContent, career: careerOn() }));
  ok('Nacht läuft im Revierkampf', a1.eck && a1.mine.join() === 'helmi' && a1.money === 1500 && a1.home === 'helmi' && a1.f1 === 'Paul' && !a1.career, a1);
  ok('Läufer stehen (Banden-Ecken, nicht Pauls Zuhause)', a1.runners >= 12 && a1.runners <= 17, a1.runners);
  // Bandenecke einnehmen
  sql("update rk_ecken set halt = 9 where ecke = 'gethse'");
  await A.evaluate(() => { RVK.t = 0; }); await A.waitForFunction("P.rvh.gethse === 9", null, { timeout: 20000 });
  await A.evaluate(() => { revHit(revById('gethse'), 5); revHit(revById('gethse'), 5); });
  try { await A.waitForFunction("P.rvo.gethse === 1", null, { timeout: 30000 }); } catch (e) { console.log('DBG', JSON.stringify(await A.evaluate(() => ({ q: RVK.q.map(x => x.d), busy: RVK.busy, sendT: RVK.sendT, t: RVK.t, gt: G.t, mode: G.mode, live: G.live, rvh: P.rvh.gethse, prvk: P.rvk, dlg: !!DLG }))), sql("select halt, wem from rk_ecken where ecke='gethse'"), fs.readFileSync('/tmp/mp/shim.log').toString().slice(-600)); throw e; }
  ok('Gethsemanekirche übernommen', true, await A.evaluate(() => ({ mine: ECKEN.filter(revMine).map(e => e.id), money: G.money, runnersThere: G.rev.runners.filter(f => f.r.id === 'gethse' && !f.gone).length })));
  // Welpenschutz: Paul ist neu, also für Moritz nicht angreifbar
  ok('Pauls Zuhause nicht angreifbar', await A.evaluate(() => !rvkCan(revById('mauer')) && rvkTag(revById('mauer'))), await A.evaluate(() => rvkTag(revById('mauer'))));
  await A.evaluate(() => { toggleMap(); }); await A.waitForTimeout(1200); await A.screenshot({ path: path.join(OUT, 'rvk-3-karte-moritz.jpg'), type: 'jpeg', quality: 85 }); await A.evaluate(() => { toggleMap(); });
  // Paul greift Moritz an (beide nicht mehr neu, Schutz der Ecke abgelaufen)
  sql("update rk_spieler set naechte = 3; update rk_ecken set schutz = null, halt = 4 where ecke = 'gethse'");
  await B.bringToFront(); await B.evaluate(() => rvkPlay()); await B.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 30000 }); await B.waitForTimeout(1500);
  const b1 = await B.evaluate(() => ({ mine: ECKEN.filter(revMine).map(e => e.id), money: G.money, car: GAR.cur, crew: revById('gethse').crew, f0: CREWS.f0 && CREWS.f0.n, can: rvkCan(revById('gethse')), tag: rvkTag(revById('gethse')), runnerAtMoritz: G.rev.runners.filter(f => f.r.id === 'gethse').length, home: revAt(PL.x, PL.y).id }));
  ok('Paul sieht Moritz als Bande', b1.crew === 'f0' && b1.f0 === 'Moritz’ Leute' || b1.f0 === 'Moritz Leute' || /Moritz/.test(b1.f0), b1);
  ok('Paul: Umzug mit 480 € und Benz, Start am Mauerpark', b1.money === 480 && b1.car === 'benz' && b1.home === 'mauer');
  await B.evaluate(() => { revHit(revById('gethse'), 5); }); await B.waitForFunction("revById('gethse').sv.w", null, { timeout: 30000 });
  ok('Moritz’ Ecke wackelt bei Paul', true, await B.evaluate(() => rvkTag(revById('gethse'))));
  await B.evaluate(() => { toggleMap(); }); await B.waitForTimeout(1200); await B.screenshot({ path: path.join(OUT, 'rvk-4-karte-paul.jpg'), type: 'jpeg', quality: 85 }); await B.evaluate(() => { toggleMap(); });
  // Moritz bekommt den Alarm und verteidigt
  await A.bringToFront(); await A.evaluate(() => { RVK.t = 0; G.t = Math.max(G.t, 11); }); await A.waitForFunction("G.rev.atk && G.rev.atk.rvk", null, { timeout: 30000 }); await A.waitForTimeout(600);
  ok('Alarm bei Moritz', true, await A.evaluate(() => ({ r: G.rev.atk.r.id, crew: G.rev.atk.crew, sms: SMSLOG.slice(0, 3).map(m => m.from + ': ' + m.text) })));
  await A.screenshot({ path: path.join(OUT, 'rvk-5-alarm.jpg'), type: 'jpeg', quality: 85 });
  await A.evaluate(() => { dlgFight(); }); await A.waitForTimeout(300);
  await A.screenshot({ path: path.join(OUT, 'rvk-6-verteidigen.jpg'), type: 'jpeg', quality: 85 });
  await A.evaluate(() => { [...document.querySelectorAll('#dialog button')].find(x => /Vertreiben/.test(x.textContent)).click(); });
  await A.waitForFunction("!P.rvw.gethse && revById('gethse').sv.h === 50", null, { timeout: 20000 });
  ok('verteidigt, steht bei 50', sql("select halt || '/' || coalesce(wackelt::text,'-') from rk_ecken where ecke='gethse'") === '50/-');
  // Nacht beenden, Spielstand und Nächte
  await A.evaluate(() => { G.money = 1777; endShift('frueh'); }); await A.waitForTimeout(2500);
  ok('Nacht gezählt und Spielstand auf dem Server', sql("select naechte || '/' || (profil->>'money') || '/' || (profil->>'night') from rk_spieler where name='Moritz'") === '4/1777/1', sql("select naechte || '/' || (profil->>'money') || '/' || (profil->>'night') from rk_spieler where name='Moritz'"));
  await A.screenshot({ path: path.join(OUT, 'rvk-7-feierabend.jpg'), type: 'jpeg', quality: 85 });
  await A.evaluate(() => toTitle()); await A.waitForTimeout(500);
  const a2 = await A.evaluate(() => ({ rvk: !!G.rvk, four: REVIERE === REV4, prvk: !!P.rvk, money: P.money, night: P.night, slot: localStorage.getItem(SLOTKEY + SLOT), bak: localStorage.getItem(BAKKEY + SLOT) }));
  ok('zurück im Titel: Karriere unberührt', !a2.rvk && a2.four && !a2.prvk && a2.money === 2600 && a2.night === 5 && a2.slot === slotA && !/rvk/.test(a2.bak || ''), { money: a2.money, night: a2.night, same: a2.slot === slotA });
  // Paul sieht die Meldung
  await B.bringToFront(); await B.evaluate(() => { RVK.t = 0; }); await B.waitForFunction("revById('gethse').sv.h === 50", null, { timeout: 30000 }); await B.waitForTimeout(500);
  ok('Paul bekommt die Meldung', true, await B.evaluate(() => SMSLOG.slice(0, 3).map(m => m.from + ': ' + m.text)));
  // Moritz öffnet die Runde wieder: zweite Nacht lädt den Online-Spielstand
  await A.bringToFront(); await A.evaluate(() => rvkMenu()); await A.waitForFunction('RVK.list && RVK.list.length === 1'); await A.evaluate(() => rvkEnter(RVK.list[0].code)); await A.waitForFunction('RVK.view === true');
  await A.screenshot({ path: path.join(OUT, 'rvk-8-runde.jpg'), type: 'jpeg', quality: 85 });
  await A.evaluate(() => rvkPlay()); await A.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 30000 });
  ok('zweite Nacht mit dem Online-Geld', await A.evaluate(() => G.money === 1777 && P.night === 1), await A.evaluate(() => ({ money: G.money, night: P.night })));
  await b.close(); process.exit(0);
})().catch(e => { console.log('TEST ABBRUCH', e.message.slice(0, 400)); process.exit(1); });
