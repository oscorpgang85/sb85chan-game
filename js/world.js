// Świat kolizji: wszystko co twarde to prostopadłościany (AABB).
// Gracz to "walec" o promieniu r i wysokości h, pozycja = stopy.
import * as THREE from 'three';

export const STEP = 0.35;      // jak wysoki stopień da się wejść bez skoku (na ziemi)
export const AIR_STEP = 0.1;   // to samo w powietrzu (mała "pomoc" przy krawędziach)
const CELL = 16;               // rozmiar komórki siatki przestrzennej (m)

export class World {
  constructor(scene) {
    this.scene = scene;
    this.boxes = [];          // {min, max} — kolizje gracza
    this.camBlockers = [];    // meshe, przez które kamera nie przenika
    this.interactables = [];  // {pos, radius, text}
    this.rooms = [];          // {name, min, max} — strefy z nazwami pomieszczeń
    this.ladders = [];        // {min, max, facing} — drabiny (facing = kierunek patrzenia na drabinę)
    this.dyn = [];            // prośba #127: ruchome pudełka (kry, windy) — zawsze w wynikach near(), poza siatką
    this.ramps = [];          // rampy (skatepark): pochyłe albo wklęsłe (quarter pipe) powierzchnie — patrz addRamp
    this.grid = null;         // siatka przestrzenna (komórki CELL × CELL m) — szybkie szukanie pudełek w pobliżu
    this.stamp = 0;
    this.found = [];
  }

  // Pudełka, które mogą nachodzić na kwadrat (x±r, z±r). Siatka buduje się sama po każdej zmianie.
  near(x, z, r) {
    if (!this.grid) {
      this.grid = new Map();
      for (const b of this.boxes) {
        for (let ix = Math.floor(b.min.x / CELL); ix <= Math.floor(b.max.x / CELL); ix++) {
          for (let iz = Math.floor(b.min.z / CELL); iz <= Math.floor(b.max.z / CELL); iz++) {
            const k = ix * 100003 + iz;
            let cell = this.grid.get(k);
            if (!cell) this.grid.set(k, cell = []);
            cell.push(b);
          }
        }
      }
    }
    const out = this.found;
    out.length = 0;
    const s = ++this.stamp;
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++) {
      for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
        const cell = this.grid.get(ix * 100003 + iz);
        if (!cell) continue;
        for (const b of cell) if (b._s !== s) { b._s = s; out.push(b); }
      }
    }
    for (const b of this.dyn) if (b._s !== s) { b._s = s; out.push(b); }
    return out;
  }

  // Promień kamery (prośba #79): odległość do najbliższej ściany/stropu z pudełek kolizji (Infinity = nic).
  // Pomija drobne słupki i niskie meble oraz pudełka, w których stoi cel kamery.
  rayDist(o, d, far) {
    let best = Infinity;
    for (const b of this.near(o.x + d.x * far / 2, o.z + d.z * far / 2, far / 2 + 0.5)) {
      const dx = b.max.x - b.min.x, dy = b.max.y - b.min.y, dz = b.max.z - b.min.z;
      if (Math.max(dx, dz) < 0.6) continue;
      if (dy < 1.3 && !(dy < 0.6 && dx > 1.5 && dz > 1.5) && b.min.y < o.y) continue;   // niskie meble nie; nadproża i belki nad głową tak (prośba #80)
      let t0 = 0, t1 = far, ok = true;
      for (const ax of ['x', 'y', 'z']) {
        if (Math.abs(d[ax]) < 1e-6) { if (o[ax] < b.min[ax] || o[ax] > b.max[ax]) { ok = false; break; } continue; }
        let ta = (b.min[ax] - o[ax]) / d[ax], tb = (b.max[ax] - o[ax]) / d[ax];
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 > 0 && t0 < best) best = t0;
    }
    return best;
  }

  addLadder(x0, y0, z0, x1, y1, z1, facing) {
    const l = {
      min: new THREE.Vector3(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)),
      max: new THREE.Vector3(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)),
      facing,
    };
    this.ladders.push(l);
    return l;
  }

  ladderAt(p) {
    for (const l of this.ladders) {
      if (p.x >= l.min.x && p.x <= l.max.x && p.z >= l.min.z && p.z <= l.max.z && p.y >= l.min.y - 0.05 && p.y <= l.max.y) return l;
    }
    return null;
  }

  // Rampa na prostokącie x0..x1 × z0..z1, od wysokości y0 w górę o h. dir = strona, w którą się wznosi
  // ('+x' | '-x' | '+z' | '-z'); shape 'linear' (pochylnia) albo 'quarter' (ćwiartka koła, pionowa u góry).
  addRamp(x0, z0, x1, z1, y0, h, dir, shape = 'linear') {
    const ax = dir === '+x' ? 1 : dir === '-x' ? -1 : 0, az = dir === '+z' ? 1 : dir === '-z' ? -1 : 0;
    const r = {
      min: new THREE.Vector3(Math.min(x0, x1), y0, Math.min(z0, z1)),
      max: new THREE.Vector3(Math.max(x0, x1), y0 + h, Math.max(z0, z1)),
      y0, h, dir, shape, ax, az,
      len: ax ? Math.abs(x1 - x0) : Math.abs(z1 - z0),
    };
    this.ramps.push(r);
    return r;
  }

  // u = 0 na dole rampy, 1 u góry
  rampU(r, x, z) {
    if (r.ax > 0) return (x - r.min.x) / r.len;
    if (r.ax < 0) return (r.max.x - x) / r.len;
    if (r.az > 0) return (z - r.min.z) / r.len;
    return (r.max.z - z) / r.len;
  }
  rampHeightU(r, u) {
    u = Math.max(0, Math.min(r.shape === 'quarter' ? 0.995 : 1, u));
    return r.y0 + r.h * (r.shape === 'quarter' ? 1 - Math.sqrt(1 - u * u) : u);
  }
  rampHeight(r, x, z) { return this.rampHeightU(r, this.rampU(r, x, z)); }
  // nachylenie dh/ds (wzdłuż kierunku wznoszenia)
  rampSlope(r, x, z) {
    const u = Math.max(0, Math.min(0.995, this.rampU(r, x, z)));
    return r.shape === 'quarter' ? r.h / r.len * u / Math.sqrt(1 - u * u) : r.h / r.len;
  }
  rampAt(x, z) {
    for (const r of this.ramps) if (x >= r.min.x && x <= r.max.x && z >= r.min.z && z <= r.max.z) return r;
    return null;
  }

  addBox(x0, y0, z0, x1, y1, z1) {
    const b = {
      min: new THREE.Vector3(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)),
      max: new THREE.Vector3(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)),
    };
    this.boxes.push(b);
    this.grid = null;
    return b;
  }

  // text = napis po wciśnięciu F; można potem ustawić .action = () => {...} zamiast napisu
  addInteract(x, y, z, radius, text) {
    const it = { pos: new THREE.Vector3(x, y, z), radius, text, action: null };
    this.interactables.push(it);
    return it;
  }

  addRoom(name, x0, y0, z0, x1, y1, z1) {
    this.rooms.push({ name, min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
  }

  roomAt(p) {
    for (const r of this.rooms) {
      if (p.x >= r.min.x && p.x <= r.max.x && p.y >= r.min.y && p.y <= r.max.y && p.z >= r.min.z && p.z <= r.max.z) return r.name;
    }
    return null;
  }

  // Wypycha gracza ze ścian w poziomie. Zwraca normalną ściany (do wall kicka) albo null.
  resolveHorizontal(pos, r, h, step) {
    let wallNormal = null;
    const cand = this.near(pos.x, pos.z, r + 1).slice();
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const b of cand) {
        if (b.max.y <= pos.y + step || b.min.y >= pos.y + h - 0.02) continue;
        const cx = Math.max(b.min.x, Math.min(pos.x, b.max.x));
        const cz = Math.max(b.min.z, Math.min(pos.z, b.max.z));
        let dx = pos.x - cx, dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          dx /= d; dz /= d;
          pos.x += dx * (r - d); pos.z += dz * (r - d);
        } else {
          // środek gracza w środku pudełka — wypchnij najkrótszą drogą
          const pen = [
            [pos.x - b.min.x + r, -1, 0], [b.max.x - pos.x + r, 1, 0],
            [pos.z - b.min.z + r, 0, -1], [b.max.z - pos.z + r, 0, 1],
          ].sort((a, c) => a[0] - c[0])[0];
          dx = pen[1]; dz = pen[2];
          pos.x += dx * pen[0]; pos.z += dz * pen[0];
        }
        wallNormal = new THREE.Vector2(dx, dz);
        moved = true;
      }
      if (!moved) break;
    }
    // rampy: za stromo, żeby wejść (powierzchnia wyżej niż stopień) → cofnij wzdłuż rampy
    for (const r of this.ramps) {
      if (pos.x < r.min.x || pos.x > r.max.x || pos.z < r.min.z || pos.z > r.max.z) continue;
      if (pos.y + h <= r.y0 || pos.y >= r.max.y) continue;
      const top = pos.y + step;
      if (this.rampHeight(r, pos.x, pos.z) <= top + 0.01) continue;
      const d = Math.max(0, Math.min(1, (top - r.y0) / r.h));
      const u = Math.max(0, (r.shape === 'quarter' ? Math.sqrt(1 - (1 - d) * (1 - d)) : d) - 0.01);
      if (r.ax > 0) pos.x = r.min.x + u * r.len;
      else if (r.ax < 0) pos.x = r.max.x - u * r.len;
      else if (r.az > 0) pos.z = r.min.z + u * r.len;
      else pos.z = r.max.z - u * r.len;
      wallNormal = new THREE.Vector2(-r.ax, -r.az);
    }
    return wallNormal;
  }

  // Najwyższa górna powierzchnia pod graczem, nie wyższa niż maxY.
  // Ostatnio znalezione pudełko zapisuje się w this.groundBox (np. do sprężystego łóżka).
  groundHeight(x, z, r, maxY) {
    let best = -Infinity;
    this.groundBox = null;
    this.groundRamp = null;
    for (const b of this.near(x, z, r)) {
      if (b.max.y > maxY || b.max.y <= best) continue;
      const cx = Math.max(b.min.x, Math.min(x, b.max.x));
      const cz = Math.max(b.min.z, Math.min(z, b.max.z));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) { best = b.max.y; this.groundBox = b; }
    }
    // powierzchnia rampy pod środkiem
    for (const rp of this.ramps) {
      if (x < rp.min.x || x > rp.max.x || z < rp.min.z || z > rp.max.z) continue;
      const hgt = this.rampHeight(rp, x, z);
      if (hgt <= maxY && hgt > best) { best = hgt; this.groundBox = null; this.groundRamp = rp; }
    }
    return best;
  }

  // Najniższy sufit nad głową (dolna krawędź pudełka powyżej minY). Pudełko zapisuje się w this.ceilBox.
  ceilingHeight(x, z, r, minY) {
    let best = Infinity;
    this.ceilBox = null;
    for (const b of this.near(x, z, r)) {
      if (b.min.y < minY || b.min.y >= best) continue;
      const cx = Math.max(b.min.x, Math.min(x, b.max.x));
      const cz = Math.max(b.min.z, Math.min(z, b.max.z));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) { best = b.min.y; this.ceilBox = b; }
    }
    return best;
  }

  removeBox(b) {
    const i = this.boxes.indexOf(b);
    if (i >= 0) this.boxes.splice(i, 1);
    this.grid = null;
  }
}
