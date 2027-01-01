'use strict';
// RAFI REAL DRIVE - game + public multiplayer server (TRADER RAFI)
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000, MAX_PER_ROOM = 8, MAX_ROOMS = 300, MAX_CLIENTS = 1500;
const FILES = { '/village.js': ['village.js', 'application/javascript'], '/menu.mp4': ['menu.mp4', 'video/mp4'], '/menu.webm': ['menu.webm', 'video/webm'], '/cars/supra.glb': ['cars/supra.glb', 'model/gltf-binary'], '/cars/house.glb': ['cars/house.glb', 'model/gltf-binary'], '/cars/bank.glb': ['cars/bank.glb', 'model/gltf-binary'], '/cars/vault.glb': ['cars/vault.glb', 'model/gltf-binary'], '/cars/pistol.glb': ['cars/pistol.glb', 'model/gltf-binary'], '/cars/officers.glb': ['cars/officers.glb', 'model/gltf-binary'], '/cars/cuffs.glb': ['cars/cuffs.glb', 'model/gltf-binary'], '/cars/diablo.glb': ['cars/diablo.glb', 'model/gltf-binary'], '/cars/bike.glb': ['cars/bike.glb', 'model/gltf-binary'], '/cars/man.glb': ['cars/man.glb', 'model/gltf-binary'], '/cars/cops.glb': ['cars/cops.glb', 'model/gltf-binary'], '/cars/police.glb': ['cars/police.glb', 'model/gltf-binary'], '/cars/kana.glb': ['cars/kana.glb', 'model/gltf-binary'], '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/three.min.js': ['three.min.js', 'application/javascript'], '/GLTFLoader.js': ['GLTFLoader.js', 'application/javascript'], '/cars/goblin.glb': ['cars/goblin.glb', 'model/gltf-binary'], '/cars/isar3.glb': ['cars/isar3.glb', 'model/gltf-binary'], '/cars/isar4.glb': ['cars/isar4.glb', 'model/gltf-binary'], '/cars/isar5.glb': ['cars/isar5.glb', 'model/gltf-binary'], '/cars/m2.glb': ['cars/m2.glb', 'model/gltf-binary'], '/cars/m4v.glb': ['cars/m4v.glb', 'model/gltf-binary'], '/cars/gt3.glb': ['cars/gt3.glb', 'model/gltf-binary'], '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/sw.js': ['sw.js', 'application/javascript'], '/icon-192.png': ['icon-192.png', 'image/png'], '/icon-512.png': ['icon-512.png', 'image/png'] };

const rooms = new Map(); // code -> { public, members: Map(id -> client), host }
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: true, rooms: rooms.size })); }
  const f = FILES[url];
  if (!f) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(path.join(__dirname, f[0]), (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': f[1], 'Cache-Control': 'no-cache' }); res.end(data);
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

server.listen(PORT, () => console.log('RAFI REAL DRIVE running on port ' + PORT));
