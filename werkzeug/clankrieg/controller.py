# Controller und Zeit im Clankrieg: wird von bauen.py nach zuzweit.py ausgeführt (nutzt dessen s, rep, H). Der Code dazu steht in controller.js.
ck = open(os.path.join(H, 'controller.js'), encoding='utf-8').read()
rep('/* the career page: every territory, who holds it', ck + '\n/* the career page: every territory, who holds it')

# a race on the buttons that take an order (controller and keyboard), + and - for the stake on the keyboard
rep("  if (G.mode !== 'play') return;\n  if (a === 'horn') honk();", "  if (G.mode !== 'play') return;\n  if ((a === 'yes' || a === 'no') && ckRace(a)) return;\n  if (a === 'horn') honk();")
rep("    if (a && !HOLD[a]) doAct(a);\n", "    if (G.mode === 'play' && (e.key === '+' || e.key === '-') && ckRace(e.key === '+' ? 'more' : 'less')) return;\n    if (a && !HOLD[a]) doAct(a);\n")
rep("for (const [a] of ACTS) if (!HOLD[a] && hit(B[a])) doAct(a);", "const eat = ckPad(hit, B); for (const [a] of ACTS) if (!HOLD[a] && hit(B[a]) && !eat[B[a]]) doAct(a);")
rep("  const cn = $('duel-cnt'), ct = rc", "  ckKeys();\n  const cn = $('duel-cnt'), ct = rc")
rep("['pause', 'Pause']];", "['pause', 'Menü']];")
rep("['yes', 'Auftrag annehmen'], ['no', 'Auftrag ablehnen']", "['yes', 'Auftrag oder Rennen annehmen, Rennen anfragen'], ['no', 'Auftrag oder Rennen ablehnen']")
rep('<div id="duel-cap" hidden></div>', '<div id="duel-cap" hidden></div><div id="duel-help" hidden></div>')
rep("if ((rc && !mine && !again) || EF.on || G.mode !== 'play' ||", "if ((rc && !mine && !again) || EF.on || (G.mode !== 'play' && !dlgLive()) ||")          # looking at the map is no "no"
rep("isFinite) || hyp(bx - PL.x, by - PL.y) > 160) return false;", "isFinite) || hyp(bx - PL.x, by - PL.y) > 160) return false; if (ckGarage() || (DLG && DLG.kind === 'cop')) return false;")
rep("  const rx = Math.sin(ha), ry = -Math.cos(ha), now = performance.now();\n", "  ckShut(); if (DLG) { DLG = null; $('dialog').hidden = true; G.mode = 'play'; }          // he said yes while I was looking elsewhere\n  const rx = Math.sin(ha), ry = -Math.cos(ha), now = performance.now();\n")

# nothing stops the clock: map, menu, messages, talks and scratch cards count as live like the windows at a pillar
rep("const dlgLive = () => G.mode === 'dialog' && !!DLG && !!DLG.live;", "const dlgLive = () => (G.mode === 'dialog' && !!DLG && !!DLG.live) || ckOver();")
rep("(G.mode === 'play' || dlgLive()));\n  DLG = o;", "(G.mode === 'play' || dlgLive())); ckShut();\n  DLG = o;")
rep("  if (G.mode === 'dialog') { thr = 0; st = 0; hb = true; }", "  if (G.mode === 'dialog') { thr = 0; st = 0; hb = true; } else if (G.mode !== 'play') { [thr, hb] = ckRoll(); st = 0; }")
rep("  if (G.mode !== 'play' && G.mode !== 'dialog') return;\n  place(PLG,", "  if (G.mode !== 'play' && G.mode !== 'dialog' && !dlgLive()) return;\n  place(PLG,")
rep("  if (L && G.mode === 'play') {\n", "  if (L && (G.mode === 'play' || ckOver())) {\n")
rep("  if (G.dmg >= 100 && G.mode === 'play') {", "  if (G.dmg >= 100 && (G.mode === 'play' || ckOver())) {")
rep("if (R.q.length && G.t > 4 && !DLG &&", "if (R.q.length && G.t > 4 && !ckBusy() && !DLG &&")
rep("  if (G.depotSeen && !G.race && !G.heist && (!G.hold || G.tutOffer)) {", "  if (G.depotSeen && !G.race && !G.heist && !ckBusy() && (!G.hold || G.tutOffer)) {")
rep("$('info').hidden) { infoShow(IQ.shift()); return; }", "$('info').hidden) { if (G.rvk) ckTip(IQ.shift()); else infoShow(IQ.shift()); return; }")
rep("if (nearChase < 7.8 && PL.speed() < 2.2) {", "if (nearChase < 7.8 && PL.speed() < 2.2 && !(DLG && DLG.kind === 'cop')) {")          # he is already standing at my window
rep("  if (G.over) return; coopNightEnd();", "  if (G.over) return; ckShut(true); coopNightEnd();")
rep("function toTitle() {\n", "function toTitle() {\n  ckShut(true);\n")
rep("G.mode === 'info' || G.mode === 'gift')));", "G.mode === 'info' || G.mode === 'gift' || G.mode === 'inbox')));")          # reading messages: still on the street for the others
rep("else if (G.mode === 'garage') { G.t += dt; if (DG.on)", "else if (G.mode === 'garage') { G.t += dt; if (ckGarage()) ckInside(dt); if (G.mode !== 'garage') { } else if (DG.on)")
rep("  netFrame(dt);\n  talkFrame(dt);", "  netFrame(dt); ckFrame();\n  if (G.mode === 'map') drawBig();\n  talkFrame(dt);")
rep("else if (G.mode === 'map') { drawBig(); radioTick(); }", "else if (G.mode === 'map') radioTick();")
rep("G.mode !== 'garage' && !dlgLive();\n", "G.mode !== 'garage' && !dlgLive() || (G.mode === 'map' && ckOver());          // the big map covers the street: no need to draw it underneath\n")
rep("dis: rent || CTX2, fn: () => openGarage(w, 'shift')", "dis: rent || CTX2 || ckHunted(), fn: () => openGarage(w, 'shift')")
rep("sub: CTX2 ? 'Macht Spieler 1' : rent ? 'Am Mietwagen wird nicht geschraubt'", "sub: CTX2 ? 'Macht Spieler 1' : ckHunted() ? 'Erst abhängen, dann geht das Tor auf' : rent ? 'Am Mietwagen wird nicht geschraubt'")
# sirens and helicopter are heard behind the map and in a window, the radio plays on in the menu
rep("AU.sg.gain.setTargetAtTime(play && near < 190", "AU.sg.gain.setTargetAtTime((play || dlgLive()) && near < 190")
rep("AU.hg.gain.setValueAtTime(play && HELI.on", "AU.hg.gain.setValueAtTime((play || dlgLive()) && HELI.on")
rep("|| G.mode === 'end' || G.mode === 'pause'); }", "|| G.mode === 'end' || (G.mode === 'pause' && !ckOver())); }")
# two on one account: player two rolls out as well while the map or the menu lies over the screen
rep("lx = ax(0), st = -Math.sign(lx) * Math.pow(Math.abs(lx), 1.5), up = bv(7), dn = bv(6);", "off = G.mode !== 'play', lx = off ? 0 : ax(0), st = -Math.sign(lx) * Math.pow(Math.abs(lx), 1.5), up = off ? 0 : bv(7), dn = off ? (PL2.vf > 1.5 ? .35 : 0) : bv(6);")

rep("<h2>Pause</h2>", "<h2>Menü</h2>")
rep('<div id="talk"', '<div id="ck-chip" role="status" hidden></div>\n<div id="talk"')
rep("#start-why { margin: 6px 0 0;", """#duel-btn[data-k]::before { content: attr(data-k); display: inline-block; min-width: 22px; margin-right: 9px; padding: 0 6px 1px; border-radius: 5px; background: rgba(9, 11, 20, .85); color: var(--mint); font-size: 16px; text-align: center; }
#duel-no[data-k]::after { content: attr(data-k); margin-left: 5px; } #duel-no[data-k] { width: auto; padding: 0 12px; border-radius: 19px; }
#duel-less[data-k], #duel-more[data-k] { font-size: 0; } #duel-less[data-k]::before, #duel-more[data-k]::before { content: attr(data-k); font-size: 19px; }
#duel-bar.ck-quiet #duel-less, #duel-bar.ck-quiet #duel-more { display: none; } body.ck-race #ph-offer kbd { visibility: hidden; }
#duel-help { font: 600 14px var(--f-u); color: var(--ivory); background: rgba(12, 14, 22, .84); padding: 3px 12px 4px; border-radius: 12px; white-space: nowrap; }
#ck-chip { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 74; pointer-events: none; padding: 5px 16px 6px; font: 600 16px var(--f-u); color: var(--ivory); background: rgba(12, 14, 22, .92); border: 1px solid var(--mint); border-radius: 18px; white-space: nowrap; max-width: 94vw; overflow: hidden; text-overflow: ellipsis; } #ck-chip[hidden] { display: none; }
#ck-chip.bad { background: rgba(120, 0, 0, .94); border-color: #ff3b3b; color: #fff; font-size: 19px; }
body.ck-over > #toasts { position: fixed !important; top: 52px !important; left: 50% !important; right: auto !important; bottom: auto !important; transform: translateX(-50%) !important; align-items: center !important; width: min(560px, 80vw) !important; z-index: 73; pointer-events: none; }
body.ck-map #ck-chip { top: 54px; } body.ck-map > #toasts { top: 94px !important; }
body.ck-over .screen { backdrop-filter: none; }
#start-why { margin: 6px 0 0;""")
