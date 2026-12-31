const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
module.exports = async (ROOT, vp, page) => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': /json/.test(q.url) ? 'application/json' : 'text/html' }); r.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: vp || { width: 960, height: 540 } }), u0 = 'http://localhost:' + srv.address().port;
  await pg.route('**/*', r => { const u = r.request().url(); return u.includes('three.min.js') ? r.fulfill({ body: fs.readFileSync(process.env.THREE || 'three.min.js'), contentType: 'application/javascript' }) : u.startsWith(u0) ? r.continue() : r.abort(); });
  if (process.env.OPT) await pg.addInitScript(o => { if (!localStorage.getItem('schneetreiben-opt')) localStorage.setItem('schneetreiben-opt', o); }, process.env.OPT);          // OPT='{"fake":false}': echte Ladennamen
  pg.on('pageerror', e => console.log('PAGEERR', e.message)); pg.on('console', m => { if (m.type() === 'log') console.log('>', m.text()); });
  await pg.goto(u0 + '/' + (page || 'index.html')); await pg.waitForFunction('window.READY === 1 || window.READY === -1', null, { timeout: 170000 });
  await pg.evaluate(() => { window.requestAnimationFrame = () => 0; }); await pg.waitForTimeout(300);
  await pg.evaluate(fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8'));
  return { b, pg, done: async () => { await b.close(); srv.close(); } };
};
