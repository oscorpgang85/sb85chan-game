// Palenie z bonga: postać bierze bongo z komody oburącz, przykłada rurkę do ust,
// odpala miskę (płomyk + dym w kolbie) → odsuwa bongo → wydmuchuje dym → odkłada bongo.
// Każdy buch podnosi poziom haju (max 3) i dokłada czasu.
import * as THREE from 'three';
import { smokeTex } from './textures.js?v=2612110032';

// oś czasu jednego bucha (sekundy) — character.js używa tych samych czasów w animacji 'smoke'
const T_PICK = 0.45;     // podniesienie bonga do ust
const T_HIT = 2.8;       // koniec ciągnięcia
const T_LOWER = 3.1;     // odsunięcie od ust
const T_EXHALE = 4.4;    // koniec wydechu
const SMOKE_TIME = 5.0;  // odłożone na komodę
const HIGH_PER_HIT = 45;
const MAX_LEVEL = 3;

// Bongo w rękach (współrzędne ciała postaci): dno przed brzuchem, rurka przechylona do ust
const HOLD_POS = new THREE.Vector3(0, 0.375, 0.5);
const HOLD_ROT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, 0));
const LOWERED_POS = new THREE.Vector3(0, 0.3, 0.56);

const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// ---------- cząsteczki dymu (używane też przez wybuch komputera) ----------
export class Smoke {
  constructor(scene) {
    this.scene = scene;
    this.parts = [];
    this.mat = new THREE.SpriteMaterial({ map: smokeTex(), transparent: true, depthWrite: false });
  }

  puff(pos, vel, size = 0.2, life = 2.5, grow = 1.2, color = null) {
    const s = new THREE.Sprite(this.mat.clone());
    if (color !== null) s.material.color.set(color);
    s.position.copy(pos);
    s.scale.setScalar(size);
    this.scene.add(s);
    this.parts.push({ s, vel: vel.clone(), life, max: life, size, grow });
  }

  // postać przechodzi przez chmurę → rozdmuchuje ją: kłęby odlatują na boki (i w stronę ruchu),
  // rozchodzą się szerzej i szybciej rozwiewają. pos = stopy postaci, move = prędkość postaci (x, z)
  blow(pos, moveX, moveZ, dt, r = 0.55) {
    const sp = Math.hypot(moveX, moveZ);
    for (const p of this.parts) {
      const q = p.s.position;
      const dy = q.y - pos.y;
      if (dy < -0.3 || dy > 1.9) continue;
      const dx = q.x - pos.x, dz = q.z - pos.z, dist = Math.hypot(dx, dz);
      const reach = r + p.s.scale.x * 0.35;
      if (dist > reach) continue;
      const k = 1 - dist / reach;
      const nx = dist > 1e-3 ? dx / dist : Math.random() - 0.5, nz = dist > 1e-3 ? dz / dist : Math.random() - 0.5;
      const push = (1.2 + sp * 0.9) * k;
      p.vel.x += (nx * push + moveX * 0.5 * k) * dt * 8;
      p.vel.z += (nz * push + moveZ * 0.5 * k) * dt * 8;
      p.vel.y += 0.3 * k * dt * 8;
      p.grow += k * dt * (0.6 + sp * 0.3);          // rozchodzi się szerzej
      p.life -= k * dt * (0.8 + sp * 0.4);          // i szybciej znika
    }
  }

  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.scene.remove(p.s); p.s.material.dispose(); this.parts.splice(i, 1); continue; }
      p.vel.multiplyScalar(1 - dt * 1.5);
      p.vel.y += dt * 0.2;                       // dym unosi się
      p.s.position.addScaledVector(p.vel, dt);
      const k = 1 - p.life / p.max;
      p.s.scale.setScalar(p.size * (1 + k * p.grow * 3));
      p.s.material.opacity = Math.min(1, (p.life / p.max) * 1.5) * 0.75;
    }
  }
}

export class BongSystem {
  constructor(scene, canvas, camera, bongGroup, model, showMessage) {
    this.smoke = new Smoke(scene);
    this.canvas = canvas;
    this.camera = camera;
    this.bong = bongGroup;
    this.model = model;
    this.showMessage = showMessage;
    this.homePos = bongGroup.position.clone();
    this.homeRot = bongGroup.quaternion.clone();
    this.stem = bongGroup.getObjectByName('stem');

    // płomyk zapalniczki nad miską
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 6), new THREE.MeshBasicMaterial({ color: 0xffa020 }));
    this.flame.visible = false;
    scene.add(this.flame);

    this.level = 0;
    this.highTime = 0;
    this.session = -1;               // czas trwającego bucha (-1 = nie palimy)
    this.player = null;
    this.t = 0;
    this.baseFov = camera.fov;
    this.hud = document.getElementById('high');
    this.v = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.bodyQ = new THREE.Quaternion();
  }

  use(player) {
    if (this.session >= 0) return;
    if (this.level >= MAX_LEVEL) {
      this.showMessage('*kaszel kaszel* ...chyba na razie wystarczy.');
      return;
    }
    this.player = player;
    this.session = 0;
    player.busy = SMOKE_TIME;
    player.facing = Math.atan2(this.homePos.x - player.pos.x, this.homePos.z - player.pos.z);
    player.speed = 0;
    this.showMessage(['Bul bul bul...', 'Jeszcze jeden buch...', 'Ostatni, obiecuję...'][this.level]);
  }

  get slow() { return 1 - this.level * 0.08; }

  // punkt w układzie ciała postaci → świat
  bodyToWorld(local, out) {
    return out.copy(local).applyMatrix4(this.model.body.matrixWorld);
  }

  // ustawia bongo: blend 0 = na komodzie, 1 = w rękach (pozycja `local` w układzie ciała)
  placeBong(blend, local) {
    const holdPos = this.bodyToWorld(local, this.v);
    this.model.body.getWorldQuaternion(this.bodyQ);
    const holdRot = this.q.copy(this.bodyQ).multiply(HOLD_ROT);
    this.bong.position.copy(this.homePos).lerp(holdPos, blend);
    this.bong.quaternion.copy(this.homeRot).slerp(holdRot, blend);
  }

  update(dt) {
    this.t += dt;
    this.smoke.update(dt);

    if (this.session >= 0) this.updateSession(dt);

    // --- czas trwania haju ---
    if (this.level > 0 && this.session < 0) {
      this.highTime -= dt;
      const newLevel = Math.ceil(Math.max(0, this.highTime) / HIGH_PER_HIT);
      if (newLevel < this.level) {
        this.level = newLevel;
        if (this.level === 0) this.showMessage('Efekt minął. Wracasz do normy.');
      }
    }
    this.applyVisuals();
  }

  updateSession(dt) {
    const prev = this.session;
    const s = (this.session += dt);

    // pozycja bonga
    if (s < T_PICK) this.placeBong(smooth(s / T_PICK), HOLD_POS);
    else if (s < T_LOWER) this.placeBong(1, this.v.copy(HOLD_POS).lerp(LOWERED_POS, smooth((s - T_HIT) / (T_LOWER - T_HIT))));
    else if (s < T_EXHALE) this.placeBong(1, LOWERED_POS);
    else this.placeBong(1 - smooth((s - T_EXHALE) / (SMOKE_TIME - T_EXHALE)), LOWERED_POS);
    this.bong.updateMatrixWorld(true);

    // ciągnięcie: płomyk nad miską + dym w kolbie wędrujący rurką do ust
    const hitting = s > T_PICK && s < T_HIT;
    this.flame.visible = hitting;
    if (hitting) {
      const bowl = this.stem.localToWorld(this.v.set(0, 0.2, 0));
      this.flame.position.copy(bowl);
      this.flame.scale.setScalar(0.8 + Math.random() * 0.5);
      if (Math.random() < dt * 10) this.smoke.puff(bowl, new THREE.Vector3(0, 0.15, 0), 0.04, 0.6, 0.5);
      if (Math.random() < dt * 16) {
        const inFlask = this.bong.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.15, 0.12, (Math.random() - 0.5) * 0.15));
        this.smoke.puff(inFlask, new THREE.Vector3(0, 0.25, 0), 0.05, 0.7, 0.4);
      }
    }

    // wydech z ust
    if (s > T_LOWER && s < T_EXHALE - 0.2 && Math.random() < dt * 24) {
      const f = this.player.facing;
      const vel = new THREE.Vector3(Math.sin(f) * 0.8 + (Math.random() - 0.5) * 0.25, 0.3, Math.cos(f) * 0.8 + (Math.random() - 0.5) * 0.25);
      this.smoke.puff(this.model.mouthWorld(new THREE.Vector3()), vel, 0.14, 3.0, 1.4);
    }

    if (prev < T_LOWER && s >= T_LOWER) {
      this.level++;
      this.highTime = Math.min(this.highTime + HIGH_PER_HIT, HIGH_PER_HIT * MAX_LEVEL);
    }
    if (s >= SMOKE_TIME) {
      this.session = -1;
      this.bong.position.copy(this.homePos);
      this.bong.quaternion.copy(this.homeRot);
      this.showMessage(['Ooo... kolory są jakieś... ładniejsze.', 'Ten dom jest chyba większy niż był...', 'Ściany oddychają. Wszystko w porządku. Chyba.'][this.level - 1]);
    }
  }

  applyVisuals() {
    const L = this.level, t = this.t;
    if (L === 0) {
      this.canvas.style.filter = '';
      if (this.camera.fov !== this.baseFov) { this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix(); }
      this.hud.style.display = 'none';
      return;
    }
    // łagodne, płynne efekty (bez rozmycia i szarpania)
    const hue = Math.sin(t * 0.25) * 18 * L;
    this.canvas.style.filter = `hue-rotate(${hue.toFixed(1)}deg) saturate(${(1 + L * 0.35).toFixed(2)})`;
    this.camera.fov = this.baseFov + Math.sin(t * 0.6) * 2 * L;
    this.camera.updateProjectionMatrix();
    this.hud.style.display = 'block';
    this.hud.textContent = '🌿'.repeat(L) + ' ' + Math.ceil(this.highTime) + 's';
  }

  // lekkie bujanie kamery — wywoływane po ustawieniu kamery
  swayCamera() {
    if (this.level === 0) return;
    this.camera.rotateZ(Math.sin(this.t * 0.5) * 0.015 * this.level);
  }
}
