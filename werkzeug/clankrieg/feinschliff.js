/* ============================================================
   FEINSCHLIFF: the small things an online game does without being asked. Nothing here changes a rule.
   - the connection: the live channel comes back by itself for as long as the night lasts, at once when the phone wakes up or the
     network returns, and a small sign says so while the server cannot be reached
   - one account, one car: whoever starts a night on a second device ends the night on the first one
   - a new version of the game: said in the menu, with a button that loads it
   - the clan menu: what happened in the city lately, who was here when, first steps for a clan without a Revier, the rules folded away
   - the name above another car carries his clan
   - another runner through a favour: somebody in your Revier needs a lift, then waits at the post to be hired
   - one job a day with a flame for the days in a row, and one job a week for the whole clan
   Hooked in by feinschliff.py, which bauen.py runs last.
   ============================================================ */
const FS = { bad: 0, down: false, wsT: 0, born: 0, twT: 0, out: false, neu: false, verT: 0, told: false, wake: null, wakeBusy: false, sPrev: null, dayT: 0, wk: null, wkT: 0, chip: '', open: false };
Object.assign(RVK_ERR, { ecke: 'Dieses Revier gibt es nicht.', eigen: 'Das Revier gehört schon euch.', schutz: 'Das Revier ist gerade geschützt.', wackelt: 'Das Revier wackelt schon.', selbst_welpe: 'Reviere anderer Clans gehen erst ab deiner zweiten Nacht.', zu_schnell: 'Das ging zu schnell hintereinander. Einen Moment.', zu_spaet: 'Zu spät: Das Revier ist schon gefallen oder verteidigt.' });
/* how long ago, in words */
function fsAgo(sec) {
  const d = Math.max(0, rvkNow() - sec), m = Math.round(d / 60), h = Math.round(d / 3600), t = Math.round(d / 86400);
  return d < 90 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : h < 24 ? 'vor ' + h + ' Std.' : t === 1 ? 'gestern' : 'vor ' + t + ' Tagen';
}
const fsSeen = s => !s.gesehen ? '' : rvkNow() - s.gesehen < 120 ? ' · gerade da' : ' · zuletzt ' + fsAgo(s.gesehen);

/* ---------- the connection ---------- */
function fsChip() {
  const el = $('fs-chip'); if (!el) return; const on = G.rvk && G.live && G.mode === 'play';
  const txt = !on ? '' : FS.down ? 'Keine Verbindung zum Server · dein Spiel läuft weiter' : FS.wsT > 8 ? 'Live-Verbindung unterbrochen · verbinde neu' : '';
  if (txt !== FS.chip) { FS.chip = txt; el.textContent = txt; el.hidden = !txt; }
}
/* every answer of the server, good or bad: two bad ones in a row and the sign goes up, the first good one takes it down */
function fsPoll(ok) {
  if (ok) { FS.bad = 0; if (FS.down) { FS.down = false; if (G.rvk && G.live) toast('Wieder verbunden.', 'good'); } }
  else { FS.bad++; if (G.rvk) RVK.t = Math.min(RVK.t, 8); if (FS.bad >= 2) FS.down = true; }
  fsChip();
}
/* the phone woke up, the tab came back, the network returned: ask the server now, and do not wait for the live channel's next try */
function fsBack() {
  if (document.hidden || !G.rvk || !G.live) return; RVK.t = Math.min(RVK.t, .5);
  const ws = NET.ws; if (NET.sb && ws && ws.readyState > 1) { NET.ws = null; clearInterval(NET.beat); }
  if (NET.sb && !NET.ws) { NET.tries = 0; clearTimeout(NET.reT); netSbConnect(); }
}
function fsTick(dt) {
  const live = !!(P && P.rvk && G.live);
  if (live && NET.sb) {
    const ws = NET.ws, up = ws && ws.readyState === 1; FS.wsT = up ? 0 : FS.wsT + dt;
    if (up && performance.now() - (NET.inT || 0) > 70000) try { ws.close(); } catch (e) { }          // open, but nothing came for more than two heartbeats: it is dead, start over
    FS.twT -= dt; if (up && FS.twT <= 0) { FS.twT = 12; netSend({ t: 'e', k: 'tw', b: FS.born }); }
  } else FS.wsT = 0;
  FS.verT -= dt; if (FS.verT <= 0) { FS.verT = 300; fsVer(); }
  if (live) { fsDayTick(dt); fsFavTick(dt); } fsWake(live && G.mode === 'play'); fsChip();
}
/* ---------- one account, one car ----------
   Two devices in the same account would be the same number on the wire, invisible to each other, and would overwrite each other's save.
   Each says when its night began; the one that began earlier ends its night and says why. */
function fsTwin(b) {
  if (!G.rvk || !G.live || FS.out || !FS.born) return;
  if (b && b.k === 'tw' && +b.b > FS.born) { fsKick(); return; }
  const now = performance.now(); if (now > (FS.twSay || 0)) { FS.twSay = now + 3000; netSend({ t: 'e', k: 'tw', b: FS.born }); }          // I am the later one, or he has not said yet: tell him
}
function fsKick() {
  FS.out = true; clearTimeout(RVK.saveT); RVK.q.length = 0;          // the other device has the save now: nothing more goes out from here
  toTitle(); rvkMenu(); rvkMsg('Dein Konto ist gerade auf einem anderen Gerät in die Nacht gestartet. Hier ist die Nacht deshalb beendet.', true); FS.out = false;
}
/* ---------- a new version ----------
   bauen.py stamps this page and puts the same stamp into version.txt next to it. A different stamp there: the game has been updated. */
async function fsVer() {
  if (FS.neu || typeof FS_BUILD !== 'string' || !/^https?:/.test(location.protocol)) return;
  try {
    const r = await fetch('version.txt?' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const v = (await r.text()).trim();
    if (!/^[0-9a-f]{8,40}$/.test(v) || v === FS_BUILD) return; FS.neu = true;
    if (!$('rvk').hidden) rvkPanel(); else if (G.rvk && G.live && !FS.told) { FS.told = true; toast('Es gibt eine neue Version vom Clankrieg. Nach dieser Nacht einmal neu laden.'); }
  } catch (e) { }
}
/* ---------- a phone's screen stays on while you drive ---------- */
function fsWake(want) {
  if (!navigator.wakeLock || FS.wakeBusy || typeof wakeKeep === 'function') return;          // the game underneath does it itself once it has wakeKeep()
  if (want && !FS.wake && !document.hidden) { FS.wakeBusy = true; navigator.wakeLock.request('screen').then(w => { FS.wake = w; w.addEventListener('release', () => { if (FS.wake === w) FS.wake = null; }); }, () => { }).then(() => { FS.wakeBusy = false; }); }
  else if (!want && FS.wake) { const w = FS.wake; FS.wake = null; try { w.release(); } catch (e) { } }
}
/* ---------- the name above another car: his clan in small letters on top, unless he is of my own ---------- */
function fsTag(c2, n, col) {
  const s = NET.sb ? rvkWho(n) : null, c = s && !rvkMate(n) ? rvkClan(s.clan) : null, hex = '#' + col.toString(16).padStart(6, '0');
  c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.lineJoin = 'round'; c2.strokeStyle = 'rgba(11,14,26,.9)';
  const put = (t, y, px, lw, fill) => { c2.font = '600 ' + px + 'px "Barlow Condensed", "Arial Narrow", sans-serif'; c2.lineWidth = lw; c2.strokeText(t, 128, y, 250); c2.fillStyle = fill; c2.fillText(t, 128, y, 250); };
  if (c) { put(c.name.toUpperCase(), 13, 19, 5, '#ebe2bd'); put(n, 42, 32, 7, hex); } else put(n, 32, 34, 7, hex);
}
/* ---------- one job a day, and the flame ----------
   In a clan night the shift goal is the job of the day: the same one for everybody on that day, and it carries over from night to night until
   midnight in Berlin. Done: money, points for the clan, and the flame grows by one. A day left out puts it out.
   The server keeps the flame (ck_tag, supabase-clankrieg-aufgabe.sql); until that is set up, this device counts by itself. */
const FS_DAY = [{ id: 'weak', t: 'Fremde Reviere um 25 % schwächen', n: 25 }, { id: 'deliv', t: '6 Lieferungen', n: 6, s: 'deliv' }, { id: 'fares', t: '5 Fahrgäste', n: 5, s: 'fares' }], FS_PAY = 150;
const fsDate = off => new Date((rvkNow() + (off || 0) * 86400) * 1000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
const fsDayDef = (d, noTaxi) => { const pool = FS_DAY.filter(x => !(noTaxi && x.id === 'fares')); return pool[Math.floor(Date.parse(d) / 864e5) % pool.length]; };
const fsFlame = t => t && (t.last === fsDate() || t.last === fsDate(-1)) ? t.fl | 0 : 0;
/* today's job in this save: a new day starts a new one, the flame stays if yesterday was done */
function fsDay(q) {
  const d = fsDate(), o = q.tag || {}; if (o.d === d && o.id) return o;
  const def = fsDayDef(d, !!(q.seen && q.seen.taxiEnd)); return q.tag = { d, id: def.id, n: 0, ok: false, last: o.last || '', fl: o.fl | 0 };
}
function fsGoal() {
  FS.favT = rnd(40, 90); FS.favN = 0;          // a night begins: the favour comes early
  const t = fsDay(P), def = FS_DAY.find(x => x.id === t.id) || FS_DAY[0]; FS.sPrev = def.s && G.stats ? G.stats[def.s] | 0 : null;
  G.goals = [{ tag: true, done: !!t.ok, g: { id: 'tag', t: def.t, n: def.n, s: def.s, v: () => P.tag ? P.tag.n : 0, pay: FS_PAY } }];
}
function fsLabel() { const el = $('fs-gl'); if (!el) return; const f = P && P.rvk ? fsFlame(P.tag) : 0; el.textContent = P && P.rvk ? 'Tagesauftrag' + (f ? ' · 🔥 ' + f : '') : 'Schichtziel'; }
function fsHit(d) { const t = P && P.tag; if (t && t.id === 'weak' && !t.ok && d > 0) t.n += d; }
function fsDayTick(dt) {
  const it = G.goals && G.goals[0]; if (!it || !it.tag || !P.tag) return;
  const s = it.g.s; if (s && !it.done) { const cur = G.stats[s] | 0; if (FS.sPrev == null || cur < FS.sPrev) FS.sPrev = cur; P.tag.n += cur - FS.sPrev; FS.sPrev = cur; }
  FS.dayT -= dt; if (FS.dayT <= 0) { FS.dayT = 20; if (P.tag.d !== fsDate()) { fsGoal(); renderGoals(); } }          // midnight came while driving
}
async function fsDayDone(it) {
  const t = P.tag, d = fsDate(); t.ok = true; t.fl = (t.last === fsDate(-1) ? t.fl | 0 : 0) + 1; t.last = d;
  G.stats.goalEur += FS_PAY; earn(FS_PAY); sfx('good'); renderGoals(); saveGame();
  const r = await rvkCall('ck_tag', {}); if (r && r.ok && r.flamme > 0) { t.fl = r.flamme; RVK.t = Math.min(RVK.t, 2); }
  if (!G.rvk || P.tag !== t) return; renderGoals(); saveGame();
  banner('Tagesauftrag geschafft', '🔥 ' + t.fl + (t.fl === 1 ? ' Tag' : ' Tage in Folge'), '+' + eur0(FS_PAY) + (r && r.punkte > 0 ? ' · +' + r.punkte + ' Punkte für deinen Clan' : '') + ' · Morgen wieder, dann wächst die Flamme.', 'rank');
}
/* ---------- one job a week for the whole clan (ck_aufgabe): take, shake or defend Reviere, all together ---------- */
async function fsWeek() {
  const r = await rvkCall('ck_aufgabe', {}); if (!r || !r.ok || !Array.isArray(r.wer)) { FS.wk = null; return; }
  FS.wk = r; if (!$('rvk').hidden) rvkPanel();
}
function fsWeekPoll() { const now = performance.now(); if (now < (FS.wkP || 0)) return; FS.wkP = now + 120000; fsWeek().then(fsWeekPay); }          // every couple of minutes while driving
const FS_WPAY = 400;
/* the reward, once a week in every member's own save, the first time he drives after the clan got there */
function fsWeekPay() {
  const w = FS.wk; if (!w || !G.rvk || !G.live || !P || !P.rvk || P.wk === w.woche) return;
  if (w.wer.reduce((a, x) => a + (x.n | 0), 0) < w.ziel) return;
  P.wk = w.woche; earn(FS_WPAY); saveGame(); banner('Clan-Aufgabe geschafft', (rvkMyClan() || { name: 'Dein Clan' }).name, '+' + eur0(FS_WPAY) + ' für jeden im Clan. Sonntag 20 Uhr gibt es eine neue.', 'kiez');
}
/* ---------- another runner through a favour ----------
   Where I am the boss, the Revier has two runners and nobody is waiting to be hired yet, somebody from the Kiez turns up early in the night and needs
   a lift: the favour of the career (pick up in time, drop off without police on your tail), with the pick-up inside that Revier. Done, and the
   person waits at the post to be hired (ck_gefallen keeps the name). Until the server knows that function the name waits in the save and goes out later. */
const fsFavRev = () => { const me = RVK.st && RVK.st.ich; return (me && ECKEN.find(e => e.sv && e.sv.o === me && (e.sv.st | 0) === 2 && !e.sv.g && !(P.gef && P.gef.e === e.id))) || null; };
function fsFavTick(dt) {
  if (P.gef && !FS.gefBusy && performance.now() > (FS.gefT || 0)) fsFavSend();
  if (G.fav || FS.favN >= 2 || G.race || G.heist || G.heat > 0 || DLG || (DUEL.rc && DUEL.rc.st !== 'asked') || (G.rev && (G.rev.atk || G.rev.chase))) return;
  const e = fsFavRev(); if (!e) return; FS.favT -= dt; if (FS.favT > 0) return;
  let s = null; for (let i = 0; i < 30 && !s; i++) { const q = spotNear(rnd(e.bb[0] + 30, e.bb[2] - 30), rnd(e.bb[1] + 30, e.bb[3] - 30)); if (q && revAt(q.x, q.y) === e && hyp(q.x - PL.x, q.y - PL.y) > 90 && !MK.some(m => hyp(m.x - q.x, m.y - q.y) < 40)) s = q; }
  if (!s) { FS.favT = 20; return; }
  const f = pick(FAVORS), r = routeBetween(PL.x, PL.y, s.x, s.y), T = Math.round(clamp((r ? r.dist : 500) / 7 + 30, 70, 150)); FS.favN++; FS.favT = rnd(240, 400);
  G.fav = { f, stage: 'pick', t: T, T, spot: s, rvk: e.id }; G.fav.mk = mkMarker('favor', s, G.fav, 5.2);
  sms(f.who, f.ask); sfx('good'); toast(f.who + ' braucht dich ' + e.in + '. Als Dank läuft ' + f.who + ' danach für dich.', 'good');
  if (!G.gpsPick && !G.gpsMode) { G.gpsPick = G.fav.mk; G.routeT = 0; }
}
/* dropped off: the person is yours */
function fsFavDone(F) {
  const f = F.f, e = ECKEN.find(x => x.id === F.rvk); favOff(); FS.favN = 9; P.gef = { e: F.rvk, who: f.who }; sfx('good'); saveGame();
  say(PL.x, PL.y, f.thanks.split('.')[0] + '.'); banner('Neuer Läufer', f.who, 'Einstellen an deinem Posten ' + (e ? e.in : 'im Revier') + '.', 'ach'); fsFavSend();
}
async function fsFavSend() {
  const g = P.gef; if (!g || FS.gefBusy) return; FS.gefBusy = true; const r = await rvkCall('ck_gefallen', { p_ecke: g.e, p_wer: g.who }); FS.gefBusy = false; FS.gefT = performance.now() + 60000;
  if (!G.rvk || !P || P.gef !== g) return;
  if (r && r.err) { if (r.err !== 'netz' && r.err !== 'unbekannt' && r.err !== 'zu_schnell') { P.gef = null; saveGame(); } return; }          // refused for good (no longer the boss, somebody is waiting already): let it go
  P.gef = null; if (r && r.ecken) { rvkApply(r); rvkRunners(); } saveGame();
}
/* ---------- the clan menu ---------- */
function fsLine(l) {
  const E = id => (ECKEN.find(x => x.id === id) || { n: id || 'ein Revier' }).n, n = E(l.ecke);
  switch (l.art) {
    case 'nimmt': return l.wer + ' holt ' + n + ' von den Banden.';
    case 'wackelt': return l.wer + ' bringt ' + n + ' zum Wackeln' + (l.ziel ? ', Boss dort ist ' + l.ziel : '') + '.';
    case 'faellt': return n + ' fällt an ' + l.wer + (l.ziel ? ', ' + l.ziel + ' war zu langsam' : '') + '.';
    case 'zeit': return l.wer + ' legt ' + ((ECKEN.find(x => x.id === l.ecke) || {}).in || 'in ' + n) + ' eine Zeit von ' + efT(l.wert / 100) + ' vor.';
    case 'rekord': return RK_N[l.ecke] ? l.wer + ' fährt Rekord ' + RK_N[l.ecke].in + ': ' + efT(l.wert / 100) + '.' : '';
    case 'haelt': return l.wer + ' verteidigt ' + n + (l.ziel ? ' gegen ' + l.ziel : '') + '.';
    case 'erwischt': return l.wer + ' wird in ' + n + ' erwischt.';
    case 'gestellt': return l.wer + ' wird in ' + n + ' vom Boss gestellt und rückt alles raus.';
    case 'bunker': return l.wer + ' räumt in ' + n + ' den Bunker aus: ' + l.wert + ' €.';
    case 'knast': return 'Die Polizei nimmt in ' + n + ' einen Läufer von ' + l.wer + ' mit.';
    case 'frei': return l.ziel === 'flucht' ? l.wer + ' holt seinen Läufer raus und hängt die Polizei ab.' : l.wer + ' zahlt Kaution, sein Läufer ist wieder draußen.';
    case 'gefallen': return l.ziel + ' läuft jetzt in ' + n + ' für ' + l.wer + '.';
    case 'fang': return 'Läufer bringen in ' + n + ' ' + l.wert + ' € von ' + l.wer + ' heim.';
    case 'krone': return l.wer + ' ist Clan der Woche.';
    case 'clan_neu': return l.wer + ' gründet den Clan ' + l.ziel + '.';
    case 'clan_bei': return l.wer + ' ist jetzt bei ' + l.ziel + '.';
    case 'clan_raus': return l.wer + ' verlässt ' + l.ziel + '.';
    case 'verfall': return n + ' gehört wieder den Banden, ' + l.wer + ' war zu lange weg.';
  }
  return '';
}
function fsPanel() {
  const B = $('rvk-body'), st = RVK.st, el = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
  if (FS.neu) { const b = el('button', 'rvk-wide fs-neu', 'Neue Version da · jetzt laden'); b.type = 'button'; b.onclick = () => location.reload(); B.prepend(b); }
  const mine = st && rvkAcc() ? rvkMyClan() : null; if (!mine) return;
  const go = B.querySelector('.rvk-go'), bar = (n, z) => { const o = el('div', 'fs-bar'), i = el('b'); i.style.width = Math.round(100 * Math.min(1, n / z)) + '%'; o.append(i); return o; };
  if (go) {
    let q = RVK.p; if (!q) try { q = JSON.parse(localStorage.getItem(rvkKey()) || 'null'); } catch (e) { }
    const d = fsDate(), tg = q && q.tag && q.tag.d === d ? q.tag : null, def = tg ? FS_DAY.find(x => x.id === tg.id) : fsDayDef(d, !!(q && q.seen && q.seen.taxiEnd)), fl = fsFlame(q && q.tag), ok = !!(tg && tg.ok);
    const box = el('div', 'fs-job' + (ok ? ' ok' : '')), h = el('div', 'fs-job-h'); h.append(el('span', '', 'Tagesauftrag'), el('b', '', fl ? '🔥 ' + fl : ''));
    const l = el('div', 'fs-job-t'); l.append(el('span', '', def.t), el('b', '', ok ? 'erledigt' : Math.min(def.n, tg ? tg.n : 0) + '/' + def.n)); box.append(h, l, bar(ok ? 1 : tg ? tg.n : 0, def.n)); go.before(box);
    const w = FS.wk; if (w && w.woche === st.runde.woche) {
      const n = w.wer.reduce((a, x) => a + (x.n | 0), 0), done = n >= w.ziel, b2 = el('div', 'fs-job' + (done ? ' ok' : '')), h2 = el('div', 'fs-job-h'); h2.append(el('span', '', 'Clan-Aufgabe der Woche'), el('b', '', done ? '+' + eur0(FS_WPAY) + ' für jeden' : ''));
      const l2 = el('div', 'fs-job-t'); l2.append(el('span', '', w.ziel + ' Reviere holen oder verteidigen'), el('b', '', done ? 'geschafft' : n + '/' + w.ziel));
      b2.append(h2, l2, bar(n, w.ziel), el('small', '', w.wer.map(x => x.name + ' ' + (x.n | 0)).join(' · '))); go.before(b2);
      for (const x of w.wer) if (x.flamme > 0 && x.name !== st.ich) for (const r of B.querySelectorAll('.rvk-row b')) if (r.textContent.split(' · ')[0] === x.name) { r.textContent += ' 🔥 ' + x.flamme; break; }
    }
    if (performance.now() > FS.wkT) { FS.wkT = performance.now() + 20000; fsWeek(); }
  }
  /* the long explanation at the end goes behind one line; whoever wants it opens it, and it stays open while the menu is */
  const ps = []; for (let x = B.lastElementChild; x && x.tagName === 'P' && x.className === 'o-note'; x = x.previousElementSibling) ps.unshift(x);
  if (ps.length) { const d = el('details', 'fs-fold'); d.open = FS.open; d.ontoggle = () => { FS.open = d.open; }; d.append(el('summary', '', 'So funktioniert der Clankrieg')); ps[0].before(d); for (const p of ps) d.append(p); }
  /* what happened in the city lately, newest first */
  const rows = (st.log || []).slice().reverse().map(l => [fsLine(l), l.at]).filter(r => r[0]).slice(0, 6);
  if (rows.length) {
    const f = document.createDocumentFragment(); f.append(el('div', 'lab', 'Zuletzt in der Stadt'));
    for (const r of rows) { const p = el('p', 'fs-news'); p.append(el('span', '', r[0]), el('small', '', fsAgo(r[1]))); f.append(p); }
    const d = B.querySelector('.fs-fold'); if (d) d.before(f); else B.append(f);
  }
  /* a clan without a Revier: the three steps to the first one, right above the button */
  if (go && !st.ecken.some(k => k.o && rvkMate(k.o))) {
    const o = el('ol', 'fs-steps'); for (const t of ['Nacht starten und in ein Revier der Banden fahren. Auf der Karte siehst du, wem was gehört.', 'Dort Bestellungen ausliefern und die Läufer der Bande abziehen. Jedes Mal hält die Bande das Revier weniger fest.', 'Bei 0 % gehört es euch, und du bist dort Boss.']) o.append(el('li', '', t));
    go.before(el('div', 'lab', 'Euer erstes Revier'), o);
  }
}
addEventListener('online', fsBack); document.addEventListener('visibilitychange', fsBack); addEventListener('pageshow', fsBack);
