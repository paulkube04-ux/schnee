# Baut clans/index.html aus online/index.html: Das Clan-Modul (modul.js) ersetzt das Runden-Modul, dazu die Stellen drumherum.
# Aufruf im Repo: python3 werkzeug/clankrieg/bauen.py   · bricht ab, wenn eine Stelle in online/index.html nicht mehr passt.
import os
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.normpath(os.path.join(H, '..', '..')) + os.sep
s = open(R + 'online/index.html', encoding='utf-8').read()
# Was erst nur im Clankrieg läuft. Für /online/: git apply werkzeug/clankrieg/<name>.patch, danach ist die Zeile hier überflüssig
for kenn, name in (('function netLook', 'optik.patch'),          # die Autos der anderen mit ihrer ganzen Optik
                   ('function copYield', 'bremsen.patch')):      # Streifen bremsen vor dir, kein Stern, wenn sie dich anfahren
    if kenn in s: continue
    import subprocess, tempfile
    with tempfile.TemporaryDirectory() as T:
        os.makedirs(T + '/online'); open(T + '/online/index.html', 'w', encoding='utf-8').write(s)
        subprocess.run(['git', 'apply', '--include=online/index.html', os.path.join(H, name)], cwd=T, check=True, env={**os.environ, 'GIT_CEILING_DIRECTORIES': os.path.dirname(T)})
        s = open(T + '/online/index.html', encoding='utf-8').read()
exec(open(os.path.join(H, 'autos.py'), encoding='utf-8').read().split('if __name__')[0]); s = autos(s)          # shoved cars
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
rep('#start-why { margin: 6px 0 0;', '.t-clan { display: block; width: 100%; margin-top: 8px; background: rgba(75, 227, 164, .1); color: var(--mint); border: 1px solid var(--mint); border-radius: 4px; padding: 7px 14px 8px; font-family: var(--f-u); text-align: center; } .t-clan b { display: block; font-size: 21px; letter-spacing: .03em; } .t-clan small { display: block; font-size: 13px; opacity: .85; }\n#duel-bar { position: absolute; bottom: 46px; left: 50%; transform: translateX(-50%); pointer-events: auto; display: flex; flex-direction: column; align-items: center; gap: 6px; } #duel-bar[hidden], #duel-bar [hidden] { display: none; }\n#duel-cap { font: 600 15px var(--f-u); color: var(--ivory); background: rgba(12, 14, 22, .84); padding: 4px 12px 5px; border-radius: 12px; white-space: nowrap; } #duel-row { display: flex; align-items: center; gap: 7px; }\n#duel-less, #duel-more, #duel-no { width: 38px; height: 38px; flex: none; border-radius: 50%; border: 1px solid var(--mint); background: rgba(12, 14, 22, .84); color: var(--mint); font: 700 21px/1 var(--f-u); padding: 0 0 2px; touch-action: manipulation; } #duel-no { border-color: #ff7a7a; color: #ff7a7a; font-size: 16px; padding: 0; }\n#duel-btn { padding: 9px 20px 10px; font: 700 18px var(--f-u); letter-spacing: .02em; color: #10130c; background: var(--mint); border: 0; border-radius: 22px; box-shadow: 0 0 22px rgba(75, 227, 164, .4); white-space: nowrap; touch-action: manipulation; } #duel-btn:disabled { background: #3a3f55; color: var(--ivory); box-shadow: none; }\n#duel-cnt { position: absolute; top: 34%; left: 50%; transform: translate(-50%, -50%); font: 700 130px var(--f-u); color: #fff; text-shadow: 0 0 34px rgba(0, 0, 0, .85), 0 0 8px rgba(0, 0, 0, .9); pointer-events: none; }\n#start-why { margin: 6px 0 0;')
rep('<div id="net-chip" hidden></div>', '<div id="net-chip" hidden></div><div id="duel-bar" hidden><div id="duel-cap" hidden></div><div id="duel-row"><button type="button" id="duel-no" hidden aria-label="Ablehnen">✕</button><button type="button" id="duel-less" aria-label="Weniger Einsatz">−</button><button type="button" id="duel-btn"></button><button type="button" id="duel-more" aria-label="Mehr Einsatz">+</button></div></div><div id="duel-cnt" hidden></div>')

# 3. boot: the invitation link
rep("{ const rc = new URLSearchParams(location.search).get('runde'); if (rc) rvkMenu(rc); }", "{ const rc = +new URLSearchParams(location.search).get('clan'); if (rc > 0) rvkMenu(rc); }")

# 4. territory code
rep("rvkCall('rk_erwischt', { p_ecke: r.id })", "rvkCall('ck_erwischt', { p_ecke: r.id })")
rep("const revMineTxt = r => r.crew === 'du' ? 'Zuhause' : (G.rvk ? 'Deine Ecke' : 'Dein Revier') + (revWob(r) ? ' · wackelt' : '');", "const revMineTxt = r => r.crew === 'du' ? 'Zuhause' : G.rvk ? rvkMineTxt(r) : 'Dein Revier' + (revWob(r) ? ' · wackelt' : '');")
rep("wackelt weiter und fällt ' + rvkWhen(r.sv.w + rvkRule('fall_h') * 3600) + ', wenn du sie bis dahin nicht verteidigst.'", "wackelt weiter und fällt ' + rvkWhen(r.sv.w + rvkRule('fall_h') * 3600) + ', wenn ihr es bis dahin nicht verteidigt.'")
rep("const hm = G.rvk && ECKEN.find(e => e.crew === 'du'),", "const hm = G.rvk && (ECKEN.find(e => e.sv && RVK.st && e.sv.o === RVK.st.ich) || ECKEN.find(e => revMine(e))),")

# 5. pause menu: invite into the clan
rep("$('p-net').textContent = NET.room ? 'Einladungslink kopieren · Raum ' + NET.room : 'Freunde einladen (online)';", "$('p-net').textContent = NET.room ? 'Einladungslink kopieren · Raum ' + NET.room : 'Freunde einladen (online)'; if (G.rvk) { const c = rvkMyClan(); $('p-net').hidden = !c || c.n >= rvkRule('clan_max'); $('p-net').textContent = 'Freund in den Clan einladen'; }")
rep("$('p-net').onclick = () => netInvite();", "$('p-net').onclick = () => G.rvk ? rvkInvite($('p-net')) : netInvite(); $('duel-btn').onclick = () => duelAsk(); $('duel-less').onclick = () => duelStep(-1); $('duel-more').onclick = () => duelStep(1); $('duel-no').onclick = () => duelNo();")

# 6. live: colours by clan, more numbers, what the others' police does, the alarm
rep("const netCol = id => NET.sb ? (RVK_COL[id - 1] || RVK_COL[0]) : NET_COL[(id - 1) % NET_COL.length];", "const netCol = id => NET.sb ? rvkPeerCol(id) : NET_COL[(id - 1) % NET_COL.length];")
rep("if (id < 1 || id > 8 || id === NET.id) return; netSbMsg(", "if (id < 1 || id > 99 || id === NET.id) return; netSbMsg(")
rep("if (!DUEL.told) { DUEL.told = true; sms('Kiez-Funk', s.name + ' ist gerade auch unterwegs. Neben ihm hupen: Wettrennen um bis zu 100 €. Ihn rammen: du ziehst ihm 10 % vom Bargeld ab.'); }", "if (!p.told) { p.told = true; const c = rvkClan(s.clan), T = RVK.onT || (RVK.onT = {}), nw = performance.now(), fresh = nw - (T[s.name] || -1e9) > 300000; T[s.name] = nw; if (fresh) toast(s.name + (c ? ' von ' + c.name : '') + ' ist jetzt online.'); if (fresh) sms('Kiez-Funk', rvkMate(s.name) ? s.name + ' aus deinem Clan ist gerade auch unterwegs. Seid ihr nah beieinander, erscheint unten der Knopf „Rennen“.' : s.name + (c ? ' von ' + c.name : '') + ' ist gerade auch unterwegs. Rammst du ihn, ziehst du ihm 10 % vom Bargeld ab. Nah dran erscheint unten der Knopf „Rennen“.'); }")
rep("if (ev === 's') netMsg({ t: 's', id, d: b.d, r: b.r, near });", "if (ev === 's') netMsg({ t: 's', id, d: b.d, r: b.r, near, c: b.c, j: b.j, h: b.h });")
rep("else if (ev === 'e') { if (b.k === 'horn') netMsg({ t: 'e', id, k: 'horn' }); else duelMsg(p, b); }", "else if (ev === 'e') { if (b.k === 'horn') netMsg({ t: 'e', id, k: 'horn' }); else if (b.k === 'hit') rvkLive(p, String(b.e)); else duelMsg(p, b); }")
rep("{ netPos(p, d, m.r, m.near); } }", "{ netPos(p, d, m.r, m.near); p.ct = Array.isArray(m.c) ? m.c.slice(0, 6).filter(t => Array.isArray(t) && t.length >= 3) : []; p.ctT = performance.now(); p.j = m.j ? 1 : 0; p.h = typeof m.h === 'string' && m.h.length < 20 ? m.h : 0; } }")
rep("function netDrop(id) { const p = NET.peers.get(id); if (!p) return; if (p.g) {", "function netDrop(id) { const p = NET.peers.get(id); if (!p) return; if (p.cg) for (const c of p.cg) scene.remove(c.m); if (p.g) {")
rep("  return pk;\n}\n/* every picture: am I still", "  if (NET.sb) { const c = netCops(); if (c.length) pk.c = c; if (GAR && GAR.stoer) pk.j = 1; const h = rvkHunt(); if (h) pk.h = h; } return pk;\n}\n/* every picture: am I still")
rep("    netTell(false);\n", "    netTell(still);\n")
rep("Math.max(lo, sp < .5 ? 1000 : 220)];", "Math.max(lo, NET.cops ? 120 : sp < .5 ? 1000 : 220)];")          # with somebody after me the others need to hear more often: my own car alone does not tell when his turns
rep("if (!last || now - last.t > (NET.sb ? 5000 : 3000) || !show) { p.g.visible = false; p.tl = 0; continue; }", "if (!last || now - last.t > (NET.sb ? 5000 : 3000) || !show) { p.g.visible = false; p.tl = 0; netCopsShow(p, false); continue; }")
rep("    place(p.g, p.x, p.y, p.a, p.z); netBody(p, dt); p.g.visible = true;\n", "    place(p.g, p.x, p.y, p.a, p.z); netBody(p, dt); p.g.visible = true; netCopsShow(p, true);\n")
rep("function netFrame(dt) {\n  if (!NET.ws) return; if (NET.sb) duelTick();", "function netFrame(dt) {\n  if (!NET.ws) { if (DUEL.rc) duelLost(); if (DUEL.shown) duelBtn(); return; } if (NET.sb) { duelTick(); duelBtn(); rvkWatchTick(); }")
rep("/* the others on the minimap, pinned to the rim when they are further away */", """/* whoever is after me goes out with my position, so the others see who I am running from: up to three police cars and up to three
   enforcers (a crew's or a clan's guards, Mischa's collectors), drawn on their screens only. They chase me, nobody else */
function netCops() {
  const o = [], r = x => Math.round(x * 100) / 10, put = (c, k, col) => o.push([r(c.x), r(c.y), Math.round(c.a * 100), k, col | 0, Math.round((c.vx || 0) * 10), Math.round((c.vy || 0) * 10)]);
  for (const c of COPS) if (c.on && c.mode === 'chase' && o.length < 3 && hyp(c.x - PL.x, c.y - PL.y) < 170) put(c, c.civ && !c.revealed ? 1 : 0);
  let n = 0; for (const L of [ABZL, GOONS]) for (const c of L) if (c.on && !c.leave && n < 3 && hyp(c.x - PL.x, c.y - PL.y) < 170) { n++; put(c, 2, c.css ? parseInt(c.css.slice(1), 16) : 0x0d0e12); }
  NET.cops = o.length; return o;
}
function netCopMesh(k, col) {
  const g = carModel(0, k === 2 ? col : 0xc4ccd6, false); g.userData.bar = null;
  if (k !== 2) { const bar = new THREE.Mesh(new THREE.BoxGeometry(.34, .2, 1.4), M_BLUE); bar.position.set(-.3, 1.66, 0); g.add(bar); g.userData.bar = bar; }
  g.visible = false; return g;
}
function netCopsShow(p, on) {
  const now = performance.now(), ct = on && p.ct && now - (p.ctT || 0) < 1600 ? p.ct : []; if (!p.cg) { if (!ct.length) return; p.cg = []; }
  for (let i = 0; i < Math.max(ct.length, p.cg.length); i++) {
    const t = ct[i]; let c = p.cg[i]; if (!t) { if (c) { c.m.visible = false; c.tl = 0; } continue; }
    const x = t[0] / 10, y = t[1] / 10, a = t[2] / 100, kind = t[3] === 2 ? 2 : 0, col = kind === 2 ? (t[4] | 0) & 0xffffff : 0, key = kind + ':' + col;
    if (c && c.key !== key) { scene.remove(c.m); c = null; }          // this place in the list is another kind of car now
    if (!c) c = p.cg[i] = { m: netCopMesh(kind, col), x, y, a, key };
    if (c.t !== p.ctT) { c.t = p.ctT; netTake(c, { x, y, a, vx: (+t[5] || 0) / 10, vy: (+t[6] || 0) / 10, at: p.s.at, dk: 0 }); }          // driven on to this moment like the car they are after
    netGlide(c, _last, true); place(c.m, c.x, c.y, c.a); if (c.m.userData.bar) c.m.userData.bar.visible = !t[3] && (now % 500) < 320; c.m.visible = true;
  }
}
/* the others on the minimap, pinned to the rim when they are further away */""")

# 6b. second step: radar and jammer on the car, a post in every Revier, guards by security level
rep("  { k: 'tool', n: 'Werkzeugfach', d: ['Platz für 3 Werkzeugkoffer', 'Platz für 4 Werkzeugkoffer', 'Platz für 5 Werkzeugkoffer'], p: [100, 250, 500] },\n];",
    "  { k: 'tool', n: 'Werkzeugfach', d: ['Platz für 3 Werkzeugkoffer', 'Platz für 4 Werkzeugkoffer', 'Platz für 5 Werkzeugkoffer'], p: [100, 250, 500] },\n  { k: 'ortung', rvk: 1, n: 'Radar', e: 'dein Clan ist immer zu sehen', d: ['Andere Clans auf der Karte bis 400 m statt 150 m', 'Andere Clans in der ganzen Stadt'], p: [350, 900] },\n  { k: 'stoer', rvk: 1, n: 'Störsender', d: ['Fremdes Radar sieht dich erst ab 150 m. In fremden Revieren sieht dich der Boss nur, solange ein Läufer direkt an dir dran ist'], p: [700] },\n];")
rep("XUP.map(u => upRow(u, GAR[u.k], 'ex')).join('')", "XUP.filter(u => !u.rvk || (P && P.rvk)).map(u => upRow(u, GAR[u.k] | 0, 'ex')).join('')")
rep("funk: 0, blitz: 0, cup: 0, tool: 0, radio: {}", "funk: 0, blitz: 0, cup: 0, tool: 0, ortung: 0, stoer: 0, radio: {}")
rep("g.anwalt = int(G0.anwalt, 0, 2, 0);", "g.anwalt = int(G0.anwalt, 0, 2, 0); g.ortung = int(G0.ortung, 0, 2, 0); g.stoer = int(G0.stoer, 0, 1, 0);")
rep("runner: 0xff3b5c, fight: 0xff2a2a }, _mkmat = {};", "runner: 0xff3b5c, fight: 0xff2a2a, posten: 0xff9f43, bunker: 0xff2a2a, wache: 0x4aa8ff, nachschub: 0x2ed3c6 }, _mkmat = {};")
rep("const MKSQ = { depot: 1, werk: 1, spaeti: 1, lager: 1, gross: 1, bank: 1 };", "const MKSQ = { depot: 1, werk: 1, spaeti: 1, lager: 1, gross: 1, bank: 1, posten: 1, bunker: 1, wache: 1, nachschub: 1 };")
rep("if (m.type === 'fight') return m.ref.name;", "if (m.type === 'fight') return m.ref.name; if (m.type === 'posten') return 'Dein Posten: ' + m.ref.n; if (m.type === 'bunker') return 'Bunker: ' + m.ref.n; if (m.type === 'wache') return 'Wache: dein Läufer sitzt'; if (m.type === 'nachschub') return 'Großhändler: Nachschub';")
rep("else if (m.type === 'fight') dlgFight(); else if (m.type === 'favor')", "else if (m.type === 'fight') dlgFight(); else if (m.type === 'posten') rvkPost(m.ref); else if (m.type === 'bunker') rvkBunker(m.ref); else if (m.type === 'wache') rvkWacheDlg(); else if (m.type === 'nachschub') rvkGrossDlg(); else if (m.type === 'favor')")
rep("abzStart(c, r.id, R.aggro[c] > 2 ? 2 : 1);", "if (!G.rvk || rvkGuards(r) > 0) abzStart(c, r.id, Math.min(G.rvk ? rvkGuards(r) : 3, R.aggro[c] > 2 ? 2 : 1));")
rep("revHit(r, 5); if (!revMine(r)) abzStart(r.crew, r.id, 3);", "revHit(r, 5); if (!revMine(r)) abzStart(r.crew, r.id, G.rvk ? rvkGuards(r) : 3);")
rep("for (const p of NET.peers.values()) { if (!p.g || !p.g.visible) continue; const q = tx(p.x, p.y, true); if (!q) continue;", "for (const p of NET.peers.values()) { if (!p.g || !p.g.visible || !rvkSees(p)) continue; const q = tx(p.x, p.y, true); if (!q) continue; if (rvkWatch(p)) { g.fillStyle = '#' + HOME_COL.toString(16).padStart(6, '0'); g.strokeStyle = '#0b0e1a'; g.lineWidth = 2; if (performance.now() - (p.ctT || 0) < 3000) for (const t of p.ct || []) if (t[3] === 2) { const k = tx(t[0] / 10, t[1] / 10, false); if (k) { g.beginPath(); g.rect(k[0] - 5, k[1] - 5, 10, 10); g.fill(); g.stroke(); } } g.strokeStyle = '#ff2a2a'; g.lineWidth = 3.5; g.beginPath(); g.arc(q[0], q[1], 15 + Math.sin(performance.now() / 200) * 3, 0, TAU); g.stroke(); }")

# 7. duels: a button instead of the horn, a countdown, nobody robs his own clan, caught in their Revier
rep("let n = 0; if (NET.ws && !CTX2) { netSend({ t: 'e', k: 'horn' }); duelHonk(); }", "let n = 0; if (NET.ws && !CTX2) { netSend({ t: 'e', k: 'horn' }); duelHonk(); }")
a = s.index("function duelRobbed(p) {"); b = s.index("/* every frame: say where I am, glide the others")
s = s[:a] + r'''function duelRobbed(p) {
  const now = performance.now(); if (now < DUEL.robT || !G.rvk || rvkMate(p.n) || duelOn()) return; DUEL.robT = now + 60000;          // once a minute at most, so nobody gets milked; and nobody robs his own clan
  const id = rvkBusy(), e = id && ECKEN.find(x => x.id === id); if (e && e.sv && e.sv.o && rvkSame(p.n, e.sv.o)) { rvkStellen(p, e); return; }          // one of the clan I am robbing right now has got me himself: he gets it all, and there is no getting it back
  const r = revAt(PL.x, PL.y);          // rammed in a Revier of his clan, some time after I was at work there: caught, it recovers
  if (r && r.sv && r.sv.o && !r.sv.w && rvkSame(p.n, r.sv.o) && revHold(r) < 100) { P.rvh[r.id] = Math.min(100, revHold(r) + rvkRule('erwischt')); rvkCall('ck_erwischt', { p_ecke: r.id }); toast(p.n + ' hat dich in seinem Revier erwischt: ' + r.n + ' erholt sich auf ' + P.rvh[r.id] + ' %.', 'bad'); }
  if (G.money < 20) return;
  const amt = clamp(Math.round(G.money * .1 / 10) * 10, 20, 150); G.money -= amt; netSend({ t: 'e', k: 'rob', to: p.id, a: amt });
  toast(p.n + ' hat dich gerammt und dir ' + eur0(amt) + ' abgezogen.', 'bad'); sfx('bad'); rumble(1, 1, 300);
}
const DUEL_BETS = [10, 20, 50, 100, 150, 200, 300, 500, 750, 1000];
const duelOn = () => !!(DUEL.rc && (DUEL.rc.st === 'count' || DUEL.rc.st === 'go'));          // lined up or racing: nothing but the gates stands in the street
const duelMax = () => Math.min(1000, Math.floor(G.money / 10) * 10);
/* one step up or down the list of stakes, never more than I have on me */
function duelStep(dir) {
  const mx = duelMax(), cur = Math.min(DUEL.bet, mx); let v = cur;
  if (dir > 0) { v = DUEL_BETS.find(q => q > cur); if (v == null || v > mx) v = Math.max(mx, cur); } else { const lo = DUEL_BETS.filter(q => q < cur); v = lo.length ? lo[lo.length - 1] : cur; }
  DUEL.bet = Math.max(10, v); DUEL.shown = null; sfx('click');
}
function duelMsg(p, m) {
  if (m && pksMsg(p, m)) return;
  if (!m || m.to !== NET.id || !G.rvk || !G.live) return; const now = performance.now(), rc = DUEL.rc;
  if (m.k === 'ram') { if (hyp(p.x - PL.x, p.y - PL.y) < 40) duelRobbed(p); return; }          // he saw the crash on his screen, I may not have: the line is never quite even
  if (m.k === 'rob') { if (now < (p.robT || 0)) return; p.robT = now + 50000; if (m.f) { rvkGestellt(p, m); return; } const a = clamp(Math.round(+m.a || 0), 0, 150); if (a > 0) { G.money += a; toast('Du hast ' + p.n + ' ' + eur0(a) + ' abgezogen.', 'good'); sfx('good'); } return; }
  if (m.k !== 'rc') return;
  if (m.w === 'fin' && !rc) {          // both through the finish within the time a message takes: the clock decides, and the slower one hands the pot over
    const w = DUEL.won, ms = +m.ms; DUEL.won = null; if (!w || w.id !== p.id || now - w.t > 5000 || !isFinite(ms) || !(ms < w.ms || (ms === w.ms && String(p.id) < String(NET.id)))) return;
    G.money = Math.max(0, G.money - w.bet * 2); toast('Fotofinish: ' + p.n + ' war ' + ((w.ms - ms) / 1000).toFixed(2).replace('.', ',') + ' s schneller. ' + eur0(w.bet) + ' weg.', 'bad'); sfx('bad'); return;
  }
  if (m.w === 'ask') {
    const bet = clamp(Math.round((+m.bet || 0) / 10) * 10, 10, 1000), mine = rc && rc.id === p.id && rc.st === 'sent', again = rc && rc.id === p.id && rc.st === 'asked';
    if (mine && !m.re && String(NET.id) < String(p.id)) return;          // we both asked at the same moment: one offer stands, the other one answers it
    if ((rc && !mine && !again) || G.mode !== 'play' || duelMax() < 10 || hyp(p.x - PL.x, p.y - PL.y) > 90) { duelSay(p.id, 'no'); return; }
    DUEL.rc = { id: p.id, bet, st: 'asked', until: now + 20000 }; DUEL.bet = Math.max(10, Math.min(bet, duelMax())); DUEL.shown = null; sfx('good');
    toast(m.re ? p.n + ' schlägt ' + eur0(bet) + ' vor. Unten annehmen, anderen Einsatz vorschlagen oder ablehnen.' : p.n + ' fordert dich zum Rennen um ' + eur0(bet) + '. Unten annehmen, anderen Einsatz vorschlagen oder ablehnen.', 'good');
  }
  else if (!rc || rc.id !== p.id) return;
  else if (m.w === 'yes' && rc.st === 'sent') { if (!duelGo(rc, m, -1)) { duelSay(p.id, 'off'); DUEL.rc = null; DUEL.shown = null; toast('Das Rennen kam nicht zustande.'); } }
  else if (m.w === 'no' && rc.st === 'sent') { DUEL.rc = null; DUEL.shown = null; DUEL.askT = now + 5000; toast(p.n + ' will gerade kein Rennen.'); }
  else if (m.w === 'fin' && rc.st === 'go') duelEnd(false, p);
  else if (m.w === 'off' && (rc.st === 'go' || rc.st === 'count')) { if (m.q && RVK_QUIT && rc.st === 'go') { const b = rc.bet; duelStop('', 2); toast(p.n + ' ist ausgestiegen. Der Topf gehört dir: +' + eur0(b) + '.', 'good'); sfx('good'); } else duelStop(p.n + ' ist aus dem Rennen raus. Jeder bekommt seinen Einsatz zurück.', 1); }
}
/* the friend who is near enough for a race */
function duelNear() { let best = null, bd = 45; for (const p of NET.peers.values()) { if (!p.g || !p.g.visible) continue; const d = hyp(p.x - PL.x, p.y - PL.y); if (d < bd) { bd = d; best = p; } } return best; }
/* my horn accepts the race I was offered at his stake; offering one is the button's job */
function duelHonk() { const rc = DUEL.rc; if (rc && rc.st === 'asked' && Math.min(DUEL.bet, duelMax()) === rc.bet) duelAsk(); }
/* a gate across the street at a point of the course: both screens build it from the same two numbers */
function duelGate(q) { const ns = nearestSeg(q[0], q[1], true, 2); if (!ns || ns.d > 14) return null; const sg = ns.seg; return gateSpot({ x: sg.ax + sg.dx * ns.t, y: sg.ay + sg.dy * ns.t, seg: sg, t: ns.t, name: sg.st.name || 'Seitenstraße' }); }
/* the course, worked out by the one who says yes: the start on the street between the two cars, the finish in a Revier far enough away, a gate about every 260 m in the middle of a block */
function duelCourse(p) {
  const s0 = spotNear((PL.x + p.x) / 2, (PL.y + p.y) / 2), sg = s0.seg, bx = sg.ax + sg.dx * s0.t, by = sg.ay + sg.dy * s0.t, r1 = v => Math.round(v * 10);
  const far = e => hyp(e.x - bx, e.y - by), c = ECKEN.filter(e => far(e) > 450 && far(e) < 1100), z = c.length ? pick(c) : ECKEN.slice().sort((a, b) => far(b) - far(a))[0];
  const fs = spotNear(z.x, z.y), fg = duelGate([fs.x, fs.y]), r = fg && routeBetween(bx, by, fg.x, fg.y); if (!r || !r.pts || r.pts.length < 2 || r.dist < 200) return null;
  const pts = r.pts, g = []; let run = 0, left = r.dist;
  for (let i = 1; i < pts.length && g.length < 6; i++) {
    const a = pts[i - 1], b = pts[i], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < .5) continue;
    if (L >= 30 && run + L / 2 >= 240 && left - L / 2 >= 170) { const q = duelGate([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); if (q && Math.abs(q.gate.dx * (b[0] - a[0]) + q.gate.dy * (b[1] - a[1])) / L > .92) { g.push([r1(q.x), r1(q.y)]); run = -L / 2; } }
    run += L; left -= L;
  }
  g.push([r1(fg.x), r1(fg.y)]);
  const p1 = pts.find(q => hyp(q[0] - bx, q[1] - by) > 6) || [fg.x, fg.y], sgn = (p1[0] - bx) * sg.dx + (p1[1] - by) * sg.dy >= 0 ? 1 : -1;
  return { s: [r1(bx), r1(by), Math.round(Math.atan2(sg.dy * sgn, sg.dx * sgn) * 100), r1(clamp(sg.st.w * .3, 1.3, 2.4))], g, z: z.id };
}
/* the main button: offer a race to the friend next to me, accept the one I was offered, or send back another stake */
function duelAsk() {
  if (!NET.sb || !G.rvk || !G.live || G.mode !== 'play') return; const now = performance.now(), rc = DUEL.rc, bet = Math.min(DUEL.bet, duelMax());
  if (rc && rc.st === 'asked') {
    const p = NET.peers.get(rc.id); if (now >= rc.until || !p || bet < 10) return;
    if (bet !== rc.bet) { DUEL.rc = { id: rc.id, bet, st: 'sent', until: now + 21000 }; DUEL.shown = null; duelSay(rc.id, 'ask', { bet, re: 1 }); toast('Vorgeschlagen: ' + eur0(bet) + '. Jetzt ist ' + p.n + ' dran.'); return; }
    const c = duelCourse(p); if (!c) { duelSay(rc.id, 'no'); DUEL.rc = null; DUEL.shown = null; toast('Hier geht gerade kein Rennen. Fahrt ein Stück weiter.'); return; }
    c.bet = bet; c.at = Date.now() + 3800; if (!duelGo(rc, c, 1, 3.8)) { duelSay(rc.id, 'no'); DUEL.rc = null; DUEL.shown = null; return; } duelSay(rc.id, 'yes', c); return;
  }
  if (rc || now < DUEL.askT) return;
  const best = duelNear(); if (!best || bet < 10) return;
  DUEL.askT = now + 5000; DUEL.rc = { id: best.id, bet, st: 'sent', until: now + 21000 }; DUEL.shown = null; duelSay(best.id, 'ask', { bet });
  toast('Rennen angeboten: gegen ' + best.n + ' um ' + eur0(bet) + '. Nimmt er an, geht es los.');
}
function duelNo() { const rc = DUEL.rc; if (!rc || rc.st !== 'asked') return; duelSay(rc.id, 'no'); DUEL.rc = null; DUEL.shown = null; DUEL.askT = performance.now() + 4000; }
/* what the bar says right now; it is only there while it can do something */
function duelBtn() {
  const bar = $('duel-bar'), el = $('duel-btn'), rc = DUEL.rc, now = performance.now(); let txt = '', cap = '', off = false, pm = false, no = false;
  if (NET.sb && NET.ws && G.live && G.mode === 'play' && G.rvk) {
    const mx = duelMax(), bet = Math.min(DUEL.bet, mx);
    if (rc && rc.st === 'asked' && now < rc.until) { const p = NET.peers.get(rc.id); cap = (p ? p.n : 'Jemand') + ' will ein Rennen um ' + eur0(rc.bet) + (mx < rc.bet ? ' · du hast ' + eur0(mx) : ''); txt = bet === rc.bet ? 'Annehmen' : eur0(bet) + ' vorschlagen'; pm = no = true; off = bet < 10; }
    else if (rc && rc.st === 'sent') { const p = NET.peers.get(rc.id); txt = 'Warte auf ' + (p ? p.n : 'Antwort') + ' · ' + eur0(rc.bet); off = true; }
    else if (!rc && now >= DUEL.askT) { const p = duelNear(); if (p && bet >= 10) { txt = 'Rennen gegen ' + p.n + ' · ' + eur0(bet); pm = true; } }
  }
  const key = txt + '|' + cap;
  if (DUEL.shown !== key) { DUEL.shown = key; el.textContent = txt; bar.hidden = !txt; el.disabled = off; $('duel-cap').textContent = cap; $('duel-cap').hidden = !cap; $('duel-less').hidden = $('duel-more').hidden = !pm; $('duel-no').hidden = !no; }
  const cn = $('duel-cnt'), ct = rc && rc.st === 'count' ? String(clamp(Math.ceil((rc.go - now) / 1000), 1, 3)) : rc && rc.st === 'go' && now < rc.go + 900 ? 'Los!' : '';
  if (DUEL.cnt !== ct) { DUEL.cnt = ct; cn.textContent = ct; cn.hidden = !ct; if (ct) sfx(ct === 'Los!' ? 'good' : 'click'); }
}
/* the gate I have to take next: only one stands at a time, and only on the two racers' screens */
function duelMark(rc) {
  if (rc.mk) { if (G.gpsPick === rc.mk) G.gpsPick = null; rmMarker(rc.mk); rc.mk = null; }
  const n = rc.gates.length, last = rc.gi >= n - 1; rc.mk = mkMarker(last ? 'fin' : 'gate', rc.gates[rc.gi], { name: last ? 'Ziel' : 'Tor ' + (rc.gi + 1) + '/' + n }, 9); G.gpsPick = rc.mk; G.routeT = 0;
}
/* during a race the pillars of the Reviere are out of the way too */
function duelVeil(on) { for (const id in RVK.posts) { const q = RVK.posts[id]; if (q.g) q.g.visible = !on; } }
/* both said yes: the two cars are put side by side on the road, the first gate stands, and nobody moves until the count is down */
function duelGo(rc, c, side, secs) {
  const s = c && c.s, g = c && c.g; if (!Array.isArray(s) || s.length < 4 || !Array.isArray(g) || !g.length || g.length > 8 || +c.bet !== rc.bet || G.money < rc.bet) return false;
  const bx = s[0] / 10, by = s[1] / 10, ha = s[2] / 100, off = clamp(s[3] / 10 || 0, 1.3, 2.4); if (![bx, by, ha].every(isFinite) || hyp(bx - PL.x, by - PL.y) > 160) return false;
  const gates = g.map(q => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]) ? duelGate([q[0] / 10, q[1] / 10]) : null); if (gates.some(q => !q)) return false;
  if (secs == null) { secs = (+c.at - Date.now()) / 1000; if (!(secs > 2.4 && secs < 5)) secs = 3.6; }          // by the clock on the wall, so both hear the same "Los!"; a phone whose clock is off counts from the moment the yes arrived
  const rx = Math.sin(ha), ry = -Math.cos(ha), now = performance.now();
  Object.assign(PL, { x: bx + rx * off * side, y: by + ry * off * side, a: ha, vx: 0, vy: 0, vf: 0, vr: 0, drift: 0 }); CAM.x = PL.x; CAM.y = PL.y; CAM.yaw = ha; SKID.last = null; G.freeze = secs;
  let d = 0, px = bx, py = by; for (const q of gates) { const r = routeBetween(px, py, q.x, q.y); d += r ? r.dist : hyp(q.x - px, q.y - py); px = q.x; py = q.y; }
  Object.assign(rc, { st: 'count', go: now + secs * 1000, until: now + secs * 1000 + Math.max(240000, d * 200), gates, gi: 0, mk: null, dist: d });
  duelMark(rc); duelVeil(true); DUEL.shown = null; const p = NET.peers.get(rc.id); rc.n = p ? p.n : 'Dein Gegner';
  G.money -= rc.bet; rc.pot = 1; if (RVK_QUIT && P) { P.pfand = rc.bet; rvkSave(); }          // both stakes lie in the pot from the start: nobody can have spent his by the finish, and whoever walks out leaves it there
  toast('Rennen gegen ' + (p ? p.n : 'deinen Gegner') + ' um ' + eur0(rc.bet) + ': ' + (gates.length === 1 ? 'ein Tor' : gates.length + ' Tore') + ', ' + Math.round(d / 50) * 50 + ' m. Bei 0 geht es los.', 'good'); netChip(); return true;
}
function duelStart(rc) { rc.st = 'go'; rc.t0 = performance.now(); G.freeze = 0; rumble(.4, .6, 200); netChip(); }
function duelStop(why, back) {
  const rc = DUEL.rc; if (!rc) return; if (rc.pot) { if (back) G.money += rc.bet * back; if (P && P.pfand) { delete P.pfand; rvkSave(); } }          // back: 1 = my stake again, 2 = the whole pot
  if (rc.mk) { if (G.gpsPick === rc.mk) { G.gpsPick = null; G.routeT = 0; } rmMarker(rc.mk); }
  if (rc.st === 'count') G.freeze = 0; DUEL.rc = null; DUEL.shown = null; DUEL.askT = performance.now() + 8000; duelVeil(false); if (why) toast(why); netChip();
}
function duelEnd(won, p, ms) {
  const rc = DUEL.rc, n = p ? p.n : 'Der andere';
  if (won) { DUEL.won = { id: rc.id, ms: ms || 0, bet: rc.bet, t: performance.now() }; toast('Rennen gewonnen! ' + eur0(rc.bet) + ' von ' + n + '.', 'good'); sfx('good'); } else { toast(n + ' war zuerst im Ziel. ' + eur0(rc.bet) + ' weg.', 'bad'); sfx('bad'); }
  duelStop('', won ? 2 : 0);
}
/* my own line is down: a race waits twenty seconds for it, then it is over */
function duelLost() {
  const rc = DUEL.rc, now = performance.now(); if (!rc) return; if (rc.st === 'asked' || rc.st === 'sent') { DUEL.rc = null; DUEL.shown = null; return; }
  if (rc.st === 'count' && now >= rc.go) duelStart(rc); rc.lost = rc.lost || now; if (now - rc.lost < 20000) return;
  if (RVK_QUIT && rc.st === 'go') duelStop('Verbindung weg: Das Rennen ist vorbei, dein Einsatz bleibt beim anderen.'); else duelStop('Verbindung weg: Das Rennen ist abgebrochen, du hast deinen Einsatz zurück.', 1);
}
/* out on the street for the others: also behind the pause screen, the map or a window. The car then stands where it is, can be seen and can be rammed */
const netOut = () => G.live && (G.mode === 'play' || (G.rvk && NET.sb && !G.over && (G.mode === 'dialog' || G.mode === 'pause' || G.mode === 'map' || G.mode === 'los' || G.mode === 'talk' || G.mode === 'info' || G.mode === 'gift')));
function duelTick() {
  const rc = DUEL.rc; if (!rc) return; const now = performance.now(), p = NET.peers.get(rc.id);
  if (rc.st === 'asked' || rc.st === 'sent') { if (now > rc.until || !p) { if (rc.st === 'sent') toast('Keine Antwort auf dein Rennen.'); DUEL.rc = null; DUEL.shown = null; } return; }
  rc.lost = 0;
  if (!p || !G.live || !G.rvk) {          // one of us is gone. Before the start everybody takes his stake back; after it, whoever walked out leaves it to the other
    const me = !G.live || !G.rvk, hard = RVK_QUIT && rc.st === 'go', b = rc.bet, n = rc.n; if (p) duelSay(rc.id, 'off', me ? { q: 1 } : null);
    if (!hard) duelStop('Rennen abgebrochen. Jeder bekommt seinen Einsatz zurück.', 1); else if (me) duelStop('Du bist aus dem Rennen raus. Dein Einsatz bleibt beim anderen.'); else { duelStop('', 2); toast(n + ' ist ausgestiegen. Der Topf gehört dir: +' + eur0(b) + '.', 'good'); sfx('good'); }
    return;
  }
  if (rc.st === 'count') { if (now >= rc.go) duelStart(rc); else G.freeze = Math.max(.02, (rc.go - now) / 1000); return; }
  if (now > rc.until) { duelSay(rc.id, 'off'); duelStop('Rennen abgelaufen. Jeder bekommt seinen Einsatz zurück.', 1); return; }
  const n = rc.gates.length;
  if (gatePassed(PL, rc.gates[rc.gi])) { rc.gi++; if (rc.gi >= n) { const ms = Math.round(now - rc.t0); duelSay(rc.id, 'fin', { ms }); duelEnd(true, p, ms); return; } duelMark(rc); sfx('click'); pop('TOR ' + rc.gi + '/' + n, 'plus'); rc.chipT = 0; }
  if (now > (rc.chipT || 0)) { const g = rc.gates[rc.gi]; rc.chipT = now + 400; rc.txt = 'Rennen gegen ' + p.n + ' · ' + (rc.gi >= n - 1 ? 'Ziel' : 'Tor ' + (rc.gi + 1) + '/' + n) + ' in ' + Math.round(hyp(g.x - PL.x, g.y - PL.y) / 10) * 10 + ' m'; netChip(); }
}
''' + s[b:]
rep("const DUEL = { robT: 0, askT: 0, rc: null, told: false };", "const DUEL = { robT: 0, askT: 0, rc: null, told: false, shown: '', cnt: '', bet: 100 };")
# out on the street also behind the pause screen, the map or a window: the car stands, can be seen and can be rammed. And nobody
# slips away into the end of the night while he races or is being hunted
rep("const play = G.mode === 'play' && G.live, show = ", "const play = netOut(), still = play && G.mode !== 'play' && !dlgLive(), show = ")
rep("    if (play && !G.ut && Math.abs(p.x - PL.x) < 9 && Math.abs(p.y - PL.y) < 9) {", "    if (still) { if (hyp(p.x - PL.x, p.y - PL.y) < 3.6 && hyp(p.vx, p.vy) > 6 && now > (NET.bumpS || 0)) { NET.bumpS = now + 500; sfx('crash', .5); rumble(.5, .5, 160); duelRobbed(p); } }\n    else if (play && !G.ut && Math.abs(p.x - PL.x) < 9 && Math.abs(p.y - PL.y) < 9) {")
rep("function netLeave() { duelStop(''); DUEL.rc = null;", "function netLeave() { if (duelOn()) { const rc = DUEL.rc; duelSay(rc.id, 'off', { q: 1 }); duelStop('', RVK_QUIT && rc.st === 'go' ? 0 : 1); } duelStop('', 1); DUEL.rc = null;")
rep("if (G.clock >= 30 * 60 && !G.over) { if (G.admin) G.clock = 22 * 60; else endShift('feierabend'); }", "if (G.clock >= 30 * 60 && !G.over) { if (G.admin) G.clock = 22 * 60; else if (G.rvk && rvkHot() && (G.otT = (G.otT || 0) + dt) < 300) { G.clock = 30 * 60; if (!G.otSaid) { G.otSaid = 1; toast(duelOn() ? 'Sechs Uhr. Feierabend ist erst nach dem Rennen.' : 'Sechs Uhr. Feierabend ist erst, wenn du hier raus bist und sie abgeschüttelt hast.'); } } else endShift('feierabend'); }")
rep("function endShift(why) {\n", "function endShift(why) {\n  if (G.rvk && why === 'frueh' && !G.over && rvkHot()) { toast(duelOn() ? 'Mitten im Rennen macht keiner Feierabend.' : 'Erst raus aus dem Revier und die Läufer abschütteln, dann Feierabend.', 'bad'); return; }\n  if (G.rvk && P) delete P.heiss;\n")
# only what was earned tonight is at risk when a clan's or a gang's people catch you: savings stay at home
rep("const C = G.rev.chase; if (!C) return; const cr = CREWS[C.crew], cash = Math.max(0, Math.round(G.money * 100) / 100), n = G.stock;", "const C = G.rev.chase; if (!C) return; const cr = CREWS[C.crew], cash = Math.max(0, Math.round((G.rvk ? Math.min(G.money, G.money - (G.startMoney || 0)) : G.money) * 100) / 100), n = G.stock;")
rep("' · dein Lager finden sie nicht'", "(G.rvk ? ' · nur das Geld dieser Nacht, dein Erspartes liegt sicher zu Hause' : ' · dein Lager finden sie nicht')")
# during a race between two players only the gates stand in the street, and no pillar opens
rep("((G.race || (G.rm && G.rm.gates)) && m.type !== 'fin' && m.type !== 'gate' && m.type !== 'pin');", "((G.race || duelOn() || (G.rm && G.rm.gates)) && m.type !== 'fin' && m.type !== 'gate' && m.type !== 'pin');")
rep("if (G.race) { for (const m of MK) if (m.type !== 'fin' && m.type !== 'pin') m.g.visible = false; } else if (G.rHid) for (const m of MK) m.g.visible = !m.off;", "if (G.race || duelOn()) { for (const m of MK) if (m.type !== 'fin' && m.type !== 'gate' && m.type !== 'pin') m.g.visible = false; } else if (G.rHid) for (const m of MK) m.g.visible = !m.off;")
rep("G.rHid = !!G.race;\n  if (!G.race) for (const h of G.hails)", "G.rHid = !!G.race || duelOn();\n  if (!G.rHid) for (const h of G.hails)")
rep("if (G.rm) return;                                                        // race mode: no shops, no passengers, just the track", "if (G.rm || duelOn()) return;                                                        // race mode: no shops, no passengers, just the track")

# 8. live means live: a window (shop, delivery, Posten) no longer stops the world. The car stands with the handbrake on, traffic, police, pursuers and the
#    other players carry on. And a pillar opens only when you press the action button, not by driving through it.
rep("function dialog(o) {\n  DLG = o; o.at = performance.now(); G.mode = 'dialog';", "const dlgLive = () => G.mode === 'dialog' && !!DLG && !!DLG.live;\nfunction dialog(o) {\n  o.live = !!(G.rvk && G.live && !G.over && !CO.on && (G.mode === 'play' || dlgLive()));\n  DLG = o; o.at = performance.now(); G.mode = 'dialog';")
rep("hb = !!KEY.hb || PAD.hb || TCH.hb; const st = clamp((KEY.left ? 1 : 0) - (KEY.right ? 1 : 0) + PAD.st + TCH.st, -1, 1);", "hb = !!KEY.hb || PAD.hb || TCH.hb, st = clamp((KEY.left ? 1 : 0) - (KEY.right ? 1 : 0) + PAD.st + TCH.st, -1, 1);\n  if (G.mode === 'dialog') { thr = 0; st = 0; hb = true; }                // a window is open: the car stands, the night goes on")
rep("  if (G.mode !== 'play') return;\n  stepWorld(dt, true); updPolice(dt); if (G.mode !== 'play') return;", "  if (G.mode !== 'play' && !dlgLive()) return;\n  stepWorld(dt, true); updPolice(dt); if (G.mode !== 'play' && !dlgLive()) return;")
rep("updJobs(dt); checkMarkers(dt); KEY.use = false; touchCtx();", "updJobs(dt); if (G.mode === 'play') checkMarkers(dt); else G.useCtx = ''; KEY.use = false; touchCtx(); useHint();")
rep("G.rev.chase.cars.includes(g2) && !DLG) G.rev.chase.ram = true;", "G.rev.chase.cars.includes(g2) && (!DLG || DLG.live)) G.rev.chase.ram = true;")
rep("if (G.mode !== _lm) { if (G.mode !== 'play') auQuiet(); _lm = G.mode; }", "if (G.mode !== _lm) { if (G.mode !== 'play' && !dlgLive()) auQuiet(); _lm = G.mode; }\n  if (DLG && (G.mode === 'end' || G.mode === 'title')) { DLG = null; $('dialog').hidden = true; }          // the night ended behind an open window")
rep("} else if (G.mode === 'garage') { G.t += dt; if (DG.on) dgFrame(dt); else garageFrame(dt); radioTick(); } else if (G.mode === 'map')", "} else if (dlgLive()) { simulate(dt); if (dlgLive() && gap > 55 && gap < 250) simulate(Math.min(.05, gap / 2000)); } else if (G.mode === 'garage') { G.t += dt; if (DG.on) dgFrame(dt); else garageFrame(dt); radioTick(); } else if (G.mode === 'map')")
rep("const still = SPAR && G.mode !== 'play' && G.mode !== 'title' && G.mode !== 'garage';", "const still = SPAR && G.mode !== 'play' && G.mode !== 'title' && G.mode !== 'garage' && !dlgLive();")
rep("if (m[ck]) { if (m.type !== 'pin' && !CTX2) G.useCtx = 'Öffnen';", "if (m[ck]) { if (m.type !== 'pin' && !CTX2) G.useCtx = G.rvk ? useName(m) : 'Öffnen';")
rep("    if (sp < 1.6 || KEY.use || !CTX2) { m[dk] += dt; if (m[dk] > .22 || KEY.use || !CTX2) { m[ck] = true; m[dk] = 0; openMarker(m); return; } } else m[dk] = 0;", "    if (G.rvk && !CTX2 && m.type !== 'pin') { m[ck] = true; m[dk] = 0; if (KEY.use) { KEY.use = false; openMarker(m); return; } G.useCtx = useName(m); continue; }          // Clankrieg: a pillar only opens on the action button\n    if (sp < 1.6 || KEY.use || !CTX2) { m[dk] += dt; if (m[dk] > .22 || KEY.use || !CTX2) { m[ck] = true; m[dk] = 0; openMarker(m); return; } } else m[dk] = 0;")
rep("function openMarker(m) {", """const USE_N = { hail: 'Fahrgast', dest: 'Absetzen', order: 'Liefern', spaeti: 'Späti', werk: 'Werkstatt', bank: 'Bank', lager: 'Lager', depot: 'Depot', posten: 'Posten', bunker: 'Bunker', wache: 'Wache', nachschub: 'Großhändler', runner: 'Läufer', fight: 'Verteidigen' };
const useName = m => USE_N[m.type] || 'Öffnen';
/* keyboard and controller: which button opens the pillar I am standing in (a phone has its own button for that) */
function useHint() { const el = $('use-hint'), t = G.rvk && G.useCtx && G.mode === 'play' && !CO.on && (!TCH.on || PAD.act) ? hint('use') + ' · ' + G.useCtx : ''; if (el.dataset.l !== t) { el.dataset.l = t; el.textContent = t; el.hidden = !t; } }
function openMarker(m) {""")
rep('<div id="net-chip" hidden></div>', '<div id="net-chip" hidden></div><div id="rvk-alarm" hidden><i></i><b></b><span></span></div><div id="rvk-edge" hidden></div><div id="arrow-rvk" class="arrow" hidden></div><div id="rvk-dist" hidden></div><button type="button" id="use-hint" hidden></button>')
rep("#duel-bar { position: absolute;", "/* the tree at my post: three tiles in one row */ #d-opts:has(.sk) { flex-direction: row; flex-wrap: wrap; } #d-opts:has(.sk) > * { flex: 1 1 100%; } #d-opts button.sk { flex: 1 1 22%; min-width: 0; flex-direction: column; align-items: flex-start; gap: 1px; padding: 7px 10px; } #d-opts button.sk kbd { display: none; } #d-opts button.sk .ol { white-space: nowrap; font-size: 18px; } #d-opts button.sk .os { margin-left: 0; text-align: left; font-size: 14px; } #map-on { position: absolute; left: 14px; top: 58px; background: rgba(11, 14, 26, .88); border: 1px solid var(--line); border-radius: 4px; color: var(--ivory); font: 600 15px var(--f-u); padding: 7px 12px 8px; pointer-events: none; max-width: min(300px, 60vw); } #map-on[hidden] { display: none; } #map-on b { display: block; font-size: 13px; letter-spacing: .05em; text-transform: uppercase; opacity: .7; margin-bottom: 3px; } #map-on div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.45; } #map-on i { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 7px; border: 1px solid #fff; }\n/* somebody is at it in one of our Reviere: a banner that drops in and goes again, then only an arrow at the edge of the screen that points at him */\n#rvk-alarm { position: fixed; top: 62px; left: 50%; transform: translateX(-50%); z-index: 6; pointer-events: none; display: grid; grid-template-columns: auto 1fr; column-gap: 14px; align-items: center; padding: 10px 24px 11px 14px; border-radius: 16px; background: linear-gradient(180deg, rgba(204, 24, 38, .97), rgba(112, 4, 16, .97)); border: 2px solid #ff5a5a; box-shadow: 0 8px 34px rgba(255, 30, 40, .5), inset 0 1px 0 rgba(255, 255, 255, .28); font-family: var(--f-u); max-width: calc(100vw - 24px); animation: rvkIn .38s cubic-bezier(.2, 1.5, .4, 1), cwpulse 1s ease-in-out .4s infinite; }\n#rvk-alarm.low { top: 140px; } #rvk-alarm.out { animation: rvkOut .3s ease-in forwards; } #rvk-alarm[hidden], #rvk-edge[hidden], #rvk-dist[hidden] { display: none; }\n#rvk-alarm i { grid-row: 1 / 3; width: 46px; height: 46px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 4px rgba(255, 255, 255, .25); animation: rvkBell .45s ease-in-out infinite alternate; } #rvk-alarm i::before { content: '!'; display: block; text-align: center; color: #c1121f; font: 900 34px/46px var(--f-u); font-style: normal; }\n#rvk-alarm b { color: #fff; font-size: 25px; line-height: 1.08; letter-spacing: .05em; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } #rvk-alarm span { color: #ffdcdc; font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n#rvk-edge { position: fixed; inset: 0; z-index: 5; pointer-events: none; box-shadow: inset 0 0 70px 18px rgba(255, 30, 30, .5); animation: cwedge .9s ease-in-out infinite; }\n#arrow-rvk { color: #ff2a2a; } #arrow-rvk::after { left: -30px; top: -18px; border-width: 18px; border-left-width: 30px; animation: rvkArrow .6s ease-in-out infinite alternate; }\n#rvk-dist { position: absolute; left: 0; top: 0; padding: 2px 10px 3px; border-radius: 12px; background: rgba(150, 10, 20, .94); border: 1px solid #ff6b6b; color: #fff; font: 800 15px var(--f-u); white-space: nowrap; pointer-events: none; }\n@keyframes rvkIn { from { transform: translate(-50%, -160%); opacity: 0; } } @keyframes rvkOut { to { transform: translate(-50%, -160%); opacity: 0; } } @keyframes rvkBell { from { transform: rotate(-10deg); } to { transform: rotate(10deg) scale(1.08); } } @keyframes rvkArrow { to { opacity: .45; } }\nbody.touch #rvk-alarm { zoom: var(--hz, 1); top: calc(8px / var(--hz, 1)); } body.touch #rvk-alarm.low { top: calc(96px / var(--hz, 1)); } body.touch #rvk-alarm b { font-size: 28px; } body.touch #rvk-alarm span { font-size: 18px; }\n@media (prefers-reduced-motion: reduce) { #rvk-alarm, #rvk-alarm i, #rvk-edge, #arrow-rvk::after { animation: none; } }\n#use-hint { position: absolute; bottom: 136px; left: 50%; transform: translateX(-50%); pointer-events: auto; padding: 7px 16px 8px; font: 700 16px var(--f-u); letter-spacing: .02em; color: var(--sodium); background: rgba(12, 14, 22, .84); border: 1px solid var(--sodium); border-radius: 20px; white-space: nowrap; } #use-hint[hidden] { display: none; }\n#duel-bar { position: absolute;")
rep("$('duel-btn').onclick = () => duelAsk();", "$('use-hint').onclick = () => { KEY.use = true; }; $('duel-btn').onclick = () => duelAsk();")


# 9. the big map lists who is out right now (name and clan, no position: that is what radar and Läufer are for)
rep('<div id="mapsel"></div>', '<div id="mapsel"></div><div id="map-on" hidden></div>')
rep("  const kz = KZ.on && careerOn(); $('map-kz').hidden = !kz;", "  if (G.rvk && NET.peers.size) netMini(g, bigTx); rvkLaufMini(g, bigTx);          // the others on the big map as well: whoever my radar, my own Revier or my Läufer show me\n  rvkOnline();\n  const kz = KZ.on && careerOn(); $('map-kz').hidden = !kz;")
rep("g.strokeText(m.ref.name, q[0], q[1] + s + 14); g.fillText(m.ref.name, q[0], q[1] + s + 14);", "{ const nm = m.ref.name || (m.type === 'posten' ? 'Dein Posten' : m.type === 'bunker' ? 'Bunker' : ''); g.strokeText(nm, q[0], q[1] + s + 14); g.fillText(nm, q[0], q[1] + s + 14); }")
rep("function drawBig() {", """function rvkOnline() {
  const el = $('map-on'); if (!G.rvk || !RVK.st || !G.live) { el.hidden = true; return; }
  const L = [[RVK.st.ich + ' (du)', rvkMyClan(), HOME_COL]]; for (const p of NET.peers.values()) if (p.n) L.push([p.n, rvkClan((rvkWho(p.n) || {}).clan), netCol(p.id)]);
  const key = L.map(x => x[0] + ':' + (x[1] ? x[1].name : '') + ':' + x[2]).join('|'); el.hidden = false; if (el.dataset.k === key) return; el.dataset.k = key; el.textContent = '';
  const h = document.createElement('b'); h.textContent = 'Gerade online · ' + L.length; el.append(h);
  for (const x of L) { const d = document.createElement('div'), i = document.createElement('i'); i.style.background = '#' + x[2].toString(16).padStart(6, '0'); d.append(i, document.createTextNode(x[0] + ' · ' + (x[1] ? x[1].name : 'ohne Clan'))); el.append(d); }
}
function drawBig() {""")

# 10. the Läufer of a player's Revier can be built up at the Posten: faster and smarter (see rvkTicker in modul.js)
rep("R.chase = { crew: id, rid, t: T || 75, far: 0, box: 0, cars, met: false };", "R.chase = { crew: id, rid, t: T || 75, far: 0, box: 0, cars, met: false }; if (G.rvk) rvkTicker(R.chase);")
rep("C.far = C.met && near > 130 ? C.far + dt : 0;", "C.far = C.met && near > (C.lose || 130) ? C.far + dt : 0;")
rep("if (!any) abzEnd(false); else if (C.t <= 0 || C.far > 7) abzEnd(true);", "if (!any) abzEnd(false); else if (C.t <= 0 || C.far > (C.loseT || 7)) abzEnd(true);")
rep("      this.re = .5;\n      if (this.loot) {", "      this.re = this.quick ? .5 - .12 * this.quick : .5;\n      if (this.loot) {")
rep("else { const r = routeBetween(this.x, this.y, PL.x + PL.vx, PL.y + PL.vy); if (r && r.pts.length > 1) { let i = 1; if (r.pts.length > 2 && hyp(r.pts[1][0] - this.x, r.pts[1][1] - this.y) < 9) i = 2; this.tx = r.pts[i][0]; this.ty = r.pts[i][1]; } else { this.tx = PL.x; this.ty = PL.y; } }\n    }\n    const diff = angDiff(Math.atan2(this.ty - this.y, this.tx - this.x), this.a); let thr = 1, st = clamp(diff * 2.4, -1, 1);\n    if (Math.abs(diff) > 1.3) thr = .35; if (Math.abs(diff) > 1.1 && sp > 16) thr = -.45;\n    if (!this.leave && dP < 8 && PL.speed() < 3)",
    "else { const ld = 1 + (dP > 45 && this.lead ? this.lead : 0), r = routeBetween(this.x, this.y, PL.x + PL.vx * ld, PL.y + PL.vy * ld); if (r && r.pts.length > 1) { let i = 1; if (r.pts.length > 2 && hyp(r.pts[1][0] - this.x, r.pts[1][1] - this.y) < 9) i = 2; this.tx = r.pts[i][0]; this.ty = r.pts[i][1]; } else { this.tx = PL.x; this.ty = PL.y; } }          // a Läufer with a head drives to where you are heading\n    }\n    const diff = angDiff(Math.atan2(this.ty - this.y, this.tx - this.x), this.a); let thr = 1, st = clamp(diff * 2.4, -1, 1);\n    if (Math.abs(diff) > 1.3) thr = .35; if (Math.abs(diff) > 1.1 && sp > 16) thr = -.45;\n    if (!this.leave && dP < 8 && PL.speed() < 3)")

# 11. runners and the way home with the loot. A hunting car makes up a share of what the attacker's car has over a plain one (this.up, set per Revier in rvkTicker);
#     the one that drives off with his things heads for the post of its Revier, and what comes back depends on how fast he is stopped (rvkLoot…, modul.js)
rep("function lootEnd(got) {\n  const L = G.rev && G.rev.loot; if (!L) return;", "function lootEnd(got) {\n  const L = G.rev && G.rev.loot; if (!L) return; if (G.rvk && L.home) return rvkLootEnd(L, got);")
rep("G.rev.loot = { car: lc, n, cash, crew: C.crew, t: 45, T: 45, hp: 1 }; }", "G.rev.loot = { car: lc, n, cash, crew: C.crew, t: 45, T: 45, hp: 1 }; if (G.rvk) rvkLoot(G.rev.loot, C); }")
rep("warn: G.rev.loot ? ['Einer haut mit deinen Sachen ab!',", "warn: G.rev.loot && G.rev.loot.home ? rvkLootWarn() : G.rev.loot ? ['Einer haut mit deinen Sachen ab!',")
rep("$('lw-t').textContent = Math.ceil(L.t) + ' s · ' + Math.round(c.near) + ' m';", "$('lw-t').textContent = (L.home ? 'noch ' + Math.round(rvkLootShare(L) * 100) + ' %' : Math.ceil(L.t) + ' s') + ' · ' + Math.round(c.near) + ' m';")
rep("  if (NET.peers.size) netMini(g, tx);", "  if (NET.peers.size) netMini(g, tx); rvkLaufMini(g, tx);")

# 12. a crash between two players counts whoever's screen showed it: the one who rammed says so too
rep("if (NET.sb && imp > 6 && hyp(vx, vy) > mine + 2) duelRobbed(p); }", "if (NET.sb && imp > 6 && hyp(vx, vy) > mine + 2) duelRobbed(p); else if (NET.sb && G.rvk && imp > 6 && mine > hyp(vx, vy) + 2 && now > (p.ramT || 0)) { p.ramT = now + 2500; netSend({ t: 'e', k: 'ram', to: p.id }); } }")

# 13. the runners of another clan's Revier walk about and are robbed one by one: their own window
rep("else if (m.type === 'runner') dlgRunner(m.ref);", "else if (m.type === 'runner') { if (m.ref.lauf) rvkLaufDlg(m.ref.lauf); else dlgRunner(m.ref); }")

exec(open(os.path.join(H, 'zuzweit.py'), encoding='utf-8').read())          # zwei Spieler an einem Rechner, jeder mit eigenem Konto
exec(open(os.path.join(H, 'controller.py'), encoding='utf-8').read())          # Rennen per Controller, und nichts hält online die Zeit an
exec(open(os.path.join(H, 'fahrt.py'), encoding='utf-8').read())          # the deciding run for a wobbling Revier; before the small things, whose stamp has to cover it
exec(open(os.path.join(H, 'rekord.py'), encoding='utf-8').read())          # the two record laps, driven with the run from fahrt.py
exec(open(os.path.join(H, 'faden.py'), encoding='utf-8').read())          # what to do next, the title page, the clan menu on a phone, the rules in five lines
# 14. several clans at one Revier: a bar with their shares under its name on the big map (after faden.py, which puts its short label in the same loop)
rep("    if (G.rvk && fdLabel(g, tx(r.cx, r.cy), r)) continue;\n", "    if (G.rvk) rvkBar(g, tx(r.cx, r.cy), r);\n    if (G.rvk && fdLabel(g, tx(r.cx, r.cy), r)) continue;\n")
# and whoever makes it wobble for a clan with a larger share is told so, and is not offered the deciding run (after fahrt.py, which words that banner)
rep("eure Zeit zu schlagen. Sonst bist du dort Boss.', 'kiez'); sfx('good'); EF.ask = { r, t: 3.5 };", "' + (res.fremd ? 'es zu verteidigen. Sonst gehört es ' + rvkClanOf(res.sieger, 1) + ', der hier den größeren Anteil hatte.' : 'eure Zeit zu schlagen. ' + (res.sieger && res.sieger !== res.ich ? 'Sonst ist ' + res.sieger + ' dort Boss, von dort kam am meisten.' : 'Sonst bist du dort Boss.')), 'kiez'); sfx('good'); if (!res.fremd) EF.ask = { r, t: 3.5 };")
exec(open(os.path.join(H, 'feinschliff.py'), encoding='utf-8').read())          # the small things: connection, second device, new version, clan menu

os.makedirs(R + 'clans', exist_ok=True)
open(R + 'clans/index.html', 'w', encoding='utf-8').write(s)
m = open(R + 'online/manifest.webmanifest', encoding='utf-8').read().replace('Schneetreiben Online', 'Schneetreiben Clankrieg').replace('Schnee Online', 'Clankrieg')
open(R + 'clans/manifest.webmanifest', 'w', encoding='utf-8').write(m)
print('ersetzt:', n[0], 'Größe:', len(s))
