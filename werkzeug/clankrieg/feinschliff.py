# Feinschliff am Clankrieg: wird von bauen.py als Letztes ausgeführt (nutzt dessen s, rep, H, R). Der Code dazu steht in feinschliff.js.
import hashlib
fs = open(os.path.join(H, 'feinschliff.js'), encoding='utf-8').read()
rep('/* the career page: every territory, who holds it', fs + '\n/* the career page: every territory, who holds it')

# the connection: every answer of the server counts, the live channel never gives up, a dead socket is noticed
rep("if (r.err || !G.rvk) return; if (r.gast) { toast('Du bist nicht mehr im Clan.', 'bad'); toTitle(); return; }", "fsPoll(!r.err); if (r.err || !G.rvk) return; if (r.gast) { toast('Du bist nicht mehr im Clan.', 'bad'); toTitle(); return; }")
rep("function rvkTick(dt) {\n", "function rvkTick(dt) {\n  fsTick(dt);\n")
rep("if (NET.sb && NET.tries < 8) setTimeout(netSbConnect, 2000 * ++NET.tries);", "if (NET.sb) { clearTimeout(NET.reT); NET.reT = setTimeout(netSbConnect, Math.min(20000, 2000 * ++NET.tries)); }")
rep("    NET.tries = 0; NET.me = ''; NET.lastT = 0;\n    ws.send(JSON.stringify({ topic, event: 'phx_join'", "    NET.tries = 0; NET.me = ''; NET.lastT = 0; NET.inT = performance.now();\n    ws.send(JSON.stringify({ topic, event: 'phx_join'")
rep("ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (!m || m.event !== 'broadcast' || !m.payload) return;", "ws.onmessage = ev => { NET.inT = performance.now(); let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (!m || m.event !== 'broadcast' || !m.payload) return;")

# one account, one car: my own number coming in from elsewhere is my account on a second device
rep("if (id < 1 || id > 99 || id === NET.id) return; netSbMsg(", "if (id > 0 && id === NET.id) { fsTwin(b); return; } if (id < 1 || id > 99) return; netSbMsg(")
rep("NET.sb = true; NET.room = code;", "FS.born = Math.round(rvkNow() * 1000); FS.twT = 2; NET.sb = true; NET.room = code;")

# the name above another car carries his clan
a = s.index("c2.font = '600 34px \"Barlow Condensed\", \"Arial Narrow\", sans-serif'; c2.textAlign = 'center';"); b = s.index("c2.fillText(n, 128, 32);", a) + len("c2.fillText(n, 128, 32);")
assert b - a < 420, 'Namensschild: Stelle passt nicht mehr'
s = s[:a] + "fsTag(c2, n, col);" + s[b:]

# the clan menu
rep("function rvkPanel() {\n", "function rvkPanel() { rvkPanel0(); fsPanel(); }\nfunction rvkPanel0() {\n")
rep("function rvkMenu(want) {\n", "function rvkMenu(want) {\n  fsVer();\n")
rep("add('span', '', (o.length ? 'Boss: ' + o.join(', ') : 'noch kein Revier') + ' · ' + Math.round(s.punkte) + ' Punkte', t);", "add('span', '', (o.length ? 'Boss: ' + o.join(', ') : 'noch kein Revier') + ' · ' + Math.round(s.punkte) + ' Punkte' + (s.name === me ? '' : fsSeen(s)), t);")
rep('<div id="net-chip" hidden></div>', '<div id="net-chip" hidden></div><div id="fs-chip" role="status" hidden></div>')
rep("#start-why { margin: 6px 0 0;", """#fs-chip { position: absolute; top: 58px; left: 50%; transform: translateX(-50%); padding: 4px 14px 5px; font: 600 14px var(--f-u); letter-spacing: .02em; color: var(--ivory); background: rgba(11, 14, 26, .88); border: 1px solid #ff6b6b; border-radius: 16px; white-space: nowrap; max-width: 92vw; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
.fs-neu { border-color: var(--mint); color: var(--mint); margin: 0 0 10px; }
.fs-news { display: flex; gap: 10px; justify-content: space-between; align-items: baseline; margin: 0; padding: 5px 0; border-bottom: 1px solid rgba(235, 226, 189, .08); font: 15px/1.3 var(--f-b); } .fs-news small { color: var(--dim); font-size: 13px; white-space: nowrap; }
.fs-steps { margin: 6px 0 2px; padding-left: 22px; font: 15px/1.4 var(--f-b); } .fs-steps li { margin: 3px 0; }
.fs-fold { margin-top: 14px; } .fs-fold summary { cursor: pointer; padding: 8px 0; font: 600 16px var(--f-u); color: var(--dim); } .fs-fold[open] summary { color: var(--ivory); }
#start-why { margin: 6px 0 0;""")

# one job a day with a flame, one job a week for the clan
rep("const pool = GOALPOOL.filter(g => !(taxiOff() && (g.id === 'fares' || g.id === 'tips' || g.id === 'ram'))); G.goals = [];", "if (P && P.rvk) { fsGoal(); renderGoals(); return; }\n  const pool = GOALPOOL.filter(g => !(taxiOff() && (g.id === 'fares' || g.id === 'tips' || g.id === 'ram'))); G.goals = [];")
rep("if (!it.done && it.g.v() >= it.g.n) { it.done = true; G.stats.goalEur += it.g.pay;", "if (!it.done && it.g.v() >= it.g.n) { it.done = true; if (it.tag) { fsDayDone(it); continue; } G.stats.goalEur += it.g.pay;")
rep("function renderGoals() {\n", "function renderGoals() {\n  fsLabel();\n")
rep('<div class="lab gl">Schichtziel</div>', '<div class="lab gl" id="fs-gl">Schichtziel</div>')
rep("  P.rvh[r.id] = Math.max(1, revHold(r) - d);\n", "  P.rvh[r.id] = Math.max(1, revHold(r) - d); fsHit(d);\n")
rep("  rvkApply(r); rvkRunners(); rvkFeed(r.log);\n}", "  rvkApply(r); rvkRunners(); rvkFeed(r.log); fsWeekPoll();\n}")
rep(".fs-steps { margin:", """.fs-job { margin: 10px 0 0; padding: 8px 10px 9px; border: 1px solid var(--line); border-radius: 4px; background: rgba(235, 226, 189, .04); font-family: var(--f-u); } .fs-job.ok { border-color: var(--mint); }
.fs-job-h, .fs-job-t { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; } .fs-job-h { font-size: 12px; letter-spacing: .14em; text-transform: uppercase; color: var(--dim); } .fs-job-h b { font-size: 17px; letter-spacing: 0; color: var(--sodium); }
.fs-job-t { font-size: 18px; font-weight: 600; margin-top: 2px; } .fs-job-t b { color: var(--sodium); white-space: nowrap; } .fs-job.ok .fs-job-t b { color: var(--mint); } .fs-job small { display: block; margin-top: 5px; font: 13px var(--f-b); color: var(--dim); }
.fs-bar { height: 5px; margin-top: 7px; border-radius: 3px; background: rgba(235, 226, 189, .12); overflow: hidden; } .fs-bar b { display: block; height: 100%; background: var(--sodium); } .fs-job.ok .fs-bar b { background: var(--mint); }
.fs-steps { margin:""")

# another runner through a favour: the career's favour, ended our way
rep("  favOff(); G.favDone = true; P.fav[f.id] = 1; G.stats.favs++; addXp(40); sfx('good');", "  if (F.rvk) { fsFavDone(F); return; }\n  favOff(); G.favDone = true; P.fav[f.id] = 1; G.stats.favs++; addXp(40); sfx('good');")
rep("function favFail(why) { const F = G.fav; if (!F) return; favOff(); G.favDone = true; toast(why + ' Vielleicht fragt sie oder er ein andermal wieder.', 'bad'); sfx('bad'); }", "function favFail(why) { const F = G.fav; if (!F) return; favOff(); G.favDone = true; toast(why + (F.rvk && FS.favN < 2 ? ' Später in der Nacht fragt noch jemand.' : ' Vielleicht fragt sie oder er ein andermal wieder.'), 'bad'); sfx('bad'); }")

# a stamp on this build, and the same stamp in a small file next to the page: how a running game notices that it is out of date
h = hashlib.sha1(s.encode('utf-8')).hexdigest()[:12]
rep("const FS = { bad: 0,", "const FS_BUILD = '" + h + "';\nconst FS = { bad: 0,")
os.makedirs(R + 'clans', exist_ok=True)
open(R + 'clans/version.txt', 'w', encoding='utf-8').write(h + '\n')
