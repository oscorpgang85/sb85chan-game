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
    this.speaking = new Set();
    this.muted = new Set();   // wyciszeni przez admina — ich głosu nie słychać   // kto teraz mówi (poziom głosu) → ikonka nad głową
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
    const pid = this.net.peerIdOf(id);
    if (!pid || pid === peer.id) return;
    try {
      const c = peer.call(pid, this.stream, { metadata: { v: 1, from: this.net.myId } });
      if (!c) return;
      this.out.set(id, c);
      const drop = () => { if (this.out.get(id) === c) this.out.delete(id); };
      c.on('close', drop); c.on('error', drop);
    } catch { /* gracz już wyszedł */ }
  }
  // ktoś do mnie dzwoni ze swoim głosem: odbieram bez własnego dźwięku i odtwarzam (głośność zależy od odległości)
  onCall(call) {
    const id = call.metadata?.from || call.peer;
    call.answer();
    call.on('stream', (st) => {
      this.inc.get(id)?.audio.remove();
      const audio = Object.assign(document.createElement('audio'), { autoplay: true, playsInline: true });
      audio.srcObject = st; audio.volume = 0; document.body.append(audio);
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
      e.audio.volume = this.muted.has(id) ? 0 : v;
      if (this.talking(e.a, now)) this.speaking.add(id);   // ikonka niezależnie od odległości (widać, kto mówi)
    }
    // jeśli ktoś ma włączony mikrofon, a jeszcze do niego nie dzwoniłem (np. po zmianie hosta) — dzwonię
    // głos tylko do graczy w pobliżu (do 22 m); dalszym połączenie się zamyka — przy wielu graczach mniej obciążenia
    if (this.stream && (this.chk = (this.chk || 0) + 1) % 60 === 0) {
      for (const [id, r] of this.remotes.map) {
        const p = r.model.root.position, d = Math.hypot(p.x - me.x, p.z - me.z);
        if (d < RANGE + 8) this.callTo(id);
        else if (d > RANGE + 16 && this.out.has(id)) { try { this.out.get(id).close(); } catch { /* */ } this.out.delete(id); }
      }
    }
  }
}
