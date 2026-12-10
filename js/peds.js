// Piesi w mieście: chodzą chodnikami dookoła kwartałów, czasem zawracają albo przystają,
// omijają gracza, a potrąceni przez pojazd przewracają się i po chwili wstają (bez krwi).
import * as THREE from 'three';
import { faceTex } from './students.js';
import { part, object } from './models.js';

const cache = new Map();
const once = (key, make) => cache.get(key) || (cache.set(key, make()), cache.get(key));


// Ludzie w mieście (prośba #71): low-poly NPC w stylu zdjęcia użytkownika (ludzie z Sonic Adventure — własne projekty):
// duże głowy z twarzami anime, błyszczące proste bryły. Typy: grubas w garniturze (łysina, wąsy, okulary, kapelusz),
// szczupły pan w garniturze (kaszkiet / słomkowy kapelusz), pani w sukience (długie włosy / bob, kapelusz),
// dziecko (duża głowa, czapka, marynarska bluzka, spodenki, trampki).
// Struktura jak dawniej: root → body (biodra na 0,9 m) → legs (biodra), arms (barki) — animuje Ped i port na Godota.
// lekkie podświetlenie (emissive) — w nocnym mieście kolory i twarze mają być widoczne jak na zdjęciu
const glowOf = (c) => new THREE.Color(c).multiplyScalar(0.35);
const shiny = (c) => once('pm' + c, () => new THREE.MeshPhongMaterial({ color: c, shininess: 40, specular: 0x333333, emissive: glowOf(c) }));
const PSKIN = ['#f6d8bc', '#f0cba8', '#e8b890', '#a8704a'];
const PSKIN_HEX = [0xf6d8bc, 0xf0cba8, 0xe8b890, 0xa8704a];
const SUITS = [0x1e2a6a, 0x5a3418, 0x0e3a2e, 0x2a2224, 0x3a4a8a, 0x6a6a72];
const TIES = ['#2a5ad8', '#1e6a2a', '#8a1420', '#d8a020'];
const DRESSES = [0xd8202a, 0xf07ab0, 0x2a4ad8, 0xf4f0e8, 0x8a3ab0, 0x2aa0b0];
const PHAIR = [0x2a1a10, 0x6a4420, 0xc89a40, 0x101010, 0x8a4a2a, 0x4a2a18];
const KIDTOPS = [[0x2a3ad8, 0xffffff], [0xd8202a, 0x2a3ad8], [0xc89a3a, 0xd8202a], [0xf4f4f4, 0x2a3ad8], [0x4a2a8a, 0x4a2a8a], [0xf8ecd0, 0xd8202a]];
const hex = (c) => '#' + c.toString(16).padStart(6, '0');


// kind: 'fat' | 'man' | 'lady' | 'kid' (bez = losowo); o.noHat = bez losowego nakrycia głowy (obsługa ma własne czapki)
// Prośba #73: części z Blendera (models.js, blender/modele/npc_czesci.py) — zaokrąglone tułowia z koszulą i krawatem
// jako bryłami, głowa anime (wąski podbródek) z teksturą twarzy anime (students.js: faceTex), fryzury, kapelusze.
export function makePerson(rnd, kind, o = {}) {
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const r = rnd();
  kind = kind || (r < 0.25 ? 'fat' : r < 0.45 ? 'man' : r < 0.75 ? 'lady' : 'kid');
  const fat = kind === 'fat', kid = kind === 'kid', lady = kind === 'lady';
  const skinI = Math.floor(rnd() * PSKIN.length);
  const skin = shiny(PSKIN_HEX[skinI]);
  const hairM = shiny(pick(PHAIR));
  const girl = lady || (kid && rnd() < 0.5);
  const root = new THREE.Group();
  const body = new THREE.Group();          // obrót przy przewróceniu (biodra na 0,9 m)
  body.position.y = 0.9;
  root.add(body);
  const P = (name, m, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(part(name), m);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  };
  // strój: cloth (marynarka / sukienka / bluzka), pants (nogi), akcenty (koszula, krawat, guziki, kokarda)
  let cloth, pants, tieC = null, accent = null, kidLight = false, kidSame = false;
  if (fat || kind === 'man') { const suit = pick(SUITS); cloth = shiny(suit); pants = cloth; tieC = shiny(parseInt(pick(TIES).slice(1), 16)); }
  else if (lady) { cloth = shiny(pick(DRESSES)); pants = skin; }
  else { const [top, acc] = pick(KIDTOPS); cloth = shiny(top); accent = shiny(acc); kidLight = top === 0xf4f4f4 || top === 0xf8ecd0; kidSame = top === acc; pants = shiny(girl ? top : pick([0xf4f4f4, 0x2a3ad8, 0xd8202a])); }
  const white = shiny(0xf4f4f4), gold = shiny(0xd8a030);
  // nogi z biodra
  const legs = [];
  const shoeM = shiny(kid ? (girl ? 0xe83a4a : 0x2a3ad8) : lady ? pick([0x3a1a14, 0xd8202a, 0xf4f0e8, 0x1a1a1a]) : 0x2a1a12);   // (jedna para)
  const lw = fat ? 1.4 : 1;
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set((fat ? 0.15 : 0.09) * s, 0, 0);
    // prośba #85: nogawki w garniturach, gołe nogi u pań i dzieci (szpilki / trampki ze skarpetką i białą podeszwą)
    P(lady || kid ? 'leg_bare' : 'leg', lady || kid ? skin : pants, hip, 0, 0, 0, lw, 1, lw);
    if (kid) { if (!girl) P('shorts', pants, hip); P('sock', white, hip); P('sole', white, hip); }
    P(kid ? 'shoe_kid' : lady ? 'shoe_heel' : 'shoe', shoeM, hip, 0, 0, 0, fat ? 1.3 : 1, 1, 1);
    body.add(hip); legs.push(hip);
  }
  // spódnica (podwójnie widoczna — otwarty stożek)
  if (lady || (kid && girl)) {
    const c = cloth.color.getHex();
    P(lady ? 'skirt_lady' : 'skirt_kid', once('sk' + c, () => new THREE.MeshPhongMaterial({ color: c, side: THREE.DoubleSide, shininess: 40, specular: 0x333333, emissive: glowOf(c) })), body);
  }
  // tułów z detalami
  let torso, top, shoulderX;
  // prośba #85: marynarki z klapami i kołnierzykiem, krawat z węzłem, kieszenie; sukienka z paskiem; marynarski kołnierz dziecka
  if (fat) { torso = P('torso_fat', cloth, body); P('shirt_v_fat', white, body); P('collar_fat', white, body); P('lapels_fat', cloth, body); P('tie_fat', tieC, body); P('buttons_fat', gold, body); top = 0.79; shoulderX = 0.37; }
  else if (kind === 'man') { torso = P('torso_slim', cloth, body); P('shirt_v', white, body); P('collar', white, body); P('lapels', cloth, body); P('tie', tieC, body); P('buttons', gold, body); P('pocket', cloth, body); top = 0.63; shoulderX = 0.25; }
  else if (lady) { torso = P('torso_lady', cloth, body); P('lady_v', skin, body); if (rnd() < 0.5) P('belt_lady', shiny(pick([0x1a1a1a, 0xd8a030, 0xf4f4f4])), body); top = 0.63; shoulderX = 0.2; }
  else { torso = P('torso_kid', cloth, body); P('kid_v', white, body); P('kid_collar', kidLight ? shiny(0x2a3ad8) : white, body); P('kid_bow', kidSame ? shiny(0xd8202a) : accent, body); top = 0.6; shoulderX = 0.24; }   // (kołnierz zawsze kontrastowy)
  P('neck', skin, body, 0, top, 0);
  // ręce: rękaw + dłoń
  const arms = [];
  const bareArms = lady && rnd() < 0.5;
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(shoulderX * s, top - 0.04, 0);
    P('arm', bareArms ? skin : cloth, sh, 0, 0, 0, lw, 1, lw);
    if (fat || kind === 'man') P('cuff', white, sh, 0, 0, 0, lw, 1, lw);
    P('hand', skin, sh, 0, 0, 0, fat ? 1.2 : 1, 1, fat ? 1.2 : 1);
    sh.rotation.z = (fat ? 0.16 : 0.06) * s;
    body.add(sh); arms.push(sh);
  }
  // głowa anime (większa jak na zdjęciu), fryzura, dodatki
  const head = new THREE.Group();
  head.position.y = top;
  head.scale.setScalar(kid ? 2.25 : fat ? 1.62 : 1.5);   // (prośba #85: duże głowy jak na zdjęciu)
  body.add(head);
  const bald = fat && rnd() < 0.7;
  let bangs = null;
  const glasses = (fat || kind === 'man') && rnd() < 0.35;
  const ftex = faceTex(PSKIN[skinI], pick(['#4a2a18', '#2a1a10', '#3a4a7a', '#6a3a1a', '#2a6a5a']), girl, false);
  P('head_face', once('pfaceM' + ftex.uuid, () => new THREE.MeshPhongMaterial({ map: ftex, shininess: 30, specular: 0x222222, emissive: 0x595959, emissiveMap: ftex })), head);
  P('head_back', bald ? skin : hairM, head);
  P('ears', skin, head);
  if (bald) { const grey = shiny(0xd8d8d8); P('bald_l', grey, head); P('bald_r', grey, head); }
  else {
    P('hair_cap', hairM, head); bangs = P('bangs', hairM, head);
    if (girl) {
      if (rnd() < 0.6) { P('hair_long', hairM, head, 0, kid ? 0.08 : 0, 0, 1, kid ? 0.7 : 1, 1); P('hair_lock_l', hairM, head); P('hair_lock_r', hairM, head); }
      else P('hair_bob', hairM, head);
    } else if (kid && rnd() < 0.5) P('hair_spiky', hairM, head);
  }
  if (fat && rnd() < 0.5) P('mustache', shiny(0xc8c8c8), head);
  if (glasses) { P('glasses', shiny(0x6a3a1a), head); const lens = shiny(0xdce8f0); P('glasses_lens', lens, head); P('glasses_lens_r', lens, head); }
  // nakrycia głowy: kapelusz / słomkowy z czerwoną wstążką (panowie), kapelusz z rondem (panie), czapka z daszkiem (dzieci)
  const hat = o.noHat ? 1 : rnd();
  if ((fat || kind === 'man') && hat < 0.45) {
    if (hat < 0.2) { const straw = shiny(0xe8dcb0); P('boater_crown', straw, head); P('boater_brim', straw, head); P('boater_band', shiny(0xc8202a), head); }
    else { const c = shiny(pick([0x1e2a6a, 0x3a2418, 0x2a4a3a])); P('fedora_crown', c, head); P('fedora_brim', c, head); P('fedora_band', shiny(0x1a1a1a), head); }
  } else if (lady && hat < 0.3) { const c = shiny(0xe8dcc0); P('sunhat_crown', c, head); P('sunhat_brim', once('sunbrim', () => new THREE.MeshPhongMaterial({ color: 0xe8dcc0, side: THREE.DoubleSide, emissive: glowOf(0xe8dcc0) })), head); }
  else if (kid && hat < 0.5) { const c = shiny(girl ? pick([0x3a2a8a, 0xe8dcc0]) : 0xd8202a); P('cap_crown', c, head); P('cap_visor', c, head); if (bangs) head.remove(bangs); }   // (grzywka przebijała daszek)
  root.scale.setScalar(kid ? 0.62 + rnd() * 0.08 : fat ? 0.98 + rnd() * 0.08 : 0.92 + rnd() * 0.12);
  return { root, body, legs, arms, torso, cloth, kind, head };
}

// TYMCZASOWO (prośba #86): ludzie z Sonic Adventure DX z ZIP-ów użytkownika (blender/modele/sadx_npc.py → sadx_npc.glb),
// tylko do podglądu na użytek prywatny — potem podmiana na własne modele. Te same części co makePerson
// (root → body na 0,9 m → legL/legR, armL/armR → elbowL/elbowR, head); wzrost w metrach. Brak pliku = null.
// prośba #87: wzrost i szerokość jak własne NPC (makePerson: pan ~1,93 m / 0,66 m, pani ~1,98 / 0,64, grubas ~2,27 / 1,1, dziecko ~1,58 / 0,5);
// bez „burgerowych” w mieście (manburgershop, WomanBurgershop = barmanka w kasynie)
const SA_KINDS = {
  man: [['man001', 1.93, 0.66], ['man002', 1.91, 0.66], ['man003', 1.93, 0.66], ['mantrainworker', 1.93, 0.66], ['man004', 1.95, 0.66]],
  lady: [['Woman001', 1.98, 0.64], ['Woman002', 1.96, 0.64], ['Woman003', 2.0, 0.64], ['Woman004', 1.96, 0.64]],
  fat: [['ManF002', 2.27, 1.1], ['ManF003', 2.3, 1.1], ['ManF004', 2.25, 1.1], ['ManF001', 2.27, 1.1]],
  kid: [['Boy001', 1.58, 0.5], ['Boy002', 1.6, 0.5], ['Boy003', 1.55, 0.5], ['Boy004', 1.58, 0.5], ['Girl001', 1.55, 0.5], ['Girl002', 1.58, 0.5], ['Girl003', 1.52, 0.5], ['Girl004', 1.56, 0.5]],
};
const SA_ALL = Object.values(SA_KINDS).flat().filter(([n]) => n !== 'man004' && n !== 'ManF001');   // (gangsterzy tylko w napadzie)
export const SA_SIZE = Object.fromEntries(Object.values(SA_KINDS).flat().map(([n, h, w]) => [n, [h, w]]));
SA_SIZE.WomanBurgershop = SA_SIZE.WomanBikini003 = [1.98, 0.64];
// człowiek danego typu (makePerson: 'man' | 'lady' | 'fat' | 'kid', bez = losowo) — TYMCZASOWO model z SADX, bez pliku makePerson
export function person(rnd, kind, o) {
  const list = kind ? SA_KINDS[kind] : SA_ALL;
  const [n, h, w] = list[Math.floor(rnd() * list.length) % list.length];
  return saPerson(n, h * (0.97 + rnd() * 0.06), w) || makePerson(rnd, kind, o);
}
const SA_PARTS = /^(body|legL|legR|armL|armR|elbowL|elbowR|head)\d*$/;
export function saPerson(name, height, width) {
  const root = object('sa_' + name);
  if (!root) return null;
  root.traverse((o) => {
    const m = o.name.match(SA_PARTS);
    if (m) o.name = m[1];
    else if (o.isMesh) o.name = 'sa_mesh';
    if (o.isMesh && !o.material.userData.sa) {   // świecą jak reszta nocnych ludzi (tekstura jako emissive)
      o.material.userData.sa = true;
      o.material.emissive.setRGB(0.35, 0.35, 0.35); o.material.emissiveMap = o.material.map;
      o.material.roughness = 0.75; o.material.metalness = 0;
    }
  });
  const g = (n) => root.getObjectByName(n);
  // wzrost i szerokość mierzone na modelu (prośba #87); poszerzenie w X/Z na każdej części osobno (bez ścinania przy ruchu kończyn)
  [height, width] = height ? [height, width] : (SA_SIZE[name] || [1.9, 0.64]);
  root.scale.setScalar(1); root.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  const fy = height / size.y, fw = width ? Math.max(1, width / (Math.max(size.x, size.z) * fy)) : 1;
  root.traverse((o) => {
    if (o === root) return;
    if (o.isMesh) { o.scale.x *= fw; o.scale.z *= fw; } else { o.position.x *= fw; o.position.z *= fw; }
  });
  root.scale.setScalar(fy);
  root.name = 'sa_' + name;
  return { root, body: g('body'), legs: [g('legL'), g('legR')], arms: [g('armL'), g('armR')], elbows: [g('elbowL'), g('elbowR')], head: g('head'), kind: name };
}
// dłoń w układzie łokcia (pistolet gangstera, e-papieros): najniższy punkt przedramienia z dłonią
export function saHandY(elbow) {
  const b = new THREE.Box3();
  elbow.updateWorldMatrix(true, true);
  const inv = elbow.matrixWorld.clone().invert();
  elbow.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv)); } });
  return b.isEmpty() ? -0.3 : b.min.y + 0.06;
}

class Ped {
  constructor(block, rnd, origin) {
    this.rnd = rnd;
    this.o = origin;
    const inset = 1.6;   // ścieżka na chodniku (dalej od krawężnika niż latarnie)
    this.rect = { x0: block.x0 + inset, x1: block.x1 - inset, z0: block.z0 + inset, z1: block.z1 - inset };
    const w = this.rect.x1 - this.rect.x0, d = this.rect.z1 - this.rect.z0;
    this.per = Math.max(1, 2 * (w + d));   // (za krótki chodnik dawał obwód 0 → NaN w pozycji)
    this.s = rnd() * this.per;
    this.dirSign = rnd() < 0.5 ? 1 : -1;
    this.speed = 1.1 + rnd() * 0.6;
    this.m = person(rnd);   // (prośby #86/#87: tymczasowo ludzie z SADX)
    this.pos = new THREE.Vector3();
    this.isPerson = true;
    this.phase = rnd() * 10;
    this.pause = 0;
    this.down = 0;          // > 0 = leży po potrąceniu
    this.fly = null;
    this.y = 0.15;
    this.place();
  }

  // punkt na obwodzie prostokąta (chodnik) dla parametru s
  pointAt(s) {
    const r = this.rect, w = r.x1 - r.x0, d = r.z1 - r.z0;
    s = ((s % this.per) + this.per) % this.per;
    if (s < w) return [r.x0 + s, r.z0];
    if (s < w + d) return [r.x1, r.z0 + (s - w)];
    if (s < 2 * w + d) return [r.x1 - (s - w - d), r.z1];
    return [r.x0, r.z1 - (s - 2 * w - d)];
  }

  place() {
    const [x, z] = this.pointAt(this.s);
    const [nx, nz] = this.pointAt(this.s + this.dirSign * 0.5);
    this.pos.set(x + this.o.x, this.y, z + this.o.y);
    this.m.root.position.copy(this.pos);
    this.m.root.rotation.y = Math.atan2(nx - x, nz - z);
  }

  // potrącenie: odlot z prędkością pojazdu, potem leży
  knock(vx, vz, power) {
    if (this.down > 0 || this.fly) return;
    this.fly = { vx: vx * 0.8, vz: vz * 0.8, vy: Math.min(7, 2 + power * 0.35), t: 0 };
  }

  update(dt, t, playerPos) {
    const m = this.m;
    if (this.fly) {
      const f = this.fly;
      f.t += dt; f.vy -= 18 * dt;
      this.pos.x += f.vx * dt; this.pos.z += f.vz * dt; this.y += f.vy * dt;
      m.body.rotation.x -= dt * 9;
      if (this.y <= 0.15 && f.t > 0.1) { this.y = 0.15; this.fly = null; this.down = this.dead ? Infinity : 3.5; m.body.rotation.x = -Math.PI / 2; m.body.position.y = 0.2; }
      m.root.position.set(this.pos.x, this.y, this.pos.z);
      return;
    }
    if (this.down > 0) {
      this.down -= dt;
      if (!this.dead) m.arms[0].rotation.z = Math.sin(t * 6) * 0.2;   // otrząsa się (zabity nożem leży na zawsze)
      if (this.down <= 0) {
        // wstaje i wraca na swój chodnik
        m.body.rotation.x = 0; m.body.position.y = 0.9;
        this.y = 0.15;
        this.place();
      }
      return;
    }
    // przystaje czasem, przepuszcza gracza
    const [ax, az] = this.pointAt(this.s + this.dirSign * 1.2);
    const blocked = Math.hypot(ax + this.o.x - playerPos.x, az + this.o.y - playerPos.z) < 1.0;
    if (this.pause > 0) this.pause -= dt;
    else if (this.rnd() < dt * 0.03) this.pause = 1 + this.rnd() * 3;
    else if (this.rnd() < dt * 0.01) this.dirSign *= -1;
    const moving = this.pause <= 0 && !blocked;
    if (moving) this.s += this.dirSign * this.speed * dt;
    this.place();
    this.phase += dt * (moving ? this.speed * 5.5 : 0);
    const k = moving ? 1 : 0;
    m.legs[0].rotation.x = Math.sin(this.phase) * 0.6 * k; m.legs[1].rotation.x = -Math.sin(this.phase) * 0.6 * k;
    m.arms[0].rotation.x = -Math.sin(this.phase) * 0.5 * k; m.arms[1].rotation.x = Math.sin(this.phase) * 0.5 * k;
    m.body.position.y = 0.9 + Math.abs(Math.cos(this.phase)) * 0.03 * k;
  }
}

export class Pedestrians {
  constructor(root, city, origin, count = 34) {
    let s = 99;
    this.rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const o = new THREE.Vector2(origin.x, origin.z);
    this.list = [];
    for (let i = 0; i < count; i++) {
      const block = city.blocks[i % city.blocks.length];
      const p = new Ped(block, this.rnd, o);
      root.add(p.m.root);
      this.list.push(p);
    }
  }

  update(dt, t, playerPos, vehicles) {
    for (const p of this.list) {
      // potrącenie przez jadący pojazd
      if (!p.fly && p.down <= 0) {
        for (const v of vehicles) {
          const sp = Math.hypot(v.vel.x, v.vel.y);
          if (sp < 3) continue;
          for (const [x, z] of v.circlePoints()) {
            if (Math.hypot(x - p.pos.x, z - p.pos.z) < v.spec.r + 0.3) { p.knock(v.vel.x, v.vel.y, sp); break; }
          }
          if (p.fly) break;
        }
      }
      p.update(dt, t, playerPos);
    }
  }
}
