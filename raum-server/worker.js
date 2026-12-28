/* Schneetreiben online: the room server.
   One small relay per room code. It does not know the game: it hands every driver a number, tells the others who came
   and went, and passes positions on. Each player's own browser stays in charge of its own car.
   Runs on Cloudflare Workers with one Durable Object per room (see wrangler.toml). Try it at home: npx wrangler dev */

const MAX_PLAYERS = 8;          // drivers per room
const MAX_BYTES = 400;          // one message
const MAX_PER_SEC = 40;         // messages per driver and second; what comes faster is dropped
const CODE = /^[A-Z0-9]{4,8}$/;

const cleanName = s => String(s || '').replace(/[^A-Za-z0-9ÄÖÜäöüß _-]/g, '').trim().slice(0, 20);
const cleanCar = s => (/^[a-z0-9]{1,20}$/.test(String(s || '')) ? String(s) : 'taxi');
const cleanPaint = n => (Number.isInteger(n) && n >= 0 && n <= 0xffffff ? n : -1);

function originOk(req, env) {
  const allow = String(env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!allow.length) return true;                                  // nothing set: open (local testing)
  return allow.includes(req.headers.get('Origin') || '');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), m = url.pathname.match(/^\/raum\/([^/]+)$/);
    if (!m) return new Response('Schneetreiben online', { status: 200 });
    const code = m[1].toUpperCase();
    if (!CODE.test(code)) return new Response('Raumcode: 4 bis 8 Buchstaben oder Ziffern', { status: 400 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket erwartet', { status: 426 });
    if (!originOk(req, env)) return new Response('Von dieser Seite aus nicht erlaubt', { status: 403 });
    return env.RAUM.get(env.RAUM.idFromName(code)).fetch(req);
  }
};

export class Raum {
  constructor(ctx) { this.ctx = ctx; this.rate = new Map(); }
  who(ws) { try { return ws.deserializeAttachment() || null; } catch (e) { return null; } }
  peers(except) { return this.ctx.getWebSockets().filter(w => w !== except).map(w => this.who(w)).filter(Boolean); }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch (e) { } }
  others(from, o) { const s = JSON.stringify(o); for (const w of this.ctx.getWebSockets()) if (w !== from) { try { w.send(s); } catch (e) { } } }

  async fetch() {
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    const taken = new Set(this.peers().map(p => p.id));
    let id = 0; for (let i = 1; i <= MAX_PLAYERS; i++) if (!taken.has(i)) { id = i; break; }
    this.ctx.acceptWebSocket(server);
    if (!id) { this.send(server, { t: 'full' }); server.close(4001, 'voll'); return new Response(null, { status: 101, webSocket: client }); }
    const me = { id, n: 'Fahrer ' + id, c: 'taxi', p: -1 };
    server.serializeAttachment(me);
    this.send(server, { t: 'hi', id, now: Date.now(), max: MAX_PLAYERS, peers: this.peers(server) });
    this.others(server, Object.assign({ t: 'in' }, me));
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, raw) {
    const me = this.who(ws); if (!me || typeof raw !== 'string' || raw.length > MAX_BYTES) return;
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 };
    if (now - r.t >= 1000) { r.t = now; r.n = 0; }
    r.n++; this.rate.set(ws, r); if (r.n > MAX_PER_SEC) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 's') {                                               // where I am: a handful of numbers, passed on as they are
      if (!Array.isArray(m.d) || m.d.length > 12 || !m.d.every(v => Number.isFinite(v) && Math.abs(v) < 1e10)) return;
      this.others(ws, { t: 's', id: me.id, d: m.d.map(v => Math.round(v * 10) / 10), r: Array.isArray(m.r) ? m.r.slice(0, 3).map(v => +v || 0) : undefined });
    } else if (m.t === 'me') {                                       // my name, car and paint
      me.n = cleanName(m.n) || 'Fahrer ' + me.id; me.c = cleanCar(m.c); me.p = cleanPaint(m.p);
      ws.serializeAttachment(me); this.others(ws, Object.assign({ t: 'in' }, me));
    } else if (m.t === 'e') {                                        // small things everybody should notice: the horn
      if (m.k === 'horn') this.others(ws, { t: 'e', id: me.id, k: 'horn' });
    }
  }
  bye(ws) { const me = this.who(ws); this.rate.delete(ws); if (me) this.others(ws, { t: 'out', id: me.id }); }
  webSocketClose(ws, code) { this.bye(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'tschüss'); } catch (e) { } }
  webSocketError(ws) { this.bye(ws); }
}
