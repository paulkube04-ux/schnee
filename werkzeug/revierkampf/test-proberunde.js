// the trial round without any server, and the career still working afterwards
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3];
http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'); fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : 'application/json' }); res.end(d); }); }).listen(8768);
const ok = (what, c, extra) => console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : ''));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync('/tmp/mp/node_modules/three/build/three.min.js');
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), pg = await ctx.newPage();
  await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8768')) return r.continue(); return r.abort(); });
  pg.on('pageerror', e => console.log('PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''));
  await pg.addInitScript(() => { try { localStorage.setItem('schneetreiben-xmas', 'nein'); } catch (e) { } });
  await pg.goto('http://localhost:8768/' + (process.argv[4] || 'index.html') + ''); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
  await pg.evaluate(() => { $('xask').hidden = true; P.tut = 2; P.night = 4; P.money = 900; P.g.owned.taxi = true; P.g.cur = 'taxi'; P.depotSeen = true; saveGame(false); clearTimeout(CL.t); renderTitle(); setInterval(() => { if (RVK.sendT > 0) RVK.sendT = 0; }, 500); });
  const slot0 = await pg.evaluate(() => localStorage.getItem(SLOTKEY + SLOT));
  await pg.evaluate(() => $('t-rvk').click()); await pg.waitForTimeout(300);
  await pg.screenshot({ path: path.join(OUT, 'probe-1-menue.jpg'), type: 'jpeg', quality: 85 });
  await pg.evaluate(() => { [...document.querySelectorAll('#rvk button')].find(x => /Proberunde/.test(x.textContent)).click(); }); await pg.waitForTimeout(200);
  await pg.evaluate(() => { [...document.querySelectorAll('.rvk-eck button')].find(x => x.textContent === 'Kollwitzplatz').click(); }); await pg.waitForTimeout(100);
  await pg.screenshot({ path: path.join(OUT, 'probe-2-zuhause.jpg'), type: 'jpeg', quality: 85 });
  await pg.evaluate(() => { document.querySelector('#rvk .rvk-ok').click(); }); await pg.waitForFunction('RVK.view === true'); 
  await pg.evaluate(() => { document.querySelector('#rvk .rvk-go').click(); }); await pg.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 30000 }); await pg.waitForTimeout(1500);
  ok('Proberunde läuft', await pg.evaluate(() => G.money === 900 && revAt(PL.x, PL.y).id === 'kollwitz' && G.rev.runners.length >= 14), await pg.evaluate(() => ({ money: G.money, at: revAt(PL.x, PL.y).id, runners: G.rev.runners.length })));
  await pg.screenshot({ path: path.join(OUT, 'probe-3-start.jpg'), type: 'jpeg', quality: 85 });
  // einen Läufer abziehen, wie im Spiel: Dialog öffnen und "Abziehen"
  const rid = await pg.evaluate(() => { const f = G.rev.runners.find(x => x.r.id === 'wasser') || G.rev.runners[0]; dlgRunner(f); return f.r.id; }); await pg.waitForTimeout(300);
  await pg.screenshot({ path: path.join(OUT, 'probe-4-laeufer.jpg'), type: 'jpeg', quality: 85 });
  await pg.evaluate(() => { [...document.querySelectorAll('#dialog button')].find(x => /Abziehen/.test(x.textContent)).click(); }); await pg.waitForTimeout(800);
  ok('Abziehen senkt die Ecke und löst die Jagd aus', await pg.evaluate(id => revHold(revById(id)) === 95 && !!G.rev.chase, rid), await pg.evaluate(id => ({ h: revHold(revById(id)), chase: !!G.rev.chase && G.rev.chase.crew }), rid));
  // die Ecke leer spielen
  try { await pg.waitForFunction('RVK.q.length === 0 && !RVK.busy', null, { timeout: 20000 }); } catch (e) { console.log('DBG', JSON.stringify(await pg.evaluate(() => ({ q: RVK.q.map(x => x.d), busy: RVK.busy, sendT: RVK.sendT, t: RVK.t, gt: G.t, mode: G.mode, live: G.live, dlg: !!DLG, rvk: G.rvk, mock: RVK.mock, code: RVK.code, st: rvkMock('rk_stand', {}).err || 'ok' })))); throw e; }
  await pg.evaluate(() => { const x = !$('dialog').hidden && [...document.querySelectorAll('#dialog button')].find(y => /Weiterfahren|Hinterher/.test(y.textContent)); if (x) x.click(); }); await pg.waitForTimeout(300);
  for (let i = 0; i < 6; i++) { if (!(await pg.evaluate(() => { if (G.mode !== 'info') return false; const x = document.querySelector('#info button'); if (x) x.click(); return true; }))) break; await pg.waitForTimeout(300); }
  console.log('nach dem Abziehen:', JSON.stringify(await pg.evaluate(() => ({ dlg: !!DLG, mode: G.mode, loot: !!G.rev.loot, toasts: [...document.querySelectorAll('#toasts > *')].map(t => t.textContent).slice(-3) }))));
  await pg.evaluate(id => { G.rev.chase && abzEnd(false); const o = rvkMockLoad(); o.ecken.find(k => k.e === id).h = 5; rvkMockSave(o); RVK.t = 0; }, rid); await pg.waitForFunction(id => revHold(revById(id)) === 5, rid, { timeout: 20000 });
  await pg.evaluate(id => revHit(revById(id), 6), rid); await pg.waitForFunction(id => P.rvo[id] === 1, rid, { timeout: 20000 }); await pg.waitForTimeout(800);
  ok('Ecke übernommen', true, await pg.evaluate(() => ECKEN.filter(revMine).map(e => e.n)));
  await pg.evaluate(() => { toggleMap(); }); await pg.waitForTimeout(1200); await pg.screenshot({ path: path.join(OUT, 'probe-5-karte.jpg'), type: 'jpeg', quality: 88 }); await pg.evaluate(() => { toggleMap(); });
  await pg.evaluate(() => endShift('frueh')); await pg.waitForTimeout(800); await pg.evaluate(() => toTitle()); await pg.waitForTimeout(400);
  const t = await pg.evaluate(() => ({ same: null, slot: localStorage.getItem(SLOTKEY + SLOT), rvk: !!G.rvk, four: REVIERE === REV4, money: P.money, night: P.night, probe: !!rvkMockLoad().profil }));
  ok('Karriere-Spielstand unverändert, Proberunde gespeichert', t.slot === slot0 && !t.rvk && t.four && t.money === 900 && t.night === 4 && t.probe, { money: t.money, night: t.night, same: t.slot === slot0 });
  // Karriere danach: normale Nacht startet, vier Reviere
  await pg.evaluate(() => startShift(false)); await pg.waitForFunction("G.mode === 'play' || G.mode === 'info'", null, { timeout: 30000 }); await pg.waitForTimeout(1000);
  ok('Karriere-Nacht danach normal', await pg.evaluate(() => !G.rvk && REVIERE.length === 4 && careerOn() && revAt(PL.x, PL.y).id === 'helm' && G.money === 900), await pg.evaluate(() => ({ n: REVIERE.length, career: careerOn(), at: revAt(PL.x, PL.y).id, money: G.money, revOn: revOn() })));
  await b.close(); process.exit(0);
})().catch(e => { console.log('TEST ABBRUCH', e.message.slice(0, 400)); process.exit(1); });
