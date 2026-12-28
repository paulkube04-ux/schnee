# Verschobene Autos räumen sich online von selbst auf und stehen bei allen gleich. Der Code steht in autos.js.
# bauen.py führt das als Erstes aus (für /clans/). Für /online/ selbst: python3 werkzeug/clankrieg/autos.py, einmalig, danach überspringt bauen.py es.
import os
H = os.path.dirname(os.path.abspath(__file__))
def autos(s):
    if 'const PKS = ' in s: return s
    def rep(old, new, count=1):
        nonlocal s
        assert s.count(old) == count, ('autos.py: erwartet %d, gefunden %d: %s' % (count, s.count(old), old[:90])); s = s.replace(old, new)
    # where it belongs is known from the start, to the millimetre and the same on every device
    rep("const p = { x, y, a, alarm: 0, h, sx, sy, m: kind", "const p = { x, y, a, x0: x, y0: y, a0: a, alarm: 0, h, sx, sy, m: kind")
    rep("const p = { x, y, a, alarm: 0, h, sx: 1, sy: 1, m,", "const p = { x, y, a, x0: x, y0: y, a0: a, alarm: 0, h, sx: 1, sy: 1, m,")
    rep("          if (!p.on) { p.on = true; PARKED_ACTIVE.push(p); }\n        }", "          if (!p.on) { p.on = true; PARKED_ACTIVE.push(p); } pksHit(p);\n        }")
    a = s.index("/* a new night: every parked car, bin and bike"); b = s.index("/* fences and hedges give way: a car faster", a)
    s = s[:a] + open(os.path.join(H, 'autos.js'), encoding='utf-8').read() + s[b:]
    rep("if (p.h.c.mesh) { _pv.set(p.x, 0, -p.y); _pq.setFromAxisAngle(_py, p.a); _ps.set(p.sx, p.sy, p.sz || 1); _pm4.compose(_pv, _pq, _ps); p.h.c.mesh.setMatrixAt(p.h.i, _pm4); p.h.c.mesh.instanceMatrix.needsUpdate = true; }",
        "if (p.ox || p.oy || p.oa) { const g = Math.exp(-8 * dt); p.ox *= g; p.oy *= g; p.oa *= g; if (Math.abs(p.ox) + Math.abs(p.oy) + Math.abs(p.oa) < .02) p.ox = p.oy = p.oa = 0; }          // online: gliding to where somebody else has put it\n    parkedDraw(p);")
    rep("if (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.va) < .05) { p.on = false; p.vx = p.vy = p.va = 0; PARKED_ACTIVE.splice(k, 1); }", "if (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.va) < .05 && !p.ox && !p.oy && !p.oa) { p.on = false; p.vx = p.vy = p.va = 0; PARKED_ACTIVE.splice(k, 1); }")
    rep("  netFrame(dt);\n", "  pksTick(); netFrame(dt);\n")          # davor, damit die Zeile dahinter für controller.py bleibt, wie sie ist
    rep("function duelMsg(p, m) {\n", "function duelMsg(p, m) {\n  if (m && pksMsg(p, m)) return;\n")
    return s
if __name__ == '__main__':
    F = os.path.join(H, '..', '..', 'online', 'index.html'); t = autos(open(F, encoding='utf-8').read()); open(F, 'w', encoding='utf-8').write(t); print('online/index.html:', len(t))
