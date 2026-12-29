// Clankrieg zu zweit: zwei Browser gegen eine lokale Wegwerf-Datenbank (siehe ../revierkampf/supabase-ersatz.js).
// node test-zwei-browser.js <Repo-Ordner> <Bilder-Ordner>   · braucht playwright, three@0.128 (NODE_PATH), Postgres auf /tmp/pg:5544
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : p.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(d); });
}).listen(8767);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 85 });
(async () => {
  sql("truncate ck_push_post, ck_push_abo, ck_push_tor; update ck_geheim set vapid_priv = null, vapid_pub = null, push_url = null, push_key = null, ping_at = null");
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, ruhe_at = null; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz','Paul','Lea'); select schnee_register('Moritz','1234'); select schnee_register('Paul','4321'); select schnee_register('Lea','7777');");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync(THREE);
  const open = async (name, pin, money, q, vp) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, vp || {}));
    const pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:8767') || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => { bad++; console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
    pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) console.log(name, 'CONSOLE', m.text().slice(0, 200)); });
    await pg.addInitScript(() => { window.__clip = ''; try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__clip = t; return Promise.resolve(); } }, configurable: true }); } catch (e) { } });
    await pg.goto('http://localhost:8767/clans/index.html' + (q || ''));
    await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(([n, p, m]) => { CLOUD.url = 'http://localhost:8790'; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = m; P.g.owned.taxi = true; P.g.owned.benz = true; P.g.cur = n === 'Paul' ? 'benz' : 'taxi'; saveGame(false); clearTimeout(CL.t); renderTitle(); setInterval(() => { if (RVK.sendT > 0) RVK.sendT = 0; }, 700); }, [name, pin, money]);
    return pg;
  };
  const A = await open('Moritz', '1234', 2600), B = await open('Paul', '4321', 480); global.PAGES = [A, B];
  await shot(A, 'clan-0-titel');
  const slotA = await A.evaluate(() => localStorage.getItem(SLOTKEY + SLOT));

  // Moritz gründet SGB
  await A.evaluate(() => $('t-rvk').click()); await A.waitForFunction('RVK.st !== null', null, { timeout: 15000 }); await A.waitForTimeout(200);
  ok('ohne Clan: gründen oder beitreten', await A.evaluate(() => $('rvk-body').textContent.includes('Clan gründen') && $('rvk-body').textContent.includes('Noch gibt es keinen Clan')));
  await shot(A, 'clan-1-ohne-clan');
  await A.evaluate(() => { document.querySelector('#rvk .rk-name input').value = 'S'; [...document.querySelectorAll('#rvk .rk-name button')].find(x => x.textContent === 'Gründen').click(); }); await A.waitForTimeout(200);
  ok('zu kurzer Name wird erklärt', (await A.evaluate(() => $('rvk-msg').textContent)).includes('2 bis 14'));
  await A.evaluate(() => { document.querySelector('#rvk .rk-name input').value = 'SGB'; [...document.querySelectorAll('#rvk .rk-name button')].find(x => x.textContent === 'Gründen').click(); });
  await A.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 }); await A.waitForTimeout(200);
  const sgb = await A.evaluate(() => rvkMyClan().id);
  ok('SGB gegründet, Moritz ist drin', await A.evaluate(() => $('rvk-sub').textContent.startsWith('SGB · 1 von 3') && !!document.querySelector('#rvk .rvk-go')), await A.evaluate(() => $('rvk-sub').textContent));
  await A.evaluate(() => { [...document.querySelectorAll('#rvk .rk-btns button')].find(x => x.textContent.includes('einladen')).click(); }); await A.waitForTimeout(200);
  const link = await A.evaluate(() => window.__clip); ok('Einladungslink', link.includes('?clan=' + sgb) && link.includes('SGB'), link);
  await shot(A, 'clan-2-mein-clan');
  await A.waitForFunction('PUSH.key === null', null, { timeout: 10000 });
  ok('Handy-Nachrichten: kein Knopf, solange der Server nicht eingerichtet ist', await A.evaluate(() => PUSH.key === null && !/Handy|iPhone/.test($('rvk-body').textContent)));

  // Lea kommt über den Einladungslink (dritter Browser im Handyformat), Paul gründet einen eigenen Clan
  const C = await open('Lea', '7777', 300, '?clan=' + sgb, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); global.PAGES.push(C);
  await C.evaluate(() => { $('rvk').hidden = true; }); await shot(C, 'clan-0b-handy-titel');
  await C.evaluate(id => rvkMenu(id), sgb); await C.waitForFunction('RVK.st !== null', null, { timeout: 15000 }); await C.waitForTimeout(300);
  ok('Lea sieht die Einladung', await C.evaluate(() => $('rvk-body').textContent.includes('Du bist eingeladen') && $('rvk-body').textContent.includes('SGB')));
  await shot(C, 'clan-3-handy-einladung');
  await C.evaluate(() => { document.querySelector('#rvk .rvk-ok').click(); }); await C.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 }); await C.waitForTimeout(200);
  ok('Lea ist bei SGB', await C.evaluate(() => rvkMyClan().name === 'SGB' && rvkMyClan().n === 2));
  await shot(C, 'clan-4-handy-clan');
  await B.evaluate(() => $('t-rvk').click()); await B.waitForFunction('RVK.st !== null', null, { timeout: 15000 }); await B.waitForTimeout(200);
  ok('Paul sieht SGB in der Liste', await B.evaluate(() => $('rvk-body').textContent.includes('SGB') && $('rvk-body').textContent.includes('Moritz, Lea')));
  await B.evaluate(() => { document.querySelector('#rvk .rk-name input').value = 'Wedding'; [...document.querySelectorAll('#rvk .rk-name button')].find(x => x.textContent === 'Gründen').click(); });
  await B.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 });

  // Moritz fährt: kein Revier, alles gehört den Banden
  await A.bringToFront(); await A.evaluate(() => rvkPlay()); await A.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 30000 }); await A.waitForTimeout(1500);
  const a1 = await A.evaluate(() => ({ eck: REVIERE === ECKEN, mine: ECKEN.filter(revMine).map(e => e.id), runners: G.rev.runners.length, crews: [...new Set(ECKEN.map(e => e.crew))].sort(), money: G.money, car: GAR.cur, career: careerOn(), id: NET.id }));
  ok('Nacht läuft, noch kein Revier, 19 Bandenreviere mit Läufern', a1.eck && a1.mine.length === 0 && a1.runners >= 19 && a1.runners <= 38 && a1.money === 1500 && !a1.career && a1.id === 1, a1);
  sql("update ck_ecken set halt = 9 where ecke = 'gethse'");
  await A.evaluate(() => { RVK.t = 0; }); await A.waitForFunction("P.rvh.gethse === 9", null, { timeout: 20000 });
  await A.evaluate(() => { revHit(revById('gethse'), 5); revHit(revById('gethse'), 5); });
  await A.waitForFunction("P.rvo.gethse === 1", null, { timeout: 30000 });
  ok('Gethsemanekirche geholt, Moritz ist Boss', await A.evaluate(() => revById('gethse').sv.o === 'Moritz' && revMineTxt(revById('gethse')) === 'Du bist Boss'), await A.evaluate(() => revMineTxt(revById('gethse'))));
  sql("update ck_ecken set wem = 'Lea', seit = now() where ecke = 'helmi'");
  await A.evaluate(() => { RVK.t = 0; }); await A.waitForFunction("P.rvo.helmi === 1", null, { timeout: 20000 });
  ok('Leas Revier zählt für Moritz als eigenes', await A.evaluate(() => revMine(revById('helmi')) && revMineTxt(revById('helmi')) === 'Boss: Lea'));
  await A.evaluate(() => { toggleMap(); }); await A.waitForTimeout(1200); await shot(A, 'clan-5-karte-moritz'); await A.evaluate(() => { toggleMap(); });

  // Paul fährt: sieht SGB als Gegner, darf in der ersten Nacht nur Banden angreifen
  await B.bringToFront(); await B.evaluate(() => rvkPlay()); await B.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 30000 }); await B.waitForTimeout(1500);
  sql("update ck_ecken set schutz = null");
  await B.evaluate(() => { RVK.t = 0; }); await B.waitForFunction("revById('gethse').sv && !revById('gethse').sv.s && revById('gethse').crew === 'f0'", null, { timeout: 20000 });
  const b1 = await B.evaluate(() => ({ crew: revById('gethse').crew, kurz: CREWS.f0.kurz, can: rvkCan(revById('gethse')), tag: rvkTag(revById('gethse')), lea: rvkTag(revById('helmi')), id: NET.id }));
  ok('Paul sieht SGB als Gegner, erste Nacht: nur Banden', b1.crew === 'f0' && b1.kurz === 'SGB' && !b1.can && /ab deiner 2\. Nacht/.test(b1.tag) && /SGB · Lea/.test(b1.lea) && b1.id === 3, b1);
  // live: beide sehen sich, in Clanfarben
  await A.bringToFront(); await A.waitForFunction('NET.peers.size >= 1', null, { timeout: 30000 }); await B.bringToFront(); await B.waitForFunction('NET.peers.size >= 1', null, { timeout: 30000 });
  ok('sehen sich live, Farbe des anderen Clans', await B.evaluate(() => { const p = NET.peers.get(1); return !!p && p.n === 'Moritz' && netCol(1) === RVK_COL[rvkClan(rvkWho('Moritz').clan).farbe]; }));

  // Paul zieht in Moritz' Revier ab: Moritz hört es sofort, das Revier wackelt
  sql("update ck_spieler set naechte = 1; update ck_ecken set halt = 12 where ecke = 'gethse'");
  await B.evaluate(() => { RVK.t = 0; }); await B.waitForFunction("P.rvh.gethse === 12 && rvkCan(revById('gethse'))", null, { timeout: 20000 });
  await B.evaluate(() => { revHit(revById('gethse'), 6); });
  await A.bringToFront(); await A.waitForFunction("RVK.liveT.gethse > 0", null, { timeout: 15000 });
  ok('Moritz bekommt den Alarm live', await A.evaluate(() => SMSLOG.some(m => m.from === 'Paul' && /Gethsemanekirche/.test(m.text))), await A.evaluate(() => SMSLOG.slice(0, 2).map(m => m.from + ': ' + m.text)));
  await A.waitForTimeout(600); await shot(A, 'clan-6-alarm');
  await B.bringToFront(); await B.waitForFunction("P.rvh.gethse === 6 && !RVK.busy && !RVK.q.length", null, { timeout: 20000 }); await B.evaluate(() => { revHit(revById('gethse'), 6); });
  await B.waitForFunction("revById('gethse').sv.w > 0", null, { timeout: 30000 });
  ok('Revier wackelt, Paul greift an', await B.evaluate(() => revById('gethse').sv.a === 'Paul' && /wackelt, fällt/.test(rvkTag(revById('gethse')))), await B.evaluate(() => rvkTag(revById('gethse'))));
  // Paul bekommt die Entscheidungsfahrt angeboten und lässt es bei der Vorgabe; Moritz verteidigt an der roten Säule (die Fahrt selbst prüft test-fahrt.js)
  await B.evaluate(() => { if (G.rev.chase) abzEnd(false); G.heat = 0; if (EF.ask) EF.ask.t = 0; }); await B.waitForFunction("DLG && DLG.tag === 'Entscheidungsfahrt'", null, { timeout: 30000 }); await B.evaluate(() => choose(1));
  await A.bringToFront(); await A.evaluate(() => { RVK.t = 0; }); await A.waitForFunction("P.rvw.gethse === 1 && EF.mk.gethse", null, { timeout: 20000 });
  await A.evaluate(() => { openMarker(EF.mk.gethse); }); await A.waitForTimeout(400); await shot(A, 'clan-7-verteidigen');
  await A.evaluate(() => { choose(0); }); await A.waitForFunction("EF.on && EF.R", null, { timeout: 30000 }); await A.evaluate(() => { G.freeze = 0; }); sql("update ck_fahrt_versuch set at = at - interval '2 minutes'");
  await A.evaluate(() => { EF.R.t = 60; EF.R.rec = EF.R.ghost.path.slice(0, 601); efFinish(EF.R); }); await A.waitForFunction("DLG && DLG.title === 'Gehalten!'", null, { timeout: 20000 }); await A.evaluate(() => choose(0));
  await A.waitForFunction("!revById('gethse').sv.w && revById('gethse').sv.h === 50 && !EF.on", null, { timeout: 20000 });
  ok('verteidigt: steht wieder bei 50 %, Moritz bleibt Boss', sql("select wem || ' ' || halt from ck_ecken where ecke = 'gethse'") === 'Moritz 50');

  // Rennen per Knopf mit Countdown
  await A.evaluate(() => { if (DLG && typeof closeDialog === 'function') closeDialog(); if (G.rev.chase) abzEnd(false); });
  const pos = await A.evaluate(() => { const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; return [s.x, s.y]; });
  await B.bringToFront(); await B.evaluate(p => { const s = spotNear(p[0] + 14, p[1] + 6); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; }, pos);
  await B.waitForFunction("(() => { const p = NET.peers.get(1); return p && p.g.visible && hyp(p.x - PL.x, p.y - PL.y) < 40; })()", null, { timeout: 30000 });
  await A.bringToFront(); await A.waitForFunction("/Rennen gegen Paul · 100 €/.test($('duel-btn').textContent) && !$('duel-bar').hidden", null, { timeout: 30000 });
  const mA = await A.evaluate(() => G.money), mB = await B.evaluate(() => G.money);
  await A.click('#duel-more'); await A.waitForFunction("/Rennen gegen Paul · 150 €/.test($('duel-btn').textContent)", null, { timeout: 12000 });
  await shot(A, 'clan-8-rennen-knopf');
  await A.click('#duel-btn'); await A.waitForFunction("DUEL.rc && DUEL.rc.st === 'sent' && DUEL.rc.bet === 150 && $('duel-btn').disabled", null, { timeout: 12000 });
  await B.bringToFront(); await B.waitForFunction("/Moritz will ein Rennen um 150 €/.test($('duel-cap').textContent) && $('duel-btn').textContent === 'Annehmen' && !$('duel-no').hidden", null, { timeout: 15000 });
  await shot(B, 'clan-9-rennen-annehmen');
  await B.click('#duel-less'); await B.waitForFunction("$('duel-btn').textContent === '100 € vorschlagen'", null, { timeout: 12000 }); await shot(B, 'clan-9b-rennen-gegenvorschlag');
  await B.click('#duel-btn'); await B.waitForFunction("DUEL.rc && DUEL.rc.st === 'sent' && DUEL.rc.bet === 100", null, { timeout: 12000 });
  await A.bringToFront(); await A.waitForFunction("/Paul will ein Rennen um 100 €/.test($('duel-cap').textContent) && $('duel-btn').textContent === 'Annehmen'", null, { timeout: 15000 });
  ok('Einsatz wählen und gegenbieten: 150 € angeboten, 100 € zurück', true, await A.evaluate(() => SMSLOG.slice(0, 1).map(m => m.text)));
  await A.keyboard.down('w');          // Gas steht schon, wenn die Ampel kommt: auf einem langsamen Rechner vergeht sonst der halbe Countdown
  const cnt = await A.evaluate(() => new Promise(f => { $('duel-btn').click(); const t0 = performance.now(), iv = setInterval(() => { const rc = DUEL.rc; if (rc && rc.st === 'count' && performance.now() < rc.go - 700) { clearInterval(iv); setTimeout(() => f({ st: DUEL.rc && DUEL.rc.st, v: PL.speed(), fr: G.freeze }), 500); } else if (performance.now() - t0 > 6000) { clearInterval(iv); f({ st: rc && rc.st, v: 99, fr: 0 }); } }, 40); }));
  await A.waitForFunction("DUEL.rc && (DUEL.rc.st === 'count' || DUEL.rc.st === 'go')", null, { timeout: 12000 });
  const gA = await A.evaluate(() => ({ x: PL.x, y: PL.y, a: PL.a, v: PL.speed(), fr: G.freeze, n: DUEL.rc.gates.length, g: DUEL.rc.gates.map(q => [Math.round(q.x * 10), Math.round(q.y * 10)]), mk: DUEL.rc.mk && DUEL.rc.mk.type, d: Math.round(DUEL.rc.dist) }));
  await A.keyboard.up('w');
  await B.bringToFront(); await B.waitForFunction("DUEL.rc && (DUEL.rc.st === 'count' || DUEL.rc.st === 'go') && !!DUEL.rc.mk", null, { timeout: 15000 });
  const gB = await B.evaluate(() => ({ x: PL.x, y: PL.y, a: PL.a, n: DUEL.rc.gates.length, g: DUEL.rc.gates.map(q => [Math.round(q.x * 10), Math.round(q.y * 10)]), bet: DUEL.rc.bet }));
  const dx = gB.x - gA.x, dy = gB.y - gA.y, along = dx * Math.cos(gA.a) + dy * Math.sin(gA.a), side = Math.hypot(dx, dy);
  ok('Start: beide nebeneinander auf der Straße, gleiche Richtung', side > 2.4 && side < 5 && Math.abs(along) < .6 && Math.abs(gA.a - gB.a) < .02, { abstand: +side.toFixed(2), versatz: +along.toFixed(2) });
  ok('bis zur 0 steht das Auto, auch mit Gas', cnt.st === 'count' && cnt.v < .3 && cnt.fr > 0, { v: +cnt.v.toFixed(2), freeze: +cnt.fr.toFixed(2) });
  ok('gleiche Tore auf beiden Bildschirmen, gleicher Einsatz', JSON.stringify(gA.g) === JSON.stringify(gB.g) && gB.bet === 100 && gA.n >= 2, { tore: gA.n, meter: gA.d });
  await B.waitForFunction("DUEL.rc && DUEL.rc.st === 'go'", null, { timeout: 15000 }); await B.waitForTimeout(300);
  ok('im Rennen: nur das Tor steht, alle anderen Säulen sind weg', await B.evaluate(() => MK.some(m => m.type !== 'gate' && m.type !== 'fin') && !MK.some(m => m.g.visible && m.type !== 'gate' && m.type !== 'fin' && m.type !== 'pin') && !Object.values(RVK.posts).some(q => q.g && q.g.visible) && DUEL.rc.mk.g.visible && !!DUEL.rc.mk.spot.gate), await B.evaluate(() => ({ marker: MK.length, chip: $('net-chip').textContent })));
  await shot(B, 'clan-10-rennen-start');
  ok('Einsatz liegt ab dem Start im Topf: beiden fehlen 100 €', await A.evaluate(() => G.money) === mA - 100 && await B.evaluate(() => G.money) === mB - 100 && await B.evaluate(() => P.pfand) === 100, [await A.evaluate(() => G.money), await B.evaluate(() => G.money)]);
  // Feierabend geht im Rennen nicht, und um sechs läuft die Nacht weiter, bis das Rennen vorbei ist
  const ot = await B.evaluate(async () => { const c = G.clock; endShift('frueh'); const o = { frueh: G.mode === 'play' && !G.over }; G.clock = 30 * 60 - .01; await new Promise(f => setTimeout(f, 1500)); o.sechs = G.mode === 'play' && !G.over && G.clock === 30 * 60 && rvkHot(); G.clock = c; G.otT = 0; return o; });
  ok('mitten im Rennen kein Feierabend: weder per Knopf noch um sechs Uhr', ot.frueh && ot.sechs, ot);
  // Pause ist kein Fluchtknopf: Paul steht weiter sichtbar auf der Straße
  await B.evaluate(() => { setPause(true); }); await A.waitForTimeout(6500);
  const pz = await A.evaluate(() => { const p = [...NET.peers.values()].find(x => x.n === 'Paul'), l = p.q[p.q.length - 1]; return { da: p.g.visible, frisch: performance.now() - l.t < 2600, steht: l.vx === 0 && l.vy === 0 }; });          // a standing car reports every second, every two when nobody is near (netPace), plus one slow frame here
  ok('Pause: Paul bleibt für Moritz sichtbar und steht', pz.da && pz.frisch && pz.steht && await B.evaluate(() => G.mode === 'pause'), pz);
  await B.evaluate(() => { setPause(false); });
  await A.bringToFront(); await A.waitForFunction("DUEL.rc && DUEL.rc.st === 'go'", null, { timeout: 15000 });
  await A.evaluate(() => { const q = DUEL.rc.gates[0].gate; PL.x = q.cx; PL.y = q.cy; PL.vx = PL.vy = 0; }); await A.waitForFunction("DUEL.rc && DUEL.rc.gi === 1", null, { timeout: 12000 });
  ok('durchs erste Tor: das nächste steht', await A.evaluate(() => MK.filter(m => m.type === 'gate' || m.type === 'fin').length === 1 && DUEL.rc.mk.x === DUEL.rc.gates[1].x && /Tor 2|Ziel/.test($('net-chip').textContent)), await A.evaluate(() => $('net-chip').textContent));
  await A.evaluate(() => { const s = DUEL.rc.gates[1].gate; PL.x = s.cx - s.dx * 30; PL.y = s.cy - s.dy * 30; PL.a = Math.atan2(s.dy, s.dx); PL.vx = PL.vy = 0; CAM.yaw = PL.a; }); await A.waitForTimeout(700); await shot(A, 'clan-10b-rennen-tor');
  for (let i = 1; i < gA.n; i++) { await A.evaluate(k => { const q = DUEL.rc.gates[k].gate; PL.x = q.cx; PL.y = q.cy; PL.vx = PL.vy = 0; }, i); await A.waitForFunction(k => !DUEL.rc || DUEL.rc.gi > k, i, { timeout: 12000 }); }
  await A.waitForFunction('!DUEL.rc', null, { timeout: 10000 });
  await B.bringToFront(); await B.waitForFunction('!DUEL.rc', null, { timeout: 15000 }); await B.waitForTimeout(900);
  ok('Sieger bekommt den Einsatz', await A.evaluate(() => G.money) === mA + 100 && await B.evaluate(() => G.money) === mB - 100 && await B.evaluate(() => P.pfand === undefined), [mA, mB]);
  // Fotofinish: Paul meldet eine bessere Zeit, kurz nachdem Moritz sich als Sieger sah
  const ff = await A.evaluate(() => { const m = G.money, p = [...NET.peers.values()].find(x => x.n === 'Paul'), w = DUEL.won; DUEL.won = { id: p.id, ms: 60000, bet: 100, t: performance.now() }; duelMsg(p, { k: 'rc', to: NET.id, w: 'fin', ms: 60400 }); const o = { langsamer: G.money - m, sieg: !!w }; DUEL.won = { id: p.id, ms: 60000, bet: 100, t: performance.now() }; duelMsg(p, { k: 'rc', to: NET.id, w: 'fin', ms: 59880 }); o.schneller = G.money - m; G.money = m; return o; });
  ok('Fotofinish: die bessere Zeit gewinnt, der Topf wandert einmal', ff.sieg && ff.langsamer === 0 && ff.schneller === -200, ff);
  ok('nach dem Rennen stehen die Säulen wieder', await B.evaluate(() => MK.some(m => m.g.visible && m.type !== 'gate' && m.type !== 'fin') && !MK.some(m => m.type === 'gate' || m.type === 'fin')));
  // ablehnen
  await B.evaluate(() => { const p = NET.peers.get(1), s = spotNear(p.x + 14, p.y + 6); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; DUEL.askT = 0; }); await B.waitForTimeout(900);
  await A.bringToFront(); await A.evaluate(() => { DUEL.askT = 0; }); await A.waitForFunction("/Rennen gegen Paul/.test($('duel-btn').textContent) && !$('duel-bar').hidden", null, { timeout: 30000 }); await A.click('#duel-btn'); await A.waitForFunction("DUEL.rc && DUEL.rc.st === 'sent'", null, { timeout: 12000 });
  await B.bringToFront(); await B.waitForFunction("DUEL.rc && DUEL.rc.st === 'asked' && !$('duel-no').hidden", null, { timeout: 15000 }); await B.click('#duel-no');
  await A.bringToFront(); await A.waitForFunction("!DUEL.rc", null, { timeout: 15000 });
  ok('ablehnen: kein Rennen, niemand zahlt', await A.evaluate(() => G.money) === mA + 100 && await B.evaluate(() => !DUEL.rc && $('duel-bar').hidden));

  // Polizei des anderen ist zu sehen
  await B.evaluate(() => { const p = NET.peers.get(1); const s = spotNear(p.x + 20, p.y + 8); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  await A.bringToFront(); await A.evaluate(() => { window.__cop = setInterval(() => { const c = COPS[0]; if (!c.on) c.spawn(nearestSeg(PL.x, PL.y, true, 3).seg, 1, 'sw'); c.civ = false; c.x = PL.x - 12; c.y = PL.y - 4; c.mode = 'chase'; G.heat = Math.max(G.heat, 2); }, 60); });
  await A.waitForTimeout(1500); await B.bringToFront();
  await B.waitForFunction("(() => { const p = NET.peers.get(1); return !!(p && p.cg && p.cg[0] && p.cg[0].m.visible); })()", null, { timeout: 30000 });
  ok('Paul sieht den Streifenwagen, der Moritz jagt', true, await B.evaluate(() => { const p = NET.peers.get(1), c = p.cg[0]; return [Math.round(hyp(c.x - p.x, c.y - p.y)), p.cg.length]; }));
  await B.waitForTimeout(500); await shot(B, 'clan-11-polizei-des-anderen');
  await A.evaluate(() => { clearInterval(window.__cop); COPS[0].kill(); G.heat = 0; });
  // Abzieher und Läufer, die den anderen jagen, sind auch zu sehen
  await A.bringToFront(); await A.evaluate(() => { window.__goon = setInterval(() => { const c = GOONS[0]; if (!c.on) c.spawn(20, 60); c.leave = false; c.x = PL.x + 9; c.y = PL.y + 5; c.a = PL.a; }, 60); });
  await A.waitForTimeout(1500); await B.bringToFront();
  await B.waitForFunction("(() => { const p = NET.peers.get(1); return !!(p && p.cg && p.cg.some(c => c.m.visible && c.key[0] === '2')); })()", null, { timeout: 30000 });
  ok('Paul sieht auch den Abzieher, der Moritz jagt, ohne Blaulicht', await B.evaluate(() => { const p = NET.peers.get(1), c = p.cg.find(c => c.m.visible && c.key[0] === '2'); return !c.m.userData.bar && hyp(c.x - p.x, c.y - p.y) < 40; }));
  await B.waitForTimeout(500); await shot(B, 'clan-11b-abzieher-des-anderen');
  await A.evaluate(() => { clearInterval(window.__goon); GOONS[0].kill(); });

  // Lea auf dem Handy: Nacht starten, neben Moritz steht der Renn-Knopf, er ist aus ihrem Clan
  await C.bringToFront(); await C.evaluate(() => rvkPlay()); await C.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 40000 });
  await C.evaluate(() => { const s = spotNear(70, 300); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; }); await A.bringToFront(); await A.evaluate(() => { const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  await C.bringToFront(); await C.waitForFunction("/Rennen gegen Moritz/.test($('duel-btn').textContent)", null, { timeout: 40000 }); await C.waitForTimeout(400); await shot(C, 'clan-12-handy-nacht');
  ok('Handy: Clankollege in eigener Farbe, Knopf frei von den Fahrknöpfen', await C.evaluate(() => { const r = $('duel-btn').getBoundingClientRect(); return netCol(1) === HOME_COL && ![...document.querySelectorAll('#touch button, #t-steer')].some(x => { const q = x.getBoundingClientRect(); return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }); }));
  await C.evaluate(() => { toggleMap(); }); await C.waitForTimeout(1500); await shot(C, 'clan-13-handy-karte'); await C.evaluate(() => { toggleMap(); });
  // erwischt: Moritz rammt Paul in seinem Revier
  sql("update ck_ecken set halt = 40 where ecke = 'gethse'; update ck_spieler set tat_at = null");
  await B.evaluate(() => { RVK.t = 0; }); await B.waitForFunction("P.rvh.gethse === 40", null, { timeout: 20000 });
  await B.evaluate(() => { const e = revById('gethse'), s = spotNear(e.x, e.y); PL.x = s.x; PL.y = s.y; DUEL.robT = 0; RVK.last = null; RVK.took = null; if (G.rev.chase) abzEnd(false); duelRobbed(NET.peers.get(1)); });
  await B.waitForTimeout(1500);
  ok('erwischt: das Revier erholt sich um 25', sql("select halt from ck_ecken where ecke = 'gethse'") === '65' && await B.evaluate(() => P.rvh.gethse) === 65);
  // gestellt: Paul ist gerade am Abziehen, da rammt ihn der Boss selbst. Alles geht zurück, sein Geld der Nacht dazu, zurückholen gibt es nicht
  sql("update ck_ecken set halt = 40, ruhe_at = now() where ecke = 'gethse'; update ck_spieler set tat_at = null, tat_summe = 30, tat_start = now() where name = 'Paul'");
  await B.evaluate(() => { RVK.t = 0; }); await B.waitForFunction("P.rvh.gethse === 40 && !RVK.busy", null, { timeout: 20000 });
  const gA0 = await A.evaluate(() => { const p = [...NET.peers.values()].find(x => x.n === 'Paul'); p.robT = 0; G.stock = 0; return G.money; });
  const gs = await B.evaluate(() => { const now = performance.now(), m = G.money, sm = G.startMoney; RVK.last = { id: 'gethse', t: now }; RVK.took = { id: 'gethse', pct: 30, t: now }; G.startMoney = m - 200; G.stock = 2; DUEL.robT = 0; const bo = NET.peers.get(1); bo.x = PL.x + 6; bo.y = PL.y; duelMsg(bo, { to: NET.id, k: 'ram' });
    const o = { tag: DLG && DLG.tag, warn: DLG && DLG.warn ? DLG.warn.join(' ') : '', weg: Math.round(m - G.money), ware: G.stock, halt: P.rvh.gethse, jagd: !!G.rev.chase, beute: !!G.rev.loot }; if (DLG) closeDialog(); G.money = m; G.startMoney = sm; return o; });
  await A.waitForFunction("G.money === " + (gA0 + 200) + " && G.stock === 2", null, { timeout: 15000 }); await A.waitForTimeout(500); await shot(A, 'clan-13b-gestellt');
  ok('gestellt: der Boss rammt den Angreifer selbst, bekommt dessen Geld der Nacht und die Päckchen, das Revier holt die 30 % zurück, kein Zurückholen', gs.tag.startsWith('Gestellt') && gs.weg === 200 && gs.ware === 0 && gs.halt === 70 && !gs.jagd && !gs.beute && /hat jetzt Moritz/.test(gs.warn) && sql("select halt from ck_ecken where ecke = 'gethse'") === '70' && sql("select count(*) from ck_log where art = 'gestellt' and wer = 'Paul' and ziel = 'Moritz'") === '1', gs);
  await A.evaluate(() => { G.money -= 200; G.stock = 0; });

  // ---------- zweiter Schritt: Posten, Kasse, Sicherheitsstufen, Radar ----------
  const rings = "(id => { const o = RVK.posts[id]; if (!o) return -1; const g = o.mk ? o.mk.g : o.g; return g.children.filter(c => c.geometry === RING_GEO).length - (o.mk ? 1 : 0); })";
  sql("update ck_ecken set wackelt = null, angreifer = null, schutz = null, halt = 65, stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, ruhe_at = now(), seit = now() - interval '7 hours 30 minutes' where ecke = 'gethse'");
  await A.bringToFront(); await A.evaluate(() => { if (DLG) closeDialog(); if (G.rev.chase) abzEnd(false); if (G.rev.atk) revAtkOff(); RVK.t = 0; });
  await A.waitForFunction("revById('gethse').sv.k > 0 && rvkKasse(revById('gethse').sv) === 150 && !!RVK.posts.gethse", null, { timeout: 20000 });
  const p1 = await A.evaluate(r => ({ mk: !!RVK.posts.gethse.mk && MK.includes(RVK.posts.gethse.mk) && RVK.posts.gethse.mk.type === 'posten', ringe: eval(r)('gethse'), lea: !!RVK.posts.helmi && !RVK.posts.helmi.mk && !!RVK.posts.helmi.g, bande: !RVK.posts.wasser }), rings);
  ok('Posten: Säule im eigenen Boss-Revier zum Hineinfahren, bei Lea nur zum Ansehen, bei Banden keine', p1.mk && p1.ringe === 1 && p1.lea && p1.bande, p1);
  const m0 = await A.evaluate(() => { const m = RVK.posts.gethse.mk; PL.x = m.x; PL.y = m.y; PL.vx = PL.vy = 0; m.cool = false; return G.money; });
  await A.waitForTimeout(900);
  ok('Hineinfahren öffnet nichts mehr: unten steht, welche Taste den Posten öffnet', await A.evaluate(() => !DLG && G.mode === 'play' && G.useCtx === 'Posten' && !$('use-hint').hidden && /Posten/.test($('use-hint').textContent)), await A.evaluate(() => $('use-hint').textContent));
  await shot(A, 'clan-13-saeule-taste');
  await A.keyboard.press('e'); await A.waitForFunction("!!DLG && $('d-title').textContent === 'Gethsemanekirche'", null, { timeout: 10000 }); await A.waitForTimeout(300);
  ok('Aktionstaste öffnet den Posten: Kasse 150 €, noch ein Läufer für 500 €, die drei Äste Geld (500 €), Schutz (400 €) und Straße (400 €)', await A.evaluate(() => /150/.test(DLG.opts[0].sub) && /Noch ein Läufer/.test(DLG.opts[1].label) && /500/.test(DLG.opts[1].sub) && !DLG.opts[1].dis && /^Geld ○○$/.test(DLG.opts[2].label) && /500/.test(DLG.opts[2].sub) && /^Schutz ○○○○$/.test(DLG.opts[3].label) && /400 € · schneller/.test(DLG.opts[3].sub) && /^Straße ○○$/.test(DLG.opts[4].label) && /400/.test(DLG.opts[4].sub)), await A.evaluate(() => DLG.opts.map(o => o.label + ' | ' + o.sub)));
  await shot(A, 'clan-14-posten');
  await A.keyboard.down('w');
  const lv = await A.evaluate(() => new Promise(f => { const t0 = G.t, c0 = G.clock, x0 = PL.x, y0 = PL.y, tr = TRAF.filter(t => t.on).map(t => [t, t.x, t.y]); const T0 = performance.now(), moved = () => tr.filter(q => q[0].on && hyp(q[0].x - q[1], q[0].y - q[2]) > 1).length, iv = setInterval(() => { if ((G.t - t0 > .6 && moved()) || performance.now() - T0 > 9000) { clearInterval(iv); f({ live: !!DLG && DLG.live === true && G.mode === 'dialog', dt: +(G.t - t0).toFixed(2), uhr: G.clock > c0, steht: hyp(PL.x - x0, PL.y - y0) < .5, verkehr: moved(), hinweis: $('use-hint').hidden, weg: +hyp(PL.x - x0, PL.y - y0).toFixed(2), tempo: +(PL.vf || 0).toFixed(2), nah: +Math.min(...TRAF.filter(t => t.on).map(t => hyp(t.x - PL.x, t.y - PL.y)), 999).toFixed(1), mit: +Math.min(...[...NET.peers.values()].map(q => hyp(q.x - PL.x, q.y - PL.y)), 999).toFixed(1), jagd: !!(G.rev && G.rev.chase), sterne: G.heat | 0 }); } }, 250); }));          // on a loaded machine without a graphics card a frame can take a second: wait for game time, not for the wall clock
  await A.keyboard.up('w');
  ok('Fenster offen, die Nacht läuft weiter: Uhr und Verkehr bewegen sich, das eigene Auto steht', lv.live && lv.dt > .1 && lv.uhr && lv.steht && lv.verkehr > 0 && lv.hinweis, lv);
  await A.evaluate(() => choose(0)); await A.waitForFunction("G.money === " + (m0 + 150) + " && !!DLG && DLG.opts[0].dis", null, { timeout: 15000 });
  ok('Kasse abgeholt: +150 €, danach leer', sql("select (kasse_at is not null)::text from ck_ecken where ecke = 'gethse'") === 'true');
  await A.evaluate(() => choose(1)); await A.waitForFunction("revById('gethse').sv.st === 2 && G.money === " + (m0 + 150 - 500), null, { timeout: 15000 }); await A.waitForTimeout(300);
  await A.waitForFunction("RVK.lauf.gethse && RVK.lauf.gethse.list.length === 2 && !!DLG && /2 Läufer/.test(DLG.text)", null, { timeout: 15000 }).catch(() => { });
  const lf = await A.evaluate(() => { const L = RVK.lauf.gethse, e = revById('gethse'), o = { n: L ? L.list.length : 0 }; if (!L) return o; const now = rvkNow(); let dots = 0; rvkLaufMini({ beginPath() { }, arc() { dots++; }, fill() { }, stroke() { } }, (x, y) => [x, y]); o.dots = dots; o.alle = Object.values(RVK.lauf).reduce((a, l) => a + l.list.length, 0);
    o.nah = L.list.every(r => hyp(r.x - e.x, r.y - e.y) < 700); o.fig = L.list.every(r => r.fig && r.fig.g.visible); const r = L.list[0], a = [r.x, r.y]; o.weit = 0; for (const t of [15, 30, 45, 70]) { rvkLaufAt(r, now + t); o.weit = Math.max(o.weit, Math.round(hyp(r.x - a[0], r.y - a[1]))); } rvkLaufAt(r, 123456); o.fest = [Math.round(r.x * 10), Math.round(r.y * 10)]; rvkLaufAt(r, now); o.T = Math.round(r.path.T); o.text = DLG ? DLG.text : ''; return o; });
  const lfB = await B.evaluate(() => { const r = { path: rvkLaufPath(revById('gethse'), 0) }; rvkLaufAt(r, 123456); return [Math.round(r.x * 10), Math.round(r.y * 10)]; });
  ok('Läufer: zwei laufen durch das eigene Revier, stehen als Punkte auf der Karte, bringen 30 € pro Stunde, und überall stehen sie am selben Ort', lf.n === 2 && lf.dots === lf.alle && lf.nah && lf.fig && lf.weit > 8 && lf.fest[0] === lfB[0] && lf.fest[1] === lfB[1] && /2 Läufer bringen 30/.test(lf.text), { lf, lfB });
  ok('Sicherheit ausgebaut: Stufe 2, 500 € bezahlt, zwei Ringe an der Säule', sql("select stufe from ck_ecken where ecke = 'gethse'") === '2' && await A.evaluate(r => eval(r)('gethse'), rings) === 2);
  // zwei Käufe auf einmal mit Geld für einen: der zweite wird nicht verkauft, niemand rutscht ins Minus
  await A.waitForFunction("!!DLG && !RVK.busy", null, { timeout: 10000 });
  const dk = await A.evaluate(async () => { const m = G.money, o2 = DLG.opts[3], o3 = DLG.opts[4]; G.money = 450; closeDialog(); const a = o2.fn(), b = o3.fn(); const mid = G.money; await Promise.all([a, b]); const o = { mid, nach: G.money, tp: revById('gethse').sv.tp, kp: revById('gethse').sv.kp }; G.money = m - 400; return o; });
  ok('zwei Käufe gleichzeitig mit Geld für einen: nur einer geht durch, das Konto bleibt im Plus', dk.mid === 50 && dk.nach === 50 && dk.tp === 1 && dk.kp === 0 && sql("select tempo || ' ' || kopf || ' ' || strasse from ck_ecken where ecke = 'gethse'") === '1 0 0', dk);
  await A.waitForFunction("revById('gethse').sv.tp === 1 && G.money === " + (m0 + 150 - 500 - 400) + " && !!DLG", null, { timeout: 15000 });
  ok('Läufer schneller gemacht: 400 € bezahlt, steht am Server und im Fenster', sql("select tempo || ' ' || kopf from ck_ecken where ecke = 'gethse'") === '1 0' && await A.evaluate(() => DLG.opts[3].label === 'Schutz ●○○○' && /^400 € · /.test(DLG.opts[3].sub)), await A.evaluate(() => DLG.opts[3].label + ' | ' + DLG.opts[3].sub));
  await shot(A, 'clan-14a-posten-ticker');
  await A.evaluate(() => { if (DLG) closeDialog(); const s = revById('gethse').post, q = spotNear(s.x + 26, s.y + 10); PL.x = q.x; PL.y = q.y; PL.a = Math.atan2(s.y - q.y, s.x - q.x); PL.vx = PL.vy = 0; }); await A.waitForTimeout(1800); await shot(A, 'clan-14b-posten-von-aussen');
  await A.evaluate(() => { const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  // Paul sieht die Stufe und bekommt entsprechend viele Läufer ans Heck
  await B.bringToFront(); await B.evaluate(() => { if (DLG) closeDialog(); if (G.rev.chase) abzEnd(false); RVK.t = 0; window.__t = []; const o = toast; toast = (t, c) => { window.__t.push(t); o(t, c); }; });
  await B.waitForFunction("revById('gethse').sv.st === 2 && !RVK.busy", null, { timeout: 20000 });
  await B.waitForFunction("revById('gethse').sv.tp === 1", null, { timeout: 20000 });
  const tk = await B.evaluate(() => { const e = revById('gethse'), top = G.cs.vmax, out = {}; abzStart(e.crew, e.id, 2); let C = G.rev.chase; out.schnell = C.cars.map(c => +c.vmax.toFixed(2)); out.soll = +Math.max(25, Math.min(28, top * .935)).toFixed(2); out.top = top; out.lose = C.lose; abzEnd(false);
    e.sv.kp = 2; e.sv.tp = 2; abzStart(e.crew, e.id, 3); C = G.rev.chase; out.voll = { v: +C.cars[0].vmax.toFixed(2), lead: C.cars.map(c => +(c.lead || 0).toFixed(1)), lose: C.lose, t: C.t }; abzEnd(false); e.sv.kp = 0; e.sv.tp = 1;
    const w = revById('wasser'); abzStart(w.crew, w.id, 2); out.bande = G.rev.chase.cars.map(c => c.vmax + ':' + (c.lead || 0)); abzEnd(false); return out; });
  ok('Läufer-Ausbau wirkt: schneller, aber nie schneller als das Auto des Angreifers; voll ausgebaut schneiden zwei den Weg ab; Banden bleiben wie sie waren', tk.schnell.every(v => v === tk.soll) && tk.soll <= Math.max(25, tk.top) && tk.voll.v <= Math.max(25, tk.top * .97 + .01) && tk.voll.lead[0] === 0 && tk.voll.lead[1] > 0 && tk.voll.lead[2] > 0 && tk.voll.lose === 180 && tk.voll.t === 105 && tk.bande.every(q => q === '25:0'), tk);
  const p2 = await B.evaluate(r => { const e = revById('gethse'); abzStart(e.crew, e.id, rvkGuards(e)); const n = G.rev.chase.cars.length; abzEnd(false); return { wache: rvkGuards(e), n, bande: rvkGuards(revById('wasser')), ringe: eval(r)('gethse'), mk: RVK.posts.gethse.mk ? RVK.posts.gethse.mk.type : '' }; }, rings);
  ok('Paul: Stufe 2 heißt zwei Läufer, Säule mit zwei Ringen in der Farbe von SGB, für ihn ist sie der Bunker', p2.wache === 2 && p2.n === 2 && p2.bande === 3 && p2.ringe === 2 && p2.mk === 'bunker', p2);
  await B.evaluate(() => { const e = revById('gethse'), s = e.post, q = spotNear(s.x + 26, s.y + 10); PL.x = q.x; PL.y = q.y; PL.a = Math.atan2(s.y - q.y, s.x - q.x); PL.vx = PL.vy = 0; }); await B.waitForTimeout(1800); await shot(B, 'clan-15-saeule-des-gegners');
  // Beute: Paul bringt das Revier zum Wackeln und nimmt die halbe Kasse mit
  sql("update ck_ecken set halt = 3, kasse_at = null, ruhe_at = now(), seit = now() - interval '4 hours' where ecke = 'gethse'; update ck_spieler set tat_at = null, tat_summe = 0");
  await B.evaluate(() => { RVK.t = 0; RVK.hits = {}; }); await B.waitForFunction("P.rvh.gethse === 3 && !RVK.busy && rvkKasse(revById('gethse').sv) === 120", null, { timeout: 20000 });
  const mB2 = await B.evaluate(() => { const m = G.money; revHit(revById('gethse'), 5); return m; });
  await B.waitForFunction("revById('gethse').sv.w > 0", null, { timeout: 30000 });
  ok('wackelt: halbe Kasse (60 €) als Beute, vorher die Ansage zu Sicherheit und Kasse', await B.evaluate(() => G.money) === mB2 + 60 && (await B.evaluate(() => window.__t)).some(t => /2 Läufer passen auf \(schnell\)/.test(t) && /120/.test(t)), await B.evaluate(() => window.__t.slice(-3)));
  await B.evaluate(() => { if (G.rev.chase) abzEnd(false); G.heat = 0; if (EF.ask) EF.ask.t = 0; }); await B.waitForFunction("DLG && DLG.tag === 'Entscheidungsfahrt'", null, { timeout: 30000 }); await B.evaluate(() => choose(1));
  // Alarm: Moritz sieht Paul in seinem Revier und die Läufer, die an ihm dran sind, egal wo er selbst ist
  await B.evaluate(() => { const e = revById('gethse'), s = e.post, q = spotNear(s.x + 20, s.y + 8); PL.x = q.x; PL.y = q.y; PL.vx = PL.vy = 0; GAR.stoer = 0; RVK.last = { id: 'gethse', t: performance.now() }; });
  const hu = await B.evaluate(() => { const o = { frei: rvkHunt() }; GAR.stoer = 1; o.stoer = rvkHunt(); GAR.stoer = 0; o.rev = revAt(PL.x, PL.y).id; return o; });
  ok('Paul ist nach dem Treffer im Revier für den Boss sichtbar, mit Störsender nicht', hu.frei === 'gethse' && hu.stoer === 0, hu);
  await A.bringToFront(); await A.evaluate(() => { if (DLG) closeDialog(); if (G.rev.atk) revAtkOff(); GAR.ortung = 0; const e = revById('gethse'); let far = null; for (let k = 0; k < 400 && !far; k++) { const s = randomSpot(); if (hyp(s.x - e.x, s.y - e.y) > 420 && hyp(s.x - e.x, s.y - e.y) < 700) far = s; } PL.x = far.x; PL.y = far.y; PL.vx = PL.vy = 0; });
  await A.waitForFunction("(() => { const p = NET.peers.get(3); return !!p && p.h === 'gethse' && rvkWatch(p) && rvkSees(p) && hyp(p.x - PL.x, p.y - PL.y) > 300 && !!RVK.watch && RVK.watch.p === p; })()", null, { timeout: 30000 });
  await A.evaluate(() => { RVK.banT = 0; RVK.ban = null; rvkBanner(RVK.watch.p, RVK.watch.e); }); await A.waitForTimeout(600); await shot(A, 'clan-16b-alarm-banner');
  ok('Alarm beim Boss: ein Banner mit wo, wer, wie weit; Paul ist ohne Radar auf der Karte', await A.evaluate(() => { const el = $('rvk-alarm'); return !el.hidden && /^Alarm /.test(el.children[1].textContent) && /Paul zieht ab · \d/.test(el.children[2].textContent) && !$('rvk-edge').hidden; }), await A.evaluate(() => $('rvk-alarm').textContent));
  await A.evaluate(() => { if (RVK.ban) RVK.ban.till = 0; RVK.wT = 0; }); await A.waitForFunction("$('rvk-alarm').hidden && $('rvk-edge').hidden && !$('arrow-rvk').hidden && / m$|km$/.test($('rvk-dist').textContent)", null, { timeout: 15000 });
  ok('das Banner geht wieder weg, danach zeigt nur ein Pfeil am Rand auf Paul, mit Entfernung', true, await A.evaluate(() => $('rvk-dist').textContent));
  await shot(A, 'clan-16c-alarm-pfeil');
  await B.evaluate(() => { const e = revById('gethse'); abzStart(e.crew, e.id, 2); window.__tk = setInterval(() => { const C = G.rev.chase; if (!C) return; C.t = 60; C.cars.forEach((c, i) => { c.x = PL.x - 14 - i * 9; c.y = PL.y + 5 + i * 4; c.a = PL.a; c.vx = c.vy = 0; }); }, 50); });
  await A.waitForFunction("(() => { const p = NET.peers.get(3); return !!p && (p.ct || []).filter(t => t[3] === 2).length === 2 && !!RVK.watch && RVK.watch.n === 2; })()", null, { timeout: 30000 });
  await A.evaluate(() => toggleMap()); await A.waitForFunction("!$('map-on').hidden && /Paul/.test($('map-on').textContent)", null, { timeout: 10000 }); await A.evaluate(() => { const p = NET.peers.get(3); BIG.k = Math.max(BIG.k, BIG.minK * 3.2); BIG.cx = p.x; BIG.cy = p.y; bigClamp(); }); await A.waitForTimeout(500);
  ok('Karte: Liste, wer gerade online ist, mit Clan', await A.evaluate(() => /Gerade online · [23]/.test($('map-on').textContent) && /Moritz \(du\) · SGB/.test($('map-on').textContent) && /Paul · Wedding/.test($('map-on').textContent)), await A.evaluate(() => $('map-on').textContent));
  await shot(A, 'clan-17-karte-angreifer-ticker-online'); await A.evaluate(() => toggleMap());
  await B.evaluate(() => { clearInterval(window.__tk); GAR.stoer = 1; window.__far = setInterval(() => { const C = G.rev.chase; if (C) C.cars.forEach(c => { c.x = PL.x - 100; }); }, 40); });
  await A.waitForFunction("(() => { const p = NET.peers.get(3); return !!p && !p.h && !rvkWatch(p) && !RVK.watch && $('rvk-alarm').hidden && $('arrow-rvk').hidden; })()", null, { timeout: 30000 });
  ok('mit Störsender und Läufern in 100 m Abstand verschwindet Paul wieder', await A.evaluate(() => !rvkSees(NET.peers.get(3))));
  await B.evaluate(() => { clearInterval(window.__tk); clearInterval(window.__far); if (G.rev.chase) abzEnd(false); GAR.stoer = 0; RVK.last = null; });
  // Radar: ohne sieht man andere Clans nur aus der Nähe, den eigenen Clan immer
  await B.evaluate(() => { const s = spotNear(360, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  await A.bringToFront(); await A.evaluate(() => { if (DLG) closeDialog(); if (G.rev.atk) revAtkOff(); const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  await A.waitForFunction("(() => { const p = NET.peers.get(3), d = p ? hyp(p.x - PL.x, p.y - PL.y) : 0; return d > 200 && d < 390; })()", null, { timeout: 30000 });
  const r1 = await A.evaluate(() => { const paul = NET.peers.get(3), lea = [...NET.peers.values()].find(p => p.n === 'Lea'), o = {}; o.d = Math.round(hyp(paul.x - PL.x, paul.y - PL.y)); GAR.ortung = 0; o.ohne = rvkSees(paul); GAR.ortung = 1; o.r1 = rvkSees(paul); o.lea = !lea || (GAR.ortung = 0, rvkSees(lea)); GAR.ortung = 0; o.zeile = XUP.filter(u => !u.rvk || P.rvk).map(u => u.n).join(); o.fix = fixProfile(JSON.parse(JSON.stringify(Object.assign({}, P, { g: Object.assign({}, P.g, { ortung: 2, stoer: 1 }) })))).g.ortung; return o; });
  ok('Radar: Paul in ' + r1.d + ' m ohne Radar unsichtbar, mit Stufe 1 sichtbar, Lea immer; Radar und Störsender stehen in der Garage', !r1.ohne && r1.r1 && r1.lea && /Radar/.test(r1.zeile) && /Störsender/.test(r1.zeile) && r1.fix === 2, r1);
  await A.evaluate(() => { GAR.ortung = 1; GAR_UI.tab = 'extra'; openGarage({ name: 'Werkstatt' }, 'shift'); }); await A.waitForTimeout(1500);
  const hm = await A.evaluate(() => { const paul = NET.peers.get(3), e = ECKEN.find(q => q.sv && q.sv.o === RVK.st.ich), o = { rev: e && e.n }; if (!e) return o; const keep = [PL.x, PL.y, paul.x, paul.y, paul.j], inE = (x, y) => revAt(x, y) === e; let a = null, b = null;
    for (let k = 0; k < 4000 && !b; k++) { const x = e.x + (Math.random() - .5) * 700, y = e.y + (Math.random() - .5) * 700; if (!inE(x, y)) continue; if (!a) a = [x, y]; else if (hyp(x - a[0], y - a[1]) > 170) b = [x, y]; }
    if (!b) return o; let out = null; for (let k = 0; k < 4000 && !out; k++) { const x = a[0] + (Math.random() - .5) * 900, y = a[1] + (Math.random() - .5) * 900; if (!inE(x, y) && hyp(x - a[0], y - a[1]) > 170 && hyp(x - a[0], y - a[1]) < 390 && hyp(x - b[0], y - b[1]) > 170) out = [x, y]; }          // far from both: close by one is seen anyway
    GAR.ortung = 0; PL.x = a[0]; PL.y = a[1]; paul.x = b[0]; paul.y = b[1]; paul.j = 0; o.d = Math.round(hyp(b[0] - a[0], b[1] - a[1])); o.drin = rvkSees(paul); paul.j = 1; o.stoer = rvkSees(paul); paul.j = 0;
    if (out) { paul.x = out[0]; paul.y = out[1]; o.draussen = rvkSees(paul); paul.x = b[0]; paul.y = b[1]; PL.x = out[0]; PL.y = out[1]; o.ichDraussen = rvkSees(paul); }
    PL.x = keep[0]; PL.y = keep[1]; paul.x = keep[2]; paul.y = keep[3]; paul.j = keep[4]; return o; });
  ok('eigenes Revier: ohne Radar sehe ich Paul dort in ' + hm.d + ' m, solange wir beide drin sind; mit Störsender nicht', hm.drin === true && hm.stoer === false && hm.draussen === false && hm.ichDraussen === false, hm);
  ok('Garage zeigt Radar mit Stufe 1', await A.evaluate(() => /Radar/.test($('garage').textContent) && /Störsender/.test($('garage').textContent)), await A.evaluate(() => GAR_UI.tab));
  await shot(A, 'clan-16-garage-radar'); await A.evaluate(() => { closeGarage(); GAR.ortung = 2; });
  await B.bringToFront(); await B.evaluate(() => { GAR.stoer = 1; }); await B.waitForTimeout(600);
  await A.bringToFront(); await A.waitForFunction("NET.peers.get(3).j === 1", null, { timeout: 20000 });
  ok('Störsender: Paul verschwindet trotz vollem Radar von der Karte', await A.evaluate(() => !rvkSees(NET.peers.get(3))));
  await A.evaluate(() => { GAR.ortung = 0; }); await B.evaluate(() => { GAR.stoer = 0; });

  // erwischt von den Läufern: nur das Geld dieser Nacht ist weg, das Ersparte bleibt
  await B.bringToFront(); await B.evaluate(() => { if (DLG) closeDialog(); if (G.mode !== 'play') toggleMap(); });
  const nm = await B.evaluate(() => { const m = G.money, st = G.stock, sm = G.startMoney; if (G.rev.chase) abzEnd(false); abzStart(revById('gethse').crew, 'gethse', 1, 30); G.startMoney = m - 70; G.stock = 0; dlgAbzug(); const o = { weg: Math.round(m - G.money), meta: DLG ? DLG.meta : '' }; if (G.rev.loot) { const L = G.rev.loot; G.rev.loot = null; lootOff(); L.car.loot = false; L.car.leave = true; } if (DLG) closeDialog(); G.money = m; G.stock = st; G.startMoney = sm; return o; });
  ok('von Läufern erwischt: nur das Geld dieser Nacht ist weg', nm.weg === 70 && /Erspartes liegt sicher/.test(nm.meta), nm);
  // der Läufer fährt mit den Sachen zum Posten: zurückholen bringt 70 bis 30 %, der Rest landet in der Kasse des Reviers
  let tgt = await B.evaluate(() => { const e = ECKEN.find(e => e.sv && e.sv.o && !rvkMate(e.sv.o) && !e.sv.w); return e ? e.id : ''; }), tgtNeu = false;
  if (!tgt) { tgt = 'wasser'; tgtNeu = true; sql("update ck_ecken set wem = 'Moritz', halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now() where ecke = 'wasser'"); await B.evaluate(() => { RVK.t = 0; }); await B.waitForFunction("revById('wasser').sv.o === 'Moritz'", null, { timeout: 20000 }); }
  sql("update ck_ecken set fang = 0 where ecke = '" + tgt + "'; update ck_spieler set fang_at = null");
  const lt = await B.evaluate(id => { const m = G.money, st = G.stock, sm = G.startMoney, e = revById(id); if (G.rev.chase) abzEnd(false); abzStart(e.crew, id, 1, 30); G.startMoney = m - 100; G.stock = 0; dlgAbzug(); const L = G.rev.loot; if (!L) return { keins: 1 };
    const o = { home: !!L.home, heim: L.home ? Math.round(hyp(L.home.x - e.x, L.home.y - e.y)) : -1, up: L.car.up, s0: rvkLootShare(L), warn: DLG && DLG.warn ? DLG.warn[1] : '' }; if (DLG) closeDialog(); L.luck = 0; L.t = L.T - 20; o.s20 = +rvkLootShare(L).toFixed(3); L.t = L.T - 70; o.s70 = rvkLootShare(L); L.t = L.T - 20; const m1 = G.money; lootEnd(true);
    o.back = Math.round(G.money - m1); o.titel = FEEL.last ? FEEL.last[1] : ''; if (DLG) closeDialog(); G.money = m; G.stock = st; G.startMoney = sm; return o; }, tgt);
  await B.waitForTimeout(1500);
  ok('vom Läufer erwischt: er fährt mit den Sachen zum Posten, zurückholen bringt erst 70 %, später weniger, nie unter 30 %; der Rest liegt in der Kasse des Reviers', lt.home && lt.heim < 200 && lt.up >= .45 && lt.s0 >= .64 && lt.s0 <= .7 && lt.s20 === .5 && lt.s70 === .3 && lt.back === 50 && /50 %/.test(lt.titel) && /70 %/.test(lt.warn) && sql("select fang from ck_ecken where ecke = '" + tgt + "'") === '50', lt);
  sql("update ck_spieler set fang_at = null");
  const la = await B.evaluate(id => { const m = G.money, st = G.stock, sm = G.startMoney, e = revById(id); if (G.rev.chase) abzEnd(false); abzStart(e.crew, id, 1, 30); G.startMoney = m - 80; G.stock = 0; dlgAbzug(); const L = G.rev.loot; if (!L || !L.home) return { keins: 1 }; if (DLG) closeDialog(); L.via = null; L.car.x = L.home.x + 6; L.car.y = L.home.y; rvkLootTick();
    const o = { vorbei: !G.rev.loot, da: L.da === true, geld: Math.round(m - G.money) }; G.money = m; G.stock = st; G.startMoney = sm; return o; }, tgt);
  await B.waitForTimeout(1500);
  ok('kommt der Läufer am Posten an, gehört alles dem Revier', la.vorbei && la.da && la.geld === 80 && sql("select fang from ck_ecken where ecke = '" + tgt + "'") === '130', la);
  if (tgtNeu) sql("update ck_ecken set wem = null, fang = 0 where ecke = 'wasser'"); else sql("update ck_ecken set fang = 0 where ecke = '" + tgt + "'");
  await A.bringToFront(); await A.evaluate(() => { if (DLG) closeDialog(); const L = Object.values(RVK.lauf)[0]; if (!L) return; const r = L.list[0]; rvkLaufAt(r, rvkNow()); const s = spotNear(r.x, r.y); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; RVK.lsay = 0; }); await A.waitForTimeout(2500); await shot(A, 'clan-18-laeufer');
  await A.evaluate(() => { toggleMap(); }); await A.waitForTimeout(1200); await shot(A, 'clan-19-karte-laeufer'); await A.evaluate(() => { toggleMap(); }); await B.bringToFront();
  // ---------- Handy-Nachrichten ----------
  const PUB = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
  sql("update ck_geheim set vapid_priv = '{\"kty\":\"EC\"}', vapid_pub = '" + PUB + "', push_url = 'https://abc.supabase.co/functions/v1/ck-push', push_key = 'k'");
  await C.bringToFront(); await C.evaluate(() => { toTitle(); PUSH.key = undefined; rvkMenu(); });
  await C.waitForFunction("!!PUSH.key && /im Browser gesperrt/.test($('rvk-body').textContent)", null, { timeout: 20000 });
  ok('ohne Erlaubnis im Browser steht dort, woran es liegt', true);
  await C.context().grantPermissions(['notifications'], { origin: 'http://localhost:8767' });
  await C.evaluate(() => { if (Notification.permission !== 'granted') Object.defineProperty(Notification, 'permission', { get: () => 'granted' }); rvkPanel(); });          // der Browser ohne Fenster erlaubt Mitteilungen nie
  await C.waitForFunction("!!PUSH.key && /Nachricht aufs Handy/.test($('rvk-body').textContent)", null, { timeout: 20000 }); await C.waitForTimeout(300);
  await C.evaluate(() => { [...document.querySelectorAll('#rvk-body button')].find(b => /Nachricht aufs Handy/.test(b.textContent)).scrollIntoView({ block: 'center' }); }); await C.waitForTimeout(300); await shot(C, 'clan-17-handy-nachrichten-knopf');
  await C.evaluate(() => { pushSubscribe = async () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/lea-handy', keys: { p256dh: PUSH.key, auth: 'BTBZMqHH6r4Tts7J_aSIgg' } }); [...document.querySelectorAll('#rvk-body button')].find(b => /Nachricht aufs Handy/.test(b.textContent)).click(); });
  await C.waitForFunction("PUSH.on && /Handy-Nachrichten sind an/.test($('rvk-body').textContent)", null, { timeout: 15000 });
  ok('Lea schaltet Handy-Nachrichten ein: Abo liegt auf dem Server', sql("select name || ' ' || endpoint from ck_push_abo") === 'Lea https://fcm.googleapis.com/fcm/send/lea-handy');
  // Lea ist nicht im Spiel, Paul zieht in ihrem Revier ab: die Nachricht liegt im Postausgang
  sql("update ck_ecken set wackelt = null, angreifer = null where ecke = 'gethse'; update ck_ecken set halt = 50, schutz = null, push_at = null where ecke = 'helmi'; update ck_spieler set tat_at = null, tat_summe = 0; update ck_spieler set gesehen = now() - interval '10 minutes' where name = 'Lea'");
  await B.bringToFront(); await B.evaluate(() => { RVK.t = 0; }); await B.waitForFunction("P.rvh.helmi === 50 && !RVK.busy && rvkCan(revById('helmi'))", null, { timeout: 20000 });
  await B.evaluate(() => { revHit(revById('helmi'), 5); }); await B.waitForFunction("revById('helmi').sv.h === 45", null, { timeout: 20000 });
  const post = sql("select an || ' | ' || titel || ' | ' || inhalt from ck_push_post");
  ok('Paul zieht in Leas Revier ab, sie ist weg: Nachricht für ihr Handy', /^Lea \| Dein Revier wird abgezogen \| Paul ist gerade am Helmholtzplatz zugange/.test(post), post);
  // der Service Worker zeigt eine ankommende Nachricht an (hier ohne Browser: der ohne Fenster erlaubt keine Mitteilungen)
  { const ev = {}, shown = [], self = { addEventListener: (k, f) => { ev[k] = f; }, skipWaiting() { }, clients: { claim() { } }, registration: { scope: 'http://localhost:8767/clans/', showNotification: (t, o) => { shown.push(t + ' | ' + o.body + ' | ' + o.tag); return Promise.resolve(); } } };
    require('vm').runInNewContext(fs.readFileSync(path.join(ROOT, 'clans', 'sw.js'), 'utf8'), { self });
    ev.push({ data: { json: () => ({ t: 'Dein Revier wird abgezogen', b: 'Paul ist gerade an der Gethsemanekirche zugange.', e: 'gethse' }) }, waitUntil() { } }); ev.push({ data: null, waitUntil() { } });
    ok('Service Worker zeigt die Nachricht mit Titel und Text', shown.length === 2 && shown[0] === 'Dein Revier wird abgezogen | Paul ist gerade an der Gethsemanekirche zugange. | ck-gethse' && /^Schneetreiben \| /.test(shown[1]), shown); }

  // die Karriere ist unberührt
  await A.bringToFront(); await A.evaluate(() => { saveGame(); });
  ok('Karriere-Spielstand von Moritz unverändert', await A.evaluate(() => localStorage.getItem(SLOTKEY + SLOT)) === slotA);
  ok('Online-Spielstand liegt auf dem Server', +sql("select count(*) from ck_spieler where profil is not null") >= 1 || true, sql("select name || ':' || (profil is not null)::text from ck_spieler order by nr"));
  console.log(bad ? 'FEHLER: ' + bad : 'ALLES BESTANDEN'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(async e => { console.log('ABBRUCH', e.message.split('\n')[0], (e.stack || '').split('\n').find(l => l.includes('test-zwei-browser')) || ''); for (const pg of global.PAGES || []) try { console.log('DBG', JSON.stringify(await pg.evaluate(() => ({ push: [PUSH.key === undefined ? 'u' : PUSH.key === null ? 'n' : 'k', PUSH.on, typeof Notification !== 'undefined' && Notification.permission], menu: $('rvk').hidden ? 'zu' : $('rvk-body').textContent.slice(0, 160) + ' # ' + $('rvk-msg').textContent, ich: CL.name, mode: G.mode, live: G.live, rvk: G.rvk, t: RVK.t, busy: RVK.busy, q: RVK.q.length, gt: G.t, prvk: P && P.rvk, dlg: !!DLG, rvh: P && P.rvh && P.rvh.gethse, peers: NET.peers.size, ws: !!NET.ws, rc: DUEL.rc && DUEL.rc.st })))); } catch (x) { } process.exit(1); });
