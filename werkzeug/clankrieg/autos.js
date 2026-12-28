const parkedDraw = p => { if (!p.h.c.mesh) return; _pv.set(p.x + (p.ox || 0), 0, -p.y - (p.oy || 0)); _pq.setFromAxisAngle(_py, p.a + (p.oa || 0)); _ps.set(p.sx, p.sy, p.sz || 1); _pm4.compose(_pv, _pq, _ps); p.h.c.mesh.setMatrixAt(p.h.i, _pm4); p.h.c.mesh.instanceMatrix.needsUpdate = true; };
/* back to where it stood when the city was built */
function parkedHome(p) {
  if (p.x0 !== undefined) {
    const a0 = W.phash.get(hkey(Math.floor(p.x / PC), Math.floor(p.y / PC))); if (a0) { const i = a0.indexOf(p); if (i >= 0) a0.splice(i, 1); }
    p.x = p.x0; p.y = p.y0; p.a = p.a0; p.ox = p.oy = p.oa = 0;
    const k = hkey(Math.floor(p.x / PC), Math.floor(p.y / PC)); let a1 = W.phash.get(k); if (!a1) W.phash.set(k, a1 = []); if (!a1.includes(p)) a1.push(p);
    parkedDraw(p);
  }
  p.moved = false; p.vx = p.vy = p.va = 0; p.alarm = 0;
}
/* a new night: every parked car, bin and bike that was shoved stands where it stood before (online the others then say what is out of place) */
function parkedReset() {
  for (const p of PARKED_ACTIVE) { p.on = false; p.vx = p.vy = p.va = 0; } PARKED_ACTIVE.length = 0;
  for (const p of PARKED_MOVED) { parkedHome(p); p.pt = p.pd = 0; }
  PARKED_MOVED.length = 0; PKS.out.clear(); PKS.askT = performance.now() + 1500; PKS.asks = 2;
}
/* ---- online: one city for all, and it tidies itself up ------------------------------------------------------------
   Offline a shoved car stays where it is until the next night. In a round the nights overlap, so nobody's new night can put the cars
   back for everybody. Instead whoever shoves a car, a bin or a bike tells the others where it ends up, and after a while it is put back
   where it belongs, as long as no player is near it or looking its way. While somebody is chased or in a race everything within sight of
   him stays, so a street blocked with cars stays blocked.
   Every shove carries the time by the server's clock, the later one counts; that way all end up with the same picture, whatever the order
   the messages arrive in. Things go by where they stood when the city was built (that is the same for everybody). */
const PKS = { map: null, t: 0, ws: null, askT: 0, asks: 0, out: new Set(), hot: false, hotT: 0, WAY: 30, REST: 120, NEAR: 140, SEE: 320, LATE: 20 };          // seconds and metres
const pksOn = () => !!(G.rvk && NET.sb && G.live), pksKey = (x, y) => Math.round(x * 10) + ',' + Math.round(y * 10);
const pksLive = p => performance.now() - (p.heard || 0) < 12000;
function pksHit(p) { if (!pksOn()) return; p.by = NET.id; p.pt = Math.max(rvkNow(), (p.pt || 0) + .001); p.pd = 1; }
/* somebody else moved it: it stands (or slides on) where he says, and glides there if it was close already */
function pksSet(p, x, y, a, vx, vy, va) {
  const ox = p.x + (p.ox || 0) - x, oy = p.y + (p.oy || 0) - y, k0 = hkey(Math.floor(p.x / PC), Math.floor(p.y / PC)), k1 = hkey(Math.floor(x / PC), Math.floor(y / PC));
  if (k0 !== k1) { const a0 = W.phash.get(k0), i = a0 ? a0.indexOf(p) : -1; if (i >= 0) a0.splice(i, 1); let a1 = W.phash.get(k1); if (!a1) W.phash.set(k1, a1 = []); a1.push(p); }
  const near = hyp(ox, oy) < 3; p.ox = near ? ox : 0; p.oy = near ? oy : 0; p.oa = near ? angDiff(p.a + (p.oa || 0), a) : 0;
  p.x = x; p.y = y; p.a = a; p.vx = vx; p.vy = vy; p.va = va;
  if (!p.moved) { p.moved = true; PARKED_MOVED.push(p); } if (!p.on) { p.on = true; PARKED_ACTIVE.push(p); } parkedDraw(p);
}
function pksHome(p) { let i = PARKED_ACTIVE.indexOf(p); if (i >= 0) PARKED_ACTIVE.splice(i, 1); i = PARKED_MOVED.indexOf(p); if (i >= 0) PARKED_MOVED.splice(i, 1); p.on = false; parkedHome(p); p.pd = 0; }
/* on the wire: where it belongs, how long ago (ms), who, and then where it is and how fast; without the last part it is back home */
const pksItem = (p, now, home) => { const o = [Math.round(p.x0 * 10), Math.round(p.y0 * 10), Math.max(0, Math.round((now - p.pt) * 1000)), p.by | 0]; if (!home) o.push(Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.a * 1000), Math.round(p.vx * 100), Math.round(p.vy * 100), Math.round(p.va * 100)); return o; };
const pksSend = l => { const now = rvkNow(); for (let i = 0; i < l.length; i += 40) netSend({ t: 'e', k: 'pk', n: Math.round(now * 1000), l: l.slice(i, i + 40).map(q => pksItem(q[0], now, q[1])) }); };
/* what I know has been moved, for somebody who has just come: what I moved myself, and what was moved by people who are gone (one of us does that) */
function pksShare(to) {
  let low = NET.id; for (const p of NET.peers.values()) if (p.id !== to && pksLive(p) && p.id < low) low = p.id;
  for (const p of PARKED_MOVED) if (p.pt && !p.pd && (p.by === NET.id || (low === NET.id && (p.by === to || !(NET.peers.has(p.by) && pksLive(NET.peers.get(p.by))))))) PKS.out.add(p);
}
function pksMsg(who, m) {          // true: it was about the parked cars
  if (m.k !== 'pk' && m.k !== 'pq' && m.k !== 'ph') return false; if (!pksOn()) return true;
  if (m.k === 'ph') { who.hotT = m.v ? performance.now() + 20000 : 0; return true; }
  if (m.k === 'pq') { pksShare(who.id); return true; }
  const T = Math.min(+m.n / 1000 || 0, rvkNow() + 5); pksMap();
  for (const q of Array.isArray(m.l) ? m.l.slice(0, 60) : []) {
    if (!Array.isArray(q) || q.length < 4 || !q.every(Number.isFinite)) continue; const p = PKS.map.get(q[0] + ',' + q[1]); if (!p) continue;
    const t = T - Math.max(0, q[2]) / 1000, o = p.pt || 0; if (t < o - .0005 || (Math.abs(t - o) <= .0005 && q[3] < (p.by | 0))) continue;          // I know something newer
    if (q.length < 10) { p.pt = t; p.by = q[3]; if (p.moved) pksHome(p); continue; }
    const x = q[4] / 100, y = q[5] / 100; if (hyp(x - p.x0, y - p.y0) > 400) continue;          // nobody pushes a car that far
    p.pt = t; p.by = q[3]; p.pd = 0; pksSet(p, x, y, q[6] / 1000, clamp(q[7] / 100, -40, 40), clamp(q[8] / 100, -40, 40), clamp(q[9] / 100, -20, 20));
  }
  return true;
}
function pksMap() { if (PKS.map) return; PKS.map = new Map(); for (const p of W.parked) PKS.map.set(pksKey(p.x0, p.y0), p); }
const pksHot = () => !!(DUEL.rc && (DUEL.rc.st === 'count' || DUEL.rc.st === 'go')) || COPS.some(c => c.on && c.mode === 'chase') || ABZL.some(c => c.on && !c.leave) || GOONS.some(c => c.on && !c.leave);
/* does anybody see this spot, or is he about to? Myself by my own camera, the others by where they are and where they point */
function pksSeen(x, y) {
  const d = hyp(x - PL.x, y - PL.y); if (d < PKS.NEAR) return true;
  if (d < PKS.SEE) { if (PKS.hot) return true; _pv.set(x, terrH(x, y) + .8, -y).project(camera); if (_pv.z < 1 && Math.abs(_pv.x) < 1.15 && Math.abs(_pv.y) < 1.15) return true; }
  if (CO.on && hyp(x - PL2.x, y - PL2.y) < PKS.SEE) return true;
  const now = performance.now();
  for (const p of NET.peers.values()) {
    const q = p.q[p.q.length - 1]; if (!q) continue; const dx = x - q.x, dy = y - q.y, e = hyp(dx, dy); if (e > PKS.SEE) continue;
    if (e < PKS.NEAR || (p.hotT || 0) > now || (dx * Math.cos(q.a) + dy * Math.sin(q.a)) > e * .4) return true;
  }
  return false;
}
function pksInWay(p) { const c = Math.cos(p.a) * p.hl, s = Math.sin(p.a) * p.hl; for (const k of [0, 1, -1]) { const n = nearestSeg(p.x + c * k, p.y + s * k, true, 1); if (n && n.d < Math.max(1.2, n.seg.st.w - 2.4)) return true; } return false; }
const pksDue = p => (p.car && pksInWay(p) ? PKS.WAY : PKS.REST);
function pksTidy(now) {
  let low = NET.id; for (const p of NET.peers.values()) if (pksLive(p) && p.id < low) low = p.id; const back = [];
  for (const p of PARKED_MOVED) {
    if (!p.pt) { p.pt = now; p.by = NET.id; } if (p.on || p.pd) continue; const age = now - p.pt; if (age < PKS.WAY) continue;
    const by = NET.peers.get(p.by), mine = p.by === NET.id || (!(by && pksLive(by)) && low === NET.id), late = age - pksDue(p); if (late < (mine ? 0 : PKS.LATE)) continue;          // the last one to touch it puts it back; if he does not, anybody does
    if (pksSeen(p.x, p.y) || pksSeen(p.x0, p.y0)) continue;
    if (late < 60 && PARKED_MOVED.some(o => o !== p && Math.abs(o.x - p.x0) < 3 && Math.abs(o.y - p.y0) < 3)) continue;          // another one stands on its place: that one first
    back.push(p);
  }
  for (const p of back) { pksHome(p); p.by = NET.id; p.pt = Math.max(now, p.pt + .001); } return back;
}
function pksTick() {
  if (!pksOn()) { PKS.ws = null; return; } const t = performance.now(); if (t < PKS.t) return; pksMap();
  let any = false, near = false; for (const p of NET.peers.values()) if (pksLive(p)) { any = true; if (hyp(p.x - PL.x, p.y - PL.y) < 300) near = true; }
  PKS.t = t + (near ? 200 : 1000); const up = NET.ws && NET.ws.readyState === 1, l = [];
  if (up && PKS.ws !== NET.ws) { PKS.ws = NET.ws; PKS.askT = t + 1500; PKS.asks = 2; }
  if (up && PKS.askT && t > PKS.askT) { PKS.askT = --PKS.asks > 0 ? t + 15000 : 0; netSend({ t: 'e', k: 'pq' }); pksShare(0); }          // new here, or back after a gap: what has happened, and what have I got. Once more a little later, in case somebody was just leaving
  if (up) for (const p of NET.peers.values()) if (!p.pkS && pksLive(p)) { p.pkS = true; pksShare(p.id); }          // I have only just heard of him: he may have asked before I knew him
  for (const p of PARKED_MOVED) if (p.pd === 1 || (p.pd === 2 && !p.on)) { l.push([p, false]); if (!p.on && p.pd === 2) p.pt = Math.max(rvkNow(), p.pt + .001); p.pd = p.on ? 2 : 0; }
  { let n = 0; for (const p of PKS.out) { if (n++ >= 40) break; PKS.out.delete(p); if (p.moved && !p.pd) l.push([p, false]); } }
  if (t > (PKS.tidyT || 0)) { PKS.tidyT = t + 1000; PKS.hot = pksHot(); for (const p of pksTidy(rvkNow())) l.push([p, true]); if (up && any && (PKS.hot !== PKS.hotS || (PKS.hot && t > PKS.hotT))) { PKS.hotS = PKS.hot; PKS.hotT = t + 8000; netSend({ t: 'e', k: 'ph', v: PKS.hot ? 1 : 0 }); } }
  if (up && any && l.length) pksSend(l);
}
