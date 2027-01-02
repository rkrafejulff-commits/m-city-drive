'use strict';
// RAFI REAL DRIVE - game + public multiplayer server (TRADER RAFI)
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const crypto = require('crypto');
const { promisify } = require('util');
const { Pool } = require('pg');
const scrypt = promisify(crypto.scrypt);
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL.includes('render.com') ? { rejectUnauthorized: false } : undefined, max: 5, idleTimeoutMillis: 30000 }) : null;
let dbReady = false;
async function initAuthDb() {
  if (!pool) { console.error('DATABASE_URL is not configured'); return; }
  await pool.query(`CREATE TABLE IF NOT EXISTS players (
    id BIGSERIAL PRIMARY KEY, username VARCHAR(24) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS player_sessions (
    token_hash CHAR(64) PRIMARY KEY, player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await pool.query('CREATE INDEX IF NOT EXISTS player_sessions_expiry_idx ON player_sessions(expires_at)');
  dbReady = true;
}
const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
const cookie = (token, maxAge) => 'rrd_session=' + token + '; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=' + maxAge;
function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  const m = raw.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? m[1] : '';
}
function json(res, status, data, extra={}) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', ...extra });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve,reject) => {
    let body=''; req.on('data', chunk => { body += chunk; if (body.length > 8192) { reject(new Error('Too much data')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('Invalid JSON')); } });
    req.on('error',reject);
  });
}
async function currentPlayer(req) {
  if (!pool || !dbReady) return null;
  const token = readCookie(req,'rrd_session');
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const q = await pool.query(`SELECT p.id,p.username,p.email FROM player_sessions s JOIN players p ON p.id=s.player_id WHERE s.token_hash=$1 AND s.expires_at>NOW()`,[hashToken(token)]);
  return q.rows[0] || null;
}
async function createSession(playerId,res) {
  const token=crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO player_sessions(token_hash,player_id,expires_at) VALUES($1,$2,NOW()+INTERVAL \'30 days\')',[hashToken(token),playerId]);
  res.setHeader('Set-Cookie',cookie(token,30*24*60*60));
}
async function authRoute(req,res,url) {
  try {
    if (!pool || !dbReady) return json(res,503,{error:'Login service is starting. Please try again shortly.'});
    if (url === '/api/auth/me' && req.method === 'GET') {
      const p=await currentPlayer(req);
      return json(res,200,{authenticated:!!p,player:p?{id:p.id,username:p.username,email:p.email}:null});
    }
    if (url === '/api/auth/logout' && req.method === 'POST') {
      const token=readCookie(req,'rrd_session');
      if (token) await pool.query('DELETE FROM player_sessions WHERE token_hash=$1',[hashToken(token)]);
      return json(res,200,{ok:true},{'Set-Cookie':cookie('',0)});
    }
    if ((url === '/api/auth/register' || url === '/api/auth/login') && req.method === 'POST') {
      const b=await readBody(req);
      const email=String(b.email||'').trim().toLowerCase();
      const password=String(b.password||'');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254) return json(res,400,{error:'Enter a valid email address.'});
      if (password.length<8 || password.length>128) return json(res,400,{error:'Password must be 8 to 128 characters.'});
      let player;
      if (url.endsWith('/register')) {
        const username=String(b.username||'').trim().replace(/[<>\\u0000-\\u001f]/g,'').slice(0,24);
        if (username.length<2) return json(res,400,{error:'Name must be at least 2 characters.'});
        const salt=crypto.randomBytes(16).toString('hex');
        const derived=await scrypt(password,salt,64);
        try {
          const q=await pool.query('INSERT INTO players(username,email,password_hash) VALUES($1,$2,$3) RETURNING id,username,email',[username,email,salt+':'+derived.toString('hex')]);
          player=q.rows[0];
        } catch(e) { if (e.code==='23505') return json(res,409,{error:'This email already has an account. Please log in.'}); throw e; }
      } else {
        const q=await pool.query('SELECT id,username,email,password_hash FROM players WHERE email=$1',[email]);
        player=q.rows[0];
        if (!player) return json(res,401,{error:'Email or password is incorrect.'});
        const [salt,stored]=player.password_hash.split(':');
        const actual=await scrypt(password,salt,64);
        const expected=Buffer.from(stored,'hex');
        if (expected.length!==actual.length || !crypto.timingSafeEqual(expected,actual)) return json(res,401,{error:'Email or password is incorrect.'});
      }
      await createSession(player.id,res);
      return json(res,200,{ok:true,player:{id:player.id,username:player.username,email:player.email}});
    }
    return json(res,404,{error:'Not found'});
  } catch(e) { console.error('Auth request failed:',e.message); return json(res,500,{error:'Something went wrong. Please try again.'}); }
}

const PORT = process.env.PORT || 3000, MAX_PER_ROOM = 8, MAX_ROOMS = 300, MAX_CLIENTS = 1500;
const FILES = { '/battle-mode.js': ['battle-mode.js', 'application/javascript'], '/village.js': ['village.js', 'application/javascript'], '/menu.mp4': ['menu.mp4', 'video/mp4'], '/menu.webm': ['menu.webm', 'video/webm'], '/cars/supra.glb': ['cars/supra.glb', 'model/gltf-binary'], '/cars/house.glb': ['cars/house.glb', 'model/gltf-binary'], '/cars/bank.glb': ['cars/bank.glb', 'model/gltf-binary'], '/cars/vault.glb': ['cars/vault.glb', 'model/gltf-binary'], '/cars/pistol.glb': ['cars/pistol.glb', 'model/gltf-binary'], '/cars/officers.glb': ['cars/officers.glb', 'model/gltf-binary'], '/cars/cuffs.glb': ['cars/cuffs.glb', 'model/gltf-binary'], '/cars/diablo.glb': ['cars/diablo.glb', 'model/gltf-binary'], '/cars/bike.glb': ['cars/bike.glb', 'model/gltf-binary'], '/cars/man.glb': ['cars/man.glb', 'model/gltf-binary'], '/cars/cops.glb': ['cars/cops.glb', 'model/gltf-binary'], '/cars/police.glb': ['cars/police.glb', 'model/gltf-binary'], '/cars/kana.glb': ['cars/kana.glb', 'model/gltf-binary'], '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/three.min.js': ['three.min.js', 'application/javascript'], '/GLTFLoader.js': ['GLTFLoader.js', 'application/javascript'], '/cars/goblin.glb': ['cars/goblin.glb', 'model/gltf-binary'], '/cars/isar3.glb': ['cars/isar3.glb', 'model/gltf-binary'], '/cars/isar4.glb': ['cars/isar4.glb', 'model/gltf-binary'], '/cars/isar5.glb': ['cars/isar5.glb', 'model/gltf-binary'], '/cars/m2.glb': ['cars/m2.glb', 'model/gltf-binary'], '/cars/m4v.glb': ['cars/m4v.glb', 'model/gltf-binary'], '/cars/gt3.glb': ['cars/gt3.glb', 'model/gltf-binary'], '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/sw.js': ['sw.js', 'application/javascript'], '/icon-192.png': ['icon-192.png', 'image/png'], '/icon-512.png': ['icon-512.png', 'image/png'], '/assets/icon.svg': ['assets/icon.svg', 'image/svg+xml'] };

const rooms = new Map(); // code -> { public, members: Map(id -> client), host }
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url.startsWith('/api/auth/')) return void authRoute(req,res,url);
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: true, rooms: rooms.size })); }
  const f = FILES[url];
  if (!f) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(path.join(__dirname, f[0]), (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': f[1], 'Cache-Control': 'no-cache' }); if (url === '/' || url === '/index.html') { const html = data.toString('utf8').replace('</body>', '<script src="/battle-mode.js"></script></body>'); return res.end(html); } res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
const send = (ws, m) => { if (ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(JSON.stringify(m)); };
const cleanName = v => String(v || 'Player').replace(/[\u0000-\u001f<>]/g, '').slice(0, 14) || 'Player';
const cleanCode = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const roomList = () => [...rooms].filter(([, r]) => r.public && r.members.size < MAX_PER_ROOM).slice(0, 30)
  .map(([code, r]) => ({ code, count: r.members.size, names: [...r.members.values()].map(c => c.name) }));
let nextId = 1;

function leave(ws) {
  const r = rooms.get(ws.room);
  if (!r) return;
  r.members.delete(ws.id);
  if (!r.members.size) rooms.delete(ws.room);
  else if (r.host === ws.id) r.host = r.members.keys().next().value;
  ws.room = null; ws.state = null;
}

wss.on('connection', ws => {
  if (wss.clients.size > MAX_CLIENTS) return ws.close(1013, 'Server full');
  ws.id = 'p' + (nextId++).toString(36); ws.alive = true; ws.budget = 60;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => leave(ws));
  ws.on('message', raw => {
    if (--ws.budget < 0) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'list') return send(ws, { t: 'rooms', rooms: roomList() });
    if (m.t === 'join') {
      leave(ws);
      const code = cleanCode(m.code); if (!code) return send(ws, { t: 'error', msg: 'Enter a room code.' });
      let r = rooms.get(code);
      if (m.create && r) return send(ws, { t: 'error', msg: 'That room code is already taken.' });
      if (!m.create && !r) return send(ws, { t: 'error', msg: 'No room with that code.' });
      if (!r) { if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', msg: 'Server is full.' });
        r = { public: m.public !== false, members: new Map(), host: ws.id, env: { time: 'cycle', wx: 'auto', weather: 'clear', hour: 10 } }; rooms.set(code, r); }
      if (r.members.size >= MAX_PER_ROOM) return send(ws, { t: 'error', msg: 'That room is full.' });
      ws.room = code; ws.name = cleanName(m.name); r.members.set(ws.id, ws);
      return send(ws, { t: 'joined', id: ws.id, code, host: r.host, env: r.env });
    }
    if (m.t === 's' && ws.room && m.s && typeof m.s === 'object') { ws.state = m.s; ws.name = cleanName(m.s.n); }
    if (m.t === 'env' && ws.room && m.env && typeof m.env === 'object') {
      const r = rooms.get(ws.room);
      if (r) {
        const e = m.env, validTime = ['cycle', 'day', 'sunset', 'night'], validWx = ['auto', 'clear', 'rain', 'fog'];
        r.env = {
          time: validTime.includes(e.time) ? e.time : (r.env?.time || 'cycle'),
          wx: validWx.includes(e.wx) ? e.wx : (r.env?.wx || 'auto'),
          weather: ['clear', 'rain', 'fog'].includes(e.weather) ? e.weather : (r.env?.weather || 'clear'),
          hour: Number.isFinite(e.hour) ? ((e.hour % 24) + 24) % 24 : (r.env?.hour ?? 10)
        };
      }
    }
    if (m.t === 'leave') leave(ws);
  });
});

setInterval(() => { // relay positions about 15 times a second
  for (const r of rooms.values()) {
    const all = {};
    for (const [id, c] of r.members) if (c.state) all[id] = c.state;
    for (const c of r.members.values()) send(c, { t: 'peers', host: r.host, all, env: r.env });
  }
}, 66);
setInterval(() => { for (const ws of wss.clients) ws.budget = 60; }, 1000);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25000);

initAuthDb().catch(e => { console.error('Auth database initialization failed:',e.message); }).finally(() => {
  server.listen(PORT, () => console.log('RAFI REAL DRIVE running on port ' + PORT));
});
