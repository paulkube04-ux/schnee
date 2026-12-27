(() => {
  for (const t of TRAF) if (t.g) t.g.visible = false;
  if (PLG) PLG.visible = false;
  for (const m of MK) m.g.visible = false;
  const cv = renderer.domElement;
  window.T = { ortho: new THREE.OrthographicCamera(-50, 50, 25, -1, 0, 70), n: 0 };
  T.size = (w, h) => { renderer.setPixelRatio(1); renderer.setSize(w, h, false); };
  T.lit = k => { T.k = k; };
  T.draw = (cam, x, y, fog) => {
    const f = scene.fog, o = [f.near, f.far]; if (fog) { f.near = fog; f.far = fog * 1.6; }
    moon.position.set(x + 60, 130, -y + 45); moon.target.position.set(x, 0, -y); moon.target.updateMatrixWorld(); if (moon.position) moon.updateMatrixWorld();
    camera.position.copy(cam.position);
    cam.updateMatrixWorld(); placeSkyline(0); sqTick([cam]); renderer.render(scene, cam); [f.near, f.far] = o;
  };
  // Blick entlang der Strasse, wie der Spieler
  T.pers = (x, y, dx, dy, h, back, fov, look) => {
    const c = T.pc || (T.pc = new THREE.PerspectiveCamera(60, 16 / 9, .3, 1200)); c.fov = fov || 62; c.aspect = cv.width / cv.height; c.updateProjectionMatrix();
    const z = terrH(x, y); c.position.set(x - dx * back, z + h, -(y - dy * back)); c.lookAt(x + dx * 30, z + (look == null ? h * .9 : look), -(y + dy * 30)); T.draw(c, x + dx * 40, y + dy * 40);
  };
  // Ansicht der Hauszeile: Mitte (x,y), Blickrichtung (nx,ny), halbe Breite hw
  T.elev = (x, y, nx, ny, hw, top, near) => {
    const c = T.ortho; c.left = -hw; c.right = hw; c.top = top; c.bottom = -1.2; c.near = near || 0; c.far = 75; c.updateProjectionMatrix();
    const z = terrH(x, y); c.position.set(x, z, -y); c.up.set(0, 1, 0); c.lookAt(x + nx * 10, z, -(y + ny * 10)); T.draw(c, x, y, 300);
  };
  T.sheet = (w, h, cols, rows) => { const s = document.createElement('canvas'); s.width = w * cols; s.height = h * rows; const g = s.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, s.width, s.height); return { s, g, w, h, cols, i: 0 }; };
  T.put = (S, label, br) => { const x = S.i % S.cols * S.w, y = Math.floor(S.i / S.cols) * S.h; S.i++; S.g.filter = br && br !== 1 ? 'brightness(' + br + ')' : 'none'; S.g.drawImage(cv, x, y, S.w, S.h); S.g.filter = 'none'; S.g.font = '13px sans-serif'; S.g.fillStyle = 'rgba(0,0,0,.7)'; const m = S.g.measureText(label).width; S.g.fillRect(x, y, m + 6, 16); S.g.fillStyle = '#ff6'; S.g.fillText(label, x + 3, y + 12); S.g.strokeStyle = '#000'; S.g.strokeRect(x, y, S.w, S.h); };
  T.url = S => S.s.toDataURL('image/jpeg', .86);
})();
