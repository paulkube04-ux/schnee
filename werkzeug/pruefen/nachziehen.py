#!/usr/bin/env python3
"""Änderungen an index.html nach online/ und clans/ übernehmen.
    python3 werkzeug/pruefen/nachziehen.py [--neu] [Basis]
Nimmt alles, was sich an index.html seit der Basis geändert hat (sonst: seit dem gemeinsamen Vorfahr mit origin/main), mischt es in online/index.html und baut danach clans/ mit
werkzeug/clankrieg/bauen.py. Was nur in online/ geändert wurde, bleibt. Bei einem Konflikt ändert es nichts und zeigt die Stelle.
--neu: von der Online-Fassung der Basis ausgehen. Nötig, wenn man dieselbe Stelle in index.html nach dem ersten Nachziehen noch einmal geändert hat. Verwirft, was auf diesem Zweig nur in online/ geändert wurde."""
import subprocess, sys, tempfile, os, re
g = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout
os.chdir(g('rev-parse', '--show-toplevel').strip()); arg = [a for a in sys.argv[1:] if a != '--neu']; b = arg[0] if arg else g('merge-base', 'HEAD', 'origin/main').strip()
with tempfile.TemporaryDirectory() as d:
    open(f'{d}/i', 'w', encoding='utf-8').write(g('show', f'{b}:index.html')); open(f'{d}/o', 'w', encoding='utf-8').write(g('show', f'{b}:online/index.html') if '--neu' in sys.argv else open('online/index.html', encoding='utf-8').read())
    s = subprocess.run(['git', 'merge-file', '-p', f'{d}/o', f'{d}/i', 'index.html'], capture_output=True, text=True).stdout
if '<<<<<<<' in s:
    for m in re.finditer(r'<<<<<<< [^\n]*\n(.*?)>>>>>>> [^\n]*\n', s, flags=re.S): print('KONFLIKT\n' + m.group(0)[:1500])
    sys.exit('Nichts geändert. Hast du in online/ nichts Eigenes gemacht, hilft --neu, sonst die Stelle in online/index.html von Hand nachziehen.')
for f in ('strasse.json', 'bahn.json', 'haeuser.json', 'kiez.json', 'map.json'): s = s.replace(f"fetch('{f}'", f"fetch('../{f}'")          # die Daten liegen einen Ordner höher
open('online/index.html', 'w', encoding='utf-8').write(s); print('online/index.html', len(s), 'Zeichen'); r = subprocess.run([sys.executable, 'werkzeug/clankrieg/bauen.py'], capture_output=True, text=True); print((r.stdout + r.stderr).strip()[-300:]); sys.exit(r.returncode)
