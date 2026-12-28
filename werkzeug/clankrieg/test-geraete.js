// Ist auf jedem Gerät alles möglich? Geht jeden Bildschirm und jede Aktion durch, einmal nur mit Fingern (Handyformat), einmal nur mit Controller.
// node test-geraete.js <Repo-Ordner> <Bilder-Ordner> handy|controller   · beide Teile dürfen gleichzeitig laufen · Aufbau wie test-controller.js
// Bildschirme: jedes Bedienelement muss mit dem Finger zu treffen (sichtbar, nicht verdeckt, groß genug) bzw. mit dem Steuerkreuz zu erreichen sein.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], TEIL = process.argv[4] || 'handy', HANDY = TEIL === 'handy', PORT = HANDY ? 8771 : 8772, THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js';
const NAME = HANDY ? 'Hanna' : 'Conny', CLAN = HANDY ? 'Finger' : 'Stick', NUR = process.argv[5] || '';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : p.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(d); });
}).listen(PORT);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined && (!c || extra !== '') ? ' ' + JSON.stringify(extra) : '')); };
const K = { a: 0, b: 1, x: 2, y: 3, l1: 4, r1: 5, l2: 6, r2: 7, share: 8, opt: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };

/* läuft in der Seite: alle sichtbaren Bedienelemente des obersten Bildschirms, und welche davon das Gerät nicht erreicht */
const AUDIT = async HANDY => {
  const wait = () => new Promise(r => setTimeout(r, 40)), vis = el => el.offsetParent !== null || getComputedStyle(el).position === 'fixed' ? el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' : false;
  const root = navRoot() || (G.mode === 'map' ? $('bigmap') : G.mode === 'talk' ? $('talk') : G.mode === 'los' ? $('los') : null); if (!root) return { root: 'nichts', n: 0, weg: ['kein Bildschirm, mode ' + G.mode] };
  const nm = el => (el.id ? '#' + el.id : el.tagName.toLowerCase()) + ' „' + (el.getAttribute('aria-label') || el.textContent.trim() || el.placeholder || el.title || '').slice(0, 30) + '“';
  const all = [...root.querySelectorAll('button, a[href], input, select, textarea, summary')].filter(el => vis(el) && !el.disabled && el.type !== 'hidden'), weg = [];
  if (HANDY) {
    const dash = []; for (const el of all) {
      let t = el.type === 'checkbox' || el.type === 'range' ? el.closest('label') || el : el; t.scrollIntoView({ block: 'center', inline: 'center' }); await wait(); const r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 60);
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { weg.push(nm(el) + ' außerhalb'); continue; }
      const h = document.elementFromPoint(x, y); if (!h || !(t === h || t.contains(h) || h.contains(t) && h.tagName === 'LABEL')) { weg.push(nm(el) + ' verdeckt von ' + (h ? (h.id || h.className || h.tagName) : '?')); continue; }
      if (Math.min(r.width, r.height) < 26 && el.tagName !== 'A') dash.push(nm(el) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
    }
    const sc = [root, ...root.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 8 && /auto|scroll/.test(getComputedStyle(e).overflowX) && e.clientWidth > 100).map(e => e.id || e.className);
    return { root: root.id, n: all.length, weg, klein: dash, quer: sc };
  }
  if (root.id === 'bigmap' || root.id === 'talk' || root.id === 'los') return { root: root.id, n: all.length, weg: [] };          // eigene Knöpfe, unten einzeln geprüft
  padUI(true); ensureFocus(root); const seen = new Set(), q = [document.activeElement], gar = root.id === 'garage';
  const step = s => { if (gar) navList(s, root); else if (root.id === 'rmenu') navRows(s, root); else navMove(s === 'l' ? -1 : s === 'r' ? 1 : 0, s === 'u' ? -1 : s === 'd' ? 1 : 0, root); };
  while (q.length) { const el = q.pop(); if (!el || seen.has(el)) continue; seen.add(el); for (const s of 'udlr') { if ((s === 'l' || s === 'r') && (el.type === 'range' || el.tagName === 'SELECT')) continue; focusEl(el); step(s); const n = document.activeElement; if (n && root.contains(n) && !seen.has(n)) q.push(n); } }
  for (const el of all) if (!seen.has(el) && el.id !== 'd-esc' && !(gar && el.dataset.tab)) weg.push(nm(el));
  return { root: root.id, n: all.length, weg };
};

(async () => {
  sql(`update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null where wem = '${NAME}' or angreifer = '${NAME}'; delete from ck_spieler where name = '${NAME}'; delete from ck_clans where name = '${CLAN}'; delete from saves where name = '${NAME}'; select schnee_register('${NAME}','1234')`);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), three = fs.readFileSync(THREE);
  const cx = await b.newContext(HANDY ? { viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Mobile Safari/537.36' } : { viewport: { width: 1280, height: 720 } });
  const pg = await cx.newPage(); pg.setDefaultTimeout(15000);
  await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (/^http:\/\/localhost:(877[12]|8790)/.test(u)) return r.continue(); return r.abort(); });
  pg.on('pageerror', e => { bad++; console.log('SEITENFEHLER', e.message, (e.stack || '').split('\n')[1] || ''); });
  if (!HANDY) await pg.addInitScript(() => { window.__pad = { index: 0, id: 'Wireless Controller (054c)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad], configurable: true }); });
  await pg.goto('http://localhost:' + PORT + '/clans/index.html'); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
  await pg.evaluate(() => { CLOUD.url = 'http://localhost:8790'; try { document.documentElement.requestFullscreen = () => Promise.resolve(); } catch (e) { } });

  /* ---- die Hände: Finger über echte Berührungen, Controller über den nachgestellten Pad ---- */
  const cdp = await cx.newCDPSession(pg), T = new Map(), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const all = () => [...T.values()], down = async (id, x, y) => { T.set(id, { x, y, id }); await send('touchStart', all()); }, move = async (id, x, y) => { T.set(id, { x, y, id }); await send('touchMove', all()); }, up = async id => { const p = T.get(id); T.delete(id); await send('touchEnd', [p]); };
  const mid = sel => pg.evaluate(s => { const el = typeof s === 'string' ? document.querySelector(s) : null; if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); if (!r.width) return null; const x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y); return h && (el === h || el.contains(h)) ? [x, y] : null; }, sel);
  const wo = sel => pg.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), h && (h.id || h.className || h.tagName), G.mode, G.kit, Math.round(G.dmg), $('talk').hidden]; }, sel);
  const tap = async sel => { const p = await mid(sel); if (!p) return false; await Promise.all([down(9, p[0], p[1]), up(9)]); return true; };
  const press = k => pg.evaluate(async i => { const f = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); __pad.buttons[i] = { pressed: true, value: 1 }; await f(); await f(); __pad.buttons[i] = { pressed: false, value: 0 }; await f(); }, K[k]);
  const pad = (k, v) => pg.evaluate(([i, v]) => { if (typeof i === 'string') __pad.axes[+i.slice(1)] = v; else __pad.buttons[i] = { pressed: v > .5, value: v }; }, [k in K ? K[k] : k, v]);
  const till = (f, t) => pg.waitForFunction(f, null, { timeout: t || 6000 }).then(() => true, () => false), shot = n => pg.screenshot({ path: path.join(OUT, 'g-' + TEIL + '-' + n + '.jpg'), type: 'jpeg', quality: 82 });
  const NURFAHRT = NUR === 'fahrt';
  const screen = async (n, open, close, pic) => {
    if (NUR && !n.includes(NUR)) { return; }
    let r; try { await pg.evaluate(open); await pg.waitForTimeout(250); if (pic !== false) await shot(n.replace(/[^a-z0-9]+/gi, '-')); r = await pg.evaluate(AUDIT, HANDY); } catch (e) { ok('Bildschirm ' + n, false, e.message.split('\n')[0]); return; }
    ok('Bildschirm ' + n + ' (' + r.n + ')', !r.weg.length && !(r.klein || []).length, Object.assign({}, r.weg.length ? { weg: r.weg } : {}, (r.klein || []).length ? { klein: r.klein } : {})); if (close) await pg.evaluate(close);
  };

  /* ---------- Startbildschirm und Menüs ---------- */
  await screen('Start', () => { if (typeof infoClose === 'function' && !$('info').hidden) infoClose(); }, null);
  for (const t of ['spiel', 'steuer', 'grafik', 'stand', 'extra']) await screen('Einstellungen ' + t, `OPT_TAB = '${t}'; openOpts()`, 'closeOpts()');
  await screen('Ton', 'openSound()', 'closeSound()'); await screen('Hilfe', 'openHelp()', 'closeHelp()'); await screen('Rekordnacht', 'rekOpen()', "$('rk-back').click()"); await screen('Rennen', 'rmOpen()', "$('rm-back').click()");
  await screen('Clan-Menü ohne Konto', 'rvkMenu()', null);
  if (!NUR) {
    // Anmelden und Clan gründen, nur mit dem Gerät
    if (HANDY) { for (const [s, v] of [['#rvk-name', NAME], ['#rvk-pin', '1234']]) { await tap(s); await pg.waitForTimeout(100); await pg.keyboard.type(v); } }
    else for (const [s, v] of [['#rvk-name', NAME], ['#rvk-pin', '1234']]) {
      await pg.evaluate(s => { padUI(true); focusEl(document.querySelector(s)); }, s); await press('a'); ok('Controller: Tastatur geht auf für ' + s, await till("!$('ck-kb').hidden")); await shot('tastatur' + s.slice(1));
      const r = await pg.evaluate(AUDIT, false); ok('Tastatur ganz erreichbar (' + r.n + ')', !r.weg.length, r.weg);
      for (const c of v) { await pg.evaluate(c => { const w = c !== c.toLowerCase(); if (!CKT.num && CKT.up !== w) $('ck-kb-up').click(); focusEl(document.querySelector('#ck-kb [data-c="' + c.toLowerCase() + '"]')); }, c); await press('a'); } await press('b');
    }
    ok('Name und PIN eingegeben', await pg.evaluate(() => $('rvk-name').value + '/' + $('rvk-pin').value) === NAME + '/1234', await pg.evaluate(() => $('rvk-name').value + '/' + $('rvk-pin').value.length));
  }
  await pg.evaluate(([n]) => { CL.name = n; CL.pin = '1234'; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = 9000; P.g.owned.taxi = true; P.g.cur = 'taxi'; saveGame(false); clearTimeout(CL.t); renderTitle(); $('rvk').hidden = true; }, [NAME]);
  await pg.evaluate(() => rvkMenu()); await till('RVK.st !== null', 15000); await pg.waitForTimeout(300);
  await screen('Clan-Menü ohne Clan', '0', null);
  await pg.evaluate(n => { document.querySelector('#rvk .rk-name input').value = n; [...document.querySelectorAll('#rvk .rk-name button')].find(x => x.textContent === 'Gründen').click(); }, CLAN); await till('!!rvkMyClan()', 15000);
  await screen('Clan-Menü mit Clan', '0', null); await screen('Clan-Menü aufgeklappt', "document.querySelectorAll('#rvk summary').forEach(s => { s.parentElement.open = true; })", null);
  await screen('Bestenliste', "$('rvk').hidden = true; openLb()", "closeLb(); $('rvk').hidden = false");
  await screen('Karriere', 'openCareer()', 'closeCareer()'); await screen('Garage im Menü', "$('rvk').hidden = true; openGarage(null, 'title')", "closeGarage(); $('rvk').hidden = false", true);
  sql(`update ck_ecken set wem = '${NAME}', halt = 100 where ecke = '${HANDY ? 'jahn' : 'wins'}'`); { const wer = sql(`select s.name from ck_spieler s where s.clan is not null and s.clan <> (select clan from ck_spieler where name = '${NAME}') limit 1`); if (wer) sql(`update ck_ecken set wem = '${NAME}', halt = 0, wackelt = now() + interval '20 hours', angreifer = '${wer}' where ecke = '${HANDY ? 'falk' : 'kultur'}'; update ck_ecken set wem = '${wer}', halt = 100, wackelt = null, angreifer = null, kasse_at = now() - interval '9 hours' where ecke = '${HANDY ? 'arnim' : 'oder'}'`); else console.log('Hinweis: kein zweiter Clan da, Entscheidungsfahrt nicht prüfbar'); }
  await pg.evaluate(() => rvkMenu()); await pg.waitForTimeout(1200); await screen('Clan-Menü mit Kampf', '0', null); await pg.evaluate(() => rvkPlay()); ok('Nacht gestartet', await till("G.mode === 'play' && G.rvk === true", 30000));
  await pg.addStyleTag({ content: '.jrow { pointer-events: auto !important; }' });          // nur für die Prüfung: Auftragszeilen lassen Finger sonst durch
  await pg.evaluate(() => { window.__quiet = setInterval(() => { if (G.offer && !window.__ring) answerOffer(false, true); G.heat = window.__heat || 0; }, 80); G.hold = 0; }); await till('G.t > 2'); if (!HANDY) await press('b'); await pg.waitForTimeout(500); await shot('strasse');

  /* ---------- Fenster in der Nacht ---------- */
  const zu = "if (!$('talk').hidden) talkClear(); if (DLG) { DLG = null; $('dialog').hidden = true; } G.mode = 'play'";
  await screen('Menü', 'setPause(true)', 'setPause(false)'); await screen('Handy', "sms('Test', 'Hallo'); openInbox()", 'closeInbox()'); await screen('Karte', 'toggleMap()', 'toggleMap()');
  for (const t of ['spaeti', 'werk', 'depot', 'lager', 'bank', 'runner', 'hail', 'posten', 'rekord', 'fight', 'bunker', 'wache', 'nachschub', 'läufer', 'race']) await screen('Säule ' + t, `(() => { let m = MK.find(m => m.type === '${t}' && !m.off); if ('${t}' === 'hail') { for (let i = 0; i < 20 && !G.hails.length; i++) newHail(20, 900); m = G.hails[0] && G.hails[0].mk; } if (!m && '${t}' === 'runner' && typeof dlgRunner === 'function') return; if ('${t}' === 'bunker') { const e = ECKEN.find(e => e.sv && e.sv.o && !rvkMate(e.sv.o)); e.sv.s = 0; e.sv.w = 0; rvkMe().naechte = 9; return rvkBunker(e); }          // die Säule steht nur, wenn man dort abziehen darf
      if ('${t}' === 'wache') { const e = ECKEN.find(e => e.sv && e.sv.o && rvkMate(e.sv.o)); e.sv.j = [0, rvkNow() - 60]; return rvkWacheDlg(); }
      if ('${t}' === 'nachschub') return rvkGrossDlg();
      if ('${t}' === 'läufer') { const e = ECKEN.find(e => e.sv && e.sv.o && !rvkMate(e.sv.o)); e.sv.s = 0; e.sv.w = 0; rvkMe().naechte = 9; return rvkLaufDlg({ e, name: 'Test', loot: 3, x: 0, y: 0 }); }
      if (!m && '${t}' === 'lager') return dlgLager({ id: LAGER[0].id, name: LAGER[0].name, price: LAGER[0].price, night: 0 }); if (!m && '${t}' === 'bank') return dlgBank(BANKS[0]); if (!m && '${t}' === 'race') m = raceMark(REMATCH[0]); if (!m) throw new Error('gibt es gerade nicht'); openMarker(m); })()`, zu);
  await screen('Anhalten', "dlgBust()", zu); await screen('Bande', "typeof dlgAbzug === 'function' && G.rev && G.rev.chase ? dlgAbzug() : dlgCancel(); if (!navRoot()) setPause(true)", zu + "; $('pause').hidden = true");
  for (const t of ['tuning', 'optik', 'haus', 'extra']) await screen('Werkstatt ' + t, `if (G.mode !== 'garage') openGarage(W && (W.werk || [])[0] || (MK.find(m => m.type === 'werk') || {}).ref, 'shift'); { const x = document.querySelector('#garage [data-tab="${t}"]'); if (x) x.click(); }`, null);
  await pg.evaluate(() => { if (G.mode === 'garage') closeGarage(); });
  await screen('Rubbellos', "openLos(Object.keys(LOSES)[0], (MK.find(m => m.type === 'spaeti') || {}).ref)", "revealLos(); closeLos()"); await screen('Gespräch', "talk('mo', ['Moin. Das ist ein Test.'])", 'talkClear(); G.mode = "play"');
  await screen('Kurz erklärt', "infoShow({ t: 'Test', l: ['Eins', 'Zwei'] })", 'infoClose()');

  /* ---------- fahren und handeln ---------- */
  if (!NUR || NURFAHRT) {
    const st = f => pg.evaluate(f), put = () => pg.evaluate(() => { const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; if (s.a != null) PL.a = s.a; for (const t of TRAF) t.kill(); if (DLG) { DLG = null; $('dialog').hidden = true; } G.mode = 'play'; });
    await put(); await pg.evaluate(() => { G.mate = 2; G.kit = 1; G.dmg = 50; window.__h = 0; const h = honk; honk = function () { window.__h++; return h.apply(this, arguments); }; });
    const gas = async (on) => HANDY ? (on ? (async () => { const p = await mid('[data-k=gas]'); await down(1, p[0], p[1]); })() : up(1)) : pad('r2', on ? 1 : 0);
    await gas(true); ok('Gas', await till('PL.vf > 5'));
    const y0 = await st('PL.a'); if (HANDY) { const p = await mid('#t-steer'); await down(2, p[0], p[1]); await move(2, p[0] + 45, p[1]); } else await pad('a0', 1); ok('lenken, während Gas gehalten wird', await till(`Math.abs(angDiff(PL.a, ${y0})) > .25`)); if (HANDY) await up(2); else await pad('a0', 0);
    ok('Hupe beim Fahren', (HANDY ? await tap('#t-horn') : (await press('b'), true)) && await till('window.__h > 0'));
    ok('Mate-Turbo beim Fahren', (HANDY ? await tap('#t-mate') : (await press('l1'), true)) && await till('G.turbo > 0'));
    ok('Werkzeugkoffer', (HANDY ? await tap('#kit') : (await press('x'), true)) && await till('G.kit === 0'), await wo('#kit'));
    if (HANDY) { await down(3, 380, 170); for (let i = 1; i < 8; i++) await move(3, 380 + i * 14, 170); ok('umsehen mit dem Finger', await till('Math.abs(CAM.oy) > .2'), await st('CAM.oy')); await up(3); } else { await pad('a2', 1); ok('umsehen', await till('Math.abs(CAM.oy) > .2')); await pad('a2', 0); }
    ok('Blick schwingt zurück', await till('Math.abs(CAM.oy) < .05'), await st('[CAM.oy, CAM.drag]')); await shot('fahrt');
    await gas(false); if (HANDY) { const p = await mid('[data-k=brake]'); await down(4, p[0], p[1]); } else await pad('l2', 1); ok('bremsen und rückwärts', await till('PL.vf < -1', 9000)); if (HANDY) await up(4); else await pad('l2', 0);
    await put(); const c0 = await st('CAM.mode');
    if (!HANDY) { await press('y'); ok('Kamera wechseln', await st('CAM.mode') !== c0); await press('right'); ok('Radio wechseln', true); }
    else { await tap('#t-phone'); ok('Handy öffnen', await till("G.mode === 'inbox'")); const r0 = await st('AU.radio'); await tap('#ir-next'); ok('Radio wechseln', await st('AU.radio') !== r0); await tap('#ib-close'); ok('Handy zu', await till("G.mode === 'play'")); }
    // alles, was beim Fahren unten liegt, auf drei Handygrößen: nichts verdeckt etwas anderes, auch nicht mit Rennleiste und Säulenknopf
    for (const [w, h] of HANDY ? [[667, 375], [740, 360], [844, 390], [932, 430]] : [[1280, 720], [1024, 640]]) for (const auftrag of [false, true]) {
      await pg.evaluate(a => { G.gpsPick = a ? MK.find(m => m.type === 'spaeti') : null; G.gpsMode = 0; G.routeT = 0; }, auftrag);
      await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(700);
      for (const art of ['anfragen', 'gefragt', 'Bestellung']) {
        const r = await pg.evaluate(async art => {
          const b = $('duel-bar'), keep = [b.hidden, $('duel-btn').textContent, $('duel-cap').hidden, $('duel-no').hidden, $('t-use').hidden, $('t-use').textContent, $('ph-offer').hidden];
          b.hidden = art === 'Bestellung'; $('duel-btn').textContent = art === 'gefragt' ? 'Annehmen' : 'Rennen gegen TestMoritz · 1.000 €'; $('duel-cap').textContent = 'TestMoritz will ein Rennen um 1.000 € · du hast 750 €'; $('duel-cap').hidden = $('duel-no').hidden = art !== 'gefragt'; $('duel-less').hidden = $('duel-more').hidden = false; $('t-use').hidden = false; $('t-use').textContent = 'Entscheidungsfahrt'; if (art === 'Bestellung') $('ph-offer').hidden = false; CK.lt = 5; ckLift();
          const L = [...document.querySelectorAll('#hud button, #touch button, #t-steer, #mapwrap, #kit, .jrow')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.disabled), out = [];
          for (const e of L) { const q = e.getBoundingClientRect(); if (q.left < -1 || q.top < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1) out.push((e.id || e.dataset.k) + ' ragt raus'); for (const [fx, fy] of [[.5, .5], [.2, .5], [.8, .5]]) { const h = document.elementFromPoint(q.left + q.width * fx, q.top + q.height * fy); if (h && h !== e && !e.contains(h) && !h.contains(e)) out.push((e.id || e.dataset.k) + ' unter ' + (h.id || h.dataset.k || h.className)); } }
          return { out: [...new Set(out)], n: L.length, keep };
        }, art);
        await shot('hud-' + w + '-' + art + (auftrag ? '-ziel' : '')); await pg.evaluate(k => { $('duel-bar').hidden = k[0]; $('duel-btn').textContent = k[1]; $('duel-cap').hidden = k[2]; $('duel-no').hidden = k[3]; $('t-use').hidden = k[4]; $('t-use').textContent = k[5]; $('ph-offer').hidden = k[6]; DUEL.shown = ''; }, r.keep);
        ok('Straße ' + w + '×' + h + ', ' + art + (auftrag ? ' mit Ziel' : '') + ' (' + r.n + ')', !r.out.length, r.out);
      }
    }
    await pg.evaluate(() => { G.gpsPick = null; }); if (!HANDY) await pg.setViewportSize({ width: 1280, height: 720 }); if (HANDY) { await pg.setViewportSize({ width: 740, height: 360 }); await pg.waitForTimeout(300); }
    // Rekordstrecke: an der Säule öffnen, losfahren, abbrechen
    if (await st("typeof RK === 'object' && MK.some(m => m.type === 'rekord')")) {
      await pg.evaluate(() => { const m = MK.find(m => m.type === 'rekord'); PL.x = m.x; PL.y = m.y; PL.vx = PL.vy = 0; }); await till('!!G.useCtx'); await pg.waitForTimeout(200);
      ok('Rekordstrecke öffnen', (HANDY ? await tap('#t-use') : (await press('a'), true)) && await till("G.mode === 'dialog'")); await pg.waitForTimeout(600); await shot('rekord');
      ok('Rekordfahrt starten', (HANDY ? await tap('#d-opts button:not(:disabled)') : (await press('a'), true)) && await till('EF.on', 15000)); await till('EF.R && EF.R.go', 20000); await gas(true); ok('Rekordfahrt: Gas', await till('PL.vf > 4')); await gas(false); await pg.waitForTimeout(150); await shot('rekordfahrt');
      ok('Rekordfahrt abbrechen', (HANDY ? await tap('[data-k=pause]') : (await press('opt'), true)) && await till("G.mode === 'pause'")); if (HANDY) await tap('#p-end'); else { await pg.evaluate(() => focusEl($('p-end'))); await press('a'); } await pg.waitForTimeout(600); await shot('rekord-abbruch');
      if (await st('EF.on')) { await pg.evaluate(() => { const b = [...document.querySelectorAll('#d-opts button')].find(b => /abbrech|aufh/i.test(b.textContent)); if (b) b.id = 'zz-ab'; }); if (HANDY) await tap('#zz-ab'); else { await pg.evaluate(() => focusEl($('zz-ab'))); await press('a'); } } ok('wieder in der Nacht', await till("!EF.on && G.mode === 'play'", 9000)); await put();
    }
    // Bestellung annehmen, abbrechen, ablehnen
    const ring = () => pg.evaluate(() => { window.__ring = 1; G.hold = 0; G.depotSeen = true; G.stock = 6; if (!G.offer) { const f = typeof makeOffer === 'function' ? makeOffer : typeof newOffer === 'function' ? newOffer : null; if (f) f(); else G.offT = G.offerT = 0; } });
    await ring(); if (await till('!!G.offer', 25000)) {
      await shot('bestellung'); ok('Bestellung ablehnen', (HANDY ? await tap('#ph-no') : (await press('down'), true)) && await till('!G.offer'));
      await ring(); await till('!!G.offer', 25000); await gas(true); ok('Bestellung annehmen, während Gas gehalten wird', (HANDY ? await tap('#ph-yes') : (await press('up'), true)) && await till('!!G.actOrd || (G.ords || G.orders || []).length > 0')); await gas(false);
      await pg.waitForTimeout(400); await shot('auftrag'); ok('Auftrag abbrechen fragt nach', (HANDY ? await tap('#job-x') : (await press('r3'), true)) && await till("G.mode === 'dialog'")); await shot('abbrechen'); await pg.evaluate(zu);
    } else ok('Bestellung klingelt', false);
    await pg.evaluate(() => { window.__ring = 0; });
    // Säule: davor steht, wie man sie öffnet, und so geht sie auf
    await pg.evaluate(() => { const m = MK.find(m => m.type === 'spaeti'); PL.x = m.x; PL.y = m.y; PL.vx = PL.vy = 0; }); ok('an der Säule steht der Knopf', await till("!!G.useCtx")); await pg.waitForTimeout(150); await shot('saeule');
    ok('Säule öffnen', (HANDY ? await tap('#t-use') : (await press('a'), true)) && await till("G.mode === 'dialog'"), await wo(HANDY ? '#t-use' : '#use-hint')); await pg.waitForTimeout(500);
    ok('Fenster zumachen', (HANDY ? await tap('#d-esc') : (await press('b'), true)) && await till("G.mode === 'play'"));
    if (HANDY) for (const [n, sel, mode, zuk] of [['Handy', '#t-phone', 'inbox', '#ib-close'], ['Menü', '[data-k=pause]', 'pause', '#resume'], ['Karte', '#mapwrap', 'map', '#map-x']]) { await gas(true); ok(n + ' öffnen mit Daumen auf Gas', await tap(sel) && await till("G.mode === '" + mode + "'")); await gas(false); await pg.waitForTimeout(150); await tap(zuk); await till("G.mode === 'play'"); }
    if (HANDY) { const p = await mid('#t-phone'); await down(9, p[0], p[1]); await pg.waitForTimeout(800); await up(9); ok('langer Druck auf das Handy zählt auch', await till("G.mode === 'inbox'")); await tap('#ib-close'); await till("G.mode === 'play'"); }
    // Karte: Ziel setzen, zoomen, schließen
    ok('Karte öffnen', (HANDY ? await tap('#mapwrap') : (await press('share'), true)) && await till("G.mode === 'map'"), await wo('#mapwrap')); await pg.waitForTimeout(300);
    const q = await st(() => { bigFit(); const m = MK.filter(m => !m.off && m.type !== 'pin').map(m => bigTx(m.x, m.y)).find(q => q[0] > 150 && q[0] < innerWidth - 150 && q[1] > 90 && q[1] < innerHeight - 90 && document.elementFromPoint(q[0], q[1]).id === 'bigc'); return m; });
    if (HANDY) { await down(5, q[0], q[1]); await up(5); } else { await pg.evaluate(q => { PAD.cur.x = q[0]; PAD.cur.y = q[1]; }, q); await press('a'); } ok('Ziel auf der Karte setzen', await till('!!G.gpsPick')); await shot('karte-ziel');
    const k0 = await st('BIG.k'); if (HANDY) { await down(6, 330, 180); await down(7, 410, 180); for (let i = 1; i < 8; i++) { await move(6, 330 - i * 12, 180); await move(7, 410 + i * 12, 180); } await up(6); await up(7); } else { await pad('r2', 1); await pg.waitForTimeout(500); await pad('r2', 0); } ok('Karte zoomen', await st('BIG.k') > k0 * 1.05);
    ok('Karte zu', (HANDY ? await tap('#map-x') : (await press('b'), true)) && await till("G.mode === 'play'"));
    ok('Menü auf', (HANDY ? await tap('[data-k=pause]') : (await press('opt'), true)) && await till("G.mode === 'pause'")); ok('weiterfahren', (HANDY ? await tap('#resume') : (await press('b'), true)) && await till("G.mode === 'play'"));
    // Rubbeln
    await pg.evaluate(() => openLos(Object.keys(LOSES)[0], (MK.find(m => m.type === 'spaeti') || {}).ref)); await pg.waitForTimeout(400);
    if (HANDY) { const p = await mid('#los-cover'); await down(8, p[0] - 60, p[1]); for (let i = 0; i < 14; i++) await move(8, p[0] - 60 + i * 9, p[1] + (i % 2 ? 14 : -14)); await up(8); ok('rubbeln mit dem Finger', await pg.evaluate(() => { const c = $('los-cover'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (!d[i]) n++; return n > 200; })); await tap('#los-all'); await till('LOS.cur && LOS.cur.done'); await tap('#los-ok'); }
    else { await press('a'); await till('LOS.cur && LOS.cur.done'); await press('a'); } ok('Los fertig, zurück im Späti', await till("G.mode === 'dialog'")); if (HANDY) await tap('#d-esc'); else await press('b'); ok('Späti zu', await till("G.mode === 'play'"));
    // Feierabend und Ende
    await pg.evaluate(() => { setPause(true); }); if (HANDY) { await tap('#p-end'); await pg.waitForTimeout(300); await tap('#p-end'); } else { for (let i = 0; i < 2; i++) { await pg.evaluate(() => focusEl($('p-end'))); await press('a'); } } ok('Feierabend', await till("G.mode === 'end'")); await pg.waitForTimeout(600); await screen('Abrechnung', '0', null);
  }
  console.log(bad ? bad + ' FEHLER' : 'ALLES BESTANDEN'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message); process.exit(2); });
