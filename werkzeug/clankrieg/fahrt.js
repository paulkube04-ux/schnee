/* ---------- the deciding run (Entscheidungsfahrt) ----------
   A wobbling Revier is driven for, not clicked for. Everybody of both clans has three tries at the same lap through exactly this Kiez,
   all in the same loan car: the attackers set a time, the defenders have to beat it before the 24 hours are up. The best attacker drives along
   as a ghost car. Counting, comparing and deciding happens on the server (ck_fahrt, ck_fahrt_los, ck_fahrt_fertig in supabase-clankrieg.sql).
   While it lasts the driver is left alone: no police, no traffic, no jobs. Nothing stops the clock, neither that of the night nor that of the run,
   whatever window is open. Afterwards his own car stands where it stood. */
/* the laps: start (also the finish), then the gates in the middle of a block, set so that the shortest way from one to the next is the lap itself.
   Lengths and the times to beat while nobody has driven are in the SQL (ck_fahrt_strecke). */
const EF_KURS = {
  mauer: [[-1157,-109],[-1164,-241],[-1011,-218],[-928,-72],[-1078,-72]], falk: [[-810,715],[-733,880],[-896,908],[-888,726]],
  jahn: [[-583,694],[-771,721],[-863,633],[-711,598]], arnim: [[-620,1312],[-705,1202],[-675,1038],[-557,1185]],
  helmi: [[-109,40],[19,226],[-99,286],[-217,106],[-200,-1]], gethse: [[-67,579],[-87,710],[-159,840],[-220,719],[-206,499]],
  humann: [[206,881],[357,979],[415,1134],[264,1103],[161,945]], sbahn: [[424,468],[358,414],[440,242],[569,338]], kultur: [[-229,-147],[-74,-240],[-36,-38],[-258,-8]],
  oder: [[-941,-185],[-969,-24],[-1173,-117],[-1164,-241],[-1023,-224]], zion: [[-1125,-591],[-918,-599],[-960,-448],[-1140,-464]],
  kollwitz: [[181,-422],[186,-285],[9,-248],[-18,-429],[111,-477]], wasser: [[-19,-689],[-47,-858],[149,-849],[140,-726]],
  teuto: [[-684,-851],[-800,-948],[-709,-1116],[-653,-1016],[-649,-917]], thael: [[1166,567],[1009,495],[985,354],[1142,316],[1241,492]],
  froebel: [[627,-106],[525,35],[425,-97],[577,-196]], wins: [[433,-340],[374,-390],[586,-500],[580,-410]],
  arns: [[1041,-599],[1186,-714],[1269,-650],[1062,-497],[992,-502]], fhain: [[1021,-1067],[1100,-1223],[1280,-1183],[1125,-1060]]
};
const EF = { on: false, busy: false, R: null, snap: null, f: {}, key: '', t: 0, mk: {}, said: {}, want: '', ask: null };
const EF_CAR = 'hatch', efT = t => rmTime(t), efD = d => Math.abs(d).toFixed(1).replace('.', ',') + ' s';
/* on which side my clan is in the fight for a Revier: v = we hold it, a = we want it, '' = not our business */
function efSide(e) { const k = e && e.sv; return !k || !k.w || !k.o ? '' : rvkMate(k.o) ? 'v' : rvkMate(k.a) ? 'a' : ''; }
const efFoe = n => { const w = rvkWho(n), c = w && rvkClan(w.clan); return c ? 'Der Clan ' + c.name : n; };
const efLeft = i => i.rest + (i.rest === 1 ? ' Versuch' : ' Versuche');
/* may a run begin right now? Not with somebody on my tail, not in the middle of something else */
function efWhy() {
  if (CO.on) return 'Das fährt jeder allein. Spieler 2 muss dafür aussteigen.';
  if (G.heat > 0 || (G.rev && (G.rev.chase || G.rev.loot))) return 'Erst die Verfolger abschütteln, dann geht es los.';
  if (G.race || G.heist || duelOn() || G.inkasso || G.ut || (TAILC && TAILC.on)) return 'Erst das andere zu Ende bringen, dann geht es los.';
  return '';
}
/* ---------- what is going on: the fights my clan is in, times and tries left ---------- */
async function efLoad() {
  if (EF.loading) return; EF.loading = true; EF.t = 40; const r = await rvkCall('ck_fahrt', { p_ecke: null }); EF.loading = false;
  if (r.err || !Array.isArray(r.f)) return; EF.f = {}; for (const i of r.f) if (EF_KURS[i.e]) EF.f[i.e] = i; efMarks(); if (!$('rvk').hidden) rvkPanel();
}
/* the pillar at the start line, as long as there is a try left; red like every other attack */
function efMarks() {
  for (const id in EF.mk) { const i = EF.f[id], e = ECKEN.find(x => x.id === id); if (G.rvk && G.live && i && i.rest > 0 && efSide(e) === i.seite && MK.includes(EF.mk[id])) continue; if (G.gpsPick === EF.mk[id]) { G.gpsPick = null; G.routeT = 0; } rmMarker(EF.mk[id]); delete EF.mk[id]; }
  if (!G.rvk || !G.live || EF.on) return;
  for (const id in EF.f) {
    const i = EF.f[id], e = ECKEN.find(x => x.id === id); if (EF.mk[id] || i.rest < 1 || efSide(e) !== i.seite) continue;
    const s = spotNear(EF_KURS[id][0][0], EF_KURS[id][0][1]); EF.mk[id] = mkMarker('fight', s, { ef: 1, r: e, name: (i.seite === 'v' ? 'Verteidigen: ' : 'Zeit vorlegen: ') + e.n }, 6.2);
    if (i.seite === 'v' && !EF.said[id + i.bis]) {
      EF.said[id + i.bis] = 1; sms(e.sv.a, 'In der Runde ' + e.in + ' steht ' + efT(i.zeit) + '. Schlagt das mal.', 'bad'); sfx('heat'); if (!G.gpsPick && !G.gpsMode) { G.gpsPick = EF.mk[id]; G.routeT = 0; }
      toast(e.n + ' wackelt! An der roten Säule startet die Entscheidungsfahrt. Zu schlagen: ' + efT(i.ziel) + ', Zeit bis ' + rvkWhen(i.bis) + '.', 'bad');
    }
  }
}
/* every step of a normal night: keep the list fresh, start what was picked in the menu, offer the run right after the Revier began to wobble */
function efWatch(dt) {
  const k = ECKEN.map(e => efSide(e) ? e.id + e.sv.w : '').join(''); if (k !== EF.key) { EF.key = k; EF.t = 0; efMarks(); }
  EF.t -= dt; if (EF.t <= 0 && (k || Object.keys(EF.f).length)) efLoad();
  if (G.mode !== 'play' || DLG || EF.busy) return;
  if (EF.want && G.t > 1) { const e = ECKEN.find(x => x.id === EF.want); EF.want = ''; if (e) efGo(e); return; }
  const A = EF.ask; if (A && (A.t -= dt) <= 0) { if (A.t < -90 || efSide(A.r) !== 'a') EF.ask = null; else if (!efWhy() && EF.f[A.r.id]) { EF.ask = null; efOffer(A.r); } }
}
/* the window at the pillar */
function efOffer(r) {
  const i = EF.f[r.id], k = r.sv; if (!i || !efSide(r)) { toast('Der Kampf um ' + r.n + ' ist schon entschieden.'); efLoad(); return; }
  const why = efWhy(); if (why) { toast(why, 'bad'); return; }
  const me = RVK.st.ich, von = i.von === me ? 'dir' : i.von, v = i.seite === 'v', nr = 'Versuch ' + (i.n + 1) + ' von ' + i.max;
  dialog({ kind: 'gang', gold: true, tag: 'Entscheidungsfahrt', title: r.n,
    text: v ? k.a + ' will euer Revier. Fahr die Runde schneller als ' + (i.von ? i.von : 'die Vorgabe') + ', dann bleibt es bei euch.'
      : 'Leg eine Zeit vor. ' + efFoe(k.o) + ' muss sie bis ' + rvkWhen(i.bis) + ' schlagen. Schafft es keiner, gehört das Revier ' + (k.a === me ? 'dir' : k.a) + '.',
    warn: [v ? 'Zu schlagen: ' + efT(i.ziel) : 'Bisher: ' + efT(i.zeit), v ? (i.heim > 0 ? (i.von ? i.von + ' fuhr ' : 'Vorgabe ') + efT(i.zeit) + ', dazu ' + efD(i.heim) + ' Heimvorteil' : i.von ? 'gefahren von ' + von : 'die Vorgabe, bis jemand schneller vorlegt') : i.von ? 'von ' + von : 'die Vorgabe, wenn keiner schneller vorlegt'],
    meta: 'Alle fahren das gleiche Leihauto · Zeit bis ' + rvkWhen(i.bis),
    opts: [{ label: 'Losfahren', sub: nr, dis: i.rest < 1, fn: () => efGo(r) }, { label: 'Noch nicht', sub: 'Die rote Säule bleibt stehen', esc: 1, fn: () => { } }] });
}
/* ---------- the run itself ---------- */
async function efGo(r) {
  if (EF.busy) return; const why = EF.on ? '' : efWhy(); if (why) { toast(why, 'bad'); return; }
  EF.busy = true; G.freeze = Math.max(G.freeze, 3); const res = await rvkCall('ck_fahrt_los', { p_ecke: r.id }); EF.busy = false;
  if (!G.rvk || !G.live) return;
  if (res.err || !res.f) { G.freeze = 0; toast(res.err === 'zu_spaet' ? 'Zu spät: Der Kampf um ' + r.n + ' ist schon entschieden.' : RVK_ERR[res.err] || 'Das hat nicht geklappt.', 'bad'); if (EF.on) efStop(); RVK.t = 0; EF.t = 0; return; }
  EF.f[r.id] = Object.assign({}, res.f, { weg: undefined });
  if (!efStart(r, res)) { efStop(); toast('Die Strecke lässt sich hier nicht aufbauen. Lade die Seite neu.', 'bad'); }
}
/* x: the same run for something else than a Revier (rekord.js): its name, what to say at the start, where the time goes and what happens then */
function efStart(r, res, K, x) {
  K = K || EF_KURS[r.id]; const i = res.f, gates = K.slice(1).concat([K[0]]).map(duelGate), s = nearestSeg(K[0][0], K[0][1], true, 2); if (gates.some(g => !g) || !s) return false;
  if (!EF.on) efPark(); else efClear();
  const sg = s.seg, bx = sg.ax + sg.dx * s.t, by = sg.ay + sg.dy * s.t, legs = []; let px = bx, py = by, pts = [];
  for (const g of gates) { const q = routeBetween(px, py, g.x, g.y); legs.push(q ? q.dist : hyp(g.x - px, g.y - py)); pts = pts.concat(q ? q.pts : [[px, py], [g.x, g.y]]); px = g.x; py = g.y; }
  const p1 = pts.find(q => hyp(q[0] - bx, q[1] - by) > 6) || [gates[0].x, gates[0].y], sgn = (p1[0] - bx) * sg.dx + (p1[1] - by) * sg.dy >= 0 ? 1 : -1, ha = Math.atan2(sg.dy * sgn, sg.dx * sgn), off = clamp(sg.st.w * .3, 1.3, 2.4);
  for (const t of TRAF) t.kill(); for (const p of PEDS) p.kill(); for (const c of COPS) c.kill(); for (const b of RB.slice()) clearBlock(b); G.trT = G.pdT = 1e9;          // an empty street, the same for everybody
  parkedReset(); fenceReset(); railReset(); resetSkid();
  Object.assign(PL, { x: bx + Math.sin(ha) * off, y: by - Math.cos(ha) * off, a: ha, vx: 0, vy: 0, vf: 0, vr: 0, drift: 0, deck: false, fall: false }); PL.z = terrH(PL.x, PL.y); CAM.x = PL.x; CAM.y = PL.y; CAM.yaw = ha; SKID.last = null; G.ut = null;
  const R = EF.R = G.rm = { ef: true, r, x, id: res.id, i, gates, legs, gi: 0, t: 0, go: false, beep: 4, mk: null, rec: [], ghost: null, dist: legs.reduce((a, b) => a + b, 0) };
  const path = Array.isArray(i.weg) && i.weg.length > 30 && i.weg.every(q => Array.isArray(q) && q.length === 3 && q.every(isFinite)) ? i.weg : efGuide(pts, i.zeit);
  R.ghost = { g: ghMesh(EF_CAR), x: bx, y: by, path, t: i.zeit, name: i.von || 'Vorgabe' }; ghPlace(R); R.split = efSplits(path, gates, i.zeit);
  efMark(R); duelVeil(true); for (const m of MK) if (m !== R.mk) m.g.visible = false; G.rHid = true; G.dmg = 0; G.wet = 0; G.turbo = 0; G.freeze = 3.6; document.body.classList.add('rmode', 'efmode');
  toast((x ? x.sagt : i.seite === 'v' ? 'Zu schlagen: ' : 'Bisher: ') + efT(i.ziel) + '. ' + gates.length + ' Tore, ' + Math.round(R.dist / 50) * 50 + ' m, einmal rum.', 'good'); return true;
}
/* my own car is put aside, with everything on me, and the loan car takes its place. The save game never sees it: nothing is saved during a run */
function efPark() {
  saveGame(false); const S = EF.snap = { g: {}, p: {}, stats: JSON.stringify(G.stats), cy: CAM.yaw };
  for (const k of ['stock', 'mate', 'kit', 'grip2', 'dmg', 'wet', 'turbo', 'gpsPick', 'gpsMode', 'att', 'cleanMin']) S.g[k] = G[k]; for (const k of ['x', 'y', 'a', 'z', 'deck', 'fall']) S.p[k] = PL[k];
  const g = JSON.parse(JSON.stringify(P.g)), c = rvkMyClan(); g.cur = EF_CAR; g.owned[EF_CAR] = true; g.lv[EF_CAR] = { motor: 0, fahrwerk: 0, panzer: 0, fach: 0, optik: 0 }; g.paint[EF_CAR] = c ? RVK_COL[c.farbe] || RVK_COL[0] : CARS[EF_CAR].col; if (g.neon) g.neon[EF_CAR] = 0; g.top = '';
  EF.on = true; GAR = g; G.mate = 0; G.kit = 0; G.grip2 = 0; G.gpsMode = 0; applyCar(); povVis(); PLG.visible = true;
}
function efClear() { const R = EF.R; EF.R = null; G.rm = null; if (!R) return; ghDone(R); if (G.gpsPick === R.mk) G.gpsPick = null; rmMarker(R.mk); }
/* back into the night: my car, my things, the place where I was */
function efStop() {
  if (!EF.on) return; const S = EF.snap; efClear(); EF.on = false; EF.snap = null; GAR = P.g; applyCar(); povVis(); PLG.visible = true; Object.assign(G, S.g); G.stats = JSON.parse(S.stats); Object.assign(PL, S.p, { vx: 0, vy: 0, vf: 0, vr: 0, drift: 0 });
  CAM.x = PL.x; CAM.y = PL.y; CAM.yaw = S.cy; SKID.last = null; G.dTime = 0; G.dScore = 0; G.freeze = 0; G.ut = null; G.trT = G.pdT = 0; G.routeT = 0; duelVeil(false); for (const m of MK) m.g.visible = !m.off; document.body.classList.remove('rmode', 'efmode'); setTask(''); EF.t = 0; efMarks();
}
/* the night ends or the page goes back to the menu: nothing of it may stay behind */
function efOff() { efStop(); EF.f = {}; EF.key = ''; EF.ask = null; EF.said = {}; EF.want = ''; for (const id in EF.mk) rmMarker(EF.mk[id]); EF.mk = {}; }
function efMark(R) {
  if (R.mk) { if (G.gpsPick === R.mk) G.gpsPick = null; rmMarker(R.mk); }
  const n = R.gates.length, last = R.gi >= n - 1; R.mk = mkMarker(last ? 'fin' : 'gate', R.gates[R.gi], { name: last ? 'Ziel' : 'Tor ' + (R.gi + 1) + '/' + n }, 9); G.gpsPick = R.mk; G.routeT = 0;
}
/* the only thing the navi has to do during a run: the line to the next gate and on to the one after it */
function efNav(dt) { G.rHid = true; G.actOrd = null; G.viaSrc = null; G.gps = G.gpsPick; G.tg = { taxi: null, snow: null, nav: G.gpsPick }; G.routeT -= dt; if (G.routeT <= 0) { G.routeT = .5; calcRoutes(); } }
/* nobody has driven yet: the ghost of the given time takes the lap by itself, slower round the corners, at exactly that time */
function efGuide(pts, T) {
  const q = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = hyp(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += 1) q.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]); } q.push(pts[pts.length - 1]);
  const n = q.length, w = 5, p = q.map((_, i) => { let x = 0, y = 0, c = 0; for (let k = Math.max(0, i - w); k <= Math.min(n - 1, i + w); k++) { x += q[k][0]; y += q[k][1]; c++; } return [x / c, y / c]; });
  const ang = i => { const a = p[Math.max(0, i - 3)], b = p[Math.min(n - 1, i + 3)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }, v = p.map((_, i) => clamp(20 - Math.abs(angDiff(ang(Math.min(n - 1, i + 4)), ang(Math.max(0, i - 4)))) * 13, 6, 20));
  v[0] = 2; for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 9)); for (let i = n - 2; i > 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 14));
  const t = [0]; for (let i = 1; i < n; i++) t.push(t[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / v[i]); const k = T / t[n - 1], o = []; let j = 0;
  for (let u = 0; u <= T; u += GH_DT) { while (j < n - 2 && t[j + 1] * k < u) j++; const f = clamp((u / k - t[j]) / (t[j + 1] - t[j] || 1), 0, 1), a = ang(j), x = p[j][0] + (p[j + 1][0] - p[j][0]) * f + Math.sin(a) * 1.5, y = p[j][1] + (p[j + 1][1] - p[j][1]) * f - Math.cos(a) * 1.5; o.push([Math.round(x * 10), Math.round(y * 10), Math.round(a * 100)]); }
  return o;
}
/* when the ghost went through each gate */
function efSplits(path, gates, T) { const o = []; let i = 0; for (const g of gates) { let j = i; while (j < path.length && !gatePassed({ x: path[j][0] / 10, y: path[j][1] / 10 }, g)) j++; if (j >= path.length) { o.push(null); continue; } o.push(j * GH_DT); i = j; } o[o.length - 1] = T; return o; }
/* every picture: behind a window, the map or the menu nobody is at the wheel, but the clock and the ghost go on; also while the phone was in the pocket */
function efClock(ms) {
  const R = EF.R; if (!R || !R.go || R.over || G.mode === 'play') return; R.t += Math.max(0, ms) / 1000; for (let n = R.rec.length - 1; n !== R.rec.length;) { n = R.rec.length; ghRecord(R); } ghPlace(R);
}
function efTick(dt) {
  FS.favT = Math.max(FS.favT || 0, 5);          // nobody from the Kiez asks for a favour while I am on the run
  const R = EF.R; if (!R || R.over) return; G.dmg = 0; const play = G.mode === 'play'; if (!play && !dlgLive()) return;
  const i = R.i, n = R.gates.length, name = (R.x ? '' : 'Entscheidungsfahrt: ') + R.r.n, goal = R.x ? R.x.ziel : i.seite === 'v' ? 'zu schlagen ' : 'bisher ';
  if (!R.go) {
    const c = Math.max(1, Math.ceil(G.freeze)); setTask(name, G.freeze > 0 ? 'Start in ' + c + ' …' : 'Los!', 0);
    if (c < R.beep && G.freeze > 0) { R.beep = c; sfx('click'); pop(String(c), 'plus'); }
    if (G.freeze <= 0) { R.go = true; pop('LOS!', 'plus'); sfx('good'); rumble(.4, .6, 200); }
    return;
  }
  if (play) { R.t += dt; ghRecord(R); ghPlace(R); }          // otherwise efClock counts
  if (gatePassed(PL, R.gates[R.gi])) {
    const sp = R.split[R.gi]; R.gi++; const left = i.ziel - i.zeit, d = sp == null ? 0 : R.t - sp - left; if (R.gi >= n) return efFinish(R);
    efMark(R); sfx('click'); pop('TOR ' + R.gi + '/' + n + (sp == null ? '' : ' · ' + (d < 0 ? '−' : '+') + efD(d)), d <= 0 ? 'plus' : 'minus');
  }
  setTask(name, (R.gi >= n - 1 ? 'Ziel' : 'Tor ' + (R.gi + 1) + '/' + n) + ' · ' + efT(R.t) + ' · ' + goal + efT(i.ziel), clamp(R.gi / n, 0, 1));
  if (R.t > Math.max(200, i.ziel * 3)) { toast('Die Zeit ist längst um. Der Versuch ist weg.', 'bad'); efStop(); }
}
/* giving up costs the try: said before, not after */
function efQuit() {
  const R = EF.R; if (!R || R.over) return; const i = R.i; if (R.x) return R.x.quit(R);
  dialog({ kind: 'gang', tag: 'Entscheidungsfahrt', title: 'Fahrt abbrechen?', text: 'Der Versuch ist dann weg. ' + (i.rest > 0 ? 'Du hast danach noch ' + efLeft(i) + '.' : 'Es war dein letzter.'), opts: [{ label: 'Weiterfahren', sub: 'Die Uhr läuft', esc: 1, fn: () => { } }, { label: 'Abbrechen', fn: () => efStop() }] });
}
async function efFinish(R) {
  R.over = true; const t = Math.round(R.t * 100) / 100; rmMarker(R.mk); if (G.gpsPick === R.mk) G.gpsPick = null; pop('IM ZIEL ' + efT(t), t < R.i.ziel ? 'plus' : 'minus'); sfx('good'); rumble(.4, .6, 200); G.freeze = 1e9; setTask('Im Ziel: ' + efT(t), 'Die Zeit wird gemeldet …', 1);
  efSend(R, t);
}
/* the arrival has to reach the server: a dead spot costs patience, not the run */
async function efSend(R, t) {
  let res; for (let k = 0; k < 4; k++) { res = await rvkCall(R.x ? R.x.rpc : 'ck_fahrt_fertig', { p_id: R.id, p_t: t, p_weg: R.rec }); if (EF.R !== R || !G.live) return; if (res.err !== 'netz') break; setTask('Im Ziel: ' + efT(t), 'Keine Verbindung, ich versuche es weiter …', 1); await new Promise(f => setTimeout(f, 2500)); if (EF.R !== R || !G.live) return; }
  while (G.mode !== 'play' || DLG) { await new Promise(f => setTimeout(f, 200)); if (EF.R !== R || !G.live) return; }          // somebody paused at the finish
  G.freeze = 0;
  if (res.err === 'netz') { setTask(''); dialog({ kind: 'gang', tag: R.x ? R.x.tag : 'Entscheidungsfahrt', title: 'Keine Verbindung', text: 'Deine Zeit von ' + efT(t) + ' ist noch nicht beim Server.', opts: [{ label: 'Nochmal senden', fn: () => { G.freeze = 1e9; setTask('Im Ziel: ' + efT(t), 'Die Zeit wird gemeldet …', 1); efSend(R, t); } }, { label: 'Verwerfen', sub: 'Der Versuch ist dann weg', fn: () => efStop() }] }); return; }
  if (res.err) { toast('Diese Fahrt konnte der Server nicht werten.', 'bad'); efStop(); return; }
  if (R.x) { R.x.done(R, res, t); return; }
  rvkApply(res); if (res.f) EF.f[R.r.id] = res.f; else delete EF.f[R.r.id]; efResult(R, res, t);
}
function efResult(R, res, t) {
  const r = R.r, i = R.i, f = res.f, k = r.sv, me = RVK.st.ich, v = i.seite === 'v', more = f && f.rest > 0, d = t - i.ziel, bis = rvkWhen(i.bis), out = () => { efStop(); rvkRunners(); };
  const again = { label: 'Nochmal fahren', sub: more ? 'noch ' + efLeft(f) : '', fn: () => efGo(r) }, go = l => ({ label: l, esc: 1, fn: out });
  const show = (title, text, opts, won) => { setTask(''); if (res.sieg) { winBurst(0); sfx('win', 0); } else sfx(won ? 'good' : 'bad'); dialog({ kind: 'gang', gold: true, tag: 'Entscheidungsfahrt · ' + r.n, title, text, warn: ['Deine Zeit: ' + efT(t), (v ? 'zu schlagen waren ' : 'bisher ') + efT(i.ziel)], opts }); };
  if (res.sieg) { show('Gehalten!', r.n + ' bleibt bei euch und steht wieder bei ' + rvkRule('halten') + ' %. Du warst ' + efD(d) + ' schneller als nötig.', [{ label: 'Zurück in die Nacht', esc: 1, fn: () => { out(); G.stats.def++; saveGame(); } }], true); return; }
  if (res.vorbei) { show('Schon entschieden', k && k.o && rvkMate(k.o) ? (v ? 'Jemand aus deinem Clan war schneller im Ziel. ' : '') + r.n + ' gehört euch.' : r.n + ' ist nicht mehr zu holen.', [go('Zurück in die Nacht')], !!(k && k.o && rvkMate(k.o))); return; }
  if (v) { const mine = rvkMyClan(); show((d < .05 ? 'Hauchdünn daneben' : efD(d) + ' zu langsam'), more ? 'Du hast noch ' + efLeft(f) + ', Zeit bis ' + bis + '.' : 'Das war dein letzter Versuch.' + (mine && mine.n > 1 ? ' Jetzt muss jemand aus deinem Clan ran, Zeit bis ' + bis + '.' : ''), more ? [again, go('Später')] : [go('Zurück in die Nacht')], false); return; }
  if (res.neu) show('Vorgelegt: ' + efT(t), efFoe(k.o) + ' muss das bis ' + bis + ' schlagen. Schafft es keiner, gehört ' + r.n + ' ' + (k.a === me ? 'dir' : k.a) + '.', more ? [go('So stehen lassen'), again] : [go('Zurück in die Nacht')], true);
  else show('Nicht schneller', 'Es bleibt bei ' + efT(f ? f.zeit : i.zeit) + (f && f.von ? ' von ' + (f.von === me ? 'dir' : f.von) : ', der Vorgabe') + '.', more ? [again, go('Später')] : [go('Zurück in die Nacht')], false);
}
/* ---------- in the clan menu: what is at stake, and straight to the start line ---------- */
function efPanel(add, btn) {
  for (const id in EF.f) {
    const i = EF.f[id], e = ECKEN.find(x => x.id === id), k = RVK.st.ecken.find(x => x.e === id); if (!k || !k.w || !k.o) continue;
    const v = i.seite === 'v', me = RVK.st.ich, row = add('div', 'rvk-row ef-row' + (v ? ' ef-v' : '')), dot = add('i', '', null, row), t = add('div', '', null, row); dot.style.background = v ? '#ff2a2a' : '#ffd23d';
    add('b', '', e.n + (v ? ' wackelt' : ': ihr greift an'), t);
    add('span', '', (v ? 'Zu schlagen: ' + efT(i.ziel) + (i.von ? ' von ' + i.von : '') + ' · sonst weg ' : (i.von ? 'Eure Zeit: ' + efT(i.zeit) + ' von ' + (i.von === me ? 'dir' : i.von) : 'Noch nichts vorgelegt, Vorgabe ' + efT(i.zeit)) + ' · fällt ') + rvkWhen(i.bis) + (v ? '' : ' an ' + (k.a === me ? 'dich' : k.a)) + ' · ' + (i.rest > 0 ? 'noch ' + efLeft(i) : 'keine Versuche mehr'), t);
    if (i.rest > 0) btn(v ? 'Verteidigen' : i.von ? 'Nachlegen' : 'Zeit vorlegen', () => { EF.want = id; rvkPlay().then(() => { if (!G.live) EF.want = ''; }); }, v ? 'rvk-ok' : '', row);
  }
}
