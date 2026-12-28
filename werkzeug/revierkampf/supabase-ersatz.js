// stands in for Supabase's REST endpoint: POST /rest/v1/rpc/<fn> with named JSON arguments -> select public.<fn>(...)
const http = require('http'), { Pool } = require('pg');
const pool = new Pool({ host: '/tmp/pg', port: 5544, user: 'postgres', database: 'postgres' });
const srv = http.createServer((req, res) => {
  if (req.url === '/stats') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(stat)); return; }
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  const m = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(req.url); let b = '';
  req.on('data', d => b += d); req.on('end', async () => {
    if (!m) { res.writeHead(404, cors); res.end(); return; }
    try {
      const a = JSON.parse(b || '{}'), ks = Object.keys(a), sql = 'set role anon; select public.' + m[1] + '(' + ks.map((k, i) => k + ' => $' + (i + 1)).join(', ') + ') as r';
      const c = await pool.connect(); try { await c.query('set role anon'); const q = await c.query('select public.' + m[1] + '(' + ks.map((k, i) => k + ' => $' + (i + 1)).join(', ') + ') as r', ks.map(k => a[k] !== null && typeof a[k] === 'object' ? JSON.stringify(a[k]) : a[k])); res.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, cors)); res.end(JSON.stringify(q.rows[0].r)); } finally { await c.query('reset role'); c.release(); }
    } catch (e) { console.log('SHIM ERR', m[1], e.message); res.writeHead(400, cors); res.end(JSON.stringify({ message: e.message })); }
  });
});
// and for Supabase Realtime: joins and broadcasts on a channel, passed on to everybody else in it (never back to the sender)
const { WebSocketServer } = require('ws'); const wss = new WebSocketServer({ noServer: true }), rooms = new Map(); const stat = { sent: 0, by: {} };
// VERZUG=60,60 node supabase-ersatz.js: a line like the real one, 60 ms on the way and up to 60 ms more at random, with a hiccup now and then
const [LAG, JIT] = (process.env.VERZUG || '0,0').split(',').map(Number);
function later(o, txt) { if (!LAG) { o.send(txt); return; } const now = Date.now(); o.due = Math.max(o.due || 0, now + LAG + Math.random() * JIT + (Math.random() < .03 ? 150 : 0)); setTimeout(() => { if (o.readyState === 1) o.send(txt); }, o.due - now); }
wss.on('connection', ws => { ws.topics = new Set(); ws.on('message', d => { let m; try { m = JSON.parse(d); } catch (e) { return; }
  if (m.event === 'phx_join') { ws.topics.add(m.topic); if (!rooms.has(m.topic)) rooms.set(m.topic, new Set()); rooms.get(m.topic).add(ws); ws.send(JSON.stringify({ topic: m.topic, event: 'phx_reply', ref: m.ref, payload: { status: 'ok', response: { postgres_changes: [] } } })); }
  else if (m.event === 'heartbeat') ws.send(JSON.stringify({ topic: 'phoenix', event: 'phx_reply', ref: m.ref, payload: { status: 'ok', response: {} } }));
  else if (m.event === 'broadcast' && ws.topics.has(m.topic)) { stat.sent++; const i = m.payload && m.payload.payload && m.payload.payload.i; stat.by[i] = (stat.by[i] || 0) + 1; for (const o of rooms.get(m.topic) || []) if (o !== ws && o.readyState === 1) later(o, JSON.stringify({ topic: m.topic, event: 'broadcast', ref: null, payload: m.payload })); } });
  ws.on('close', () => { for (const t of ws.topics) rooms.get(t).delete(ws); }); });
srv.on('upgrade', (req, sock, head) => { if (req.url.startsWith('/realtime/v1/websocket')) wss.handleUpgrade(req, sock, head, ws => wss.emit('connection', ws)); else sock.destroy(); });
srv.listen(8790, () => console.log('shim on 8790'));
