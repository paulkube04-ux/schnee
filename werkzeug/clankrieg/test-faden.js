// Der rote Faden am Handy gegen eine lokale Wegwerf-Datenbank (siehe ../revierkampf/supabase-ersatz.js): Titelseite, Clan-Menü, die Zeile
// "Nächster Schritt" in jeder Lage, Navi, erstes Revier doppelt so schnell, große Karte, Abrechnung. Leert die ck_-Tabellen.
// node test-faden.js <Repo-Ordner> <Bilder-Ordner>   · Aufbau wie test-fahrt.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], PORT = 8768, THREE = '/tmp/mp/node_modules/three/build/three.min.js';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
}).listen(PORT);
let bad = 0; const ok = (w, c, x) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + w + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); };
(async () => {
  sql("truncate ck_log, ck_rekord_lauf, ck_rekord_topf; delete from ck_spieler; delete from ck_clans; update ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), ruhe_at = now(), stufe = 1, kasse_at = null; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Neu','Alt')");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), three = fs.readFileSync(THREE);
  const pg = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage(), ev = (f, a) => pg.evaluate(f, a), ack = k => pg.waitForFunction(k, null, { timeout: 30000 });
  const shot = n => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 82 }), ziel = () => ev(() => { fdHud(); return $('ziel').hidden ? '' : $('ziel').innerText.replace(/\s+/g, ' ').trim(); }), again = () => ev(() => { RVK.t = 0; });
  await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:' + PORT) || u.startsWith('http://localhost:8790')) return r.continue(); return r.abort(); });
  pg.on('pageerror', e => { bad++; console.log('PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
  await pg.goto('http://localhost:' + PORT + '/clans/index.html'); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
  await pg.waitForTimeout(300); await shot('fd-1-titel');

  ok('Titelseite: Clankrieg steht über den Spielständen', await ev(() => { const a = $('t-rvk').getBoundingClientRect(), s = $('slots').getBoundingClientRect(); return a.height > 0 && a.bottom < s.top && a.top >= 0 && $('t-rvk').innerText.includes('Clankrieg spielen'); }));
  await ev(async () => { CLOUD.url = 'http://localhost:8790'; for (const [n, p] of [['Neu', '1234'], ['Alt', '4321']]) { await cloudCall('schnee_register', { p_name: n, p_pin: p }); await cloudCall('ck_gruenden', { p_name: n, p_pin: p, p_clan: n === 'Neu' ? 'Kiezkinder' : 'Wölfe', p_car: 'taxi' }); } CL.name = 'Neu'; CL.pin = '1234'; rvkMenu(); });
  await ack("!!document.querySelector('#rvk .rvk-go') && !!document.querySelector('#rvk .fs-fold')"); await pg.waitForTimeout(300); await shot('fd-2-menue');
  ok('Menü: "Nacht starten" ist ganz zu sehen, ohne zu scrollen', await ev(() => { const r = document.querySelector('#rvk .rvk-go').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), await ev(() => { const r = document.querySelector('#rvk .rvk-go').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; }));
  const regeln = await ev(() => [...document.querySelectorAll('#rvk .fs-fold p')].map(p => p.textContent)); ok('fünf Regeln, jede höchstens 130 Zeichen', regeln.length === 5 && regeln.every(r => r.length <= 130), regeln.map(r => r.length + ' ' + r));

  await ev(() => rvkPlay()); await ack("G.mode === 'play' && G.rvk === true"); await pg.waitForTimeout(1500); await ev(() => { for (const k in TIPS) P.seen['t' + k] = 1; G.offer = null; G.nextOffer = 9999; rvkRunners(); }); await pg.waitForTimeout(700); let t = await ziel(); await shot('fd-3-start');
  ok('Start: Ware im Kofferraum, die Zeile nennt das erste Revier und was zu tun ist', await ev(() => G.stock === 4) && /^EUER ERSTES REVIER .+ holen (Läufer abziehen|Aufträge dort annehmen)/i.test(t), t);
  const e = await ev(() => FD.ziel); ok('die Linie auf der Straße führt zum Läufer, ohne eigene Zeile unten', await ev(() => { G.routeT = 0; navTargets(); hud(); return !!G.tg.nav && G.tg.nav.type === 'runner' && $('job-nav').hidden && $('job-x').hidden; }), await ev(() => [G.tg.nav && G.tg.nav.type, $('job-nav').hidden, $('job-x').hidden]));
  await ev(id => rvkHit(ECKEN.find(x => x.id === id), 4), e); await again(); await ack("RVK.st.ecken.find(k => k.e === FD.ziel || k.id === FD.ziel).h <= 92"); ok('erstes Revier: ein Treffer zählt doppelt, auch auf dem Server', sql("select halt from ck_ecken where ecke = '" + e + "'") === '92');
  t = await ev(() => { const r = ECKEN.find(x => x.id === FD.ziel), h = revHold(r); G.money = G.startMoney + 80; abzStart(r.crew, r.id, 3); const C = G.rev.chase, out = [C.cars.length, C.cars[0].stun >= 2.9]; C.ram = true; revTick(.01); out.push(!!G.rev.chase); C.frei = 0; C.ram = true; revTick(.01); out.push(!G.rev.chase, revHold(r) === h, G.money === G.startMoney, G.stock === 0); choose(0); lootEnd(false); G.stock = 4; return out; });
  ok('Bande beim ersten Revier: ein Wagen, 5 Sekunden Vorsprung; erwischt kostet die Sachen, nicht den Fortschritt', JSON.stringify(t) === '[1,true,true,true,true,true,true]', t); await ev(() => { for (const c of ABZL) c.kill(); G.mode = 'play'; });
  t = await ev(() => [0, 1, 2, 4].map(n => { const f = fdMine; fdMine = () => Array(n).fill(0); let r = fdCars(FD.ziel, 3); fdMine = f; return r; }).join()); ok('mit jedem eigenen Revier ein Wagen mehr', t === '1,2,3,3', t);
  t = await ev(() => { const s = spotNear(PL.x + 200, PL.y), m = mkMarker('order', s, null, 3); G.orders.push({ spot: s, qty: 2, price: 100, cust: CUST[0], t: 90, rv: FD.ziel, mk: m }); fdHud(); const x = $('ziel-s').textContent; G.stock = 1; fdHud(); const y = $('ziel-s').textContent; rmMarker(m); G.orders.length = 0; return [x, y]; }); ok('Bestellung im Ziel-Revier zuerst, wenn die Ware reicht', t[0].startsWith('Bestellung dort abliefern') && !t[1].startsWith('Bestellung'), t);
  t = await ev(() => { const r = G.rev.runners.slice(); G.rev.runners.length = 0; G.stock = 0; fdHud(); G.routeT = 0; navTargets(); const x = [$('ziel-s').textContent, G.tg.nav && G.tg.nav.type]; G.stock = 3; fdHud(); x.push($('ziel-s').textContent); G.rev.runners.push(...r); return x; }); ok('ohne Läufer: erst Ware holen, dann Aufträge annehmen', t[0].startsWith('Erst Ware holen') && t[1] === 'depot' && t[2].startsWith('Aufträge dort annehmen'), t);
  t = await ev(() => { const r = G.rev.runners.slice(), m = G.money; G.rev.runners.length = 0; G.stock = 0; G.money = 5; for (let k = 0; k < 40 && !G.hails.length; k++) newHail(); fdHud(); const x = $('ziel-s').textContent, y = FD.now.mk && FD.now.mk.type; G.money = m; G.rev.runners.push(...r); return [x, y]; }); ok('ohne Geld und ohne Ware: ein Fahrgast', t[0].startsWith('Pleite: Fahrgast mitnehmen') && t[1] === 'hail', t);
  t = await ev(() => { G.stock = 3; fdHud(); const out = []; for (let i = 0; i < 6; i++) { cycleGps(); navTargets(); out.push(G.tg.nav ? (FD.auto ? 'auto' : G.tg.nav.type) : 'aus'); } return out; }); ok('Navi-Knopf: aus, Ware, Werkstatt, Mate und zurück zum nächsten Schritt', t[0] === 'aus' && t[4] === 'auto' && t[5] === 'aus' && t.slice(1, 4).every(x => x !== 'aus' && x !== 'auto'), t); await ev(() => { P.fdAus = 0; });

  // die große Karte: am Handy dort, wo man steht; ganz herausgezoomt nur Zahlen
  await ev(() => toggleMap()); await pg.waitForTimeout(500); await shot('fd-4-karte'); ok('Karte öffnet am eigenen Platz', await ev(() => BIG.k >= .4 && hyp(BIG.cx - PL.x, BIG.cy - PL.y) < 300)); await ev(() => { $('map-all').click(); drawBig(); }); await pg.waitForTimeout(300); await shot('fd-5-karte-ganz');
  ok('ganze Karte: kurze Schilder', await ev(() => fdLabel($('bigc').getContext('2d'), [0, 0], ECKEN[0]) === true)); await ev(() => toggleMap());

  // das erste gehört ihm: Kasse, dann wackelt es, dann eine fremde Zeitvorlage
  sql("update ck_ecken set wem = 'Neu', halt = 100, stufe = 1, seit = now() - interval '1 day', kasse_at = now() - interval '12 hours' where ecke = '" + e + "'"); await again(); await ack("!!RVK.posts[" + JSON.stringify(e) + "] && fdMine().length === 1"); t = await ziel(); await ev(() => { G.routeT = 0; navTargets(); });
  ok('volle Kasse geht vor, die Linie führt zur eigenen Säule', /DEINE KASSE IST VOLL \d+ € abholen/i.test(t) && await ev(() => !!G.tg.nav && G.tg.nav.type === 'posten'), t); ok('danach zählt ein Treffer wieder einfach', await ev(() => fdHit(ECKEN.find(x => !revMine(x)), 4)) === 4);
  sql("update ck_ecken set halt = 0, wackelt = now(), angreifer = 'Alt' where ecke = '" + e + "'"); await again(); await ack("Object.keys(EF.mk).length === 1"); t = await ziel(); await shot('fd-6-wackelt'); ok('ein wackelndes Revier geht vor allem anderen', /^EUER REVIER WACKELT .+ verteidigen/i.test(t) && await ev(() => $('ziel').classList.contains('hot')), t);
  sql("update ck_ecken set halt = 100, wackelt = null, angreifer = null, kasse_at = now() where ecke = '" + e + "'; update ck_ecken set wem = 'Neu', halt = 100, kasse_at = now() where ecke in (select ecke from ck_ecken where wem is null order by ecke limit 2)"); await again(); await ack('fdMine().length === 3 && !Object.keys(EF.f).length && Object.keys(RK.f).length === 2'); t = await ziel();
  ok('drei Reviere, mehr hält keiner: jetzt ein Rekord', /^ZEIT FÜR EINEN REKORD .+ schlagen, 100 € im Topf/i.test(t), t);
  sql("update ck_ecken set wem = null, halt = 100 where wem = 'Neu' and ecke <> '" + e + "'"); await again(); await ack('fdMine().length === 1');

  // die großen Momente stehen auch am Handy im Bild, nacheinander, und stören das Fahren nicht
  await ev(() => { banner('Revier übernommen', 'Helmholtzplatz', '+100 € · Du bist hier jetzt Boss.', 'kiez'); banner('Tagesauftrag geschafft', '🔥 3 Tage in Folge', '+150 € · Morgen wieder.', 'rank'); banner('Freigeschaltet', 'Kleinkram', '', 'day'); }); await pg.waitForTimeout(700); await shot('fd-8-uebernommen');
  t = await ev(() => [$('fd-feier').hidden, $('fd-feier').innerText.replace(/\s+/g, ' '), getComputedStyle($('fd-feier')).pointerEvents]); ok('Revier übernommen steht groß im Bild', !t[0] && /REVIER ÜBERNOMMEN HELMHOLTZPLATZ gehört jetzt euch/i.test(t[1]) && t[2] === 'none', t);
  await pg.waitForFunction(() => /3 TAGE IN FOLGE/i.test($('fd-feier').innerText), null, { timeout: 8000 }); await pg.waitForFunction(() => $('fd-feier').hidden, null, { timeout: 8000 }); ok('danach die Flamme, dann ist das Bild wieder frei', true);

  // die Abrechnung sagt, was noch fehlt
  await ev(() => { const x = ECKEN.find(k => !revMine(k) && rvkCan(k)); FD.ziel = x.id; P.rvh[x.id] = 40; endShift('Test'); }); await pg.waitForTimeout(600); t = await ev(() => $('fd-end').hidden ? '' : $('fd-end').textContent); await ev(() => $('fd-end').scrollIntoView({ block: 'center' })); await shot('fd-7-abrechnung'); ok('Abrechnung: so viel fehlt noch', /^Nur noch \d+ %, dann gehört euch .+\.$/.test(t), t);
  await ev(() => toTitle()); ok('Titel: weiter als …', await ev(() => $('t-rvk').innerText.includes('Weiter als Neu') && !document.body.classList.contains('clan')));
  await b.close(); console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message.slice(0, 500)); process.exit(1); });
