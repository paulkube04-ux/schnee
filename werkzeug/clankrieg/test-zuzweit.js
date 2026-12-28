// Zu zweit an einem Rechner: eine Seite, zwei Hälften, zwei Konten, zwei nachgemachte Controller, gegen die lokale Wegwerf-Datenbank
// (siehe ../revierkampf/supabase-ersatz.js). node test-zuzweit.js <Repo-Ordner> <Bilder-Ordner>   · Aufbau wie test-zwei-browser.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
}).listen(8768);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
(async () => {
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, kasse_at = null; delete from saves where name in ('p_k','Moritz','Lea'); select schnee_register('p_k','1234'); select schnee_register('Moritz','4321');");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), three = fs.readFileSync(THREE);
  const ctx = await b.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 }), pg = await ctx.newPage();
  await pg.route('**/*', async r => {
    const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:')) return r.continue();
    if (u.includes('supabase.co/rest/')) { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } }); const a = await fetch(u.replace(/^https:\/\/[^/]+/, 'http://localhost:8790'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: r.request().postData() }); return r.fulfill({ status: a.status, body: await a.text(), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } }); }
    return r.abort();
  });
  pg.on('pageerror', e => { bad++; console.log('PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) console.log('CONSOLE', m.text().slice(0, 200)); });
  await pg.addInitScript(() => {
    const W = window.WebSocket; window.WebSocket = function (u, p) { return p ? new W(String(u).replace(/^wss:\/\/[^/]*supabase\.co/, 'ws://localhost:8790'), p) : new W(String(u).replace(/^wss:\/\/[^/]*supabase\.co/, 'ws://localhost:8790')); }; Object.assign(window.WebSocket, { OPEN: 1 });
    // gezeichnet wird nur für die Bilder: der Testrechner hat keine Grafikkarte
    const T = setInterval(() => { try { if (!renderer || renderer.__r) return; const r = renderer.__r = renderer.render.bind(renderer); renderer.render = (a, b) => { if (top.__draw) r(a, b); }; clearInterval(T); } catch (e) { } }, 5);
    if (window !== top) return; window.__pads = [null, null, null, null];
    window.mkPad = (i, id) => { __pads[i] = { index: i, id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; };
    Object.defineProperty(navigator, 'getGamepads', { value: () => __pads, configurable: true });
  });
  const shot = async n => { await pg.evaluate(() => { window.__draw = true; }); await pg.waitForTimeout(1500); await pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 85, timeout: 120000 }); await pg.evaluate(() => { window.__draw = false; }); };
  const btn = async (i, k, v) => pg.evaluate(([i, k, v]) => { if (__pads[i]) __pads[i].buttons[k] = { pressed: v > .5, value: v }; }, [i, k, v]);
  const press = async (i, k) => { await btn(i, k, 1); await pg.waitForTimeout(450); await btn(i, k, 0); await pg.waitForTimeout(450); };
  const fr = n => pg.frames().find(f => f.url().includes('sp=' + n)), until = (n, js, t) => fr(n).waitForFunction(js, null, { timeout: t || 20000 }).catch(async e => { console.log('Hälfte ' + n, js, await fr(n).evaluate(() => JSON.stringify({ mode: G.mode, rvk: G.rvk, live: G.live, tut: P.tut, tutor: G.tutor, st: !!RVK.st, start: RVK.starting, msg: $('rvk-msg').textContent, peers: NET.peers.size, room: NET.room, ws: NET.ws && NET.ws.readyState }))); throw e; });
  const key = "schnee-online-online";

  // allein: angemeldet als p_k, Knopf auf dem Startbildschirm
  await pg.goto('http://localhost:8768/clans/index.html'); await pg.waitForFunction('window.READY === 1', null, { timeout: 240000 });
  await pg.evaluate(() => cloudLogin('p_k', '1234', false)); ok('Knopf auf dem Startbildschirm', await pg.evaluate(() => !ZZ && !$('t-zz').hidden && $('t-zz').offsetHeight > 20)); await shot('zz-0-knopf');
  // zweiter Controller in der Clan-Stadt: es wird gefragt, niemand steigt von selbst ein
  await pg.evaluate(async () => { mkPad(0, 'DualShock 054c'); mkPad(1, 'Wireless Controller 054c'); await rvkCall('ck_gruenden', { p_clan: 'Pberg', p_car: 'taxi' }); rvkMenu(); }); await pg.waitForFunction('!!RVK.st'); await pg.evaluate(() => rvkPlay()); await pg.waitForFunction("G.mode === 'play' && G.rvk"); await pg.waitForTimeout(1500);
  await press(0, 0); await press(1, 9);
  ok('Start auf Controller 2 fragt nur', await pg.evaluate(() => G.mode === 'pause' && !CO.on && !$('p-zz').hidden && document.activeElement.id === 'p-zz')); await shot('zz-1-pause');
  await pg.evaluate(() => { G.money = 777; }); await press(0, 0); await pg.waitForURL('**/zu-zweit.html', { timeout: 20000 });
  ok('Geld der laufenden Nacht ist gesichert', +sql("select profil->>'money' from ck_spieler where name='p_k'") === 777, sql("select profil->>'money' from ck_spieler where name='p_k'"));

  // Anmeldung von Spieler 2
  await pg.waitForFunction(() => S[1].acc && S[1].acc.n === 'p_k'); ok('Spieler 1 ist schon angemeldet, Spieler 2 nicht', await pg.evaluate(() => !S[2].acc && !S[2].fr && $('go').disabled));
  const inp = async (n, p) => { await pg.fill('#c2 .nm', n); await pg.fill('#c2 .pn', p); await pg.click('#c2 button[type=submit]'); await pg.waitForFunction(() => !S[2].busy); return pg.textContent('#c2 .msg'); };
  ok('dasselbe Konto geht nicht zweimal', (await inp('P_K', '1234')).includes('spielt schon')); ok('falsche PIN wird erklärt', (await inp('Moritz', '0000')).includes('Falsche PIN')); await shot('zz-2-anmelden');
  await inp('Moritz', '4321'); await pg.waitForFunction(() => S[1].ready && S[2].ready, null, { timeout: 400000 });
  await pg.evaluate(() => { mkPad(0, 'DualShock 054c'); mkPad(1, 'Xbox Wireless'); }); await press(0, 0); await press(1, 0);
  ok('wer zuerst drückt, sitzt links', await pg.evaluate(() => S[1].pad === 0 && S[2].pad === 1 && !$('go').disabled)); await shot('zz-3-bereit');
  await pg.click('#go'); await pg.waitForTimeout(800);
  ok('links p_k, rechts Moritz', await fr(1).evaluate(() => CL.name) === 'p_k' && await fr(2).evaluate(() => CL.name) === 'Moritz');
  ok('Ton läuft in beiden Hälften', await fr(1).evaluate(() => AU.ctx && AU.ctx.state) === 'running' && await fr(2).evaluate(() => AU.ctx && AU.ctx.state) === 'running', [await fr(1).evaluate(() => AU.radio), await fr(2).evaluate(() => AU.radio)]);
  await until(1, '!!RVK.st'); await until(2, '!!RVK.st');

  // Spieler 2 tippt seinen Clan ein, während Spieler 1 mit dem Controller durchs Menü geht
  await fr(2).click('#rvk .rk-name input'); await pg.keyboard.type('Wed'); await press(0, 13); await pg.keyboard.type('ding');
  ok('Tippen rechts wird links nicht gestört', await fr(2).evaluate(() => document.querySelector('#rvk .rk-name input').value) === 'Wedding', await fr(1).evaluate(() => [document.activeElement.textContent, !!document.querySelector('[zzf]')]));
  await shot('zz-4-menue');
  await pg.keyboard.press('Enter'); await until(2, '!!rvkMyClan()');
  await press(1, 13); await pg.waitForTimeout(300); ok('Controller steht im Clan-Menü auf „Nacht starten“', await fr(1).evaluate(() => { PAD.rvk = null; return new Promise(r => setTimeout(() => r(document.activeElement.textContent), 400)); }) === 'Nacht starten'); ok('Markierung rechts sichtbar', await fr(2).evaluate(() => { const e = document.querySelector('[zzf]'); return !!e && !!e.closest('#rvk') && getComputedStyle(e).boxShadow !== 'none'; }));
  await fr(1).evaluate(() => rvkPlay()); await fr(2).evaluate(() => rvkPlay()); 
  const cards = async () => { for (let k = 0; k < 12; k++) { let any = false; for (const n of [1, 2]) if (await fr(n).evaluate(() => { if (G.mode === 'info') { $('i-ok').click(); return true; } if (G.mode === 'talk') { talkNext(); return true; } return false; })) any = true; if (!any && k > 5) break; await pg.waitForTimeout(500); } };
  await cards(); for (const n of [1, 2]) await until(n, "G.mode === 'play' && G.rvk");

  // jeder Controller fährt nur sein Auto
  const pos = n => fr(n).evaluate(() => ({ x: PL.x, y: PL.y, thr: PAD.thr, mode: G.mode }));
  await btn(1, 7, 1); await pg.waitForTimeout(2500); let p1 = await pos(1), p2 = await pos(2); ok('Gas auf Controller 2: nur rechts', p1.thr === 0 && p2.thr > .9, [p1.thr, p2.thr]); await btn(1, 7, 0);
  await btn(0, 7, 1); await pg.waitForTimeout(1500); p1 = await pos(1); p2 = await pos(2); ok('Gas auf Controller 1: nur links', p1.thr > .9 && p2.thr === 0, [p1.thr, p2.thr]); await btn(0, 7, 0);
  await fr(2).click('#gl', { position: { x: 300, y: 300 } }); await pg.waitForTimeout(400); ok('Klick rechts hält links nicht an', (await pos(1)).mode === 'play' && (await pos(2)).mode === 'play');
  await pg.keyboard.down('w'); await pg.waitForTimeout(400); ok('Tastatur gehört Spieler 1, auch nach dem Klick rechts', await fr(1).evaluate(() => KEY.up) && !await fr(2).evaluate(() => KEY.up)); await pg.keyboard.up('w'); await pg.waitForTimeout(300); ok('Taste wieder los', !await fr(1).evaluate(() => KEY.up));

  // sie sehen sich in der Stadt
  await fr(2).evaluate(([x, y]) => { PL.x = x; PL.y = y; }, await fr(1).evaluate(() => { const s = spotNear(PL.x + 14, PL.y + 8); return [s.x, s.y]; }));
  await until(1, 'NET.peers.size === 1', 40000); await until(2, 'NET.peers.size === 1', 40000); ok('beide sehen sich', await fr(1).evaluate(() => [...NET.peers.values()][0].n) === 'Moritz' && await fr(2).evaluate(() => [...NET.peers.values()][0].n) === 'p_k');
  // Aufteilung umstellen (Einstellungen, Grafik): gilt für beide, egal wer umstellt, und wird gemerkt
  const lage = () => pg.evaluate(() => [1, 2].map(n => { const r = $('h' + n).getBoundingClientRect(); return [r.x > 9 ? 'rechts' : 'links', r.y > 9 ? 'unten' : 'oben', r.width > innerWidth * .9 ? 'breit' : 'schmal'].join(' '); }).join(', '));
  await fr(2).evaluate(() => { OPT_TAB = 'grafik'; openOpts(); document.querySelector('[data-split="1"]').click(); }); await pg.waitForTimeout(600); await shot('zz-6-einstellung');
  ok('übereinander: Spieler 1 oben, Spieler 2 unten', await lage() === 'links oben breit, links unten breit', await lage());
  ok('beide Hälften wissen es', (await Promise.all([1, 2].map(n => fr(n).evaluate(() => OPT.quer && document.body.classList.contains('quer') && Math.abs(camera.aspect - innerWidth / innerHeight) < .02)))).every(x => x)); await fr(2).evaluate(() => closeOpts()); await shot('zz-7-uebereinander');
  ok('gemerkt', await pg.evaluate(() => JSON.parse(localStorage.getItem(OPTKEY)).quer === true));
  await fr(1).evaluate(() => splitSet(false)); await pg.waitForTimeout(400); ok('zurück: nebeneinander', await lage() === 'links oben schmal, rechts oben schmal', await lage());
  ok('Radio nur links', await fr(1).evaluate(() => AU.radio) > 0 && await fr(2).evaluate(() => AU.radio) === 0); await pg.waitForTimeout(2500); await shot('zz-5-zu-zweit');
  if (process.env.TEMPO) console.log('Rechenzeit je Bild in ms, ohne Grafikkarte:', await Promise.all([1, 2].map(n => fr(n).evaluate(() => { const g = renderer.getContext(); for (const k of ['drawElements', 'drawArrays']) g[k] = () => { }; top.__draw = true; const f = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; const a = []; let t = performance.now(); for (let i = 0; i < 90; i++) { const q = performance.now(); t += 17; frame(t); a.push(performance.now() - q); } window.requestAnimationFrame = f; top.__draw = false; for (const k of ['drawElements', 'drawArrays']) delete g[k]; f(frame); a.sort((x, y) => x - y); return [a[45], a[81]].map(x => +x.toFixed(1)); }))));

  // Pause gilt nur für den, der sie drückt; Controller weg und wieder da; tauschen
  await press(1, 9); ok('Pause nur rechts', (await pos(1)).mode === 'play' && (await pos(2)).mode === 'pause'); ok('kein gemeinsames Konto im Angebot', await fr(2).evaluate(() => $('p-coop').hidden && !$('p-zz').hidden && !$('p-zzpad').hidden)); await shot('zz-6-pause'); await press(1, 9);
  await pg.evaluate(() => { __pads[1] = null; }); await pg.waitForTimeout(500); ok('Controller weg wird rechts gemeldet', await pg.evaluate(() => !$('h2').querySelector('.lost').hidden && $('h1').querySelector('.lost').hidden));
  await pg.evaluate(() => mkPad(2, 'Xbox Wireless')); await press(2, 0); ok('anderer Platz, gleicher Spieler', await pg.evaluate(() => S[2].pad === 2 && $('h2').querySelector('.lost').hidden));
  await pg.evaluate(() => ZZP.swap()); await pg.waitForTimeout(400); await btn(2, 7, 1); await pg.waitForTimeout(900); ok('getauscht', (await pos(1)).thr > .9 && (await pos(2)).thr === 0); await btn(2, 7, 0); await pg.evaluate(() => ZZP.swap());

  // Speicher und Server getrennt
  await fr(1).evaluate(() => { G.money = 1111; }); await fr(2).evaluate(() => { G.money = 2222; });
  const ks = await pg.evaluate(() => Object.keys(localStorage)); ok('Speicher von Spieler 2 liegt unter seinem Namen, ohne PIN', ks.some(k => k.startsWith('zz:moritz:')) && !ks.includes('schnee-zz-spieler2') && !await pg.evaluate(() => Object.values(localStorage).some(v => v.includes('4321'))), ks.filter(k => k.startsWith('zz:')).length);
  await fr(1).evaluate(() => setPause(true)); await fr(1).click('#p-zz'); ok('Beenden fragt nach', (await fr(1).textContent('#p-zz')).includes('Nochmal')); await fr(1).click('#p-zz'); await pg.waitForURL('**/clans/', { timeout: 20000 });
  ok('jedes Konto hat sein eigenes Geld', sql("select string_agg(name || ':' || (profil->>'money'), ',' order by name) from ck_spieler") .split(',').sort().join() === 'Moritz:2222,p_k:1111', sql("select string_agg(name || ':' || (profil->>'money'), ',' order by name) from ck_spieler"));
  await pg.waitForFunction('window.READY === 1', null, { timeout: 240000 }); ok('danach wieder allein als p_k', await pg.evaluate(() => !ZZ && CL.name === 'p_k'));
  ok('Karrieren nicht vermischt', await pg.evaluate(() => JSON.parse(localStorage.getItem('schnee-online-abgleich')).n) === 'p_k');
  console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message); process.exit(2); });
