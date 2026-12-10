// Narzędzia do budowania poziomów z prostopadłościanów (używane przez światy w worlds/).
// Wszystkie współrzędne podaje się względem punktu (ox, oz) — świat może leżeć daleko od domu.
import * as THREE from 'three';

export const edgeMat = new THREE.LineBasicMaterial({ color: 0x000000 });

// UV-ki w skali świata, żeby tekstury się powtarzały zamiast rozciągać
export function worldUV(geo, w, h, d, tile) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [du, dv] = dims[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * du / tile, uv.getY(i) * dv / tile);
  }
}

// Dzieli prostokąt na kawałki omijające dziury ([x0, z0, x1, z1]) i woła cb(x0, z0, x1, z1) dla każdego
export function splitAroundHoles(x0, z0, x1, z1, holes, cb) {
  const h = holes.find(o => o[0] < x1 && o[2] > x0 && o[1] < z1 && o[3] > z0);
  if (!h) { cb(x0, z0, x1, z1); return; }
  const rest = holes.filter(o => o !== h);
  const hx0 = Math.max(h[0], x0), hx1 = Math.min(h[2], x1), hz0 = Math.max(h[1], z0), hz1 = Math.min(h[3], z1);
  if (hx0 > x0) splitAroundHoles(x0, z0, hx0, z1, rest, cb);
  if (hx1 < x1) splitAroundHoles(hx1, z0, x1, z1, rest, cb);
  if (hz0 > z0) splitAroundHoles(hx0, z0, hx1, hz0, rest, cb);
  if (hz1 < z1) splitAroundHoles(hx0, hz1, hx1, z1, rest, cb);
}

export function makeBuilder(root, world, ox = 0, oz = 0) {
  const P = (x, y, z) => new THREE.Vector3(x + ox, y, z + oz);

  // Prostopadłościan od (x0,y0,z0) do (x1,y1,z1). o: {collide, cam, tile, edges}
  function box(x0, y0, z0, x1, y1, z1, material, o = {}) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    const geo = new THREE.BoxGeometry(w, h, d);
    worldUV(geo, w, h, d, o.tile || 1);
    const m = new THREE.Mesh(geo, material);
    m.position.set((x0 + x1) / 2 + ox, (y0 + y1) / 2, (z0 + z1) / 2 + oz);
    if (o.edges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
    root.add(m);
    if (o.collide !== false) world.addBox(x0 + ox, y0, z0 + oz, x1 + ox, y1, z1 + oz);
    if (o.cam !== false && o.collide !== false) world.camBlockers.push(m);
    return m;
  }

  // tylko kolizja (niewidzialna ściana)
  function solid(x0, y0, z0, x1, y1, z1) {
    return world.addBox(x0 + ox, y0, z0 + oz, x1 + ox, y1, z1 + oz);
  }

  // płaska powierzchnia (bez kolizji), np. jezdnia narysowana na chodniku
  function flat(x0, z0, x1, z1, y, material, tile = 1) {
    const w = x1 - x0, d = z1 - z0;
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile);
    const m = new THREE.Mesh(geo, material);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2 + ox, y, (z0 + z1) / 2 + oz);
    root.add(m);
    return m;
  }

  // Płaska rzecz pionowa (szyld, obraz, lustro). angle: kierunek, w który "patrzy" (0 = +Z)
  function decal(x, y, z, angle, w, h, material, o = {}) {
    const g = new THREE.Group();
    g.position.set(x + ox, y, z + oz);
    g.rotation.y = angle;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    g.add(m);
    if (o.frame !== undefined) {
      const t = o.frameT || 0.12;
      const fm = new THREE.MeshLambertMaterial({ color: o.frame });
      for (const [px, py, fw, fh] of [[0, h / 2 + t / 2, w + t * 2, t], [0, -h / 2 - t / 2, w + t * 2, t], [-w / 2 - t / 2, 0, t, h], [w / 2 + t / 2, 0, t, h]]) {
        const fr = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.1), fm);
        fr.position.set(px, py, 0.01);
        g.add(fr);
      }
    }
    root.add(g);
    return g;
  }

  // Ściana wzdłuż Z na pozycji x. matNeg = strona -X, matPos = strona +X. gaps: [[z0, z1, wysokość]]
  function wallX(x, z0, z1, y0, y1, matNeg, matPos, gaps = [], o = {}) {
    const T = o.t || 0.3, edge = o.edge || matNeg;
    const ms = [matPos, matNeg, edge, edge, edge, edge];
    let cur = z0;
    for (const [g0, g1, gh] of [...gaps, [z1, z1, 0]]) {
      if (g0 > cur) box(x - T / 2, y0, cur, x + T / 2, y1, g0, ms, { tile: o.tile });
      if (gh > 0) box(x - T / 2, y0 + gh, g0, x + T / 2, y1, g1, ms, { tile: o.tile });
      cur = g1;
    }
  }
  // Ściana wzdłuż X na pozycji z. matNeg = strona -Z, matPos = strona +Z.
  function wallZ(z, x0, x1, y0, y1, matNeg, matPos, gaps = [], o = {}) {
    const T = o.t || 0.3, edge = o.edge || matNeg;
    const ms = [edge, edge, edge, edge, matPos, matNeg];
    let cur = x0;
    for (const [g0, g1, gh] of [...gaps, [x1, x1, 0]]) {
      if (g0 > cur) box(cur, y0, z - T / 2, g0, y1, z + T / 2, ms, { tile: o.tile });
      if (gh > 0) box(g0, y0 + gh, z - T / 2, g1, y1, z + T / 2, ms, { tile: o.tile });
      cur = g1;
    }
  }

  // Podłoga/strop z dziurami
  function slab(x0, z0, x1, z1, y0, y1, material, holes = [], o = {}) {
    splitAroundHoles(x0, z0, x1, z1, holes, (a, b, c, d) => box(a, y0, b, c, y1, d, material, o));
  }

  return { P, box, solid, flat, decal, wallX, wallZ, slab };
}
