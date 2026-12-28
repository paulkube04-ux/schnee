/* ============================================================
   THE THREAD: one line that always says what to do next, and a line on the road that leads there. Nobody has to know the rules to play.
   - the box "Nächster Schritt" at the top right: defend, collect the till, take this Revier (with a bar), beat a record. Always one thing, never a list
   - the navi follows it as long as nothing else is picked and no job is running (the navi button switches it off)
   - customers call from the Revier you are after more often, and the very first Revier of a clan falls twice as fast
   - at the end of the night: how much is missing
   Hooked in by faden.py, which bauen.py runs after rekord.py.
   ============================================================ */
const FD = { ziel: '', now: null, auto: false, tag: null, said: false, fq: [], fb: false };
const fdOn = () => !!(G.rvk && G.live && !G.over && P && RVK.st);
let fdMine = () => ECKEN.filter(revMine);
/* a clan without any Revier: what the gangs hold falls twice as fast, so there is something to show for the first night */
const fdFirst = r => !!G.rvk && !(r.sv && r.sv.o) && !fdMine().length;
/* is there room for one more in my clan */
function fdRoom() {
  const c = rvkMyClan(); if (!c || fdMine().length >= rvkRule('clan_rev_max')) return false;
  return RVK.st.spieler.some(s => s.clan === c.id && RVK.st.ecken.filter(k => k.o === s.name).length < rvkRule('boss_max'));
}
/* the Revier we are after: the one hit last, or what is weak already, or what is near. The gangs' first; with two of our own the other clans count as much, and whoever holds more than we do draws the fire. It stays until it is ours or closed */
function fdTarget() {
  if (!fdRoom()) return null; const old = ECKEN.find(e => e.id === FD.ziel), ok = e => !revMine(e) && rvkCan(e); if (old && ok(old)) return old;
  let best = null, bs = 1e9; const n = fdMine().length, viele = e => { const w = rvkWho(e.sv.o); return w ? RVK.st.ecken.filter(k => { const o = k.o && rvkWho(k.o); return o && o.clan === w.clan; }).length : 0; };
  for (const e of ECKEN) { if (!ok(e)) continue; const s = revHold(e) * 6 + hyp(e.x - PL.x, e.y - PL.y) * .12 + (e.sv && e.sv.o ? (n < 2 ? 260 : viele(e) > n ? -150 : 0) : 0); if (s < bs) { bs = s; best = e; } }
  FD.ziel = best ? best.id : ''; return best;
}
const fdNear = list => list.filter(m => m && !m.off).sort((a, b) => hyp(a.x - PL.x, a.y - PL.y) - hyp(b.x - PL.x, b.y - PL.y))[0] || null;
/* is there something to get in the bunker of that Revier right now */
const fdBunker = k => rvkKasse(k) * rvkRule('bunker') / 100 >= 20 && !(k.b && k.b + rvkRule('bunker_min') * 60 > rvkNow());
/* the nearest runner of another clan's Revier who is out there, also from further away than one can see: the line leads to where he walks */
function fdLauf(e) {
  let b = null, bd = 1e9; for (const r of (RVK.lauf[e.id] || { list: [] }).list) { const d = hyp(r.x - PL.x, r.y - PL.y); if (rvkAway(e.sv, r.i) || (r.gone || 0) > rvkNow() || !(r.x || r.y) || d >= bd) continue; bd = d; b = r; }
  if (!b) return null; const m = b.weg || (b.weg = { type: 'runner', nav: 1, ref: { name: b.name } }); m.x = b.x; m.y = b.y; return m;
}
/* how to go on with it: { h: heading, t: what, s: how, f: bar 0..1, mk: where } */
function fdStep() {
  const E = id => ECKEN.find(x => x.id === id), hot = G.heat > 0 || (G.rev && (G.rev.chase || G.rev.loot));
  const L = G.rev && G.rev.loot; if (L) return { h: 'Dein Zeug ist weg', t: 'Zurückholen', s: 'Ramm den Wagen mit dem roten Pfeil', mk: { x: L.car.x, y: L.car.y, dot: 1 } };
  for (const id in EF.f) { const i = EF.f[id]; if (i.seite === 'v' && i.rest > 0 && efSide(E(id)) === 'v') return { h: 'Euer Revier wackelt', t: E(id).n + ' verteidigen', s: 'Zeit schlagen an der roten Säule', mk: EF.mk[id] }; }
  for (const id in EF.f) { const i = EF.f[id]; if (i.seite === 'a' && i.rest > 0 && !i.von && efSide(E(id)) === 'a') return { h: 'Fast eures', t: E(id).n, s: 'Zeit vorlegen an der roten Säule', mk: EF.mk[id] }; }
  const typ = t => fdNear(MK.filter(m => m.type === t)), own = ECKEN.filter(e => e.sv && e.sv.o === RVK.st.ich).sort((a, b) => a.sv.l - b.sv.l), post = e => RVK.posts[e.id] && RVK.posts[e.id].mk;
  /* the store before the till: with a full store everything in the till counts in full */
  if (G.nach && own[0]) return { h: 'Nachschub an Bord', t: 'Abladen', s: 'An der Säule ' + own[0].in, mk: post(own[0]) };
  for (const e of own) if (rvkLow(e.sv) && typ('nachschub')) return { h: 'Lager leer', t: 'Nachschub holen', s: 'Beim Großhändler', mk: typ('nachschub') };
  let kb = null, kv = 0; for (const e of own) { const v = rvkKasse(e.sv); if (v > kv) { kv = v; kb = e; } }
  if (kb && kv >= 150) return { h: 'Geld in der Kasse', t: eur0(kv) + ' abholen', s: 'An der Säule ' + kb.in, mk: post(kb) };
  /* my own people: one of them sits in jail, or somebody waits at the post to be hired */
  if (RVK.raus) return { h: 'Er ist raus', t: 'Bullen abhängen', s: 'Dann läuft ' + RVK.raus.nm + ' wieder' };
  for (const e of own) if (rvkJail(e.sv) >= 0 && typ('wache') && !hot) return { h: 'Läufer im Knast', t: rvkJailName(e) + ' rausholen', s: 'An der Wache', mk: typ('wache') };
  for (const e of own) if (e.sv.g && (e.sv.st | 0) === 2 && G.money >= rvkRule('stufe3_eur')) return { h: 'Neuer Läufer', t: e.sv.g + ' einstellen', s: 'An der Säule ' + e.in, mk: post(e) };
  const e = fdTarget();
  if (e) {
    const w = e.sv && e.sv.o ? rvkWho(e.sv.o) : null, c = w && rvkClan(w.clan), o = { h: fdFirst(e) ? 'Euer erstes Revier' : c ? 'Gegen ' + c.name : 'Nächster Schritt', t: e.n + ' holen', f: 1 - revHold(e) / 100 }, runner = fdNear((w ? (RVK.lauf[e.id] || { list: [] }).list : G.rev.runners.filter(r => r.r === e && !r.gone)).map(r => r.mk)), bun = w && RVK.posts[e.id] && RVK.posts[e.id].mk, ord = G.orders.find(q => q.rv === e.id);
    if (hot) o.s = 'Erst abhängen';
    else if (ord && ord.qty <= G.stock) { o.s = 'Bestellung dort abliefern'; o.mk = ord.mk; }
    else if (runner) { o.s = 'Läufer abziehen'; o.mk = runner; }
    else if (bun && !bun.off && fdBunker(e.sv)) { o.s = 'Bunker ausräumen'; o.mk = bun; }
    else if (w && (o.mk = fdLauf(e))) o.s = 'Läufer abziehen';
    else if (G.stock < 1 && G.money >= tickPrice(1)) { o.s = 'Erst Ware holen'; o.mk = fdNear(POI.depot.map(d => d.mk)); }
    else if (G.stock < 1) { if (G.fare) o.s = 'Erst die Fahrt zu Ende'; else { o.s = 'Pleite: Fahrgast mitnehmen'; o.mk = fdNear(G.hails.map(h => h.mk)); } }
    else { o.s = 'Aufträge dort annehmen'; if (revAt(PL.x, PL.y) !== e) o.mk = { x: e.x, y: e.y, dot: 1 }; }
    return o;
  }
  for (const s in RK.f) { const i = RK.f[s]; if (!i.von || !rkMine(i)) return { h: 'Zeit für einen Rekord', t: RK_N[s].n, s: efT(i.zeit) + ' schlagen, ' + eur0(i.topf) + ' im Topf', mk: RK.mk[s] }; }
  return null;
}
/* twice a second, in place of the career's goal */
function fdHud() {
  const el = $('ziel'), s = FD.now = fdOn() && !EF.on && !duelOn() && !G.race ? fdStep() : null; el.hidden = !s; document.body.classList.add('clan'); fdHeute(); if (fdOn()) fdTag(); if (!s) return;
  setT(el.firstElementChild, s.h); setT($('ziel-t'), s.t); setT($('ziel-s'), s.s + (s.mk ? ' · ' + m10(hyp(s.mk.x - PL.x, s.mk.y - PL.y)) : ''));
  $('ziel-b').hidden = s.f == null; if (s.f != null) $('ziel-f').style.width = Math.round(clamp(s.f, .02, 1) * 100) + '%'; el.classList.toggle('hot', s.h.indexOf('wackelt') > 0);
}
/* what is at stake: only the money of this night can be taken off you, so it stands next to what you have */
function fdHeute() { const n = Math.round(G.money - (G.startMoney || 0)), el = $('fd-heute'); el.hidden = !(G.rvk && n > 0); if (n > 0) setT(el, 'heute +' + eur0(n)); }
/* a phone has no room for today's job on the screen: it speaks up when it moves on */
function fdTag() {
  const t = P.tag; if (!t || !document.body.classList.contains('touch')) return; const k = t.d + t.id, was = FD.tag; FD.tag = { k, n: t.n }; if (!was || was.k !== k || t.n <= was.n || t.ok) return;
  const n = Math.round(t.n), txt = { weak: n + ' von 25 % geschwächt', deliv: n + ' von 6 Lieferungen', fares: n + ' von 5 Fahrgästen' }[t.id]; if (txt) toast('Tagesauftrag: ' + txt, 'good');
}
/* where the line on the road goes when nothing else is on */
function fdNav() { const s = FD.now; return fdOn() && !P.fdAus && s && s.mk && !s.mk.dot && (s.mk.nav || MK.includes(s.mk)) && !s.mk.off && hyp(s.mk.x - PL.x, s.mk.y - PL.y) > 12 ? s.mk : null; }
/* the big map zoomed out: only the number, with the name for ours and for the one we are after. True: done, no full label */
function fdLabel(g, q, r) {
  if (BIG.k * 420 > 150) return false; const mine = revMine(r), big = mine || r.id === FD.ziel, f = big ? 14 : 12.5, col = hex6(revCol(r)), b = mine ? (r.sv && r.sv.w ? 'wackelt!' : 'gehört euch') : revHold(r) + ' %';
  const put = (t, y, px, c) => { g.font = '700 ' + px + 'px "Barlow Condensed", "Arial Narrow", sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(11,14,26,.9)'; g.strokeText(t, q[0], y); g.fillStyle = c; g.fillText(t, q[0], y); };
  if (big) { put(r.n.toUpperCase(), q[1] - 7, f, col); put(b, q[1] + 7, 12.5, '#ebe2bd'); } else put(b, q[1], f, col); return true;
}
function fdMapOpen() { if (innerHeight > 520) return; BIG.k = Math.max(BIG.minK, .42); BIG.cx = PL.x; BIG.cy = PL.y; bigClamp(); }
/* every second call comes out of the Revier we are after, as far as it lies in reach */
let fdDraw = false;
function fdSpot(k) {
  if (!k) fdDraw = fdOn() && Math.random() < .5; if (!fdDraw || k > 14) return null; const e = ECKEN.find(x => x.id === FD.ziel); if (!e || revMine(e) || !rvkCan(e)) return null;
  const s = spotNear(e.x + rnd(-190, 190), e.y + rnd(-190, 190)); return revAt(s.x, s.y) === e ? s : null;
}
/* a hit: this is the one we are after now; the first Revier counts double (the server takes 8 at most) */
function fdHit(r, d) {
  if (d > 0 && !revMine(r)) { const z = ECKEN.find(e => e.id === FD.ziel) || fdTarget(); if (!z || revMine(z) || revHold(r) - d < revHold(z) - 10) FD.ziel = r.id; }          // a hit or two elsewhere on the way do not take us off the one we are after
  if (!(d > 0) || !fdFirst(r)) return d;
  if (!FD.said) { FD.said = true; toast('Euer erstes Revier: Alles zählt doppelt.', 'good'); } return Math.min(8, d * 2);
}
/* the gangs are the way in, so they forgive: they come with one car while the clan has nothing, one more for every Revier it holds (three at most),
   they have to get into it first, and whoever is caught loses what he carries, not what he has worn down. Against other clans the full rules count */
const fdGang = r => !!(G.rvk && r && !revMine(r) && !(r.sv && r.sv.o));
const fdCars = (rid, n) => fdGang(revById(rid)) ? Math.min(n || 1, 1 + fdMine().length) : n;
function fdHead(C) { if (!fdGang(revById(C.rid))) return; C.frei = G.t + 5; for (const c of C.cars) c.stun = Math.max(c.stun || 0, 3); }
/* the big moments stand in the middle of the picture for three seconds. On a phone every other news goes silently into the pocket, but not a Revier that has just become yours */
const FD_BIG = { 'Revier übernommen': ['gehört jetzt euch'], 'Revier wackelt': ['Legt eine Zeit vor, dann gehört es euch'], 'Bunker ausgeräumt': [''], 'Gestellt': ['erwischt, seine Beute gehört dir'], 'Tagesauftrag geschafft': [''], 'Clan-Aufgabe geschafft': [''], 'Clan der Woche': [''], 'Revier gefallen': ['gehört jetzt euch'] };
function fdFeier(tag, title, text) { const k = FD_BIG[tag]; if (!k || CO.on) return; FD.fq.push([tag, title, k[0] || String(text || '').split(' · ')[0]]); if (!FD.fb) fdFeierNext(); }
function fdFeierNext() {
  const q = FD.fq.shift(), el = $('fd-feier'); el.hidden = true; if (!q || !G.live) { FD.fb = false; FD.fq.length = 0; return; } FD.fb = true;
  el.children[0].textContent = q[0]; el.children[1].textContent = q[1]; el.children[2].textContent = q[2]; el.style.setProperty('--fc', hex6(HOME_COL)); el.className = G.rev && (G.rev.chase || G.rev.loot) || G.heat > 0 ? 'eng' : ''; void el.offsetWidth; el.hidden = false;
  const c = AU.ctx; if (c && c.state === 'running') [523, 659, 784, 1047].forEach((f, i) => tone(AU.fx, 'triangle', f, c.currentTime + i * .11, i > 2 ? .7 : .2, .2)); rumble(.3, .6, 300);
  setTimeout(fdFeierNext, 3300);
}
/* the tag on an offer: out here an address on foreign ground is what brings us forward, so it says what it is good for, and then the risk */
function fdOffer(o) {
  const r = G.rvk && o.rv && ECKEN.find(e => e.id === o.rv); if (!r || revMine(r) || !rvkCan(r)) return ''; const d = o.big ? 6 : 4;
  return r.n + ' −' + (fdFirst(r) ? Math.min(8, d * 2) : d) + ' % · sie können dich jagen';
}
/* the button of the menu says what waits out there: my till, my people, or the Revier that is nearly ours */
function fdWarte() {
  const L = RVK.st.ecken, own = L.filter(k => k.o === RVK.st.ich), t = [], sum = own.reduce((n, k) => n + rvkKasse(k), 0);
  if (sum >= 20) t.push(eur0(sum) + ' in deiner Kasse');
  const g = own.find(k => k.g && (k.st | 0) === 2);
  if (own.some(k => rvkJail(k) >= 0)) t.push('ein Läufer sitzt im Knast'); else if (own.some(rvkLow)) t.push('Lager leer'); else if (g) t.push(g.g + ' will für dich laufen');
  if (!t.length) { const z = L.filter(k => !k.o && k.h < 100).sort((a, b) => a.h - b.h)[0], e = z && ECKEN.find(x => x.id === z.e); if (e) t.push(e.n + ': nur noch ' + Math.max(1, Math.round(z.h)) + ' %'); }
  return t.join(' · ');
}
/* the receipt: what is left to do is what brings you back */
function fdEnd() {
  const b = $('fd-end'); b.hidden = true; if (!G.rvk || !RVK.st) return; const e = ECKEN.find(x => x.id === FD.ziel), n = fdMine().length, h = e && !revMine(e) ? revHold(e) : 100;
  const t = e && h < 100 ? 'Nur noch ' + h + ' %, dann gehört euch ' + e.n + '.' : n ? 'Eure ' + (n === 1 ? 'Kasse füllt' : 'Kassen füllen') + ' sich weiter, auch wenn du nicht spielst.' : ''; b.textContent = t; b.hidden = !t;
}
/* the title page of the clan version: the clan war first, the old career below */
function fdTitle() {
  document.body.classList.remove('clan');
  const b = $('t-rvk'), z = $('t-zz'), s = $('slots'); if (b.nextElementSibling !== s && z.nextElementSibling !== s) { s.before(b); s.before(z); const l = document.createElement('div'); l.className = 'lab fd-solo'; l.textContent = 'Oder allein, offline'; s.before(l); }
  b.querySelector('b').textContent = 'Clankrieg spielen'; b.querySelector('small').textContent = rvkAcc() ? 'Weiter als ' + CL.name : 'Clan gründen oder beitreten, Reviere holen';
}
