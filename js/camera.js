// Kamera: pieszo zwykły freecam (orbita wokół postaci: mysz po kliknięciu w grę lub Z/C, kółko = zoom).
// Na desce (this.vehicle = camProxy z skate.js) sama ustawia się za deską, dalej i niżej; po ruszeniu myszą można
// się rozejrzeć (po chwili wraca). W mieście (this.zones, prośba #52) kamera jak w Sonic Adventure DX: sama wraca
// za plecy biegnącej postaci, a odległość, nachylenie, wysokość celu i kąt widzenia ustawia strefa (prośba #58: nisko,
// prawie poziomo, szeroki kąt — jak na filmie; przy rozpędzie kamera odjeżdża i poszerza kąt).
// Przy ścianie kamera się przybliża.
import * as THREE from 'three';

export class GameCamera {
  constructor(camera, world) {
    this.cam = camera;
    this.world = world;
    this.yaw = 0;
    this.pitch = 0.35;
    this.dist = 4.5;
    this.curDist = 4.5;
    this.target = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
    this.vehicle = null;        // deska (skate.js), za którą jedzie kamera
    this.zones = null;          // strefy kamery SADX (miasto): [{x0, z0, x1, z1, dist, pitch, height, fov}] — pierwsza pasująca
    this.lookTimer = 0;         // ile jeszcze nie przejmować kamery po ruchu myszą
    this.baseFov = camera.fov;
  }

  snap(player) {
    this.yaw = player.facing + Math.PI;
    this.target.set(player.pos.x, player.pos.y + 1.0, player.pos.z);
  }

  update(dt, input, player) {
    const v = this.vehicle;
    let manual = false;
    if (input.key('KeyZ')) { this.yaw -= 2.2 * dt; manual = true; }
    if (input.key('KeyC')) { this.yaw += 2.2 * dt; manual = true; }
    if (input.mouseDX || input.mouseDY) manual = true;
    this.yaw -= input.mouseDX * 0.004;
    this.pitch = Math.max(-0.6, Math.min(1.45, this.pitch + input.mouseDY * 0.003));
    const p = input.pad();
    if (p && Math.abs(p.axes[2] ?? 0) > 0.2) { this.yaw -= p.axes[2] * 2.5 * dt; manual = true; }
    if (p && Math.abs(p.axes[3] ?? 0) > 0.2) this.pitch = Math.max(-0.6, Math.min(1.45, this.pitch + p.axes[3] * 1.5 * dt));
    if (input.wheel) this.dist = Math.max(1.5, Math.min(10, this.dist + input.wheel * 0.6));
    this.lookTimer = manual ? 1.2 : this.lookTimer - dt;

    let dist = this.dist, height = 1.0, follow = 12;
    const pp = player.pos;
    if (v) {
      // za deską (przy jeździe tyłem nie obraca się na przód)
      dist = 4.8; height = 1.3; follow = 20;
      if (this.lookTimer <= 0 && Math.abs(v.speed) > 0.8) {
        let d = (v.heading + Math.PI) - this.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        if (v.speed > 0) this.yaw += d * Math.min(1, dt * 3.2);
        this.pitch += (0.2 - this.pitch) * Math.min(1, dt * 2);
      }
      const fov = this.baseFov + Math.min(14, Math.abs(v.speed) * 0.45);   // szybciej = szerszy kąt widzenia
      if (Math.abs(this.cam.fov - fov) > 0.05) { this.cam.fov += (fov - this.cam.fov) * Math.min(1, dt * 3); this.cam.updateProjectionMatrix(); }
    } else {
      // SADX: nisko za plecami biegnącej postaci, odległość i nachylenie ze strefy; im szybciej, tym dalej i szerzej
      const z = this.zones?.find(z => pp.x > z.x0 && pp.x < z.x1 && pp.z > z.z0 && pp.z < z.z1);
      const sp = Math.abs(player.speed);
      const fov = z ? this.baseFov + z.fov + Math.min(12, Math.max(0, sp - 6) * 0.8) : this.baseFov;
      if (Math.abs(this.cam.fov - fov) > 0.05) { this.cam.fov += (fov - this.cam.fov) * Math.min(1, dt * 3); this.cam.updateProjectionMatrix(); }
      if (z) height = z.height;
      if (z && this.lookTimer <= 0) {
        const k = Math.min(1, dt * 2);
        this.dist += (z.dist + Math.max(0, sp - 8) * 0.12 - this.dist) * k;
        this.pitch += (z.pitch - this.pitch) * k;
        if (sp > 1) {
          let d = (player.facing + Math.PI) - this.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          this.yaw += d * Math.min(1, dt * (0.8 + sp * 0.25));
        }
      }
      dist = this.dist;
    }

    // cel podąża za postacią / deską
    const base = v ? v.pos : pp;
    const k = Math.min(1, dt * follow);
    this.target.x += (base.x - this.target.x) * k;
    this.target.y += (base.y + height - this.target.y) * k;
    this.target.z += (base.z - this.target.z) * k;

    const cp = Math.cos(this.pitch);
    const dir = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);

    // kolizja: 5 promieni (środek + przesunięte w bok i w pionie), żeby brzegi obrazu też nie wchodziły w ścianę
    let want = dist;
    const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const up = new THREE.Vector3().crossVectors(dir, side).normalize();
    const o = new THREE.Vector3();
    for (const [sx, sy] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.18], [0, -0.18]]) {
      o.copy(this.target).addScaledVector(side, sx).addScaledVector(up, sy);
      this.ray.set(o, dir);
      this.ray.far = want + 0.35;
      const hit = this.ray.intersectObjects(this.world.camBlockers, false)[0];
      if (hit) want = Math.max(0.3, hit.distance - 0.3);
      const bd = this.world.rayDist?.(o, dir, want + 0.35) ?? Infinity;   // ściany z kolizji (wszystkie lokacje)
      if (bd < Infinity) want = Math.min(want, Math.max(0.3, bd - 0.3));
    }

    if (want < this.curDist) this.curDist = want;   // przy ścianie od razu (wcześniej przez klatkę-dwie było widać przez ścianę)
    else this.curDist += (want - this.curDist) * Math.min(1, dt * 4);
    this.cam.position.copy(this.target).addScaledVector(dir, this.curDist);
    // podłoga: kamera nigdy nie schodzi pod ziemię (rayDist pomija niskie bryły, a podłoga to taka bryła)
    const gh = this.world.groundHeight?.(this.cam.position.x, this.cam.position.z, 0.05, this.target.y);
    if (isFinite(gh) && this.cam.position.y < gh + 0.3) this.cam.position.y = gh + 0.3;
    this.cam.lookAt(this.target);

    // kamera tuż przy głowie → schowaj postać, żeby nie zasłaniała widoku
    if (!v) player.model.root.visible = this.curDist > 0.8;
  }
}
