# Der rote Faden: wird von bauen.py nach rekord.py ausgeführt (nutzt dessen s, rep, H). Der Code dazu steht in faden.js.
import re as _re
rep('/* the career page: every territory, who holds it', open(os.path.join(H, 'faden.js'), encoding='utf-8').read() + '\n/* the career page: every territory, who holds it')
# the box at the top right that shows the career's next goal shows the clan's
rep('<span id="ziel-s"></span></div>', '<span id="ziel-s"></span><div id="ziel-b" hidden><b id="ziel-f"></b></div></div>')
rep("function goalHud() {\n", "function goalHud() {\n  if (G.rvk) { fdHud(); return; } $('ziel-b').hidden = $('fd-heute').hidden = true; $('ziel').classList.remove('hot'); setT($('ziel').firstElementChild, 'Nächstes Ziel');\n")
# the navi: the next step while nothing else is on; one press more on the button switches it off
rep("  if (G.race) { taxi = snow = null; nav = G.race.fin; }\n", "  FD.auto = false; if (!nav && !taxi && !snow && !G.race && G.rvk && !duelOn()) { nav = fdNav(); FD.auto = !!nav; }\n  if (G.race) { taxi = snow = null; nav = G.race.fin; }\n")
rep("G.gpsMode = (G.gpsMode + 1) % 4; G.gpsPick = null; G.routeT = 0; toast('Navi: ' + ['aus (nur Aufträge)',", "if (G.rvk && !G.gpsMode && !G.gpsPick && !P.fdAus) { P.fdAus = 1; G.routeT = 0; toast('Navi: aus (nur Aufträge)'); return; } G.gpsMode = (G.gpsMode + 1) % 4; if (!G.gpsMode) P.fdAus = 0; G.gpsPick = null; G.routeT = 0; toast('Navi: ' + [G.rvk ? 'nächster Schritt' : 'aus (nur Aufträge)',")
# its name and distance stand in the box already: no second row for it, and nothing to call off
rep("rt = G.rt, nv = G.tg.nav;", "rt = G.rt, nv = G.rvk && FD.auto ? null : G.tg.nav;")
# calls from the Revier we are after, and what a hit there is worth
rep("  for (let k = 0; k < 30; k++) {\n    const spot = randomSpot(), d = hyp(spot.x - PL.x, spot.y - PL.y); if (d < (near ? 160 : 240)", "  for (let k = 0; k < 30; k++) {\n    const spot = (G.rvk && !near && fdSpot(k)) || randomSpot(), d = hyp(spot.x - PL.x, spot.y - PL.y); if (d < (near ? 160 : 240)")
rep("function rvkHit(r, d) {\n", "function rvkHit(r, d) {\n  d = fdHit(r, d);\n")
# the gangs forgive (fdCars, fdHead): fewer cars at first, a head start, and what is worn down stays worn down
rep("function abzStart(id, rid, n, T) {\n", "function abzStart(id, rid, n, T) {\n  n = fdCars(rid, n);\n")
rep("if (G.rvk) rvkTicker(R.chase);", "if (G.rvk) { rvkTicker(R.chase); fdHead(R.chase); }")
rep("    if (C.ram) { C.ram = false;", "    if (C.ram && G.t < (C.frei || 0)) C.ram = false; if (C.ram) { C.ram = false;")
rep("  if (G.rvk) { if (rvkCan(r)) { P.rvh", "  if (fdGang(r)) { toast('Erwischt. ' + r.n + ' bleibt aber bei ' + revHold(r) + ' %.', 'bad'); return; }\n  if (G.rvk) { if (rvkCan(r)) { P.rvh")
rep('<span id="rkw" hidden>', '<span id="fd-heute" hidden></span><span id="rkw" hidden>')
# the big moments, and what to do when they drive off with your things, in two sentences
rep('<div id="chase-edge" hidden></div>', '<div id="chase-edge" hidden></div>\n<div id="fd-feier" role="status" hidden><small></small><b></b><span></span></div>')
rep("function banner(tag, title, text, cls) {\n", "function banner(tag, title, text, cls) {\n  if (G.rvk) fdFeier(tag, title, text);\n")
s, _n = _re.subn(r"const rvkLootWarn = \(\) => \[[^\n]*\];\n", "const rvkLootWarn = () => ['Er haut mit deinen Sachen ab!', 'Ramm ihn, bis seine Leiste leer ist, das sind etwa ' + lootNeed() + ' harte Treffer. Je schneller du bist, desto mehr kriegst du zurück: erst 70 %, später 30 %.'];\n", s)
assert _n == 1, 'Der Text zum Zurückholen ist nicht da, wo faden.py ihn erwartet'
# a new player starts with a few packets in the boot: the first calls can be answered at once
rep("  if (fresh) saveGame(false);\n", "  FD.said = false; if (fresh) { G.stock = Math.min(G.maxStock, Math.max(G.stock, 4)); saveGame(false); }\n")
# the long message at the start of a night: the box says it better
s, _n = _re.subn(r"\n  toast\(\(c \? c\.name : 'Dein Clan'\) \+ ' hält ' [^\n]*", "\n  toast((c ? c.name : 'Dein Clan') + (n ? ' hält ' + n + (n === 1 ? ' Revier' : ' Reviere') + '.' : ' hat noch kein Revier. Folg der Linie zum ersten.'), 'good');", s)
assert _n == 1, 'Die Meldung zum Start der Nacht ist nicht da, wo faden.py sie erwartet'
# the big map: nineteen names on top of each other say nothing. Zoomed out it shows the numbers, a name only for yours and the one you are after; on a phone it opens where you are
rep("  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';\n  for (const r of REVIERE) {\n", "  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';\n  for (const r of REVIERE) {\n    if (G.rvk && fdLabel(g, tx(r.cx, r.cy), r)) continue;\n")
rep("$('maptip').hidden = true; bigFit(); drawBig(); mapSel(); }", "$('maptip').hidden = true; bigFit(); if (G.rvk) fdMapOpen(); drawBig(); mapSel(); }")
# the receipt and the title page
rep('<p id="e-foot"></p>', '<p id="fd-end" hidden></p>\n    <p id="e-foot"></p>')
rep("  careerReceipt(car, profit); if (G.rek)", "  careerReceipt(car, profit); fdEnd(); if (G.rek)")
rep("  $('t-garage').hidden = P.tut < 2; careerTitle();\n", "  $('t-garage').hidden = P.tut < 2; careerTitle(); fdTitle();\n")

# the rules: five short lines in place of the two long paragraphs
_p = _re.compile(r"  add\('p', 'o-note', 'So holt ihr ein Revier:.*?\n(?=\}\n)", _re.S)
assert len(_p.findall(s)) == 1, 'Die Regeln im Clan-Menü sind nicht da, wo faden.py sie erwartet'
s = _p.sub(lambda m: """  for (const [h, t] of [
    ['Holen', 'In fremden Revieren liefern und die Läufer abziehen, bis das Revier bei 0 % ist. Der Bande ist es dann weg.'],
    ['Entscheiden', 'Bei einem anderen Clan entscheidet eine Fahrt: Ihr legt eine Zeit vor, er hat ' + rvkRule('fall_h') + ' Stunden, sie zu schlagen.'],
    ['Kassieren', 'Dein Revier verdient Geld, auch wenn du nicht spielst. Hol es an deiner orangen Säule ab.'],
    ['Schützen', 'An der Säule kaufst du Läufer. Sie jagen jeden, der bei dir abzieht. Rammst du ihn selbst, gehört dir sein Geld.'],
    ['Gewinnen', 'Ein Boss hält ' + rvkRule('boss_max') + ' Reviere, ein Clan ' + rvkRule('clan_rev_max') + '. Sonntag um 20 Uhr gewinnt der Clan mit den meisten Punkten.']]) { const p = add('p', 'o-note', null); add('b', '', h + ': ', p); p.append(t); }
""", s)

rep("#start-why { margin: 6px 0 0;", """#ziel-b { height: 5px; margin-top: 6px; border-radius: 3px; background: rgba(235, 226, 189, .14); overflow: hidden; } #ziel-b[hidden] { display: none; } #ziel-f { display: block; height: 100%; margin: 0; background: var(--sodium); transition: width .4s; }
#ziel.hot .lab { color: #ff5a4d; } #ziel.hot b { color: #fff; }
#fd-feier { position: fixed; left: 0; right: 0; top: 25%; z-index: 6; pointer-events: none; text-align: center; color: #fff; font-family: var(--f-u); text-shadow: 0 2px 0 rgba(0, 0, 0, .55), 0 0 26px rgba(0, 0, 0, .8); animation: fdf 3.3s both; }
#fd-feier[hidden] { display: none; } #fd-feier small { display: block; font-size: 17px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: var(--fc); } #fd-feier b { display: block; font-size: clamp(40px, 13vh, 84px); line-height: 1; font-weight: 800; text-transform: uppercase; } #fd-feier span { display: inline-block; margin-top: 6px; padding: 3px 14px; font-size: clamp(17px, 5vh, 26px); font-weight: 700; background: var(--fc); color: #0b0e1a; text-shadow: none; }
body:has(#ph-offer:not([hidden])) #fd-feier { top: 34%; } /* somebody is behind me: small and out of the way of the road */ #fd-feier.eng { top: max(62px, 15%); } #fd-feier.eng small { display: none; } #fd-feier.eng b { font-size: clamp(24px, 6.5vh, 40px); } #fd-feier.eng span { margin-top: 3px; font-size: clamp(14px, 3.8vh, 19px); }
@keyframes fdf { 0% { opacity: 0; transform: scale(1.7); } 9% { opacity: 1; transform: scale(.96); } 13% { transform: scale(1); } 86% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.04); } } @media (prefers-reduced-motion: reduce) { #fd-feier { animation: none; } }
#fd-heute { color: var(--mint); letter-spacing: 0; text-transform: none; white-space: nowrap; }
#fd-end { margin: 10px 0 0; padding: 8px 10px; border-left: 3px solid var(--sodium); font: 600 17px var(--f-u); } #fd-end[hidden] { display: none; }
.fd-solo { margin: 14px 0 6px; } #t-rvk { margin-top: 0; background: var(--mint); color: #0b0e1a; } #t-rvk b { font-size: 26px; } #start { background: none; color: var(--sodium); border: 1px solid var(--sodium); }
body.touch.clan #ziel #ziel-t { font-size: 17px; } body.touch.clan #ziel #ziel-s { font-size: 14px; color: var(--ivory); white-space: normal; }
body.touch #rvk .fs-steps, body.touch #rvk .lab:has(+ .fs-steps) { display: none; }          /* on a phone the box and the line on the road lead to the first Revier, the button matters more */
/* the title on a phone: the name of the game stays in sight on the left, the buttons stand on a dark side */
@media (orientation: landscape) and (max-height: 520px) { #title { background: linear-gradient(90deg, rgba(11, 14, 26, .12) 30%, rgba(11, 14, 26, .88) 54%); } #title h1 { align-self: flex-start; position: sticky; top: 6px; } }
/* the street sign on a phone: whose Revier it is and how much is left gets its own row, next to a long street name it was cut off */
body.touch.clan #sign { max-width: calc(350px / var(--hz, 1)); line-height: 1.1; text-align: center; } body.touch.clan #sign-rv:not([hidden]) { display: block; margin: 2px -8px 1px; padding: 1px 6px; font-size: 14px; letter-spacing: 0; vertical-align: 0; }
/* the clan menu on a phone: as tall as the screen, and the button to start is always in sight */
body.touch #rvk { padding: 6px; } body.touch #rvk .pbox { max-height: calc(var(--vhz, var(--vh)) - 12px / var(--dz, 1)); padding: 12px 18px; } body.touch #rvk h2 { font-size: 26px; } body.touch #rvk .rk-sub { margin-bottom: 6px; }
#rvk .rvk-go { position: sticky; bottom: 0; z-index: 2; box-shadow: 0 0 0 6px rgba(13, 16, 30, .96); } .rvk-go[data-sub]:not([data-sub=""])::after { content: attr(data-sub); display: block; margin-top: 1px; font-size: 14px; font-weight: 600; opacity: .85; }
#start-why { margin: 6px 0 0;""")
rep("@media (max-height: 400px) { body.touch #ziel span { display: none; } }", "@media (max-height: 400px) { body.touch:not(.clan) #ziel span { display: none; } }")
rep("@media (max-height: 360px) { body.touch #ziel { display: none; } }", "@media (max-height: 360px) { body.touch:not(.clan) #ziel { display: none; } body.touch.clan #ziel .lab { display: none; } }")

# the window of my own post, shorter: what it brings, how full the till can get, how long the store lasts. The rest stands next to the buttons
rep("""text: 'Du bist hier Boss. ' + (lv === 1 ? 'Dein Läufer bringt ' : 'Deine ' + lv + ' Läufer bringen ') + eur0(proH) + ' pro Stunde, mehr als ' + eur0(rvkRule('kasse_max_h') * proH) + ' passen nicht in die Kasse. Was sie erwischten Angreifern abnehmen, kommt obendrauf.',""",
    """text: (lv === 1 ? 'Dein Läufer bringt ' : 'Deine ' + lv + ' Läufer bringen ') + eur0(proH) + ' pro Stunde. In die Kasse passen ' + eur0(rvkRule('kasse_max_h') * proH) + '.',""")
rep("""meta: (lv === 1 ? 'Ein Läufer hängt' : lv + ' Läufer hängen') + ' sich an jeden, der hier abzieht · Tempo: ' + RVK_TP[tp] + ' · Köpfchen: ' + RVK_KP[kp] + ' · Lager: ' + rvkStockTxt(k),""",
    """meta: 'Tempo: ' + RVK_TP[tp] + ' · Lager: ' + rvkStockTxt(k),""")
rep("""sub: 'Nicht zu kaufen. Tu jemandem hier im Kiez einen Gefallen'""", """sub: 'Erst jemandem hier einen Gefallen tun'""")
rep("""' pro Stunde, und ' + (lv + 1) + ' statt ' + lv + ' jagen den Angreifer' : 'Drei Läufer, mehr kannst du nicht kaufen'""", """' pro Stunde' : 'Drei Läufer, mehr geht nicht'""")
rep("""'Stufe ' + (tp + 1) + ' von 2 · bleiben auch an schnellen Autos dran'""", """'Stufe ' + (tp + 1) + ' von 2'""")
rep("""' von 2 · ' + (kp ? 'kommen von mehreren Seiten und bleiben länger dran' : 'einer schneidet den Weg ab, statt hinterherzufahren')""", """' von 2 · ' + (kp ? 'kreisen ihn ein' : 'schneiden den Weg ab')""")
rep("""'Läuft sonst für dich ' + e.in + '. Bis dahin bringt das Revier weniger, und einer weniger passt auf.'""", """'Solange bringt ' + e.n + ' weniger Geld.'""")
rep("""'Eine Ladung füllt das Lager eines deiner Reviere für ' + Math.round(rvkRule('lager_h') / 24) + ' Tage. Lad sie an deinem Posten ab.'""", """'Bring eine Ladung zu deinem Posten. Dann ist das Lager für ' + Math.round(rvkRule('lager_h') / 24) + ' Tage voll.'""")
rep("btn('Nacht starten', rvkPlay, 'rvk-go');", "btn('Nacht starten', rvkPlay, 'rvk-go').dataset.sub = fdWarte();")
# an offer from a Revier we are after is good news, not a warning
rep("if (foreign) w.textContent = '⚠ Fremdes Gebiet (' + foreign + '): die Bande kann dich jagen';", "const gut = foreign ? fdOffer(o) : ''; w.classList.toggle('gut', !!gut); if (foreign) w.textContent = gut || '⚠ Fremdes Gebiet (' + foreign + '): die Bande kann dich jagen';")
rep("body.touch #po-warn { font-size: 17px;", "#po-warn.gut { background: var(--mint); color: #0b0e1a; } body.touch #po-warn { font-size: 17px;")
