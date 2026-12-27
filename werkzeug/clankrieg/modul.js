/* ============================================================
   CLANKRIEG: one city for everybody. Its 19 corners (here: Reviere) start with the three crews; clans of at most three
   people take them. Whoever takes a Revier is its boss. Nobody has to be online at the same time:
   the server (Supabase, see supabase-clankrieg.sql) keeps who holds what and enforces the rules,
   the game asks for the state every 25 seconds. In your own game the others appear as crews of their own
   (CREWS.f0 …, one per player, in the colour of his clan), so runners, Abzieher, hold in per cent and the red pillar
   work exactly as in the career. What your clan holds counts as yours.
   Online has its own save game (P.rvk); the career is not touched. G.rvk is set while such a night runs.
   ============================================================ */
const RVK_COL = [0x4aa8ff, 0xff6fb5, 0x2ed3c6, 0xffe14a, 0xf0f0f0, 0xb08a5a, 0x7f8cff, 0x9fb3c8], RVK_KEY = 'schnee-online-clan-';
const RVK = { code: 'STADT', st: null, p: null, t: 0, busy: false, log: 0, q: [], sendT: 0, snooze: {}, told: {}, mock: false, view: false, nacht: false, dt: 0, saveT: 0, pushing: false, again: false, starting: false, sure: 0, want: 0, fail: false, hitT: {}, liveT: {}, posts: {}, hits: {} };
const RVK_ERR = { fremd: 'Du bist in keinem Clan.', nicht_boss: 'Hier bist du nicht mehr Boss.', stufe_max: 'Mehr Sicherheit geht nicht.', clan_name: 'Clanname: 2 bis 14 Zeichen, nur Buchstaben, Ziffern und Leerzeichen.', clan_vergeben: 'Den Clan gibt es schon. Tritt ihm bei oder nimm einen anderen Namen.', clan_voll: 'Der Clan ist schon voll.', clan_weg: 'Diesen Clan gibt es nicht mehr.', im_clan: 'Du bist schon in einem Clan.', stadt_voll: 'Die Stadt ist voll.', zu_viele: 'Zu viele Clans an einem Tag gegründet. Morgen wieder.', zu_gross: 'Der Spielstand ist zu groß.', netz: 'Keine Verbindung zum Server.', falsche_pin: 'Falsche PIN. Bitte in den Einstellungen neu einloggen.' };
const rvkAcc = () => cloudOn() && !!CL.name;
const rvkNow = () => Date.now() / 1000 + RVK.dt;
const rvkWho = n => (RVK.st && RVK.st.spieler.find(s => s.name === n)) || null;
const rvkMe = () => RVK.st ? rvkWho(RVK.st.ich) : null;
const rvkClan = id => (RVK.st && id != null && RVK.st.clans.find(c => c.id === id)) || null;
const rvkMyClan = () => { const me = rvkMe(); return me ? rvkClan(me.clan) : null; };
const rvkSame = (a, b) => { const x = rvkWho(a), y = rvkWho(b); return !!(x && y && x.clan != null && x.clan === y.clan); };
const rvkMate = n => !!RVK.st && (n === RVK.st.ich || rvkSame(n, RVK.st.ich));          // somebody of my clan, me included
const rvkRule = k => { const r = RVK.st && RVK.st.runde && RVK.st.runde.regeln; return r && typeof r[k] === 'number' ? r[k] : { fall_h: 24, schutz_h: 24, welpen: 1, halten: 50, erwischt: 25, clan_max: 3, boss_max: 3, clan_rev_max: 5, welpen_banden: 3, erholung: 1, kasse_h: 20, kasse_max_h: 24, beute: 50, stufe2_eur: 500, stufe3_eur: 1200 }[k]; };
const rvkGen = n => /[sxzß]$/i.test(n) ? n + '’' : n + 's';
const rvkKey = () => RVK_KEY + CL.name.toLowerCase();
const rvkHeld = () => { const me = RVK.st && RVK.st.ich; return RVK.st ? RVK.st.ecken.filter(k => k.o === me || (k.w && k.a === me)).length : 0; };          // what I am boss of, and what is about to fall to me
const rvkPeerCol = id => { const s = RVK.st && RVK.st.spieler.find(x => x.farbe === id - 1), c = s && rvkClan(s.clan); return s && rvkMate(s.name) ? HOME_COL : RVK_COL[c ? c.farbe : 7] || RVK_COL[0]; };
/* second step: the till, the guards, the radar */
const rvkKasse = k => k && k.o && k.k ? Math.max(0, Math.floor(Math.min((rvkNow() - k.k) / 3600, rvkRule('kasse_max_h')) * rvkRule('kasse_h'))) : 0;          // what lies in the till of a Revier right now
const rvkGuards = r => r && r.sv && r.sv.o ? clamp(r.sv.st || 1, 1, 3) : 3;          // so many come after you there: a clan's Revier by its level, a gang's as ever
const RVK_RANGE = [150, 400, 1e7];
/* do I see him on the maps? My clan always, the others only as far as my radar reaches; a jammer on his car brings that down to the bare eye */
/* in a Revier where I am the boss I see everybody who is in it too, as long as I am there myself: no radar needed. A jammer still hides him beyond the short range. */
function rvkHome(p) { const r = revAt(PL.x, PL.y); return !!(r && r.sv && RVK.st && r.sv.o === RVK.st.ich && revAt(p.x, p.y) === r); }
/* he is at work in a Revier of my clan and still in it, or its Ticker are on him: they are my eyes, wherever I am myself */
function rvkWatch(p) { if (!p.h || !G.rvk) return false; const e = ECKEN.find(x => x.id === p.h); return !!(e && e.sv && e.sv.o && rvkMate(e.sv.o) && !rvkMate(p.n)); }
/* what I send along about myself: the Revier whose owner may see me right now. After a hit there as long as I stay in it; and while its Ticker have me in view, wherever that is. A jammer: only when a Ticker is right behind me. */
/* what happens to somebody who shuts the page or loses his line in the middle of it: 2 = his stake in a race stays with the other one and
   a hit he ran from counts as caught, 1 = only the stake, 0 = nothing */
const RVK_QUIT = 2;
/* in a race, with a clan's Ticker on my tail, or fresh from a hit and still in that Revier: no slipping away into the end of the night */
function rvkHot() {
  if (!G.rvk || !G.live) return false; if (duelOn()) return true;
  const C = G.rev && G.rev.chase; if (C && C.rid) { const e = ECKEN.find(x => x.id === C.rid); if (e && e.sv && e.sv.o) return true; }
  const L = RVK.last; if (L && performance.now() - L.t < 90000) { const r = revAt(PL.x, PL.y); if (r && r.id === L.id && r.sv && r.sv.o) return true; }
  return false;
}
function rvkHunt() {
  if (!G.rvk || !G.live) return 0; const C = G.rev && G.rev.chase, see = GAR.stoer ? 60 : 140, L = RVK.last;
  if (C && C.rid) { const e = ECKEN.find(x => x.id === C.rid); if (e && e.sv && e.sv.o && C.cars.some(c => c.on && !c.leave && hyp(c.x - PL.x, c.y - PL.y) < see)) return e.id; }
  if (L && !GAR.stoer && performance.now() - L.t < 240000) { const r = revAt(PL.x, PL.y); if (r && r.id === L.id && r.sv && r.sv.o) return r.id; }
  return 0;
}
/* the line under the clock while somebody is at it in one of our Reviere: who, where, how far, and how many Ticker are on him */
function rvkWatchTick() {
  const now = performance.now(); if (now < (RVK.wT || 0)) return; RVK.wT = now + 400; const el = $('rvk-alarm'); let w = null;
  { const T = RVK.onT || (RVK.onT = {}); for (const p of NET.peers.values()) if (p.n) T[p.n] = now; }          // a short drop of the line is no new arrival
  if (G.rvk && G.live && G.mode === 'play') for (const p of NET.peers.values()) if (p.g && p.g.visible && rvkWatch(p)) { w = p; break; }
  if (!w) { if (!el.hidden) el.hidden = true; return; }
  const e = ECKEN.find(x => x.id === w.h), n = (w.ct || []).filter(t => t[3] === 2).length;
  el.textContent = 'Alarm · ' + w.n + ' ' + e.in + ' · ' + m10(hyp(w.x - PL.x, w.y - PL.y)) + (n ? ' · ' + (n === 1 ? 'ein Ticker' : n + ' Ticker') + ' an ihm dran' : ''); el.hidden = false;
}
function rvkSees(p) { if (!G.rvk || rvkMate(p.n) || rvkWatch(p)) return true; const d = hyp(p.x - PL.x, p.y - PL.y); return d <= RVK_RANGE[0] || (!p.j && (d <= RVK_RANGE[clamp(GAR.ortung | 0, 0, 2)] || rvkHome(p))); }
function rvkWhen(sec) {
  const d = new Date((sec - RVK.dt) * 1000), n = new Date(), days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
  return (days === 0 ? 'heute ' : days === 1 ? 'morgen ' : d.toLocaleDateString('de-DE', { weekday: 'long' }) + ' ') + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
}
function rvkCall(fn, a) { return cloudCall(fn, Object.assign({ p_name: CL.name, p_pin: CL.pin }, a)); }
function rvkSet(st) { if (!st.log) st.log = []; if (!st.clans) st.clans = []; RVK.st = st; RVK.dt = st.now - Date.now() / 1000; }
/* another player as a crew: the name and the colour are his clan's, the car is his own, the lines are the same for everybody */
function rvkCrew(s) {
  const k = 'f' + s.farbe, nm = s.name, c = rvkClan(s.clan), cn = c ? c.name : rvkGen(nm) + ' Leute', old = CREWS[k];
  CREWS[k] = Object.assign(old && old.who === nm ? old : {}, { who: nm, n: cn, kurz: cn, gen: 'von ' + cn, boss: nm, ch: '', col: RVK_COL[c ? c.farbe : 7] || RVK_COL[0], car: CARS[s.car] && !CARS[s.car].rent ? s.car : 'taxi', rank: 0, pl: false,
    cry: ['Schöne Grüße von ' + nm + '!', 'Das ist unser Revier!', 'Finger weg!', cn + ' lässt grüßen!'],
    warn: 'Ich seh genau, was du {in} treibst. Lass es.', run: 'Das Revier gehört ' + cn + '. Und du gehörst nicht dazu.', abz: 'Schöne Grüße von ' + nm + '. Kofferraum auf.',
    siege: 'Leute von ' + cn + ' stehen in eurem Revier und winken die Kunden weiter.', lost: '{r} war mein Revier. Das hole ich mir wieder.', atk: '{r} gehört bald uns. Komm doch vorbei.', out: [] });
}
/* the server's state becomes what the territory code works with: who holds which Revier and how firmly */
function rvkApply(st) {
  if (!st || !st.ecken || !P || !P.rvk) return; rvkSet(st);
  const me = st.ich, m = {}; for (const k of st.ecken) m[k.e] = k; for (const s of st.spieler) if (s.name !== me) rvkCrew(s);
  P.rvo = {}; P.rvh = {}; P.rvw = {};
  for (const e of ECKEN) {
    const k = e.sv = m[e.id] || { e: e.id, o: null, h: 100 }, o = k.o ? rvkWho(k.o) : null; e.crew0 = ECK_CREW[e.v];
    if (k.o && rvkMate(k.o)) { e.crew = e.crew0; P.rvo[e.id] = 1; if (k.w) P.rvw[e.id] = 1; }          // my clan's: it counts as mine, whoever is the boss
    else { e.crew = o && o.name !== me ? 'f' + o.farbe : e.crew0; P.rvh[e.id] = k.h; }
  }
  if (typeof BIG !== 'undefined') BIG.dirty = true;
}
/* may you weaken this Revier right now? Not while it is protected or already wobbling, no other clan's in your first night, and not with your hands full */
/* a newcomer starts on the gangs, as long as they hold enough for that */
const rvkPup = me => me.naechte < rvkRule('welpen') && ECKEN.filter(e => !(e.sv && e.sv.o)).length >= rvkRule('welpen_banden');
function rvkCan(e) {
  const k = e.sv; if (!k) return true; if (k.w || (k.s && k.s > rvkNow())) return false;
  const me = rvkMe(); if (!me) return false; if (k.o && rvkPup(me)) return false;
  return true;          // a boss who holds as many as he may still helps his clan: the server leaves the last blow to somebody with room
}
function rvkWhy(e) {
  const k = e.sv || {}, me = rvkMe(), w = rvkRule('welpen');
  return k.w ? 'wackelt' + (rvkMate(k.a) ? ', fällt ' + rvkWhen(k.w + rvkRule('fall_h') * 3600) : '') : k.s && k.s > rvkNow() ? 'geschützt bis ' + rvkWhen(k.s) : k.o && me && rvkPup(me) ? 'für dich ab deiner ' + (w + 1) + '. Nacht' : '';
}
const rvkTag = e => CREWS[e.crew].kurz + (e.sv && e.sv.o ? ' · ' + e.sv.o : '') + ' · ' + (rvkWhy(e) || revHold(e) + ' %');
const rvkMineTxt = e => { const k = e.sv || {}; return (k.o === (RVK.st && RVK.st.ich) ? 'Du bist Boss' : 'Boss: ' + k.o) + (k.w ? ' · wackelt!' : k.h < 100 ? ' · ' + k.h + ' %' : ''); };
/* one runner of the owner stands in every Revier you could take */
function rvkRunners() {
  if (!G.rev || !G.live || !G.rvk) return;
  ECKEN.forEach((e, i) => {
    const want = !revMine(e) && rvkCan(e) ? e.crew : ''; if (e.shown === want) return;
    for (const f of G.rev.runners.filter(x => x.r === e)) { if (!f.gone) { rmMarker(f.mk); revFigOff(f.fig); } G.rev.runners.splice(G.rev.runners.indexOf(f), 1); }
    e.shown = want; if (!want) return;
    const pool = e.sv && e.sv.o ? GENERIC : (REV4.find(r => r.crew === e.crew0) || {}).runs || GENERIC; e.runs = [pool[i % pool.length]]; revRunner(e, null, 0);
  });
  rvkPosts();
}
/* every Revier a player holds shows a pillar of light in the colour of his clan, one ring per security level, so everybody sees how well it is guarded.
   Where I am the boss the pillar is my post: drive in to empty the till or to add a guard */
const RVK_PM = {};
function rvkPostMat(col) { return RVK_PM[col] || (RVK_PM[col] = [new THREE.MeshBasicMaterial({ color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .9 }), new THREE.MeshBasicMaterial({ color: col, map: TEX.beam, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .38 })]); }
function rvkPostOff(id) { const o = RVK.posts[id]; if (!o) return; if (o.mk) rmMarker(o.mk); if (o.g) scene.remove(o.g); delete RVK.posts[id]; }
function rvkPosts() {
  if (!G.rvk || !G.live || !RVK.st) { for (const id in RVK.posts) rvkPostOff(id); return; }
  const me = RVK.st.ich;
  for (const e of ECKEN) {
    const k = e.sv || {}, o = k.o ? rvkWho(k.o) : null, c = o && rvkClan(o.clan), col = !o ? 0 : rvkMate(o.name) ? HOME_COL : RVK_COL[c ? c.farbe : 7] || RVK_COL[0], lv = clamp(k.st || 1, 1, 3), boss = !!o && k.o === me, key = o ? (boss ? 'b' : 'x') + col + ':' + lv : '';
    let p = RVK.posts[e.id]; if (p && (p.key !== key || (p.mk && !MK.includes(p.mk)))) { rvkPostOff(e.id); p = null; }
    if (p || !key) continue;
    const s = e.post || (e.post = spotNear(e.x, e.y)), M = rvkPostMat(col), R = 5.2; p = RVK.posts[e.id] = { key };
    let g; if (boss) { p.mk = mkMarker('posten', s, e, R); g = p.mk.g; if (hyp(s.x - PL.x, s.y - PL.y) <= R + 1) p.mk.cool = true; }          // the night begins right here: it opens with the action key, not by itself
    else { g = p.g = new THREE.Group(); const beam = new THREE.Mesh(BEAM_GEO, M[1]); beam.scale.set(R * .3, 1, R * .3); beam.renderOrder = 5; g.add(beam); g.position.set(s.x, .3, -s.y); scene.add(g); g.visible = !duelOn(); }
    for (let i = 0; i < lv; i++) { const ring = new THREE.Mesh(RING_GEO, M[0]); ring.scale.set(R * (boss ? .62 : .5), 1, R * (boss ? .62 : .5)); ring.position.y = 2.6 + i * 2.4; ring.renderOrder = 5; g.add(ring); }
  }
}
/* my post: the till and the Ticker. More of them, faster ones, smarter ones: three rows, each bought on its own */
const RVK_TP = ['normal', 'schnell', 'sehr schnell'], RVK_KP = ['fahren hinterher', 'schneiden den Weg ab', 'kreisen dich ein'];
function rvkPost(e) {
  const k = e.sv || {}, lv = clamp(k.st || 1, 1, 3), tp = clamp(k.tp | 0, 0, 2), kp = clamp(k.kp | 0, 0, 2), ka = rvkKasse(k), full = ka >= rvkRule('kasse_max_h') * rvkRule('kasse_h');
  const re = () => { if (!DLG && G.mode === 'play' && e.sv && RVK.st && e.sv.o === RVK.st.ich) rvkPost(e); };
  const call = async (fn, done, art) => { const r = await rvkCall(fn, art ? { p_ecke: e.id, p_art: art } : { p_ecke: e.id }); if (!G.rvk) return; if (r.err) { toast(RVK_ERR[r.err] || CLERR[r.err] || 'Das hat nicht geklappt.', 'bad'); RVK.t = 0; return; } rvkApply(r); rvkRunners(); done(r); saveGame(); };
  const buy = (label, max, cur, pr, what, fn, art, said) => ({ label: cur < max ? label : label + ': voll ausgebaut', sub: cur < max ? eur0(pr) + ' · ' + what + (G.money < pr ? ' · dafür fehlt dir Geld' : '') : what, dis: cur >= max || G.money < pr, fn: () => call(fn, () => { G.money -= pr; toast(e.n + ': ' + said, 'good'); sfx('good'); re(); }, art) });
  dialog({ kind: 'lager', tag: 'Dein Posten', title: e.n,
    text: 'Du bist hier Boss. Das Revier wirft ' + eur0(rvkRule('kasse_h')) + ' pro Stunde ab, mehr als ' + eur0(rvkRule('kasse_max_h') * rvkRule('kasse_h')) + ' passen nicht in die Kasse.',
    meta: (lv === 1 ? 'Ein Ticker hängt' : lv + ' Ticker hängen') + ' sich an jeden, der hier abzieht · Tempo: ' + RVK_TP[tp] + ' · Köpfchen: ' + RVK_KP[kp],
    warn: k.w ? ['Wackelt!', 'Verteidige es an der roten Säule, sonst fällt es ' + rvkWhen(k.w + rvkRule('fall_h') * 3600) + '.'] : null,
    opts: [
      { label: 'Kasse abholen', sub: ka > 0 ? '+' + eur0(ka) + (full ? ' · voll, mehr passt nicht rein' : '') : 'Noch leer. Komm später wieder', dis: ka < 1, fn: () => call('ck_kasse', r => { const v = Math.max(0, Math.round(+r.eur || 0)); if (v) { G.money += v; G.stats.karEur += v; toast('+' + eur0(v) + ' aus der Kasse ' + e.in + '.', 'good'); sfx('good'); } re(); }) },
      buy('Noch ein Ticker', 3, lv, lv < 3 ? rvkRule('stufe' + (lv + 1) + '_eur') : 0, lv < 3 ? (lv + 1) + ' statt ' + lv + ' jagen den Angreifer' : 'Drei Ticker, mehr geht nicht', 'ck_ausbau', '', (lv + 1) + ' Ticker. Wer hier abzieht, hat sie am Heck.'),
      buy('Schnellere Ticker', 2, tp, tp < 2 ? rvkRule('tempo' + (tp + 1) + '_eur') : 0, tp < 2 ? 'Stufe ' + (tp + 1) + ' von 2 · bleiben auch an schnellen Autos dran' : 'Sehr schnell, mehr geht nicht', 'ck_ticker', 'tempo', 'Deine Ticker sind jetzt ' + RVK_TP[Math.min(2, tp + 1)] + '.'),
      buy('Schlauere Ticker', 2, kp, kp < 2 ? rvkRule('kopf' + (kp + 1) + '_eur') : 0, kp < 2 ? 'Stufe ' + (kp + 1) + ' von 2 · ' + (kp ? 'kommen von mehreren Seiten und bleiben länger dran' : 'einer schneidet den Weg ab, statt hinterherzufahren') : 'Kreisen den Angreifer ein, mehr geht nicht', 'ck_ticker', 'kopf', 'Deine Ticker ' + RVK_KP[Math.min(2, kp + 1)] + '.'),
      { label: 'Weiter', esc: 1, fn: () => { } }] });
}
/* the Ticker of a Revier a player has built up. Faster: never quite as fast as the attacker's car flat out, so a clean line still gets away.
   Smarter: every second one drives to where the attacker is heading instead of following, and they hold on longer. A gang's cars stay as they were. */
function rvkTicker(C) {
  const e = ECKEN.find(x => x.id === C.rid), k = (e && e.sv && e.sv.o && e.sv) || {}, tp = clamp(k.tp | 0, 0, 2), kp = clamp(k.kp | 0, 0, 2), top = (G.cs && G.cs.vmax) || 27;
  C.t += kp * 15; C.lose = 130 + kp * 25; C.loseT = 7 + kp * 1.5;
  C.cars.forEach((c, i) => { c.vmax = Math.max(25, Math.min(25 * (1 + .12 * tp), top * (.9 + .035 * tp))); c.acc = 10.5 * (1 + .1 * tp); c.lead = kp && (kp > 1 ? i > 0 : i === 1) ? 1.2 + kp * (i === 2 ? 1.6 : 1) : 0; c.quick = kp; });
}
/* a delivery or a robbed runner: shown at once, the server has the last word. Whoever of the other clan is out right now hears of it */
function rvkHit(r, d) {
  if (!rvkCan(r)) { if (!RVK.told[r.id]) { RVK.told[r.id] = 1; toast(r.n + ' (' + CREWS[r.crew].kurz + '): ' + rvkWhy(r) + '. Hier ist gerade nichts zu holen.'); } return; }
  P.rvh[r.id] = Math.max(1, revHold(r) - d);
  const last = RVK.q[RVK.q.length - 1]; if (last && last.r === r && last.d + d <= 8) last.d += d; else RVK.q.push({ r, d });
  const n = RVK.hits[r.id] = (RVK.hits[r.id] || 0) + 1, own = r.sv && r.sv.o, ka = rvkKasse(r.sv);
  if (own && n === 1) toast(r.n + ' gehört ' + own + '. ' + (rvkGuards(r) === 1 ? 'Ein Ticker passt auf' : rvkGuards(r) + ' Ticker passen auf') + ((r.sv.tp | 0) || (r.sv.kp | 0) ? ' (' + [(r.sv.tp | 0) ? RVK_TP[clamp(r.sv.tp | 0, 0, 2)] : '', (r.sv.kp | 0) ? RVK_KP[clamp(r.sv.kp | 0, 0, 2)] : ''].filter(Boolean).join(', ') + ')' : '') + (ka >= 20 ? ', in der Kasse liegen ' + eur0(ka) + '. Bringst du es zum Wackeln, gehört dir die Hälfte.' : '.'));
  else toast(r.n + ': ' + CREWS[r.crew].kurz + ' nur noch bei ' + P.rvh[r.id] + ' %.', 'good');
  if (own && d > 0) { const now = performance.now(); RVK.last = { id: r.id, t: now }; if (RVK_QUIT > 1 && (!P.heiss || P.heiss.id !== r.id)) { P.heiss = { id: r.id, t: Date.now() }; rvkSave(); } if (NET.sb && now > (RVK.hitT[r.id] || 0)) { RVK.hitT[r.id] = now + 6000; netSend({ t: 'e', k: 'hit', e: r.id }); } }          // the alarm goes off at once, jammer or not
}
/* somebody who is out right now is at work in a Revier of my clan */
function rvkLive(p, id) {
  const e = ECKEN.find(x => x.id === id), now = performance.now(); if (!e || !G.rvk || !G.live || !e.sv || !e.sv.o || !rvkMate(e.sv.o) || rvkMate(p.n)) return;
  RVK.t = Math.min(RVK.t, 3);          // ask the server soon how much is left
  if (now < (RVK.liveT[id] || 0)) return; RVK.liveT[id] = now + 45000;
  sms(p.n, 'Bin gerade ' + e.in + '. Läuft gut für mich. Komm doch vorbei.', 'bad'); toast('ALARM: ' + p.n + ' zieht gerade ' + e.in + ' ab! Auf der Karte siehst du ihn und deine Ticker. Ramm ihn dort, dann erholt sich das Revier.', 'bad'); pop('ALARM', 'minus'); sfx('heat'); setTimeout(() => sfx('heat'), 450); rumble(.8, .8, 400); RVK.wT = 0;
}
async function rvkSend() {
  const it = RVK.q.shift(), r = it.r; RVK.busy = true; RVK.sendT = 2.4;
  const res = await rvkCall('ck_treffer', { p_ecke: r.id, p_d: it.d }); RVK.busy = false;
  if (!G.rvk) return;
  if (res.err === 'netz' || res.err === 'zu_schnell') { RVK.q.unshift(it); RVK.sendT = res.err === 'netz' ? 8 : 3; return; }
  if (res.err) { RVK.t = 0; return; }                              // refused (protected meanwhile, already wobbling): the next state says why
  rvkApply(res); rvkRunners(); if (!G.live) return;
  if (res.art === 'nimmt') { const v = 100, mate = res.erbe && res.erbe !== res.ich ? res.erbe : ''; G.money += v; G.stats.karEur += v; G.stats.took++; banner('Revier übernommen', r.n, '+' + eur0(v) + ' · ' + (mate ? 'Du hältst schon ' + rvkRule('boss_max') + ', Boss ist hier jetzt ' + mate + ' aus deinem Clan. ' : 'Du bist hier jetzt Boss. ') + rvkRule('schutz_h') + ' Stunden lang kann es euch niemand nehmen', 'kiez'); sfx('good'); if (G.rev.chase && G.rev.chase.rid === r.id) abzEnd(false); saveGame(); }
  else if (res.art === 'wackelt') { const k = r.sv, b = Math.max(0, Math.round(+res.beute || 0)); if (b) { G.money += b; G.stats.karEur += b; } banner('Revier wackelt', r.n, (b ? '+' + eur0(b) + ' aus der Kasse. ' : '') + (k.o || 'Der Boss') + ' und sein Clan haben bis ' + rvkWhen(k.w + rvkRule('fall_h') * 3600) + ' Zeit, es zu verteidigen. Sonst bist du dort Boss.', 'kiez'); sfx('good'); if (G.rev.chase && G.rev.chase.rid === r.id) abzEnd(false); }
  else if (res.art === 'eine_reicht') toast(r.n + ' ist sturmreif. Aber bei diesem Clan wackelt schon ein Revier, und mehr als eins auf einmal geht nicht.');
  else if (res.art === 'voll') toast(r.n + ' ist sturmreif. Aber ' + (res.clan_voll ? 'euer Clan hält schon ' + rvkRule('clan_rev_max') + ' Reviere, mehr geht nicht.' : 'in deinem Clan hat gerade niemand mehr Platz für ein Revier.') + ' Gebt erst eins ab.');
}
/* whatever is still waiting when the night ends goes out one by one */
async function rvkFlush() { const q = RVK.q.splice(0); for (const it of q) { await rvkCall('ck_treffer', { p_ecke: it.r.id, p_d: it.d }); await new Promise(f => setTimeout(f, 2300)); } }
async function rvkPoll() {
  RVK.busy = true; RVK.t = 25; const r = await rvkCall('ck_stand', { p_seit: RVK.log }); RVK.busy = false;
  if (r.err || !G.rvk) return; if (r.gast) { toast('Du bist nicht mehr im Clan.', 'bad'); toTitle(); return; }
  rvkApply(r); rvkRunners(); rvkFeed(r.log);
}
function rvkTick(dt) {
  if (!P || !P.rvk || !G.live) return; RVK.sendT -= dt; RVK.t -= dt;
  if (P.heiss && Date.now() - P.heiss.t > 5000 && !rvkHot()) { delete P.heiss; rvkSave(); }          // got away properly
  if (!RVK.busy) { if (RVK.q.length) { if (RVK.sendT <= 0) rvkSend(); } else if (RVK.t <= 0) rvkPoll(); }
  if (G.t > 10 && !G.rev.atk && !G.rev.chase && !G.race && !G.heist && !DLG) for (const e of ECKEN) if (P.rvw[e.id] && (RVK.snooze[e.id] || 0) < G.t) { rvkAlarm(e); break; }
}
/* a Revier of your clan wobbles: the red pillar. Be there in time and it stands again */
function rvkAlarm(r) {
  const R = G.rev, at = rvkWho(r.sv.a), id = at ? 'f' + at.farbe : r.crew0, cr = CREWS[id]; let s = null;
  for (let i = 0; i < 30 && !s; i++) { const q = spotNear(rnd(r.bb[0] + 40, r.bb[2] - 40), rnd(r.bb[1] + 40, r.bb[3] - 40)); if (revAt(q.x, q.y) === r && hyp(q.x - PL.x, q.y - PL.y) > 120 && !MK.some(m => hyp(m.x - q.x, m.y - q.y) < 40)) s = q; }
  if (!s) { RVK.snooze[r.id] = G.t + 30; return; }
  const T = clamp(55 + hyp(s.x - PL.x, s.y - PL.y) / 8.5, 90, 210);
  R.atk = { r, crew: id, t: T, T, name: 'Angriff: ' + r.n, rvk: true }; R.atk.mk = mkMarker('fight', s, R.atk, 6.2);
  sms(cr.boss, cr.atk.replace('{r}', r.n), 'bad'); sfx('heat'); if (!G.gpsPick && !G.gpsMode) { G.gpsPick = R.atk.mk; G.routeT = 0; }
  toast(r.n + ' wackelt! Fahr zur roten Säule, dann steht das Revier wieder. Sonst fällt es ' + rvkWhen(r.sv.w + rvkRule('fall_h') * 3600) + ' an ' + cr.boss + '.', 'bad');
}
function rvkFight(A) {
  const cr = CREWS[A.crew], r = A.r;
  dialog({ kind: 'gang', tag: 'Angriff auf euer Revier', title: r.n, text: cr.siege, warn: ['Rechtzeitig da!', 'Vertreib sie, dann steht ' + r.n + ' wieder bei ' + rvkRule('halten') + ' %. Einer hängt sich an dich dran.'], gold: true, meta: cr.boss + ' hat das Revier zum Wackeln gebracht',
    opts: [{ label: 'Vertreiben', sub: 'Hupen, Gas, durch', fn: () => {
      revAtkOff(); G.stats.def++; abzStart(A.crew, r.id, 1, 32);
      rvkCall('ck_halten', { p_ecke: r.id }).then(res => { if (res.err) { toast(res.err === 'zu_spaet' ? r.n + ' war schon gefallen oder verteidigt.' : RVK_ERR[res.err] || 'Das hat nicht geklappt.', 'bad'); RVK.t = 0; return; } rvkApply(res); rvkRunners(); toast(r.n + ' gehalten. Das Revier steht wieder bei ' + rvkRule('halten') + ' %.', 'good'); sfx('good'); });
    } }, { label: 'Noch nicht', esc: 1, fn: () => { } }] });
}
/* what the others did since you last looked, as messages on the phone: only what concerns your clan */
function rvkFeed(log) {
  if (!RVK.st || !log) return; const me = RVK.st.ich, my = rvkMyClan(), E = id => ECKEN.find(x => x.id === id) || { n: id || '', in: 'dort' };
  for (const l of log) {
    if (l.id <= RVK.log) continue; RVK.log = l.id; if (RVK.p) RVK.p.rvkLog = l.id; const e = E(l.ecke), n = e.n, mine = l.wer === me, us = rvkMate(l.wer), them = !!l.ziel && rvkMate(l.ziel);
    if (l.art === 'nimmt') { if (us && !mine) sms(l.wer, n + ' gehört jetzt uns. Ich bin dort Boss.', 'good'); }
    else if (l.art === 'wackelt') { if (them) sms(l.wer, n + ' wackelt. Ihr habt 24 Stunden.' + (l.wert > 0 ? ' Die ' + eur0(l.wert) + ' aus eurer Kasse habe ich schon.' : ''), 'bad'); else if (us && !mine) sms(l.wer, n + ' wackelt. ' + l.ziel + ' hat 24 Stunden.', 'good'); }
    else if (l.art === 'faellt') { if (them) sms(l.wer, n + ' gehört jetzt uns. Von euch war keiner da.', 'bad'); else if (mine) banner('Revier gefallen', n, 'Niemand hat verteidigt. Du bist dort jetzt Boss.', 'kiez'); else if (us) sms(l.wer, n + ' ist gefallen. Ich bin dort jetzt Boss.', 'good'); }
    else if (l.art === 'haelt') { if (them) sms(l.wer, n + ' bleibt bei uns. Netter Versuch.', 'bad'); else if (us && !mine) sms(l.wer, n + ' verteidigt. ' + l.ziel + ' geht leer aus.', 'good'); }
    else if (l.art === 'erwischt') { if (them) sms('Eure Leute', 'Wir haben ' + l.wer + ' ' + e.in + ' erwischt. Das Revier steht wieder fester.', 'good'); }
    else if (l.art === 'krone') { if (my && my.name === l.wer) banner('Clan der Woche', l.wer, l.wert + ' Punkte. Die Krone gehört euch.', 'rank'); else sms('Kiezfunk', l.wer + ' ist Clan der Woche, ' + l.wert + ' Punkte.'); }
    else if (l.art === 'clan_bei') { if (us && !mine) sms(l.wer, 'Bin jetzt bei ' + l.ziel + ' dabei.', 'good'); }
    else if (l.art === 'clan_neu') { if (!mine) sms('Kiezfunk', 'Neuer Clan in der Stadt: ' + l.ziel + ', gegründet von ' + l.wer + '.'); }
    else if (l.art === 'clan_raus') { if (!mine && my && my.name === l.ziel) sms(l.wer, 'Ich bin raus aus dem Clan.'); }
    else if (l.art === 'ausbau') { if (us && !mine) sms(l.wer, n + ' hat jetzt Sicherheit Stufe ' + l.wert + '.', 'good'); }
    else if (l.art === 'verfall') { if (us) sms('Kiezfunk', (mine ? 'Du warst' : l.wer + ' war') + ' zu lange weg: ' + n + ' gehört wieder der Bande.'); }
  }
}
/* ---------- the online save game ---------- */
function rvkCar(p) { const g = p && p.g, ok = k => !!CARS[k] && !CARS[k].rent && !!g.owned[k]; return g && ok(g.cur) ? g.cur : (g && Object.keys(g.owned).find(ok)) || 'taxi'; }
/* moving in: one car with everything on it and at most 1,500 € come along from the career, which itself loses nothing */
function rvkProfile(src) {
  const q = newProfile(), c = rvkCar(src), g = src && src.g;
  Object.assign(q, { tut: 2, money: clamp(Math.round((src && src.money) || 0), 150, 1500), mate: 2, kit: 1, depotSeen: true, rvk: 1, rvkLog: 0 }); q.seen = { kalle: 1 }; if (src && src.seen) for (const k in TIPS) if (src.seen['t' + k]) q.seen['t' + k] = 1;          // what the career has explained already is not explained again
  q.g.owned[c] = true; q.g.cur = c; if (g && g.owned[c]) for (const k of ['lv', 'paint', 'paints', 'neon']) if (g[k] && g[k][c] != null) q.g[k][c] = JSON.parse(JSON.stringify(g[k][c]));
  return fixProfile(q);
}
function rvkSave() {
  const q = RVK.p; if (!q) return; q.at = Date.now(); q.car = q.g.cur; try { localStorage.setItem(rvkKey(), JSON.stringify(q)); } catch (e) { }
  clearTimeout(RVK.saveT); RVK.saveT = setTimeout(rvkPush, RVK.nacht ? 60 : 4000);
}
async function rvkPush(p) {          // p: a save to send although the night is already over (leaving for the menu)
  const q = p && p.g ? p : RVK.p; if (RVK.pushing) { RVK.again = p && p.g ? p : RVK.again || true; return; } if (!q) return;
  RVK.pushing = true; const n = RVK.nacht; RVK.nacht = false; const r = await rvkCall('ck_sichern', { p_profil: JSON.parse(JSON.stringify(q)), p_nacht: n }); RVK.pushing = false;
  if (r.err === 'netz' && n) RVK.nacht = true; if (RVK.again) { const a = RVK.again; RVK.again = false; if (a === true) rvkSave(); else rvkPush(a); }
}
function rvkOff() { if (NET.sb) netLeave(); if (RVK.p) { clearTimeout(RVK.saveT); rvkPush(RVK.p); } G.rvk = false; for (const id in RVK.posts) rvkPostOff(id); REVIERE = REV4; RVK.q.length = 0; RVK.p = null; if (typeof BIG !== 'undefined') BIG.dirty = true; }
async function rvkPlay() {
  if (RVK.starting) return; RVK.starting = true; rvkMsg('');
  const again = G.rvk && RVK.p && RVK.p === P, r = again ? { profil: P } : await rvkCall('ck_laden', {}), st = r.err ? r : await rvkCall('ck_stand', { p_seit: 0 }); RVK.starting = false;
  if (st.err || st.gast) { if (again) toTitle(); if (st.err) rvkMsg(st.err); else { rvkSet(st); if (again) rvkMenu(); else rvkPanel(); } return; }
  let q = r.profil, loc = null; if (!again) try { loc = JSON.parse(localStorage.getItem(rvkKey()) || 'null'); } catch (e) { }
  if (loc && loc.g && loc.rvk && (!q || !q.g || (loc.at || 0) > (q.at || 0))) q = loc;
  const fresh = !q || !q.g; if (fresh) q = rvkProfile(P);
  const out = { bet: !again && RVK_QUIT ? clamp(q.pfand | 0, 0, 1000) : 0, hot: !again && RVK_QUIT > 1 && q.heiss && Date.now() - q.heiss.t < 6 * 3600e3 ? String(q.heiss.id) : '' }; delete q.pfand; delete q.heiss;          // last time he shut the page in the middle of a race or of a hit
  if (out.bet) q.money = Math.max(0, (q.money || 0) - out.bet);
  q.rvk = 1; fixProfile(q); G.admin = false; G.rek = false; P = q; GAR = P.g; RVK.p = q; G.rvk = true; REVIERE = ECKEN;
  RVK.q.length = 0; RVK.snooze = {}; RVK.told = {}; RVK.hitT = {}; RVK.liveT = {}; RVK.hits = {}; RVK.t = 25; RVK.sendT = 0; RVK.busy = false; RVK.log = q.rvkLog || 0;
  rvkApply(st); $('rvk').hidden = true; startShift(false); G.rvk = true; G.otT = 0; G.otSaid = 0; netSbJoin(RVK.code);
  if (out.bet || out.hot) { const e = ECKEN.find(x => x.id === out.hot); setTimeout(() => { if (!G.rvk) return; toast('Du bist letztes Mal mittendrin ausgestiegen. ' + (out.bet ? 'Dein Renneinsatz von ' + eur0(out.bet) + ' ist weg. ' : '') + (e ? 'Beim Abziehen ' + e.in + ' giltst du als erwischt.' : ''), 'bad'); if (e) rvkCall('ck_erwischt', { p_ecke: e.id }).then(() => { RVK.t = 0; }); if (out.bet) saveGame(false); }, 5000); }
  const news = st.log.filter(l => l.id > RVK.log).slice(-5), last = st.log.length ? st.log[st.log.length - 1].id : RVK.log; RVK.log = Math.max(RVK.log, last - news.length);
  if (news.length) setTimeout(() => { if (G.rvk && G.live) { RVK.log = Math.min(RVK.log, news[0].id - 1); rvkFeed(news); RVK.log = Math.max(RVK.log, last); q.rvkLog = RVK.log; } }, 6000); else q.rvkLog = RVK.log = Math.max(RVK.log, last);
  const me = rvkMe(), c = rvkMyClan(), w = rvkRule('welpen'), n = ECKEN.filter(revMine).length;
  toast((c ? c.name : 'Dein Clan') + ' hält ' + n + (n === 1 ? ' Revier' : ' Reviere') + '. ' + (me && me.naechte < w ? 'Heute Nacht holst du dir Reviere von den Banden: dort liefern und ihre Läufer abziehen. Ab der nächsten Nacht geht das auch bei anderen Clans.' : 'Liefer in fremden Revieren und zieh ihre Läufer ab.'), 'good');
  const ka = ECKEN.reduce((a, e) => a + (e.sv && e.sv.o === st.ich ? rvkKasse(e.sv) : 0), 0);
  if (ka >= 30) setTimeout(() => { if (G.rvk && G.live) toast('In deinen Kassen liegen ' + eur0(ka) + '. Abholen an der orangen Säule in deinem Revier.', 'good'); }, 9000);
  if (fresh) saveGame(false);
}
/* ---------- messages on the phone (web push): "Paul zieht gerade dein Revier ab", also when the game is closed ----------
   The service worker sw.js shows them; the server sends them (supabase-clankrieg.sql, Edge Function ck-push). Nothing of this shows
   until the server has been set up for it (ck_push_key answers with a key). On an iPhone it only works from the home screen. */
const PUSH = { key: undefined, on: false, busy: false, msg: '', sent: false };
const pushCan = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pushKeyBytes = k => { const t = atob(k.replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); return o; };
async function pushReg() { return (await navigator.serviceWorker.getRegistration('./')) || null; }
/* the phone's subscription at its delivery service, as the server stores it; asks for permission, so only ever from a tap */
async function pushSubscribe() {
  if ((await Notification.requestPermission()) !== 'granted') return null;
  const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options && sub.options.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== PUSH.key) { await sub.unsubscribe(); sub = null; }          // the server has new keys: start over
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKeyBytes(PUSH.key) });
  return sub.toJSON();
}
/* what the menu needs to know: is the server ready for it, and is this device subscribed already */
async function pushLoad() {
  if (PUSH.key === undefined) { const r = await cloudCall('ck_push_key', {}); if (r && !r.err) PUSH.key = r.key || null; }
  if (!PUSH.key || !pushCan()) return;
  try {
    const reg = await pushReg(), sub = reg && await reg.pushManager.getSubscription(); PUSH.on = !!sub && Notification.permission === 'granted';
    if (PUSH.on && !PUSH.sent && rvkAcc()) { PUSH.sent = true; rvkCall('ck_push_an', { p_abo: sub.toJSON() }); }          // once per visit: the address of a phone can change
  } catch (e) { }
}
async function pushOn() {
  if (PUSH.busy || !PUSH.key) return; PUSH.busy = true; PUSH.msg = '';
  try {
    const abo = await pushSubscribe();
    if (!abo) PUSH.msg = 'Ohne deine Erlaubnis kommen keine Nachrichten. Du kannst sie in den Einstellungen des Browsers für diese Seite wieder erlauben.';
    else { const r = await rvkCall('ck_push_an', { p_abo: abo }); if (r.err) PUSH.msg = 'Das Anmelden hat nicht geklappt. Versuch es gleich nochmal.'; else { PUSH.on = true; PUSH.sent = true; } }
  } catch (e) { PUSH.msg = 'Das hat auf diesem Gerät nicht geklappt.'; }
  PUSH.busy = false; if (!$('rvk').hidden) rvkPanel();
}
async function pushOff() {
  if (PUSH.busy) return; PUSH.busy = true; PUSH.msg = '';
  try { const reg = await pushReg(), sub = reg && await reg.pushManager.getSubscription(); await rvkCall('ck_push_aus', { p_endpoint: sub ? sub.endpoint : null }); if (sub) await sub.unsubscribe(); } catch (e) { }
  PUSH.on = false; PUSH.busy = false; if (!$('rvk').hidden) rvkPanel();
}
/* ---------- the menu: log in, found a clan or join one, your clan and the city ---------- */
function rvkMsg(e, ok) { const m = $('rvk-msg'); m.className = 'o-note' + (ok ? ' ok' : e ? ' bad' : ''); m.textContent = !e ? '' : ok ? e : RVK_ERR[e] || CLERR[e] || 'Das hat nicht geklappt (' + e + ').'; }
function rvkMenu(want) {
  $('rvk').hidden = false; RVK.view = false; RVK.sure = 0; RVK.fail = false; RVK.st = null; if (want) RVK.want = want; rvkMsg(''); rvkPanel();
  if (rvkAcc()) rvkLoad(); else if (RVK.want) rvkMsg('Zum Beitreten erst einloggen oder ein Konto anlegen. Danach geht es direkt zum Clan.', true);
}
async function rvkLoad() { const r = await rvkCall('ck_stand', { p_seit: 0 }); if (r.err) { RVK.st = null; RVK.fail = true; rvkMsg(r.err); } else { RVK.fail = false; rvkSet(r); RVK.view = true; } rvkPanel(); if (!r.err) pushLoad().then(() => { if (!$('rvk').hidden && PUSH.key) rvkPanel(); }); }
async function rvkFound(name) { const r = await rvkCall('ck_gruenden', { p_clan: name, p_car: rvkCar(P) }); if (r.err) { rvkMsg(r.err); return; } RVK.want = 0; rvkSet(r); rvkMsg(''); rvkPanel(); }
async function rvkJoin(id) {
  const r = await rvkCall('ck_beitreten', { p_clan: id, p_car: rvkCar(P) });
  if (r.err) { if (r.err === 'clan_voll' || r.err === 'clan_weg') { RVK.want = 0; await rvkLoad(); } rvkMsg(r.err); return; }
  RVK.want = 0; rvkSet(r); rvkMsg(''); rvkPanel();
}
/* the link that brings a friend straight into my clan: the share sheet on a phone, the clipboard elsewhere */
function rvkInvite(b) {
  const c = rvkMyClan(); if (!c) return; const link = location.origin + location.pathname + '?clan=' + c.id, txt = 'Komm in meinen Clan ' + c.name + ' bei Schneetreiben. Wir holen uns den Prenzlauer Berg:';
  const done = ok => { b.textContent = ok ? 'Link kopiert. Schick ihn deinen Leuten.' : link; };
  if (navigator.share && TCH.on) { navigator.share({ title: 'Schneetreiben', text: txt, url: link }).catch(() => { }); return; }
  try { navigator.clipboard.writeText(txt + ' ' + link).then(() => done(true), () => done(false)); } catch (e) { done(false); }
}
function rvkPanel() {
  const B = $('rvk-body'), sub = $('rvk-sub'); B.textContent = '';
  const add = (tag, cls, txt, par) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; (par || B).append(x); return x; };
  const btn = (txt, fn, cls, par) => { const b = add('button', cls, txt, par); b.type = 'button'; b.onclick = fn; return b; };
  const intro = 'Eine Stadt, 19 Reviere, Clans aus höchstens drei Leuten. Ihr holt euch Reviere: erst von den Banden, dann von den anderen Clans. Jeder spielt, wann er will.';
  if (!rvkAcc()) {
    sub.textContent = intro;
    add('p', 'o-note', cloudOn() ? 'Für den Clankrieg brauchst du ein Konto mit Name und PIN, damit der Server weiß, wem welches Revier gehört.' : 'Den Clankrieg gibt es in dieser Kopie des Spiels nicht.');
    if (cloudOn()) {          // log in or make an account right here: the settings hide this behind a tab
      const fm = add('div', 'o-save cl-form'), nm = add('input', '', null, fm), pn = add('input', '', null, fm);
      Object.assign(nm, { id: 'rvk-name', type: 'text', maxLength: 20, placeholder: 'Name', autocomplete: 'username', spellcheck: false, value: RVK.typed || '' }); nm.setAttribute('autocapitalize', 'off'); nm.setAttribute('aria-label', 'Name');
      Object.assign(pn, { id: 'rvk-pin', type: 'password', inputMode: 'numeric', maxLength: 8, placeholder: 'PIN (4 bis 8 Ziffern)', autocomplete: 'current-password' }); pn.setAttribute('aria-label', 'PIN');
      const go = async fresh => {
        if (RVK.logging) return; RVK.logging = true; RVK.typed = nm.value; const m = $('rvk-msg'); m.className = 'o-note'; m.textContent = fresh ? 'Lege Konto an …' : 'Logge ein …';
        $('cl-msg').textContent = ''; await cloudLogin(nm.value, pn.value, fresh); RVK.logging = false;
        if (rvkAcc()) rvkMenu(); else { m.className = 'o-note bad'; m.textContent = $('cl-msg').textContent || 'Das hat nicht geklappt. Versuch es gleich nochmal.'; }
      };
      btn('Einloggen', () => go(false), '', fm); btn('Neues Konto', () => go(true), '', fm);
      pn.onkeydown = ev => { if (ev.key === 'Enter') go(false); };
      add('p', 'o-note', 'Du hast schon ein Konto aus dem Spiel? Dann hier einloggen. Sonst Name und PIN ausdenken und „Neues Konto“ drücken.');
    }
    return;
  }
  const st = RVK.st; if (!st) { sub.textContent = intro; if (RVK.fail) btn('Nochmal versuchen', () => { RVK.fail = false; rvkMsg(''); rvkPanel(); rvkLoad(); }, 'rvk-wide'); else add('p', 'o-note', 'Lädt …'); return; }
  const me = st.ich, mine = rvkMyClan(), max = rvkRule('clan_max'), cnt = {}, pts = {}, mem = {}, own = {}, E = id => (ECKEN.find(x => x.id === id) || { n: id }).n;
  for (const k of st.ecken) if (k.o) { const s = rvkWho(k.o); (own[k.o] || (own[k.o] = [])).push(E(k.e)); if (s && s.clan != null) cnt[s.clan] = (cnt[s.clan] || 0) + 1; }
  for (const s of st.spieler) if (s.clan != null) { pts[s.clan] = (pts[s.clan] || 0) + s.punkte; (mem[s.clan] || (mem[s.clan] = [])).push(s); }
  const rank = st.clans.slice().sort((a, b) => (pts[b.id] || 0) - (pts[a.id] || 0) || (cnt[b.id] || 0) - (cnt[a.id] || 0));
  const crow = (c, pre) => {
    const row = add('div', 'rvk-row'), dot = add('i', '', null, row), t = add('div', '', null, row), n = cnt[c.id] || 0; dot.style.background = hex6(mine && c.id === mine.id ? HOME_COL : RVK_COL[c.farbe] || RVK_COL[0]);
    add('b', '', (pre || '') + c.name + (st.runde.pate === c.name ? ' · Clan der Woche' : ''), t);
    add('span', '', (mem[c.id] || []).map(s => s.name).join(', ') + ' · ' + n + (n === 1 ? ' Revier' : ' Reviere') + ' · ' + Math.round(pts[c.id] || 0) + ' Punkte', t); return row;
  };
  if (!mine) {
    sub.textContent = intro; const w = RVK.want ? rvkClan(RVK.want) : null;
    if (w) { add('div', 'lab', 'Du bist eingeladen'); btn(w.n >= max ? 'Voll' : 'Beitreten', () => rvkJoin(w.id), 'rvk-ok', crow(w)).disabled = w.n >= max; }
    add('div', 'lab', 'Clan gründen'); const f1 = add('div', 'rk-name'), i1 = add('input', '', null, f1); i1.maxLength = 14; i1.placeholder = 'Name, z. B. SGB'; i1.spellcheck = false; i1.setAttribute('aria-label', 'Name des Clans');
    const found = () => { const v = i1.value.trim(); if (v.length < 2) { rvkMsg('clan_name'); return; } rvkFound(v); }; btn('Gründen', found, '', f1); i1.onkeydown = ev => { if (ev.key === 'Enter') found(); };
    const rest = rank.filter(c => !w || c.id !== w.id); add('div', 'lab', 'Clan beitreten');
    if (!rest.length && !w) add('p', 'o-note', 'Noch gibt es keinen Clan. Gründe den ersten.');
    for (const c of rest) btn(c.n >= max ? 'Voll' : 'Beitreten', () => rvkJoin(c.id), '', crow(c)).disabled = c.n >= max;
    add('p', 'o-note', 'Ein neuer Clan beginnt ohne Revier. Online hast du einen eigenen Spielstand, deine Karriere bleibt, wie sie ist.');
    return;
  }
  const nR = cnt[mine.id] || 0;
  sub.textContent = mine.name + ' · ' + mine.n + ' von ' + max + ' Leuten · ' + nR + ' von ' + st.ecken.length + ' Revieren · Wertung bis Sonntag 20 Uhr';
  for (const s of mem[mine.id] || []) {
    const row = add('div', 'rvk-row'), dot = add('i', '', null, row), t = add('div', '', null, row), o = own[s.name] || []; dot.style.background = hex6(HOME_COL);
    add('b', '', s.name + (s.name === me ? ' (du)' : '') + (mine.chef === s.name ? ' · Gründer' : ''), t);
    add('span', '', (o.length ? 'Boss: ' + o.join(', ') : 'noch kein Revier') + ' · ' + Math.round(s.punkte) + ' Punkte', t);
    if (mine.chef === me && s.name !== me) btn(RVK.sure === s.name ? 'Wirklich?' : 'Rauswerfen', async () => { if (RVK.sure !== s.name) { RVK.sure = s.name; rvkPanel(); return; } const r = await rvkCall('ck_raus', { p_wen: s.name }); RVK.sure = 0; if (r.err) { rvkMsg(r.err); return; } rvkSet(r); rvkPanel(); }, '', row);
  }
  for (const k of st.ecken) if (k.w && k.o && rvkMate(k.o)) add('p', 'o-note bad', E(k.e) + ' wackelt: ' + k.a + ' greift an. Verteidigt es in eurer nächsten Nacht, spätestens ' + rvkWhen(k.w + rvkRule('fall_h') * 3600) + '.');
  for (const k of st.ecken) if (k.w && k.o && !rvkMate(k.o) && rvkMate(k.a)) add('p', 'o-note ok', E(k.e) + ' wackelt und fällt ' + rvkWhen(k.w + rvkRule('fall_h') * 3600) + ' an ' + (k.a === me ? 'dich' : k.a) + ', wenn ' + k.o + ' und sein Clan nicht verteidigen.');
  btn('Nacht starten', rvkPlay, 'rvk-go');
  const row = add('div', 'rk-btns');
  if (mine.n < max) btn('Freund in den Clan einladen', ev => rvkInvite(ev.target), '', row);
  btn(RVK.sure === 1 ? 'Wirklich? Deine Reviere bleiben beim Clan' : 'Clan verlassen', async () => {
    if (RVK.sure !== 1) { RVK.sure = 1; rvkPanel(); return; }
    const r = await rvkCall('ck_raus', { p_wen: null }); RVK.sure = 0; if (r.err) { rvkMsg(r.err); return; } rvkSet(r); rvkPanel();
  }, '', row);
  if (PUSH.key) {          // messages on the phone, once the server is ready for them
    if (pushCan()) {
      if (PUSH.on) btn('Handy-Nachrichten sind an · ausschalten', pushOff, 'rvk-wide');
      else if (Notification.permission === 'denied') add('p', 'o-note', 'Handy-Nachrichten sind für diese Seite im Browser gesperrt. Erlaub sie in den Einstellungen des Browsers, dann erscheint hier der Knopf.');
      else { btn(PUSH.busy ? 'Einen Moment …' : 'Nachricht aufs Handy, wenn jemand euer Revier abzieht', pushOn, 'rvk-wide'); }
    } else if (pushIos()) add('p', 'o-note', 'Nachrichten aufs iPhone, wenn jemand euer Revier abzieht: in Safari auf „Teilen“ tippen, „Zum Home-Bildschirm“ wählen und das Spiel von dort öffnen. Dann erscheint hier der Knopf.');
    if (PUSH.msg) add('p', 'o-note bad', PUSH.msg);
  }
  add('div', 'lab', 'Die Stadt'); rank.forEach((c, i) => crow(c, (i + 1) + '. '));
  const free = st.ecken.filter(k => !k.o).length; if (free) { const r2 = add('div', 'rvk-row'), d2 = add('i', '', null, r2), t2 = add('div', '', null, r2); d2.style.background = '#6b7088'; add('b', '', 'Die Banden', t2); add('span', '', free + (free === 1 ? ' Revier' : ' Reviere') + ' · fallen sofort, wenn ihr sie auf 0 % bringt', t2); }
  add('p', 'o-note', 'So holt ihr ein Revier: dort liefern und die Läufer abziehen, bis es bei 0 % ist. Bei einem anderen Clan wackelt es dann 24 Stunden. Verteidigt keiner an der roten Säule, bist du dort Boss. Ein Boss hält höchstens ' + rvkRule('boss_max') + ' Reviere, ein Clan ' + rvkRule('clan_rev_max') + '. Bist du voll, geht ein gewonnenes Revier an jemanden aus deinem Clan. Ein angekratztes Revier erholt sich von allein, ' + rvkRule('erholung') + ' % pro Stunde ohne Angriff.');
  add('p', 'o-note', 'Jedes Revier füllt seinem Boss eine Kasse: ' + eur0(rvkRule('kasse_h')) + ' pro Stunde, höchstens ' + rvkRule('kasse_max_h') + ' Stunden lang. Abholen an der orangen Säule im Revier. Dort baust du auch die Sicherheit aus: Stufe 1 bis 3, so viele Ticker jagen jeden, der dort abzieht. Zieht jemand bei euch ab, geht sofort der Alarm los, und du siehst ihn und deine Ticker auf der Karte, solange er im Revier ist oder ein Ticker an ihm dran bleibt. In einem Revier, in dem du Boss bist, siehst du jeden auf der Karte, solange du selbst dort bist. Für den Rest der Stadt gibt es in der Garage Radar und Störsender.');
}

