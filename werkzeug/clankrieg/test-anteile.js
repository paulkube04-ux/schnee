// Clankrieg: Anteile je Clan. Ein Browser (Moritz, SGB), der zweite Clan trifft über die Datenbank. Eigene Wegwerf-Datenbank.
// node test-anteile.js <Repo-Ordner> <Bilder-Ordner>   · Datenbank "an" auf /tmp/pg:5544 (CK_DB), supabase-ersatz.js dafür auf 8794 (CK_SHIM)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = process.argv[2], OUT = process.argv[3], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js', DB = process.env.CK_DB || 'an', SHIM = 'http://localhost:' + (process.env.CK_SHIM || 8794), PORT = 8775;
const sql = q => execSync('/usr/lib/postgresql/16/bin/psql -h /tmp/pg -p 5544 -U postgres -d ' + DB + ' -At -c ' + JSON.stringify(q)).toString().trim();
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : p.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(d); });
}).listen(PORT);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 85 });
// somebody else's hits, straight at the server: n times 8
const hit = (n, pin, e, mal) => { for (let i = 0; i < mal; i++) sql("update ck_spieler set tat_at = null, tat_summe = 0 where name = '" + n + "'; select ck_treffer('" + n + "','" + pin + "','" + e + "',8)->>'art'"); };
(async () => {
  sql("truncate ck_log; delete from ck_spieler; delete from ck_clans; update ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, ruhe_at = null, fang = 0, aus = '{}'::jsonb, anteil = '{}'::jsonb, bunker_at = null, lager_at = null, knast_at = null, gast = null, gast_at = null; update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null; delete from saves where name in ('Moritz','Kim','Ida'); select schnee_register('Moritz','1234'), schnee_register('Kim','5555'), schnee_register('Ida','2222')");
  sql("select ck_gruenden('Moritz','1234','SGB','taxi'); select ck_gruenden('Kim','5555','Wölfe','taxi'); select ck_gruenden('Ida','2222','Abseits','taxi'); update ck_spieler set naechte = 3, knast_tag = (now() at time zone 'Europe/Berlin')::date");
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const three = fs.readFileSync(THREE);
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const A = await ctx.newPage();
  await A.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('http://localhost:' + PORT) || u.startsWith(SHIM)) return r.continue(); return r.abort(); });
  A.on('pageerror', e => { bad++; console.log('PAGEERR', e.message, (e.stack || '').split('\n')[1] || ''); });
  await A.goto('http://localhost:' + PORT + '/clans/index.html');
  await A.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
  await A.evaluate(([n, p, m, u]) => { CLOUD.url = u; CL.name = n; CL.pin = p; P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; P.money = m; P.g.owned.taxi = true; P.g.cur = 'taxi'; saveGame(false); clearTimeout(CL.t); renderTitle(); setInterval(() => { if (RVK.sendT > 0) RVK.sendT = 0; }, 700); }, ['Moritz', '1234', 900, SHIM]);
  await A.evaluate(() => $('t-rvk').click()); await A.waitForFunction('RVK.st !== null && !!rvkMyClan()', null, { timeout: 20000 });
  await A.evaluate(() => rvkPlay()); await A.waitForFunction("G.mode === 'play' && G.rvk === true", null, { timeout: 40000 }); await A.waitForTimeout(1500);
  // what is said on the screen: toasts and banners, collected
  await A.evaluate(() => { window.__t = []; window.__b = []; const T = toast, B = banner; toast = (t, c) => { window.__t.push(String(t)); return T(t, c); }; banner = (a, b2, c, d) => { window.__b.push(a + ' | ' + b2 + ' | ' + c); return B(a, b2, c, d); }; });
  const poll = async () => { await A.evaluate(() => { RVK.t = 0; }); await A.waitForTimeout(1600); };
  const quiet = () => A.evaluate(() => { G.heat = 0; G.heatCd = 0; G.offer = null; G.nextOffer = 9999; if (DLG) closeDialog(); });
  const mine = async e => { sql("update ck_spieler set tat_at = null, tat_summe = 0 where name = 'Moritz'"); const n = await A.evaluate(() => (RVK.st.log || []).length + '/' + RVK.st.now); await A.evaluate(id => { revHit(revById(id), 8); }, e); await A.waitForFunction("!RVK.q.length && !RVK.busy", null, { timeout: 12000 }); await A.waitForTimeout(500); };
  const bar = e => A.evaluate(id => { const r = revById(id), f = []; let col = ''; rvkBar({ set fillStyle(v) { col = v; }, fillRect(x, y, w, h) { f.push([col, Math.round(w), h]); } }, [500, 300], r); return { an: r.sv.an || null, f, txt: rvkShareTxt(r), n: (rvkShares(r) || []).map(c => c.n + ' ' + c.p) }; }, e);
  const wolf = +sql("select id from ck_clans where name = 'Wölfe'"), sgb = +sql("select id from ck_clans where name = 'SGB'");

  // 1. another clan is at a Revier of the gangs: its share shows on the map
  hit('Kim', '5555', 'helmi', 5); await poll();
  const a1 = await bar('helmi');
  ok('ein anderer Clan hat 40 % geholt: der Balken zeigt es in seiner Farbe', JSON.stringify(a1.an) === JSON.stringify([[wolf, 40]]) && a1.f.length === 3 && a1.f[2][1] === 25 && a1.n[0] === 'Wölfe 40', a1);
  const a0 = await bar('arnim'); ok('unberührte Reviere haben keinen Balken', !a0.an && !a0.f.length, a0);

  // 2. my hits count for my clan: both shares, and it is said once who leads
  await mine('helmi');
  const a2 = await bar('helmi'), t2 = await A.evaluate(() => window.__t.filter(t => /Wer bei 0 % vorn liegt/.test(t)));
  ok('mein Treffer zählt für meinen Clan: zwei Anteile, der größere zuerst', a2.an && a2.an.length === 2 && a2.an[0][0] === wolf && a2.an[1][0] === sgb && a2.an[1][1] >= 8 && a2.f.length === 4 && /^Wölfe 40 %, ihr \d+ %$/.test(a2.txt), a2);
  ok('es wird einmal gesagt, wer vorn liegt', t2.length === 1 && /Helmholtzplatz: Wölfe 40 %, ihr \d+ %\. Wer bei 0 % vorn liegt, bekommt das Revier\./.test(t2[0]), t2);
  await mine('helmi'); const t2b = await A.evaluate(() => window.__t.filter(t => /Wer bei 0 % vorn liegt/.test(t)).length); ok('und nicht bei jedem Treffer wieder', t2b === 1, t2b);
  await quiet(); await A.evaluate(() => { const r = revById('helmi'); toggleMap(); BIG.k = 1.1; BIG.cx = r.cx; BIG.cy = r.cy; bigClamp(); BIG.dirty = true; drawBig(); }); await A.waitForTimeout(700); await shot(A, 'anteile-1-karte');
  await A.evaluate(() => { BIG.k = BIG.minK; bigClamp(); BIG.dirty = true; drawBig(); }); await A.waitForTimeout(500); await shot(A, 'anteile-2-karte-weit'); await A.evaluate(() => toggleMap()); await A.waitForTimeout(300);

  // 3. my hit is the last one, but the others have more: it goes to them, and I am told why
  sql("update ck_ecken set halt = 8 where ecke = 'helmi'"); await poll(); const m3 = await A.evaluate(() => G.money);
  await mine('helmi');
  const a3 = await A.evaluate(() => ({ o: revById('helmi').sv.o, an: revById('helmi').sv.an || null, m: G.money, b: window.__b.slice(-1)[0] || '', took: G.stats.took }));
  ok('letzter Treffer von mir, größerer Anteil bei den anderen: das Revier geht an sie', a3.o === 'Kim' && !a3.an && a3.m === m3 && !a3.took && /^Knapp daneben \| Helmholtzplatz \| .*aber der Clan Wölfe hatte hier den größeren Anteil\. Boss ist dort jetzt Kim\./.test(a3.b), a3);
  await A.waitForTimeout(600); await shot(A, 'anteile-3-daneben');

  // 4. the larger share is mine: it is mine
  await quiet(); await mine('gethse'); await mine('gethse'); hit('Kim', '5555', 'gethse', 1); sql("update ck_ecken set halt = 8 where ecke = 'gethse'"); await poll();
  const a4a = await bar('gethse'); ok('diesmal liegen wir vorn', a4a.an && a4a.an[0][0] === sgb && /^ihr \d+ %, Wölfe \d+ %$/.test(a4a.txt), a4a);
  const m4 = await A.evaluate(() => G.money); await mine('gethse');
  const a4 = await A.evaluate(() => ({ o: revById('gethse').sv.o, m: G.money, b: window.__b.slice(-1)[0] || '' }));
  ok('größerer Anteil bei uns: das Revier gehört mir', a4.o === 'Moritz' && a4.m === m4 + 100 && /^Revier übernommen \| /.test(a4.b) && /Du bist hier jetzt Boss/.test(a4.b), a4);

  // 5. a Revier of a player: it wobbles for the clan with the larger share, and I am not offered the deciding run
  await quiet(); sql("update ck_ecken set wem = 'Ida', schutz = null, seit = now() - interval '20 hours', kasse_at = now() - interval '10 hours', lager_at = now() where ecke = 'kollwitz'"); hit('Kim', '5555', 'kollwitz', 2); sql("update ck_ecken set halt = 8 where ecke = 'kollwitz'"); await poll();
  const m5 = await A.evaluate(() => G.money); await mine('kollwitz'); await A.waitForTimeout(400);
  const a5 = await A.evaluate(() => ({ w: !!revById('kollwitz').sv.w, a: revById('kollwitz').sv.a, m: G.money, b: window.__b.slice(-1)[0] || '', ask: !!EF.ask, side: efSide(revById('kollwitz')) }));
  ok('Revier eines Spielers: es wackelt für den Clan mit dem größeren Anteil, meine Beute ist ein Drittel, keine Entscheidungsfahrt für mich', a5.w && a5.a === 'Kim' && a5.m - m5 >= 30 && a5.m - m5 <= 36 && /^Revier wackelt \| Kollwitzplatz \| .*Zeit, es zu verteidigen\. Sonst gehört es dem Clan Wölfe, der hier den größeren Anteil hatte\.$/.test(a5.b) && !a5.ask && a5.side === '', a5);
  await A.waitForTimeout(600); await shot(A, 'anteile-4-wackelt');
  console.log(bad ? bad + ' FEHLER' : 'ALLES BESTANDEN'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABBRUCH', e.message); process.exit(2); });
