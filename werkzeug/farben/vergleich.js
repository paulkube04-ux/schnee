// Straßenfront wie im Spiel und schräg von der Seite, je Haus: node vergleich.js liste.json bild.jpg   (liste.json schreibt vergleich.py)
const L = require('../rundgang/lib'), fs = require('fs'), path = require('path');
(async () => {
  const [, , LISTE, OUT] = process.argv, { pg, done } = await L(path.join(__dirname, '..', '..')), V = JSON.parse(fs.readFileSync(LISTE));
  const u = await pg.evaluate(V => {
    for (const k of ['crown', 'bush', 'trunk', 'parked', 'parkedK', 'parkedH', 'parkedS', 'parkedV']) if (I[k] && I[k].ch) for (const c of I[k].ch.values()) c.mesh && c.mesh.layers.set(5);      // Bäume und Autos ausblenden
    const S = T.sheet(420, 380, V.length, 2); T.size(840, 760);
    for (const [, x, y, nx, ny, b, E] of V) { const q = Math.max(b, 8, (E + 6) / 1.75); T.elev(x + nx * 13, y + ny * 13, -nx, -ny, q, q * 1.75); T.put(S, '', 1.05); }
    for (const [, x, y, ax, ay, b, E] of V) {
      const c = T.pc || (T.pc = new THREE.PerspectiveCamera(50, 1.1, .3, 1200)), z = terrH(x, y), d = Math.max(E, b * 1.6) * 1.15, nx = ax * .8 - ay * .6, ny = ay * .8 + ax * .6;
      c.fov = 55; c.aspect = 420 / 380; c.updateProjectionMatrix(); c.position.set(x + nx * d, z + E * .62, -(y + ny * d)); c.lookAt(x, z + E * .56, -y); T.draw(c, x, y, 600); T.put(S, '', 1.05);
    }
    return T.url(S);
  }, V);
  fs.writeFileSync(OUT, Buffer.from(u.split(',')[1], 'base64')); await done();
})().catch(e => { console.error(e); process.exit(1); });
