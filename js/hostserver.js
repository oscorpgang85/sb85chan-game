// Stały serwer gry („jeden host dla wszystkich”): strona host.html otwarta na komputerze właściciela. Nie rysuje gry, tylko
// przekazuje dane między graczami. Pod duży ruch: stany graczy zbiera i co 1/8 s wysyła każdemu jedną paczkę z najbliższymi
// (maks. 24 postacie, tylko te, które się zmieniły, dalekie rzadziej). Czat, automat i TV idą do wszystkich, air hockey
// tylko do graczy w pobliżu stołu. Zegar w Workerze, żeby karta w tle nie zwalniała.
import { PREFIX } from './net.js?v=2612111600';

const ID = PREFIX + 'SERVER', MAX = 150, TICK = 125, NEAR = 12, VIEW = 24, KEEP = 1500;
const ui = (t) => { document.getElementById('st').textContent = t; };
const clients = new Map();   // id → { conn, st, seq, pos, sent: Map(otherId → { seq, at }), bytes }
let peer = null, out = 0, outSec = 0, inSec = 0;

function start() {
  peer = new window.Peer(ID);
  peer.on('open', () => ui('Serwer działa. Graczy: 0'));
  peer.on('error', (e) => {
    if (e.type === 'unavailable-id') ui('Ten serwer już działa w innej karcie / na innym komputerze. Zamknij tamtą kartę albo tę.');
    else ui('Błąd sieci: ' + e.type + ' — ponawiam za 3 s');
    if (e.type !== 'unavailable-id') setTimeout(restart, 3000);
  });
  peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  peer.on('connection', (conn) => {
    conn.on('open', () => {
      if (clients.size >= MAX) { try { conn.send({ t: 'full' }); } catch { /* */ } setTimeout(() => conn.close(), 400); return; }
      clients.set(conn.peer, { conn, st: null, seq: 0, pos: null, sent: new Map() });
    });
    conn.on('data', (d) => onData(conn.peer, d));
    conn.on('close', () => drop(conn.peer));
    conn.on('error', () => drop(conn.peer));
  });
}
function restart() { try { peer?.destroy(); } catch { /* */ } clients.clear(); start(); }

function send(c, d) { if (c.conn.open) { try { c.conn.send(d); out++; } catch { /* */ } } }
function onData(id, d) {
  const c = clients.get(id);
  if (!c || !d || typeof d !== 'object' || typeof d.t !== 'string') return;
  inSec++;
  d.id = id;   // nikt nie podszyje się pod innego gracza
  if (d.t === 's') { c.st = d; c.seq++; c.pos = { x: +d.x || 0, y: +d.y || 0, z: +d.z || 0 }; return; }
  if (d.t === 'c') d.m = String(d.m || '').slice(0, 120);
  if (d.t === 'ah') {   // air hockey: tylko do graczy w pobliżu nadawcy (stół i widzowie)
    for (const [oid, o] of clients) if (oid !== id && o.pos && c.pos && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < 35) send(o, d);
    return;
  }
  for (const [oid, o] of clients) if (oid !== id) send(o, d);   // czat, automat, TV, inne
}
function drop(id) {
  if (!clients.delete(id)) return;
  for (const o of clients.values()) { o.sent.delete(id); send(o, { t: 'leave', id }); }
}

let tickN = 0;
function tick() {
  tickN++;
  const now = performance.now(), list = [...clients.entries()].filter(([, c]) => c.st && c.pos);
  for (const [id, c] of clients) {
    if (!c.pos) continue;
    // najbliżsi gracze w tym samym świecie
    const near = [];
    for (const [oid, o] of list) {
      if (oid === id || o.st.w !== c.st?.w) continue;
      const d = Math.hypot(o.pos.x - c.pos.x, o.pos.y - c.pos.y, o.pos.z - c.pos.z);
      near.push([d, oid, o]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const pack = [];
    for (const [d, oid, o] of near.slice(0, VIEW)) {
      const s = c.sent.get(oid);
      const changed = !s || s.seq !== o.seq, old = !s || now - s.at > KEEP;
      if (!(changed || old)) continue;
      if (d > NEAR && !old && tickN % 2) continue;   // dalecy gracze co drugi raz
      pack.push(o.st);
      c.sent.set(oid, { seq: o.seq, at: now });
    }
    if (pack.length) send(c, { t: 'b', s: pack });
  }
}
// zegar w Workerze (w tle karty setInterval byłby spowolniony do 1/s)
const worker = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${TICK});`], { type: 'text/javascript' })));
worker.onmessage = tick;
setInterval(() => { for (const c of clients.values()) send(c, { t: 'hb' }); }, 2000);   // sygnał życia (gracze wiedzą, że serwer działa)
setInterval(() => {
  ui(`Serwer działa. Graczy: ${clients.size} • wysłane paczki/s: ${out - outSec} • odebrane/s: ${inSec}`);
  outSec = out; inSec = 0;
}, 1000);
start();
