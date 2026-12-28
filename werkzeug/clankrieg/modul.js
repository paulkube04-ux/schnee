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
const RVK = { code: 'STADT', st: null, p: null, t: 0, busy: false, log: 0, q: [], sendT: 0, snooze: {}, told: {}, mock: false, view: false, nacht: false, dt: 0, saveT: 0, pushing: false, again: false, starting: false, sure: 0, want: 0, fail: false, hitT: {}, liveT: {}, posts: {}, hits: {}, lauf: {}, lf: [], at: {}, spot: {}, raus: null };
const RVK_ERR = { kein_gast: 'Den dritten Läufer musst du dir im Kiez verdienen.', keiner_sitzt: 'Er ist schon wieder draußen.', bunker_leer: 'Der Bunker ist gerade leer. Komm später wieder.', zu_spaet: 'Zu spät.', fremd: 'Du bist in keinem Clan.', nicht_boss: 'Hier bist du nicht mehr Boss.', stufe_max: 'Mehr Sicherheit geht nicht.', clan_name: 'Clanname: 2 bis 14 Zeichen, nur Buchstaben, Ziffern und Leerzeichen.', clan_vergeben: 'Den Clan gibt es schon. Tritt ihm bei oder nimm einen anderen Namen.', clan_voll: 'Der Clan ist schon voll.', clan_weg: 'Diesen Clan gibt es nicht mehr.', im_clan: 'Du bist schon in einem Clan.', stadt_voll: 'Die Stadt ist voll.', zu_viele: 'Zu viele Clans an einem Tag gegründet. Morgen wieder.', zu_gross: 'Der Spielstand ist zu groß.', netz: 'Keine Verbindung zum Server.', falsche_pin: 'Falsche PIN. Bitte in den Einstellungen neu einloggen.' };
const rvkAcc = () => cloudOn() && !!CL.name;
const rvkNow = () => Date.now() / 1000 + RVK.dt;
const rvkWho = n => (RVK.st && RVK.st.spieler.find(s => s.name === n)) || null;
const rvkMe = () => RVK.st ? rvkWho(RVK.st.ich) : null;
const rvkClan = id => (RVK.st && id != null && RVK.st.clans.find(c => c.id === id)) || null;
const rvkMyClan = () => { const me = rvkMe(); return me ? rvkClan(me.clan) : null; };
const rvkSame = (a, b) => { const x = rvkWho(a), y = rvkWho(b); return !!(x && y && x.clan != null && x.clan === y.clan); };
const rvkMate = n => !!RVK.st && (n === RVK.st.ich || rvkSame(n, RVK.st.ich));          // somebody of my clan, me included
const rvkRule = k => { const r = RVK.st && RVK.st.runde && RVK.st.runde.regeln; return r && typeof r[k] === 'number' ? r[k] : { fall_h: 24, schutz_h: 24, welpen: 1, halten: 50, erwischt: 25, clan_max: 3, boss_max: 3, clan_rev_max: 5, welpen_banden: 3, erholung: 1, geld1_eur: 500, geld2_eur: 1200, geld_plus: 25, strasse1_eur: 400, strasse2_eur: 900, strasse_knast: 40, strasse_lager_h: 12, outfit_eur: 150, kasse_h: 20, kasse_max_h: 24, kasse_lauf: 10, beute: 50, lauf_aus_min: 5, lauf_hilfe: 60, lager_h: 48, knast_t: 3, kaution: 300, lauf_gast: 1, bunker: 25, bunker_halt: 10, bunker_min: 20, stufe2_eur: 500, stufe3_eur: 1200 }[k]; };
const rvkGen = n => /[sxzß]$/i.test(n) ? n + '’' : n + 's';
const rvkKey = () => RVK_KEY + CL.name.toLowerCase();
const rvkHeld = () => { const me = RVK.st && RVK.st.ich; return RVK.st ? RVK.st.ecken.filter(k => k.o === me || (k.w && k.a === me)).length : 0; };          // what I am boss of, and what is about to fall to me
const rvkPeerCol = id => { const s = RVK.st && RVK.st.spieler.find(x => x.farbe === id - 1), c = s && rvkClan(s.clan); return s && rvkMate(s.name) ? HOME_COL : RVK_COL[c ? c.farbe : 7] || RVK_COL[0]; };
/* second step: the till, the guards, the radar */
const rvkJail = k => { const lv = clamp((k && k.st) || 1, 1, 3); return k && k.o && k.j && +k.j[0] < lv ? +k.j[0] : -1; };          // the runner of this Revier the police took along, or -1
const rvkStockH = k => k && k.o && k.l ? (k.l - rvkNow()) / 3600 : 1e9;          // hours the store of this Revier still lasts
const rvkLow = k => rvkStockH(k) < 0;          // empty: the till fills half as fast until somebody brings a load
const rvkStockTxt = k => { const h = rvkStockH(k); return h < 0 ? 'leer' : h < 1 ? 'keine Stunde mehr' : h < 24 ? 'noch ' + Math.floor(h) + ' Std' : h < 36 ? 'noch 1 Tag' : 'noch ' + Math.round(h / 24) + ' Tage'; };
const rvkKasseH = k => (rvkRule('kasse_h') + (clamp((k && k.st) || 1, 1, 3) - 1 - (rvkJail(k) >= 0 ? 1 : 0)) * rvkRule('kasse_lauf')) * (1 + clamp((k && k.ge) | 0, 0, 2) * rvkRule('geld_plus') / 100) * (rvkLow(k) ? .5 : 1);          // euros an hour: the first runner, and a little more for every further one
const rvkKasse = k => k && k.o && k.k ? Math.max(0, Math.floor(Math.min((rvkNow() - k.k) / 3600, rvkRule('kasse_max_h')) * rvkKasseH(k))) + Math.max(0, k.f | 0) : 0;          // what lies in the till of a Revier right now: what it earned, and what the runners brought home from caught attackers
const rvkOut = (k, i) => !!(k && k.x) && +k.x[i] > rvkNow();          // runner number i of this Revier was robbed a moment ago: he is out for a few minutes
const rvkAway = (k, i) => rvkOut(k, i) || rvkJail(k) === i;          // not on the street: robbed a moment ago, or sitting
const rvkOuts = k => { let n = 0; for (let i = 0; i < clamp((k && k.st) || 1, 1, 3); i++) if (rvkOut(k, i) && rvkJail(k) !== i) n++; return n; };
const rvkGuards = r => r && r.sv && r.sv.o ? clamp(r.sv.st || 1, 1, 3) - rvkOuts(r.sv) - (rvkJail(r.sv) >= 0 ? 1 : 0) : 3;          // so many come after you there: a clan's Revier by its level, a gang's as ever
const RVK_RANGE = [150, 400, 1e7];
/* do I see him on the maps? My clan always, the others only as far as my radar reaches; a jammer on his car brings that down to the bare eye */
/* in a Revier where I am the boss I see everybody who is in it too, as long as I am there myself: no radar needed. A jammer still hides him beyond the short range. */
function rvkHome(p) { const r = revAt(PL.x, PL.y); return !!(r && r.sv && RVK.st && r.sv.o === RVK.st.ich && revAt(p.x, p.y) === r); }
/* he is at work in a Revier of my clan and still in it, or its Läufer are on him: they are my eyes, wherever I am myself */
function rvkWatch(p) { if (!p.h || !G.rvk) return false; const e = ECKEN.find(x => x.id === p.h); return !!(e && e.sv && e.sv.o && rvkMate(e.sv.o) && !rvkMate(p.n)); }
/* what I send along about myself: the Revier whose owner may see me right now. After a hit there as long as I stay in it; and while its Läufer have me in view, wherever that is. A jammer: only when a Läufer is right behind me. */
/* what happens to somebody who shuts the page or loses his line in the middle of it: 2 = his stake in a race stays with the other one and
   a hit he ran from counts as caught, 1 = only the stake, 0 = nothing */
const RVK_QUIT = 2;
/* in a race, with a clan's Läufer on my tail, or fresh from a hit and still in that Revier: no slipping away into the end of the night */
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
/* somebody is at it in one of our Reviere. A banner drops in for a few seconds: where, who, how far, how many runners are on him.
   After that only an arrow at the edge of the screen points at him, with the distance, until he is gone */
function rvkBanner(p, e) {
  if (!e) return; const el = $('rvk-alarm'), now = performance.now(); RVK.ban = { p, e, till: now + 6500 }; RVK.banT = now + 60000; RVK.banN = p.n;
  el.classList.remove('out'); el.classList.toggle('low', !$('chase-warn').hidden || !$('loot-warn').hidden || !$('atk-warn').hidden); el.hidden = false; $('rvk-edge').hidden = false; rvkBannerText();
}
function rvkBannerText() {
  const B = RVK.ban; if (!B) return; const el = $('rvk-alarm'), n = (B.p.ct || []).filter(t => t[3] === 2).length;
  el.children[1].textContent = 'Alarm ' + B.e.in; el.children[2].textContent = B.p.n + ' zieht ab · ' + m10(hyp(B.p.x - PL.x, B.p.y - PL.y)) + (n ? ' · ' + (n === 1 ? 'ein Läufer' : n + ' Läufer') + ' an ihm dran' : '');
}
function rvkBannerOff() { if (!RVK.ban) return; RVK.ban = null; const el = $('rvk-alarm'); el.classList.add('out'); $('rvk-edge').hidden = true; setTimeout(() => { if (!RVK.ban) el.hidden = true; }, 320); }
function rvkWatchTick() {
  const now = performance.now(), ar = $('arrow-rvk'), di = $('rvk-dist');
  if (now >= (RVK.wT || 0)) {
    RVK.wT = now + 400; let w = null;
    { const T = RVK.onT || (RVK.onT = {}); for (const p of NET.peers.values()) if (p.n) T[p.n] = now; }          // a short drop of the line is no new arrival
    if (G.rvk && G.live && G.mode === 'play') for (const p of NET.peers.values()) if (p.g && p.g.visible && rvkWatch(p)) { w = p; break; }
    const was = RVK.watch; RVK.watch = w ? { p: w, e: ECKEN.find(x => x.id === w.h), n: (w.ct || []).filter(t => t[3] === 2).length } : null;
    if (w && (!was || was.p !== w) && !RVK.ban && (now > (RVK.banT || 0) || RVK.banN !== w.n)) rvkBanner(w, RVK.watch.e);          // somebody new: the banner once
    if (RVK.ban && (now > RVK.ban.till || G.mode !== 'play' || !NET.peers.has(RVK.ban.p.id))) rvkBannerOff(); else rvkBannerText();
    if (RVK.watch) di.textContent = m10(hyp(w.x - PL.x, w.y - PL.y));
  }
  const W2 = RVK.watch; if (!W2 || G.mode !== 'play') { if (!ar.hidden) ar.hidden = di.hidden = true; return; }
  const v = toScreen(W2.p.x, W2.p.y, 0), off = Math.abs(v.x) > .92 || Math.abs(v.y) > .86 || v.z > 1 || hyp(W2.p.x - PL.x, W2.p.y - PL.y) > 140; ar.hidden = di.hidden = !off; if (!off) return;          // far away he is behind houses even when he is straight ahead: the arrow stays until I am close
  let dx = v.x, dy = v.y; if (v.z > 1) { dx = -dx; dy = -dy; } const m = Math.max(Math.abs(dx) / .9, Math.abs(dy) / .8) || 1; dx /= m; dy /= m;
  const x = (dx * .5 + .5) * hudW(), y = (-dy * .5 + .5) * hudH(), l = hyp(dx, dy) || 1;
  ar.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + Math.atan2(-dy, dx) + 'rad)'; di.style.transform = 'translate(' + (x - dx / l * 62) + 'px,' + (y + dy / l * 62) + 'px) translate(-50%,-50%)';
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
/* what the runners are called: the third is whoever you did the favour for, and nobody else here bears that name */
function rvkLaufName(e, i) {
  const g = e.sv && e.sv.g, h = e.id.length * 3 + e.id.charCodeAt(0) + i * 3; if (i === 2 && g) return g;
  const n = GENERIC[h % GENERIC.length]; return n === g ? GENERIC[(h + 1) % GENERIC.length] : n;
}
/* every runner is good at one thing. Each Revier has one of each, in an order of its own: the first one here is a sprinter, over there a fox */
const RVK_TYP = [{ n: 'Sprinter', was: 'bleibt am schnellsten dran' }, { n: 'Fuchs', was: 'schneidet den Weg ab' }, { n: 'Schrank', was: 'gibt nicht so schnell auf' }];
const rvkLaufTyp = (e, i) => (e.id.length + e.id.charCodeAt(0) + i) % 3;
/* what the runners of a Revier wear: looks only, and everybody sees it */
const RVK_FIT = [{ n: 'Clanfarben' }, { n: 'Sportjacke', col: 0xf2f2ee }, { n: 'Lederjacke', col: 0x1d1d24 }, { n: 'Goldjacke', col: 0xe2b23a, x: 3 }];
const rvkFitOf = k => clamp((k && k.of) | 0, 0, 3), rvkDots = (n, max) => '●'.repeat(n) + '○'.repeat(max - n);
/* several clans at one Revier: each has its share of what the Revier has lost so far. At 0 % the clan with the largest share gets it */
function rvkShares(e) {
  const a = e && e.sv && e.sv.an, me = rvkMe(); if (!a || !a.length) return null;
  return a.map(x => { const c = rvkClan(x[0]), mine = !!(me && me.clan === x[0]); return { n: mine ? 'ihr' : c ? c.name : '?', p: x[1], mine, col: mine ? HOME_COL : RVK_COL[c ? c.farbe : 7] || RVK_COL[0] }; });
}
/* in words, only when somebody else is in on it too: 'ihr 24 %, Wölfe 40 %' */
function rvkShareTxt(e) { const s = rvkShares(e); return s && s.some(c => !c.mine) ? s.map(c => c.n + ' ' + c.p + ' %').join(', ') : ''; }
/* said once, and again whenever somebody else takes the lead */
function rvkShareSay(r) {
  const s = rvkShares(r), t = rvkShareTxt(r); if (!t) return; RVK.lead = RVK.lead || {}; if (RVK.lead[r.id] === s[0].n) return; RVK.lead[r.id] = s[0].n;
  toast(r.n + ': ' + t + '. Wer bei 0 % vorn liegt, bekommt das Revier.', s[0].mine ? 'good' : 'bad');
}
/* and as a bar under the name on the big map: the clans' colours from the left, what the Revier still holds stays dim */
function rvkBar(g, q, r) {
  const s = rvkShares(r); if (!s || !q) return; const w = 62, h = 5, x = Math.round(q[0] - w / 2), y = Math.round(q[1] + 17); let at = x;
  g.fillStyle = 'rgba(11,14,26,.92)'; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = 'rgba(235,226,189,.25)'; g.fillRect(x, y, w, h);
  for (const c of s) { const b = Math.min(x + w - at, w * c.p / 100); g.fillStyle = hex6(c.col); g.fillRect(at, y, b, h); at += b; }
}
const rvkClanOf = (n, dat) => { const w = rvkWho(n), c = w && rvkClan(w.clan); return c ? (dat ? 'dem Clan ' : 'der Clan ') + c.name : dat ? 'einem anderen Clan' : 'ein anderer Clan'; };
const rvkMineTxt = e => { const k = e.sv || {}; return (k.o === (RVK.st && RVK.st.ich) ? 'Du bist Boss' : 'Boss: ' + k.o) + (k.w ? ' · wackelt!' : k.h < 100 ? ' · ' + k.h + ' %' : ''); };
/* one runner of the owner stands in every Revier you could take */
function rvkRunners() {
  if (!G.rev || !G.live || !G.rvk) return;
  ECKEN.forEach((e, i) => {
    const want = !revMine(e) && rvkCan(e) && !(e.sv && e.sv.o) ? e.crew : ''; if (e.shown === want) return;
    for (const f of G.rev.runners.filter(x => x.r === e)) { if (!f.gone) { rmMarker(f.mk); revFigOff(f.fig); } G.rev.runners.splice(G.rev.runners.indexOf(f), 1); }
    e.shown = want; if (!want) return;
    const pool = e.sv && e.sv.o ? GENERIC : (REV4.find(r => r.crew === e.crew0) || {}).runs || GENERIC; e.runs = [pool[i % pool.length], pool[(i + 1) % pool.length]]; revRunner(e, null, 0); revRunner(e, null, 1);          // two of a gang's people per Revier, as in the career
  });
  rvkPosts(); rvkLaufSync();
}
/* every Revier a player holds shows a pillar of light in the colour of his clan, one ring per security level, so everybody sees how well it is guarded.
   Where I am the boss the pillar is my post: drive in to empty the till or to add a guard */
const RVK_PM = {};
function rvkPostMat(col) { return RVK_PM[col] || (RVK_PM[col] = [new THREE.MeshBasicMaterial({ color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .9 }), new THREE.MeshBasicMaterial({ color: col, map: TEX.beam, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .38 })]); }
function rvkPostOff(id) { const o = RVK.posts[id]; if (!o) return; if (o.mk) rmMarker(o.mk); if (o.g) scene.remove(o.g); delete RVK.posts[id]; }
function rvkPosts() {
  if (!G.rvk || !G.live || !RVK.st) { for (const id in RVK.posts) rvkPostOff(id); rvkSpots(); return; }
  const me = RVK.st.ich;
  for (const e of ECKEN) {
    const k = e.sv || {}, o = k.o ? rvkWho(k.o) : null, c = o && rvkClan(o.clan), col = !o ? 0 : rvkMate(o.name) ? HOME_COL : RVK_COL[c ? c.farbe : 7] || RVK_COL[0], lv = clamp(k.st || 1, 1, 3), boss = !!o && k.o === me, bun = !!o && !boss && !rvkMate(o.name) && rvkCan(e), key = o ? (boss ? 'b' : bun ? 'k' : 'x') + col + ':' + lv : '';
    let p = RVK.posts[e.id]; if (p && (p.key !== key || (p.mk && !MK.includes(p.mk)))) { rvkPostOff(e.id); p = null; }
    if (p || !key) continue;
    const s = e.post || (e.post = spotNear(e.x, e.y)), M = rvkPostMat(col), R = 5.2; p = RVK.posts[e.id] = { key };
    let g; if (boss || bun) { p.mk = mkMarker(boss ? 'posten' : 'bunker', s, e, R); g = p.mk.g; if (hyp(s.x - PL.x, s.y - PL.y) <= R + 1) p.mk.cool = true; }          // the night begins right here: it opens with the action key, not by itself
    else { g = p.g = new THREE.Group(); const beam = new THREE.Mesh(BEAM_GEO, M[1]); beam.scale.set(R * .3, 1, R * .3); beam.renderOrder = 5; g.add(beam); g.position.set(s.x, .3, -s.y); scene.add(g); g.visible = !duelOn(); }
    for (let i = 0; i < lv; i++) { const ring = new THREE.Mesh(RING_GEO, M[0]); ring.scale.set(R * (boss ? .62 : .5), 1, R * (boss ? .62 : .5)); ring.position.y = 2.6 + i * 2.4; ring.renderOrder = 5; g.add(ring); }
  }
  rvkSpots();
}
/* ---------- two places every clan needs now and then ----------
   The Wache: one of our runners sits there. Bail him out, or get him out and lose the police.
   The wholesaler: a load from him fills the store of one of my Reviere for two days; with an empty store its till fills half as fast. */
function rvkSpotAt(t) {
  if (RVK.at[t]) return RVK.at[t]; let s = null;
  if (t === 'wache') { const y0 = REV.fD ? REV.fD(-420) : 240, xs = REV.fS ? REV.fS(y0) : -420, x = xs - 230; s = spotNear(x, REV.fD ? REV.fD(x) : y0); }          // Eberswalder Straße, a little west of Schönhauser Allee: where the real one stands
  else s = spotNear(276, -678);          // Prenzlauer Allee 34
  return RVK.at[t] = s;
}
const rvkSat = () => RVK.st ? ECKEN.filter(e => e.sv && e.sv.o && rvkMate(e.sv.o) && rvkJail(e.sv) >= 0) : [];          // Reviere of my clan with a runner inside
const rvkJailName = e => { const L = RVK.lauf[e.id], r = L && L.list[rvkJail(e.sv)]; return r ? r.name : 'Dein Läufer'; };
function rvkSpots() {
  const on = !!(G.rvk && G.live && RVK.st), me = on && RVK.st.ich;
  const want = { wache: on && !RVK.raus && rvkSat().length > 0, nachschub: on && !G.nach && ECKEN.some(e => e.sv && e.sv.o === me && rvkStockH(e.sv) < 24) };
  for (const t in want) { let m = RVK.spot[t]; if (m && !MK.includes(m)) m = RVK.spot[t] = null; if (m && !want[t]) { rmMarker(m); RVK.spot[t] = null; } else if (!m && want[t]) { const s = rvkSpotAt(t); if (s) RVK.spot[t] = mkMarker(t, s, { name: t === 'wache' ? 'Wache' : 'Großhändler' }, 5.2); } }
}
function rvkWacheDlg() {
  const e = rvkSat()[0]; if (!e) return; const nm = rvkJailName(e), pr = rvkRule('kaution');
  dialog({ kind: 'lager', tag: 'Wache', title: nm + ' sitzt',
    text: 'Läuft sonst für dich ' + e.in + '. Bis dahin bringt das Revier weniger, und einer weniger passt auf.', meta: 'Nach ' + rvkRule('knast_t') + ' Tagen kommt jeder von selbst frei',
    opts: [
      { label: 'Kaution zahlen', sub: eur0(pr) + ' · sofort frei' + (G.money < pr ? ' · dafür fehlt dir Geld' : ''), dis: G.money < pr || !!RVK.kauf, fn: () => rvkFree(e, 'kaution', pr, nm) },
      { label: 'Rausholen', sub: G.heat > 0 ? 'Nicht, solange sie dich schon suchen' : 'Gratis · dann jagen dich die Bullen. Häng sie ab', dis: G.heat > 0, fn: () => rvkBreak(e, nm) },
      { label: 'Weiter', esc: 1, fn: () => { } }] });
}
async function rvkFree(e, art, pr, nm) {
  if (pr) { if (RVK.kauf || G.money < pr) return; RVK.kauf = true; G.money -= pr; }
  const r = await rvkCall('ck_knast_raus', { p_ecke: e.id, p_art: art }); if (pr) { RVK.kauf = false; if (!r || r.err) G.money += pr; }
  if (!G.rvk) return; if (r.err) { toast(RVK_ERR[r.err] || CLERR[r.err] || 'Das hat nicht geklappt.', 'bad'); RVK.t = 0; return; }
  rvkApply(r); rvkRunners(); banner('Wieder draußen', nm, 'Läuft wieder für dich ' + e.in + '.', 'kiez'); sfx('good'); saveGame();
}
function rvkBreak(e, nm) {
  G.heatCd = 0; addHeat(3, nm + ' ist draußen!'); if (!G.heat) return;          // not while the police are switched off
  RVK.raus = { e, nm, b: G.stats.busts, t: G.t + 4 }; rvkSpots();
}
function rvkBreakTick() {
  const R = RVK.raus; if (!R || G.mode !== 'play') return;
  if (G.stats.busts > R.b || G.t < R.t - 5 || !G.rvk) { RVK.raus = null; if (G.stats.busts > R.b) toast('Erwischt. ' + R.nm + ' sitzt wieder.', 'bad'); rvkSpots(); }
  else if (G.t > R.t && G.heat === 0) { RVK.raus = null; rvkFree(R.e, 'flucht', 0, R.nm); }
}
function rvkGrossDlg() {
  const mine = ECKEN.filter(e => e.sv && e.sv.o === RVK.st.ich).sort((a, b) => a.sv.l - b.sv.l), e = mine[0]; if (!e) return;
  dialog({ kind: 'lager', tag: 'Großhändler', title: 'Nachschub',
    text: 'Eine Ladung füllt das Lager eines deiner Reviere für ' + Math.round(rvkRule('lager_h') / 24) + ' Tage. Lad sie an deinem Posten ab.', meta: mine.map(x => x.n + ': ' + rvkStockTxt(x.sv)).join(' · '),
    opts: [
      { label: 'Ladung einpacken', sub: G.nach ? 'Du hast schon eine an Bord' : 'Gratis · am knappsten ist ' + e.n, dis: !!G.nach, fn: () => { G.nach = true; toast('Nachschub an Bord. Ab zu deinem Posten.', 'good'); sfx('good'); rvkSpots(); } },
      { label: 'Weiter', esc: 1, fn: () => { } }] });
}
async function rvkUnload(e) {
  G.nach = false; const r = await rvkCall('ck_nachschub', { p_ecke: e.id });
  if (!G.rvk) return; if (!r || r.err) { G.nach = true; toast(RVK_ERR[r && r.err] || CLERR[r && r.err] || 'Das hat nicht geklappt.', 'bad'); return; }
  rvkApply(r); rvkRunners(); toast(e.n + ': Lager voll, reicht ' + String(Math.round((rvkRule('lager_h') + clamp(e.sv.sr | 0, 0, 2) * rvkRule('strasse_lager_h')) / 2.4) / 10).replace('.', ',') + ' Tage.', 'good'); sfx('good'); saveGame();
  if (!DLG && G.mode === 'play' && e.sv && e.sv.o === RVK.st.ich) rvkPost(e);
}
/* the Bunker of another clan's Revier: a quarter of its till at once. It costs the Revier ten points, all its runners come, and then it is empty for a while */
function rvkBunker(e) {
  const k = e.sv || {}; if (!k.o || !rvkCan(e)) { toast(e.n + ': ' + (rvkWhy(e) || 'hier ist gerade nichts zu holen') + '.'); return; }
  const ka = rvkKasse(k), part = Math.floor(ka * rvkRule('bunker') / 100), wait = k.b ? Math.ceil((k.b + rvkRule('bunker_min') * 60 - rvkNow()) / 60) : 0, n = clamp(k.st || 1, 1, 3);
  dialog({ kind: 'gang', tag: 'Bunker', title: e.n, text: 'Hier bunkert ' + k.o + ', was das Revier abwirft.',
    warn: wait > 0 ? null : [n === 1 ? 'Sein Läufer jagt dich dann' : 'Alle ' + n + ' Läufer jagen dich dann', 'Packen sie dich, ist das Geld dieser Nacht weg.'],
    meta: (CREWS[e.crew] || {}).kurz + ' bei ' + revHold(e) + ' % · in der Kasse etwa ' + eur0(ka),
    opts: [{ label: 'Ausräumen', sub: wait > 0 ? 'Gerade leer geräumt. Wieder in ' + wait + ' Min' : part < 5 ? 'Fast leer. Lohnt sich nicht' : '+' + eur0(part) + ' · das Revier verliert ' + rvkRule('bunker_halt') + ' %', dis: wait > 0 || part < 5 || !!RVK.kauf, fn: () => rvkBunkerGo(e) }, { label: 'Weiterfahren', esc: 1, fn: () => { } }] });
}
async function rvkBunkerGo(e) {
  if (RVK.kauf) return; RVK.kauf = true; const r = await rvkCall('ck_bunker', { p_ecke: e.id }); RVK.kauf = false; if (!G.rvk) return;
  if (r.err) { toast(RVK_ERR[r.err] || CLERR[r.err] || (rvkWhy(e) ? e.n + ': ' + rvkWhy(e) + '.' : 'Das hat nicht geklappt.'), 'bad'); RVK.t = 0; return; }
  rvkApply(r); rvkRunners(); if (!G.live) return;
  const v = Math.max(0, Math.round(+r.eur || 0)), now = performance.now(), d = rvkRule('bunker_halt'), n = clamp((e.sv && e.sv.st) || 1, 1, 3);
  G.money += v; G.stats.robEur += v; G.stats.rob++; addXp(30); sfx('good'); banner('Bunker ausgeräumt', e.n, '+' + eur0(v) + ' · jetzt nichts wie weg', 'kiez'); if (v > 0) pop('+' + eur0(v), 'good');
  RVK.last = { id: e.id, t: now }; RVK.took = RVK.took && RVK.took.id === e.id && now - RVK.took.t < 600000 ? RVK.took : { id: e.id, pct: 0 }; RVK.took.pct += d; RVK.took.t = now;
  if (NET.sb) { RVK.hitT[e.id] = now + 6000; netSend({ t: 'e', k: 'hit', e: e.id }); }
  if (G.rev.chase) abzEnd(false); abzStart(e.crew, e.id, n, 95); saveGame();
}
/* my post: the till and the Läufer. More of them, faster ones, smarter ones: three rows, each bought on its own */
const RVK_TP = ['normal', 'schnell', 'sehr schnell'], RVK_KP = ['fahren hinterher', 'schneiden den Weg ab', 'kreisen dich ein'];
function rvkPost(e) {
  if (G.nach && e.sv && RVK.st && e.sv.o === RVK.st.ich) { rvkUnload(e); return; }          // a load on board: it goes into the store first
  const k = e.sv || {}, jail = rvkJail(k), gast = !!rvkRule('lauf_gast'), lv = clamp(k.st || 1, 1, 3), tp = clamp(k.tp | 0, 0, 2), kp = clamp(k.kp | 0, 0, 2), ka = rvkKasse(k), fang = Math.max(0, k.f | 0), proH = rvkKasseH(k), full = ka - fang >= rvkRule('kasse_max_h') * proH;
  const re = () => { if (!DLG && G.mode === 'play' && e.sv && RVK.st && e.sv.o === RVK.st.ich) rvkPost(e); };
  /* a purchase is paid before the server is asked and comes back if it says no: the window may be opened again while the answer is under way, and it must not sell twice what the money is good for once */
  const call = async (fn, done, art, pr, arg) => {
    if (pr) { if (RVK.kauf || G.money < pr) { toast(RVK.kauf ? 'Moment, der letzte Kauf läuft noch.' : 'Dafür reicht dein Geld nicht.', 'bad'); sfx('bad'); return; } RVK.kauf = true; G.money -= pr; }
    const r = await rvkCall(fn, Object.assign({ p_ecke: e.id }, art ? { p_art: art } : null, arg)); if (pr) { RVK.kauf = false; if (!r || r.err) G.money += pr; }
    if (!G.rvk) return; if (r.err) { toast(RVK_ERR[r.err] || CLERR[r.err] || 'Das hat nicht geklappt.', 'bad'); RVK.t = 0; return; } rvkApply(r); rvkRunners(); done(r); saveGame(); };
  const buy = (label, max, cur, pr, what, fn, art, said) => ({ label: cur < max ? label : label + ': voll ausgebaut', sub: cur < max ? eur0(pr) + ' · ' + what + (G.money < pr ? ' · dafür fehlt dir Geld' : '') : what, dis: cur >= max || G.money < pr || !!RVK.kauf, fn: () => call(fn, () => { toast(e.n + ': ' + said, 'good'); sfx('good'); re(); }, art, pr) });
  /* the tree of this Revier: three branches side by side, a few steps each. Money fills the till faster, protection makes the runners better at hunting, street keeps them out of jail and the store full for longer */
  const ge = clamp(k.ge | 0, 0, 2), sr = clamp(k.sr | 0, 0, 2), sch = tp <= kp && tp < 2 ? 'tempo' : kp < 2 ? 'kopf' : tp < 2 ? 'tempo' : '';
  const ast = (name, cur, max, art, n, was, said) => { const pr = art ? rvkRule(art + n + '_eur') : 0; return { cls: 'sk', label: name + ' ' + rvkDots(cur, max), sub: !art ? 'voll ausgebaut' : eur0(pr) + ' · ' + (G.money < pr ? 'zu teuer' : was), dis: !art || G.money < pr || !!RVK.kauf, fn: () => call('ck_ticker', () => { toast(e.n + ': ' + said, 'good'); sfx('good'); re(); }, art, pr) }; };
  const crew = []; for (let i = 0; i < lv; i++) crew.push(RVK_TYP[rvkLaufTyp(e, i)].n);
  dialog({ kind: 'lager', tag: 'Dein Posten', title: e.n,
    text: 'Du bist hier Boss. ' + (lv === 1 ? 'Dein Läufer bringt ' : 'Deine ' + lv + ' Läufer bringen ') + eur0(proH) + ' pro Stunde, mehr als ' + eur0(rvkRule('kasse_max_h') * proH) + ' passen nicht in die Kasse. Was sie erwischten Angreifern abnehmen, kommt obendrauf.',
    meta: (lv === 1 ? 'Ein Läufer hängt' : lv + ' Läufer hängen') + ' sich an jeden, der hier abzieht · Tempo: ' + RVK_TP[tp] + ' · Köpfchen: ' + RVK_KP[kp] + ' · Lager: ' + rvkStockTxt(k),
    warn: k.w ? ['Wackelt!', 'Verteidige es an der roten Säule, sonst fällt es ' + rvkWhen(k.w + rvkRule('fall_h') * 3600) + '.'] : jail >= 0 ? [rvkJailName(e) + ' sitzt im Knast', 'Die Wache steht auf der Karte. Bis dahin bringt das Revier weniger.'] : rvkLow(k) ? ['Lager leer', 'Die Kasse füllt sich nur halb so schnell. Hol Nachschub beim Großhändler.'] : rvkOuts(k) ? [rvkOuts(k) === 1 ? 'Ein Läufer fällt gerade aus' : rvkOuts(k) + ' Läufer fallen gerade aus', 'Abgezogen. In ein paar Minuten sind sie wieder da und passen wieder auf.'] : null,
    opts: [
      { label: 'Kasse abholen', sub: ka > 0 ? '+' + eur0(ka) + (fang ? ' · davon ' + eur0(fang) + ' von erwischten Angreifern' : '') + (full ? ' · voll, mehr passt nicht rein' : '') : 'Noch leer. Komm später wieder', dis: ka < 1, fn: () => call('ck_kasse', r => { const v = Math.max(0, Math.round(+r.eur || 0)); if (v) { G.money += v; G.stats.karEur += v; toast('+' + eur0(v) + ' aus der Kasse ' + e.in + '.', 'good'); sfx('good'); } re(); }) },
      lv >= 3 ? null : gast && lv === 2 && !k.g ? { label: 'Dritter Läufer', sub: 'Nicht zu kaufen. Tu jemandem hier im Kiez einen Gefallen', dis: true, fn: () => { } } :
      buy(gast && lv === 2 ? k.g + ' einstellen' : 'Noch ein Läufer', 3, lv, lv < 3 ? rvkRule('stufe' + (lv + 1) + '_eur') : 0, lv < 3 ? '+' + eur0(rvkRule('kasse_lauf')) + ' pro Stunde, und ' + (lv + 1) + ' statt ' + lv + ' jagen den Angreifer' : 'Drei Läufer, mehr kannst du nicht kaufen', 'ck_ausbau', '', (lv + 1) + ' Läufer. Wer hier abzieht, hat sie am Heck.'),
      ast('Geld', ge, 2, ge < 2 ? 'geld' : '', ge + 1, 'Kasse +' + rvkRule('geld_plus') + ' %', 'Die Kasse füllt sich jetzt schneller.'),
      ast('Schutz', tp + kp, 4, sch, (sch === 'tempo' ? tp : kp) + 1, sch === 'tempo' ? 'schneller' : 'schlauer', sch === 'tempo' ? 'Deine Läufer sind jetzt ' + RVK_TP[Math.min(2, tp + 1)] + '.' : 'Deine Läufer ' + RVK_KP[Math.min(2, kp + 1)] + '.'),
      ast('Straße', sr, 2, sr < 2 ? 'strasse' : '', sr + 1, 'seltener Knast', 'Seltener Knast, und das Lager hält länger.'),
      { label: lv === 1 ? 'Dein Läufer' : 'Deine Läufer', sub: crew.join(' · '), fn: () => rvkTeam(e, call, re) },
      { label: 'Weiter', esc: 1, fn: () => { } }].filter(Boolean) });
}
/* who works here: a name, the one thing each of them is good at, and what they wear */
function rvkTeam(e, call, back) {
  const k = e.sv || {}, lv = clamp(k.st || 1, 1, 3), jail = rvkJail(k), fit = rvkFitOf(k), opts = [];
  const re = () => { if (!DLG && G.mode === 'play' && e.sv && RVK.st && e.sv.o === RVK.st.ich) rvkTeam(e, call, back); };
  for (let i = 0; i < lv; i++) { const t = RVK_TYP[rvkLaufTyp(e, i)]; opts.push({ label: rvkLaufName(e, i) + ' · ' + t.n, sub: jail === i ? 'sitzt im Knast' : rvkOut(k, i) ? 'fällt gerade aus' : t.was, dis: true, fn: () => { } }); }
  RVK_FIT.forEach((f, n) => { const pr = rvkRule('outfit_eur') * (f.x || 1) * (n ? 1 : 0); opts.push({ cls: 'sk', label: f.n, sub: n === fit ? 'tragen sie' : !pr ? 'gratis' : eur0(pr) + (G.money < pr ? ' · zu teuer' : ''), dis: n === fit || G.money < pr || !!RVK.kauf, fn: () => call('ck_outfit', () => { toast(e.n + ': ' + (n ? 'Deine Läufer tragen jetzt ' + f.n + '.' : 'Deine Läufer tragen wieder eure Farbe.'), 'good'); sfx('good'); re(); }, '', pr, { p_n: n }) }); });
  opts.push({ label: 'Zurück', esc: 1, fn: back });
  dialog({ kind: 'lager', tag: lv === 1 ? 'Dein Läufer' : 'Deine Läufer', title: e.n, text: 'Jeder kann eine Sache besonders gut. Was sie tragen, sieht die ganze Stadt.', opts });
}
/* the Läufer of a Revier a player has built up. Faster: never quite as fast as the attacker's car flat out, so a clean line still gets away.
   Smarter: every second one drives to where the attacker is heading instead of following, and they hold on longer. A gang's cars stay as they were. */
const RVK_UP = [.5, .68, .85], RVK_LUP = [.45, .6, .75];          // how much of the lead of the attacker's car over a plain one the runners make up: hunting, and driving off with his things. Never all of it
function rvkTicker(C) {
  const e = ECKEN.find(x => x.id === C.rid), k = (e && e.sv && e.sv.o && e.sv) || {}, tp = clamp(k.tp | 0, 0, 2), kp = clamp(k.kp | 0, 0, 2);
  C.t += kp * 15; C.lose = 130 + kp * 25; C.loseT = 7 + kp * 1.5;
  C.cars.forEach((c, i) => { c.goal = null; c.up = k.o ? RVK_UP[tp] : undefined; c.lead = kp && (kp > 1 ? i > 0 : i === 1) ? 1.2 + kp * (i === 2 ? 1.6 : 1) : 0; c.quick = kp; });
  if (!k.o) return;                                                  // the runners of a clan: whoever is on duty brings along what he is good at
  const on = []; for (let i = 0; i < clamp(k.st || 1, 1, 3); i++) if (rvkJail(k) !== i && !rvkOut(k, i)) on.push(rvkLaufTyp(e, i));
  const led = C.cars.some(c => c.lead), T = C.t;                    // never past what a fully built Revier does anyway: one always follows straight behind, and the hunt ends after 105 s at the latest
  C.cars.forEach((c, i) => { const t = on[i]; if (t === 0) c.up = Math.min(.91, c.up + .06); else if (t === 1) { if (!led) c.lead = 1.6; c.quick += 1; } else if (t === 2) { C.t = Math.max(T, Math.min(105, T + 8)); C.loseT += 1; } });
}
/* ---------- the runners of my clan: out on the pavements of their Revier ----------
   One per security level. They are the same people who come after an attacker. Where each of them is follows from the clock alone
   (the server's), so everybody who sees them sees them in the same place: a walk along the streets of the Revier and back, with a stop every now and then. */
function rvkSeed(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const RVK_WALK = 2.4, RVK_STOP = 9, RVK_SAY = ['Alles ruhig, Boss.', 'Läuft bei uns.', 'Keiner da gewesen.', 'Wir passen auf.', 'Hier kommt keiner durch.'];
function rvkLaufPath(e, i) {
  const rng = rvkSeed(e.id + ':' + i), at = (g, t, lat) => [g.ax + g.dx * t + g.dy * lat, g.ay + g.dy * t - g.dx * lat], side = rng() < .5 ? 1 : -1, lat = g => g.st.c === 4 ? 0 : side * (g.st.w + g.st.s * .55);
  const ok = g => !g.out && g.len > 6 && revAt(g.ax + g.dx * g.len / 2, g.ay + g.dy * g.len / 2) === e;
  let near = W.spotSegs.filter(ok); if (!near.length) return null; const cx = e.x + (rng() - .5) * 160, cy = e.y + (rng() - .5) * 160;
  let seg = near[0], bd = 1e12; for (const g of near) { const d = (g.ax + g.dx * g.len / 2 - cx) ** 2 + (g.ay + g.dy * g.len / 2 - cy) ** 2; if (d < bd) { bd = d; seg = g; } }
  let dir = rng() < .5 ? 1 : -1, sum = 0, last = null; const pts = [at(seg, seg.len / 2, lat(seg))];
  for (let n = 0; n < 16 && sum < 380; n++) {
    pts.push(at(seg, dir > 0 ? seg.len : 0, lat(seg))); sum += n ? seg.len : seg.len / 2;
    const node = dir > 0 ? seg.b : seg.a, opts = (W.adjAll[node] || []).filter(o => o.seg !== seg && o.seg !== last && ok(o.seg)); if (!opts.length) break;
    const o = opts[Math.floor(rng() * opts.length) % opts.length]; last = seg; seg = o.seg; dir = o.dir; pts.push(at(seg, dir > 0 ? 0 : seg.len, lat(seg)));
  }
  const legs = []; let t = 0, since = 0;
  for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], len = hyp(b[0] - a[0], b[1] - a[1]); if (len < .5) continue; since += len; const stop = since > 70 || k === pts.length - 1 ? RVK_STOP : 0; if (stop) since = 0; legs.push({ a, b, len, t, dur: len / RVK_WALK, stop }); t += len / RVK_WALK + stop; }
  return legs.length ? { legs, T: t, ph: rng() * t * 2 } : null;
}
/* where a runner is right now: there and back along his walk */
function rvkLaufAt(r, now) {
  const P2 = r.path, T = P2.T; let u = ((now + P2.ph) % (2 * T) + 2 * T) % (2 * T); const back = u > T; if (back) u = 2 * T - u;
  let L = P2.legs[P2.legs.length - 1]; for (const l of P2.legs) if (u < l.t + l.dur + l.stop) { L = l; break; }
  const f = clamp((u - L.t) / L.dur, 0, 1); r.x = L.a[0] + (L.b[0] - L.a[0]) * f; r.y = L.a[1] + (L.b[1] - L.a[1]) * f; r.still = u - L.t >= L.dur; r.a = Math.atan2(L.b[1] - L.a[1], L.b[0] - L.a[0]) + (back ? Math.PI : 0);
}
const RVK_BUILD = [[1.16, 1.36, 1.2], [1.3, 1.3, 1.3], [1.62, 1.3, 1.45]];          // the sprinter is slim, the Schrank is broad
function rvkLaufFig(col, fit, typ) {
  const key = col + ':' + (fit | 0) + ':' + (typ | 0); let f = RVK.lf.find(x => !x.used && x.key === key);
  if (!f) {
    const m = pmat(col), g = new THREE.Group(), body = new THREE.Mesh(G_BODY, m), cap = new THREE.Mesh(new THREE.BoxGeometry(.5, .18, .56), m), F = RVK_FIT[fit | 0]; body.castShadow = true; cap.position.y = 2.1; g.add(body, new THREE.Mesh(G_HEAD, pmat(SKIN[RVK.lf.length % SKIN.length])), cap);
    if (F && F.col != null) { const j = new THREE.Mesh(RVK.jg || (RVK.jg = new THREE.BoxGeometry(.58, .7, .98)), pmat(F.col)); j.position.y = 1.24; g.add(j); }          // the jacket over the clan's colour: legs and cap still say whose they are
    const B = RVK_BUILD[typ | 0] || RVK_BUILD[1]; g.scale.set(B[0], B[1], B[2]); scene.add(g); f = { g, col, key }; RVK.lf.push(f);
  }
  f.used = true; f.g.visible = true; return f;
}
function rvkLaufDrop(L) { for (const r of L.list) { if (r.fig) { r.fig.used = false; r.fig.g.visible = false; } if (r.mk) rmMarker(r.mk); r.mk = null; } }
function rvkLaufOff() { for (const id in RVK.lauf) { rvkLaufDrop(RVK.lauf[id]); delete RVK.lauf[id]; } for (const f of RVK.lf) { f.used = false; f.g.visible = false; } }
/* which Reviere have runners to show, and how many: built once, and again when a level or an owner changes.
   Those of my clan are my people. Those of another clan can be robbed one by one: each of them carries a little, and is out for a few minutes afterwards */
function rvkLaufSync() {
  if (!G.rvk || !G.live || !RVK.st || typeof W === 'undefined' || !W.spotSegs) { rvkLaufOff(); return; }
  for (const e of ECKEN) {
    const k = e.sv || {}, n = k.o ? clamp(k.st || 1, 1, 3) : 0, foe = !!k.o && !rvkMate(k.o), key = n ? k.o + ':' + n + (foe ? ':f' + e.crew : '') + (k.g ? ':' + k.g : '') + ':o' + rvkFitOf(k) : ''; let L = RVK.lauf[e.id];
    if (L && L.key === key) continue; if (L) { rvkLaufDrop(L); delete RVK.lauf[e.id]; } if (!n) continue;
    const col = foe ? (CREWS[e.crew] || {}).col || RVK_COL[7] : HOME_COL;
    L = RVK.lauf[e.id] = { key, e, foe, list: [] }; for (let i = 0; i < n; i++) { const path = rvkLaufPath(e, i); if (path) L.list.push({ e, i, foe, path, fig: rvkLaufFig(col, rvkFitOf(k), rvkLaufTyp(e, i)), mk: null, x: 0, y: 0, a: 0, still: false, loot: 1 + (Math.random() * 2 | 0), cash: Math.round(rnd(30, 95) / 5) * 5, name: rvkLaufName(e, i) }); }
  }
}
const RVK_LSEE = 170;          // from so far you make out the runners of another clan
function rvkLaufTick(dt) {
  const now = rvkNow(), race = duelOn();
  for (const id in RVK.lauf) { const L = RVK.lauf[id], k = L.e.sv, can = L.foe && rvkCan(L.e); for (const r of L.list) {
    rvkLaufAt(r, now); const g = r.fig.g, out = rvkAway(k, r.i) || (r.gone || 0) > now, d = hyp(r.x - PL.x, r.y - PL.y), show = !race && !out && (!L.foe || d < RVK_LSEE);
    g.visible = show; if (r.mk && !MK.includes(r.mk)) r.mk = null;
    if (r.mk && !(show && can && d < RVK_LSEE)) { rmMarker(r.mk); r.mk = null; }
    if (!show) continue;
    g.position.set(r.x, r.still ? 0 : Math.abs(Math.sin(now * 7 + r.i * 2)) * .09, -r.y); g.rotation.y = r.a;
    if (L.foe) { if (can && !r.mk && d < RVK_LSEE - 20) r.mk = mkMarker('runner', { x: r.x, y: r.y }, { r: L.e, crew: L.e.crew, name: r.name, lauf: r }, 5.5); if (r.mk) { r.mk.x = r.x; r.mk.y = r.y; r.mk.g.position.set(r.x, .3, -r.y); } continue; }
    if (G.mode === 'play' && G.t > (RVK.lsay || 0) && d < 13 && PL.speed() < 6) { RVK.lsay = G.t + 14; say(r.x, r.y, rvkLow(k) ? 'Boss, wir haben nichts mehr zu verkaufen.' : rvkJail(k) >= 0 ? 'Die Bullen haben ' + ((L.list[rvkJail(k)] || {}).name || 'einen von uns') + ' mitgenommen.' : k && k.o === RVK.st.ich && rvkKasse(k) >= rvkRule('kasse_max_h') * rvkKasseH(k) * .6 ? 'Boss, die Kasse ist gut voll. Hol sie mal ab.' : pick(RVK_SAY)); }
  } }
}
/* robbing one of them: what he carries is yours, his Revier loses a little, he is out for a while, and the others come after you.
   Where nobody else is on duty he often calls somebody over all the same (rule lauf_hilfe, per cent), so a lone runner is no free lunch */
const rvkHelp = g => g > 0 ? g : Math.random() * 100 < rvkRule('lauf_hilfe') ? 1 : 0;
function rvkLaufDlg(r) {
  const e = r.e, k = e.sv || {}, free = G.maxStock - G.stock, n = Math.min(free, r.loot), g = rvkGuards(e) - 1, min = Math.round(rvkRule('lauf_aus_min'));
  if (!rvkCan(e)) { toast(e.n + ': ' + rvkWhy(e) + '. Hier ist gerade nichts zu holen.'); return; }
  dialog({ kind: 'gang', tag: 'Läufer von ' + k.o, title: r.name, text: '„' + pick(['Ich arbeite für ' + k.o + '. Fass mich an und du hast ein Problem.', 'Falscher Kiez, Kollege.', 'Was guckst du? Fahr weiter.']) + '“',
    warn: [g > 0 ? (g === 1 ? 'Ein Läufer jagt dich dann' : g + ' Läufer jagen dich dann') : rvkRule('lauf_hilfe') > 0 ? 'Kann sein, dass er Hilfe ruft' : 'Gerade passt sonst keiner auf', (g > 0 || rvkRule('lauf_hilfe') > 0 ? 'Packen sie dich, ist das Geld dieser Nacht weg. ' : '') + 'Er selbst fällt ' + min + ' Minuten aus.'],
    meta: e.n + ' · ' + (CREWS[e.crew] || {}).kurz + ' bei ' + revHold(e) + ' %',
    opts: [{ label: 'Abziehen', sub: (n ? n + ' Päckchen und ' : '') + eur0(r.cash), fn: () => rvkLaufRob(r) }, { label: 'Weiterfahren', esc: 1, fn: () => { } }] });
}
function rvkLaufRob(r) {
  const e = r.e; if (!rvkCan(e) || rvkOut(e.sv, r.i) || (r.gone || 0) > rvkNow()) return;
  const n = Math.min(G.maxStock - G.stock, r.loot), g = rvkGuards(e) - 1, help = rvkHelp(g);
  G.stock += n; G.stats.rob++; G.stats.robEur += r.cash; earn(r.cash); addXp(12); r.gone = rvkNow() + rvkRule('lauf_aus_min') * 60; r.loot = 1 + (Math.random() * 2 | 0); r.cash = Math.round(rnd(30, 95) / 5) * 5;
  if (r.mk) { rmMarker(r.mk); r.mk = null; } r.fig.g.visible = false; say(PL.x, PL.y, pick(['Das gibt Ärger!', 'Das hört ' + e.sv.o + '!', 'Ey! Das ist Diebstahl!', 'Das wirst du bereuen!']));
  if (G.seen) addHeat(1, 'Überfall vor den Augen der Streife.');
  RVK.hl = r.i; rvkHit(e, 5); RVK.hl = null; if (help > 0) { abzStart(e.crew, e.id, help); if (g < 1) toast('Er hat Hilfe gerufen. Einer ist hinter dir her.'); }          // through rvkHit like every hit, with a note which of them it was
}
/* on both maps: a small dot in my clan's colour for every runner */
function rvkLaufMini(g, tx) {
  if (!G.rvk) return; g.fillStyle = '#' + HOME_COL.toString(16).padStart(6, '0'); g.strokeStyle = '#0b0e1a'; g.lineWidth = 2;
  for (const id in RVK.lauf) { const L = RVK.lauf[id]; if (L.foe) continue; for (const r of L.list) { if (rvkAway(L.e.sv, r.i)) continue; const q = tx(r.x, r.y, false); if (!q) continue; g.beginPath(); g.arc(q[0], q[1], 4.5, 0, TAU); g.fill(); g.stroke(); } }
}

/* ---------- the boss himself: rammed by somebody of the clan I am robbing right now ----------
   He gets it all: the Revier recovers by what I took there, and what I made tonight is his, packages too. No car to chase, nothing to get back. */
function rvkBusy() {
  if (!G.rvk || !G.live) return 0; const C = G.rev && G.rev.chase, L = RVK.last;
  if (C && C.rid) { const e = ECKEN.find(x => x.id === C.rid); if (e && e.sv && e.sv.o) return e.id; }
  if (L && performance.now() - L.t < 240000) { const r = revAt(PL.x, PL.y); if (r && r.id === L.id && r.sv && r.sv.o) return r.id; }
  return 0;
}
function rvkStellen(p, e) {
  const cash = Math.max(0, Math.floor(Math.min(G.money, G.money - (G.startMoney || 0)))), n = G.stock, T = RVK.took && RVK.took.id === e.id ? RVK.took.pct : 0, up = Math.max(rvkRule('erwischt'), T), C = G.rev.chase;
  pay(cash, 'abzEur'); G.stock = 0; G.orders.slice().forEach(dropOrder); if (C) { for (const c of C.cars) c.leave = true; G.rev.chase = null; chaseOff(); }
  if (!e.sv.w) P.rvh[e.id] = Math.min(100, revHold(e) + up); rvkCall('ck_gestellt', { p_ecke: e.id, p_prozent: Math.round(T) }).then(() => { RVK.t = Math.min(RVK.t, 2); });
  RVK.took = null; RVK.last = null; if (P.heiss) delete P.heiss; netSend({ t: 'e', k: 'rob', to: p.id, a: cash, n, f: e.id }); G.stats.abz++; sfx('bad'); rumble(1, 1, 400); CAM.shake = .7; saveGame();
  dialog({ kind: 'gang', tag: 'Gestellt', title: p.n, text: '„Das ist unser Kiez. Her damit.“',
    warn: [p.n + ' hat dich selbst erwischt', 'Gegen einen Läufer hättest du dir einen Teil zurückholen können. Gegen den Boss und seine Leute nicht: Was du heute Nacht verdient hast, gehört jetzt ' + p.n + '.' + (e.sv.w ? '' : ' ' + e.n + ' erholt sich auf ' + P.rvh[e.id] + ' %.')],
    meta: (n || cash > 0 ? 'Weg: ' + [n ? n + ' Päckchen' : '', cash > 0 ? eur(cash) : ''].filter(Boolean).join(' und ') : 'Du hattest nichts dabei') + ' · dein Erspartes liegt sicher zu Hause', opts: [{ label: 'Weiterfahren', esc: 1, fn: () => { } }] });
}
/* and on the other side: I rammed the one who is at it in our Revier */
function rvkGestellt(p, m) {
  const e = ECKEN.find(x => x.id === m.f); if (!e || !e.sv || !e.sv.o || !rvkMate(e.sv.o)) return;
  const a = clamp(Math.round(+m.a || 0), 0, 5000), n = Math.min(clamp(Math.round(+m.n || 0), 0, 40), Math.max(0, G.maxStock - G.stock));
  G.money += a; G.stock += n; G.stats.karEur = (G.stats.karEur || 0) + a; RVK.t = Math.min(RVK.t, 2); rvkBannerOff(); addXp(25); sfx('good'); rumble(.6, .6, 300); saveGame();
  const got = [a > 0 ? eur0(a) : '', n ? n + ' Päckchen' : ''].filter(Boolean).join(' und ');
  banner('Gestellt', p.n, (got ? 'Er rückt ' + got + ' raus. ' : 'Er hatte nichts dabei. ') + e.n + ' steht wieder fester.', 'kiez'); if (a > 0) pop('+' + eur0(a), 'good');
}

/* ---------- caught: one of them drives your things home ----------
   He heads for the post of his Revier, by a way round. Ram him before he is there and you get a part back: 70 % right away, less with every second,
   30 % at the least, and a little luck. Whatever you do not get back lies in the till of the Revier afterwards, for its boss to collect. */
const RVK_LOOT = { T: 75, fall: 40, hi: .7, lo: .3 };
function rvkLoot(L, C) {
  const e = revById(C.rid), c = L.car, k = (e && e.sv && e.sv.o && e.sv) || {}; if (!e) return;
  const h = e.post || (e.post = spotNear(e.x, e.y)); L.rid = e.id; L.home = { x: h.x, y: h.y }; L.t = L.T = RVK_LOOT.T; L.luck = rnd(-.06, .06); c.up = RVK_LUP[clamp(k.tp | 0, 0, 2)];
  let via = null, bd = 1e9; for (let i = 0; i < 30; i++) { const q = randomSpot(); if (hyp(q.x - PL.x, q.y - PL.y) < 240) continue; const d = Math.abs(hyp(q.x - c.x, q.y - c.y) - 330) + Math.abs(hyp(q.x - L.home.x, q.y - L.home.y) - 300) * .5; if (d < bd) { bd = d; via = q; } }
  L.via = via ? { x: via.x, y: via.y } : null; c.goal = c.fl = L.via || L.home;
}
const rvkLootShare = L => clamp(RVK_LOOT.hi - (RVK_LOOT.hi - RVK_LOOT.lo) * (L.T - L.t) / RVK_LOOT.fall + (L.luck || 0), RVK_LOOT.lo, RVK_LOOT.hi);
const rvkLootWarn = () => ['Einer haut mit deinen Sachen ab, zurück zum Posten!', 'Ramm seinen Wagen, bis seine Leiste leer ist. Je schneller du bist, desto mehr holst du zurück: am Anfang 70 %, später nur noch 30 %. Kommt er am Posten an, gehört alles dem Revier. Mit deinem Auto brauchst du etwa ' + lootNeed() + ' harte Treffer. Du erkennst ihn am roten Pfeil über dem Auto und am roten Ring auf der Karte.'];
function rvkLootTick() {
  const L = G.rev && G.rev.loot; if (!L || !L.home) return; const c = L.car, d = p => hyp(p.x - c.x, p.y - c.y);
  if (L.via && d(L.via) < 36) L.via = null; c.goal = c.fl = L.via || L.home;
  if (!L.via && d(L.home) < 36) { L.da = true; lootEnd(false); }
}
/* it is over: got = I rammed him in time */
function rvkLootEnd(L, got) {
  G.rev.loot = null; lootOff(); const c = L.car; c.loot = false; c.up = undefined; c.goal = null; lootMark(c, false); c.leave = true;
  const e = revById(L.rid), own = e && e.sv && e.sv.o, f = got ? rvkLootShare(L) : 0, back = Math.round(L.cash * f), k = got ? Math.min(Math.round(L.n * f), Math.max(0, G.maxStock - G.stock)) : 0, rest = Math.round(L.cash - back);
  if (own && rest >= 1) rvkCall('ck_fang', { p_ecke: e.id, p_eur: rest }).then(r => { if (r && !r.err) RVK.t = Math.min(RVK.t, 2); });
  if (!got) { toast((L.da ? 'Er ist am Posten angekommen. ' : 'Weg. ') + (own ? 'Deine Sachen gehören jetzt ' + own + '.' : 'Deine Sachen sind verloren.'), 'bad'); sfx('bad'); return; }
  G.stock += k; G.noUms = true; G.money += back; G.noUms = false; G.stats.abzEur = Math.max(0, (G.stats.abzEur || 0) - back);
  c.stun = 3; CAM.shake = .5; sfx('good'); addXp(20); G.stats.lootBack = (G.stats.lootBack || 0) + 1; say(c.x, c.y, pick(['Ey! Schon gut, schon gut!', 'Nimm doch, nimm!', 'Das sag ich der Chefin!']));
  const got2 = [k ? k + ' Päckchen' : '', back > 0 ? eur(back) : ''].filter(Boolean).join(' und ') || 'nichts mehr';
  dialog({ kind: 'gang', tag: 'Beute zurück', title: Math.round(f * 100) + ' % wieder deins', text: 'Noch ein Rums, dann fliegt die Tasche aus dem Fenster. Ein Teil ist schon verteilt.',
    warn: ['Zurückgeholt: ' + got2, (rest >= 1 ? eur(rest) + (own ? ' bleiben bei ' + own + '. ' : ' sind weg. ') : '') + 'Je schneller du ihn stellst, desto mehr holst du zurück. +20 Respekt'], gold: true, opts: [{ label: 'Weiterfahren', esc: 1, fn: () => { } }] });
}
/* a delivery or a robbed runner: shown at once, the server has the last word. Whoever of the other clan is out right now hears of it */
function rvkHit(r, d) {
  if (!rvkCan(r)) { if (!RVK.told[r.id]) { RVK.told[r.id] = 1; toast(r.n + ' (' + CREWS[r.crew].kurz + '): ' + rvkWhy(r) + '. Hier ist gerade nichts zu holen.'); } return; }
  P.rvh[r.id] = Math.max(1, revHold(r) - d);
  const last = RVK.q[RVK.q.length - 1], lauf = RVK.hl; if (lauf != null) RVK.q.push({ r, d, lauf }); else if (last && last.r === r && last.lauf == null && last.d + d <= 8) last.d += d; else RVK.q.push({ r, d });
  const n = RVK.hits[r.id] = (RVK.hits[r.id] || 0) + 1, own = r.sv && r.sv.o, ka = rvkKasse(r.sv);
  if (own && n === 1) toast(r.n + ' gehört ' + own + '. ' + (rvkGuards(r) === 1 ? 'Ein Läufer passt auf' : rvkGuards(r) + ' Läufer passen auf') + ((r.sv.tp | 0) || (r.sv.kp | 0) ? ' (' + [(r.sv.tp | 0) ? RVK_TP[clamp(r.sv.tp | 0, 0, 2)] : '', (r.sv.kp | 0) ? RVK_KP[clamp(r.sv.kp | 0, 0, 2)] : ''].filter(Boolean).join(', ') + ')' : '') + (ka >= 20 ? ', in der Kasse liegen ' + eur0(ka) + '. Bringst du es zum Wackeln, gehört dir die Hälfte.' : '.'));
  else toast(r.n + ': ' + CREWS[r.crew].kurz + ' nur noch bei ' + P.rvh[r.id] + ' %.', 'good');
  if (own && d > 0) { const now = performance.now(); RVK.last = { id: r.id, t: now }; RVK.took = RVK.took && RVK.took.id === r.id && now - RVK.took.t < 600000 ? RVK.took : { id: r.id, pct: 0 }; RVK.took.pct += d; RVK.took.t = now; if (RVK_QUIT > 1 && (!P.heiss || P.heiss.id !== r.id)) { P.heiss = { id: r.id, t: Date.now() }; rvkSave(); } if (NET.sb && now > (RVK.hitT[r.id] || 0)) { RVK.hitT[r.id] = now + 6000; netSend({ t: 'e', k: 'hit', e: r.id }); } }          // the alarm goes off at once, jammer or not
}
/* somebody who is out right now is at work in a Revier of my clan */
function rvkLive(p, id) {
  const e = ECKEN.find(x => x.id === id), now = performance.now(); if (!e || !G.rvk || !G.live || !e.sv || !e.sv.o || !rvkMate(e.sv.o) || rvkMate(p.n)) return;
  RVK.t = Math.min(RVK.t, 3);          // ask the server soon how much is left
  if (now < (RVK.liveT[id] || 0)) return; RVK.liveT[id] = now + 45000;
  sms(p.n, 'Bin gerade ' + e.in + '. Läuft gut für mich. Komm doch vorbei.', 'bad'); rvkBanner(p, e); sfx('heat'); setTimeout(() => sfx('heat'), 450); rumble(.8, .8, 400); RVK.wT = 0;
}
async function rvkSend() {
  const it = RVK.q.shift(), r = it.r; RVK.busy = true; RVK.sendT = 2.4;
  const res = await rvkCall('ck_treffer', { p_ecke: r.id, p_d: it.d }); RVK.busy = false;
  if (!G.rvk) return;
  if (res.err === 'netz' || res.err === 'zu_schnell') { RVK.q.unshift(it); RVK.sendT = res.err === 'netz' ? 8 : 3; return; }
  if (res.err) { RVK.t = 0; return; }                              // refused (protected meanwhile, already wobbling): the next state says why
  rvkApply(res); rvkRunners(); if (res.art === 'treffer') rvkShareSay(r);
  if (it.lauf != null && r.sv && r.sv.o) rvkCall('ck_lauf_aus', { p_ecke: r.id, p_lauf: it.lauf }).then(r2 => { if (G.rvk && r2 && !r2.err) { rvkApply(r2); rvkRunners(); } });          // the one I robbed is out for a while, for everybody
  if (!G.live) return;
  if (res.art === 'nimmt' && res.fremd) { banner('Knapp daneben', r.n, 'Der letzte Treffer kam von dir, aber ' + rvkClanOf(res.erbe) + ' hatte hier den größeren Anteil. Boss ist dort jetzt ' + res.erbe + '.', 'kiez'); sfx('bad'); if (G.rev.chase && G.rev.chase.rid === r.id) abzEnd(false); }
  else if (res.art === 'nimmt') { const v = 100, mate = res.erbe && res.erbe !== res.ich ? res.erbe : ''; G.money += v; G.stats.karEur += v; G.stats.took++; banner('Revier übernommen', r.n, '+' + eur0(v) + ' · ' + (mate && res.sieger && res.sieger !== res.ich ? 'Von ' + mate + ' kam hier am meisten, Boss ist jetzt ' + mate + ' aus deinem Clan. ' : mate ? 'Du hältst schon ' + rvkRule('boss_max') + ', Boss ist hier jetzt ' + mate + ' aus deinem Clan. ' : 'Du bist hier jetzt Boss. ') + rvkRule('schutz_h') + ' Stunden lang kann es euch niemand nehmen', 'kiez'); sfx('good'); if (G.rev.chase && G.rev.chase.rid === r.id) abzEnd(false); saveGame(); }
  else if (res.art === 'wackelt') { const k = r.sv, b = Math.max(0, Math.round(+res.beute || 0)); if (b) { G.money += b; G.stats.karEur += b; } banner('Revier wackelt', r.n, (b ? '+' + eur0(b) + ' aus der Kasse. ' : '') + (k.o ? 'Der Clan von ' + k.o : 'Der Clan') + ' hat bis ' + rvkWhen(k.w + rvkRule('fall_h') * 3600) + ' Zeit, es zu verteidigen. Sonst bist du dort Boss.', 'kiez'); sfx('good'); if (G.rev.chase && G.rev.chase.rid === r.id) abzEnd(false); }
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
  if (!P || !P.rvk || !G.live) return; RVK.sendT -= dt; RVK.t -= dt; rvkLaufTick(dt); rvkLootTick(); rvkBreakTick(); if (G.money < 0) G.money = 0;          // nobody is ever in the red here, whatever went wrong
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
    else if (l.art === 'gestellt') { if (them && l.ziel !== me) sms('Eure Leute', l.wer + ' wurde ' + e.in + ' gestellt und musste alles rausrücken.', 'good'); }
    else if (l.art === 'bunker') { if (l.ziel === me) sms('Deine Läufer', l.wer + ' hat ' + e.in + ' den Bunker ausgeräumt: ' + eur0(l.wert) + ' weg.', 'bad'); else if (them) sms('Eure Leute', l.wer + ' hat ' + e.in + ' den Bunker ausgeräumt.', 'bad'); }
    else if (l.art === 'knast') { if (mine) banner('Hochgenommen', n, 'Die Polizei hat einen deiner Läufer mitgenommen. Die Wache steht auf der Karte.', 'cop'); else if (us) sms(l.wer, 'Die Bullen haben ' + e.in + ' einen meiner Läufer mitgenommen.', 'bad'); }
    else if (l.art === 'frei') { if (us && !mine) sms(l.wer, l.ziel === 'flucht' ? 'Hab unseren Läufer ' + e.in + ' rausgeholt und die Bullen abgehängt.' : 'Unser Läufer ' + e.in + ' ist wieder draußen.', 'good'); }
    else if (l.art === 'nachschub') { if (us && !mine) sms(l.wer, 'Nachschub ' + e.in + ' ist da.', 'good'); }
    else if (l.art === 'gefallen') { if (us && !mine) sms(l.wer, l.ziel + ' will ' + e.in + ' für uns laufen.', 'good'); }
    else if (l.art === 'fang') { if (l.ziel === me) sms('Deine Läufer', 'Wir haben ' + l.wer + ' ' + e.in + ' erwischt. ' + eur0(l.wert) + ' liegen für dich in der Kasse.', 'good'); else if (them) sms('Eure Läufer', l.wer + ' ' + e.in + ' erwischt, ' + eur0(l.wert) + ' in der Kasse.', 'good'); }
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
function rvkOff() { rvkLaufOff(); if (NET.sb) netLeave(); if (RVK.p) { clearTimeout(RVK.saveT); rvkPush(RVK.p); } G.rvk = false; for (const id in RVK.posts) rvkPostOff(id); REVIERE = REV4; RVK.q.length = 0; RVK.p = null; if (typeof BIG !== 'undefined') BIG.dirty = true; }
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
  add('p', 'o-note', 'Jedes Revier füllt seinem Boss eine Kasse: ' + eur0(rvkRule('kasse_h')) + ' pro Stunde, mit jedem weiteren Läufer ' + eur0(rvkRule('kasse_lauf')) + ' mehr, höchstens ' + rvkRule('kasse_max_h') + ' Stunden lang. Abholen an der orangen Säule im Revier. Dort stellst du auch Läufer ein, bis zu drei. Du siehst sie im Kiez und auf der Karte, und so viele jagen jeden, der dort abzieht. Wen sie erwischen, dem nehmen sie das Geld der Nacht ab: Holt er es sich nicht schnell zurück, landet es in deiner Kasse. Zieht jemand bei euch ab, geht sofort der Alarm los, und du siehst ihn und deine Läufer auf der Karte, solange er im Revier ist oder ein Läufer an ihm dran bleibt. In einem Revier, in dem du Boss bist, siehst du jeden auf der Karte, solange du selbst dort bist. Für den Rest der Stadt gibt es in der Garage Radar und Störsender.');
}

