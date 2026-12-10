// Air hockey przy basenie motelu: JEDEN stół 3D (neonowa skrzynia, blat z dziurkami, bandy, tablica wyników), ale każdy gracz
// odpala na nim własne „lobby” (osobną instancję meczu). Do lobby, w którym ktoś czeka, można dołączyć i zagrać 1 na 1 do
// 10 goli. Gracze z innych lobby są ukryci, więc przy stole nikt nikomu nie wchodzi w drogę; wokół stołu jest niewidzialna
// bariera (do miejsc gracz jest teleportowany). Sieć: { t:'ah', tb:<id lobby> } przez net.send.
// Fizykę liczy gracz strony A (twórca lobby) — a gdy przy stole jest tylko jedna osoba, to ona.
import * as THREE from 'three';

const W = 1.3, L = 2.4, TOP = 0.82;               // blat: szerokość (x), długość (z), wysokość
const PR = 0.055, MR = 0.085, GOAL = 0.24;         // promień krążka, promień łopatki, pół-szerokość bramki
const HW = W / 2 - 0.05, HL = L / 2 - 0.05;        // pole gry wewnątrz band
const WIN = 10, MAXV = 4.2, MALLET_V = 8, E = 0.85;   // krążek spokojniejszy (dawniej 7), łopatka 8 m/s
const COL = { a: 0x30e0ff, b: 0xff4fc8 };

function fieldTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 480;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 480);
  gr.addColorStop(0, '#e8f6ff'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, '#e8f6ff');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 480);
  g.fillStyle = 'rgba(40,70,110,.28)';                       // dziurki, z których leci powietrze
  for (let y = 8; y < 480; y += 14) for (let x = 8 + ((y / 14) % 2) * 7; x < 256; x += 14) g.fillRect(x, y, 2, 2);
  g.lineWidth = 5;
  g.strokeStyle = '#e8203c'; g.beginPath(); g.moveTo(0, 240); g.lineTo(256, 240); g.stroke();
  g.beginPath(); g.arc(128, 240, 46, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#1e6cff';
  for (const y of [120, 360]) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  g.strokeStyle = '#ff4fc8'; g.beginPath(); g.arc(128, 0, 56, 0, Math.PI); g.stroke();
  g.strokeStyle = '#30c0ff'; g.beginPath(); g.arc(128, 480, 56, Math.PI, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(30,60,140,.18)'; g.font = 'bold 26px "Comic Sans MS", sans-serif'; g.textAlign = 'center';
  g.fillText('MAGIC BEACH', 128, 205); g.fillText('AIR HOCKEY', 128, 292);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class AirHockey {
  // net: Net (send, myId), getNick(): własny nick, mute: bez dźwięku
  constructor(scene, world, net, getNick, mute) {
    this.scene = scene; this.world = world; this.net = net; this.getNick = getNick; this.mute = mute;
    this.tb = null;                       // fizyczny stół (jeden)
    this.lobbies = new Map();             // id → stan meczu (każde lobby = osobna gra na tym samym stole)
    this.seq = 0;
    this.me = null;                       // { tb: id lobby, side } gdy stoję przy stole
    this.pointer = new THREE.Vector2(0, -0.3);
    this.ray = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + 0.015));
    this.sendT = 0;
    // co 1,5 s potwierdzenie miejsca (timer, nie klatka — karta w tle też się odzywa; nowi gracze dowiedzą się, kto gra)
    setInterval(() => { if (this.me) this.sendSeat(this.myLobby(), this.me.side, 1); }, 1500);
    const setP = (e) => this.pointer.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    addEventListener('pointermove', setP);
    addEventListener('pointerdown', setP);
  }

  addTable(x, z) {
    const root = new THREE.Group(); root.position.set(x, 0, z); this.scene.add(root);
    const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
    const box = (w, h, d, m, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); root.add(o); return o; };
    const cab = lam(0x1a1840), chrome = lam(0xd8dde8), rail = lam(0xf4f4f8);
    box(W + 0.16, 0.42, L + 0.16, cab, 0, TOP - 0.23, 0);                       // skrzynia
    for (const s of [-1, 1]) {                                                    // neonowe paski po bokach
      box(0.02, 0.05, L + 0.1, new THREE.MeshBasicMaterial({ color: s < 0 ? COL.a : COL.b }), s * (W / 2 + 0.09), TOP - 0.12, 0);
      box(W + 0.1, 0.05, 0.02, new THREE.MeshBasicMaterial({ color: s > 0 ? COL.a : COL.b }), 0, TOP - 0.12, s * (L / 2 + 0.09));
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.1, TOP - 0.44, 0.1, chrome, sx * (W / 2 - 0.05), (TOP - 0.44) / 2, sz * (L / 2 - 0.1));
    box(W - 0.1, 0.06, L - 0.3, cab, 0, 0.18, 0);                                // poprzeczka przy ziemi
    const field = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, L - 0.1), new THREE.MeshBasicMaterial({ map: fieldTex() }));
    field.rotation.x = -Math.PI / 2; field.position.y = TOP + 0.001; root.add(field);
    // bandy (w końcach przerwa na bramkę)
    for (const s of [-1, 1]) box(0.05, 0.07, L, rail, s * (W / 2 - 0.025), TOP + 0.035, 0);
    const endW = W / 2 - GOAL;
    for (const s of [-1, 1]) for (const sx of [-1, 1]) box(endW, 0.07, 0.05, rail, sx * (GOAL + endW / 2), TOP + 0.035, s * (L / 2 - 0.025));
    for (const s of [-1, 1]) box(GOAL * 2, 0.02, 0.06, lam(0x050510), 0, TOP - 0.005, s * (L / 2 - 0.03));   // szczelina bramki
    // tablica wyników na dwóch słupkach, dwustronna
    for (const s of [-1, 1]) box(0.05, TOP + 1.0, 0.05, chrome, s * (W / 2 + 0.12), (TOP + 1.0) / 2, 0);   // słupki aż do poprzeczki
    box(W + 0.3, 0.05, 0.06, chrome, 0, TOP + 0.98, 0);
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 160;
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    box(1.12, 0.4, 0.06, cab, 0, TOP + 1.2, 0);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.36), new THREE.MeshBasicMaterial({ map: st }));
      p.position.set(0, TOP + 1.2, s * 0.035); if (s < 0) p.rotation.y = Math.PI; root.add(p);
    }
    // krążek i łopatki
    const puck = new THREE.Group();
    const pm = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, 0.02, 20), lam(0xe8203c));
    const pr = new THREE.Mesh(new THREE.CylinderGeometry(PR * 0.6, PR * 0.6, 0.021, 20), lam(0xffffff));
    puck.add(pm, pr); puck.position.y = TOP + 0.011; root.add(puck);
    const mallet = (color) => {
      const g = new THREE.Group(), m = lam(color, { emissive: color, emissiveIntensity: 0.25 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(MR, MR * 1.02, 0.03, 24), m); base.position.y = 0.015;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(MR * 0.75, 0.012, 6, 24), lam(0xffffff)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.032;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.07, 12), m); stem.position.y = 0.065;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), m); knob.position.y = 0.11;
      g.add(base, ring, stem, knob); g.position.y = TOP; root.add(g); return g;
    };
    const t = { root, x, z, puck, scoreTex: st, scoreCanvas: sc, scoreKey: '', mallets: { a: mallet(COL.a), b: mallet(COL.b) } };
    this.world.addBox(x - W / 2 - 0.12, 0, z - L / 2 - 0.1, x + W / 2 + 0.12, TOP + 0.08, z + L / 2 + 0.1);
    this.world.addBox(x - W / 2 - 0.9, 0, z - L / 2 - 1.0, x + W / 2 + 0.9, 40, z + L / 2 + 1.0);   // wysoka (40 m): nie da się na nią wskoczyć z parasola-trampoliny i wylądować nad stołem   // bariera: nikt nie wejdzie na stół ani pod kamerę grających (do miejsc gracz jest teleportowany)
    this.tb = t;
    this.drawScore(null);
    return t;
  }

  // ---------- lobby (osobne mecze na jednym stole) ----------
  newLobby(id) {
    return {
      id, x: this.tb.x, z: this.tb.z,
      seats: { a: null, b: null },        // { id, nick, seen }
      p: new THREE.Vector2(0, 0), v: new THREE.Vector2(), m: { a: new THREE.Vector2(0, HL * 0.7), b: new THREE.Vector2(0, -HL * 0.7) },
      mv: { a: new THREE.Vector2(), b: new THREE.Vector2() }, target: { a: new THREE.Vector2(0, HL * 0.7), b: new THREE.Vector2(0, -HL * 0.7) },
      sa: 0, sb: 0, ph: 'wait', pt: 0, stAt: 0, show: new THREE.Vector2(), born: performance.now(), own: null, hs: 0,
    };
  }
  lobby(id, create) {
    id = String(id).slice(0, 48);
    let l = this.lobbies.get(id);
    if (!l && create) { l = this.newLobby(id); this.lobbies.set(id, l); }
    return l;
  }
  myLobby() { return this.me ? this.lobbies.get(this.me.tb) : null; }
  // lobby, w których ktoś czeka na przeciwnika (można dołączyć)
  joinable() { return [...this.lobbies.values()].filter((l) => (!!l.seats.a) !== (!!l.seats.b) && l.id !== this.me?.tb); }
  // własne lobby — gracz staje po tej stronie, z której podszedł
  createOwn(side = 'a') { if (this.me) return null; const l = this.lobby(`${this.myId()}#${++this.seq}`, true); return this.sit(l, side) ? side : null; }
  join(l) { if (this.me || !l) return null; const side = l.seats.a ? 'b' : 'a'; return this.sit(l, side) ? side : null; }
  // podchodzę do stołu od strony `side`: jak ktoś czeka (najlepiej po drugiej stronie) — dołączam do jego gry, inaczej zakładam swoją
  quickPlay(side) {
    const wait = this.joinable().sort((x, y) => y.born - x.born);
    const best = wait.find((l) => !l.seats[side]) || wait[0];
    return best ? this.join(best) : this.createOwn(side);
  }
  // które lobby widać na stole: moje, a jak nie gram — to, w którym trwa mecz (albo najnowsze)
  shown() {
    if (this.me) return this.myLobby();
    let best = null;
    for (const l of this.lobbies.values()) {
      const n = (l.seats.a ? 1 : 0) + (l.seats.b ? 1 : 0);
      if (!best || n > best.n || (n === best.n && l.born > best.l.born)) best = { l, n };
    }
    return best?.l || null;
  }
  // dwie osoby same w osobnych lobby (podeszły naraz / z dwóch stron) → łączą się w jedną grę. Przechodzi zawsze ten,
  // czyje lobby ma „większe” id — obaj liczą to samo, więc nikt nie skacze w kółko. onMove(side) przestawia postać.
  autoMerge(now) {
    const mine = this.myLobby();
    if (!mine || (mine.seats.a && mine.seats.b) || now - (this.mergeT || 0) < 800) return;
    const lone = (l) => { const s = l.seats.a || l.seats.b; return (!!l.seats.a) !== (!!l.seats.b) && s.id !== this.myId() && now - s.seen < 4000; };
    const other = [...this.lobbies.values()].filter((l) => l !== mine && lone(l) && l.id < mine.id).sort((x, y) => (x.id < y.id ? -1 : 1))[0];
    if (!other) return;
    this.mergeT = now;
    this.leave(true);
    const side = this.join(other);
    if (side) this.onMove?.(side);
  }
  // gracze z innych lobby niż widoczne — main.js ich ukrywa (każde lobby to jakby osobny stół)
  hiddenIds() {
    const sh = this.shown(), out = new Set();
    for (const l of this.lobbies.values()) if (l !== sh) for (const s of ['a', 'b']) if (l.seats[s]) out.add(l.seats[s].id);
    return out;
  }
  label() {
    const n = this.lobbies.size, j = this.joinable().length;
    return j ? `[E] Air hockey (${j} czeka)` : n ? `[E] Air hockey (gier: ${n})` : '[E] Zagraj w air hockey';
  }

  // ---------- strony stołu ----------
  standPos(t, side) { return new THREE.Vector3(t.x, 0, t.z + (side === 'a' ? 1 : -1) * (L / 2 + 0.38)); }
  standFacing(side) { return side === 'a' ? Math.PI : 0; }
  myId() { return this.net.myId || 'local'; }
  // kto liczy fizykę: przy dwóch graczach strona A, przy jednym — ten jeden
  authSide(t) { return t.seats.a ? 'a' : t.seats.b ? 'b' : null; }

  sit(t, side) {
    if (this.me || (t.seats[side] && t.seats[side].id !== this.myId())) return false;
    t.seats[side] = { id: this.myId(), nick: this.getNick(), seen: performance.now() };
    this.me = { tb: t.id, side };
    t.target[side].set(0, (side === 'a' ? 1 : -1) * HL * 0.7);
    this.sendSeat(t, side, 1);
    document.exitPointerLock?.();
    document.body.classList.add('title-mode');   // input.js: w tym trybie klik nie łapie kursora (łopatka chodzi za myszą)
    return true;
  }
  leave(keep) {
    if (!this.me) return;
    const t = this.myLobby(), side = this.me.side;
    if (t) { t.seats[side] = null; this.sendSeat(t, side, 0); if (!t.seats.a && !t.seats.b) this.lobbies.delete(t.id); }
    this.me = null;
    if (!keep) document.body.classList.remove('title-mode');
  }
  sendSeat(t, side, on) { if (!t) return; this.net.send?.({ t: 'ah', k: 'seat', tb: t.id, s: side, on, n: this.getNick() }); }

  // ---------- sieć ----------
  onMsg(d) {
    if (d.id === this.myId() || d.tb == null) return;
    const t = this.lobby(d.tb, d.k === 'seat' && d.on);
    if (!t) return;
    if (d.k === 'seat') {
      const side = d.s === 'a' ? 'a' : 'b';
      if (!d.on) { if (t.seats[side]?.id === d.id) t.seats[side] = null; if (!t.seats.a && !t.seats.b && this.me?.tb !== t.id) this.lobbies.delete(t.id); return; }
      for (const o of this.lobbies.values()) if (o !== t) for (const s of ['a', 'b']) if (o.seats[s]?.id === d.id) o.seats[s] = null;   // ktoś przeszedł do innego lobby
      if (this.me && this.me.tb === t.id && this.me.side === side) {
        if (String(d.id) < String(this.myId())) this.leave(); else return;   // dwóch naraz na jedno miejsce: zostaje mniejsze id
      }
      t.seats[side] = { id: d.id, nick: String(d.n || 'Gracz').slice(0, 16), seen: performance.now() };
    } else if (d.k === 'm') {   // łopatka gracza, który nie liczy fizyki
      const side = t.seats.a?.id === d.id ? 'a' : t.seats.b?.id === d.id ? 'b' : null;
      if (side && !this.mineSide(t, side)) t.target[side].set(+d.x || 0, +d.z || 0);
    } else if (d.k === 'st') {   // stan od gracza, który teraz liczy krążek
      const own = d.own === 'b' ? 'b' : 'a', hs = +d.hs || 0;
      if (t.seats.a?.id !== d.id && t.seats.b?.id !== d.id) return;   // stan wysyła tylko gracz z tego lobby (przy przekazaniu: poprzedni właściciel)
      // kto ma krążek: wyższy licznik przekazań wygrywa; przy remisie wygrywa strona A (obaj liczą to samo)
      if (hs < t.hs || (hs === t.hs && own !== this.ownerOf(t) && own !== 'a')) return;
      const wasMine = this.isAuth(t);
      t.hs = hs; t.own = own;
      for (const sd of ['a', 'b']) if (!this.mineSide(t, sd)) t.target[sd].set(+d[sd + 'x'] || 0, +d[sd + 'z'] || 0);
      const prevV = t.v.clone();
      if (d.sa + d.sb > t.sa + t.sb) this.sfx(t, 'goal');
      t.sa = d.sa; t.sb = d.sb; t.ph = d.ph; t.pt = d.pt;
      t.p.set(+d.px || 0, +d.pz || 0); t.v.set(+d.vx || 0, +d.vz || 0); t.stAt = performance.now();
      if (this.isAuth(t)) {   // krążek przeszedł na moją połowę — od teraz ja liczę (z małym wyprzedzeniem za opóźnienie sieci)
        t.p.addScaledVector(t.v, 0.04); t.show.copy(t.p);
      } else {
        if (wasMine) t.show.copy(t.p);
        if (t.ph === 'play' && d.ph === 'play' && prevV.lengthSq() + t.v.lengthSq() > 0.05 && prevV.dot(t.v) < prevV.lengthSq() * 0.6) this.sfx(t, 'hit');
      }
    }
  }
  onLeave(id) { for (const t of this.lobbies.values()) for (const s of ['a', 'b']) if (t.seats[s]?.id === id) t.seats[s] = null; }
  reset() {   // nowe połączenie (inne id): zostaje tylko moje lobby
    const m = this.me, mine = this.myLobby();
    this.lobbies.clear(); this.me = null;
    if (m && mine) { mine.seats = { a: null, b: null }; this.lobbies.set(mine.id, mine); this.sit(mine, m.side); }
  }
  // kto liczy krążek: ten, na czyjej połowie jest krążek (t.own) — swoje uderzenia każdy liczy u siebie, bez opóźnienia sieci
  ownerOf(t) { if (!t.own || !t.seats[t.own]) t.own = this.authSide(t); return t.own; }
  mineSide(t, side) { return !!this.me && this.me.tb === t.id && this.me.side === side; }
  isAuth(t) { return !!this.me && this.me.tb === t.id && this.me.side === this.ownerOf(t); }
  sendState(t) {
    const r = (v) => Math.round(v * 1000) / 1000;
    this.net.send?.({ t: 'ah', k: 'st', tb: t.id, own: t.own, hs: t.hs, px: r(t.p.x), pz: r(t.p.y), vx: r(t.v.x), vz: r(t.v.y), ax: r(t.m.a.x), az: r(t.m.a.y), bx: r(t.m.b.x), bz: r(t.m.b.y), sa: t.sa, sb: t.sb, ph: t.ph, pt: r(t.pt) });
  }

  // ---------- klatka ----------
  update(dt, camera) {
    const now = performance.now();
    for (const t of [...this.lobbies.values()]) {
      for (const s of ['a', 'b']) {
        const seat = t.seats[s];
        if (!seat) continue;
        if (seat.id === this.myId()) seat.seen = now;
        else if (now - seat.seen > 5000) t.seats[s] = null;   // ktoś zniknął bez pożegnania
      }
      const mine = this.me && this.me.tb === t.id;
      if (!mine && !t.seats.a && !t.seats.b) { this.lobbies.delete(t.id); continue; }   // puste lobby znika
      if (mine) this.aim(t, camera, dt);
      if (this.isAuth(t)) this.simulate(t, dt);
      else {
        for (const sd of ['a', 'b']) this.moveMallet(t, sd, dt, this.mineSide(t, sd) ? MALLET_V : 30);   // swoja od razu, cudza płynnie za siecią
        this.follow(t, dt);
      }
    }
    this.autoMerge(now);
    this.draw(this.shown(), dt);
    if (this.me && (this.sendT += dt) > 1 / 30) {
      this.sendT = 0;
      const t = this.myLobby(), r = (v) => Math.round(v * 1000) / 1000, sd = this.me.side;
      if (!t) { this.me = null; return; }
      if (this.isAuth(t)) this.sendState(t);
      else this.net.send?.({ t: 'ah', k: 'm', tb: t.id, x: r(t.m[sd].x), z: r(t.m[sd].y) });
    }
  }

  // łopatka gracza: punkt pod kursorem/palcem na blacie, tylko własna połowa
  aim(t, camera, dt) {
    const side = this.me.side, sg = side === 'a' ? 1 : -1;
    this.ray.setFromCamera(this.pointer, camera);
    const hit = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.plane, hit)) return;
    const lx = THREE.MathUtils.clamp(hit.x - t.x, -HW + MR, HW - MR);
    const lz = THREE.MathUtils.clamp((hit.z - t.z) * sg, MR, HL - MR) * sg;
    t.target[side].set(lx, lz);
  }
  moveMallet(t, side, dt, speed = MALLET_V) {
    const m = t.m[side], d = t.target[side].clone().sub(m), max = speed * dt;
    if (d.length() > max) d.setLength(max);
    t.mv[side].copy(d).divideScalar(Math.max(dt, 1e-4));
    m.add(d);
  }

  simulate(t, dt) {
    const both = t.seats.a && t.seats.b, one = t.seats.a || t.seats.b;
    if (!one) { t.ph = 'wait'; t.sa = t.sb = 0; t.p.set(0, 0); t.v.set(0, 0); }
    else if (!both) { if (t.ph !== 'solo') { t.ph = 'solo'; t.sa = t.sb = 0; t.p.set(0, 0); t.v.set(0, 0); } }   // sam przy stole: krążek jest, punktów nie ma
    else if (t.ph === 'wait' || t.ph === 'solo') { t.ph = 'count'; t.pt = 3; t.sa = t.sb = 0; t.p.set(0, 0); t.v.set(0, 0); }
    const old = { a: t.m.a.clone(), b: t.m.b.clone() };
    for (const sd of ['a', 'b']) this.moveMallet(t, sd, dt, this.mineSide(t, sd) ? MALLET_V : 30);
    const now = { a: t.m.a.clone(), b: t.m.b.clone() };
    if (t.ph === 'count' || t.ph === 'goal' || t.ph === 'win') {
      t.pt -= dt;
      if (t.pt <= 0) {
        if (t.ph === 'win') { t.ph = 'count'; t.pt = 3; t.sa = t.sb = 0; t.p.set(0, 0); t.v.set(0, 0); }
        else t.ph = 'play';
      }
    }
    if (t.ph !== 'play' && t.ph !== 'solo') return;
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, mp = new THREE.Vector2();
    for (let i = 1; i <= n; i++) {
      t.p.addScaledVector(t.v, h);
      if (Math.abs(t.p.x) > HW - PR) { t.p.x = Math.sign(t.p.x) * (HW - PR); t.v.x *= -E; this.sfx(t, 'wall'); }
      if (Math.abs(t.p.y) > HL - PR) {
        if (Math.abs(t.p.x) < GOAL - PR * 0.3) {
          if (Math.abs(t.p.y) > HL + PR) { this.goal(t, t.p.y > 0 ? 'b' : 'a'); return; }
        } else { t.p.y = Math.sign(t.p.y) * (HL - PR); t.v.y *= -E; this.sfx(t, 'wall'); }
      }
      for (const s of ['a', 'b']) {
        mp.lerpVectors(old[s], now[s], i / n);
        const dx = t.p.x - mp.x, dz = t.p.y - mp.y, d = Math.hypot(dx, dz);
        if (d >= PR + MR || d < 1e-6) continue;
        const nx = dx / d, nz = dz / d;
        t.p.set(mp.x + nx * (PR + MR), mp.y + nz * (PR + MR));
        // łopatka nie wypycha krążka przez bandę (wcześniej przy bandzie krążek „przenikał” i się zacinał)
        t.p.x = THREE.MathUtils.clamp(t.p.x, -(HW - PR), HW - PR);
        if (Math.abs(t.p.x) >= GOAL - PR * 0.3) t.p.y = THREE.MathUtils.clamp(t.p.y, -(HL - PR), HL - PR);
        const vn = (t.v.x - t.mv[s].x) * nx + (t.v.y - t.mv[s].y) * nz;
        if (vn < 0) { t.v.x -= (1 + E) * vn * nx; t.v.y -= (1 + E) * vn * nz; this.sfx(t, 'hit'); }
      }
      if (t.v.length() > MAXV) t.v.setLength(MAXV);
      t.v.multiplyScalar(Math.exp(-0.25 * h));   // poduszka powietrzna: prawie bez tarcia
    }
    // krążek przeszedł na połowę przeciwnika → on go dalej liczy (wtedy jego uderzenia działają od razu, bez lagów)
    if (t.ph === 'play' && both) {
      const other = t.own === 'a' ? 'b' : 'a', sg = other === 'a' ? 1 : -1;
      if (t.p.y * sg > 0.06) { t.own = other; t.hs++; this.sendState(t); t.stAt = performance.now(); t.show.copy(t.p); }
    }
  }
  goal(t, scorer) {
    if (t.ph === 'solo') { t.v.set(0, 0); t.p.set(0, 0); this.sfx(t, 'wall'); return; }   // sam przy stole: krążek wraca na środek
    if (scorer === 'a') t.sa++; else t.sb++;
    this.sfx(t, 'goal');
    t.v.set(0, 0);
    t.p.set(0, (scorer === 'a' ? -1 : 1) * 0.35);   // krążek dostaje ten, kto stracił gola
    if (t.sa >= WIN || t.sb >= WIN) { t.ph = 'win'; t.pt = 5; } else { t.ph = 'goal'; t.pt = 1.2; }
  }
  // widzowie i gracz B: krążek z ostatniego stanu, przesunięty o czas, który minął
  follow(t, dt) {
    if (!t.seats.a && !t.seats.b) { t.ph = 'wait'; t.p.set(0, 0); t.v.set(0, 0); t.sa = t.sb = 0; }
    const age = Math.min(0.15, (performance.now() - t.stAt) / 1000);
    const px = THREE.MathUtils.clamp(t.p.x + t.v.x * age, -HW + PR, HW - PR), pz = t.p.y + t.v.y * age;
    t.show.x += (px - t.show.x) * Math.min(1, dt * 20); t.show.y += (pz - t.show.y) * Math.min(1, dt * 20);
  }

  // rysuje na fizycznym stole stan wybranego lobby (l = null → pusty stół)
  draw(l, dt) {
    const T = this.tb;
    if (!T) return;
    if (l !== this.drawn) {   // inne lobby na stole: łopatki od razu na miejsce
      this.drawn = l;
      if (l) for (const s of ['a', 'b']) T.mallets[s].position.set(l.m[s].x, TOP, l.m[s].y);
    }
    if (!l) { T.puck.visible = false; T.mallets.a.visible = T.mallets.b.visible = false; this.drawScore(null); return; }
    const p = this.isAuth(l) ? l.p : l.show;
    T.puck.position.set(p.x, TOP + 0.011, p.y);
    T.puck.visible = Math.abs(p.y) < HL + PR * 2 && l.ph !== 'wait';   // (solo też widać)
    for (const s of ['a', 'b']) {
      const g = T.mallets[s], m = l.m[s];
      g.position.x += (m.x - g.position.x) * Math.min(1, dt * 30);
      g.position.z += (m.y - g.position.z) * Math.min(1, dt * 30);
      g.visible = !!l.seats[s];
    }
    this.drawScore(l);
  }
  drawScore(l) {
    const t = this.tb;
    const na = l?.seats.a?.nick || '—', nb = l?.seats.b?.nick || '—';
    let mid = l ? `${l.sa} : ${l.sb}` : 'WOLNY STÓŁ';
    if (!l || l.ph === 'wait') mid = 'WOLNY STÓŁ';
    else if (l.ph === 'solo') mid = 'CZEKAM NA GRACZA';
    else if (l.ph === 'count') mid = String(Math.max(1, Math.ceil(l.pt)));
    else if (l.ph === 'goal') mid = `GOL! ${l.sa}:${l.sb}`;
    else if (l.ph === 'win') mid = `WYGRYWA ${l.sa > l.sb ? na : nb}!`;
    const key = na + '|' + nb + '|' + mid;
    if (key === t.scoreKey) return;
    t.scoreKey = key;
    const g = t.scoreCanvas.getContext('2d');
    g.fillStyle = '#07061a'; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = '#ffe14a'; g.lineWidth = 6; g.strokeRect(4, 4, 504, 152);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const txt = (s, x, y, size, color) => { g.font = `bold ${size}px "Comic Sans MS", sans-serif`; g.lineWidth = size / 6; g.strokeStyle = '#000'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); };
    txt(na.slice(0, 10), 128, 38, 30, '#30e0ff');
    txt(nb.slice(0, 10), 384, 38, 30, '#ff4fc8');
    txt(mid, 256, 108, mid.length > 12 ? 34 : mid.length > 9 ? 40 : 64, '#ffe14a');
    t.scoreTex.needsUpdate = true;
  }

  // kamera gracza: za własną bramką, nad stołem
  camera(camera) {
    const t = this.tb, sg = this.me.side === 'a' ? 1 : -1;
    // wyżej i trochę dalej za własną bramką: cały blat z bandami i bramką przeciwnika w kadrze, tablica wyników u góry
    camera.position.set(t.x, TOP + 2.05, t.z + sg * (L / 2 + 1.05));
    camera.lookAt(t.x, TOP - 0.05, t.z - sg * 0.1);
  }

  // krótkie dźwięki (WebAudio), tylko gdy kamera blisko stołu
  sfx(t, kind) {
    if (t !== this.shown()) return;   // dźwięk tylko z lobby, które widać
    if (this.mute || (this.ear && Math.hypot(this.ear.x - t.x, this.ear.z - t.z) > 9)) return;   // ear = pozycja gracza (main.js)
    try {
      const ctx = this.ctx || (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      if (kind !== 'goal' && this.lastSfx && now - this.lastSfx < 0.04) return;
      this.lastSfx = now;
      const notes = kind === 'goal' ? [[660, 0], [880, 0.1], [1320, 0.2]] : [[kind === 'hit' ? 950 : 520, 0]];
      for (const [f, at] of notes) {
        const o = ctx.createOscillator(), gn = ctx.createGain();
        o.type = kind === 'goal' ? 'square' : 'triangle'; o.frequency.value = f;
        gn.gain.setValueAtTime(kind === 'goal' ? 0.08 : 0.16, now + at);
        gn.gain.exponentialRampToValueAtTime(0.001, now + at + (kind === 'goal' ? 0.18 : 0.06));
        o.connect(gn).connect(ctx.destination); o.start(now + at); o.stop(now + at + 0.2);
      }
    } catch { /* brak dźwięku */ }
  }
}
