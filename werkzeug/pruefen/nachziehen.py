#!/usr/bin/env python3
"""Änderungen an index.html nach online/ und clans/ übernehmen.
    python3 werkzeug/pruefen/nachziehen.py [Basis]      Basis = der Commit, auf dem die Arbeit begonnen hat (sonst: gemeinsamer Vorfahr mit origin/main)
Mischt Basis -> index.html in online/index.html (wie git merge) und baut danach clans/ mit werkzeug/clankrieg/bauen.py. Bei einem Konflikt ändert es nichts und zeigt die Stelle."""
import subprocess, sys, tempfile, os, re
g = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout
os.chdir(g('rev-parse', '--show-toplevel').strip()); b = sys.argv[1] if len(sys.argv) > 1 else g('merge-base', 'HEAD', 'origin/main').strip()
with tempfile.TemporaryDirectory() as d:
    for n, f in (('o', 'online/index.html'), ('i', 'index.html')): open(f'{d}/{n}', 'w', encoding='utf-8').write(g('show', f'{b}:{f}'))
    s = subprocess.run(['git', 'merge-file', '-p', f'{d}/o', f'{d}/i', 'index.html'], capture_output=True, text=True).stdout
if '<<<<<<<' in s:
    for m in re.finditer(r'<<<<<<< [^\n]*\n(.*?)>>>>>>> [^\n]*\n', s, flags=re.S): print('KONFLIKT\n' + m.group(0)[:1500])
    sys.exit('nichts geändert: diese Stellen in online/index.html von Hand nachziehen')
for f in ('strasse.json', 'bahn.json', 'haeuser.json', 'kiez.json', 'map.json'): s = s.replace(f"fetch('{f}'", f"fetch('../{f}'")          # die Daten liegen einen Ordner höher
open('online/index.html', 'w', encoding='utf-8').write(s); print('online/index.html', len(s), 'Zeichen'); r = subprocess.run([sys.executable, 'werkzeug/clankrieg/bauen.py'], capture_output=True, text=True); print((r.stdout + r.stderr).strip()[-300:]); sys.exit(r.returncode)
