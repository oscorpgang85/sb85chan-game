// Dźwięki postaci: kroki w stylu Super Mario 64 (miękkie, tonowe „pit-pat” — lewa i prawa stopa grają dwie
// różne nuty — z cichą fakturą podłoża), dźwięki użytkownika przy skoku (assets/sfx/jump.mp3, coraz wyżej przy
// podwójnym i potrójnym) i dashu (assets/sfx/dash.mp3: szczupak, długi skok) oraz woda: plusk z bąbelkami przy
// wejściu i chlupanie przy chodzeniu. Wszystko WebAudio; głośność z suwaka gry (getVolume), przy ?mute = 0 (cisza).
const SURFACES = {
  //        nuta stopy (Hz), faktura: filtr dolnoprzepustowy, głośność, czas | wybrzmienie nuty, głośność całości
  wood:   { note: 330, nf: 1300, nv: 0.35, nd: 0.05, d: 0.09, v: 0.9 },
  grass:  { note: 262, nf: 3800, nv: 0.45, nd: 0.08, d: 0.07, v: 0.75 },
  stone:  { note: 392, nf: 2600, nv: 0.3, nd: 0.03, d: 0.07, v: 0.8 },
  carpet: { note: 220, nf: 700, nv: 0.4, nd: 0.06, d: 0.08, v: 0.7 },
  metal:  { note: 523, nf: 1800, nv: 0.2, nd: 0.04, d: 0.16, v: 0.75, ring: 1.51 },
  meat:   { note: 165, nf: 500, nv: 0.6, nd: 0.1, d: 0.1, v: 0.85 },
  balls:  { note: 440, nf: 2200, nv: 0.5, nd: 0.1, d: 0.06, v: 0.7 },
};
const JUMP_RATE = { jump: 1, double: 1.07, triple: 1.15, backflip: 1.1, sideflip: 1.1, wallkick: 1.12, rollout: 1.05 };
const DASH = ['dive', 'longjump'];
export const KR_SFX = {"kurczak":{"v":0.3,"d":0.4,"t":[[0,"square",988,988,0.35,0.07,6000],[0.07,"square",1319,1319,0.35,0.28,6000]]},"deptanie":{"v":0.4,"d":0.25,"t":[[0,"square",420,120,0.5,0.16,2500]],"n":[[0,1500,300,0.4,0.1]]},"blok":{"v":0.4,"d":0.2,"t":[[0,"square",180,90,0.5,0.12,1800]]},"cegla":{"v":0.45,"d":0.45,"t":[[0,"square",300,80,0.4,0.2,2000]],"n":[[0,4000,500,0.7,0.4]]},"wylot":{"v":0.3,"d":0.6,"t":[[0,"square",392,392,0.3,0.1,4000],[0.1,"square",523,523,0.3,0.1,4000],[0.2,"square",659,659,0.3,0.1,4000],[0.3,"square",784,784,0.3,0.25,4000]]},"moc":{"v":0.3,"d":0.8,"t":[[0.0,"square",523,523,0.3,0.09,5000],[0.07,"square",659,659,0.3,0.09,5000],[0.14,"square",784,784,0.3,0.09,5000],[0.21000000000000002,"square",1047,1047,0.3,0.09,5000],[0.28,"square",659,659,0.3,0.09,5000],[0.35000000000000003,"square",784,784,0.3,0.09,5000],[0.42000000000000004,"square",1047,1047,0.3,0.09,5000],[0.49000000000000005,"square",1319,1319,0.3,0.09,5000]]},"zycie":{"v":0.32,"d":0.8,"t":[[0.0,"square",659,659,0.3,0.12,6000],[0.1,"square",784,784,0.3,0.12,6000],[0.2,"square",1319,1319,0.3,0.12,6000],[0.30000000000000004,"square",1047,1047,0.3,0.12,6000],[0.4,"square",1175,1175,0.3,0.12,6000],[0.5,"square",1568,1568,0.3,0.12,6000]]},"smiglo":{"v":0.3,"d":0.6,"t":[[0,"sawtooth",300,1200,0.35,0.5,3000]],"n":[[0,2500,1200,0.35,0.5]]},"gp":{"v":0.45,"d":0.35,"t":[[0,"sine",160,40,0.8,0.3,800]],"n":[[0,1800,200,0.6,0.25]]},"rura":{"v":0.35,"d":0.6,"t":[[0,"square",600,150,0.35,0.15,3000],[0.18,"square",600,150,0.35,0.15,3000],[0.36,"square",600,150,0.35,0.15,3000]]},"smierc":{"v":0.35,"d":1.6,"t":[[0.0,"square",494,479.18,0.3,0.15,4000],[0.13,"square",698,677.06,0.3,0.15,4000],[0.26,"square",698,677.06,0.3,0.15,4000],[0.39,"square",698,677.06,0.3,0.15,4000],[0.52,"square",659,639.23,0.3,0.15,4000],[0.65,"square",587,569.39,0.3,0.15,4000],[0.78,"square",523,507.31,0.3,0.15,4000],[0.91,"square",330,320.09999999999997,0.3,0.15,4000],[1.04,"square",262,254.14,0.3,0.15,4000]]},"obrazenia":{"v":0.35,"d":0.6,"t":[[0,"square",700,350,0.35,0.15,4000],[0.15,"square",600,300,0.35,0.15,4000],[0.3,"square",500,250,0.35,0.2,4000]]},"p":{"v":0.35,"d":0.5,"t":[[0,"square",200,800,0.4,0.25,3000],[0.25,"square",800,800,0.3,0.2,4000]]},"pierscien":{"v":0.35,"d":0.7,"t":[[0,"triangle",880,1760,0.4,0.5,6000],[0.1,"sine",1320,2640,0.3,0.5,6000]]},"czerwony":{"v":0.32,"d":0.35,"t":[[0,"triangle",1047,1047,0.4,0.08,6000],[0.08,"triangle",1568,1568,0.4,0.22,6000]]},"zloty":{"v":0.35,"d":1.0,"t":[[0.0,"triangle",1047,1047,0.35,0.3,7000],[0.08,"triangle",1319,1319,0.35,0.3,7000],[0.16,"triangle",1568,1568,0.35,0.3,7000],[0.24,"triangle",2093,2093,0.35,0.3,7000],[0.32,"triangle",1568,1568,0.35,0.3,7000],[0.4,"triangle",2093,2093,0.35,0.3,7000]]},"polowa":{"v":0.3,"d":0.6,"t":[[0,"square",784,784,0.3,0.12,5000],[0.12,"square",1047,1047,0.3,0.12,5000],[0.24,"square",1319,1319,0.3,0.3,5000]]},"flaga":{"v":0.35,"d":1.2,"t":[[0,"square",1600,300,0.3,1.1,4000]]},"meta":{"v":0.32,"d":2.6,"t":[[0.0,"square",523,523,0.3,0.2,5000],[0.16,"square",659,659,0.3,0.2,5000],[0.32,"square",784,784,0.3,0.2,5000],[0.48,"square",1047,1047,0.3,0.2,5000],[0.64,"square",988,988,0.3,0.2,5000],[0.8,"square",784,784,0.3,0.2,5000],[0.96,"square",880,880,0.3,0.2,5000],[1.12,"square",1047,1047,0.3,0.2,5000],[1.3,"square",1319,1319,0.3,1.0,5000],[1.3,"triangle",659,659,0.3,1.0,5000]]},"kopniak":{"v":0.4,"d":0.3,"t":[[0,"square",900,200,0.4,0.2,3000]]},"slizg":{"v":0.25,"d":0.4,"n":[[0,1200,600,0.4,0.35]]},"strzal":{"v":0.3,"d":0.16,"t":[[0,"square",170,55,0.5,0.07,1800]],"n":[[0,6000,900,0.8,0.11]]},"krew":{"v":0.35,"d":0.4,"t":[[0,"sine",150,55,0.6,0.22,700]],"n":[[0,1100,180,0.6,0.32]]},"ogien":{"v":0.3,"d":0.35,"t":[[0,"sawtooth",220,90,0.3,0.25,1400]],"n":[[0,2600,500,0.5,0.3]]}};

export class Footsteps {
  constructor(getVolume) {
    this.getVolume = getVolume;
    this.ctx = null;
    this.buffers = {};
    this.slices = {};
    this.phase = 0;
    this.foot = 0;
    this.wasGround = true;
    this.prevState = 'idle';
    this.wasWater = false;
    this.count = 0;   // ile kroków (do testów)
    this.played = []; // ostatnie efekty (do testów)
    // przeglądarka pozwala włączyć dźwięk dopiero po pierwszym kliknięciu / klawiszu
    const unlock = () => {
      if (this.getVolume() <= 0) return;
      if (!this.ctx) this.init();
      else if (this.ctx.state === 'suspended') this.ctx.resume();
    };
    addEventListener('keydown', unlock);
    addEventListener('pointerdown', unlock);
  }

  init(ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ctx && !AC) return;
    this.ctx = ctx || new AC();
    const len = Math.floor(this.ctx.sampleRate * 0.6);
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    if (!ctx) for (const name of ['jump', 'dash', 'vista', 'oof']) this.load(name, `assets/sfx/${name}.mp3`);
    // nagrania kroków po śniegu i jazdy na łyżwach: dzielone na pojedyncze kroki — każdy krok w grze gra jeden wycinek,
    // więc tempo zawsze zgadza się z chodzeniem (szybciej idziesz = częstsze kroki)
    if (!ctx) for (const [name, gap, max] of [['snieg-kroki', 0.3, 0.42], ['lyzwy', 0.45, 0.75]]) this.load(name, `assets/sfx/${name}.mp3`).then(() => { if (this.buffers[name]) this.slices[name] = sliceSteps(this.buffers[name], gap, max); });
  }

  async load(name, url) {
    try {
      const data = await (await fetch(url)).arrayBuffer();
      this.buffers[name] = await this.ctx.decodeAudioData(data);
    } catch (e) { /* brak pliku albo dekodowania — bez tego dźwięku */ }
  }

  // gotowość do grania (zwraca czas startu albo null)
  ready(vol) {
    if (vol <= 0) return null;
    if (!this.ctx) this.init();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    // każdy dźwięk ma własne wzmocnienie (nakładające się dźwięki nie zmieniają sobie głośności)
    this.out = this.ctx.createGain();
    this.out.gain.value = vol;
    this.out.connect(this.master);
    return this.ctx.currentTime;
  }

  // krótki szum przez filtr dolnoprzepustowy (od f0 do f1), z obwiednią
  noiseBurst(t, f0, f1, gain, dur, out = this.out) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(f0, t); lp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(lp).connect(g).connect(out);
    src.start(t, Math.random() * 0.3, dur + 0.02);
  }

  // krótki ton (nuta kroku / bąbelek): fala, wysokość od f0 do f1, wybrzmienie dur
  tone(t, type, f0, f1, gain, dur, cutoff = 2000) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(lp).connect(g).connect(this.out);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // jeden krok: loud = mnożnik (lądowanie głośniej, czołganie ciszej)
  step(surface, loud = 1) {
    this.count++;
    this.lastSurface = surface;
    this.onStep?.(surface, loud);
    if (surface === 'water') { this.slosh(loud); return; }
    if (surface === 'snow') { this.snowStep(loud); return; }
    if (surface === 'ice') { this.scrape(loud, this.speed || 0); return; }
    const s = SURFACES[surface] || SURFACES.wood;
    const t = this.ready(this.getVolume() * loud * s.v * 0.32);
    if (t === null) return;
    // lewa/prawa stopa: dwie nuty (sekunda wielka), lekko losowo — miękki „pit-pat”
    const note = s.note * (this.foot ? 1.122 : 1) * (0.98 + Math.random() * 0.04);
    this.foot ^= 1;
    this.tone(t, 'triangle', note * 1.5, note, 0.9, s.d, 1800);
    if (s.ring) this.tone(t, 'sine', note * s.ring, note * s.ring * 0.98, 0.25, s.d * 1.3, 4000);   // metal dzwoni
    this.noiseBurst(t, s.nf, s.nf * 0.4, s.nv, s.nd);
  }

  // jeden wycinek nagrania (losowy krok), lekko zmieniona wysokość, żeby się nie powtarzało; bez nagrania — syntezowany
  sample(name, vol, rate = 1) {
    const sl = this.slices[name];
    if (!sl || !sl.length) return false;
    const t = this.ready(vol);
    if (t === null) return true;
    let k = (Math.random() * sl.length) | 0;
    if (k === this.lastSlice && sl.length > 1) k = (k + 1) % sl.length;
    this.lastSlice = k;
    const [off, full, boost] = sl[k], r = rate * (0.94 + Math.random() * 0.12), dur = Math.min(full, Math.max(0.15, (this.stepGap || 1) * 1.25 * r));   // nie dłużej niż krok w grze
    const src = this.ctx.createBufferSource(); src.buffer = this.buffers[name]; src.playbackRate.value = r;
    const g = this.ctx.createGain(), len = dur / r;
    g.gain.setValueAtTime(boost, t); g.gain.setValueAtTime(boost, t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len);
    src.connect(g).connect(this.out); src.start(t, off, dur);
    return true;
  }

  snowStep(loud = 1) {   // (nie „crunch” — ta nazwa to chrupanie przekąsek niżej)
    if (this.sample('snieg-kroki', this.getVolume() * loud * 0.19, 0.85)) return;
    const t = this.ready(this.getVolume() * loud * 0.7);
    if (t === null) return;
    this.noiseBurst(t, 1400, 250, 0.9, 0.13);
    for (let i = 0; i < 10; i++) this.noiseBurst(t + 0.008 + i * (0.009 + Math.random() * 0.01), 3300 * (0.75 + Math.random() * 0.6), 1200, 0.5 + Math.random() * 0.5, 0.03);
  }

  // łyżwy: każde odepchnięcie = jeden przejazd płozy z nagrania (szybciej jedziesz = trochę wyżej i krócej)
  scrape(loud = 1, speed = 0) {
    if (this.sample('lyzwy', this.getVolume() * loud * 0.2, 0.75 + Math.min(1, speed / 11) * 0.12)) return;
    const t = this.ready(this.getVolume() * loud * 0.45);
    if (t === null) return;
    this.noiseBurst(t, 8000, 2500, 0.8, 0.25);
  }

  // ciągły szum płozy sunącej po lodzie (głośność rośnie z prędkością; piruet = mocniejszy, wyższy)
  glide(speed, spin = false) {
    const vol = this.getVolume();
    if (!this.ctx || this.ctx.state !== 'running') { if (vol > 0 && speed > 0) this.ready(vol); return; }
    if (!this.glideG) {
      const src = this.ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      this.glideF = this.ctx.createBiquadFilter(); this.glideF.type = 'bandpass'; this.glideF.Q.value = 0.8;
      this.glideG = this.ctx.createGain(); this.glideG.gain.value = 0;
      src.connect(this.glideF).connect(this.glideG).connect(this.master); src.start();
    }
    const target = vol <= 0 || !spin ? 0 : 0.12 * vol;   // jazdę gra nagranie łyżew; ciągły syk tylko przy piruecie
    const now = this.ctx.currentTime;
    this.glideG.gain.setTargetAtTime(target, now, 0.08);
    this.glideF.frequency.setTargetAtTime(spin ? 6500 : 3800 + speed * 180, now, 0.1);
    this.glideLevel = target;   // (do testów)
  }

  // krok w wodzie: chlupnięcie + bąbelek
  slosh(loud = 1) {
    this.onSplash?.(0.12 * loud);   // małe chlapnięcie spod stóp
    const t = this.ready(this.getVolume() * loud * 0.4);
    if (t === null) return;
    this.noiseBurst(t, 1600, 300, 0.7, 0.22);
    this.tone(t + 0.02 + Math.random() * 0.04, 'sine', 500 + Math.random() * 200, 1100 + Math.random() * 300, 0.25, 0.05, 3000);
  }

  // plusk przy wejściu do wody: szum opadający w dół + seria bąbelków + niskie „bum”
  splash(strength = 1) {
    this.played.push('splash');
    this.onSplash?.(strength);   // efekt wizualny (splash.js)
    const t = this.ready(this.getVolume() * 0.28 * Math.min(1.3, 0.5 + strength));
    if (t === null) return;
    this.noiseBurst(t, 4000, 250, 0.9, 0.55);
    this.tone(t, 'sine', 140, 60, 0.6, 0.18, 600);
    const n = 6 + Math.floor(strength * 4);
    for (let i = 0; i < n; i++) {
      const dt = 0.05 + Math.random() * 0.45, f = 380 + Math.random() * 600;
      this.tone(t + dt, 'sine', f, f * (1.8 + Math.random() * 0.6), 0.22 * (1 - dt), 0.05 + Math.random() * 0.03, 3500);
    }
  }

  // migawka aparatu w telefonie („kasha”) i krótkie piknięcie (wysuwanie telefonu, menu)
  shutter() {
    const t = this.ready(this.getVolume() * 0.5);
    if (t === null) return;
    this.noiseBurst(t, 6000, 2000, 0.8, 0.04);
    this.tone(t, 'square', 2400, 1800, 0.18, 0.03, 6000);
    this.noiseBurst(t + 0.07, 5000, 1500, 0.6, 0.05);
    this.tone(t + 0.07, 'square', 1900, 1500, 0.14, 0.03, 6000);
  }

  // prośba #67: „PIK” skanera na kasie, brzęczek błędu i dzwonienie budzika (4 szybkie piski)
  scan() {
    const t = this.ready(this.getVolume() * 0.3);
    if (t !== null) this.tone(t, 'square', 1900, 1900, 0.35, 0.09, 6000);
  }
  buzz() {
    const t = this.ready(this.getVolume() * 0.3);
    if (t !== null) this.tone(t, 'sawtooth', 160, 120, 0.5, 0.25, 1200);
  }
  // kuchnia KFD (prośba #106): dzwonek zamówienia, skwierczenie oleju, ogień, gaśnica, nalewanie napoju
  ding() {
    const t = this.ready(this.getVolume() * 0.35);
    if (t === null) return;
    this.tone(t, 'triangle', 1320, 1320, 0.4, 0.25, 6000); this.tone(t + 0.12, 'triangle', 1760, 1760, 0.35, 0.35, 6000);
  }
  sizzle(loud = 1) {
    const t = this.ready(this.getVolume() * 0.12 * loud);
    if (t !== null) this.noiseBurst(t, 7000, 3500, 0.5, 0.45);
  }
  fire() {
    const t = this.ready(this.getVolume() * 0.4);
    if (t !== null) this.noiseBurst(t, 900, 180, 0.7, 0.7);
  }
  spray() {
    const t = this.ready(this.getVolume() * 0.4);
    if (t !== null) this.noiseBurst(t, 5200, 3800, 0.6, 1.1);
  }
  pour() {
    const t = this.ready(this.getVolume() * 0.3);
    if (t === null) return;
    this.noiseBurst(t, 1400, 900, 0.35, 0.8); this.tone(t, 'sine', 380, 760, 0.12, 0.8, 2000);
  }
  // prośba #132: dźwięki platformówki (Kubełkowa Kraina) z tabeli KR_SFX (ta sama w footsteps.gd); rate = wysokość
  kr(name, rate = 1) {
    const d = KR_SFX[name]; if (!d) return;
    this.played.push('kr_' + name);
    const t = this.ready(this.getVolume() * d.v);
    if (t === null) return;
    for (const [dt, w, f0, f1, g, du, c] of d.t || []) this.tone(t + dt, w, f0 * rate, f1 * rate, g, du, c);
    for (const [dt, f0, f1, g, du] of d.n || []) this.noiseBurst(t + dt, f0, f1, g, du);
  }
  // ---- przekąski z automatu (snacks.js) ----
  rustle() {   // szelest torebki / papierka
    const t = this.ready(this.getVolume() * 0.35); if (t === null) return;
    this.noiseBurst(t, 6000, 2500, 0.35, 0.14); this.noiseBurst(t + 0.09, 5000, 3000, 0.25, 0.16);
  }
  crunch(loud = 1) {   // chrupnięcie: trzy krótkie trzaski
    const t = this.ready(this.getVolume() * 0.45 * loud); if (t === null) return;
    for (let i = 0; i < 3; i++) { this.noiseBurst(t + i * 0.055, 3800, 700, 0.45 - i * 0.1, 0.06); this.tone(t + i * 0.055, 'square', 420 - i * 60, 160, 0.08, 0.05, 1500); }
  }
  chew(loud = 1) {   // ciche mlaśnięcie (guma, drażetki)
    const t = this.ready(this.getVolume() * 0.2 * loud); if (t === null) return;
    this.noiseBurst(t, 1200, 400, 0.3, 0.07); this.noiseBurst(t + 0.12, 1000, 400, 0.22, 0.07);
  }
  psst() {   // otwieranie puszki: klik zawleczki + syk
    const t = this.ready(this.getVolume() * 0.4); if (t === null) return;
    this.tone(t, 'triangle', 1500, 500, 0.3, 0.05, 4000); this.noiseBurst(t + 0.03, 8000, 2500, 0.5, 0.55);
  }
  gulp() {   // łyk
    const t = this.ready(this.getVolume() * 0.4); if (t === null) return;
    this.tone(t, 'sine', 260, 110, 0.4, 0.16, 900); this.noiseBurst(t + 0.02, 700, 250, 0.2, 0.12);
  }
  ahh() {   // „aaah” po napoju
    const t = this.ready(this.getVolume() * 0.3); if (t === null) return;
    this.tone(t, 'sawtooth', 330, 240, 0.25, 0.5, 1100); this.tone(t, 'sine', 660, 480, 0.15, 0.45, 1500);
  }
  crush() {   // zgniecenie puszki
    const t = this.ready(this.getVolume() * 0.45); if (t === null) return;
    this.noiseBurst(t, 3500, 600, 0.5, 0.16); this.tone(t, 'square', 1100, 200, 0.3, 0.14, 2500); this.tone(t + 0.06, 'square', 700, 150, 0.2, 0.1, 2000);
  }
  pop() {   // pęknięcie balona z gumy
    const t = this.ready(this.getVolume() * 0.45); if (t === null) return;
    this.tone(t, 'sine', 1000, 180, 0.5, 0.09, 3000); this.noiseBurst(t, 4500, 900, 0.4, 0.06);
  }
  click() {   // odkręcenie nakrętki / otwarcie pudełka
    const t = this.ready(this.getVolume() * 0.3); if (t === null) return;
    this.tone(t, 'square', 1900, 1300, 0.2, 0.03, 5000); this.noiseBurst(t, 5000, 2500, 0.15, 0.04);
  }
  rattle() {   // grzechot drażetek
    const t = this.ready(this.getVolume() * 0.3); if (t === null) return;
    for (let i = 0; i < 3; i++) this.noiseBurst(t + i * 0.03, 3000 + i * 500, 1500, 0.25, 0.03);
  }
  thud() {   // opakowanie ląduje na ziemi
    const t = this.ready(this.getVolume() * 0.2); if (t === null) return;
    this.noiseBurst(t, 1500, 400, 0.3, 0.07);
  }
  // działko grawitacyjne (prośba #68): „zap” przy wystrzale / odepchnięciu i krótki szum przy złapaniu
  zap() {
    const t = this.ready(this.getVolume() * 0.35);
    if (t === null) return;
    this.tone(t, 'sawtooth', 220, 1400, 0.4, 0.18, 4000);
    this.noiseBurst(t, 3000, 600, 0.3, 0.15);
  }
  grab() {
    const t = this.ready(this.getVolume() * 0.3);
    if (t !== null) this.tone(t, 'sine', 600, 300, 0.4, 0.15, 3000);
  }
  // tłuczona szyba (prośba #70): trzask szumu i kilka wysokich „brzdęków” odłamków
  glass() {
    const t = this.ready(this.getVolume() * 0.45);
    if (t === null) return;
    this.noiseBurst(t, 7000, 2500, 0.6, 0.35);
    for (const [d, f] of [[0.02, 3200], [0.07, 4100], [0.13, 2700], [0.2, 3600], [0.3, 4500]]) this.tone(t + d, 'triangle', f, f * 0.97, 0.18, 0.12, 9000);
  }
  // prośba #75: stłumiona rozmowa zza okna pokoju 207 — kilka sylab „bla-bla” przez filtr (vol 0..1 = odległość)
  mumble(vol = 1, pitch = 1) {
    const t = this.ready(this.getVolume() * 0.3 * vol);
    if (t === null) return;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) { const f = (110 + Math.random() * 70) * pitch; this.tone(t + k * 0.11, 'sawtooth', f, f * (0.85 + Math.random() * 0.3), 0.5, 0.09, 700); }
  }
  // strzał (odmowa w pokoju 207): huk szumu i niskie uderzenie
  shot() {
    const t = this.ready(this.getVolume() * 0.5);
    if (t === null) return;
    this.noiseBurst(t, 6000, 300, 1, 0.3);
    this.tone(t, 'sine', 140, 40, 0.9, 0.25, 800);
  }
  // prośba #88: granat hukowo-błyskowy (huk + długi pisk w uszach) i uderzenie wózkiem (metalowy łomot)
  flashbang() {
    const t = this.ready(this.getVolume() * 0.6);
    if (t === null) return;
    this.noiseBurst(t, 8000, 200, 1, 0.5);
    this.tone(t, 'sine', 120, 35, 1, 0.4, 900);
    this.tone(t + 0.05, 'sine', 3900, 3700, 0.25, 3.2, 9000);
  }
  crash() {
    const t = this.ready(this.getVolume() * 0.5);
    if (t === null) return;
    this.noiseBurst(t, 3000, 400, 0.9, 0.25);
    for (const [d, f] of [[0, 520], [0.04, 780], [0.1, 610]]) this.tone(t + d, 'square', f, f * 0.9, 0.25, 0.14, 4000);
  }
  alarm() {
    const t = this.ready(this.getVolume() * 0.35);
    if (t !== null) for (let k = 0; k < 4; k++) this.tone(t + k * 0.12, 'square', 2600, 2600, 0.35, 0.07, 7000);
  }

  beep(up = true) {
    const t = this.ready(this.getVolume() * 0.3);
    if (t === null) return;
    const [a, b] = up ? [880, 1320] : [1320, 880];
    this.tone(t, 'sine', a, a, 0.5, 0.06, 5000);
    this.tone(t + 0.06, 'sine', b, b, 0.5, 0.08, 5000);
  }

  // jumpscare (przeklęty program w TV): wrzask — rozstrojone piły opadające w dół, szum i niskie uderzenie
  scream() {
    this.played.push('scream');
    const t = this.ready(this.getVolume() * 0.6);
    if (t === null) return;
    this.tone(t, 'sawtooth', 920, 480, 0.5, 1.4, 4500);
    this.tone(t, 'sawtooth', 1270, 610, 0.4, 1.3, 5000);
    this.tone(t, 'square', 150, 45, 0.6, 1.1, 700);
    this.noiseBurst(t, 9000, 900, 0.9, 1.3);
  }

  // dźwięk noża demona: świst, mokre „chlup” i głuche uderzenie
  stab() {
    this.played.push('stab');
    const t = this.ready(this.getVolume() * 0.5);
    if (t === null) return;
    this.noiseBurst(t, 3000, 600, 0.6, 0.12);
    this.tone(t, 'sine', 180, 70, 0.7, 0.16, 900);
    this.tone(t + 0.03, 'triangle', 420, 120, 0.3, 0.12, 1500);
  }

  // dźwięk z pliku użytkownika (skok, dash)
  play(name, rate = 1, gain = 1, dur) {   // dur = tylko początek pliku (s)
    this.played.push(name);
    const t = this.ready(this.getVolume() * 0.8 * gain);
    if (t === null || !this.buffers[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    src.playbackRate.value = rate;
    src.connect(this.out);
    src.start(t, 0, dur);
  }

  // co klatkę: skok/dash (zmiana stanu), plusk przy wejściu do wody, kroki w rytm animacji, mocniejszy krok po lądowaniu
  update(dt, player, surface, active = true) {
    const st = player.state, sp = Math.abs(player.speed);
    const inWater = surface === 'water';
    if (active && st !== this.prevState) {
      if (JUMP_RATE[st] && player.vy > 0) this.play('jump', JUMP_RATE[st]);
      else if (DASH.includes(st)) this.play('dash');
    }
    this.prevState = st;
    if (active && inWater && !this.wasWater) this.splash(Math.min(1, Math.abs(player.vy) / 12 + sp / 10));
    this.wasWater = inWater;
    if (!active) { this.wasGround = player.onGround; return; }
    if (player.onGround && !this.wasGround && st !== 'bounce' && !inWater) this.step(surface, 1.3);
    this.wasGround = player.onGround;
    let rate = 0, loud = 1;
    this.speed = sp;
    if (st === 'walk' && player.onGround && sp > 0.3) rate = surface === 'ice' ? 2.2 + sp * 0.3 : 4 + sp * 1.6;   // jak skPhase / walkPhase w character.js
    else if (st === 'crawl' && sp > 0.2) { rate = 4 + sp * 4; loud = 0.45; }
    else if (st === 'skid' && sp > 1) { rate = 18; loud = 0.5; }
    if (!rate) { this.phase = 0; return; }
    this.stepGap = Math.PI / rate;
    const before = Math.floor(this.phase / Math.PI);
    this.phase += dt * rate;
    if (Math.floor(this.phase / Math.PI) !== before) this.step(surface, loud * (0.6 + Math.min(1, sp / 7) * 0.5));
  }
}

// podział nagrania na pojedyncze kroki: obwiednia co 20 ms, krok = skok głośności ponad próg, co najmniej `gap` s od
// poprzedniego; wycinek od chwili tuż przed krokiem do następnego (najwyżej `max` s). Zwraca [[start, długość], ...]
export function sliceSteps(buf, gap, max) {
  const d = buf.getChannelData(0), sr = buf.sampleRate, win = Math.round(sr * 0.02), env = [];
  for (let i = 0; i + win < d.length; i += win) { let s = 0; for (let j = 0; j < win; j += 4) s += d[i + j] * d[i + j]; env.push(Math.sqrt(s / (win / 4))); }
  const sorted = [...env].sort((a, b) => a - b), thr = sorted[Math.floor(sorted.length * 0.9)] * 0.45;
  const on = [];
  for (let k = 1; k < env.length; k++) if (env[k] > thr && env[k - 1] <= thr && (!on.length || (k - on[on.length - 1]) * 0.02 >= gap)) on.push(k);
  return on.map((k, n) => {
    const t0 = Math.max(0, k * 0.02 - 0.02), t1 = n + 1 < on.length ? on[n + 1] * 0.02 - 0.03 : buf.duration, len = Math.min(max, t1 - t0);
    let pk = 0; for (let i = Math.floor(t0 * sr), e = Math.min(d.length, Math.floor((t0 + len) * sr)); i < e; i++) pk = Math.max(pk, Math.abs(d[i]));
    return [t0, len, Math.min(4, 0.95 / Math.max(pk, 1e-3))];   // wzmocnienie: każdy krok do pełnej głośności (nagranie jest ciche)
  }).filter(([, len]) => len > 0.12);
}
