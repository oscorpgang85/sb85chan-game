// Serwer gry Magic Beach Motel — jedno lobby dla wszystkich graczy (WebSocket).
// Gracze wysyłają swój stan (t:'s') kilka–kilkanaście razy na sekundę; serwer co 1/8 s wysyła każdemu jedną paczkę
// ze stanami najbliższych graczy (maks. 30, tylko zmienione, dalsi rzadziej). Czat, automat i TV idą do wszystkich,
// air hockey do graczy w pobliżu stołu. Głos działa bezpośrednio między graczami (PeerJS) — serwer tylko podaje id.
const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const MAX = 300, TICK = 125, NEAR = 12, VIEW = 30, KEEP = 1500;
const clients = new Map();   // id → { ws, st, seq, pos, sent: Map }
let stats = { in: 0, out: 0 };
let listDirty = false;   // lista graczy (nicki) zmieniła się → wyślij wszystkim przy najbliższym takcie

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' });
  res.end(`Magic Beach Motel — serwer działa. Graczy: ${clients.size}\n`);
});
const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });

const send = (c, d) => { if (c.ws.readyState === 1) { try { c.ws.send(typeof d === 'string' ? d : JSON.stringify(d)); stats.out++; } catch { /* */ } } };
const okId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(s);

wss.on('connection', (ws) => {
  if (clients.size >= MAX) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); return; }
  let id = null;
  ws.on('message', (raw) => {
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== 'object' || typeof d.t !== 'string') return;
    stats.in++;
    if (!id) {   // pierwsza wiadomość: hello z id gracza (= jego id w PeerJS, potrzebne do czatu głosowego)
      if (d.t !== 'hello') return;
      id = okId(d.pid) && !clients.has(d.pid) ? d.pid : 'g' + Math.random().toString(36).slice(2, 12);
      clients.set(id, { ws, st: null, seq: 0, pos: null, sent: new Map() });
      send(clients.get(id), { t: 'id', id });
      return;
    }
    const c = clients.get(id);
    if (!c) return;
    d.id = id;
    if (d.t === 's') { const n = String(d.n || '').slice(0, 16); if (c.nick !== n) { c.nick = n; listDirty = true; } c.st = d; c.seq++; c.pos = { x: +d.x || 0, y: +d.y || 0, z: +d.z || 0 }; return; }
    if (d.t === 'hb') return;
    if (d.t === 'c') d.m = String(d.m || '').slice(0, 120);
    const msg = JSON.stringify(d);
    if (d.t === 'ah') {
      for (const [oid, o] of clients) if (oid !== id && o.pos && c.pos && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < 35) send(o, msg);
      return;
    }
    for (const [oid, o] of clients) if (oid !== id) send(o, msg);
  });
  const drop = () => {
    if (!id || !clients.delete(id)) return;
    listDirty = true;
    const msg = JSON.stringify({ t: 'leave', id });
    for (const o of clients.values()) { o.sent.delete(id); send(o, msg); }
  };
  ws.on('close', drop); ws.on('error', drop);
});

let tickN = 0;
setInterval(() => {
  tickN++;
  const now = Date.now(), list = [...clients.entries()].filter(([, c]) => c.st && c.pos);
  for (const [id, c] of clients) {
    if (!c.pos) continue;
    const near = [];
    for (const [oid, o] of list) {
      if (oid === id || o.st.w !== c.st?.w) continue;
      near.push([Math.hypot(o.pos.x - c.pos.x, o.pos.y - c.pos.y, o.pos.z - c.pos.z), oid, o]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const pack = [];
    for (const [d, oid, o] of near.slice(0, VIEW)) {
      const s = c.sent.get(oid), changed = !s || s.seq !== o.seq, old = !s || now - s.at > KEEP;
      if (!(changed || old)) continue;
      if (d > NEAR && !old && tickN % 2) continue;
      pack.push(o.st); c.sent.set(oid, { seq: o.seq, at: now });
    }
    if (pack.length) send(c, { t: 'b', s: pack });
  }
}, TICK);
setInterval(() => {
  if (!listDirty) return;
  listDirty = false;
  const msg = JSON.stringify({ t: 'pl', p: [...clients.values()].filter(c => c.nick).map(c => c.nick) });
  for (const c of clients.values()) send(c, msg);
}, 1000);
setInterval(() => { const hb = JSON.stringify({ t: 'hb' }); for (const c of clients.values()) send(c, hb); }, 2000);
setInterval(() => { console.log(`gracze: ${clients.size}, odebrane/s: ${(stats.in / 30).toFixed(0)}, wysłane/s: ${(stats.out / 30).toFixed(0)}`); stats = { in: 0, out: 0 }; }, 30000);

server.listen(PORT, () => console.log('Magic Beach Motel — serwer na porcie ' + PORT));
