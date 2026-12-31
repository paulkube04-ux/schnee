// Starten alle drei Fassungen, am Rechner und am Handy, ohne Fehler?     node starts.js <Repo-Ordner>
const L = require('./lib'); (async () => {
  let schlecht = 0; const R = process.argv[2] || '.';
  for (const seite of ['index.html', 'online/index.html', 'clans/index.html']) for (const handy of [false, true]) {
    const t = Date.now(), s = await L(R, { seite, handy, dsf: 1, opt: { spar: handy } }); await s.E(L.NACHT); await s.warte(4);
    const r = await s.E(() => ({ modus: G.mode, strassen: W.streets.length, haeuser: W.d && W.d.hs ? W.d.hs.length : 0, grafik: renderer.getContext().getError() })); const gut = !s.fehler.length && r.modus === 'play' && r.haeuser > 13000 && r.grafik === 0; if (!gut) schlecht++;
    console.log((gut ? 'ok: ' : 'FEHLER: ') + seite + (handy ? ' Handy ' : ' Rechner ') + Math.round((Date.now() - t) / 1000) + ' s ' + JSON.stringify(r) + (s.fehler.length ? ' ' + JSON.stringify(s.fehler.slice(0, 3)) : '')); await s.zu();
  }
  console.log(schlecht ? schlecht + ' FEHLER' : 'alles gut'); process.exit(schlecht ? 1 : 0);
})();
