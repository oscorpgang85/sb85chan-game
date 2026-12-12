// Serwer gry Magic Beach Motel — jedno lobby dla wszystkich graczy (WebSocket).
// Gracze wysyłają swój stan (t:'s') kilka–kilkanaście razy na sekundę; serwer co 1/8 s wysyła każdemu jedną paczkę
// ze stanami najbliższych graczy (maks. 30, tylko zmienione, dalsi rzadziej). Czat, automat i TV idą do wszystkich,
// air hockey do graczy w pobliżu stołu. Głos działa bezpośrednio między graczami (PeerJS) — serwer tylko podaje id.
// Admin: hasło w zmiennej środowiskowej ADMIN_KEY (Render → Environment); gracz wpisuje w czacie „/admin hasło”.
// Admin banuje graczy z tabelki (ban = IP + id urządzenia). Przedmioty na ziemi (bluza) trzyma serwer — widzą je wszyscy.
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const MAX = 300, TICK = 125, NEAR = 12, VIEW = 30, KEEP = 1500;
const clients = new Map();   // id → { ws, st, seq, pos, sent: Map }
let stats = { in: 0, out: 0 };
let listDirty = false;
const ADMIN_KEY = process.env.ADMIN_KEY || '';
// ADMIN_IP (Render → Environment): admin tylko z tych adresów IP (po przecinku); swoje IP widać pod /ip. Puste = z każdego IP.
const ADMIN_IPS = (process.env.ADMIN_IP || '').split(',').map(s => s.trim()).filter(Boolean);
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const ipOk = (ip) => !ADMIN_IPS.length || ADMIN_IPS.includes(ip);
// shortcut: bany tylko w pamięci (znikają po restarcie / deployu serwera), przy potrzebie trwałych — dysk albo baza na Renderze
const bans = { ip: new Set(), cid: new Set() };
// wyciszeni (po id urządzenia, nie IP — jedno IP mają często całe sieci komórkowe): ich czat nie idzie dalej, głos wyciszają u siebie inni gracze
// shortcut: kto wyczyści dane przeglądarki, zgubi wyciszenie — wtedy zostaje ban
const mutes = new Set();
const isMuted = (c) => mutes.has(c.cid || c.ws);   // bez id urządzenia (zablokowany localStorage) — wyciszenie do rozłączenia
const keyOk = (k) => { if (!ADMIN_KEY || typeof k !== 'string') return false; const a = Buffer.from(k), b = Buffer.from(ADMIN_KEY); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const ITEM_KINDS = new Set(['hoodie']), items = new Map();   // iid → { k, x, y, z } — przedmioty leżące na ziemi
const SERVER_ONLY = new Set(['id', 'b', 'pl', 'hb', 'full', 'banned', 'admin', 'ban', 'unban', 'drop', 'pick', 'items', 'got', 'mute', 'muted']);   // tych typów gracz nie może rozesłać innym
const itemList = () => JSON.stringify({ t: 'items', l: [...items].map(([i, v]) => ({ i, ...v })) });   // lista graczy (nicki) zmieniła się → wyślij wszystkim przy najbliższym takcie

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' });
  if (req.url === '/ip') { res.end(`Twoje IP: ${ipOf(req)}\n`); return; }   // do ustawienia ADMIN_IP
  res.end(`Magic Beach Motel — serwer działa. Graczy: ${clients.size}\n`);
});
const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });

const send = (c, d) => { if (c.ws.readyState === 1) { try { c.ws.send(typeof d === 'string' ? d : JSON.stringify(d)); stats.out++; } catch { /* */ } } };
const okId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(s);

wss.on('connection', (ws, req) => {
  if (clients.size >= MAX) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); return; }
  let id = null;
  const ip = ipOf(req);
  ws.on('message', (raw) => {
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== 'object' || typeof d.t !== 'string') return;
    stats.in++;
    if (!id) {   // pierwsza wiadomość: hello z id gracza (= jego id w PeerJS, potrzebne do czatu głosowego)
      if (d.t !== 'hello') return;
      const cid = okId(d.cid) ? d.cid : '';
      // admin wchodzi zawsze (np. ta sama sieć co zbanowany)
      if (!(keyOk(d.k) && ipOk(ip)) && (bans.ip.has(ip) || (cid && bans.cid.has(cid)))) { ws.send(JSON.stringify({ t: 'banned' })); ws.close(); return; }
      id = okId(d.pid) && !clients.has(d.pid) ? d.pid : 'g' + Math.random().toString(36).slice(2, 12);
      clients.set(id, { ws, st: null, seq: 0, pos: null, sent: new Map(), ip, cid, admin: false, tries: 0 });
      send(clients.get(id), { t: 'id', id });
      send(clients.get(id), itemList());
      listDirty = true;
      return;
    }
    const c = clients.get(id);
    if (!c) return;
    d.id = id;
    if (d.t === 's') { const n = String(d.n || '').slice(0, 16); if (c.nick !== n) { c.nick = n; listDirty = true; } c.st = d; c.seq++; c.pos = { x: +d.x || 0, y: +d.y || 0, z: +d.z || 0 }; return; }
    if (d.t === 'hb') return;
    if (d.t === 'admin') {
      if (!ipOk(c.ip)) { send(c, { t: 'admin', ok: false, ip: true }); return; }   // nie z komputera właściciela
      const ok = ++c.tries <= 5 && keyOk(d.k); if (ok) { c.admin = true; listDirty = true; } send(c, { t: 'admin', ok }); return;
    }
    if (d.t === 'ban' && c.admin) {
      const o = clients.get(d.target);
      if (o && !o.admin) { bans.ip.add(o.ip); if (o.cid) bans.cid.add(o.cid); send(o, { t: 'banned' }); o.ws.close(); send(c, { t: 'admin', ok: true, banned: o.nick || 'Gracz' }); }
      return;
    }
    if (d.t === 'mute' && c.admin) {
      const o = clients.get(d.target);
      if (o && !o.admin) {
        const on = !isMuted(o), k = o.cid || o.ws;
        on ? mutes.add(k) : mutes.delete(k);
        send(o, { t: 'muted', on }); send(c, { t: 'admin', ok: true, muted: o.nick || 'Gracz', on }); listDirty = true;
      }
      return;
    }
    if (d.t === 'unban' && c.admin) { bans.ip.clear(); bans.cid.clear(); send(c, { t: 'admin', ok: true, unbanned: true }); return; }
    if (d.t === 'drop') {
      const x = +d.x, y = +d.y, z = +d.z;
      // shortcut: serwer nie wie, czy gracz naprawdę miał bluzę — limit 20 przedmiotów na ziemi chroni przed zalaniem
      if (ITEM_KINDS.has(d.k) && [x, y, z].every(Number.isFinite) && items.size < 20) {
        items.set(Math.random().toString(36).slice(2, 10), { k: d.k, x, y, z });
        const l = itemList(); for (const o of clients.values()) send(o, l);
      }
      return;
    }
    if (d.t === 'pick') {
      const it = items.get(d.iid);
      if (it && items.delete(d.iid)) { send(c, { t: 'got', k: it.k }); const l = itemList(); for (const o of clients.values()) send(o, l); }
      return;
    }
    if (SERVER_ONLY.has(d.t)) return;
    if (d.t === 'c') { if (isMuted(c)) { send(c, { t: 'muted', on: true }); return; } d.m = String(d.m || '').slice(0, 120); }
    const msg = JSON.stringify(d);
    if (d.t === 'ah') {
      for (const [oid, o] of clients) if (oid !== id && o.pos && c.pos && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < 35) send(o, msg);
      return;
    }
    for (const [oid, o] of clients) if (oid !== id) send(o, msg);
  });
  const drop = () => {
    mutes.delete(ws);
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
  const on = [...clients].filter(([, c]) => c.nick);
  const msg = JSON.stringify({ t: 'pl', p: on.map(([, c]) => c.nick), i: on.map(([i]) => i), a: on.filter(([, c]) => c.admin).map(([i]) => i), m: on.filter(([, c]) => isMuted(c)).map(([i]) => i) });
  for (const c of clients.values()) send(c, msg);
}, 1000);
setInterval(() => { const hb = JSON.stringify({ t: 'hb' }); for (const c of clients.values()) send(c, hb); }, 2000);
setInterval(() => { console.log(`gracze: ${clients.size}, odebrane/s: ${(stats.in / 30).toFixed(0)}, wysłane/s: ${(stats.out / 30).toFixed(0)}`); stats = { in: 0, out: 0 }; }, 30000);

server.listen(PORT, () => console.log('Magic Beach Motel — serwer na porcie ' + PORT));
