// Serwer gry Magic Beach Motel — jedno lobby dla wszystkich graczy (WebSocket).
// Gracze wysyłają swój stan (t:'s') kilka–kilkanaście razy na sekundę; serwer co 1/8 s wysyła każdemu jedną paczkę
// ze stanami najbliższych graczy (maks. 30, tylko zmienione, dalsi rzadziej). Czat, automat i TV idą do wszystkich,
// air hockey do graczy w pobliżu stołu. Głos działa bezpośrednio między graczami (PeerJS) — serwer tylko podaje id.
// Admin: hasło w zmiennej środowiskowej ADMIN_KEY (Render → Environment); gracz wpisuje w czacie „/admin hasło”.
// Admin banuje graczy z tabelki (ban = IP + id urządzenia). Przedmioty na ziemi (bluza) trzyma serwer — widzą je wszyscy.
// Zabezpieczenia: prawdziwe IP (nie z podrabialnego nagłówka), limit połączeń z jednego IP, dozwolone strony (Origin),
// limit wiadomości na sekundę (zalewanie → rozłączenie), tylko znane typy wiadomości, czyszczenie stanu gracza,
// blokada zgadywania hasła admina (po IP), filtr wyzwisk w czacie i nickach (chatfilter.js).
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { censor } = require('./chatfilter.js');

const PORT = process.env.PORT || 8080;
const MAX = 300, TICK = 125, NEAR = 12, VIEW = 30, KEEP = 1500;
const PER_IP = +process.env.PER_IP || 10;   // połączeń z jednego IP (domownicy, szkoła, jedna sieć komórkowa; boty zalewające serwer odpadają)
const clients = new Map();   // id → { ws, st, seq, pos, sent: Map }
let stats = { in: 0, out: 0, drop: 0 };
let listDirty = false;
const ADMIN_KEY = process.env.ADMIN_KEY || '';
// ADMIN_IP (Render → Environment): admin tylko z tych adresów IP (po przecinku); swoje IP widać pod /ip. Puste = z każdego IP.
const ADMIN_IPS = (process.env.ADMIN_IP || '').split(',').map(s => s.trim()).filter(Boolean);
// IP gracza: pierwszy wpis X-Forwarded-For wpisuje sam gracz (da się podrobić i obejść ban) — bierzemy nagłówek ustawiany przez
// proxy Rendera / Cloudflare, a bez niego ostatni wpis X-Forwarded-For (dopisany przez proxy przed serwerem)
const ipInfo = (req) => {
  const h = req.headers;
  for (const k of ['true-client-ip', 'cf-connecting-ip']) if (h[k]) return { ip: String(h[k]).trim(), from: k };
  const xff = String(h['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  return xff.length ? { ip: xff[xff.length - 1], from: 'x-forwarded-for (ostatni)', xff } : { ip: String(req.socket.remoteAddress || ''), from: 'socket' };
};
const ipOf = (req) => ipInfo(req).ip;
const ipOk = (ip) => !ADMIN_IPS.length || ADMIN_IPS.includes(ip);
// dozwolone strony, z których gra może się łączyć (inne strony nie podepną cudzych przeglądarek pod serwer); ALLOWED_ORIGINS nadpisuje
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
const ORIGIN_RE = /^(https:\/\/oscorpgang85\.github\.io|https:\/\/([a-z0-9-]+\.)*(bunnyboyproblems\.com|myshopify\.com|shopifypreview\.com)|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/i;
const originOk = (o) => !o || (ORIGINS.length ? ORIGINS.includes(o) : ORIGIN_RE.test(o));   // bez Origin (nie przeglądarka) — dalej obowiązują limity
// shortcut: bany tylko w pamięci (znikają po restarcie / deployu serwera), przy potrzebie trwałych — dysk albo baza na Renderze
const bans = { ip: new Set(), cid: new Set() };
// wyciszeni (po id urządzenia, nie IP — jedno IP mają często całe sieci komórkowe): ich czat nie idzie dalej, głos wyciszają u siebie inni gracze
// shortcut: kto wyczyści dane przeglądarki, zgubi wyciszenie — wtedy zostaje ban
const mutes = new Set();
const isMuted = (c) => mutes.has(c.cid || c.ws);   // bez id urządzenia (zablokowany localStorage) — wyciszenie do rozłączenia
const keyOk = (k) => { if (!ADMIN_KEY || typeof k !== 'string') return false; const a = Buffer.from(k), b = Buffer.from(ADMIN_KEY); return a.length === b.length && crypto.timingSafeEqual(a, b); };
// zgadywanie hasła admina: 5 błędów z jednego IP → 15 min blokady (licznik przeżywa ponowne połączenie)
const fails = new Map();   // ip → { n, until }
const locked = (ip) => (fails.get(ip)?.until || 0) > Date.now();
const failed = (ip) => { const f = fails.get(ip) || { n: 0, until: 0 }; if (++f.n >= 5) { f.n = 0; f.until = Date.now() + 15 * 60e3; console.log('blokada hasła admina dla IP ' + ip); } fails.set(ip, f); };
const ITEM_KINDS = new Set(['hoodie']), items = new Map();   // iid → { k, x, y, z } — przedmioty leżące na ziemi
// typy, które gracz może rozesłać innym (reszta jest odrzucana): czat, air hockey, automat, TV, YouTube w kinie, śnieżka
const RELAY = new Set(['c', 'ah', 'vm', 'tv', 'yt', 'ytq', 'sb']);
const itemList = () => JSON.stringify({ t: 'items', l: [...items].map(([i, v]) => ({ i, ...v })) });
// tekst od gracza: bez znaków sterujących i odwracania kierunku tekstu, z filtrem wyzwisk
const clean = (s, n) => censor(String(s ?? '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, '').slice(0, n)).trim();
// stan gracza: tylko znane pola, liczby skończone, krótkie napisy (inni gracze nie dostaną śmieci, które wywalą im grę)
const ST_KEYS = ['skin', 'w', 'n', 'x', 'y', 'z', 'f', 'st', 'sp', 'vy', 'g', 'b', 'rt', 'hd', 'sw', 'sk', 'pr', 'hs', 'hv', 'pk', 'ea', 'ca', 'sn', 'vp', 'vi', 'vw'];
const LIM = 1e6;
function cleanState(d, id) {
  const o = { t: 's', id };
  for (const k of ST_KEYS) {
    const v = d[k];
    if (typeof v === 'number') { if (Number.isFinite(v) && Math.abs(v) < LIM) o[k] = v; }
    else if (typeof v === 'boolean') o[k] = v;
    else if (typeof v === 'string') o[k] = v.slice(0, 64);
  }
  o.n = clean(o.n, 16);
  for (const k of ['x', 'y', 'z']) if (typeof o[k] !== 'number') o[k] = 0;
  return o;
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
  if (req.url === '/ip') { const i = ipInfo(req); res.end(`Twoje IP: ${i.ip}\nźródło: ${i.from}\n`); return; }   // do ustawienia ADMIN_IP
  res.end(`Magic Beach Motel — serwer działa. Graczy: ${clients.size}\n`);
});
const perIp = new Map();   // ip → liczba otwartych połączeń
const wss = new WebSocketServer({ server, maxPayload: 8 * 1024 });

const send = (c, d) => { if (c.ws.readyState === 1) { try { c.ws.send(typeof d === 'string' ? d : JSON.stringify(d)); stats.out++; } catch { /* */ } } };
const okId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(s);

wss.on('connection', (ws, req) => {
  const ip = ipOf(req);
  if (!originOk(req.headers.origin)) { console.log('odrzucona strona: ' + String(req.headers.origin).slice(0, 80)); ws.close(1008); return; }
  if (clients.size >= MAX) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); return; }
  if ((perIp.get(ip) || 0) >= PER_IP) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); return; }
  perIp.set(ip, (perIp.get(ip) || 0) + 1);
  let id = null;
  // limit wiadomości: wiadro 120 żetonów, +60/s (stan 12/s + air hockey się mieszczą); ciągłe zalewanie → rozłączenie
  let tokens = 120, last = Date.now(), dropped = 0, chatAt = [], dropAt = 0;
  const hello = setTimeout(() => { if (!id) ws.terminate(); }, 10000);   // kto się nie przedstawi w 10 s, wylatuje
  ws.on('message', (raw, isBinary) => {
    const now = Date.now();
    tokens = Math.min(120, tokens + (now - last) * 0.06); last = now;
    if (--tokens < 0) { stats.drop++; if (++dropped > 400) { console.log('zalewanie — rozłączam ' + ip); ws.terminate(); } return; }
    if (isBinary) return;
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.t !== 'string') return;
    stats.in++;
    if (!id) {   // pierwsza wiadomość: hello z id gracza (= jego id w PeerJS, potrzebne do czatu głosowego)
      if (d.t !== 'hello') return;
      const cid = okId(d.cid) ? d.cid : '';
      let adm = false;
      if (d.k && ipOk(ip) && !locked(ip)) { adm = keyOk(d.k); if (!adm) failed(ip); }
      // admin wchodzi zawsze (np. ta sama sieć co zbanowany)
      if (!adm && (bans.ip.has(ip) || (cid && bans.cid.has(cid)))) { ws.send(JSON.stringify({ t: 'banned' })); ws.close(); return; }
      id = okId(d.pid) && !clients.has(d.pid) ? d.pid : 'g' + crypto.randomBytes(6).toString('hex');
      clearTimeout(hello);
      clients.set(id, { ws, st: null, seq: 0, pos: null, sent: new Map(), ip, cid, admin: false });
      send(clients.get(id), { t: 'id', id });
      send(clients.get(id), itemList());
      listDirty = true;
      return;
    }
    const c = clients.get(id);
    if (!c) return;
    if (d.t === 's') {
      if (raw.length > 2048) return;
      const st = cleanState(d, id);
      if (c.nick !== st.n) { c.nick = st.n; listDirty = true; }
      c.st = st; c.seq++; c.pos = { x: st.x, y: st.y, z: st.z };
      return;
    }
    if (d.t === 'hb') return;
    if (d.t === 'admin') {
      if (!ipOk(c.ip)) { send(c, { t: 'admin', ok: false, ip: true }); return; }   // nie z komputera właściciela
      if (locked(c.ip)) { send(c, { t: 'admin', ok: false }); return; }
      const ok = keyOk(d.k); if (ok) { c.admin = true; listDirty = true; } else failed(c.ip);
      send(c, { t: 'admin', ok }); return;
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
    if (d.t === 'drop' || d.t === 'pick') {
      if (now - dropAt < 500) return;   // nie częściej niż 2 razy/s
      dropAt = now;
    }
    if (d.t === 'drop') {
      const x = +d.x, y = +d.y, z = +d.z;
      // shortcut: serwer nie wie, czy gracz naprawdę miał bluzę — limit 20 przedmiotów na ziemi chroni przed zalaniem
      if (ITEM_KINDS.has(d.k) && [x, y, z].every(v => Number.isFinite(v) && Math.abs(v) < LIM) && items.size < 20) {
        items.set(crypto.randomBytes(4).toString('hex'), { k: d.k, x, y, z });
        const l = itemList(); for (const o of clients.values()) send(o, l);
      }
      return;
    }
    if (d.t === 'pick') {
      const it = typeof d.iid === 'string' && items.get(d.iid);
      if (it && items.delete(d.iid)) { send(c, { t: 'got', k: it.k }); const l = itemList(); for (const o of clients.values()) send(o, l); }
      return;
    }
    if (!RELAY.has(d.t) || raw.length > 2048) return;
    d.id = id;
    if (d.t === 'c') {
      if (isMuted(c)) { send(c, { t: 'muted', on: true }); return; }
      chatAt = chatAt.filter(t => now - t < 10000);
      if (chatAt.length >= 6 || now - (chatAt[chatAt.length - 1] || 0) < 600) return;   // max 6 wiadomości na 10 s
      chatAt.push(now);
      d.m = clean(d.m, 120); d.n = clean(d.n, 16);
      if (!d.m) return;
      for (const k of Object.keys(d)) if (!['t', 'id', 'm', 'n'].includes(k)) delete d[k];
    }
    if (d.t === 'ah' && typeof d.n === 'string') d.n = clean(d.n, 16);
    const msg = JSON.stringify(d);
    if (d.t === 'ah') {
      for (const [oid, o] of clients) if (oid !== id && o.pos && c.pos && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < 35) send(o, msg);
      return;
    }
    for (const [oid, o] of clients) if (oid !== id) send(o, msg);
  });
  let gone = false;
  const drop = () => {
    if (gone) return; gone = true;
    clearTimeout(hello);
    const n = (perIp.get(ip) || 1) - 1; n > 0 ? perIp.set(ip, n) : perIp.delete(ip);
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
setInterval(() => { const now = Date.now(); for (const [ip, f] of fails) if (f.until < now && !f.n) fails.delete(ip); }, 60e3);
setInterval(() => { console.log(`gracze: ${clients.size}, odebrane/s: ${(stats.in / 30).toFixed(0)}, wysłane/s: ${(stats.out / 30).toFixed(0)}, odrzucone: ${stats.drop}`); stats = { in: 0, out: 0, drop: 0 }; }, 30000);
process.on('uncaughtException', (e) => console.error('błąd (serwer działa dalej):', e && e.stack || e));   // jeden zły pakiet nie wyłącza gry wszystkim

server.listen(PORT, () => console.log('Magic Beach Motel — serwer na porcie ' + PORT));
