// Plusk w wodzie: rozbryzg kropli (InstancedMesh z grawitacją) i rozchodzące się kręgi na powierzchni.
// spawn(pos, strength, level): strength 0..1 (wskoczenie z rozpędu = duży, krok w wodzie = mały), level = poziom wody.
import * as THREE from 'three';

const MAX = 260;

export class SplashFX {
  constructor(scene) {
    this.drops = [];
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 0), new THREE.MeshBasicMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.9 }), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.rings = [];
    this.ringGeo = new THREE.RingGeometry(0.82, 1, 28);
    this.scene = scene;
    this.m4 = new THREE.Matrix4();
  }

  spawn(pos, strength = 1, level = pos.y) {
    const n = Math.round(6 + strength * 46);
    for (let i = 0; i < n && this.drops.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 1.5 * (0.5 + strength);
      this.drops.push({
        x: pos.x + Math.cos(a) * 0.15, y: level + 0.02, z: pos.z + Math.sin(a) * 0.15,
        vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: 1.5 + Math.random() * (2 + 4.5 * strength),
        s: 0.6 + Math.random() * 0.9, level,
      });
    }
    // kręgi na wodzie (duży plusk = dwa)
    for (let k = 0; k < (strength > 0.4 ? 2 : 1); k++) {
      const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xeaf8ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, level + 0.015, pos.z);
      this.scene.add(ring);
      this.rings.push({ m: ring, t: -k * 0.18, life: 0.7 + strength * 0.5, size: 0.6 + strength * 1.4 });
    }
  }

  update(dt) {
    const d = this.drops;
    for (const p of d) {
      p.vy -= 18 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.level && p.vy < 0) p.dead = true;
    }
    this.drops = d.filter(p => !p.dead);
    this.drops.forEach((p, i) => {
      this.m4.makeScale(p.s, p.s * (1 + Math.min(1.5, Math.abs(p.vy) * 0.15)), p.s);
      this.m4.setPosition(p.x, p.y, p.z);
      this.mesh.setMatrixAt(i, this.m4);
    });
    this.mesh.count = this.drops.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) {
      r.t += dt;
      const k = Math.max(0, r.t / r.life);
      r.m.visible = r.t > 0;
      r.m.scale.setScalar(0.15 + k * r.size);
      r.m.material.opacity = 0.8 * (1 - k);
      if (k >= 1) { this.scene.remove(r.m); r.m.material.dispose(); r.dead = true; }
    }
    this.rings = this.rings.filter(r => !r.dead);
  }
}
