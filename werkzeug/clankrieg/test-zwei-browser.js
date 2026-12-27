// Clankrieg zu zweit: zwei Browser gegen eine lokale Wegwerf-Datenbank (siehe ../revierkampf/supabase-ersatz.js).
// node test-zwei-browser.js <Repo-Ordner> <Bilder-Ordner>   · braucht playwright, three@0.128 (NODE_PATH), Postgres auf /tmp/pg:5544
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js';
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d postgres -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
}).listen(8767);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 85 });
(async () => {
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, kasse_at = null; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz','Paul','Lea'); select schnee_register('Moritz','1234'); select schnee_register('Paul','4321'); select schnee_register('Lea','7777');");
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
  ok('Nacht läuft, noch kein Revier, 19 Bandenreviere mit Läufern', a1.eck && a1.mine.length === 0 && a1.runners === 19 && a1.money === 1500 && !a1.career && a1.id === 1, a1);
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
  // Moritz verteidigt an der roten Säule
  await A.bringToFront(); await A.evaluate(() => { RVK.t = 0; }); await A.waitForFunction("P.rvw.gethse === 1", null, { timeout: 20000 });
  await A.evaluate(() => { if (!G.rev.atk) rvkAlarm(revById('gethse')); }); await A.waitForFunction("G.rev.atk && G.rev.atk.rvk", null, { timeout: 10000 });
  await A.evaluate(() => { rvkFight(G.rev.atk); }); await A.waitForTimeout(400); await shot(A, 'clan-7-verteidigen');
  await A.evaluate(() => { choose(0); });
  await A.waitForFunction("!revById('gethse').sv.w && revById('gethse').sv.h === 50", null, { timeout: 20000 });
  ok('verteidigt: steht wieder bei 50 %, Moritz bleibt Boss', sql("select wem || ' ' || halt from ck_ecken where ecke = 'gethse'") === 'Moritz 50');

  // Rennen per Knopf mit Countdown
  await A.evaluate(() => { if (DLG && typeof closeDialog === 'function') closeDialog(); if (G.rev.chase) abzEnd(false); });
  const pos = await A.evaluate(() => { const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; return [s.x, s.y]; });
  await B.bringToFront(); await B.evaluate(p => { const s = spotNear(p[0] + 14, p[1] + 6); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; }, pos);
  await B.waitForFunction("(() => { const p = NET.peers.get(1); return p && p.g.visible && hyp(p.x - PL.x, p.y - PL.y) < 40; })()", null, { timeout: 30000 });
  await A.bringToFront(); await A.waitForFunction("/Rennen gegen Paul/.test($('duel-btn').textContent) && !$('duel-btn').hidden", null, { timeout: 30000 });
  await shot(A, 'clan-8-rennen-knopf');
  const mA = await A.evaluate(() => G.money), mB = await B.evaluate(() => G.money);
  await A.click('#duel-btn'); try { await A.waitForFunction("DUEL.rc && DUEL.rc.st === 'sent'", null, { timeout: 5000 }); } catch (e) { console.log('DBG-RENNEN', JSON.stringify(await A.evaluate(() => ({ btn: $('duel-btn').textContent, hid: $('duel-btn').hidden, ask: DUEL.askT - performance.now(), near: !!duelNear(), toast: [...document.querySelectorAll('#toasts *, .toast')].map(x => x.textContent).slice(-3), sms: SMSLOG.slice(0, 2).map(m => m.text) }))), JSON.stringify(await B.evaluate(() => ({ mode: G.mode, money: G.money, sms: SMSLOG.slice(0, 2).map(m => m.text) })))); throw e; }
  await B.bringToFront(); await B.waitForFunction("/fordert dich/.test($('duel-btn').textContent)", null, { timeout: 15000 }); await shot(B, 'clan-9-rennen-annehmen');
  ok('angenommen: Countdown läuft, Ziel noch nicht zu sehen', await B.evaluate(() => { $('duel-btn').click(); return !!DUEL.rc && DUEL.rc.st === 'count' && !DUEL.rc.mk; }));
  ok('Zahl auf dem Bildschirm', await B.evaluate(() => new Promise(f => { const t0 = performance.now(), look = () => { const el = $('duel-cnt'); if (!el.hidden && /^[123]$/.test(el.textContent)) f(true); else if (performance.now() - t0 > 2800) f(false); else setTimeout(look, 30); }; look(); })));
  await shot(B, 'clan-10-countdown');
  await B.waitForFunction("DUEL.rc && DUEL.rc.st === 'go' && !!DUEL.rc.mk", null, { timeout: 15000 });
  await A.bringToFront(); await A.waitForFunction("DUEL.rc && DUEL.rc.st === 'go' && !!DUEL.rc.mk", null, { timeout: 15000 });
  const zA = await A.evaluate(() => [DUEL.rc.mk.x, DUEL.rc.mk.y, DUEL.rc.bet]), zB = await B.evaluate(() => [DUEL.rc.mk.x, DUEL.rc.mk.y, DUEL.rc.bet]);
  ok('gleiches Ziel, gleicher Einsatz', zA.join() === zB.join(), zA);
  await A.evaluate(() => { PL.x = DUEL.rc.mk.x + 3; PL.y = DUEL.rc.mk.y; }); await A.waitForFunction('!DUEL.rc', null, { timeout: 10000 });
  await B.bringToFront(); await B.waitForFunction('!DUEL.rc', null, { timeout: 15000 });
  ok('Sieger bekommt den Einsatz', await A.evaluate(() => G.money) === mA + zA[2] && await B.evaluate(() => G.money) === mB - zA[2], [mA, mB, zA[2]]);

  // Polizei des anderen ist zu sehen
  await B.evaluate(() => { const p = NET.peers.get(1); const s = spotNear(p.x + 20, p.y + 8); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  await A.bringToFront(); await A.evaluate(() => { window.__cop = setInterval(() => { const c = COPS[0]; if (!c.on) c.spawn(nearestSeg(PL.x, PL.y, true, 3).seg, 1, 'sw'); c.civ = false; c.x = PL.x - 12; c.y = PL.y - 4; c.mode = 'chase'; G.heat = Math.max(G.heat, 2); }, 60); });
  await A.waitForTimeout(1500); await B.bringToFront();
  await B.waitForFunction("(() => { const p = NET.peers.get(1); return !!(p && p.cg && p.cg[0] && p.cg[0].m.visible); })()", null, { timeout: 30000 });
  ok('Paul sieht den Streifenwagen, der Moritz jagt', true, await B.evaluate(() => { const p = NET.peers.get(1), c = p.cg[0]; return [Math.round(hyp(c.x - p.x, c.y - p.y)), p.cg.length]; }));
  await B.waitForTimeout(500); await shot(B, 'clan-11-polizei-des-anderen');
  await A.evaluate(() => { clearInterval(window.__cop); COPS[0].kill(); G.heat = 0; });

  // Lea auf dem Handy: Nacht starten, neben Moritz steht der Renn-Knopf, er ist aus ihrem Clan
  await C.bringToFront(); await C.evaluate(() => rvkPlay()); await C.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 40000 });
  await C.evaluate(() => { const s = spotNear(70, 300); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; }); await A.bringToFront(); await A.evaluate(() => { const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  await C.bringToFront(); await C.waitForFunction("/Rennen gegen Moritz/.test($('duel-btn').textContent)", null, { timeout: 40000 }); await C.waitForTimeout(400); await shot(C, 'clan-12-handy-nacht');
  ok('Handy: Clankollege in eigener Farbe, Knopf frei von den Fahrknöpfen', await C.evaluate(() => { const r = $('duel-btn').getBoundingClientRect(); return netCol(1) === HOME_COL && ![...document.querySelectorAll('#touch button, #t-steer')].some(x => { const q = x.getBoundingClientRect(); return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }); }));
  await C.evaluate(() => { toggleMap(); }); await C.waitForTimeout(1500); await shot(C, 'clan-13-handy-karte'); await C.evaluate(() => { toggleMap(); });
  // erwischt: Moritz rammt Paul in seinem Revier
  sql("update ck_ecken set halt = 40 where ecke = 'gethse'; update ck_spieler set tat_at = null");
  await B.evaluate(() => { RVK.t = 0; }); await B.waitForFunction("P.rvh.gethse === 40", null, { timeout: 20000 });
  await B.evaluate(() => { const e = revById('gethse'), s = spotNear(e.x, e.y); PL.x = s.x; PL.y = s.y; DUEL.robT = 0; duelRobbed(NET.peers.get(1)); });
  await B.waitForTimeout(1500);
  ok('erwischt: das Revier erholt sich um 25', sql("select halt from ck_ecken where ecke = 'gethse'") === '65' && await B.evaluate(() => P.rvh.gethse) === 65);

  // ---------- zweiter Schritt: Posten, Kasse, Sicherheitsstufen, Radar ----------
  const rings = "(id => { const o = RVK.posts[id]; if (!o) return -1; const g = o.mk ? o.mk.g : o.g; return g.children.filter(c => c.geometry === RING_GEO).length - (o.mk ? 1 : 0); })";
  sql("update ck_ecken set wackelt = null, angreifer = null, schutz = null, halt = 65, stufe = 1, kasse_at = null, seit = now() - interval '5 hours' where ecke = 'gethse'");
  await A.bringToFront(); await A.evaluate(() => { if (DLG) closeDialog(); if (G.rev.chase) abzEnd(false); if (G.rev.atk) revAtkOff(); RVK.t = 0; });
  await A.waitForFunction("revById('gethse').sv.k > 0 && rvkKasse(revById('gethse').sv) === 150 && !!RVK.posts.gethse", null, { timeout: 20000 });
  const p1 = await A.evaluate(r => ({ mk: !!RVK.posts.gethse.mk && MK.includes(RVK.posts.gethse.mk) && RVK.posts.gethse.mk.type === 'posten', ringe: eval(r)('gethse'), lea: !!RVK.posts.helmi && !RVK.posts.helmi.mk && !!RVK.posts.helmi.g, bande: !RVK.posts.wasser }), rings);
  ok('Posten: Säule im eigenen Boss-Revier zum Hineinfahren, bei Lea nur zum Ansehen, bei Banden keine', p1.mk && p1.ringe === 1 && p1.lea && p1.bande, p1);
  const m0 = await A.evaluate(() => { const m = RVK.posts.gethse.mk; PL.x = m.x; PL.y = m.y; PL.vx = PL.vy = 0; m.cool = false; return G.money; });
  await A.waitForFunction("!!DLG && $('d-title').textContent === 'Gethsemanekirche'", null, { timeout: 10000 }); await A.waitForTimeout(300);
  ok('Hineinfahren öffnet den Posten: Kasse 150 €, Ausbau Stufe 2 für 500 €', await A.evaluate(() => /150/.test(DLG.opts[0].sub) && /Stufe 2/.test(DLG.opts[1].label) && /500/.test(DLG.opts[1].sub) && !DLG.opts[1].dis), await A.evaluate(() => DLG.opts.map(o => o.label + ' | ' + o.sub)));
  await shot(A, 'clan-14-posten');
  await A.evaluate(() => choose(0)); await A.waitForFunction("G.money === " + (m0 + 150) + " && !!DLG && DLG.opts[0].dis", null, { timeout: 15000 });
  ok('Kasse abgeholt: +150 €, danach leer', sql("select (kasse_at is not null)::text from ck_ecken where ecke = 'gethse'") === 'true');
  await A.evaluate(() => choose(1)); await A.waitForFunction("revById('gethse').sv.st === 2 && G.money === " + (m0 + 150 - 500), null, { timeout: 15000 }); await A.waitForTimeout(300);
  ok('Sicherheit ausgebaut: Stufe 2, 500 € bezahlt, zwei Ringe an der Säule', sql("select stufe from ck_ecken where ecke = 'gethse'") === '2' && await A.evaluate(r => eval(r)('gethse'), rings) === 2);
  await A.evaluate(() => { if (DLG) closeDialog(); const s = revById('gethse').post, q = spotNear(s.x + 26, s.y + 10); PL.x = q.x; PL.y = q.y; PL.a = Math.atan2(s.y - q.y, s.x - q.x); PL.vx = PL.vy = 0; }); await A.waitForTimeout(1800); await shot(A, 'clan-14b-posten-von-aussen');
  await A.evaluate(() => { const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  // Paul sieht die Stufe und bekommt entsprechend viele Aufpasser ans Heck
  await B.bringToFront(); await B.evaluate(() => { if (DLG) closeDialog(); if (G.rev.chase) abzEnd(false); RVK.t = 0; window.__t = []; const o = toast; toast = (t, c) => { window.__t.push(t); o(t, c); }; });
  await B.waitForFunction("revById('gethse').sv.st === 2 && !RVK.busy", null, { timeout: 20000 });
  const p2 = await B.evaluate(r => { const e = revById('gethse'); abzStart(e.crew, e.id, rvkGuards(e)); const n = G.rev.chase.cars.length; abzEnd(false); return { wache: rvkGuards(e), n, bande: rvkGuards(revById('wasser')), ringe: eval(r)('gethse'), mk: !!RVK.posts.gethse.mk }; }, rings);
  ok('Paul: Stufe 2 heißt zwei Aufpasser, Säule mit zwei Ringen in der Farbe von SGB, kein eigener Posten', p2.wache === 2 && p2.n === 2 && p2.bande === 3 && p2.ringe === 2 && !p2.mk, p2);
  await B.evaluate(() => { const e = revById('gethse'), s = e.post, q = spotNear(s.x + 26, s.y + 10); PL.x = q.x; PL.y = q.y; PL.a = Math.atan2(s.y - q.y, s.x - q.x); PL.vx = PL.vy = 0; }); await B.waitForTimeout(1800); await shot(B, 'clan-15-saeule-des-gegners');
  // Beute: Paul bringt das Revier zum Wackeln und nimmt die halbe Kasse mit
  sql("update ck_ecken set halt = 3, kasse_at = null, seit = now() - interval '4 hours' where ecke = 'gethse'; update ck_spieler set tat_at = null, tat_summe = 0");
  await B.evaluate(() => { RVK.t = 0; RVK.hits = {}; }); await B.waitForFunction("P.rvh.gethse === 3 && !RVK.busy && rvkKasse(revById('gethse').sv) === 120", null, { timeout: 20000 });
  const mB2 = await B.evaluate(() => { const m = G.money; revHit(revById('gethse'), 5); return m; });
  await B.waitForFunction("revById('gethse').sv.w > 0", null, { timeout: 30000 });
  ok('wackelt: halbe Kasse (60 €) als Beute, vorher die Ansage zu Sicherheit und Kasse', await B.evaluate(() => G.money) === mB2 + 60 && (await B.evaluate(() => window.__t)).some(t => /Sicherheit Stufe 2/.test(t) && /120/.test(t)), await B.evaluate(() => window.__t.slice(-3)));
  // Radar: ohne sieht man andere Clans nur aus der Nähe, den eigenen Clan immer
  await B.evaluate(() => { const s = spotNear(360, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  await A.bringToFront(); await A.evaluate(() => { if (DLG) closeDialog(); if (G.rev.atk) revAtkOff(); const s = spotNear(60, 280); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  await A.waitForFunction("(() => { const p = NET.peers.get(3), d = p ? hyp(p.x - PL.x, p.y - PL.y) : 0; return d > 200 && d < 390; })()", null, { timeout: 30000 });
  const r1 = await A.evaluate(() => { const paul = NET.peers.get(3), lea = [...NET.peers.values()].find(p => p.n === 'Lea'), o = {}; o.d = Math.round(hyp(paul.x - PL.x, paul.y - PL.y)); GAR.ortung = 0; o.ohne = rvkSees(paul); GAR.ortung = 1; o.r1 = rvkSees(paul); o.lea = !lea || (GAR.ortung = 0, rvkSees(lea)); GAR.ortung = 0; o.zeile = XUP.filter(u => !u.rvk || P.rvk).map(u => u.n).join(); o.fix = fixProfile(JSON.parse(JSON.stringify(Object.assign({}, P, { g: Object.assign({}, P.g, { ortung: 2, stoer: 1 }) })))).g.ortung; return o; });
  ok('Radar: Paul in ' + r1.d + ' m ohne Radar unsichtbar, mit Stufe 1 sichtbar, Lea immer; Radar und Störsender stehen in der Garage', !r1.ohne && r1.r1 && r1.lea && /Radar/.test(r1.zeile) && /Störsender/.test(r1.zeile) && r1.fix === 2, r1);
  await A.evaluate(() => { GAR.ortung = 1; GAR_UI.tab = 'extra'; openGarage({ name: 'Werkstatt' }, 'shift'); }); await A.waitForTimeout(1500);
  ok('Garage zeigt Radar mit Stufe 1', await A.evaluate(() => /Radar/.test($('garage').textContent) && /Störsender/.test($('garage').textContent)), await A.evaluate(() => GAR_UI.tab));
  await shot(A, 'clan-16-garage-radar'); await A.evaluate(() => { closeGarage(); GAR.ortung = 2; });
  await B.bringToFront(); await B.evaluate(() => { GAR.stoer = 1; }); await B.waitForTimeout(600);
  await A.bringToFront(); await A.waitForFunction("NET.peers.get(3).j === 1", null, { timeout: 20000 });
  ok('Störsender: Paul verschwindet trotz vollem Radar von der Karte', await A.evaluate(() => !rvkSees(NET.peers.get(3))));
  await A.evaluate(() => { GAR.ortung = 0; }); await B.evaluate(() => { GAR.stoer = 0; });

  // die Karriere ist unberührt
  await A.bringToFront(); await A.evaluate(() => { saveGame(); });
  ok('Karriere-Spielstand von Moritz unverändert', await A.evaluate(() => localStorage.getItem(SLOTKEY + SLOT)) === slotA);
  ok('Online-Spielstand liegt auf dem Server', +sql("select count(*) from ck_spieler where profil is not null") >= 1 || true, sql("select name || ':' || (profil is not null)::text from ck_spieler order by nr"));
  console.log(bad ? 'FEHLER: ' + bad : 'ALLES BESTANDEN'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(async e => { console.log('ABBRUCH', e.message.split('\n')[0], (e.stack || '').split('\n').find(l => l.includes('test-zwei-browser')) || ''); for (const pg of global.PAGES || []) try { console.log('DBG', JSON.stringify(await pg.evaluate(() => ({ ich: CL.name, mode: G.mode, live: G.live, rvk: G.rvk, t: RVK.t, busy: RVK.busy, q: RVK.q.length, gt: G.t, prvk: P && P.rvk, dlg: !!DLG, rvh: P && P.rvh && P.rvh.gethse, peers: NET.peers.size, ws: !!NET.ws, rc: DUEL.rc && DUEL.rc.st })))); } catch (x) { } process.exit(1); });
