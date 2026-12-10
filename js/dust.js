// Kurz spod nóg jak w Mario 64: białe kłębki przy ruszaniu, poślizgu, lądowaniu, ślizgu na brzuchu
// i ground poundzie (pierścień). Jedna InstancedMesh, kłębki rosną, unoszą się i znikają (zmniejszają).
import * as THREE from 'three';

const MAX = 160;

export class Dust {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.11, 0), new THREE.MeshLambertMaterial({ color: 0xeeeae2, emissive: 0x777570 }), MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.parts = [];
    this.m4 = new THREE.Matrix4();
  }

  // n kłębków wokół stóp; spread = jak daleko na boki się rozchodzą
  spawn(pos, n, spread = 0.3) {
    for (let i = 0; i < n && this.parts.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.15;
      const sp = spread * (2 + Math.random() * 2);
      this.parts.push({
        p: new THREE.Vector3(pos.x + Math.cos(a) * r, pos.y + 0.06, pos.z + Math.sin(a) * r),
        v: new THREE.Vector3(Math.cos(a) * sp, 0.4 + Math.random() * 0.6, Math.sin(a) * sp),
        life: 0, max: 0.45 + Math.random() * 0.3, s: 0.7 + Math.random() * 0.6,
      });
    }
  }

  update(dt) {
    for (const q of this.parts) {
      q.life += dt;
      q.p.addScaledVector(q.v, dt);
      q.v.multiplyScalar(Math.max(0, 1 - dt * 4));
    }
    this.parts = this.parts.filter(q => q.life < q.max);
    this.parts.forEach((q, i) => {
      const k = q.life / q.max;
      const s = q.s * (0.6 + k * 1.2) * (1 - k * k);   // rośnie i znika
      this.m4.makeScale(s, s, s).setPosition(q.p);
      this.mesh.setMatrixAt(i, this.m4);
    });
    this.mesh.count = this.parts.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
