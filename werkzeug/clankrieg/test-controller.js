// Rennen per Controller, und nichts hält online die Zeit an: zwei Browser mit nachgestelltem Controller gegen die lokale Wegwerf-Datenbank.
// node test-controller.js <Repo-Ordner> <Bilder-Ordner> rennen|zeit   · zwei Teile, die gleichzeitig laufen können · Aufbau wie test-zwei-browser.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], TEIL = process.argv[4] || 'rennen', PORT = TEIL === 'zeit' ? 8768 : 8767, THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : p.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(d); });
}).listen(PORT);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 85 });
const K = { a: 0, b: 1, share: 8, opt: 9, up: 12, down: 13, left: 14, right: 15 };
(async () => {
  const who = TEIL === 'zeit' ? [['Lea', '7777', 'Kiez']] : [['Moritz', '1234', 'SGB'], ['Paul', '4321', 'Wedding']];
  for (const [n, pin, c] of who) sql(`update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null where wem = '${n}' or angreifer = '${n}'; delete from ck_spieler where name = '${n}'; delete from ck_clans where name = '${c}'; delete from saves where name = '${n}'; select schnee_register('${n}','${pin}')`);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), three = fs.readFileSync(THREE);
  const open = async (name, pin, pad) => {
    const pg = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (/^http:\/\/localhost:(876[78]|8790)/.test(u)) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => { bad++; console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
    await pg.addInitScript(id => { window.__pad = id ? { index: 0, id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) } : null; Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad], configurable: true }); }, pad);
    await pg.goto('http://localhost:' + PORT + '/clans/index.html'); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(([n, p]) => { CLOUD.url = 'http://localhost:8790'; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = 1500; P.g.owned.taxi = true; P.g.cur = 'taxi'; saveGame(false); clearTimeout(CL.t); renderTitle(); }, [name, pin]);
    await pg.evaluate(() => rvkMenu()); await pg.waitForFunction('RVK.st !== null', null, { timeout: 15000 }); await pg.waitForTimeout(200);
    await pg.evaluate(n => { document.querySelector('#rvk .rk-name input').value = { Paul: 'Wedding', Lea: 'Kiez' }[n] || 'SGB'; [...document.querySelectorAll('#rvk .rk-name button')].find(x => x.textContent === 'Gründen').click(); }, name);
    await pg.waitForFunction('!!rvkMyClan()', null, { timeout: 15000 }); await pg.evaluate(() => rvkPlay()); await pg.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 30000 });
    await pg.evaluate(() => { window.__quiet = setInterval(() => { if (G.offer && !window.__ring) answerOffer(false, true); }, 100); });          // keine Bestellung funkt dazwischen, außer der Test will eine
    return pg;
  };
  // Knopf so lange halten, bis das Spiel ihn gesehen hat (ein Bild kann hier lange dauern), dann loslassen
  const press = async (pg, k) => { await pg.bringToFront(); await pg.evaluate(async i => { const f = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); __pad.buttons[i] = { pressed: true, value: 1 }; await f(); await f(); __pad.buttons[i] = { pressed: false, value: 0 }; await f(); }, K[k]); };
  const at = (pg, f, t) => pg.bringToFront().then(() => pg.waitForFunction(f, null, { timeout: t || 20000 }));

  if (TEIL === 'rennen') {
  const A = await open('Moritz', '1234', 'Wireless Controller (054c)'), B = await open('Paul', '4321', 'Xbox Wireless Controller');
  await press(A, 'b'); await press(B, 'b');
  const pos = await A.evaluate(() => { const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; return [s.x, s.y]; });
  await B.evaluate(p => { const s = spotNear(p[0] + 14, p[1] + 6); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; }, pos);

  // ---------- Rennen ----------
  await A.evaluate(() => { RVK.t = 0; }); await at(A, 'NET.peers.size > 0'); await at(B, 'NET.peers.size > 0');
  await at(B, "ckRaceSt() === 'near'", 20000); await at(A, "ckRaceSt() === 'near'", 40000); await A.waitForTimeout(400);
  ok('nah dran: am Knopf steht, was man drückt; − und + stören nicht', await at(A, "$('duel-btn').dataset.k === '↑' && /Rennen gegen Paul/.test($('duel-btn').textContent) && getComputedStyle($('duel-less')).display === 'none'", 10000).then(() => true, () => false)); await shot(A, 'ctrl-1-nah');
  const r0 = await A.evaluate(() => [AU.radio, G.gpsMode, DUEL.bet]);
  await press(A, 'right'); const r1 = await A.evaluate(() => [AU.radio, G.gpsMode, DUEL.bet]); ok('ohne ↑ bleibt → das Radio', r1[0] !== r0[0] && r1[2] === r0[2], [r0, r1]);
  // eine klingelnde Bestellung geht vor
  await A.evaluate(() => { window.__ring = 1; newOffer(false); G.offer.t = 60; }); await press(A, 'up');
  ok('klingelt eine Bestellung, nimmt ↑ die Bestellung an', await A.evaluate(() => !G.offer && !DUEL.rc && !ckAim())); await A.evaluate(() => { if (DLG) closeDialog(); for (const o of G.orders.slice()) dropOrder(o); window.__ring = 0; });
  await press(A, 'up'); ok('erstes ↑ schickt noch nichts ab', await A.evaluate(() => ckAim() && !DUEL.rc)); await A.waitForTimeout(300); await shot(A, 'ctrl-2-einsatz');
  await press(A, 'right'); await press(A, 'right'); await press(A, 'left');
  const r2 = await A.evaluate(() => [AU.radio, G.gpsMode, DUEL.bet]); ok('jetzt stellen ← → den Einsatz, Radio und Navi bleiben', r2[0] === r1[0] && r2[1] === r1[1] && r2[2] === 150, r2);
  await press(A, 'up'); ok('zweites ↑ fragt an: 150 €', await A.evaluate(() => DUEL.rc && DUEL.rc.st === 'sent' && DUEL.rc.bet === 150));
  await at(B, "DUEL.rc && DUEL.rc.st === 'asked'"); await B.waitForTimeout(900);
  ok('Paul sieht die Knöpfe zum Annehmen und Ablehnen', await B.evaluate(() => $('duel-btn').dataset.k === '↑' && $('duel-no').dataset.k === '↓' && $('duel-less').dataset.k === '←' && $('duel-btn').textContent === 'Annehmen')); await shot(B, 'ctrl-3-annehmen');
  await press(B, 'down'); ok('↓ lehnt ab', await B.evaluate(() => !DUEL.rc)); await at(A, '!DUEL.rc');
  await A.evaluate(() => { DUEL.askT = 0; }); await B.evaluate(() => { DUEL.askT = 0; }); await A.waitForTimeout(300);
  await press(A, 'up'); await press(A, 'up'); await at(B, "DUEL.rc && DUEL.rc.st === 'asked'"); await B.waitForTimeout(900);
  // Moritz schaut inzwischen auf die Karte: das Ja holt ihn zurück auf die Straße
  await press(A, 'share'); ok('Karte offen, Anfrage läuft weiter', await A.evaluate(() => G.mode === 'map' && DUEL.rc && DUEL.rc.st === 'sent'));
  await press(B, 'up'); await at(A, "DUEL.rc && (DUEL.rc.st === 'count' || DUEL.rc.st === 'go')"); ok('↑ nimmt an, das Rennen startet auch hinter der offenen Karte', await A.evaluate(() => G.mode === 'play' && $('bigmap').hidden)); await shot(A, 'ctrl-4-start');
  await A.evaluate(() => { duelStop('', 1); }); await B.evaluate(() => { if (DUEL.rc) duelStop('', 1); });
  // Tastatur: J, + und −, N
  await A.bringToFront(); await A.evaluate(() => { DUEL.askT = 0; }); await B.evaluate(() => { const p = NET.peers.get(NET.id === 1 ? 2 : 1) || [...NET.peers.values()][0]; PL.x = p.x + 6; PL.y = p.y; PL.vx = PL.vy = 0; }); await B.bringToFront(); await B.waitForTimeout(700);
  await A.evaluate(() => { PAD.on = PAD.act = false; __pad = null; }); await at(A, "ckRaceSt() === 'near'"); const e0 = await A.evaluate(() => DUEL.bet);
  await A.keyboard.press('j'); await A.keyboard.press('+'); await A.waitForTimeout(200); const e1 = await A.evaluate(() => [DUEL.bet, $('duel-btn').dataset.k, $('duel-help').textContent]); await A.keyboard.press('n');
  ok('Tastatur: J, + für mehr, N doch nicht', e1[0] > e0 && e1[1] === 'J' && /− \+ Einsatz/.test(e1[2]) && await A.evaluate(() => !ckAim() && !DUEL.rc), e1);
  await A.evaluate(() => { __pad = { index: 0, id: 'Wireless Controller (054c)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; }); await press(A, 'b');
  } else {
  const A = await open('Lea', '7777', 'Wireless Controller (054c)'); await press(A, 'b');
  // ---------- nichts hält die Zeit an ----------
  const calm = () => A.evaluate(() => { clearInterval(window.__cop); for (const c of COPS) c.kill(); G.heat = 0; G.copT = 1e9; if (G.rev.chase) abzEnd(false); if (DLG) { DLG = null; $('dialog').hidden = true; G.mode = 'play'; } });
  const runs = (mode) => A.evaluate(async m => { const c = G.clock, t = G.t, n = TRAF.filter(q => q.on).map(q => q.x + q.y); await new Promise(f => setTimeout(f, 1500)); const n2 = TRAF.filter(q => q.on).map(q => q.x + q.y); return { mode: G.mode, soll: m, uhr: +(G.clock - c).toFixed(2), verkehr: n2.filter((v, i) => Math.abs(v - n[i]) > .05).length, chip: $('ck-chip').hidden ? '' : $('ck-chip').textContent }; }, mode);
  await A.bringToFront(); await calm();
  for (const [m, on, off] of [['map', () => press(A, 'share'), () => press(A, 'share')], ['pause', () => press(A, 'opt'), () => press(A, 'opt')], ['inbox', () => A.evaluate(() => { setPause(true); $('p-inbox').click(); }), () => press(A, 'b')], ['los', () => A.evaluate(() => { if (!G.losN) G.losN = {}; openLos('k', POI.spaeti[0]); }), () => A.evaluate(() => { closeLos(); closeDialog(); })], ['talk', () => A.evaluate(() => talk('mischa', ['Na, wie läuft dit?'])), () => A.evaluate(() => { talkNext(); talkNext(); })]]) {
    await on(); await A.waitForTimeout(250); const r = await runs(m); ok(m + ': Uhr und Verkehr laufen weiter', r.mode === m && r.uhr > 0 && r.verkehr > 0 && r.chip === 'Die Stadt läuft weiter', r); await shot(A, 'ctrl-5-' + m); await off(); await A.waitForTimeout(150);
    ok(m + ': danach wieder auf der Straße', await A.evaluate(() => G.mode === 'play' && $('ck-chip').hidden && $('toasts').parentElement.id === 'hud'), await A.evaluate(() => G.mode)); await calm();
  }
  // mit Tempo die Karte auf: das Auto rollt aus, es steht nicht schlagartig und fährt nicht weiter
  const roll = await A.evaluate(async () => { const s = nearestSeg(PL.x, PL.y, true, 1).seg; PL.x = s.ax; PL.y = s.ay; PL.a = Math.atan2(s.dy, s.dx); PL.vx = Math.cos(PL.a) * 15; PL.vy = Math.sin(PL.a) * 15; toggleMap(); const t0 = G.t; let v1 = 0; while (G.t - t0 < 8) { await new Promise(requestAnimationFrame); if (!v1 && G.t - t0 > .3) v1 = PL.speed(); if (G.t - t0 > .5 && PL.speed() < .3) break; } const o = { nach03s: +v1.toFixed(1), ende: +PL.speed().toFixed(2), s: +(G.t - t0).toFixed(1) }; toggleMap(); return o; });
  ok('Karte bei voller Fahrt: das Auto rollt aus', roll.nach03s > 5 && roll.ende < .5, roll);
  // Polizei hinter mir und die Karte auf: sie kommt und hält mich an
  const cop = () => A.evaluate(() => { G.heat = 2; PL.vx = PL.vy = 0; window.__cop = setInterval(() => { const c = COPS[0]; if (!c.on) c.spawn(nearestSeg(PL.x, PL.y, true, 3).seg, 1, 'sw'); c.civ = false; c.x = PL.x - 5.5; c.y = PL.y - 3; c.vx = c.vy = 0; c.mode = 'chase'; G.heat = Math.max(G.heat, 2); }, 40); });
  for (const [m, on] of [['Karte', () => press(A, 'share')], ['Menü', () => press(A, 'opt')], ['Einstellungen im Menü', () => A.evaluate(() => { setPause(true); openOpts(); })]]) {
    await calm(); await on(); await cop(); await A.waitForTimeout(150); await A.waitForFunction(() => /Polizei/.test($('ck-chip').textContent) || DLG, null, { timeout: 10000 }); if (m !== 'Einstellungen im Menü') await shot(A, 'ctrl-6-polizei-' + (m === 'Karte' ? 'karte' : 'menue'));
    await A.waitForFunction("DLG && DLG.kind === 'cop'", null, { timeout: 30000 }).catch(() => { });
    ok(m + ' offen: die Polizei hält mich an, alles darüber geht zu', await A.evaluate(() => DLG && DLG.kind === 'cop' && G.mode === 'dialog' && $('bigmap').hidden && $('pause').hidden && $('opts').hidden));
  }
  const bu = await A.evaluate(async () => { const n = G.stats.busts, d = DLG, t0 = G.t; while (G.t - t0 < 4) await new Promise(requestAnimationFrame); return { gleich: d === DLG, mehr: G.stats.busts - n }; });
  ok('Kontrolle: ein Fenster, nicht alle anderthalb Sekunden ein neues', bu.gleich && bu.mehr === 0, bu); await shot(A, 'ctrl-7-kontrolle');
  // Werkstatt: mit Verfolgern kein Unterschlupf, sonst läuft die Uhr
  const wk = await A.evaluate(() => { DLG = null; G.mode = 'play'; dlgWerk(POI.werk[0]); const o = DLG.opts.find(x => x.label === 'Garage'); return { dis: !!o.dis, sub: o.sub }; }); ok('Werkstatt: mit Polizei am Heck bleibt die Garage zu', wk.dis && /abhängen/.test(wk.sub), wk);
  await calm(); await A.evaluate(() => { openGarage(POI.werk[0], 'shift'); }); const g1 = await A.evaluate(async () => { const c = G.clock; await new Promise(f => setTimeout(f, 1500)); return { uhr: +(G.clock - c).toFixed(2), chip: $('ck-chip').textContent, mode: G.mode }; }); ok('Garage: die Uhr läuft', g1.uhr > 0 && g1.mode === 'garage' && /Uhr/.test(g1.chip), g1); await shot(A, 'ctrl-8-garage');
  // sechs Uhr in der Garage
  await A.evaluate(() => { G.clock = 30 * 60 - .05; }); await A.waitForFunction("G.mode === 'end'", null, { timeout: 15000 }); ok('sechs Uhr in der Garage: Feierabend', await A.evaluate(() => $('garage').hidden && !$('end').hidden && $('ck-chip').hidden)); await A.waitForTimeout(300); await shot(A, 'ctrl-9-feierabend');
  // offline steht in der Pause alles
  await A.evaluate(() => { toTitle(); startSlot(); }); await A.waitForFunction('G.live && !G.rvk', null, { timeout: 20000 }); await A.evaluate(async () => { const t = performance.now(); while (performance.now() - t < 4000) { if (G.mode === 'talk') talkNext(); if (!$('info').hidden) infoClose(); await new Promise(requestAnimationFrame); } });
  const of = await A.evaluate(async () => { const o = {}; for (const [k, f] of [['pause', () => setPause(G.mode === 'play')], ['map', toggleMap]]) { f(); const c = G.clock; await new Promise(r => setTimeout(r, 900)); o[k] = +(G.clock - c).toFixed(3); f(); } return o; }); ok('Karriere: Pause und Karte halten weiter an', of.pause === 0 && of.map === 0, of);
  }
  console.log(bad ? bad + ' FEHLER' : 'ALLES BESTANDEN'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message.slice(0, 600)); process.exit(1); });
