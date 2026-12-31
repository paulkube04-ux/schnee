// Zu zweit an einem Bildschirm: Spieler 2 steigt ein, Werkzeug, Mate, Werkstatt     node zuzweit.js <Repo-Ordner>
const L = require('./lib'); (async () => {
  const s = await L(process.argv[2] || '.', { pads: true }), { E, warte, ok } = s, druck = async (b, h) => { await E(b => __btn(1, b, 1), b); await warte(h || .4); await E(b => __btn(1, b, 0), b); await warte(.6); };
  await E(() => { if ($('xask')) $('xask').hidden = true; P.tut = 2; P.night = 8; startShift(true); }); await warte(2); await E(() => { __addPad(0); __addPad(1); }); await warte(.5); await druck(9, .6); ok('Spieler 2 steigt mit Start ein, Bildschirm geteilt', await E(() => CO.on && CO.split));
  await E(() => { P2S.kit = 2; P2S.mate = 3; P2S.dmg = 40; }); await warte(.5); await druck(2); ok('Werkzeugkoffer', await E(() => P2S.kit === 1 && P2S.dmg < 40), await E(() => [P2S.kit, Math.round(P2S.dmg)])); await druck(5); ok('Turbo-Mate', await E(() => P2S.mate === 2 && P2S.turbo > 0), await E(() => [P2S.mate, P2S.turbo]));
  await E(() => { const w = POI.werk[0]; Object.assign(PL2, { x: w.x, y: w.y, vx: 0, vy: 0, vf: 0, vr: 0 }); P2S.dmg = 50; }); if (ok('Werkstatt öffnet für Spieler 2', await s.bis("G.mode === 'dialog' && DLG && DLG.p2"))) { await E(() => choose(0)); await warte(.5); ok('repariert', await E(() => Math.round(P2S.dmg) === 0)); } await s.ende();
})();
