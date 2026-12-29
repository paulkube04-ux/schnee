// Große Karte und Handy-Ansicht in allen drei Fassungen: Zielliste, Karte unten, Symbole, Controller auf den Knöpfen, nur zeigen was zählt. Braucht keine Datenbank.
// node test-karte.js <Repo-Ordner> <Bilder-Ordner> [index.html|online/index.html|clans/index.html]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3], PAGES = process.argv[4] ? [process.argv[4]] : ['index.html', 'online/index.html', 'clans/index.html'], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js';
const srv = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
});
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (!c && extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://localhost:' + srv.address().port + '/', three = fs.readFileSync(THREE);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(PAGES.map(async page => {
    const cx = await b.newContext({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true }), pg = await cx.newPage(), errs = [], ev = (f, a) => pg.evaluate(f, a), t = n => page + ': ' + n;
    pg.on('pageerror', e => errs.push(e.message));
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); return u.startsWith(base) ? r.continue() : r.abort(); });
    await pg.addInitScript(() => { window.__pad = null; Object.defineProperty(navigator, 'getGamepads', { value: () => window.__pad ? [window.__pad] : [] }); });
    await pg.goto(base + page); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    await ev(async () => { document.documentElement.requestFullscreen = () => Promise.resolve(); document.body.classList.add('touch'); TCH.on = true; P.tut = 2; P.night = 9; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; saveGame(false); startSlot(); });
    await pg.waitForFunction('G.live', null, { timeout: 30000 });
    await ev(async () => { const t0 = performance.now(); while (performance.now() - t0 < 20000 && G.mode !== 'play') { if (G.mode === 'talk') talkNext(); else if (!$('info').hidden) infoClose(); await new Promise(r => setTimeout(r, 50)); } G.hold = 1e9; });

    const lean = await ev(() => { const see = id => $(id).getClientRects().length > 0 && getComputedStyle($(id)).visibility !== 'hidden', out = []; for (const [heat, dmg, mate, kit] of [[0, 0, 0, 1], [2, 0, 1, 1], [0, 60, 0, 1]]) { G.heat = heat; G.dmg = dmg; G.mate = mate; G.kit = kit; hud(); out.push([see('heat'), see('dmg'), see('kit'), see('t-mate')]); } G.heat = G.dmg = 0; hud(); return out; });
    ok(t('Fahndung, Karre, Koffer und Mate stehen nur da, wenn sie zählen'), JSON.stringify(lean) === JSON.stringify([[false, false, false, false], [true, false, false, true], [false, true, true, false]]), lean);
    await ev(() => toggleMap()); await pg.waitForTimeout(300);
    ok(t('Karte öffnet am eigenen Platz'), await ev(() => BIG.k >= .4 && hyp(BIG.cx - PL.x, BIG.cy - PL.y) < 300));
    const L = await ev(() => [...document.querySelectorAll('#mapgo button')].map(x => { const r = x.getBoundingClientRect(); return [x.dataset.go, r.top >= 0 && r.bottom <= innerHeight, r.height >= 40, MKCSS[x.dataset.go] !== undefined]; })); ok(t('Zielliste passt ins Bild und jeder Knopf ist groß genug'), L.length >= 3 && L.every(x => x[1] && x[2] && x[3]), L);
    await pg.tap('#mapgo [data-go=werk]'); await pg.waitForTimeout(300);
    const one = await ev(() => { const m = G.gpsPick, q = bigTx(m.x, m.y), p = bigTx(PL.x, PL.y), c = $('mapsel').getBoundingClientRect(); return { near: m === mapNear('werk')[0], ziel: q[0] > 0 && q[0] < innerWidth && q[1] > 0 && q[1] < c.top, ich: p[0] > 0 && p[0] < innerWidth && p[1] > 0 && p[1] < c.top, txt: $('mapsel').innerText, weg: !!G.rt.nav }; });
    ok(t('„Werkstatt“ führt zur nächsten, der ganze Weg ist im Bild'), one.near && one.ziel && one.ich && one.weg && /\d m/.test(one.txt), one); await pg.screenshot({ path: path.join(OUT, 'karte-' + page.replace(/\W+/g, '-') + '.jpg'), type: 'jpeg', quality: 85 });
    await pg.tap('#mapgo [data-go=werk]'); ok(t('nochmal tippen: die übernächste'), await ev(() => G.gpsPick === mapNear('werk')[1]));
    await pg.tap('#map-off'); ok(t('„Navi aus“'), await ev(() => !G.gpsPick && !$('map-go')));
    ok(t('ganze Karte: kein Symbol liegt auf einem anderen'), await ev(() => { bigFit(); drawBig(); const q = MK.filter(m => m._ic).map(m => bigTx(m.x, m.y)); return q.length > 4 && !q.some((a, i) => q.some((c, j) => j > i && hyp(a[0] - c[0], a[1] - c[1]) < 24)); }));
    // Controller: X drückt den Knopf unter dem Zeiger
    await ev(async () => { const f = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); window.__pad = { index: 0, id: 'Wireless Controller (054c)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; await f(); await f(); const r = document.querySelector('#mapgo [data-go=spaeti]').getBoundingClientRect(); PAD.cur.x = r.left + r.width / 2; PAD.cur.y = r.top + r.height / 2; __pad.buttons[0] = { pressed: true, value: 1 }; await f(); await f(); __pad.buttons[0] = { pressed: false, value: 0 }; await f(); });
    ok(t('Controller wählt aus der Liste'), await ev(() => !!G.gpsPick && G.gpsPick.type === 'spaeti'), await ev(() => [PAD.cur, G.gpsPick && G.gpsPick.type]));
    // Finger: nach Wischen und Zoomen verschluckt der Browser den nächsten Klick, mit einem Finger auf der Karte gibt es gar keinen. Die Knöpfe müssen trotzdem beim ersten Tipp gehen, und genau einmal
    await ev(() => { window.__pad = null; }); const cdp = await cx.newCDPSession(pg), F = new Map(), send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...F.values()] }), dn = (id, x, y) => (F.set(id, { x, y, id }), send('touchStart')), mv = (id, x, y) => (F.set(id, { x, y, id }), send('touchMove')), hoch = id => { const p = F.get(id); F.delete(id); return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [p] }); };
    const mitte = s => ev(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, s), tipp = async s => { const q = await mitte(s); await dn(9, q[0], q[1]); await hoch(9); await pg.waitForTimeout(300); };
    const wisch = async () => { await dn(1, 330, 200); for (let i = 1; i < 8; i++) await mv(1, 330 + i * 14, 200); await hoch(1); }, zoom = async () => { await dn(1, 330, 200); await dn(2, 410, 200); for (let i = 1; i < 8; i++) { await mv(1, 330 - i * 12, 200); await mv(2, 410 + i * 12, 200); } await hoch(1); await hoch(2); }, halten = () => dn(1, 370, 200), zu = [];
    for (const f of [wisch, zoom, halten, wisch, zoom]) { await ev(() => { if (G.mode === 'play') toggleMap(); }); await pg.waitForTimeout(250); await f(); await tipp('#map-x'); zu.push(await ev(() => G.mode)); if (F.has(1)) await hoch(1); if (zu[zu.length - 1] !== 'play') await ev(() => { if (G.mode === 'map') toggleMap(); else setPause(false); }); }
    ok(t('„Schließen“ geht beim ersten Tipp: nach Wischen, nach Zoomen, mit einem Finger auf der Karte'), zu.every(m => m === 'play'), zu);
    await ev(() => toggleMap()); await pg.waitForTimeout(250); await wisch(); await ev(() => { window.__n = 0; $('map-all').addEventListener('click', () => window.__n++); }); await tipp('#map-all'); await pg.waitForTimeout(500); await tipp('#map-all'); ok(t('ein Tipp zählt genau einmal'), await ev(() => window.__n) === 2, await ev(() => window.__n));
    await pg.tap('#map-go'); ok(t('„Losfahren“ schließt die Karte, das Navi bleibt an'), await ev(() => G.mode === 'play' && !!G.gpsPick)); ok(t('keine Fehler'), !errs.length, [...new Set(errs)].slice(0, 3));
  })).catch(e => { bad++; console.log('ABBRUCH', e.message.slice(0, 500)); });
  console.log(bad ? bad + ' FEHLER' : 'ALLES BESTANDEN'); await b.close(); process.exit(bad ? 1 : 0);
})();
