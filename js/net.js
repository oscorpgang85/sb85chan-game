// Multiplayer: lobby po kodzie przez WebRTC (biblioteka PeerJS, ładowana w index.html jako window.Peer).
// Darmowy serwer PeerJS służy tylko do zestawienia połączenia; dane gry idą bezpośrednio między graczami.
// Układ gwiazdy: host tworzy lobby (kod 5 znaków), każdy dołączający łączy się z hostem, a host przekazuje
// stany graczy dalej do pozostałych.
// Wersja sieci w nazwie lobby: stara gra (sb85 chan) i stare wersje z cache miały „dom-gra-lobby-” i jako host
// nie przekazywały komunikatów air hockeya — gracze widzieli się nawzajem, ale stół u każdego był pusty.
// Przy zmianach, których stara wersja nie zrozumie, podbij numer (v2 → v3).
export const PREFIX = 'magic-beach-motel-v3-';   // v3: serwery po MAX graczy (przy 100+ osobach jeden host w przeglądarce się dławił)
export const MAX_PLAYERS = 16;   // na jednym serwerze (host + 15); kolejni trafiają na serwer 2, 3, ...
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // bez 0/O i 1/I, żeby kod łatwo przepisać
const JOIN_TIMEOUT = 8000;   // host nie odpowiada (np. ma grę w tle na telefonie) → szybciej na inny serwer

// handlers: { onHosted(code), onJoined(code), onState(msg), onLeave(id), onPeerJoined(id), onClosed(reason), onStatus(text) }
export class Net {
  constructor(handlers) {
    this.h = handlers;
    this.peer = null;
    this.conn = null;          // klient: połączenie z hostem
    this.conns = new Map();    // host: połączenia z klientami (id → conn)
    this.role = null;          // 'host' | 'client' | null
    this.code = null;
    this.myId = null;
    this.timer = null;
  }

  get active() { return this.role !== null; }
  get connected() { return this.role === 'host' ? !!this.peer?.open : !!this.conn?.open; }

  // fixed = stały kod (strona motelu, prośba #143): zajęty → ktoś inny już jest hostem, więc dołącz
  host(fixed) {
    this.leave(true);
    if (!window.Peer) { this.h.onStatus('Brak biblioteki PeerJS (potrzebny internet).'); return; }
    const code = fixed || Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
    this.role = 'host'; this.code = code; this.myId = 'host';
    this.h.onStatus('Tworzenie lobby...');
    const peer = this.peer = new window.Peer(PREFIX + code);
    peer.on('open', () => this.h.onHosted(code));
    clearInterval(this.hbTimer);
    this.hbTimer = setInterval(() => { for (const c of this.conns.values()) if (c.open) try { c.send({ t: 'hb' }); } catch { /* */ } }, 2000);   // sygnał życia hosta
    peer.on('call', (c) => this.h.onCall?.(c));   // czat głosowy (voice.js)
    peer.on('connection', (conn) => {
      conn.on('open', () => {
        if (this.conns.size >= MAX_PLAYERS - 1) { try { conn.send({ t: 'full' }); } catch { /* */ } setTimeout(() => conn.close(), 400); return; }   // serwer pełny → gracz idzie na następny
        this.conns.set(conn.peer, conn);
        this.h.onPeerJoined(conn.peer);
      });
      conn.on('data', (d) => this.fromClient(conn, d));
      conn.on('close', () => this.dropClient(conn.peer));
      conn.on('error', () => this.dropClient(conn.peer));
    });
    peer.on('disconnected', () => { if (this.peer === peer && !peer.destroyed) peer.reconnect(); });
    peer.on('error', (e) => {
      if (this.peer !== peer) return;
      if (e.type === 'unavailable-id') { if (fixed) this.join(fixed); else this.host(); return; }   // kod zajęty — losuj nowy
      this.h.onStatus('Błąd sieci: ' + e.type);
    });
  }

  // stały serwer w internecie (server/server.js, WebSocket): jedno lobby dla wszystkich. PeerJS zostaje tylko do czatu
  // głosowego — id gracza na serwerze = jego id w PeerJS, więc inni mogą do niego „zadzwonić”.
  joinServer(url) {
    this.leave(true);
    this.role = 'client'; this.code = 'SERVER';
    this.h.onStatus('Łączenie z serwerem...');
    const timer = this.timer = setTimeout(() => { if (this.timer === timer && !this.myId) this.fail('Nie udało się połączyć z lobby SERVER.'); }, JOIN_TIMEOUT + 4000);
    const go = (pid) => {
      if (this.role !== 'client' || this.timer !== timer) return;
      let ws;
      try { ws = new WebSocket(url); } catch { this.fail('Nie udało się połączyć z lobby SERVER.'); return; }
      const conn = this.conn = { get open() { return ws.readyState === 1; }, send: (d) => { if (ws.readyState === 1) ws.send(JSON.stringify(d)); }, close: () => { try { ws.close(); } catch { /* */ } } };
      let cid = ''; try { cid = localStorage.getItem('mbm-cid') || ''; if (!cid) localStorage.setItem('mbm-cid', cid = 'c' + Math.random().toString(36).slice(2, 14)); } catch { /* */ }   // id urządzenia (bany)
      let k = ''; try { k = localStorage.getItem('mbm-admin') || ''; } catch { /* */ }
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', pid, cid, k }));
      ws.onmessage = (e) => {
        let d; try { d = JSON.parse(e.data); } catch { return; }
        if (this.conn !== conn) return;
        // tylko od stałego serwera (nie od hostów w przeglądarkach): ban, admin, przedmioty na ziemi
        if (d?.t === 'banned') { this.fail('BANNED'); return; }
        if (d?.t === 'admin') { this.h.onAdmin?.(d); return; }
        if (d?.t === 'muted') { this.h.onMuted?.(!!d.on); return; }
        if (d?.t === 'items') { this.h.onItems?.(Array.isArray(d.l) ? d.l : []); return; }
        if (d?.t === 'got') { this.h.onGot?.(String(d.k)); return; }
        if (d?.t === 'pl') { const p = Array.isArray(d.p) ? d.p : [], ids = Array.isArray(d.i) ? d.i : [], adm = new Set(Array.isArray(d.a) ? d.a : []), mut = new Set(Array.isArray(d.m) ? d.m : []); this.h.onList?.(p.map((n, k) => ({ n: String(n).slice(0, 16), id: String(ids[k] || ''), admin: adm.has(ids[k]), muted: mut.has(ids[k]) }))); return; }
        if (d && d.t === 'id') {
          clearTimeout(this.timer); this.myId = d.id; this.lastHost = performance.now(); this.h.onJoined('SERVER');
          clearInterval(this.hbTimer);
          this.hbTimer = setInterval(() => { if (this.conn === conn && performance.now() - this.lastHost > 7000) { clearInterval(this.hbTimer); this.fail('Połączenie z lobby zerwane.'); } }, 1000);
          return;
        }
        this.fromHost(d);
      };
      ws.onclose = () => { if (this.conn === conn) this.fail(this.myId ? 'Host zamknął lobby.' : 'Nie udało się połączyć z lobby SERVER.'); };
    };
    // id do głosu z PeerJS (jak PeerJS nie działa — gramy bez głosu)
    // Gra nie czeka na PeerJS dłużej niż 4 s; jak PeerJS nie wstanie albo padnie — próbuje od nowa co kilka sekund,
    // a nowe id idzie do innych w stanie gracza (pk), więc głos dołącza później (wcześniej taki gracz był „głuchy” do końca).
    let done = false;
    const once = (pid) => { if (!done) { done = true; go(pid); } };
    const tok = this.peerTok = {};   // stare próby po zmianie serwera / trybu gry już nic nie tworzą
    const makePeer = () => {
      if (this.peerTok !== tok || this.role !== 'client' || this.code !== 'SERVER') return;
      let peer;
      try { peer = this.peer = new window.Peer(); } catch { once(null); setTimeout(makePeer, 5000); return; }
      peer.on('open', (id) => once(id));
      peer.on('call', (c) => this.h.onCall?.(c));
      const retry = () => { if (this.peer !== peer) return; once(null); try { peer.destroy(); } catch { /* */ } this.peer = null; setTimeout(makePeer, 4000); };
      // błędy przy dzwonieniu do kogoś, kogo już nie ma, nie psują mojego połączenia — tylko utrata serwera PeerJS
      peer.on('error', (e) => { if (!peer.open || ['network', 'server-error', 'socket-error', 'socket-closed', 'unavailable-id'].includes(e?.type)) retry(); });
      peer.on('disconnected', () => { if (this.peer === peer && !peer.destroyed) peer.reconnect(); });
    };
    if (window.Peer) { makePeer(); setTimeout(() => once(null), 4000); } else once(null);
  }

  join(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (code.length < 4) { this.h.onStatus('Wpisz kod lobby.'); return; }
    this.leave(true);
    if (!window.Peer) { this.h.onStatus('Brak biblioteki PeerJS (potrzebny internet).'); return; }
    this.role = 'client'; this.code = code;
    this.h.onStatus('Łączenie z lobby ' + code + '...');
    const peer = this.peer = new window.Peer();
    this.timer = setTimeout(() => { if (this.peer === peer && !this.conn?.open) this.fail('Nie udało się połączyć z lobby ' + code + '.'); }, JOIN_TIMEOUT);
    peer.on('call', (c) => this.h.onCall?.(c));   // czat głosowy (voice.js)
    peer.on('open', (id) => {
      this.myId = id;
      const conn = this.conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      conn.on('open', () => {
        clearTimeout(this.timer); this.lastHost = performance.now(); this.h.onJoined(code);
        // host/serwer milczy > 7 s (zamknięta karta — WebRTC zauważa to dopiero po ~30 s) → łączymy się od nowa
        clearInterval(this.hbTimer);
        this.hbTimer = setInterval(() => { if (this.conn === conn && performance.now() - this.lastHost > 7000) { clearInterval(this.hbTimer); this.fail('Połączenie z lobby zerwane.'); } }, 1000);
      });
      conn.on('data', (d) => this.fromHost(d));
      conn.on('close', () => { if (this.conn === conn) this.fail('Host zamknął lobby.'); });
      conn.on('error', () => { if (this.conn === conn) this.fail('Połączenie z lobby zerwane.'); });
    });
    peer.on('error', (e) => {
      if (this.peer !== peer) return;
      this.fail(e.type === 'peer-unavailable' ? 'Nie ma lobby o kodzie ' + code + '.' : 'Błąd sieci: ' + e.type);
    });
  }

  fail(reason) {
    this.leave(true);
    this.h.onClosed(reason);
  }

  // stan własnej postaci (wołane kilkanaście razy na sekundę)
  sendState(s) {
    if (this.role === 'host') {
      if (!this.peer?.open) return;
      s.id = 'host';
      for (const c of this.conns.values()) if (c.open) c.send(s);
    } else if (this.role === 'client' && this.conn?.open) {
      this.conn.send(s);
    }
  }

  // id gracza w grze → id w PeerJS (host w grze to „host”)
  peerIdOf(id) { return id === 'host' ? PREFIX + this.code : id; }

  fromClient(conn, d) {
    if (!d || typeof d !== 'object' || typeof d.t !== 'string' || d.t === 'leave') return;   // host przekazuje dalej każdy typ (nowe funkcje nie wymagają nowego hosta)
    d.id = conn.peer;                              // klient nie może podszyć się pod kogoś innego
    if (d.t === 'c') { d.m = String(d.m || '').slice(0, 120); this.h.onChat?.(d); }   // czat (strona motelu)
    else if (d.t === 'ah') this.h.onAh?.(d);   // air hockey
    else if (d.t === 'vm') this.h.onVm?.(d);   // automat z przekąskami
    else if (d.t === 'tv') this.h.onTv?.(d);   // telewizor w pokoju 207 (wszyscy widzą ten sam film)
    else if (d.t === 'yt' || d.t === 'ytq') this.h.onYt?.(d);   // YouTube w kinie
    else if (d.t === 'sb') this.h.onSb?.(d);   // śnieżka (snow.js)
    else if (d.t === 's') this.h.onState(d);
    for (const [id, c] of this.conns) if (id !== conn.peer && c.open) c.send(d);
  }

  // czat: wiadomość do wszystkich (host rozsyła dalej, jak stany)
  sendChat(text, nick) {
    const d = { t: 'c', m: String(text).slice(0, 120), n: String(nick || '').slice(0, 16) };
    if (this.role === 'host') { d.id = 'host'; for (const c of this.conns.values()) if (c.open) c.send(d); }
    else if (this.role === 'client' && this.conn?.open) this.conn.send(d);
  }

  // dowolny komunikat do wszystkich (air hockey)
  send(d) {
    if (this.role === 'host') { d.id = 'host'; for (const c of this.conns.values()) if (c.open) c.send(d); }
    else if (this.role === 'client' && this.conn?.open) this.conn.send(d);
  }

  fromHost(d) {
    this.lastHost = performance.now();
    if (!d) return;
    if (d.t === 'hb') return;   // sygnał życia serwera
    if (d.t === 'b') { for (const s of d.s || []) if (s && s.id !== this.myId) this.h.onState(s); return; }   // paczka stanów ze stałego serwera
    if (d.t === 's' && d.id !== this.myId) this.h.onState(d);
    else if (d.t === 'c' && d.id !== this.myId) this.h.onChat?.(d);
    else if (d.t === 'ah' && d.id !== this.myId) this.h.onAh?.(d);
    else if (d.t === 'vm' && d.id !== this.myId) this.h.onVm?.(d);
    else if (d.t === 'tv' && d.id !== this.myId) this.h.onTv?.(d);
    else if ((d.t === 'yt' || d.t === 'ytq') && d.id !== this.myId) this.h.onYt?.(d);
    else if (d.t === 'sb' && d.id !== this.myId) this.h.onSb?.(d);
    else if (d.t === 'leave') this.h.onLeave(d.id);
    else if (d.t === 'full') this.fail('FULL');
  }

  dropClient(id) {
    if (!this.conns.has(id)) return;
    this.conns.delete(id);
    this.h.onLeave(id);
    for (const c of this.conns.values()) if (c.open) c.send({ t: 'leave', id });
  }

  // silent = bez komunikatu (np. przed nowym lobby)
  leave(silent = false) {
    clearTimeout(this.timer); clearInterval(this.hbTimer);
    const was = this.role;
    for (const c of this.conns.values()) c.close();
    this.conns.clear();
    this.conn?.close();
    this.conn = null;
    this.peer?.destroy();
    this.peer = null;
    this.role = null; this.code = null; this.myId = null;
    if (was && !silent) this.h.onClosed('Opuszczono lobby.');
  }

  playerCount(remotes) { return this.active ? remotes + 1 : 1; }
}
