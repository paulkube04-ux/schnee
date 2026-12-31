# Zu zweit an einem Rechner: wird von bauen.py ausgeführt (nutzt dessen s, rep, H, R). Code in zuzweit-kopf.js und zuzweit.js, die Hülle in zuzweit.html.
import re
def zzread(f): return open(os.path.join(H, f), encoding='utf-8').read()
rep('<head>\n<meta charset="utf-8">\n', '<head>\n<meta charset="utf-8">\n<script>\n' + zzread('zuzweit-kopf.js') + '</script>\n')
rep('/* the career page: every territory, who holds it', zzread('zuzweit.js') + '/* the career page: every territory, who holds it')

# buttons: title screen and pause
rep('<small>Clan gründen oder beitreten, Reviere holen</small></button>', '<small>Clan gründen oder beitreten, Reviere holen</small></button>\n      <button type="button" id="t-zz" class="t-clan" hidden><b>Zweiten Spieler hinzufügen</b><small>Ein Bildschirm, zwei Controller, jeder mit eigenem Konto</small></button>')
rep('<button type="button" id="p-coop">Zu zweit spielen</button>', '<button type="button" id="p-zz" hidden>Zweiten Spieler hinzufügen</button><button type="button" id="p-zzpad" hidden>Controller tauschen</button><button type="button" id="p-coop">Zu zweit spielen</button>')
rep('#start-why { margin: 6px 0 0;', '''#t-zz b { font-size: 18px; } html.zz #cl-out { display: none; }
html.zz #hud > :not(.arrow):not(#bubbles):not(#pops):not(#touch) { zoom: .74; } html.zz #status .gl, html.zz #goals, html.zz #radio { display: none; } html.zz #phone { bottom: auto; top: 180px; } html.zz #speedo { left: auto; right: 22px; bottom: 26px; } html.zz body.quer #phone { top: auto; bottom: 16px; } html.zz body.quer #ph-msgs { max-height: 104px; } html.zz body.quer #phone:has(#ph-offer:not([hidden])) #ph-msgs { display: none; } html.zz body.quer #speedo { left: 252px; right: auto; bottom: 30px; }          /* half a screen: laid out like the split screen on one account */
#start-why { margin: 6px 0 0;''')
rep("coopCarLabel(); $('p-pvp').hidden = true;", "coopCarLabel(); zzPause(); $('p-pvp').hidden = true;")

# a second controller in the clan city asks first, elsewhere it joins as before
rep("} else if (!CO.on && g.index !== mine && st && !was.st && G.mode === 'play') coopJoin(g.index, false);", "} else if (!CO.on && g.index !== mine && st && !was.st && G.mode === 'play') { if (G.rvk && zzCan()) zzAsk(); else coopJoin(g.index, false); }")
rep("toast('Zweiter Controller erkannt: Start drücken, dann fährt Spieler 2 mit.');", "toast(G.rvk && zzCan() ? 'Zweiter Controller erkannt. Start drücken, dann kann Spieler 2 mit eigenem Konto dazukommen.' : 'Zweiter Controller erkannt: Start drücken, dann fährt Spieler 2 mit.');")

# the clan menu on a controller
rep("for (const id of ['xask', 'gift', 'lb',", "for (const id of ['xask', 'gift', 'rvk', 'lb',")
rep("if (!$('lb').hidden) return closeLb(); if (!$('inbox').hidden)", "if (!$('rvk').hidden) return $('rvk-back').click(); if (!$('lb').hidden) return closeLb(); if (!$('inbox').hidden)")

rep("function ensureFocus(root) {\n  const items = navItems(root); if (!items.length) return;\n", "function ensureFocus(root) {\n  const items = navItems(root); if (!items.length) return;\n  if (root.id === 'rvk' && RVK.st && PAD.rvk !== RVK.st) { PAD.rvk = RVK.st; const g = root.querySelector('.rvk-go'); if (g) { focusEl(g); return; } }          // the menu has just arrived: start on the big button, not on the way back\n")

# player two starts with the radio off, and it stays off when the night begins
rep("radioShuffle(); if (!radioHas(AU.radio))", "radioShuffle(); if (!radioHas(AU.radio) && !(ZZ && ZZ.n === 2 && !AU.radio))")

# how the screen is split: here the frame around both halves does it
rep("function splitSet(q) { OPT.quer = q;", "function splitSet(q) { if (ZZ) { ZZ.host.split(q); return; } OPT.quer = q;")

# boot, and one account only once
rep("window.READY = 1; netBoot();", "window.READY = 1; netBoot(); zzBoot();")
rep("$('t-lb').hidden = !cloudOn(); cloudShow();", "$('t-lb').hidden = !cloudOn(); zzTitle(); if (PHONE) $('t-zz').hidden = true; cloudShow();")          # its button has its place on the title screen from the start
rep("  if (!quiet) say(fresh ? 'Lege Konto an …' : 'Logge ein …');\n", "  if (zzOther(name)) { say('Diese Hälfte gehört ' + ZZ.host.name(ZZ.n) + '. Für ein anderes Konto erst „Zu zweit beenden“.', 'bad'); return; }\n  if (!quiet) say(fresh ? 'Lege Konto an …' : 'Logge ein …');\n")

# the frame around both halves; the address of the server and the texts for a failed login come from the game itself
w = zzread('zuzweit.html')
for k, p in (('CLOUD', r"^const CLOUD = \{.*?\};"), ('CLERR', r"^const CLERR = \{.*?\};"), ('CLKEY', r"^const CLKEY = '[^']+';"), ('OPTKEY', r"localStorage\.setItem\(('[^']+'), JSON\.stringify\(OPT\)\)")):
    m = re.search(p, s, re.M); assert m, 'zu zweit: ' + k + ' nicht gefunden'
    if k == 'OPTKEY': w = w.replace('/*OPTKEY*/', 'const OPTKEY = ' + m.group(1) + ';          // the settings of player one'); continue
    assert w.count('/*' + k + '*/') == 1; w = w.replace('/*' + k + '*/', m.group(0))
os.makedirs(R + 'clans', exist_ok=True)
open(R + 'clans/zu-zweit.html', 'w', encoding='utf-8').write(w)
