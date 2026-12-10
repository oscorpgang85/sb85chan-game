// Pokój 207 wycięty z city.js (sekcja `pokoj`) dla samodzielnej strony Magic Beach Motel — bez miasta,
// bez kryjówki gangsterów (grupa napadRzeczy pominięta). Ten sam układ i współrzędne co w grze „Dom”.
import * as THREE from 'three';
import { canvasTexture } from '../textures.js?v=2612102317';

const CITY_Z = 400, SW = 0.15;
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function buildRoom207(root, world, motelOrigin) {
  const ox = motelOrigin.x, oz = motelOrigin.z + CITY_Z;
  const C = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const tiled = (tex, rx, ry) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t; };
  const glow = (color) => new THREE.MeshBasicMaterial({ color });
  const goldM = C(0xd8b04a, { emissive: 0x5a3a10 });
  const G = new THREE.Group(); G.name = 'sec_pokoj'; root.add(G);
  const W = (x, z) => [x + ox, z + oz];
  function box(x0, y0, z0, x1, y1, z1, mat, o = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    const [wx, wz] = W((x0 + x1) / 2, (z0 + z1) / 2);
    m.position.set(wx, (y0 + y1) / 2, wz);
    G.add(m);
    if (o.collide !== false) { const [ax, az] = W(x0, z0), [bx, bz] = W(x1, z1); world.addBox(ax, y0, az, bx, y1, bz); }
    return m;
  }
  const add = (mesh, x, y, z) => { const [wx, wz] = W(x, z); mesh.position.set(wx, y, wz); G.add(mesh); return mesh; };
  const it = (x, z, r, prompt, text = '') => { const [wx, wz] = W(x, z); const i = world.addInteract(wx, 0.5 + SW, wz, r, text); i.prompt = prompt; return i; };

  const RX = 1500, PW = 4, RD = 3, RH = 3;
  const carpetTex = canvasTexture('hotel-carpet', 16, 16, (g) => {
    g.fillStyle = '#2a4a6a'; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#3a6a8a'; for (let i = 0; i < 16; i += 4) { g.fillRect(i, 0, 1, 16); g.fillRect(0, i, 16, 1); }
    g.fillStyle = '#d8a84a'; g.fillRect(2, 2, 1, 1); g.fillRect(10, 10, 1, 1);
  });
  const paperTex = canvasTexture('hotel-paper', 16, 16, (g) => {
    g.fillStyle = '#f0d0d8'; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#e0a8b8'; g.fillRect(0, 0, 3, 16); g.fillRect(8, 0, 3, 16);
  });
  box(RX - PW, -0.5, -RD, RX + PW, SW, RD, C(0xffffff, { map: tiled(carpetTex, PW, RD) }));
  box(RX - PW, RH, -RD, RX + PW, RH + 0.3, RD, C(0xf6eef0, { emissive: 0x302a2c }));
  const paperM = (rx) => C(0xffffff, { map: tiled(paperTex, rx, 1.5), emissive: 0x302028 });
  world.camBlockers.push(
    box(RX - PW - 0.3, 0, -RD - 0.3, RX + PW + 0.3, RH, -RD, paperM(4)), box(RX - PW - 0.3, 0, RD, RX + PW + 0.3, RH, RD + 0.3, paperM(4)),
    box(RX - PW - 0.3, 0, -RD, RX - PW, RH, RD, paperM(3)), box(RX + PW, 0, -RD, RX + PW + 0.3, RH, RD, paperM(3)));
  // rozbite okno: rama, nocny widok, resztki szyby, odłamki na wykładzinie
  const brokenView = canvasTexture('hotel-broken-view', 32, 32, (g) => {
    g.fillStyle = '#141c44'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#ffe6a0'; for (const [x, y] of [[4, 22], [9, 25], [20, 24], [26, 21], [14, 27]]) g.fillRect(x, y, 1, 1);
    g.fillStyle = '#fff2dc'; g.fillRect(24, 6, 3, 3);
    g.fillStyle = 'rgba(200,230,255,.75)';
    for (const pts of [[[0, 0], [9, 0], [0, 12]], [[32, 0], [21, 0], [32, 9], [27, 4]], [[0, 32], [0, 23], [7, 32]], [[32, 32], [24, 32], [32, 20]]]) {
      g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.fill();
    }
  });
  const view = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: brokenView })); view.rotation.y = Math.PI; add(view, RX, 1.6, RD - 0.02);
  for (const [x0, y0, x1, y1] of [[-0.9, 0.7, 0.9, 0.8], [-0.9, 2.4, 0.9, 2.5], [-0.9, 0.7, -0.8, 2.5], [0.8, 0.7, 0.9, 2.5]]) box(RX + x0, y0, RD - 0.1, RX + x1, y1, RD - 0.02, C(0xf4f4f4), { collide: false });
  const shardM = new THREE.MeshBasicMaterial({ color: 0xc8e8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.8 });
  const shr = rng(207);
  for (let k = 0; k < 14; k++) {
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.06 + shr() * 0.08, 3), shardM);
    s.rotation.set(-Math.PI / 2, 0, shr() * 6);
    add(s, RX + (shr() - 0.5) * 2.2, SW + 0.01, RD - 0.4 - shr() * 1.4);
  }
  // łóżko podwójne, szafki nocne z lampkami, światła
  box(RX - PW, SW, -1.3, RX - PW + 2.2, 0.55, 1.3, C(0x5a3020, { emissive: 0x180a04 }));
  box(RX - PW + 0.05, 0.55, -1.25, RX - PW + 2.15, 0.7, 1.25, C(0xf8f8f8, { emissive: 0x303030 }));
  box(RX - PW + 0.6, 0.71, -1.26, RX - PW + 2.18, 0.76, 1.26, C(0xc83a5a, { emissive: 0x280810 }), { collide: false });
  for (const z of [-0.6, 0.6]) box(RX - PW + 0.1, 0.7, z - 0.45, RX - PW + 0.55, 0.88, z + 0.45, C(0xffffff, { emissive: 0x404040 }), { collide: false });
  box(RX - PW, SW, -1.4, RX - PW + 0.12, 1.5, 1.4, C(0x5a3020, { emissive: 0x180a04 }));
  for (const z of [-1.8, 1.8]) {
    box(RX - PW, SW, z - 0.3, RX - PW + 0.55, 0.6, z + 0.3, C(0x6a3a24));
    box(RX - PW + 0.25, 0.6, z - 0.03, RX - PW + 0.31, 0.95, z + 0.03, goldM, { collide: false });
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.25, 8, 1, true), glow(0xffe8b0)), RX - PW + 0.28, 1.05, z);
  }
  add(new THREE.PointLight(0xffd8a0, 10, 9, 1.3), RX - PW + 0.6, 1.4, 0);
  add(new THREE.PointLight(0xfff0e0, 10, 12, 1.2), RX + 1, RH - 0.4, 0);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 12), glow(0xfff4e0)), RX + 1, RH - 0.03, 0);
  // komoda z telewizorem (wschód), fotel, obrazek z palmą
  box(RX + PW - 0.6, SW, -1.2, RX + PW, 0.8, 1.2, C(0x6a3a24));
  box(RX + PW - 0.5, 0.8, -0.6, RX + PW - 0.3, 1.5, 0.6, C(0x18181c));
  box(RX + PW - 0.51, 0.86, -0.54, RX + PW - 0.5, 1.44, 0.54, glow(0x3a5aa0), { collide: false });
  box(RX + 1.6, SW, 1.4, RX + 2.6, 0.5, 2.3, C(0x2a6a6a, { emissive: 0x081a1a }));
  box(RX + 1.6, 0.5, 2.1, RX + 2.6, 1.1, 2.3, C(0x2a6a6a, { emissive: 0x081a1a }));
  const artTex = canvasTexture('hotel-art', 16, 12, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 12); gr.addColorStop(0, '#ff7ab0'); gr.addColorStop(1, '#ffc06a');
    g.fillStyle = gr; g.fillRect(0, 0, 16, 12);
    g.fillStyle = '#2a1a3a'; g.fillRect(0, 9, 16, 3); g.fillRect(10, 3, 1, 6);
    g.fillRect(7, 3, 7, 1); g.fillRect(8, 2, 2, 1); g.fillRect(12, 2, 2, 1);
  });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshBasicMaterial({ map: artTex }));
  art.rotation.y = Math.PI / 2; add(art, RX - PW + 0.02, 2.05, 0);
  // drzwi na korytarz (zamknięte)
  box(RX + 1.9, SW, -RD + 0.02, RX + 3, 2.3, -RD + 0.08, C(0x5a3020, { emissive: 0x180a04 }), { collide: false });
  box(RX + 2.05, 1.1, -RD + 0.08, RX + 2.15, 1.2, -RD + 0.14, goldM, { collide: false });
  const roomDoorIt = it(RX + 2.45, -RD + 1, 1.2, '[E] Drzwi na korytarz');
  world.addRoom('Pokój 207', RX - PW + ox, -3, -RD + oz, RX + PW + ox, 10, RD + oz);
  return {
    roomDoorIt,
    roomFromWindow: new THREE.Vector3(RX + ox, SW, RD - 1 + oz),   // tu ląduje się po wskoku oknem
    update() {},
  };
}
