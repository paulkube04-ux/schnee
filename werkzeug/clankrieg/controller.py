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
ef = 'EF.on || ' if 'const EF = {' in s else ''          # with or without the deciding run (fahrt.py), which runs before this file
rep("if ((rc && !mine && !again) || " + ef + "G.mode !== 'play' ||", "if ((rc && !mine && !again) || " + ef + "(G.mode !== 'play' && !dlgLive()) ||")          # looking at the map is no "no"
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
rep(" netFrame(dt);\n  talkFrame(dt);", " netFrame(dt); ckFrame();\n  if (G.mode === 'map') drawBig();\n  talkFrame(dt);")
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

# menus on the controller: messages in the menu, folded lines, the right stick scrolls, and text fields (see ckText in controller.js)
rep('<button type="button" id="p-opts">', '<button type="button" id="p-inbox" hidden>Nachrichten</button><button type="button" id="p-opts">')
rep("$('p-skip').hidden = !tutBusy(); $('p-end').hidden", "$('p-inbox').hidden = TCH.on && !PAD.act; $('p-inbox').textContent = 'Nachrichten' + (G.unread ? ' (' + G.unread + ' neu)' : ''); $('p-skip').hidden = !tutBusy(); $('p-end').hidden")
rep("  $('p-coopcar').onclick = () => coopCarNext();", "  $('p-coopcar').onclick = () => coopCarNext(); $('p-inbox').onclick = () => { setPause(false); openInbox(); };          // a phone has its own button for the messages, keyboard and controller find them here")
rep("body.padui button:focus, body.padui input[type=range]:focus {", "body.padui button:focus, body.padui summary:focus, body.padui a:focus, body.padui textarea:focus, body.padui input:focus {")
rep("querySelectorAll('button, input[type=range], input[type=checkbox], select')", "querySelectorAll('button, summary, a[href], input, textarea, select')")
rep("        else if (step) navMove(step === 'l'", "        else if (ry && padScroll(root, ry * 900 * dt)) { }\n        else if (step) navMove(step === 'l'")
rep("(el.tagName === 'BUTTON' || el.type === 'checkbox')) { PAD.focus = descr(el); el.click(); }", "ckText(el)) { PAD.focus = descr(el); ckType(el); } else if (el && root.contains(el) && (el.tagName === 'BUTTON' || el.tagName === 'SUMMARY' || el.tagName === 'A' || el.type === 'checkbox')) { PAD.focus = descr(el); el.click(); }")

# the keyboard on the screen, for text fields on a controller
rep('<div id="talk"', """<div id="ck-kb" class="screen" hidden><div class="pbox"><div class="lab" id="ck-kb-t"></div><div id="ck-kb-v"></div><div id="ck-kb-k"></div>
  <div class="p-btns"><button type="button" id="ck-kb-up" class="add">Groß</button><button type="button" id="ck-kb-sp">Leerzeichen</button><button type="button" id="ck-kb-del">Löschen</button><button type="button" id="ck-kb-ok">Fertig</button></div></div></div>
<div id="talk\"""")
rep("function navRoot() {\n", "function navRoot() {\n  if (!$('ck-kb').hidden) return $('ck-kb');\n")
rep("function padBack() {\n", "function padBack() {\n  if (!$('ck-kb').hidden) return ckTypeEnd();\n")
rep("        if (hit('a')) { const el = document.activeElement;", "        if (hit('x') && root.id === 'ck-kb') ckPut('<');\n        if (hit('a')) { const el = document.activeElement;")
rep("  $('garage').addEventListener('click', garageClick);", "  ckTypeInit(); $('garage').addEventListener('click', garageClick);")
rep("#start-why { margin: 6px 0 0;", """#ck-kb { z-index: 95; } #ck-kb .pbox { width: min(720px, 100%); } #ck-kb-v { min-height: 44px; margin: 4px 0 14px; padding: 6px 12px; border: 1px solid var(--mint); border-radius: 4px; font: 600 24px/32px var(--f-u); color: var(--ivory); white-space: pre; overflow: hidden; }
#ck-kb-k div { display: flex; gap: 6px; margin-bottom: 6px; } #ck-kb-k button { flex: 1; max-width: 90px; min-height: 44px; font: 600 20px var(--f-u); border: 1px solid var(--line); border-radius: 4px; background: rgba(235, 226, 189, .06); color: var(--ivory); } #ck-kb .p-btns { margin-top: 12px; } #ck-kb-up.on { border-color: var(--mint); color: var(--mint); }
#start-why { margin: 6px 0 0;""")

# the phone: a horn, and a finger on the street looks around (it swings back by itself, like with mouse and stick)
rep('<button type="button" data-k="phone" id="t-phone"', '<button type="button" data-k="horn" id="t-horn">Hupe</button><button type="button" data-k="phone" id="t-phone"')
rep("else if (G.mode === 'play' && e.pointerType !== 'touch') {", "else if (G.mode === 'play' && !cd) {")
rep("radio: 'Handy', cam: 'Einstellungen',", "radio: 'Handy', horn: 'Hupe', cam: 'Einstellungen',")
rep("#t-phone { display: none; }", "#t-phone, #t-horn { display: none; }\nbody.touch #touch #t-horn { display: block; left: 22px; bottom: 126px; width: 54px; height: 54px; }")
rep('data-k="pause">Pause</button>', 'data-k="pause">Menü</button>')
rep("pause: 'Pause', yes:", "pause: 'Menü', yes:")
# every button big enough for a thumb, the race bar clear of the brake, and room for the list in the workshop
rep("#start-why { margin: 6px 0 0;", """#ck-kb { align-items: center; justify-content: center; background: rgba(8, 10, 20, .8); padding: 16px; } #ck-kb .pbox { background: #0d101e; }
body.touch .pbox button, body.touch .pbox summary, body.touch .los-card button { min-height: calc(34px / var(--dz, 1)); } body.touch .pbox summary { display: flex; align-items: center; } body.touch .pbox input[type=range] { min-height: calc(30px / var(--dz, 1)); }
body.touch .gpanel button { min-height: calc(34px / var(--hz, 1)); min-width: calc(34px / var(--hz, 1)); } body.touch .g-sw { gap: calc(9px / var(--hz, 1)); } body.touch .g-sw button { width: calc(34px / var(--hz, 1)); height: calc(34px / var(--hz, 1)); }
body.touch #duel-bar { width: calc(100vw - 424px); } body.touch #duel-bar > * { max-width: 100%; } body.touch #duel-cap { white-space: normal; text-align: center; max-width: 280px; } body.touch #duel-btn { padding: 6px 14px 7px; font-size: 16px; min-width: 0; white-space: normal; line-height: 1.12; }
body.touch #phone #ph-offer { grid-template-columns: minmax(0, 1fr) auto; }          /* the red line about foreign ground used to push the button for no off the card */
@media (max-height: 430px) { body.touch #g-stats { display: grid; grid-template-columns: 1fr 1fr; column-gap: 16px; row-gap: 1px; } body.touch #g-stats .g-stat { grid-template-columns: 1fr auto; } body.touch #g-stats .g-stat i { display: none; } body.touch #g-close { min-height: calc(34px / var(--hz, 1)); padding-top: 4px; padding-bottom: 4px; } body.touch .gpanel { gap: 6px; top: 6px; bottom: 6px; } }
body.ck-job #net-chip { display: none; } body.touch.ck-lift #touch #t-use { right: 14px; bottom: 182px; }
#start-why { margin: 6px 0 0;""")

# with a thumb on Gas a second finger's tap is no click for the browser (see initTouch): that has to work for the toolbox, the small map, the phone,
# the menu and the button at a pillar as well. That button acts on the finished tap now, otherwise the same tap picks an option in the window it opens
rep("const b = e.target.closest && e.target.closest('button'); downs.set(e.pointerId, { b: b && !b.closest('#touch') ? b : null,", "const b = e.target.closest && e.target.closest('button, #kit, #mapwrap'); downs.set(e.pointerId, { b: b && (!b.closest('#touch') || /^(phone|pause|use)$/.test(b.dataset.k)) ? b : null,")
rep("late = k === 'phone' || k === 'pause';", "late = k === 'phone' || k === 'pause' || k === 'use';")
rep("const cu = e => { if (cd && e.pointerId === cd.id) {", "const cu = e => { if (cd && e.pointerId === cd.id) { if (e.pointerType === 'touch' && !cd.gar) CK.back = true;")
rep("cd = { x: e.clientX, y: e.clientY, id: e.pointerId }; CAM.drag = true; }", "cd = { x: e.clientX, y: e.clientY, id: e.pointerId }; CAM.drag = true; CK.back = false; }")
# and those buttons do not depend on the browser's click at all: a press of more than half a second is none for a phone
rep("x: e.clientX, y: e.clientY, t: performance.now(), multi: downs.size > 0 });", "x: e.clientX, y: e.clientY, t: performance.now(), multi: downs.size > 0 || !!(b && (b.closest('#touch') || b.id === 'kit' || b.id === 'mapwrap')) });")
rep("{ fake = d.b; fakeT = performance.now(); d.b.click(); } };", "{ fake = d.b; fakeT = performance.now(); CK.fx = e.clientX; CK.fy = e.clientY; d.b.click(); } };")
rep("(e.target === fake || fake.contains(e.target))) {", "(e.target === fake || fake.contains(e.target) || hyp(e.clientX - CK.fx, e.clientY - CK.fy) < 24)) {")
