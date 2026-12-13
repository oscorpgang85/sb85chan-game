// Czat głosowy „proximity”: przycisk Mikrofon (albo klawisz V) włącza mikrofon, a twój głos słychać tym głośniej, im bliżej
// ciebie stoi inny gracz (dalej niż ~14 m nic). Połączenia głosowe idą bezpośrednio między graczami (PeerJS / WebRTC),
// sygnalizacja przez ten sam serwer PeerJS co gra. Słuchać może każdy — mikrofon trzeba włączyć tylko, żeby mówić.
const RANGE = 14, FULL = 2.5;

export class Voice {
  // net: Net (peer, peerIdOf), remotes: RemotePlayers (map id → { model.root.position }), getPos(): moja pozycja
  constructor(net, remotes, getPos) {
    this.net = net; this.remotes = remotes; this.getPos = getPos;
    this.stream = null;          // mój mikrofon
    this.out = new Map();        // id gracza → MediaConnection (moje połączenie z moim głosem)
    this.inc = new Map();        // id gracza → { audio, call }
    this.speaking = new Set();   // kto teraz mówi (poziom głosu) → ikonka nad głową
    this.muted = new Set();   // wyciszeni przez admina — ich głosu nie słychać
    this.meSpeaking = false;
    this.ctx = null; this.myAn = null; this.buf = new Float32Array(512);
  }
  // analizator poziomu dźwięku (do ikonki „mówi”)
  analyser(stream) {
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const an = this.ctx.createAnalyser(); an.fftSize = 512;
      this.ctx.createMediaStreamSource(stream).connect(an);
      return { an, hold: 0 };
    } catch { return null; }
  }
  level(a) {
    if (!a) return 0;
    a.an.getFloatTimeDomainData(this.buf);
    let s = 0; for (let i = 0; i < this.buf.length; i++) s += this.buf[i] * this.buf[i];
    return Math.sqrt(s / this.buf.length);
  }
  talking(a, now) { if (this.level(a) > 0.02) a.hold = now + 350; return !!a && a.hold > now; }
  get on() { return !!this.stream; }

  async toggle() {
    if (this.stream) { this.stop(); return false; }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch { this.stream = null; return null; }   // brak zgody / brak mikrofonu
    this.myAn = this.analyser(this.stream);
    this.chk = 59;   // połączenia z graczami w pobliżu od razu w najbliższej klatce
    return true;
  }
  stop() {
    for (const c of this.out.values()) try { c.close(); } catch { /* już zamknięte */ }
    this.out.clear();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.myAn = null; this.meSpeaking = false;
  }
  callTo(id) {
    const peer = this.net.peer;
    if (!this.stream || !peer || peer.destroyed || this.out.has(id)) return;
    const pid = this.remotes.map.get(id)?.pk || this.net.peerIdOf(id);   // pk: id w PeerJS z jego stanu
    if (!pid || pid === peer.id || !/^[A-Za-z0-9_-]+$/.test(pid)) return;
    try {
      const c = peer.call(pid, this.stream, { metadata: { v: 1, from: this.net.myId } });
      if (!c) return;
      c.at = performance.now(); c.pid = pid;
      this.out.set(id, c);
      const drop = () => { if (this.out.get(id) === c) this.out.delete(id); };
      c.on('close', drop); c.on('error', drop);
    } catch { /* gracz już wyszedł */ }
  }
  // ktoś do mnie dzwoni ze swoim głosem: odbieram bez własnego dźwięku i odtwarzam (głośność zależy od odległości)
  onCall(call) {
    const id = String(call.metadata?.from || call.peer);
    call.answer();
    call.on('stream', (st) => {
      this.inc.get(id)?.audio.remove();
      const audio = Object.assign(document.createElement('audio'), { autoplay: true, playsInline: true });
      audio.srcObject = st; audio.volume = 0; audio.muted = true; document.body.append(audio);
      audio.play().catch(() => { /* odtworzy się po pierwszym dotknięciu ekranu */ });
      this.inc.set(id, { audio, call, st, a: this.analyser(st) });
    });
    const drop = () => { const e = this.inc.get(id); if (e && e.call === call) { e.audio.remove(); this.inc.delete(id); } };
    call.on('close', drop); call.on('error', drop);
  }
  onJoin() { if (this.stream) this.chk = 59; }   // nowy gracz → przy najbliższym sprawdzeniu (jeśli blisko) dzwonię
  onLeave(id) {
    const o = this.out.get(id); if (o) { try { o.close(); } catch { /* */ } this.out.delete(id); }
    const e = this.inc.get(id); if (e) { e.audio.remove(); try { e.call.close(); } catch { /* */ } this.inc.delete(id); }
  }
  reset() { for (const id of [...this.out.keys(), ...this.inc.keys()]) this.onLeave(id); if (this.stream) this.chk = 0; }
  resume() { for (const e of this.inc.values()) if (e.audio.paused) e.audio.play().catch(() => {}); if (this.ctx?.state === 'suspended') this.ctx.resume(); }
  // połączenie, które padło po cichu (WebRTC nie zawsze wysyła „close”), albo nie zestawiło się w 15 s — do wyrzucenia,
  // żeby przy następnym sprawdzeniu zadzwonić od nowa (wcześniej takie martwe połączenie blokowało głos do końca gry)
  dead(c, now) {
    const s = c.peerConnection?.iceConnectionState;
    if (s === 'failed' || s === 'closed') return true;
    if (s === 'disconnected') { c.lost ||= now; return now - c.lost > 6000; }
    if (s === 'connected' || s === 'completed') { c.ok = true; c.lost = 0; return false; }
    c.lost = 0;
    return !c.ok && now - (c.at || now) > 15000;
  }

  // co klatkę: głośność wg odległości (pełna do 2,5 m, cisza od 14 m)
  update() {
    const me = this.getPos();
    this.speaking.clear();
    const now = performance.now();
    this.meSpeaking = !!this.stream && this.talking(this.myAn, now);
    for (const [id, e] of this.inc) {
      const r = this.remotes.map.get(id);
      let v = 0;
      if (r && r.model.root.visible) {
        const p = r.model.root.position, d = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z);
        v = Math.pow(Math.max(0, Math.min(1, 1 - (d - FULL) / (RANGE - FULL))), 1.6);
      }
      if (this.muted.has(id)) v = 0;
      e.audio.volume = v; e.audio.muted = v === 0;   // (iPhone nie zmienia volume — muted działa wszędzie)
      if (this.talking(e.a, now)) this.speaking.add(id);   // ikonka niezależnie od odległości (widać, kto mówi)
    }
    // jeśli ktoś ma włączony mikrofon, a jeszcze do niego nie dzwoniłem (np. po zmianie hosta) — dzwonię
    // głos tylko do graczy w pobliżu (do 22 m); dalszym połączenie się zamyka — przy wielu graczach mniej obciążenia
    if ((this.chk = (this.chk || 0) + 1) % 60 === 0) {
      for (const [id, e] of this.inc) if (this.dead(e.call, now)) { e.audio.remove(); try { e.call.close(); } catch { /* */ } this.inc.delete(id); }
    }
    if (this.stream && this.chk % 60 === 0) {
      for (const [id, c] of this.out) {   // martwe albo do starego id (gracz dostał nowe id w PeerJS) — od nowa
        if (this.dead(c, now) || (this.remotes.map.get(id)?.pk && this.remotes.map.get(id).pk !== c.pid)) { try { c.close(); } catch { /* */ } this.out.delete(id); }
      }
      for (const [id, r] of this.remotes.map) {
        const p = r.model.root.position, d = Math.hypot(p.x - me.x, p.z - me.z);
        if (d < RANGE + 8) this.callTo(id);
        else if (d > RANGE + 16 && this.out.has(id)) { try { this.out.get(id).close(); } catch { /* */ } this.out.delete(id); }
      }
    }
  }
}
