// YouTube na ekranie kina (worlds/cinema.js). Iframe YouTube leży POD canvasem gry (CSS3DRenderer ustawia go
// w 3D tam, gdzie ekran), a ekran w WebGL jest „dziurą” (alfa 0) — dzięki temu gracze przed ekranem go zasłaniają.
// Film jest wspólny dla serwera: kto puści, rozsyła { t:'yt', v, pos, at }; wchodzący do kina pyta { t:'ytq' },
// a ktoś, kto ma film, odpowiada. Przewijanie i pauza (seek / togglePause) też idą do wszystkich: { …, p:1 } = pauza.
// Bez skryptu API YouTube: czas liczymy sami od chwili puszczenia, a iframe sterujemy przez postMessage.
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';


// link / id → 11-znakowe id filmu (youtu.be/…, watch?v=…, shorts/…, embed/…, samo id)
export function parseYouTube(s) {
  s = String(s || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export class CinemaScreen {
  constructor(cinema, camera, net, PX = 1280) {   // PX: szerokość iframe w pikselach (mniejsza = YouTube daje lżejszą jakość)
    this.cinema = cinema; this.camera = camera; this.net = net;
    this.vid = null; this.startedAt = 0; this.pausedAt = null; this.shown = false; this.loaded = false; this.volume = 1;
    const { w, h } = cinema.screenSize;
    this.css = new CSS3DRenderer();
    const el = this.css.domElement; el.id = 'yt-layer';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;visibility:hidden';   // bez z-index + pierwszy w <body> = pod canvasem gry, nad tłem strony
    document.body.prepend(el);
    this.box = document.createElement('div');
    this.box.style.cssText = `width:${PX}px;height:${Math.round(PX * h / w)}px;background:#000`;
    this.obj = new CSS3DObject(this.box);
    cinema.screen.updateWorldMatrix(true, false);   // ekran może być obrócony (telewizor w bloku patrzy na +x)
    cinema.screen.getWorldPosition(this.obj.position); cinema.screen.getWorldQuaternion(this.obj.quaternion);
    this.obj.scale.setScalar(w / PX);
    this.scene = new THREE.Scene(); this.scene.add(this.obj);
    this.idleMat = cinema.screen.material;
    this.holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending });   // wycina dziurę w obrazie
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() { this.css.setSize(innerWidth, innerHeight); }

  // puść film (od pos sekund) — lokalnie; send = roześlij innym
  play(vid, pos = 0, send = true, paused = false) {
    this.vid = vid; this.startedAt = Date.now() - pos * 1000; this.pausedAt = paused ? pos : null;
    this.iframe = null; this.box.replaceChildren();
    if (this.loaded) this.mount();
    if (send) this.broadcast();
  }
  get paused() { return this.pausedAt !== null; }
  pos() { return this.paused ? this.pausedAt : (Date.now() - this.startedAt) / 1000; }
  broadcast() { if (this.vid) this.net.send({ t: 'yt', v: this.vid, pos: Math.round(this.pos() * 10) / 10, at: Date.now(), p: this.paused ? 1 : 0 }); }
  cmd(func, args = []) { this.iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*'); }
  // ustaw czas / pauzę bez przeładowania iframe
  setState(pos, paused) {
    pos = Math.max(0, pos);
    this.startedAt = Date.now() - pos * 1000; this.pausedAt = paused ? pos : null;
    this.cmd('seekTo', [pos, true]);
    this.cmd(paused ? 'pauseVideo' : 'playVideo');
  }
  seek(delta) { if (!this.vid) return; this.setState(this.pos() + delta, this.paused); this.broadcast(); }
  togglePause() { if (!this.vid) return; this.setState(this.pos(), !this.paused); this.broadcast(); }
  onMsg(d) {
    if (d.t === 'ytq') { if (this.vid) this.broadcast(); return; }
    const v = parseYouTube(d.v);
    if (!v) return;
    const paused = !!d.p;
    const pos = Math.max(0, (+d.pos || 0) + (paused ? 0 : (Date.now() - (+d.at || Date.now())) / 1000));
    if (v !== this.vid) this.play(v, pos, false, paused);
    else if (paused !== this.paused || Math.abs(pos - this.pos()) > 1.5) this.setState(pos, paused);
  }
  mount() {
    if (!this.vid || this.iframe) return;
    const f = this.iframe = document.createElement('iframe');
    f.src = `https://www.youtube.com/embed/${this.vid}?autoplay=1&controls=0&rel=0&playsinline=1&enablejsapi=1&start=${Math.floor(this.pos())}`;
    f.allow = 'autoplay; encrypted-media';
    f.style.cssText = 'width:100%;height:100%;border:0';
    f.addEventListener('load', () => { this.setVolume(this.volume); if (this.paused) setTimeout(() => this.cmd('pauseVideo'), 600); });
    this.box.append(f);
  }
  // głośność przez API iframe (postMessage — bez ładowania skryptu YouTube)
  setVolume(v) {
    this.volume = v;
    this.cmd('setVolume', [Math.round(v * 100)]);
    this.cmd(v > 0 ? 'unMute' : 'mute');
  }

  // co klatkę: w środku widać i słychać film. keep = poza salą iframe zostaje załadowany, tylko schowany i wyciszony
  // (ładowanie odtwarzacza YouTube przycina grę, więc telewizor w bloku ładuje go raz, przy wejściu do klatki)
  update(inside, volume, keep = inside, audible = inside) {   // audible: słychać też spoza sali (dźwięk zza ściany, głośność liczy wołający)
    if (keep !== this.loaded) {
      this.loaded = keep;
      if (keep) { this.mount(); this.css.render(this.scene, this.camera); if (!this.vid) this.net.send({ t: 'ytq' }); }   // (pierwsze ustawienie iframe zacina przeglądarkę — od razu przy ładowaniu, nie przy wejściu do sali)
      else { this.iframe = null; this.box.replaceChildren(); }
    }
    if (inside !== this.shown) { this.shown = inside; this.css.domElement.style.visibility = inside ? '' : 'hidden'; }   // (visibility, nie display: pokazanie bez przeliczania iframe — bez zacięcia)
    const playing = inside && !!this.vid, vol = audible && this.vid ? volume : 0;
    this.cinema.screen.material = playing ? this.holeMat : this.idleMat;
    if (this.loaded && Math.abs(vol - this.volume) > 0.01) this.setVolume(vol);
    if (playing) this.css.render(this.scene, this.camera);
    return playing;
  }
}
