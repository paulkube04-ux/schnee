// Clankrieg: Ausbau-Baum je Revier (Geld, Schutz, Straße), Läufer mit Stärke und Jacke. Ein Browser am Laptop, danach derselbe Posten am Handy. Eigene Wegwerf-Datenbank.
// node test-baum.js <Repo-Ordner> <Bilder-Ordner>   · Datenbank "an" auf /tmp/pg:5544 (CK_DB), supabase-ersatz.js dafür auf 8794 (CK_SHIM)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js', DB = process.env.CK_DB || 'an', SHIM = 'http://localhost:' + (process.env.CK_SHIM || 8794), PORT = 8776;
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d ' + DB + ' -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : p.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(d); });
}).listen(PORT);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 85 });
(async () => {
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, ruhe_at = null, fang = 0, aus = '{}'::jsonb, bunker_at = null, lager_at = null, knast_at = null, gast = null, gast_at = null; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz'); select schnee_register('Moritz','1234')");
  sql("select ck_gruenden('Moritz','1234','SGB','taxi'); update ck_spieler set naechte = 3, knast_tag = (now() at time zone 'Europe/Berlin')::date; update ck_ecken set wem = 'Moritz', stufe = 2, seit = now() - interval '10 hours' where ecke = 'helmi'");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync(THREE);
  const open = async (opt, money) => {
    const ctx = await b.newContext(opt), A = await ctx.newPage();
    await A.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:' + PORT) || u.startsWith(SHIM)) return r.continue(); return r.abort(); });
    A.on('pageerror', e => { bad++; console.log('PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
    await A.goto('http://localhost:' + PORT + '/clans/index.html');
    await A.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await A.evaluate(([n, p, m, u]) => { CLOUD.url = u; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = m; P.g.owned.taxi = true; P.g.cur = 'taxi'; saveGame(false); clearTimeout(CL.t); renderTitle(); setInterval(() => { if (RVK.sendT > 0) RVK.sendT = 0; }, 700); }, ['Moritz', '1234', money, SHIM]);
    await A.evaluate(() => $('t-rvk').click()); await A.waitForFunction('RVK.st !== null && !!rvkMyClan()', null, { timeout: 20000 });
    await A.evaluate(() => rvkPlay()); await A.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 60000 }); await A.waitForTimeout(1500);
    await A.evaluate(m => { G.heat = 0; G.heatCd = 0; G.offer = null; G.nextOffer = 9999; G.money = m; window.__t = []; const T = toast; toast = (t, c) => { window.__t.push(String(t)); return T(t, c); }; }, money);
    return A;
  };
  const post = A => A.evaluate(() => { if (DLG) closeDialog(); rvkPost(revById('helmi')); });
  const D = A => A.evaluate(() => DLG ? { tag: DLG.tag, text: DLG.text, meta: DLG.meta, o: DLG.opts.map(o => o.label + ' | ' + (o.sub || '') + (o.dis ? ' | aus' : '')), money: G.money } : null);
  const pick = async (A, i, label) => { await A.evaluate(i => choose(i), i); await A.waitForFunction(l => !RVK.kauf && DLG && DLG.opts.some(o => o.label === l), label, { timeout: 30000 }); };
  const row = () => sql("select stufe || ' ' || tempo || ' ' || kopf || ' ' || geld || ' ' || strasse || ' ' || outfit from ck_ecken where ecke = 'helmi'");

  const A = await open({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, 5000);
  // 1. the post: the till, the third runner, three tiles in one row, the crew
  await post(A); let d = await D(A);
  ok('Posten: Kasse, dritter Läufer, drei Äste, Läufer, Weiter', d.tag === 'Dein Posten' && d.o.length === 7 && /^Kasse abholen \| \+300/.test(d.o[0]) && /^Dritter Läufer/.test(d.o[1]) && d.o[2].startsWith('Geld ○○ | 500 € · Kasse +25 %') && d.o[3].startsWith('Schutz ○○○○ | 400 € · schneller') && d.o[4].startsWith('Straße ○○ | 400 € · seltener Knast') && d.o[5] === 'Deine Läufer | Fuchs · Schrank' && d.o[6].startsWith('Weiter'), d);
  const box = await A.evaluate(() => { const r = [...document.querySelectorAll('#d-opts button')].map(x => x.getBoundingClientRect()), o = $('d-opts'), dl = $('dialog').getBoundingClientRect(); return { tops: r.map(x => Math.round(x.top)), w: r.map(x => Math.round(x.width)), scroll: o.scrollHeight - o.clientHeight, bottom: Math.round(dl.bottom), h: innerHeight }; });
  ok('die drei Äste stehen nebeneinander in einer Reihe, nichts muss gescrollt werden', box.tops[2] === box.tops[3] && box.tops[3] === box.tops[4] && box.tops[1] < box.tops[2] && box.tops[5] > box.tops[4] && Math.abs(box.w[2] - box.w[4]) < 3 && box.scroll <= 1 && box.bottom <= box.h, box);
  await shot(A, 'baum-1-posten');
  // 2. money: the till fills faster, here and at the server
  await pick(A, 2, 'Geld ●○'); d = await D(A);
  ok('Geld Stufe 1: 500 € weg, Kasse bringt ein Viertel mehr, am Server steht es', d.money === 4500 && row() === '2 0 0 1 0 0' && /^Kasse abholen \| \+375/.test(d.o[0]) && d.o[2].startsWith('Geld ●○ | 1.200 € · Kasse +25 %'), [d.o[0], d.o[2], row()]);
  const ks = +sql("select public.ck_kasse_eur(e, r, now()) from ck_ecken e, ck_stadt r where e.ecke = 'helmi' and r.id = 1"), kc = await A.evaluate(() => rvkKasse(revById('helmi').sv));
  ok('Spiel und Server rechnen die Kasse gleich', Math.abs(ks - kc) <= 1, [ks, kc]);
  // 3. protection: faster first, then smarter, one tile for both
  await pick(A, 3, 'Schutz ●○○○'); d = await D(A); ok('Schutz 1 von 4: schneller, als Nächstes schlauer', row() === '2 1 0 1 0 0' && d.o[3].startsWith('Schutz ●○○○ | 400 € · schlauer') && d.money === 4100, [d.o[3], row()]);
  await pick(A, 3, 'Schutz ●●○○'); d = await D(A); ok('Schutz 2 von 4: schlauer, als Nächstes schneller für 900 €', row() === '2 1 1 1 0 0' && d.o[3].startsWith('Schutz ●●○○ | 900 € · schneller') && d.money === 3700, [d.o[3], row()]);
  // 4. street
  await pick(A, 4, 'Straße ●○'); d = await D(A); const t4 = await A.evaluate(() => window.__t.slice(-1)[0]);
  ok('Straße Stufe 1: am Server, und es wird gesagt, was sie bringt', row() === '2 1 1 1 1 0' && d.money === 3300 && /Seltener Knast, und das Lager hält länger/.test(t4) && /Lager: noch 2 Tage/.test(d.meta), [d.o[4], d.meta, t4]);
  await shot(A, 'baum-2-ausgebaut');
  // 5. too expensive: the tile says so and cannot be bought
  await A.evaluate(() => { G.money = 300; }); await post(A); d = await D(A);
  ok('zu wenig Geld: die Kacheln sagen es und sind aus', /zu teuer \| aus$/.test(d.o[2]) && /zu teuer \| aus$/.test(d.o[3]) && /zu teuer \| aus$/.test(d.o[4]), d.o.slice(2, 5));
  await A.evaluate(() => { G.money = 3300; }); await post(A);
  // 6. the crew: a name, one strength each, a jacket
  await A.evaluate(() => choose(5)); await A.waitForFunction("DLG && DLG.tag === 'Deine Läufer'", null, { timeout: 30000 }); d = await D(A);
  ok('Deine Läufer: zwei Namen, jeder kann etwas anderes, vier Jacken, Zurück', d.o.length === 7 && /^.+ · Fuchs \| schneidet den Weg ab \| aus$/.test(d.o[0]) && /^.+ · Schrank \| gibt nicht so schnell auf \| aus$/.test(d.o[1]) && d.o[2] === 'Clanfarben | tragen sie | aus' && d.o[3] === 'Sportjacke | 150 €' && d.o[4] === 'Lederjacke | 150 €' && d.o[5] === 'Goldjacke | 450 €' && d.o[6].startsWith('Zurück'), d);
  await shot(A, 'baum-3-laeufer');
  await pick(A, 4, 'Zurück'); d = await D(A); const fig = await A.evaluate(() => RVK.lauf.helmi.list.map(r => r.fig.key.split(':').slice(1).join(':') + ' ' + r.fig.g.children.length + ' ' + r.fig.g.scale.x.toFixed(2)));
  ok('Lederjacke: 150 € weg, am Server, und die Läufer tragen sie', d.money === 3150 && row() === '2 1 1 1 1 2' && d.o[4] === 'Lederjacke | tragen sie | aus' && fig.length === 2 && fig[0] === '2:1 4 1.30' && fig[1] === '2:2 4 1.62', [d.o[4], row(), fig]);
  await A.evaluate(() => choose(6)); await A.waitForFunction("DLG && DLG.tag === 'Dein Posten'", null, { timeout: 30000 });
  ok('Zurück führt wieder zum Posten', true);
  // 7. the hunt: whoever is on duty brings along what he is good at
  const jagd = await A.evaluate(() => { const C = { rid: 'helmi', t: 0, lose: 0, loseT: 0, cars: [{}, {}] }; rvkTicker(C); return { t: C.t, lead: C.cars.map(c => +c.lead.toFixed(1)), quick: C.cars.map(c => c.quick), up: C.cars.map(c => c.up) }; });
  ok('Jagd: einer schneidet schon den Weg ab, der Fuchs reagiert schneller, mit dem Schrank dauert sie 8 s länger', jagd.t === 15 + 8 && jagd.lead[0] === 0 && jagd.lead[1] > 0 && jagd.quick[0] === 2 && jagd.up[0] === jagd.up[1], jagd);
  sql("update ck_ecken set stufe = 3, gast = 'Kalle', gast_at = now() where ecke = 'helmi'"); await A.evaluate(() => { closeDialog(); RVK.t = 0; }); await A.waitForFunction("revById('helmi').sv.st === 3", null, { timeout: 30000 });
  const j3 = await A.evaluate(() => { const C = { rid: 'helmi', t: 0, lose: 0, loseT: 0, cars: [{}, {}, {}] }; rvkTicker(C); return { up: C.cars.map(c => +c.up.toFixed(2)), n: rvkLaufName(revById('helmi'), 2) + ' ' + RVK_TYP[rvkLaufTyp(revById('helmi'), 2)].n }; });
  ok('der dritte heißt wie der Gast und ist der Sprinter: er bleibt am schnellsten dran', j3.n === 'Kalle Sprinter' && j3.up[2] > j3.up[0] && j3.up[2] <= .91, j3);
  const j4 = await A.evaluate(() => { const e = revById('helmi'), a = [e.sv.tp, e.sv.kp]; e.sv.tp = 2; e.sv.kp = 2; const C = { rid: 'helmi', t: 75, lose: 0, loseT: 0, cars: [{}, {}, {}] }; rvkTicker(C); e.sv.tp = a[0]; e.sv.kp = a[1]; return { t: C.t, lead: C.cars.map(c => +c.lead.toFixed(1)), up: C.cars.map(c => +c.up.toFixed(2)) }; });
  ok('voll ausgebaut bleibt die Grenze: höchstens 105 s Jagd, einer fährt immer direkt hinterher, keiner holt den ganzen Vorsprung auf', j4.t === 105 && j4.lead[0] === 0 && j4.lead[1] > 0 && Math.max(...j4.up) <= .91, j4);
  // 8. on the street: jackets and builds
  await A.waitForFunction("RVK.lauf.helmi && RVK.lauf.helmi.list.length === 3", null, { timeout: 30000 });
  await A.evaluate(() => { const r = RVK.lauf.helmi.list[1]; const s = spotNear(r.x + 7, r.y + 5); PL.x = s.x; PL.y = s.y; PL.vx = PL.vy = 0; });
  await A.waitForTimeout(2500); await shot(A, 'baum-4-strasse');
  await A.context().close();

  // 9. the same post on a phone held sideways: it fits without scrolling
  const H = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 3150);
  await post(H); await H.waitForTimeout(400); const hd = await D(H);
  ok('mit drei Läufern fällt die Zeile zum Einstellen weg: Kasse, drei Äste, Läufer, Weiter', hd.o.length === 6 && hd.o[1].startsWith('Geld ●○') && hd.o[4] === 'Deine Läufer | Fuchs · Schrank · Sprinter', hd.o);
  const hb = await H.evaluate(() => { const r = [...document.querySelectorAll('#d-opts button')].map(x => x.getBoundingClientRect()), o = $('d-opts'), dl = $('dialog'); return { tops: r.map(x => Math.round(x.top)), last: Math.round(r[r.length - 1].bottom), scroll: dl.scrollHeight - dl.clientHeight, oscroll: o.scrollHeight - o.clientHeight, h: innerHeight, cut: r.map(x => x.right > innerWidth + 1).some(Boolean), txt: [...document.querySelectorAll('#d-opts button.sk')].map(x => x.scrollWidth > x.clientWidth + 1) }; });
  ok('Handy: die drei Äste in einer Reihe, nichts abgeschnitten', hb.tops[1] === hb.tops[2] && hb.tops[2] === hb.tops[3] && !hb.cut && !hb.txt.some(Boolean), hb);
  ok('Handy: der ganze Posten passt auf den Bildschirm', hb.last <= hb.h && hb.scroll <= 1, hb);
  await shot(H, 'baum-5-handy');
  await H.evaluate(() => choose(4)); await H.waitForFunction("DLG && DLG.tag === 'Deine Läufer'", null, { timeout: 30000 }); await H.waitForTimeout(300);
  const hc = await H.evaluate(() => { const r = [...document.querySelectorAll('#d-opts button')].map(x => x.getBoundingClientRect()), dl = $('dialog'); return { last: Math.round(r[r.length - 1].bottom), h: innerHeight, scroll: dl.scrollHeight - dl.clientHeight, txt: [...document.querySelectorAll('#d-opts button.sk')].map(x => x.scrollWidth > x.clientWidth + 1) }; });
  ok('Handy: drei Läufer und vier Jacken, nichts läuft über', !hc.txt.some(Boolean) && hc.scroll <= 80, hc); await shot(H, 'baum-6-handy-laeufer');
  await b.close(); console.log(bad ? bad + ' FEHLER' : 'ALLES BESTANDEN'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message); process.exit(2); });
