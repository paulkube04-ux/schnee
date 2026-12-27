// Prüft die Versand-Funktion supabase/functions/ck-push/index.ts ohne Netz:
// 1. Verschlüsselung gegen das Beispiel aus RFC 8291 (Anhang A), Byte für Byte
// 2. frisch verschlüsselte Nachricht lässt sich mit einer fremden Bibliothek (http_ece) auf der Empfängerseite lesen
// 3. die Unterschrift (VAPID) ist gültig und nennt den richtigen Zustelldienst
// 4. ein ganzer Lauf gegen nachgestellte Datenbank und Zustelldienste: Schlüssel anlegen, senden, tote Handys melden, Hängendes liegen lassen
// Aufruf: node test-push.mjs <Repo-Ordner>   · braucht Node 22 und (für 2.) das Paket http_ece, zu finden über NODE_PATH oder /tmp/mp
import fs from 'fs'; import os from 'os'; import path from 'path'; import crypto from 'crypto'; import { createRequire } from 'module'; import { pathToFileURL } from 'url';
const ROOT = process.argv[2] || '.', tmp = path.join(os.tmpdir(), 'ck-push-' + process.pid + '.mjs');
fs.copyFileSync(path.join(ROOT, 'supabase/functions/ck-push/index.ts'), tmp);          // die Datei enthält nur JavaScript, Node will aber die Endung
const F = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);
let bad = 0; const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'ok: ' : 'FEHLER: ') + what + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
const b64u = b => Buffer.from(b).toString('base64url'), te = new TextEncoder();

// 1. RFC 8291, Anhang A
const V = { text: 'When I grow up, I want to be a watermelon',
  asPub: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', asPriv: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPub: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', uaPriv: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg', salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN' };
const raw = Buffer.from(V.asPub, 'base64url'), jwk = { kty: 'EC', crv: 'P-256', d: V.asPriv, x: b64u(raw.subarray(1, 33)), y: b64u(raw.subarray(33, 65)) };
const out = await F.verschluesseln({ p256dh: V.uaPub, auth: V.auth }, te.encode(V.text), { jwk, pub: V.asPub, salt: V.salt });
ok('RFC 8291: verschlüsselte Nachricht stimmt Byte für Byte', b64u(out) === V.body, b64u(out) === V.body ? undefined : b64u(out).slice(0, 60));

// 2. frisch verschlüsselt, mit fremder Bibliothek entschlüsselt
let ece = null; for (const base of [process.env.NODE_PATH, '/tmp/mp/node_modules'].filter(Boolean)) try { ece = createRequire(path.join(base, 'x.js'))('http_ece'); break; } catch (e) { }
const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
const abo = { endpoint: 'https://fcm.googleapis.com/fcm/send/test-handy', p256dh: b64u(ua.getPublicKey()), auth: b64u(auth) };
const msg = JSON.stringify({ t: 'Dein Revier wird abgezogen', b: 'Paul ist gerade an der Gethsemanekirche zugange. Äöü ß €.', e: 'gethse' });
const enc = await F.verschluesseln(abo, te.encode(msg));
if (ece) ok('Empfänger liest die Nachricht (http_ece)', ece.decrypt(Buffer.from(enc), { version: 'aes128gcm', privateKey: ua, authSecret: auth }).toString('utf8') === msg);
else console.log('übersprungen: http_ece nicht gefunden');
const enc2 = await F.verschluesseln(abo, te.encode(msg));
ok('jede Nachricht mit eigenem Salz und Schlüssel', b64u(enc) !== b64u(enc2) && enc.length === enc2.length && enc.length === 16 + 5 + 65 + te.encode(msg).length + 1 + 16);

// 3. VAPID
const keys = await F.neueSchluessel(), sub = 'https://paulkube04-ux.github.io/schnee/clans/';
const h = await F.vapid(abo.endpoint, keys, sub, 1800000000000), m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(h);
ok('VAPID-Kopf hat die richtige Form', !!m && m[4] === keys.pub && Buffer.from(keys.pub, 'base64url').length === 65);
const claims = JSON.parse(Buffer.from(m[2], 'base64url')), head = JSON.parse(Buffer.from(m[1], 'base64url'));
ok('nennt Zustelldienst, Absender und läuft nach 12 Stunden ab', claims.aud === 'https://fcm.googleapis.com' && claims.sub === sub && claims.exp === 1800000000 + 12 * 3600 && head.alg === 'ES256', claims);
const pubKey = await crypto.subtle.importKey('raw', Buffer.from(keys.pub, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
ok('Unterschrift ist gültig', await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pubKey, Buffer.from(m[3], 'base64url'), te.encode(m[1] + '.' + m[2])));

// 4. ein ganzer Lauf gegen nachgestellte Gegenstellen
const mk = n => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); const a = crypto.randomBytes(16); return { ecdh: e, authB: a, abo: { endpoint: n, p256dh: b64u(e.getPublicKey()), auth: b64u(a) } }; };
const paul = mk('https://fcm.googleapis.com/fcm/send/paul'), lea = mk('https://web.push.apple.com/QOlea'), alt = mk('https://updates.push.services.mozilla.com/wpush/v2/alt'), lahm = mk('https://fcm.googleapis.com/fcm/send/lahm'), fremd = mk('https://boese.example.com/x');
const db = { keys: null, post: [
  { id: 1, titel: 'Dein Revier wird abgezogen', inhalt: 'Max ist gerade am Helmholtzplatz zugange.', ecke: 'helmi', ttl: 900, abos: [paul.abo] },
  { id: 2, titel: 'Helmholtzplatz wackelt!', inhalt: 'Max greift an.', ecke: 'helmi', ttl: 43200, abos: [lea.abo, alt.abo, fremd.abo] },
  { id: 3, titel: 'Verteidigt', inhalt: 'bleibt liegen', ecke: null, ttl: 60, abos: [lahm.abo] },
  { id: 4, titel: 'ohne Handy', inhalt: 'niemand da', ecke: null, ttl: 60, abos: [] }] };
const calls = [], pushes = [];
const fake = async (url, o) => {
  if (url.startsWith('https://db.test/rest/v1/rpc/')) {
    const fn = url.split('/').pop(), a = JSON.parse(o.body); calls.push([fn, a]);
    if (o.headers.apikey !== 'pk' || a.p_tor !== 'T') return { status: 200, json: async () => ({ err: 'tor' }) };
    if (fn === 'ck_push_holen') return { status: 200, json: async () => ({ ok: true, keys: db.keys, post: db.post }) };
    if (fn === 'ck_push_schluessel') { if (!db.keys) db.keys = { priv: a.p_priv, pub: a.p_pub }; return { status: 200, json: async () => ({ ok: true, keys: db.keys }) }; }
    if (fn === 'ck_push_fertig') { db.fertig = a; return { status: 200, json: async () => ({ ok: true }) }; }
  }
  pushes.push({ url, o }); return { status: url.endsWith('/alt') ? 410 : url.endsWith('/lahm') ? 503 : 201 };
};
ok('falscher Einmal-Schlüssel: nichts passiert', (await F.lauf({ url: 'https://db.test', key: 'pk', sub }, 'X', fake)).err === 'tor' && pushes.length === 0);
const r = await F.lauf({ url: 'https://db.test', key: 'pk', sub }, 'T', fake);
ok('Lauf: 2 zugestellt, 1 totes Handy, 1 hängt', r.ok && r.post === 4 && r.gesendet === 2 && r.tot === 2 && r.fehler === 1, r);
ok('Schlüssel beim ersten Lauf angelegt und gespeichert', !!db.keys && db.keys.priv.kty === 'EC' && !!db.keys.priv.d && calls.filter(c => c[0] === 'ck_push_schluessel').length === 1);
ok('fremde Adresse wird nie angesprochen', !pushes.some(p => p.url.includes('boese')) && pushes.length === 4, pushes.map(p => p.url));
ok('erledigt gemeldet: 1, 2, 4; die hängende bleibt; tote Handys abgemeldet', JSON.stringify(db.fertig.p_ids) === '[1,2,4]' && db.fertig.p_tot.includes(alt.abo.endpoint) && db.fertig.p_tot.includes(fremd.abo.endpoint) && db.fertig.p_tot.length === 2, db.fertig);
const p1 = pushes.find(p => p.url === paul.abo.endpoint);
ok('Kopfzeilen für den Zustelldienst', p1.o.method === 'POST' && p1.o.headers['Content-Encoding'] === 'aes128gcm' && p1.o.headers.TTL === '900' && /^vapid t=.+, k=/.test(p1.o.headers.Authorization) && p1.o.headers.Authorization.endsWith(db.keys.pub));
if (ece) { const t = JSON.parse(ece.decrypt(Buffer.from(p1.o.body), { version: 'aes128gcm', privateKey: paul.ecdh, authSecret: paul.authB }).toString('utf8')); ok('Pauls Handy liest Titel, Text und Revier', t.t === 'Dein Revier wird abgezogen' && /Helmholtzplatz/.test(t.b) && t.e === 'helmi', t); }
const r2 = await F.lauf({ url: 'https://db.test', key: 'pk', sub }, 'T', fake);
ok('zweiter Lauf nimmt dieselben Schlüssel', r2.ok && calls.filter(c => c[0] === 'ck_push_schluessel').length === 1);
console.log(bad ? 'FEHLER: ' + bad : 'ALLES BESTANDEN'); process.exit(bad ? 1 : 0);
