// Schneetreiben Clankrieg: verschickt die Handy-Nachrichten (Web-Push).
//
// Die Datenbank legt Nachrichten in einen Postausgang und stößt diese Funktion an (siehe supabase-clankrieg.sql, ck_push_ping).
// Sie bekommt dabei einen Einmal-Schlüssel ("tor") mit, holt damit den Postausgang ab, verschlüsselt jede Nachricht für das
// Handy des Empfängers (RFC 8291, aes128gcm), unterschreibt sie (VAPID, RFC 8292) und gibt sie beim Zustelldienst ab.
// Die Funktion braucht keine eigenen Geheimnisse: Das Schlüsselpaar für die Unterschrift legt sie beim ersten Lauf selbst an
// und speichert es in der Datenbank. Wer sie ohne gültigen Einmal-Schlüssel ruft, erreicht nichts.
//
// Einrichten: in Supabase unter Edge Functions als "ck-push" anlegen (JWT-Prüfung aus), dann im SQL Editor
//   select public.ck_push_einrichten('https://<projekt>.supabase.co/functions/v1/ck-push', '<öffentlicher Schlüssel>');
// Die Datei kommt ohne Pakete aus und läuft auch in Node (siehe werkzeug/clankrieg/test-push.mjs).

const te = new TextEncoder();
const b64u = (buf) => { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => { const t = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); return o; };
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
// Nur diese Zustelldienste werden angesprochen, was auch immer im Abo steht
const DIENST = /^https:\/\/(fcm\.googleapis\.com|[a-z0-9-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\//;

async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}

/* Ein neues Schlüsselpaar für die Unterschrift: der private Teil als JWK, der öffentliche so, wie ihn der Browser beim Anmelden braucht */
export async function neueSchluessel() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { priv: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)) };
}

/* Die Unterschrift, mit der sich der Absender beim Zustelldienst ausweist (gilt 12 Stunden für diesen Dienst) */
export async function vapid(endpoint, keys, sub, now) {
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor((now || Date.now()) / 1000) + 12 * 3600, sub })));
  const k = await crypto.subtle.importKey('jwk', keys.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(head + '.' + body));
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + keys.pub;
}

/* Den Text so verschlüsseln, dass nur dieses eine Handy ihn lesen kann. fest: nur für den Test (Schlüssel und Salz aus RFC 8291) */
export async function verschluesseln(abo, klartext, fest) {
  const ua = unb64u(abo.p256dh), auth = unb64u(abo.auth);
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const as = fest ? { privateKey: await crypto.subtle.importKey('jwk', fest.jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), publicKey: null }
    : await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = fest ? unb64u(fest.pub) : new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const geheim = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(auth, geheim, cat(te.encode('WebPush: info\0'), ua, asPub), 32);
  const salt = fest ? unb64u(fest.salt) : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(klartext, new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, asPub.length]), asPub, ct);
}

/* Eine Nachricht an ein Handy: zurück kommt der Status des Zustelldienstes (201 angenommen, 404/410 das Handy gibt es nicht mehr) */
export async function senden(abo, nachricht, ttl, keys, sub, holen) {
  if (!DIENST.test(abo.endpoint)) return 410;
  const body = await verschluesseln(abo, te.encode(JSON.stringify(nachricht)));
  const r = await (holen || fetch)(abo.endpoint, { method: 'POST', body, headers: { 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: String(ttl), Urgency: 'high', Authorization: await vapid(abo.endpoint, keys, sub) } });
  return r.status;
}

/* Ein Lauf: Postausgang holen, beim ersten Mal die Schlüssel anlegen, alles verschicken, Erledigtes melden */
export async function lauf(cfg, tor, holen) {
  const f = holen || fetch;
  const rpc = async (fn, args) => { const r = await f(cfg.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.key, Authorization: 'Bearer ' + cfg.key }, body: JSON.stringify(args) }); return r.json(); };
  const p = await rpc('ck_push_holen', { p_tor: tor }); if (!p || !p.ok) return { err: (p && p.err) || 'holen' };
  let keys = p.keys; if (!keys) { const n = await neueSchluessel(), s = await rpc('ck_push_schluessel', { p_tor: tor, p_priv: n.priv, p_pub: n.pub }); if (!s || !s.ok) return { err: 'schluessel' }; keys = s.keys; }
  const fertig = [], tot = []; let gesendet = 0, fehler = 0;
  for (const m of p.post) {
    let offen = false;
    for (const abo of m.abos) {
      let st = 0; try { st = await senden(abo, { t: m.titel, b: m.inhalt, e: m.ecke || '' }, m.ttl, keys, cfg.sub, holen); } catch (e) { st = 0; }
      if (st >= 200 && st < 300) gesendet++; else if (st === 404 || st === 410) tot.push(abo.endpoint); else { fehler++; if (st === 0 || st === 429 || st >= 500) offen = true; }
    }
    if (!offen) fertig.push(m.id);          // was am Dienst hängt, bleibt liegen und geht beim nächsten Anstoß noch einmal hinaus
  }
  if (fertig.length || tot.length) await rpc('ck_push_fertig', { p_tor: tor, p_ids: fertig, p_tot: tot });
  return { ok: true, post: p.post.length, gesendet, tot: tot.length, fehler };
}

// @ts-ignore: Deno gibt es nur in der Edge Function
if (typeof Deno !== 'undefined') Deno.serve(async (req) => {
  const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
  try {
    const b = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    if (!b || typeof b.tor !== 'string' || !/^[0-9a-f]{48}$/.test(b.tor)) return json({ err: 'tor' }, 400);
    // @ts-ignore
    const url = Deno.env.get('SUPABASE_URL'), key = (typeof b.key === 'string' && b.key) || Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !key) return json({ err: 'umgebung' }, 500);
    return json(await lauf({ url, key, sub: 'https://paulkube04-ux.github.io/schnee/clans/' }, b.tor));
  } catch (e) { return json({ err: String(e && e.message || e) }, 500); }
});
