/* ---------- record laps (Rekordstrecken) ----------
   Two laps that are always there. The best time drives along as a ghost car, whether its owner is online or not, and everybody drives the same loan car.
   Whoever likes puts 50 euros into the pot of the lap first and gets the whole pot if the record falls. The city adds a bit every day.
   The run itself is the one of fahrt.js; times, ghosts and pots are kept by the server (ck_rekord, ck_rekord_los, ck_rekord_fertig in supabase-clankrieg.sql). */
/* start (also the finish), then the gates; the same gates stand in the SQL (ck_rekord_strecken), which checks that a run went through them */
const RK_KURS = {
  kast: [[-553,-504],[-495,-406],[-506,-268],[-669,-381],[-751,-605],[-612,-603]],
  allee: [[649,-748],[303,-458],[487,-181],[920,-411],[825,-743]]
};
const RK_N = { kast: { n: 'Kastanienrunde', in: 'auf der Kastanienrunde', m: '1,2 km, eng' }, allee: { n: 'Alleenring', in: 'auf dem Alleenring', m: '2,1 km, schnell' } };
const RK = { f: {}, t: 0, mk: {}, want: '', loading: false };
MKCOL.rekord = 0xc6ff2e; MKCSS.rekord = '#c6ff2e'; MKSQ.rekord = 1; USE_N.rekord = 'Rekordstrecke';
const rkMine = i => i.von === RVK.st.ich, rkWho = i => !i.von ? 'die Vorgabe' : rkMine(i) ? 'von dir' : 'von ' + i.von;
/* money that goes into the pot or comes out of it is written down at once: during a run nothing else is saved */
function rkCash(d) { G.money = Math.max(0, G.money + d); P.money = Math.round(G.money * 100) / 100; rvkSave(); }
async function rkLoad() {
  if (RK.loading) return; RK.loading = true; RK.t = 180; const r = await rvkCall('ck_rekord', {}); RK.loading = false;
  if (r.err || !Array.isArray(r.f)) return; for (const i of r.f) if (RK_KURS[i.s]) RK.f[i.s] = i; rkMarks(); if (!$('rvk').hidden) rvkPanel();
}
function rkMarks() {
  if (!G.rvk || !G.live || EF.on) return;
  for (const s in RK.f) { if (RK.mk[s] && MK.includes(RK.mk[s])) continue; const q = spotNear(RK_KURS[s][0][0], RK_KURS[s][0][1]); RK.mk[s] = mkMarker('rekord', q, { s, name: RK_N[s].n }, 5.4); if (hyp(q.x - PL.x, q.y - PL.y) < 9) RK.mk[s].cool = true; }
}
function rkWatch(dt) {
  RK.t -= dt; if (RK.t <= 0) rkLoad(); rkMarks();
  if (RK.want && G.mode === 'play' && !DLG && !EF.busy && !EF.want && G.t > 1 && RK.f[RK.want]) { const s = RK.want; RK.want = ''; rkOffer(s); }
}
/* the window at the pillar: record, my best, the pot, and whether to put something in */
function rkOffer(s) {
  const i = RK.f[s], why = efWhy(); if (!i) { rkLoad(); return; } if (why) { toast(why, 'bad'); return; }
  const mine = i.von && rkMine(i), bar = G.money >= i.einsatz, more = i.top.length > 1 ? i.top.map((q, k) => (k + 1) + '. ' + q[0] + ' ' + efT(q[1])).join(' · ') : i.mein && !mine ? 'Deine Bestzeit: ' + efT(i.mein) : '';
  const opts = mine ? [{ label: 'Losfahren', sub: 'Rekord verbessern', fn: () => rkGo(s, 0) }] : [
    { label: eur0(i.einsatz) + ' setzen', sub: i.mal < 1 ? 'morgen wieder' : bar ? 'Rekord = ' + eur0(i.topf + i.einsatz) + ' für dich' : 'so viel hast du nicht dabei', dis: !bar || i.mal < 1, fn: () => rkGo(s, i.einsatz) }, { label: 'Ohne Einsatz fahren', sub: 'nur für den Rekord', fn: () => rkGo(s, 0) }];
  dialog({ kind: 'race', gold: true, tag: 'Rekordstrecke · ' + RK_N[s].m, title: RK_N[s].n,
    text: mine ? 'Der Rekord gehört dir. Leg die Latte höher, bevor dich jemand schlägt. Im Topf liegen ' + eur0(i.topf) + ' für den, der es schafft.'
      : 'Fahr gegen ' + (i.von ? 'den Geisterwagen von ' + i.von : 'die Vorgabe, noch hält keiner den Rekord') + '. Alle fahren das gleiche Leihauto. Im Topf liegen ' + eur0(i.topf) + '.',
    warn: ['Rekord: ' + efT(i.zeit), rkWho(i) + (i.von ? ', gilt bis ' + rkDay(i.bis) : '') + (i.ewig && i.ewig < i.zeit ? ' · beste Zeit aller Zeiten: ' + efT(i.ewig) + ' von ' + i.ewig_von : '')],
    meta: more, opts: opts.concat([{ label: 'Nicht jetzt', esc: 1, fn: () => { } }]) });
}
const rkDay = s => new Date(s * 1000).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' });
async function rkGo(s, e) {
  if (EF.busy) return; const why = EF.on ? '' : efWhy(); if (why) { toast(why, 'bad'); return; }
  EF.busy = true; G.freeze = Math.max(G.freeze, 3); const res = await rvkCall('ck_rekord_los', { p_strecke: s, p_einsatz: e }); EF.busy = false;
  if (!G.rvk || !G.live) return;
  if (res.err || !res.f) {          // somebody else's record became mine meanwhile, or the day's stakes are used up: the window says what goes now
    G.freeze = 0; toast(RVK_ERR[res.err] || 'Das hat nicht geklappt.', 'bad'); if (EF.on) efStop(); RK.t = 0; return;
  }
  if (e) rkCash(-e); RK.f[s] = Object.assign({}, res.f, { weg: undefined });
  const r = { id: s, n: RK_N[s].n }, x = { rpc: 'ck_rekord_fertig', tag: 'Rekordstrecke', ziel: 'Rekord ', sagt: 'Rekord: ', e, quit: rkQuit, done: rkResult };
  if (!efStart(r, { id: res.id, f: Object.assign({ ziel: res.f.zeit }, res.f) }, RK_KURS[s], x)) { efStop(); toast('Die Strecke lässt sich hier nicht aufbauen. Lade die Seite neu.', 'bad'); }
}
function rkQuit(R) {
  dialog({ kind: 'race', tag: 'Rekordstrecke', title: 'Fahrt abbrechen?', text: R.x.e ? 'Deine ' + eur0(R.x.e) + ' bleiben dann im Topf.' : 'Du hast nichts gesetzt, du verlierst nichts.', opts: [{ label: 'Weiterfahren', sub: 'Die Uhr läuft', esc: 1, fn: () => { } }, { label: 'Von vorn', sub: R.x.e ? 'ohne Einsatz' : '', fn: () => rkGo(R.r.id, 0) }, { label: 'Abbrechen', fn: () => efStop() }] });
}
function rkResult(R, res, t) {
  const s = R.r.id, i = R.i, f = RK.f[s] = res.f, d = t - i.zeit, best = !res.rekord && f.mein != null && Math.abs(f.mein - t) < .006 && (i.mein == null || t < i.mein), g = +res.gewinn || 0; if (g) rkCash(g);
  const again = f.von && rkMine(f) ? { label: 'Nochmal', sub: 'Rekord verbessern', fn: () => rkGo(s, 0) } : { label: 'Nochmal ohne Einsatz', fn: () => rkGo(s, 0) }, bet = !(f.von && rkMine(f)) && f.mal > 0 && G.money >= f.einsatz ? [{ label: 'Nochmal, ' + eur0(f.einsatz) + ' setzen', sub: 'Rekord = ' + eur0(f.topf + f.einsatz) + ' für dich', fn: () => rkGo(s, f.einsatz) }] : [];
  const text = res.rekord ? (g ? 'Der ganze Topf gehört dir: ' + eur0(g) + '. ' : R.x.e || i.von === RVK.st.ich ? '' : 'Du hattest nichts gesetzt, die ' + eur0(f.topf) + ' im Topf bleiben liegen. ') + 'Ab jetzt fahren alle gegen deinen Geisterwagen.'
    : (best ? 'Aber deine neue Bestzeit. ' : '') + 'Der Rekord bleibt bei ' + efT(f.zeit) + (f.von ? ' ' + rkWho(f) : '') + '.' + (R.x.e ? g ? ' Jemand war während deiner Fahrt schneller, du bekommst deinen Einsatz zurück.' : ' Deine ' + eur0(R.x.e) + ' liegen jetzt im Topf.' : '');
  setTask(''); if (res.rekord) { winBurst(0); sfx('win', g ? 1 : 0); } else sfx('bad'); if (g) pop('+' + eur0(g), 'plus');
  dialog({ kind: 'race', gold: true, tag: 'Rekordstrecke · ' + R.r.n, title: res.rekord ? (res.ewig && i.ewig ? 'Beste Zeit aller Zeiten!' : 'Neuer Rekord!') : d < .05 ? 'Hauchdünn daneben' : efD(d) + ' zu langsam', text,
    warn: ['Deine Zeit: ' + efT(t), (res.rekord ? 'vorher ' : 'Rekord ') + efT(i.zeit) + (i.von ? ' ' + rkWho(i) : ', die Vorgabe')], opts: bet.concat([again, { label: 'Zurück in die Nacht', esc: 1, fn: () => { efStop(); rkMarks(); saveGame(); } }]) });
}
/* in the clan menu: one row for each lap, with a button that leads straight to its window */
function rkPanel(add, btn) {
  const L = Object.keys(RK_KURS).filter(s => RK.f[s]); if (!L.length) return; add('div', 'lab', 'Rekordstrecken');
  for (const s of L) {
    const i = RK.f[s], row = add('div', 'rvk-row'), dot = add('i', '', null, row), t = add('div', '', null, row); dot.style.background = MKCSS.rekord;
    add('b', '', RK_N[s].n + ' · ' + efT(i.zeit) + ' ' + (i.von ? rkWho(i) : 'Vorgabe'), t); add('span', '', eur0(i.topf) + ' im Topf' + (i.mein && !(i.von && rkMine(i)) ? ' · deine Bestzeit ' + efT(i.mein) : ''), t);
    btn('Fahren', () => { RK.want = s; rvkPlay().then(() => { if (!G.live) RK.want = ''; }); }, '', row);
  }
}
