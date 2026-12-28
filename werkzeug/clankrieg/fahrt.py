# Die Entscheidungsfahrt: wird von bauen.py vor dem Feinschliff ausgeführt (nutzt dessen s, rep, H). Der Code dazu steht in fahrt.js.
rep('/* the career page: every territory, who holds it', open(os.path.join(H, 'fahrt.js'), encoding='utf-8').read() + '\n/* the career page: every territory, who holds it')

# in the night: the list of fights, the pillar at the start line, and the offer to the attacker as soon as the Revier wobbles
rep("function rvkTick(dt) {\n", "function rvkTick(dt) {\n  efWatch(dt);\n")
rep("function rvkAlarm(r) {\n", "function rvkAlarm(r) {\n  RVK.snooze[r.id] = 1e9; return;          // the red pillar of a wobbling Revier is the start line of the deciding run now (fahrt.js)\n")
rep("es zu verteidigen. Sonst bist du dort Boss.', 'kiez'); sfx('good');", "eure Zeit zu schlagen. Sonst bist du dort Boss.', 'kiez'); sfx('good'); EF.ask = { r, t: 3.5 };")
rep("else if (m.type === 'fight') dlgFight();", "else if (m.type === 'fight') { if (m.ref && m.ref.ef) efOffer(m.ref.r); else dlgFight(); }")
rep("const useName = m => USE_N[m.type] || 'Öffnen';", "const useName = m => m.ref && m.ref.ef ? 'Entscheidungsfahrt' : USE_N[m.type] || 'Öffnen';")
rep("RVK.q.length = 0; RVK.snooze = {}; RVK.told = {};", "EF.key = ''; EF.ask = null; EF.said = {}; RVK.q.length = 0; RVK.snooze = {}; RVK.told = {};")
rep("function toTitle() {\n", "function toTitle() {\n  if (G.rvk) efOff();\n")

# during a run: no jobs, no money, no police, no trams, no bumping into others; everything the deciding run counts as is a race
rep("const duelOn = () => !!(", "const duelOn = () => EF.on || !!(")
rep("if ((rc && !mine && !again) || ", "if (EF.on || (rc && !mine && !again) || ")
rep("else if (!rc && now >= DUEL.askT) {", "else if (!rc && !EF.on && now >= DUEL.askT) {")
rep("else if (play && !G.ut && Math.abs(p.x - PL.x) < 9", "else if (play && !EF.on && !G.ut && Math.abs(p.x - PL.x) < 9")
rep("careerTick(dt); revTick(dt);", "careerTick(dt); if (!EF.on) revTick(dt); else fsTick(dt);")
rep("updJobs(dt); if (G.mode === 'play') checkMarkers(dt);", "if (EF.on) efNav(dt); else updJobs(dt); if (G.mode === 'play') checkMarkers(dt);")
rep("function favTick(dt) {\n", "function favTick(dt) {\n  if (EF.on) return;          // a favour already running waits the minute, and does not write over the time to beat\n")
rep("updPfand(); updBlitz();", "if (!EF.on) { updPfand(); updBlitz(); }")
rep("updGoals(dt); updSkid(dt); updMafia(dt);", "if (!EF.on) updGoals(dt); updSkid(dt); if (!EF.on) updMafia(dt);")
rep("updBiz(dt); updStory(dt);", "if (!EF.on) updBiz(dt); updStory(dt);")
rep("if (G.rm) return rmTick(dt);", "if (G.rm) return EF.on ? efTick(dt) : rmTick(dt);")
rep("function addHeat(n, why) {\n  if (G.race) return;", "function addHeat(n, why) {\n  if (G.race || EF.on) return;")
rep("if (failed) { if (t > .8) toast('Drift versaut.', 'bad'); return; }", "if (EF.on) return; if (failed) { if (t > .8) toast('Drift versaut.', 'bad'); return; }")
rep("const hide = G.race && tr.kind === 'tram';", "const hide = (G.race || EF.on) && tr.kind === 'tram';")
rep("if (!G.race && !hi) for (const tr of TRAINS)", "if (!G.race && !EF.on && !hi) for (const tr of TRAINS)")

rep("G.clock += dt * (G.rm ? 0 :", "G.clock += dt * (G.rm && !EF.on ? 0 :")
rep("  pollPad(dt); coopPoll();\n", "  pollPad(dt); coopPoll(); efClock(gap);\n")

# the screen: no job rows, the line on the road runs on to the gate after next, the ghost on the small map (it has that from race mode)
rep("const f = G.race ? null : G.fare, o = G.race ? null : G.actOrd,", "const f = G.race || EF.on ? null : G.fare, o = G.race || EF.on ? null : G.actOrd,")
rep("if (G.race) jobRow('job-nav', '');", "if (G.race || EF.on) jobRow('job-nav', '');")
rep("if (k === 'nav' && G.race && G.race.gates && G.race.gi < G.race.gates.length - 1) {", "const rc = G.race || EF.R; if (k === 'nav' && rc && rc.gates && rc.gi < rc.gates.length - 1) {")
rep("const nx = G.race.gates[G.race.gi + 1], r2", "const nx = rc.gates[rc.gi + 1], r2")
rep("if (IQ.length && G.mode === 'play' && !DLG && !G.ut && !G.race &&", "if (IQ.length && G.mode === 'play' && !DLG && !G.ut && !G.race && !EF.on &&")
rep("$('prompt').hidden = !again; if (again) setT(", "if (G.rvk && G.useCtx) again = null; $('prompt').hidden = !again; if (again) setT(")          # the button at the pillar says it already

# giving up: from the pause menu and with the key that cancels a job
rep("function dlgCancel() {\n", "function dlgCancel() {\n  if (EF.on) { efQuit(); return; }\n")
rep("$('p-end').textContent = 'Feierabend machen';", "$('p-end').textContent = EF.on ? 'Fahrt abbrechen' : 'Feierabend machen';")
rep("$('p-end').hidden = $('p-end').hidden || !!G.rm;", "$('p-end').hidden = $('p-end').hidden || (!!G.rm && !EF.on);")
rep("$('p-end').onclick = () => { if (", "$('p-end').onclick = () => { if (EF.on) { G.mode = 'play'; $('pause').hidden = true; efQuit(); return; } if (")

# the clan menu: the fights on top, with a button straight to the start line; the plain lines stay for whatever the list does not know yet
rep("RVK.fail = false; rvkSet(r); RVK.view = true; }", "RVK.fail = false; rvkSet(r); RVK.view = true; if (r.ecken.some(k => k.w)) efLoad(); else EF.f = {}; }")
rep("  for (const s of mem[mine.id] || []) {\n", "  efPanel(add, btn);\n  for (const s of mem[mine.id] || []) {\n")
rep("for (const k of st.ecken) if (k.w && k.o && rvkMate(k.o)) add(", "for (const k of st.ecken) if (k.w && k.o && !EF.f[k.e] && rvkMate(k.o)) add(")
rep("for (const k of st.ecken) if (k.w && k.o && !rvkMate(k.o) && rvkMate(k.a)) add(", "for (const k of st.ecken) if (k.w && k.o && !EF.f[k.e] && !rvkMate(k.o) && rvkMate(k.a)) add(")
rep("Bei einem anderen Clan wackelt es dann 24 Stunden. Verteidigt keiner an der roten Säule, bist du dort Boss.", "Bei einem anderen Clan wackelt es dann, und die Entscheidungsfahrt beginnt: Ihr legt in einer Runde durch den Kiez eine Zeit vor, der andere Clan hat 24 Stunden, sie zu schlagen. Jeder hat drei Versuche, alle fahren das gleiche Leihauto. Schafft es keiner, bist du dort Boss.")
rep("#start-why { margin: 6px 0 0;", ".rvk-row.ef-row { margin: 0 0 6px; padding: 9px 12px; border: 1px solid rgba(255, 210, 61, .45); border-radius: 6px; background: rgba(255, 210, 61, .06); } .rvk-row.ef-v { border-color: rgba(255, 59, 59, .6); background: rgba(255, 59, 59, .1); }\nbody.efmode #sign, body.efmode #rvk-alarm, body.efmode #net-chip, body.efmode #t-mate, body.efmode #t-phone { display: none !important; }          /* nothing on the screen that has to wait anyway */\n#start-why { margin: 6px 0 0;")

# messages: a new time, and a Revier that fell although somebody tried
rep("    else if (l.art === 'haelt') { if (them)", "    else if (l.art === 'zeit') { EF.t = 0; if (them) sms(l.wer, efT(l.wert / 100) + ' ' + e.in + '. Schlagt das mal.', 'bad'); else if (us && !mine) sms(l.wer, 'Ich hab ' + e.in + ' ' + efT(l.wert / 100) + ' vorgelegt.', 'good'); }\n    else if (l.art === 'haelt') { if (them)")
rep("' gehört jetzt uns. Von euch war keiner da.'", "' gehört jetzt uns. Unsere Zeit hat von euch keiner geschlagen.'")
rep("'Niemand hat verteidigt. Du bist dort jetzt Boss.'", "'Keiner hat eure Zeit geschlagen. Du bist dort jetzt Boss.'")
rep("const RVK_ERR = {", "const RVK_ERR = { fahrt: 'Ein Revier wird jetzt in der Entscheidungsfahrt verteidigt. Lade die Seite neu.', versuche: 'Deine drei Versuche sind weg.', zu_knapp: 'Die Frist läuft gleich ab, das reicht nicht mehr für eine Fahrt.', fremd_fahrt: 'Dieser Kampf geht deinen Clan nichts an.',")
