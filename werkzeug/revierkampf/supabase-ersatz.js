// stands in for Supabase's REST endpoint: POST /rest/v1/rpc/<fn> with named JSON arguments -> select public.<fn>(...)
const http = require('http'), { Pool } = require('pg');
const pool = new Pool({ host: '/tmp/pg', port: 5544, user: 'postgres', database: 'postgres' });
http.createServer((req, res) => {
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
}).listen(8790, () => console.log('shim on 8790'));
