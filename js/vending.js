// Automat z przekąskami przy recepcji motelu: szczegółowy model 3D (szyba, 5 półek × 4 spirale z przekąskami,
// numerki, panel z wyświetlaczem i klawiaturą, wrzutnik monet, okienko odbioru z klapką).
// E = podejdź (kamera na automat, kursor wolny); klik w przyciski albo klawisze 0–9, Backspace = C, Enter = OK.
// Wpisz numer (11–54: rząd + kolumna) → spirala się kręci, przekąska wypada do okienka; klik w klapkę = zjedz.
// Sieć: { t:'vm', k:kod } — inni widzą, jak przekąska wypada.
import * as THREE from 'three';
import { ITEMS } from './items.js?v=2612112100';
import { SNACK_ROWS } from './snacks.js?v=2612112100';   // asortyment, modele i ikonki przekąsek

const W = 1.0, H = 1.9, D = 0.8;
const CAV = { x0: -0.46, x1: 0.2, y0: 0.56, y1: 1.76 };   // wnętrze za szybą
const ROWS = 5, COLS = 4, DEPTH = 3, PITCH = 0.2;
const COLW = (CAV.x1 - CAV.x0) / COLS;
const rowY = (r) => CAV.y1 - 0.235 * (r + 1) + 0.01;      // półka rzędu r (0 = górny, numer 1)
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const FONT = {
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'],
  3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '###'], C: ['###', '#..', '#..', '#..', '###'], O: ['###', '#.#', '#.#', '#.#', '###'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'], '?': ['###', '..#', '.##', '...', '.#.'],
};
function keyTex(text, bg, fg) {   // gładki napis na klawiszu (duża tekstura z wygładzaniem)
  return canvasTex(128, 96, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, '#ffffff55'); gr.addColorStop(1, '#00000033');
    g.fillStyle = bg; g.fillRect(0, 0, 128, 96); g.fillStyle = gr; g.fillRect(0, 0, 128, 96);
    g.fillStyle = fg; g.font = `bold ${text.length > 1 ? 48 : 68}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 64, 52);
  });
}
function numTex(text, bg = '#ffe14a', fg = '#000', w = 40, h = 20) {   // mała tekstura bez wygładzania = pikselowe, ostre cyfry
  const t = canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#000'; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h);
    // własna pikselowa czcionka 3×5 (każdy piksel = 2×2), żeby 5 nie myliło się z 6
    g.fillStyle = fg;
    const S = 2, cw = 3 * S, gap = S;
    const tw = text.length * cw + (text.length - 1) * gap;
    [...text].forEach((ch, n) => {
      const rows = FONT[ch] || FONT['?'], x0 = Math.round((w - tw) / 2) + n * (cw + gap), y0 = Math.round((h - 5 * S) / 2);
      rows.forEach((r, y) => { for (let x = 0; x < 3; x++) if (r[x] === '#') g.fillRect(x0 + x * S, y0 + y * S, S, S); });
    });
  });
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

export class VendingMachine {
  constructor(scene, world, x, z, net, mute) {
    this.world = world; this.net = net; this.mute = mute;
    this.active = false;
    this.code = ''; this.msg = ''; this.msgT = 0;
    this.anims = []; this.drops = []; this.tray = null;
    this.pointer = new THREE.Vector2(); this.ray = new THREE.Raycaster(); this.clickables = [];
    const root = this.root = new THREE.Group(); root.position.set(x, 0, z); scene.add(root);
    const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
    const box = (w, h, d, m, px, py, pz, parent = root) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); parent.add(o); return o; };
    const body = lam(0x9a1426), dark = lam(0x1a1a22), steel = lam(0xb8bcc8), black = lam(0x08080c);

    // obudowa: tył, boki, góra, dół (wnętrze puste, żeby było widać półki)
    box(W, H, 0.04, body, 0, H / 2, -D / 2 + 0.02);
    for (const s of [-1, 1]) box(0.04, H, D, body, s * (W / 2 - 0.02), H / 2, 0);
    box(W, 0.14, D, body, 0, H - 0.07, 0);
    // dół: tylny blok, zsyp i otwarte okienko odbioru (przekąska spada za szybą i ląduje za klapką)
    box(W, CAV.y0, 0.5, body, 0, CAV.y0 / 2, -0.15);
    box(W, 0.16, 0.04, body, 0, 0.48, D / 2 - 0.02);
    box(W, 0.12, 0.04, body, 0, 0.06, D / 2 - 0.02);
    const tX = (CAV.x0 + CAV.x1) / 2;
    box(tX - 0.26 + W / 2, 0.28, 0.3, body, (-W / 2 + tX - 0.26) / 2, 0.26, 0.25);
    box(W / 2 - tX - 0.26, 0.28, 0.3, body, (W / 2 + tX + 0.26) / 2, 0.26, 0.25);
    box(0.52, 0.02, 0.3, dark, tX, 0.13, 0.25);
    box(0.52, 0.44, 0.01, black, tX, 0.34, 0.105);
    box(W / 2 - CAV.x1 - 0.02, H - CAV.y0 - 0.14, D, body, (CAV.x1 + W / 2) / 2 - 0.01, (CAV.y0 + H - 0.14) / 2, 0);
    // podświetlony pas na górze, chromowane ramki, nóżki
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.08, 0.09), new THREE.MeshBasicMaterial({ map: canvasTex(128, 16, (g) => {
      const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, '#ff5a7a'); gr.addColorStop(0.5, '#ffe4a0'); gr.addColorStop(1, '#ff5a7a');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 16); g.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 128; i += 12) g.fillRect(i, 6, 6, 4);
    }) }));
    glow.position.set(0, H - 0.07, D / 2 + 0.001); root.add(glow);
    box(CAV.x1 - CAV.x0 + 0.04, 0.03, 0.03, steel, (CAV.x0 + CAV.x1) / 2, CAV.y0 - 0.005, D / 2);
    box(CAV.x1 - CAV.x0 + 0.04, 0.03, 0.03, steel, (CAV.x0 + CAV.x1) / 2, CAV.y1 + 0.02, D / 2);
    for (const xx of [CAV.x0 - 0.01, CAV.x1 + 0.01]) box(0.03, CAV.y1 - CAV.y0 + 0.05, 0.03, steel, xx, (CAV.y0 + CAV.y1) / 2, D / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.06, 0.04, 0.06, black, sx * 0.42, 0.02, sz * 0.32);
    // jasna tylna ścianka wnętrza = światło automatu
    const back = new THREE.Mesh(new THREE.PlaneGeometry(CAV.x1 - CAV.x0, CAV.y1 - CAV.y0), new THREE.MeshBasicMaterial({ color: 0xdfe8f4 }));
    back.position.set((CAV.x0 + CAV.x1) / 2, (CAV.y0 + CAV.y1) / 2, -D / 2 + 0.045); root.add(back);
    // szyba
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(CAV.x1 - CAV.x0, CAV.y1 - CAV.y0), new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.16, depthWrite: false }));
    glass.position.set((CAV.x0 + CAV.x1) / 2, (CAV.y0 + CAV.y1) / 2, D / 2 - 0.005); root.add(glass);
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.05, CAV.y1 - CAV.y0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }));
    shine.position.set(CAV.x0 + 0.12, (CAV.y0 + CAV.y1) / 2, D / 2 - 0.003); shine.rotation.z = 0.08; root.add(shine);

    // półki, spirale, przekąski, numerki
    const coilGeo = (() => {
      const pts = [];
      for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2 * 3.5; pts.push(new THREE.Vector3(Math.cos(a) * 0.055, Math.sin(a) * 0.055, -0.3 + i / 96 * 0.62)); }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.0055, 5, false);
    })();
    this.slots = {};
    for (let r = 0; r < ROWS; r++) {
      const y = rowY(r), row = SNACK_ROWS[r];
      box(CAV.x1 - CAV.x0, 0.012, D - 0.12, steel, (CAV.x0 + CAV.x1) / 2, y, -0.02);
      box(CAV.x1 - CAV.x0, 0.055, 0.012, dark, (CAV.x0 + CAV.x1) / 2, y - 0.028, D / 2 - 0.08);   // listwa z numerkami
      for (let c = 0; c < COLS; c++) {
        const def = row.items[c], code = def.code, cx = CAV.x0 + COLW * (c + 0.5);
        const coil = new THREE.Mesh(coilGeo, steel); coil.position.set(cx, y + 0.062, 0); root.add(coil);
        const label = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), new THREE.MeshBasicMaterial({ map: numTex(code) }));   // duży żółty numerek
        label.position.set(cx, y - 0.028, D / 2 - 0.073); root.add(label);
        const make = def.make;   // model z snacks.js (spód w (0,0,0)) — stoi na półce
        const items = [];
        for (let k = 0; k < DEPTH; k++) { const it = make(); it.position.set(cx, y + 0.008, 0.2 - k * PITCH); it.rotation.y = (k % 2 ? 1 : -1) * 0.06; root.add(it); items.push(it); }
        this.slots[code] = { coil, items, make, cx, y, busy: false };
        ITEMS[def.id] = { name: `${def.name} (${code})`, verb: def.verb, icon: def.icon, make, snack: def };
      }
    }

    // panel: wyświetlacz, klawiatura 3×4, wrzutnik monet, czytnik banknotów
    const px = (CAV.x1 + W / 2) / 2 - 0.01, fz = D / 2 + 0.001;
    box(0.25, 0.11, 0.01, black, px, 1.5, fz);
    this.lcd = canvasTex(128, 40, () => {});
    const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.075), new THREE.MeshBasicMaterial({ map: this.lcd }));
    lcd.position.set(px, 1.5, fz + 0.007); root.add(lcd);
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];
    box(0.27, 0.3, 0.01, dark, px, 1.265, fz);
    keys.forEach((k, i) => {
      // przycisk 3D: metalowa ramka + wypukły klawisz z cieniowanymi bokami i gładkim napisem (bez pikselowej czcionki)
      const col = k === 'OK' ? 0x30c050 : k === 'C' ? 0xe04040 : 0xf2f2f2;
      const x = px + ((i % 3) - 1) * 0.085, y = 1.37 - Math.floor(i / 3) * 0.068;
      box(0.084, 0.064, 0.012, steel, x, y, fz + 0.007);
      const side = new THREE.MeshLambertMaterial({ color: new THREE.Color(col).multiplyScalar(0.72) });
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.026), [side, side, side, side,
        new THREE.MeshBasicMaterial({ map: keyTex(k, '#' + col.toString(16).padStart(6, '0'), k === 'OK' || k === 'C' ? '#fff' : '#111') }), side]);
      b.position.set(x, y, fz + 0.022);
      b.userData.key = k; root.add(b); this.clickables.push(b);
    });
    box(0.07, 0.1, 0.02, steel, px - 0.05, 1.03, fz + 0.005); box(0.008, 0.05, 0.01, black, px - 0.05, 1.04, fz + 0.016);   // monety
    box(0.12, 0.05, 0.02, steel, px + 0.04, 0.9, fz + 0.005); box(0.09, 0.008, 0.01, black, px + 0.04, 0.9, fz + 0.016);   // banknoty
    box(0.08, 0.05, 0.03, black, px, 0.68, fz + 0.01);                                                                     // zwrot monet
    // okienko odbioru z klapką
    const tx = (CAV.x0 + CAV.x1) / 2;
    box(0.56, 0.03, 0.03, steel, tx, 0.395, fz + 0.01); box(0.56, 0.03, 0.03, steel, tx, 0.125, fz + 0.01);
    this.flap = new THREE.Group(); this.flap.position.set(tx, 0.38, fz + 0.016); root.add(this.flap);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.23), new THREE.MeshBasicMaterial({ color: 0x334055, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    fl.position.y = -0.115; fl.userData.take = true; this.flap.add(fl); this.clickables.push(fl);
    this.flapOpen = 0;

    world.addBox(x - W / 2, 0, z - D / 2, x + W / 2, H, z + D / 2);
    this.it = world.addInteract(x, 0.5, z + D / 2 + 0.6, 1.0, '');
    this.it.prompt = '[E] Automat z przekąskami';
    this.standPos = new THREE.Vector3(x, 0, z + D / 2 + 0.55);
    this.showLcd();

    const setP = (e) => this.pointer.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    addEventListener('pointerdown', (e) => { if (!this.active || e.target.tagName !== 'CANVAS') return; setP(e); this.click(); });
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (/^Digit\d$|^Numpad\d$/.test(e.code)) this.press(e.code.slice(-1));
      else if (e.code === 'Backspace') this.press('C');
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); this.press('OK'); }
    });
  }

  open() { this.active = true; document.exitPointerLock?.(); document.body.classList.add('title-mode'); this.say(''); }
  close() { this.active = false; this.code = ''; document.body.classList.remove('title-mode'); this.showLcd(); }

  camera(camera) {
    const p = this.root.position;
    // wąski ekran (telefon w pionie): kamera dalej, żeby zmieścił się cały automat razem z klawiaturą
    const asp = camera.aspect / (camera.zoom || 1), back = 1.8 * Math.max(1, Math.min(1.6, 0.85 / asp));
    camera.position.set(p.x + 0.02, 1.02, p.z + D / 2 + back);
    camera.lookAt(p.x + 0.02, 0.95, p.z);
  }

  click() {
    this.ray.setFromCamera(this.pointer, this._cam);
    const hit = this.ray.intersectObjects(this.clickables, false)[0];
    if (!hit) return;
    const o = hit.object;
    if (o.userData.key) { this.press(o.userData.key); o.position.z -= 0.006; setTimeout(() => { o.position.z += 0.006; }, 120); }
    else if (o.userData.take) this.take();
  }
  press(k) {
    this.beep(k === 'OK' ? 1500 : 1100, 0.05);
    if (k === 'C') { this.code = ''; this.say(''); return; }
    if (k === 'OK') {
      const code = this.code; this.code = '';
      const s = this.slots[code];
      if (!s) { this.say('ZŁY NUMER'); return; }
      if (this.tray) { this.say('ODBIERZ!'); return; }
      if (s.busy) return;
      if (!s.items.length) { this.say('BRAK'); return; }
      this.vend(code, true);
      this.net?.send?.({ t: 'vm', k: code });
      return;
    }
    if (this.code.length < 2) this.code += k;
    this.msg = ''; this.showLcd();
  }
  say(text, time = 2) { this.msg = text; this.msgT = time; this.showLcd(); }
  showLcd() {
    const img = this.lcd.image, g = img.getContext('2d');
    g.fillStyle = '#0a1a10'; g.fillRect(0, 0, 128, 40);
    const text = this.msg || (this.code ? this.code + (this.code.length < 2 ? '_' : '') : (this.active ? 'WPISZ NR' : 'PRZEKĄSKI'));
    g.fillStyle = '#5aff8a'; g.font = `bold ${text.length > 9 ? 15 : 20}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 64, 21);
    this.lcd.needsUpdate = true;
  }

  // spirala robi obrót, przekąski jadą do przodu, pierwsza spada do okienka
  vend(code, mine) {
    const s = this.slots[code];
    if (!s || s.busy || !s.items.length) return;
    s.busy = true;
    const item = s.items.shift();
    this.anims.push({ code, s, item, t: 0, mine, start: s.items.map(i => i.position.z), itemZ: item.position.z });
    if (mine) this.say('PROSZĘ...', 3);
    this.motor(1.3);
  }
  update(dt, camera) {
    this._cam = camera;
    if (this.msgT > 0 && (this.msgT -= dt) <= 0) { this.msg = ''; this.showLcd(); }
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      a.t += dt;
      const k = Math.min(1, a.t / 1.3);
      a.s.coil.rotation.z = -k * Math.PI * 2;
      a.item.position.z = a.itemZ + k * PITCH * 0.75;
      a.s.items.forEach((it, j) => { it.position.z = a.start[j] + k * PITCH; });
      if (k >= 1) {
        a.s.coil.rotation.z = 0;
        this.anims.splice(i, 1);
        this.drops.push({ code: a.code, item: a.item, vy: 0, vz: 0.4, mine: a.mine, rot: (Math.random() - 0.5) * 6 });
        a.s.busy = false;
        if (!a.s.items.length) setTimeout(() => this.refill(a.s), 60000);   // dostawca uzupełnia po minucie
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i], it = d.item;
      d.vy -= 9.8 * dt;
      it.position.y += d.vy * dt;
      it.position.z = Math.min(D / 2 - 0.12, it.position.z + d.vz * dt);
      it.position.x += ((CAV.x0 + CAV.x1) / 2 + (d.dx ?? (d.dx = (Math.random() - 0.5) * 0.14)) - it.position.x) * Math.min(1, dt * 3);   // zsuwa się ku środkowi okienka
      it.rotation.x += d.rot * dt;
      const floor = 0.16 + 0.03;
      if (it.position.y <= floor) {
        const sz = it.userData.size || [0.1, 0.12, 0.05]; it.position.y = floor + sz[2] * 0.5; it.position.z = Math.min(D / 2 - 0.12, it.position.z + sz[1] * 0.5); it.rotation.set(-Math.PI / 2 - 0.15, 0, Math.random() - 0.5);
        this.drops.splice(i, 1);
        this.thud();
        if (d.mine) { this.tray = it; this.trayCode = d.code; this.say('WEŹ Z OKIENKA', 3); }
        else setTimeout(() => this.root.remove(it), 4000);
      }
    }
    const fo = this.flapOpen;
    this.flap.rotation.x = fo; if (fo > 0) this.flapOpen = Math.max(0, fo - dt * 1.5);
  }
  take() {
    if (!this.tray) return;
    if (this.onTake && !this.onTake('snack_' + this.trayCode)) { this.say('PEŁNY PLECAK'); return; }   // do ekwipunku (main.js)
    this.flapOpen = 1.2;
    const it = this.tray; this.tray = null;
    this.say('SMACZNEGO!', 2);
    this.beep(900, 0.08);
    setTimeout(() => this.root.remove(it), 150);
  }
  refill(s) {
    while (s.items.length < DEPTH) {
      const it = s.make(), k = s.items.length;
      it.position.set(s.cx, s.y + 0.008, 0.2 - k * PITCH);
      this.root.add(it); s.items.push(it);
    }
  }

  // dźwięki (WebAudio): pik klawisza, silniczek spirali, stuk przekąski, chrupanie
  ac() {
    if (this.mute) return null;
    try { const c = this.ctx || (this.ctx = new (window.AudioContext || window.webkitAudioContext)()); if (c.state === 'suspended') c.resume(); return c; } catch { return null; }
  }
  tone(type, f, dur, vol, f2) {
    const c = this.ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.linearRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  near() { return !this.ear || Math.hypot(this.ear.x - this.root.position.x, this.ear.z - this.root.position.z) < 10; }
  beep(f, dur) { this.tone('square', f, dur, 0.06); }
  motor(dur) { if (this.near()) this.tone('sawtooth', 70, dur, 0.05, 90); }
  thud() { if (this.near()) this.tone('triangle', 160, 0.15, 0.25, 60); }
  crunch() { for (let i = 0; i < 4; i++) setTimeout(() => this.tone('square', 300 + Math.random() * 500, 0.04, 0.08, 100), i * 90); }
}
