// Inni gracze z lobby: model postaci (skin z wiadomości), płynne dociąganie pozycji i obrotu,
// animacje te same co u własnej postaci (animate dostaje „udawanego gracza” z przesłanym stanem).
import * as THREE from 'three';
import { createCharacter } from './character.js?v=2612142000';

export function setNick(r, nick) {
  nick = globalThis.mbmCensor ? globalThis.mbmCensor(nick) : String(nick);   // filtr wyzwisk (server/chatfilter.js)
  r.nick = nick;
  if (r.label) { r.model.root.remove(r.label); r.label.material.map.dispose(); r.label.material.dispose(); }
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px "Comic Sans MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 7; g.strokeStyle = '#000'; g.strokeText(nick, 128, 32);
  g.fillStyle = '#ffd23a'; g.fillText(nick, 128, 32);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  r.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  r.label.scale.set(1.6, 0.4, 1); r.label.position.y = 2.1; r.label.renderOrder = 10;
  r.model.root.add(r.label);
}

export class RemotePlayers {
  constructor(scene) {
    this.scene = scene;
    this.map = new Map();
  }

  get count() { return this.map.size; }

  onState(d) {
    let r = this.map.get(d.id);
    if (!r) {
      const model = createCharacter(d.skin);
      this.scene.add(model.root);
      r = {
        model,
        target: new THREE.Vector3(d.x, d.y, d.z),
        facing: d.f,
        where: d.w,
        // pola, których używa character.animate
        proxy: { pos: new THREE.Vector3(d.x, d.y, d.z), state: d.st, stateTime: 0, speed: 0, vy: 0, onGround: true, busy: 0, ragdollT: 0 },
      };
      this.map.set(d.id, r);
    }
    if (r.model.skin !== d.skin) r.model.setSkin(d.skin);
    r.model.setHoodie(!!d.hd);
    if (typeof d.pk === 'string' && d.pk) r.pk = d.pk.slice(0, 64);   // id do czatu głosowego
    if (d.n && r.nick !== d.n) setNick(r, String(d.n).slice(0, 16));   // prośba #143: nick nad głową
    r.target.set(d.x, d.y, d.z);
    r.targetFacing = d.f;
    r.where = d.w;
    const p = r.proxy;
    if (p.state !== d.st) { p.state = d.st; p.stateTime = 0; }
    p.speed = d.sp; p.vy = d.vy; p.onGround = d.g; p.busy = d.b; p.ragdollT = d.rt;
    p.eating = d.ea || null; p.carry = !!d.ca;
    p.snow = typeof d.sw === 'string' ? d.sw : null; p.skate = !!d.sk; p.spin = !!d.pr; p.swingA = typeof d.hs === 'number' ? d.hs : undefined; p.swingV = typeof d.hv === 'number' ? d.hv : 0;   // śnieżki / łyżwy (snow.js)
    r.mf = typeof d.sw === 'number' && d.sw >= 1; if (r.mf) r.mg = d.sw - 1;   // megafon w ręce i numer okrzyku (main.js: updateMega)
    r.snack = typeof d.sn === 'string' ? d.sn : 0;   // id przekąski w ręce (main.js dokłada model)
    p.vaping = d.vp === 'i' ? 'inhale' : d.vp === 'e' ? 'exhale' : null;   // poza ręki z e-papierosem
    r.vape = { vp: d.vp || 0, vi: String(d.vi || ''), vw: +d.vw || 0 };
  }

  remove(id) {
    const r = this.map.get(id);
    if (!r) return;
    this.scene.remove(r.model.root);
    this.map.delete(id);
  }

  clear() { for (const id of [...this.map.keys()]) this.remove(id); }

  update(dt, t, where) {
    for (const r of this.map.values()) {
      const p = r.proxy;
      // daleki skok (teleport, inny świat) → od razu; inaczej płynnie
      if (p.pos.distanceTo(r.target) > 6) p.pos.copy(r.target);
      else p.pos.lerp(r.target, Math.min(1, dt * 12));
      let d = (r.targetFacing ?? r.facing) - r.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      r.facing += d * Math.min(1, dt * 14);
      p.stateTime += dt;
      const root = r.model.root;
      root.visible = r.where === where;
      if (!root.visible) continue;
      root.position.copy(p.pos);
      root.rotation.y = r.facing;
      r.model.animate(p, dt, t);
    }
  }
}
