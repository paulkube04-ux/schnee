// Clankrieg, Stück c: Läufer im Knast (Kaution, rausholen), Nachschub fahren, dritter Läufer über einen Gefallen. Ein Browser, eigene Wegwerf-Datenbank.
// node test-knast.js <Repo-Ordner> <Bilder-Ordner>   · Datenbank "c3" auf /tmp/pg:5544 (CK_DB), supabase-ersatz.js dafür auf 8792 (CK_SHIM)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js', DB = process.env.CK_DB || 'c3', SHIM = 'http://localhost:' + (process.env.CK_SHIM || 8792), PORT = 8772;
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d ' + DB + ' -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : p.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(d); });
}).listen(PORT);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 85 });
(async () => {
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, ruhe_at = null, fang = 0, aus = '{}'::jsonb, bunker_at = null, lager_at = null, knast_at = null, gast = null, gast_at = null; update ck_stadt set regeln = ck_regeln() || '{\"knast_chance\":100}'::jsonb, woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz'); select schnee_register('Moritz','1234');");
  sql("select ck_gruenden('Moritz','1234','SGB','taxi'); update ck_spieler set naechte = 3, knast_tag = (now() at time zone 'Europe/Berlin')::date - 1; update ck_ecken set wem = 'Moritz', stufe = 2, seit = now() - interval '6 hours', ruhe_at = now() where ecke = 'gethse'");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync(THREE);
  const open = async (name, pin, money) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:' + PORT) || u.startsWith(SHIM)) return r.continue(); return r.abort(); });
    pg.on('pageerror', e => { bad++; console.log(name, 'PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
    await pg.goto('http://localhost:' + PORT + '/clans/index.html');
    await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await pg.evaluate(([n, p, m, u]) => { CLOUD.url = u; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = m; P.g.owned.taxi = true; P.g.owned.benz = true; P.g.cur = n === 'Paul' ? 'benz' : 'taxi'; saveGame(false); clearTimeout(CL.t); renderTitle(); setInterval(() => { if (RVK.sendT > 0) RVK.sendT = 0; }, 700); }, [name, pin, money, SHIM]);
    await pg.evaluate(() => $('t-rvk').click()); await pg.waitForFunction('RVK.st !== null && !!rvkMyClan()', null, { timeout: 20000 });
    await pg.evaluate(() => rvkPlay()); await pg.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 40000 }); await pg.waitForTimeout(1500);
    return pg;
  };
  const A = await open('Moritz', '1234', 900); global.PAGES = [A];
  const poll = async () => { await A.evaluate(() => { RVK.t = 0; }); await A.waitForTimeout(1600); };
  const quiet = () => A.evaluate(() => { G.heat = 0; G.heatCd = 0; G.offer = null; G.nextOffer = 9999; if (DLG) closeDialog(); });

  // 1. the police took one of the two along on the first visit of the day
  await A.waitForFunction("rvkJail(revById('gethse').sv) >= 0 && !!RVK.spot.wache", null, { timeout: 20000 });
  const k1 = await A.evaluate(() => { const e = revById('gethse'), j = rvkJail(e.sv), L = RVK.lauf.gethse, m = RVK.spot.wache; let dots = 0; rvkLaufMini({ beginPath() { }, arc() { dots++; }, fill() { }, stroke() { } }, (x, y) => [x, y]);
    return { j, sicht: L.list.map(r => r.fig.g.visible), wache: rvkGuards(e), proH: rvkKasseH(e.sv), dots, typ: m.type, in: MK.includes(m), x: Math.round(m.x), y: Math.round(m.y), box: W.play, gross: !!RVK.spot.nachschub, log: (RVK.st.log || []).map(l => l.art).join(',') }; });
  ok('Knast: einer der zwei fehlt im Kiez und auf der Karte, das Revier bringt 20 statt 30 €, nur einer passt auf, die Wache steht auf der Karte', (k1.j === 0 || k1.j === 1) && k1.sicht[k1.j] === false && k1.wache === 1 && k1.proH === 20 && k1.dots === 1 && k1.typ === 'wache' && k1.in && !k1.gross && Math.abs(k1.x) < 1300 && Math.abs(k1.y) < 1400, k1);
  ok('Knast: steht in den Nachrichten des Servers', sql("select count(*) from ck_log where art = 'knast' and wer = 'Moritz' and ecke = 'gethse'") === '1');
  await quiet();
  const p1 = await A.evaluate(() => { rvkPost(revById('gethse')); const o = { warn: DLG && DLG.warn ? DLG.warn.join(' | ') : '', meta: DLG ? DLG.meta : '', text: DLG ? DLG.text : '' }; if (DLG) closeDialog(); return o; });
  ok('Posten: sagt, wer sitzt und wo man ihn holt, zeigt das Lager', /sitzt im Knast/.test(p1.warn) && /Wache/.test(p1.warn) && /Lager: noch 2 Tage/.test(p1.meta) && /20/.test(p1.text), p1);
  await A.evaluate(() => { const m = RVK.spot.wache; PL.x = m.x + 9; PL.y = m.y + 3; PL.vx = PL.vy = 0; }); await A.waitForTimeout(900); await quiet(); await shot(A, 'knast-1-wache');
  const w1 = await A.evaluate(() => { openMarker(RVK.spot.wache); return { tag: DLG && DLG.tag, title: DLG && DLG.title, o0: DLG && DLG.opts[0].sub, o1: DLG && DLG.opts[1].sub, d0: DLG && DLG.opts[0].dis, n: DLG && DLG.opts.length }; });
  ok('Wache: Fenster nennt den Läufer, Kaution 300 € oder rausholen', w1.tag === 'Wache' && /sitzt$/.test(w1.title) && /300/.test(w1.o0) && /Bullen/.test(w1.o1) && !w1.d0 && w1.n === 3, w1);
  await A.waitForTimeout(400); await shot(A, 'knast-2-fenster');
  await A.evaluate(() => choose(0)); await A.waitForFunction("rvkJail(revById('gethse').sv) < 0", null, { timeout: 12000 }); await A.waitForTimeout(500);
  const k2 = await A.evaluate(() => { const e = revById('gethse'); return { m: G.money, wache: rvkGuards(e), proH: rvkKasseH(e.sv), mk: !!RVK.spot.wache, sicht: RVK.lauf.gethse.list.map(r => r.fig.g.visible) }; });
  ok('Kaution: 300 € bezahlt, er läuft wieder, die Wache ist von der Karte', k2.m === 600 && k2.wache === 2 && k2.proH === 30 && !k2.mk && sql("select (knast_at is null)::int || ' ' || (select ziel from ck_log where art = 'frei' order by id desc limit 1) from ck_ecken where ecke = 'gethse'") === '1 kaution', k2);
  await shot(A, 'knast-3-frei');

  // 2. getting him out for nothing: the police come, and he is free once they are lost
  sql("update ck_ecken set knast_at = now(), knast_lauf = 0 where ecke = 'gethse'"); await poll(); await A.waitForFunction("rvkJail(revById('gethse').sv) === 0 && !!RVK.spot.wache", null, { timeout: 12000 }); await quiet();
  const r1 = await A.evaluate(() => { openMarker(RVK.spot.wache); choose(1); return { heat: G.heat, raus: !!RVK.raus, mk: !!RVK.spot.wache, dlg: !!DLG }; });
  ok('Rausholen: die Polizei sucht einen, die Wache ist solange weg', r1.heat === 3 && r1.raus && !r1.mk, r1);
  await A.evaluate(() => { G.stats.busts++; }); await A.waitForFunction('!RVK.raus', null, { timeout: 5000 }); await A.waitForTimeout(300);
  const r2 = await A.evaluate(() => ({ j: rvkJail(revById('gethse').sv), mk: !!RVK.spot.wache })); await quiet();
  ok('erwischt: er sitzt weiter, die Wache ist wieder da', r2.j === 0 && r2.mk && sql("select (knast_at is not null)::int from ck_ecken where ecke = 'gethse'") === '1', r2);
  await A.evaluate(() => { openMarker(RVK.spot.wache); choose(1); }); await A.waitForTimeout(300);
  await A.evaluate(() => { RVK.raus.t = G.t - 1; G.heat = 0; }); await A.waitForFunction("rvkJail(revById('gethse').sv) < 0", null, { timeout: 12000 });
  const r3 = await A.evaluate(() => ({ m: G.money, mk: !!RVK.spot.wache }));
  ok('abgehängt: er ist frei, ohne einen Euro', r3.m === 600 && !r3.mk && sql("select ziel from ck_log where art = 'frei' order by id desc limit 1") === 'flucht', r3);

  // 3. the store runs dry after two days: half the till until a load arrives
  sql("update ck_ecken set seit = now() - interval '60 hours', kasse_at = now() - interval '4 hours', lager_at = now() - interval '50 hours' where ecke = 'gethse'"); await poll();
  await A.waitForFunction("rvkLow(revById('gethse').sv) && !!RVK.spot.nachschub", null, { timeout: 12000 }); await quiet();
  const n1 = await A.evaluate(() => { const e = revById('gethse'); rvkPost(e); const o = { proH: rvkKasseH(e.sv), ka: rvkKasse(e.sv), warn: DLG && DLG.warn ? DLG.warn.join(' | ') : '', meta: DLG ? DLG.meta : '', typ: RVK.spot.nachschub.type }; if (DLG) closeDialog(); return o; });
  ok('Lager leer: 15 statt 30 € die Stunde, der Posten sagt es, der Großhändler steht auf der Karte', n1.proH === 15 && n1.ka === 60 && /Lager leer/.test(n1.warn) && /Großhändler/.test(n1.warn) && /Lager: leer/.test(n1.meta) && n1.typ === 'nachschub', n1);
  await A.evaluate(() => { const m = RVK.spot.nachschub; PL.x = m.x + 9; PL.y = m.y + 3; PL.vx = PL.vy = 0; }); await A.waitForTimeout(900); await quiet();
  const n2 = await A.evaluate(() => { openMarker(RVK.spot.nachschub); return { tag: DLG && DLG.tag, sub: DLG && DLG.opts[0].sub, meta: DLG && DLG.meta }; });
  ok('Großhändler: eine Ladung, gratis, nennt das knappste Revier', n2.tag === 'Großhändler' && /Gratis/.test(n2.sub) && /Gethsemane/.test(n2.sub) && /leer/.test(n2.meta), n2);
  await A.waitForTimeout(400); await shot(A, 'knast-4-grosshaendler');
  await A.evaluate(() => choose(0)); await A.waitForTimeout(300);
  const n3 = await A.evaluate(() => ({ nach: G.nach, mk: !!RVK.spot.nachschub }));
  ok('Ladung an Bord, der Großhändler ist von der Karte', n3.nach === true && !n3.mk, n3);
  await A.evaluate(() => { const m = RVK.posts.gethse.mk; PL.x = m.x + 7; PL.y = m.y + 2; PL.vx = PL.vy = 0; openMarker(m); });
  await A.waitForFunction("!rvkLow(revById('gethse').sv) && !G.nach && !!DLG && DLG.tag === 'Dein Posten'", null, { timeout: 12000 }); await A.waitForTimeout(400);
  const n4 = await A.evaluate(() => { const e = revById('gethse'); return { proH: rvkKasseH(e.sv), ka: rvkKasse(e.sv), meta: DLG.meta, warn: DLG.warn ? DLG.warn[0] : '', o1: DLG.opts[1].label, d1: DLG.opts[1].dis, s1: DLG.opts[1].sub }; });
  ok('am Posten abgeladen: Lager reicht 2 Tage, die Kasse zählt wieder voll (4 Stunden mal 30 €)', n4.proH === 30 && n4.ka === 120 && /Lager: noch 2 Tage/.test(n4.meta) && !n4.warn && sql("select art from ck_log order by id desc limit 1") === 'nachschub', n4);
  ok('dritter Läufer: nicht zu kaufen, nur über einen Gefallen', n4.o1 === 'Dritter Läufer' && n4.d1 === true && /Gefallen/.test(n4.s1), n4);
  await shot(A, 'knast-5-posten');

  // 4. somebody owes me a favour: he waits at the post, and hiring him makes three
  await A.evaluate(async () => { closeDialog(); const r = await rvkCall('ck_gefallen', { p_ecke: 'gethse', p_wer: 'Kalle' }); rvkApply(r); rvkRunners(); G.money = 1500; rvkPost(revById('gethse')); });
  const g1 = await A.evaluate(() => ({ g: revById('gethse').sv.g, o1: DLG.opts[1].label, d1: DLG.opts[1].dis, s1: DLG.opts[1].sub }));
  ok('nach dem Gefallen: "Kalle einstellen" für 1.200 €', g1.g === 'Kalle' && g1.o1 === 'Kalle einstellen' && !g1.d1 && /1\.200/.test(g1.s1), g1);
  await shot(A, 'knast-6-einstellen');
  await A.evaluate(() => choose(1)); await A.waitForFunction("revById('gethse').sv.st === 3 && RVK.lauf.gethse && RVK.lauf.gethse.list.length === 3", null, { timeout: 12000 });
  const g2 = await A.evaluate(() => ({ m: G.money, g: revById('gethse').sv.g || null, proH: rvkKasseH(revById('gethse').sv), namen: RVK.lauf.gethse.list.map(r => r.name) }));
  ok('eingestellt: drei Läufer, 1.200 € bezahlt, 40 € die Stunde, der dritte heißt Kalle und sonst keiner', g2.m === 300 && g2.proH === 40 && g2.namen[2] === 'Kalle' && g2.namen.filter(n => n === 'Kalle').length === 1 && sql("select stufe || ' ' || gast from ck_ecken where ecke = 'gethse'") === '3 Kalle', g2);
  await A.evaluate(() => { if (DLG) closeDialog(); toggleMap(); }); await A.waitForTimeout(1200); await shot(A, 'knast-7-karte'); await A.evaluate(() => { toggleMap(); });
  console.log(bad ? 'FEHLER: ' + bad : 'ALLES BESTANDEN'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message.split('\n')[0]); process.exit(2); });
