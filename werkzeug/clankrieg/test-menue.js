// Menüs mit dem Controller in allen drei Fassungen: Nachrichten in der Pause, rechter Stick scrollt lange Fenster. Braucht keine Datenbank.
// node test-menue.js <Repo-Ordner> <Bilder-Ordner> [index.html|online/index.html|clans/index.html]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3], PAGES = process.argv[4] ? [process.argv[4]] : ['index.html', 'online/index.html', 'clans/index.html'], THREE = process.env.THREE_JS || '/tmp/mp/node_modules/three/build/three.min.js';
const srv = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(d); });
});
let bad = 0; const ok = (what, c, ...extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra.length ? ' ' + JSON.stringify(extra) : '')); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://localhost:' + srv.address().port + '/', three = fs.readFileSync(THREE);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(PAGES.map(async page => {
    const pg = await (await b.newContext({ viewport: { width: 960, height: 480 } })).newPage(), errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); return u.startsWith(base) ? r.continue() : r.abort(); });
    await pg.addInitScript(() => { window.__pad = { index: 0, id: 'Wireless Controller (054c)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad] }); });
    await pg.goto(base + page); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 240000 });
    const press = i => pg.evaluate(async n => { const f = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); __pad.buttons[n] = { pressed: true, value: 1 }; await f(); await f(); __pad.buttons[n] = { pressed: false, value: 0 }; await f(); await f(); }, i);
    const stick = v => pg.evaluate(async v => { __pad.axes[3] = v; for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame); __pad.axes[3] = 0; await new Promise(requestAnimationFrame); }, v);
    await press(1);
    await pg.evaluate(async () => { P.tut = 2; P.night = 5; P.depotSeen = true; for (const k in TIPS) P.seen['t' + k] = 1; saveGame(false); startSlot(); });
    await pg.waitForFunction('G.live', null, { timeout: 30000 });
    await pg.evaluate(async () => { const t = performance.now(); while (performance.now() - t < 20000 && G.mode !== 'play') { if (G.mode === 'talk') talkNext(); else if (!$('info').hidden) infoClose(); await new Promise(r => setTimeout(r, 50)); } });
    ok(page + ': Nacht läuft', await pg.evaluate(() => G.mode === 'play'), await pg.evaluate(() => G.mode));
    await press(9); ok(page + ': Options öffnet das Menü', await pg.evaluate(() => G.mode === 'pause'));
    for (const [n, open, id] of [['Pause', () => { }, 'pause'], ['So funktioniert’s', () => openHelp(), 'help'], ['Einstellungen', () => openOpts(), 'opts']]) {
      await pg.evaluate(open);
      const top = () => pg.evaluate(i => { const r = $(i), x = [r, ...r.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)); return x.length ? [x.reduce((s, e) => s + e.scrollTop, 0)] : null; }, id);
      await pg.evaluate(i => { for (const e of [$(i), ...$(i).querySelectorAll('*')]) e.scrollTop = 0; }, id);
      const t0 = await top(); await stick(1); const t1 = await top(); await stick(-1); const t2 = await top();
      ok(page + ': rechter Stick in „' + n + '“ ' + (t0 ? 'scrollt runter und hoch' : 'passt ganz ins Bild'), errs.length === 0 && (!t0 || (t1[0] > t0[0] && t2[0] < t1[0])), [t0, t1, t2]);
      if (id !== 'pause') await press(1);
    }
    const foc = await pg.evaluate(async () => { G.unread = 2; setPause(false); setPause(true); return [$('p-inbox').hidden, $('p-inbox').textContent, navItems($('pause')).includes($('p-inbox'))]; });
    ok(page + ': „Nachrichten“ steht im Menü', !foc[0] && foc[2] && /2 neu/.test(foc[1]), foc);
    // mit dem Steuerkreuz hin, X öffnet, Kreis schließt
    let n = 0; while (n++ < 14 && !await pg.evaluate(() => document.activeElement === $('p-inbox'))) await press(13);
    ok(page + ': mit dem Steuerkreuz erreichbar', n < 15, n); await pg.screenshot({ path: path.join(OUT, 'menue-' + page.replace(/\W+/g, '-') + '.jpg'), type: 'jpeg', quality: 85 });
    await press(0); ok(page + ': X öffnet die Nachrichten', await pg.evaluate(() => G.mode === 'inbox' && !$('inbox').hidden));
    await stick(1); await press(1); const tip = await pg.evaluate(() => $('info').hidden ? '' : $('info').textContent.replace(/\s+/g, ' ').slice(0, 90)); if (tip) await press(1);          // ein Hinweis des Spiels darf danach aufgehen, Kreis schließt auch ihn
    ok(page + ': Kreis schließt sie, weiter geht die Fahrt', await pg.evaluate(() => G.mode === 'play' && $('inbox').hidden), await pg.evaluate(() => [G.mode, $('inbox').hidden, DLG && DLG.kind, (navRoot() || {}).id]), tip);
    ok(page + ': keine Fehler', !errs.length, [...new Set(errs)].slice(0, 3));
  })).catch(e => { bad++; console.log('ABBRUCH', e.message.slice(0, 500)); });
  console.log(bad ? bad + ' FEHLER' : 'ALLES BESTANDEN'); await b.close(); process.exit(bad ? 1 : 0);
})();
