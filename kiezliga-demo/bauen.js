/* Baut stadt.js für die Kiezliga-Demo aus der Karte des Spiels (../map.json).
   Aufruf: node kiezliga-demo/bauen.js   (liest nur, ändert am Spiel nichts) */
const fs = require('fs'), path = require('path');
const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'map.json'), 'utf8'));
const r = v => Math.round(v / 10);
const names = [], nameIx = new Map();
const nid = n => { if (!nameIx.has(n)) { nameIx.set(n, names.length); names.push(n); } return nameIx.get(n); };
const st = [];
for (const s of m.st) {
  if (s[1] >= 4) continue;                                   // Fußwege fährt man nicht
  const p = []; for (const i of s[5]) p.push(r(m.nodes[2 * i]), r(m.nodes[2 * i + 1]));
  st.push([nid(m.names[s[0]]), Math.round(s[2]), p]);
}
const parks = m.areas.filter(a => a.k === 'P' || a.k === 'S' || a.k === 'C' || a.k === 'G').map(a => a.r.map(r));
const blocks = []; for (const b of m.blocks) for (const w of b.w) if (w.length >= 6) blocks.push(w.map(r));
const via = m.via.map(r);
const ecken = [
  ['Mauerpark', -1190, 200], ['Falkplatz', -1034, 590], ['Jahn-Sportpark', -667, 343], ['Arnimplatz', -628, 1232],
  ['Helmholtzplatz', 54, 274], ['Gethsemanekirche', -160, 793], ['Humannplatz', 257, 959], ['S Prenzlauer Allee', 518, 492],
  ['Kulturbrauerei', -215, -160], ['Oderberger Straße', -924, -21], ['Zionskirche', -970, -671], ['Kollwitzplatz', -63, -470],
  ['Wasserturm', 5, -764], ['Teutoburger Platz', -620, -962], ['Thälmann-Park', 773, 276], ['Fröbelplatz', 552, -30],
  ['Winsstraße', 424, -566], ['Arnswalder Platz', 1304, -811], ['Volkspark Friedrichshain', 994, -1385],
];
const out = { box: m.play.slice(), names, st, parks, blocks, via, ecken };
fs.writeFileSync(path.join(__dirname, 'stadt.js'), '/* erzeugt von bauen.js aus map.json (Kartendaten: © OpenStreetMap-Mitwirkende) */\nwindow.STADT=' + JSON.stringify(out) + ';\n');
console.log('Straßen', st.length, 'Häuser', blocks.length, 'Parks', parks.length);
