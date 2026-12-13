// ŚNIEŻKI: lepienie z zaspy (schyla się, nabiera śnieg obiema rękami, kulka rośnie w dłoniach przy toczeniu, ubija ją),
// rzut (zamach ręką za głowę, wyrzut łukiem), lot kulki i rozbryzg: grudki śniegu lecą na boki, biały obłoczek, a na
// trafionej postaci zostaje przyklejona plama śniegu (trafiony gracz widzi śnieg na ekranie).
// Rzut idzie do wszystkich ({ t: 'sb', ... }) — każdy liczy lot u siebie, więc wszyscy widzą to samo trafienie.
// Pozy rąk (p.snow = scoop | roll | pat | aim | throw) rysuje character.js; inni gracze dostają je w stanie (sw).
import * as THREE from 'three';

const G = 12, SPEED = 16, R_BALL = 0.11;
const MAKE = [['scoop', 0.55], ['roll', 0.75], ['pat', 0.35]];   // fazy lepienia (s)
const THROW = [['aim', 0.28], ['throw', 0.3]];

export class Snow {
  constructor(scene, world) {
    this.scene = scene; this.world = world;
    this.balls = [];
    this.task = null;   // lokalna czynność: { list, i, t, done }
    this.ballGeo = new THREE.SphereGeometry(R_BALL, 10, 8);
    this.ballM = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x404858 });
    // grudki rozbryzgu (jedna siatka instancji)
    this.N = 260; this.bits = [];
    this.inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xf4f8ff, emissive: 0x303848 }), this.N);
    this.inst.frustumCulled = false; this.inst.count = 0; scene.add(this.inst);
    this.dummy = new THREE.Object3D();
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.6, 'rgba(240,246,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    this.puffTex = new THREE.CanvasTexture(c);
    this.puffs = [];
    this.splats = [];
    // śnieg na ekranie, kiedy ktoś trafi mnie
    this.screen = document.createElement('div');
    this.screen.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30;opacity:0;transition:opacity 1.6s ease-out;background:' +
      'radial-gradient(circle at 30% 40%,rgba(255,255,255,.95) 0 9%,rgba(255,255,255,.6) 14%,transparent 22%),' +
      'radial-gradient(circle at 62% 58%,rgba(255,255,255,.9) 0 6%,transparent 15%),' +
      'radial-gradient(circle at 48% 30%,rgba(240,246,255,.8) 0 4%,transparent 10%),' +
      'radial-gradient(circle at 70% 25%,rgba(255,255,255,.7) 0 3%,transparent 8%),' +
      'radial-gradient(circle at 25% 70%,rgba(255,255,255,.75) 0 5%,transparent 11%)';
    document.body.append(this.screen);
  }

  get busy() { return !!this.task; }
  get pose() { const k = this.task; return k ? k.list[k.i][0] : null; }

  // lepienie: player stoi w miejscu, na koniec done() (dodanie śnieżki do ekwipunku)
  make(player, done) { if (this.task) return; player.freeze(MAKE.reduce((s, [, d]) => s + d, 0), 'idle'); this.task = { list: MAKE, i: 0, t: 0, done, player }; }
  // rzut w kierunku dir (z kamery); release(pos, vel) — w chwili wyrzutu (wysłanie do innych)
  throw(player, dir, release) {
    if (this.task) return;
    player.facing = Math.atan2(dir.x, dir.z);
    player.freeze(THROW.reduce((s, [, d]) => s + d, 0), 'idle');
    this.task = { list: THROW, i: 0, t: 0, player, dir: dir.clone(), release };
  }

  spawn(pos, vel, owner) {
    const m = new THREE.Mesh(this.ballGeo, this.ballM); m.position.copy(pos); this.scene.add(m);
    this.balls.push({ m, v: vel.clone(), owner, age: 0 });
  }

  splash(p, dir) {
    for (let k = 0; k < 32; k++) {
      if (this.bits.length >= this.N) this.bits.shift();
      const a = Math.random() * Math.PI * 2, up = 1.5 + Math.random() * 3.5, out = 1 + Math.random() * 3;
      const v = new THREE.Vector3(Math.cos(a) * out - dir.x * 1.5, up, Math.sin(a) * out - dir.z * 1.5);
      this.bits.push({ p: p.clone(), v, s: 0.025 + Math.random() * 0.045, life: 0.6 + Math.random() * 0.5, age: 0 });
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puffTex, transparent: true, depthWrite: false }));
    sp.position.copy(p); sp.scale.setScalar(0.3); this.scene.add(sp);
    this.puffs.push({ sp, age: 0 });
  }

  // plama śniegu przyklejona do postaci w miejscu trafienia (zsuwa się i topnieje)
  stick(root, p) {
    const m = new THREE.Mesh(this.ballGeo, this.ballM);
    root.updateMatrixWorld(); m.position.copy(root.worldToLocal(p.clone()));
    m.scale.set(1.5, 1.1, 0.8);
    root.add(m);
    this.splats.push({ m, age: 0 });
  }

  hitMe() {
    this.screen.style.transition = 'none'; this.screen.style.opacity = 1;
    requestAnimationFrame(() => requestAnimationFrame(() => { this.screen.style.transition = 'opacity 1.8s ease-out'; this.screen.style.opacity = 0; }));
  }

  // kulka w prawej dłoni (lokalna postać i inni gracze — wg pozy)
  hand(model, pose, k) {
    let b = model.root.userData.snowBall;
    const show = pose === 'roll' || pose === 'pat' || pose === 'aim';
    if (!b && !show) return;
    if (!b) { b = model.root.userData.snowBall = new THREE.Mesh(this.ballGeo, this.ballM); b.position.set(0, -0.05, 0.06); }
    if (show && b.parent !== model.rightHand) model.rightHand.add(b);
    b.visible = show;
    if (show) b.scale.setScalar(pose === 'roll' ? 0.35 + 0.65 * k : 1);
  }

  // targets: [{ id, pos (stopy), root, me }]
  update(dt, t, targets, myId) {
    // lokalna czynność (fazy)
    const k = this.task;
    if (k) {
      k.t += dt;
      const [name, dur] = k.list[k.i];
      if (name === 'throw' && !k.thrown) {
        k.thrown = true;
        const p = k.player.pos, f = k.player.facing;
        const from = new THREE.Vector3(p.x + Math.sin(f) * 0.35 - Math.cos(f) * 0.25, p.y + 1.35, p.z + Math.cos(f) * 0.35 + Math.sin(f) * 0.25);
        const h = Math.hypot(k.dir.x, k.dir.z) || 1;
        // kamera zwykle patrzy ~20° w dół na postać — to „prosto”; podniesienie kamery = wyższy łuk
        const vel = new THREE.Vector3(k.dir.x / h * SPEED, Math.max(-2, 3 + (k.dir.y + 0.36) * 9), k.dir.z / h * SPEED);
        this.spawn(from, vel, myId);
        k.release?.(from, vel);
      }
      if (k.t >= dur) { k.t = 0; k.i++; if (k.i >= k.list.length) { this.task = null; k.done?.(); } }
    }
    // lot kulek
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i], p = b.m.position;
      b.age += dt; b.v.y -= G * dt;
      const steps = 3;
      let hit = null, who = null;
      for (let s = 0; s < steps && !hit; s++) {
        p.addScaledVector(b.v, dt / steps);
        for (const tg of targets) {
          if (tg.id === b.owner && b.age < 0.5) continue;   // (nie trafia rzucającego zaraz po rzucie)
          const dy = p.y - tg.pos.y;
          if (dy > 0 && dy < 1.85 && Math.hypot(p.x - tg.pos.x, p.z - tg.pos.z) < 0.5) { hit = p.clone(); who = tg; break; }   // (duża głowa postaci)
        }
        if (!hit) for (const bx of this.world.near(p.x, p.z, 0.2)) {
          if (p.x > bx.min.x - R_BALL && p.x < bx.max.x + R_BALL && p.y > bx.min.y - R_BALL && p.y < bx.max.y + R_BALL && p.z > bx.min.z - R_BALL && p.z < bx.max.z + R_BALL) { hit = p.clone(); break; }
        }
      }
      if (hit || b.age > 5 || p.y < -10) {
        if (hit) {
          const dir = b.v.clone().normalize();
          this.splash(hit, dir);
          if (who) { this.stick(who.root, hit); if (who.me) this.hitMe(); }
        }
        this.scene.remove(b.m); this.balls.splice(i, 1);
      }
    }
    // grudki
    let n = 0;
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const q = this.bits[i];
      q.age += dt;
      if (q.age > q.life) { this.bits.splice(i, 1); continue; }
      q.v.y -= G * dt; q.p.addScaledVector(q.v, dt);
      if (q.p.y < 0.02 && q.v.y < 0) { q.p.y = 0.02; q.v.multiplyScalar(0.3); }
    }
    for (const q of this.bits) {
      const s = q.s * (1 - Math.max(0, q.age - q.life * 0.6) / (q.life * 0.4));
      this.dummy.position.copy(q.p); this.dummy.scale.setScalar(Math.max(0.001, s)); this.dummy.rotation.set(q.age * 7, q.age * 5, 0); this.dummy.updateMatrix();
      this.inst.setMatrixAt(n++, this.dummy.matrix);
    }
    this.inst.count = n; this.inst.instanceMatrix.needsUpdate = true;
    // obłoczki
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const f = this.puffs[i]; f.age += dt;
      f.sp.scale.setScalar(0.4 + f.age * 3.4); f.sp.material.opacity = Math.max(0, 1 - f.age / 0.5);
      if (f.age > 0.5) { this.scene.remove(f.sp); f.sp.material.dispose(); this.puffs.splice(i, 1); }
    }
    // plamy na postaciach: po 3 s zsuwają się i znikają
    for (let i = this.splats.length - 1; i >= 0; i--) {
      const s = this.splats[i]; s.age += dt;
      if (s.age > 3) { s.m.position.y -= dt * 0.25; s.m.scale.multiplyScalar(1 - dt * 1.2); }
      if (s.age > 4.5) { s.m.removeFromParent(); this.splats.splice(i, 1); }
    }
    return k ? Math.min(1, k.t / k.list[k.i]?.[1] || 0) : 0;
  }
}

// ikonka 16×16: śnieżka
export const SNOWBALL_ICON = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.beginPath(); g.arc(8, 8.5, 6.5, 0, 6.29); g.fill();
  g.fillStyle = '#eef4ff'; g.beginPath(); g.arc(8, 8.5, 5.3, 0, 6.29); g.fill();
  g.fillStyle = '#b8c8e0'; g.fillRect(9, 10, 3, 2); g.fillRect(5, 11, 2, 1);
  g.fillStyle = '#fff'; g.fillRect(5, 5, 2, 2);
  return c.toDataURL();
})();
