/* ============================================================
   FEINSCHLIFF: the small things an online game does without being asked. Nothing here changes a rule.
   - the connection: the live channel comes back by itself for as long as the night lasts, at once when the phone wakes up or the
     network returns, and a small sign says so while the server cannot be reached
   - one account, one car: whoever starts a night on a second device ends the night on the first one
   - a new version of the game: said in the menu, with a button that loads it
   - the clan menu: what happened in the city lately, who was here when, first steps for a clan without a Revier, the rules folded away
   - the name above another car carries his clan; a phone's screen stays on while you drive
   Hooked in by feinschliff.py, which bauen.py runs last.
   ============================================================ */
const FS = { bad: 0, down: false, wsT: 0, born: 0, twT: 0, out: false, neu: false, verT: 0, told: false, wake: null, wakeBusy: false, chip: '', open: false };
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
  fsWake(live && G.mode === 'play'); fsChip();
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
  if (!navigator.wakeLock || FS.wakeBusy) return;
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
  const go = B.querySelector('.rvk-go');
  if (go && !st.ecken.some(k => k.o && rvkMate(k.o))) {
    const o = el('ol', 'fs-steps'); for (const t of ['Nacht starten und in ein Revier der Banden fahren. Auf der Karte siehst du, wem was gehört.', 'Dort Bestellungen ausliefern und die Läufer der Bande abziehen. Jedes Mal hält die Bande das Revier weniger fest.', 'Bei 0 % gehört es euch, und du bist dort Boss.']) o.append(el('li', '', t));
    go.before(el('div', 'lab', 'Euer erstes Revier'), o);
  }
}
addEventListener('online', fsBack); document.addEventListener('visibilitychange', fsBack); addEventListener('pageshow', fsBack);
