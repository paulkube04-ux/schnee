/* Prüfroboter, Teil 3 (läuft im Browser im fertigen Spiel): schaut durch jede Durchfahrt, von beiden Seiten, bis 5 m über die Enden hinaus.
   Fest sind im Spiel nur die Kanten in W.ex, gezeichnet werden die Häuser getrennt davon. Steht irgendwo eine gemalte Wand, wo ein Auto frei
   durchkommt, passen die beiden nicht zusammen: das ist eine Scheinwand und wird gemeldet. Bewegliches und Kleinkram zählt nicht. */
const blickZu = (() => {
  scene.updateMatrixWorld(true); const RC3 = new THREE.Raycaster(), A = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), M = [], gr = new THREE.Sphere(), out = [];
  scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position) return; const m = o.material; if (!m || m.transparent || m.blending === THREE.AdditiveBlending) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); M.push(o); });
  for (const q of W.durch) {
    const L = hyp(q.bx - q.ax, q.by - q.ay), dx = (q.bx - q.ax) / L, dy = (q.by - q.ay) / L; if (!inKiez(q.ax, q.ay) || !inKiez(q.bx, q.by)) continue;
    // so weit kommt ein Auto in beide Richtungen
    const frei = s => { let t = L / 2; for (; t > -5 && t < L + 5; t += s * .25) { CIRC.x = q.ax + dx * t; CIRC.y = q.ay + dy * t; if (collide(CIRC, .9)) break; } return t; }, t0 = frei(-1), t1 = frei(1), treff = new Map();
    const mx = q.ax + dx * L / 2, my = q.ay + dy * L / 2; P.set(mx, terrH(mx, my) + 2, -my); const nah = M.filter(o => { gr.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); return gr.center.distanceTo(P) < gr.radius + L / 2 + 8; });
    for (const [s, von, bis] of [[1, t0, t1], [-1, t1, t0]]) for (const v of [-.8, 0, .8]) for (const h of [1.3, Math.min(2.4, q.h - .5)]) {
      const x0 = q.ax + dx * von - dy * v, y0 = q.ay + dy * von + dx * v, x1 = q.ax + dx * bis - dy * v, y1 = q.ay + dy * bis + dx * v; A.set(x0, terrH(x0, y0) + h, -y0); D.set(x1, terrH(x1, y1) + h, -y1).sub(A); const l = D.length(); if (l < 1) continue; RC3.set(A, D.normalize()); RC3.far = l;
      for (const t of RC3.intersectObjects(nah, false)) { const w = Math.round((von + s * t.distance) * 2) / 2, k = s + ':' + w; treff.set(k, (treff.get(k) || 0) + 1); }
    }
    const l = [...treff].filter(e => e[1] > 1).map(e => e[0] + ' m (' + e[1] + '/6)'); if (l.length) out.push([+q.ax.toFixed(1), +q.ay.toFixed(1), +q.bx.toFixed(1), +q.by.toFixed(1), 'Länge ' + L.toFixed(1), ...l]);
  }
  return out;
})();
