# source werkzeug/pruefen/umgebung.sh     macht die Shell fertig zum Prüfen: NODE_PATH, THREE und THREE_JS. Holt, was fehlt (Playwright, three.js r128, ein Browser).
# Läuft auch in einer leeren Cloud-Umgebung: Kommt Playwright nicht an seinen eigenen Browser, nimmt es das fertig installierte Chrome.
[ -d "$(npm root -g)/playwright" ] || npm install -g playwright >/dev/null 2>&1
export NODE_PATH="$(npm root -g)"
_D="$HOME/.cache/schnee"; export THREE="$_D/node_modules/three/build/three.min.js" THREE_JS="$_D/node_modules/three/build/three.min.js"
[ -f "$THREE" ] || { mkdir -p "$_D"; (cd "$_D" && npm init -y >/dev/null 2>&1; npm install three@0.128.0 >/dev/null 2>&1); }
[ -e /tmp/mp/node_modules/three ] || { mkdir -p /tmp/mp/node_modules; ln -sfn "$_D/node_modules/three" /tmp/mp/node_modules/three; }          # ältere Tests suchen es dort
if ! node -e "require('playwright').chromium.launch().then(b => b.close()).catch(() => process.exit(1))" 2>/dev/null; then
  npx playwright install chromium >/dev/null 2>&1 || true
  if ! node -e "require('playwright').chromium.launch().then(b => b.close()).catch(() => process.exit(1))" 2>/dev/null; then
    _C="${CHROME_PATH:-/usr/bin/google-chrome}"; node -e '
      const fs = require("fs"), p = require("path"), voll = require("playwright").chromium.executablePath(), v = (voll.match(/chromium-(\d+)/) || [])[1], w = voll.split("chromium-" + v)[0];
      for (const z of [voll, p.join(w, "chromium_headless_shell-" + v, "chrome-headless-shell-linux64", "chrome-headless-shell")]) { fs.mkdirSync(p.dirname(z), { recursive: true }); fs.writeFileSync(z, "#!/bin/bash\nexec " + process.argv[1] + " \"$@\"\n", { mode: 0o755 }); fs.writeFileSync(p.join(z.split(v)[0] + v, "INSTALLATION_COMPLETE"), ""); }' "$_C"
  fi
fi
node -e "require('playwright').chromium.launch().then(b => { console.log('Browser', b.version(), 'bereit'); return b.close(); }).catch(e => { console.log('KEIN BROWSER:', e.message.split('\n')[0]); })"; [ -f "$THREE" ] && echo "three.js r128 bereit" || echo "three.js FEHLT"
