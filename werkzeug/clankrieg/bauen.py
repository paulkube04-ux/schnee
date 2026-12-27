# Baut clans/index.html aus online/index.html: Das Clan-Modul (modul.js) ersetzt das Runden-Modul, dazu die Stellen drumherum.
# Aufruf im Repo: python3 werkzeug/clankrieg/bauen.py   · bricht ab, wenn eine Stelle in online/index.html nicht mehr passt.
import os
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.normpath(os.path.join(H, '..', '..')) + os.sep
s = open(R + 'online/index.html', encoding='utf-8').read()
mod = open(os.path.join(H, 'modul.js'), encoding='utf-8').read()
n = [0]
def rep(old, new, count=1):
    global s
    c = s.count(old)
    assert c == count, ('erwartet %d, gefunden %d: %s' % (count, c, old[:90]))
    s = s.replace(old, new); n[0] += 1

# 1. the module
a = s.index('   REVIERKAMPF: a round of two to eight friends'); a = s.rindex('/* ====', 0, a)
b = s.index('/* the career page: every territory, who holds it')
s = s[:a] + mod + s[b:]

# 2. title, screen header
rep('Online-Version · V3.3 · Ab 18 · Satire', 'Clankrieg · Testversion · Ab 18 · Satire')
rep('<button type="button" id="t-rvk">Mit Freunden</button>', '')
rep('<p id="start-why" hidden></p>', '<p id="start-why" hidden></p>\n      <button type="button" id="t-rvk" class="t-clan"><b>Clankrieg online</b><small>Clan gründen oder beitreten, Reviere holen</small></button>')
rep('<h2>Revierkampf</h2>', '<h2>Clankrieg</h2>')
rep('#start-why { margin: 6px 0 0;', '.t-clan { display: block; width: 100%; margin-top: 8px; background: rgba(75, 227, 164, .1); color: var(--mint); border: 1px solid var(--mint); border-radius: 4px; padding: 7px 14px 8px; font-family: var(--f-u); text-align: center; } .t-clan b { display: block; font-size: 21px; letter-spacing: .03em; } .t-clan small { display: block; font-size: 13px; opacity: .85; }\n#duel-btn { position: absolute; bottom: 46px; left: 50%; transform: translateX(-50%); pointer-events: auto; padding: 9px 20px 10px; font: 700 18px var(--f-u); letter-spacing: .02em; color: #10130c; background: var(--mint); border: 0; border-radius: 22px; box-shadow: 0 0 22px rgba(75, 227, 164, .4); white-space: nowrap; touch-action: manipulation; } #duel-btn:disabled { background: #3a3f55; color: var(--ivory); box-shadow: none; }\n#duel-cnt { position: absolute; top: 34%; left: 50%; transform: translate(-50%, -50%); font: 700 130px var(--f-u); color: #fff; text-shadow: 0 0 34px rgba(0, 0, 0, .85), 0 0 8px rgba(0, 0, 0, .9); pointer-events: none; }\n#start-why { margin: 6px 0 0;')
rep('<div id="net-chip" hidden></div>', '<div id="net-chip" hidden></div><button type="button" id="duel-btn" hidden></button><div id="duel-cnt" hidden></div>')

# 3. boot: the invitation link
rep("{ const rc = new URLSearchParams(location.search).get('runde'); if (rc) rvkMenu(rc); }", "{ const rc = +new URLSearchParams(location.search).get('clan'); if (rc > 0) rvkMenu(rc); }")

# 4. territory code
rep("rvkCall('rk_erwischt', { p_ecke: r.id })", "rvkCall('ck_erwischt', { p_ecke: r.id })")
rep("const revMineTxt = r => r.crew === 'du' ? 'Zuhause' : (G.rvk ? 'Deine Ecke' : 'Dein Revier') + (revWob(r) ? ' · wackelt' : '');", "const revMineTxt = r => r.crew === 'du' ? 'Zuhause' : G.rvk ? rvkMineTxt(r) : 'Dein Revier' + (revWob(r) ? ' · wackelt' : '');")
rep("wackelt weiter und fällt ' + rvkWhen(r.sv.w + rvkRule('fall_h') * 3600) + ', wenn du sie bis dahin nicht verteidigst.'", "wackelt weiter und fällt ' + rvkWhen(r.sv.w + rvkRule('fall_h') * 3600) + ', wenn ihr es bis dahin nicht verteidigt.'")
rep("const hm = G.rvk && ECKEN.find(e => e.crew === 'du'),", "const hm = G.rvk && (ECKEN.find(e => e.sv && RVK.st && e.sv.o === RVK.st.ich) || ECKEN.find(e => revMine(e))),")

# 5. pause menu: invite into the clan
rep("$('p-net').textContent = NET.room ? 'Einladungslink kopieren · Raum ' + NET.room : 'Freunde einladen (online)';", "$('p-net').textContent = NET.room ? 'Einladungslink kopieren · Raum ' + NET.room : 'Freunde einladen (online)'; if (G.rvk) { const c = rvkMyClan(); $('p-net').hidden = !c || c.n >= rvkRule('clan_max'); $('p-net').textContent = 'Freund in den Clan einladen'; }")
rep("$('p-net').onclick = () => netInvite();", "$('p-net').onclick = () => G.rvk ? rvkInvite($('p-net')) : netInvite(); $('duel-btn').onclick = () => duelAsk();")

# 6. live: colours by clan, more numbers, what the others' police does, the alarm
rep("const netCol = id => NET.sb ? (RVK_COL[id - 1] || RVK_COL[0]) : NET_COL[(id - 1) % NET_COL.length];", "const netCol = id => NET.sb ? rvkPeerCol(id) : NET_COL[(id - 1) % NET_COL.length];")
rep("if (id < 1 || id > 8 || id === NET.id) return; netSbMsg(", "if (id < 1 || id > 99 || id === NET.id) return; netSbMsg(")
rep("if (!DUEL.told) { DUEL.told = true; sms('Kiez-Funk', s.name + ' ist gerade auch unterwegs. Neben ihm hupen: Wettrennen um bis zu 100 €. Ihn rammen: du ziehst ihm 10 % vom Bargeld ab.'); }", "if (!p.told) { p.told = true; const c = rvkClan(s.clan); sms('Kiez-Funk', rvkMate(s.name) ? s.name + ' aus deinem Clan ist gerade auch unterwegs. Seid ihr nah beieinander, erscheint unten der Knopf „Rennen“.' : s.name + (c ? ' von ' + c.name : '') + ' ist gerade auch unterwegs. Rammst du ihn, ziehst du ihm 10 % vom Bargeld ab. Nah dran erscheint unten der Knopf „Rennen“.'); }")
rep("if (ev === 's') netMsg({ t: 's', id, d: b.d });", "if (ev === 's') netMsg({ t: 's', id, d: b.d, c: b.c, j: b.j });")
rep("else if (ev === 'e') { if (b.k === 'horn') netMsg({ t: 'e', id, k: 'horn' }); else duelMsg(p, b); }", "else if (ev === 'e') { if (b.k === 'horn') netMsg({ t: 'e', id, k: 'horn' }); else if (b.k === 'hit') rvkLive(p, String(b.e)); else duelMsg(p, b); }")
rep("dk: d[6] | 0 }); if (p.q.length > 8) p.q.shift(); } }", "dk: d[6] | 0 }); if (p.q.length > 8) p.q.shift(); p.ct = Array.isArray(m.c) ? m.c.slice(0, 3).filter(t => Array.isArray(t) && t.length >= 3) : []; p.ctT = performance.now(); p.j = m.j ? 1 : 0; } }")
rep("function netDrop(id) { const p = NET.peers.get(id); if (!p) return; if (p.g) {", "function netDrop(id) { const p = NET.peers.get(id); if (!p) return; if (p.cg) for (const c of p.cg) scene.remove(c.m); if (p.g) {")
rep("netSend({ t: 's', d: [Math.round(PL.x * 10), Math.round(PL.y * 10), Math.round(PL.a * 100), Math.round(PL.vx * 10), Math.round(PL.vy * 10), Math.round((PL.z || 0) * 10), PL.deck ? 1 : PL.fall ? 2 : 0] }); }",
    "const pk = { t: 's', d: [Math.round(PL.x * 10), Math.round(PL.y * 10), Math.round(PL.a * 100), Math.round(PL.vx * 10), Math.round(PL.vy * 10), Math.round((PL.z || 0) * 10), PL.deck ? 1 : PL.fall ? 2 : 0] }; if (NET.sb) { const c = netCops(); if (c.length) pk.c = c; if (GAR && GAR.stoer) pk.j = 1; } netSend(pk); }")
rep("if (!last || now - last.t > (NET.sb ? 5000 : 3000) || !show) { p.g.visible = false; continue; }", "if (!last || now - last.t > (NET.sb ? 5000 : 3000) || !show) { p.g.visible = false; netCopsShow(p, dt, false); continue; }")
rep("    place(p.g, p.x, p.y, p.a, p.z); p.g.visible = true;\n", "    place(p.g, p.x, p.y, p.a, p.z); p.g.visible = true; netCopsShow(p, dt, true);\n")
rep("function netFrame(dt) {\n  if (!NET.ws) return; if (NET.sb) duelTick();", "function netFrame(dt) {\n  if (!NET.ws) { if (DUEL.shown) duelBtn(); return; } if (NET.sb) { duelTick(); duelBtn(); }")
rep("/* the others on the minimap, pinned to the rim when they are further away */", """/* the police that is after me goes out with my position, so the others see who is chasing me: up to three cars, drawn on their screens only */
function netCops() { const o = []; for (const c of COPS) if (c.on && c.mode === 'chase' && o.length < 3 && hyp(c.x - PL.x, c.y - PL.y) < 170) o.push([Math.round(c.x * 10), Math.round(c.y * 10), Math.round(c.a * 100), c.civ && !c.revealed ? 1 : 0]); return o; }
function netCopMesh() { const g = carModel(0, 0xc4ccd6, false), bar = new THREE.Mesh(new THREE.BoxGeometry(.34, .2, 1.4), M_BLUE); bar.position.set(-.3, 1.66, 0); g.add(bar); g.userData.bar = bar; g.visible = false; return g; }
function netCopsShow(p, dt, on) {
  const now = performance.now(), ct = on && p.ct && now - (p.ctT || 0) < 1600 ? p.ct : []; if (!p.cg) { if (!ct.length) return; p.cg = []; }
  for (let i = 0; i < Math.max(ct.length, p.cg.length); i++) {
    const t = ct[i]; let c = p.cg[i]; if (!t) { if (c) c.m.visible = false; continue; }
    const x = t[0] / 10, y = t[1] / 10, a = t[2] / 100; if (!c) c = p.cg[i] = { m: netCopMesh(), x, y, a };
    const k = c.m.visible ? clamp(dt * 9, 0, 1) : 1; c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.a += angDiff(a, c.a) * k; place(c.m, c.x, c.y, c.a); c.m.userData.bar.visible = !t[3] && (now % 500) < 320; c.m.visible = true;
  }
}
/* the others on the minimap, pinned to the rim when they are further away */""")

# 6b. second step: radar and jammer on the car, a post in every Revier, guards by security level
rep("  { k: 'tool', n: 'Werkzeugfach', d: ['Platz für 3 Werkzeugkoffer', 'Platz für 4 Werkzeugkoffer', 'Platz für 5 Werkzeugkoffer'], p: [100, 250, 500] },\n];",
    "  { k: 'tool', n: 'Werkzeugfach', d: ['Platz für 3 Werkzeugkoffer', 'Platz für 4 Werkzeugkoffer', 'Platz für 5 Werkzeugkoffer'], p: [100, 250, 500] },\n  { k: 'ortung', rvk: 1, n: 'Radar', e: 'dein Clan ist immer zu sehen', d: ['Andere Clans auf der Karte bis 400 m statt 150 m', 'Andere Clans in der ganzen Stadt'], p: [350, 900] },\n  { k: 'stoer', rvk: 1, n: 'Störsender', d: ['Fremdes Radar sieht dich erst ab 150 m, der Alarm in fremden Revieren geht erst beim zweiten Mal los'], p: [700] },\n];")
rep("XUP.map(u => upRow(u, GAR[u.k], 'ex')).join('')", "XUP.filter(u => !u.rvk || (P && P.rvk)).map(u => upRow(u, GAR[u.k] | 0, 'ex')).join('')")
rep("funk: 0, blitz: 0, cup: 0, tool: 0, radio: {}", "funk: 0, blitz: 0, cup: 0, tool: 0, ortung: 0, stoer: 0, radio: {}")
rep("g.anwalt = int(G0.anwalt, 0, 2, 0);", "g.anwalt = int(G0.anwalt, 0, 2, 0); g.ortung = int(G0.ortung, 0, 2, 0); g.stoer = int(G0.stoer, 0, 1, 0);")
rep("runner: 0xff3b5c, fight: 0xff2a2a }, _mkmat = {};", "runner: 0xff3b5c, fight: 0xff2a2a, posten: 0xff9f43 }, _mkmat = {};")
rep("const MKSQ = { depot: 1, werk: 1, spaeti: 1, lager: 1, gross: 1, bank: 1 };", "const MKSQ = { depot: 1, werk: 1, spaeti: 1, lager: 1, gross: 1, bank: 1, posten: 1 };")
rep("if (m.type === 'fight') return m.ref.name;", "if (m.type === 'fight') return m.ref.name; if (m.type === 'posten') return 'Dein Posten: ' + m.ref.n;")
rep("else if (m.type === 'fight') dlgFight(); else if (m.type === 'favor')", "else if (m.type === 'fight') dlgFight(); else if (m.type === 'posten') rvkPost(m.ref); else if (m.type === 'favor')")
rep("abzStart(c, r.id, R.aggro[c] > 2 ? 2 : 1);", "abzStart(c, r.id, Math.min(G.rvk ? rvkGuards(r) : 3, R.aggro[c] > 2 ? 2 : 1));")
rep("revHit(r, 5); if (!revMine(r)) abzStart(r.crew, r.id, 3);", "revHit(r, 5); if (!revMine(r)) abzStart(r.crew, r.id, G.rvk ? rvkGuards(r) : 3);")
rep("for (const p of NET.peers.values()) { if (!p.g || !p.g.visible) continue; const q = tx(p.x, p.y, true);", "for (const p of NET.peers.values()) { if (!p.g || !p.g.visible || !rvkSees(p)) continue; const q = tx(p.x, p.y, true);")

# 7. duels: a button instead of the horn, a countdown, nobody robs his own clan, caught in their Revier
rep("let n = 0; if (NET.ws && !CTX2) { netSend({ t: 'e', k: 'horn' }); duelHonk(); }", "let n = 0; if (NET.ws && !CTX2) { netSend({ t: 'e', k: 'horn' }); duelHonk(); }")
a = s.index("function duelRobbed(p) {"); b = s.index("/* every frame: say where I am, glide the others")
s = s[:a] + r'''function duelRobbed(p) {
  const now = performance.now(); if (now < DUEL.robT || !G.rvk || rvkMate(p.n)) return; DUEL.robT = now + 60000;          // once a minute at most, so nobody gets milked; and nobody robs his own clan
  const r = revAt(PL.x, PL.y);          // rammed in a Revier of his clan while I was at work there: caught, it recovers
  if (r && r.sv && r.sv.o && !r.sv.w && rvkSame(p.n, r.sv.o) && revHold(r) < 100) { P.rvh[r.id] = Math.min(100, revHold(r) + rvkRule('erwischt')); rvkCall('ck_erwischt', { p_ecke: r.id }); toast(p.n + ' hat dich in seinem Revier erwischt: ' + r.n + ' erholt sich auf ' + P.rvh[r.id] + ' %.', 'bad'); }
  if (G.money < 20) return;
  const amt = clamp(Math.round(G.money * .1 / 10) * 10, 20, 150); G.money -= amt; netSend({ t: 'e', k: 'rob', to: p.id, a: amt });
  toast(p.n + ' hat dich gerammt und dir ' + eur0(amt) + ' abgezogen.', 'bad'); sfx('bad'); rumble(1, 1, 300);
}
function duelMsg(p, m) {
  if (!m || m.to !== NET.id || !G.rvk || !G.live) return; const now = performance.now(), rc = DUEL.rc;
  if (m.k === 'rob') { if (now < (p.robT || 0)) return; p.robT = now + 50000; const a = clamp(Math.round(+m.a || 0), 0, 150); if (a > 0) { G.money += a; toast('Du hast ' + p.n + ' ' + eur0(a) + ' abgezogen.', 'good'); sfx('good'); } return; }
  if (m.k !== 'rc') return;
  if (m.w === 'ask') {
    const z = ECKEN.find(e => e.id === m.z), bet = clamp(Math.round(+m.bet || 0), 10, 100);
    if (rc || !z || G.mode !== 'play' || G.money < bet) { duelSay(p.id, 'no'); return; }
    DUEL.rc = { id: p.id, z: z.id, bet, st: 'asked', until: now + 15000 }; toast(p.n + ' fordert dich zum Rennen um ' + eur0(bet) + '. Knopf unten drücken oder hupen: annehmen.', 'good'); sfx('good');
  }
  else if (!rc || rc.id !== p.id) return;
  else if (m.w === 'yes' && rc.st === 'sent') duelGo(rc);
  else if (m.w === 'no' && rc.st === 'sent') { DUEL.rc = null; toast(p.n + ' will gerade kein Rennen.'); }
  else if (m.w === 'fin' && rc.st === 'go') duelEnd(false, p);
  else if (m.w === 'off' && (rc.st === 'go' || rc.st === 'count')) duelStop(p.n + ' ist aus dem Rennen raus. Niemand zahlt.');
}
/* the friend who is near enough for a race */
function duelNear() { let best = null, bd = 45; for (const p of NET.peers.values()) { if (!p.g || !p.g.visible) continue; const d = hyp(p.x - PL.x, p.y - PL.y); if (d < bd) { bd = d; best = p; } } return best; }
/* my horn accepts the race I was offered; offering one is the button's job */
function duelHonk() { const rc = DUEL.rc; if (rc && rc.st === 'asked') duelAsk(); }
/* the button: accept the race I was offered, or offer one to the friend next to me */
function duelAsk() {
  if (!NET.sb || !G.rvk || !G.live || G.mode !== 'play') return; const now = performance.now(), rc = DUEL.rc;
  if (rc && rc.st === 'asked') { if (now < rc.until && NET.peers.has(rc.id)) { duelSay(rc.id, 'yes'); duelGo(rc); } return; }
  if (rc || now < DUEL.askT) return;
  const best = duelNear(), bet = Math.min(100, Math.floor(G.money / 10) * 10); if (!best || bet < 10) return;
  const far = e => hyp(e.x - PL.x, e.y - PL.y), c = ECKEN.filter(e => far(e) > 450 && far(e) < 1100), z = c.length ? pick(c) : ECKEN.slice().sort((a, b) => far(b) - far(a))[0];
  DUEL.askT = now + 15000; DUEL.rc = { id: best.id, z: z.id, bet, st: 'sent', until: now + 16000 }; duelSay(best.id, 'ask', { z: z.id, bet });
  toast('Rennen angeboten: gegen ' + best.n + ' um ' + eur0(bet) + '. Nimmt er an, geht es los.');
}
/* what the button says right now; it is only there while it can do something */
function duelBtn() {
  const el = $('duel-btn'), rc = DUEL.rc, now = performance.now(); let txt = '', off = false;
  if (NET.sb && NET.ws && G.live && G.mode === 'play' && G.rvk) {
    if (rc && rc.st === 'asked' && now < rc.until) { const p = NET.peers.get(rc.id); txt = (p ? p.n : 'Jemand') + ' fordert dich · Rennen um ' + eur0(rc.bet) + ' · Annehmen'; }
    else if (rc && rc.st === 'sent') { txt = 'Warte auf Antwort …'; off = true; }
    else if (!rc && now >= DUEL.askT) { const p = duelNear(), bet = Math.min(100, Math.floor(G.money / 10) * 10); if (p && bet >= 10) txt = 'Rennen gegen ' + p.n + ' · ' + eur0(bet); }
  }
  if (DUEL.shown !== txt) { DUEL.shown = txt; el.textContent = txt; el.hidden = !txt; el.disabled = off; }
  const cn = $('duel-cnt'), ct = rc && rc.st === 'count' ? String(Math.max(1, Math.ceil((rc.go - now) / 1000))) : rc && rc.st === 'go' && now < rc.go + 900 ? 'Los!' : '';
  if (DUEL.cnt !== ct) { DUEL.cnt = ct; cn.textContent = ct; cn.hidden = !ct; if (ct) sfx(ct === 'Los!' ? 'good' : 'click'); }
}
/* both said yes: three seconds to line up, and only then the finish is shown, so nobody gets a head start */
function duelGo(rc) { rc.st = 'count'; rc.go = performance.now() + 3000; rc.until = rc.go + 240000; const p = NET.peers.get(rc.id); toast('Rennen gegen ' + (p ? p.n : 'deinen Freund') + ' um ' + eur0(rc.bet) + '. Gleich geht es los.', 'good'); }
function duelStart(rc) {
  const z = ECKEN.find(e => e.id === rc.z), p = NET.peers.get(rc.id), s = spotNear(z.x, z.y) || z;          // the same street corner on both screens: the map is the same
  rc.st = 'go'; rc.n = z.n; rc.mk = mkMarker('fin', { x: s.x, y: s.y }, { name: 'Ziel: ' + z.n }, 9); G.gpsPick = rc.mk; G.routeT = 0;
  toast('Los! Wer zuerst ' + z.in + ' ist, bekommt ' + eur0(rc.bet) + '.', 'good'); netChip();
}
function duelStop(why) {
  const rc = DUEL.rc; if (!rc) return; if (rc.mk) { if (G.gpsPick === rc.mk) { G.gpsPick = null; G.routeT = 0; } rmMarker(rc.mk); }
  DUEL.rc = null; DUEL.askT = performance.now() + 15000; if (why) toast(why); netChip();
}
function duelEnd(won, p) {
  const rc = DUEL.rc, n = p ? p.n : 'Der andere';
  if (won) { G.money += rc.bet; toast('Rennen gewonnen! ' + eur0(rc.bet) + ' von ' + n + '.', 'good'); sfx('good'); } else { G.money = Math.max(0, G.money - rc.bet); toast(n + ' war zuerst am Ziel. ' + eur0(rc.bet) + ' weg.', 'bad'); sfx('bad'); }
  duelStop('');
}
function duelTick() {
  const rc = DUEL.rc; if (!rc) return; const now = performance.now(), p = NET.peers.get(rc.id);
  if (rc.st === 'asked' || rc.st === 'sent') { if (now > rc.until) { if (rc.st === 'sent') toast('Keine Antwort auf dein Rennen.'); DUEL.rc = null; } return; }
  if (!p || !G.live || !G.rvk) { if (p) duelSay(rc.id, 'off'); duelStop('Rennen abgebrochen. Niemand zahlt.'); return; }
  if (rc.st === 'count') { if (now >= rc.go) duelStart(rc); return; }
  if (now > rc.until) { duelSay(rc.id, 'off'); duelStop('Rennen abgelaufen. Niemand zahlt.'); return; }
  const d = hyp(rc.mk.x - PL.x, rc.mk.y - PL.y);
  if (d < 14) { duelSay(rc.id, 'fin'); duelEnd(true, p); return; }
  if (now > (rc.chipT || 0)) { rc.chipT = now + 400; rc.txt = 'Rennen gegen ' + p.n + ' · Ziel ' + rc.n + ' · ' + Math.round(d / 10) * 10 + ' m'; netChip(); }
}
''' + s[b:]
rep("const DUEL = { robT: 0, askT: 0, rc: null, told: false };", "const DUEL = { robT: 0, askT: 0, rc: null, told: false, shown: '', cnt: '' };")

exec(open(os.path.join(H, 'zuzweit.py'), encoding='utf-8').read())          # zwei Spieler an einem Rechner, jeder mit eigenem Konto

os.makedirs(R + 'clans', exist_ok=True)
open(R + 'clans/index.html', 'w', encoding='utf-8').write(s)
m = open(R + 'online/manifest.webmanifest', encoding='utf-8').read().replace('Schneetreiben Online', 'Schneetreiben Clankrieg').replace('Schnee Online', 'Clankrieg')
open(R + 'clans/manifest.webmanifest', 'w', encoding='utf-8').write(m)
print('ersetzt:', n[0], 'Größe:', len(s))
