// YouTube na ekranie kina (worlds/cinema.js). Iframe YouTube leży POD canvasem gry (CSS3DRenderer ustawia go
// w 3D tam, gdzie ekran), a ekran w WebGL jest „dziurą” (alfa 0) — dzięki temu gracze przed ekranem go zasłaniają.
// Film jest wspólny dla serwera: kto puści, rozsyła { t:'yt', v, pos, at }; wchodzący do kina pyta { t:'ytq' },
// a ktoś, kto ma film, odpowiada. Bez API YouTube: zakładamy, że film leci bez pauzy od chwili puszczenia.
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';

const PX = 1280;   // szerokość iframe w pikselach (wysokość z proporcji ekranu)

// link / id → 11-znakowe id filmu (youtu.be/…, watch?v=…, shorts/…, embed/…, samo id)
export function parseYouTube(s) {
  s = String(s || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export class CinemaScreen {
  constructor(cinema, camera, net) {
    this.cinema = cinema; this.camera = camera; this.net = net;
    this.vid = null; this.startedAt = 0; this.shown = false; this.volume = 1;
    const { w, h } = cinema.screenSize;
    this.css = new CSS3DRenderer();
    const el = this.css.domElement; el.id = 'yt-layer';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none';   // bez z-index + pierwszy w <body> = pod canvasem gry, nad tłem strony
    document.body.prepend(el);
    this.box = document.createElement('div');
    this.box.style.cssText = `width:${PX}px;height:${Math.round(PX * h / w)}px;background:#000`;
    this.obj = new CSS3DObject(this.box);
    this.obj.position.copy(cinema.screen.position);
    this.obj.scale.setScalar(w / PX);
    this.scene = new THREE.Scene(); this.scene.add(this.obj);
    this.idleMat = cinema.screen.material;
    this.holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending });   // wycina dziurę w obrazie
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() { this.css.setSize(innerWidth, innerHeight); }

  // puść film (od pos sekund) — lokalnie; send = roześlij innym
  play(vid, pos = 0, send = true) {
    this.vid = vid; this.startedAt = Date.now() - pos * 1000;
    this.iframe = null; this.box.replaceChildren();
    if (this.shown) this.mount();
    if (send) this.broadcast();
  }
  pos() { return (Date.now() - this.startedAt) / 1000; }
  broadcast() { if (this.vid) this.net.send({ t: 'yt', v: this.vid, pos: Math.round(this.pos()), at: Date.now() }); }
  onMsg(d) {
    if (d.t === 'ytq') { if (this.vid) this.broadcast(); return; }
    const v = parseYouTube(d.v);
    if (!v) return;
    const pos = Math.max(0, (+d.pos || 0) + (Date.now() - (+d.at || Date.now())) / 1000);
    if (v !== this.vid || Math.abs(pos - this.pos()) > 4) this.play(v, pos, false);
  }
  mount() {
    if (!this.vid || this.iframe) return;
    const f = this.iframe = document.createElement('iframe');
    f.src = `https://www.youtube.com/embed/${this.vid}?autoplay=1&controls=0&rel=0&playsinline=1&enablejsapi=1&start=${Math.floor(this.pos())}`;
    f.allow = 'autoplay; encrypted-media';
    f.style.cssText = 'width:100%;height:100%;border:0';
    f.addEventListener('load', () => this.setVolume(this.volume));
    this.box.append(f);
  }
  // głośność przez API iframe (postMessage — bez ładowania skryptu YouTube)
  setVolume(v) {
    this.volume = v;
    const w = this.iframe?.contentWindow; if (!w) return;
    w.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [Math.round(v * 100)] }), '*');
    w.postMessage(JSON.stringify({ event: 'command', func: v > 0 ? 'unMute' : 'mute', args: [] }), '*');
  }

  // co klatkę: w kinie widać i słychać film, poza kinem iframe znika (dźwięk też)
  update(inside, volume) {
    if (inside !== this.shown) {
      this.shown = inside;
      this.css.domElement.style.display = inside ? '' : 'none';
      if (inside) { this.mount(); if (!this.vid) this.net.send({ t: 'ytq' }); }
      else { this.iframe = null; this.box.replaceChildren(); }
    }
    const playing = inside && !!this.vid;
    this.cinema.screen.material = playing ? this.holeMat : this.idleMat;
    if (playing) {
      if (Math.abs(volume - this.volume) > 0.01) this.setVolume(volume);
      this.css.render(this.scene, this.camera);
    }
    return playing;
  }
}
