// Uczniowie liceum Shujin (szkoła z Persona 5 Royal) w stylu NPC z Sonic Adventure (reference/npc_styl.webp):
// proste low-poly bryły, długie nogi, twarze anime narysowane na płaskiej teksturze, mundurki Shujin —
// czarna marynarka, biała koszula, czerwona kokarda/krawat, spódnica albo spodnie w czerwono-czarną kratę.
import * as THREE from 'three';
import { part } from './models.js';

const cache = new Map();
const once = (key, make) => cache.get(key) || (cache.set(key, make()), cache.get(key));
const lam = (c) => once('m' + c, () => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));

export function canvasTex(key, w, h, draw) {
  return once('t' + key, () => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter;
    return t;
  });
}

// czerwono-czarna krata (spódnice i spodnie Shujin)
const plaidTex = () => canvasTex('plaid', 32, 32, (g) => {
  g.fillStyle = '#9a1a1e'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = 'rgba(20,10,10,.75)'; g.fillRect(0, 10, 32, 6); g.fillRect(10, 0, 6, 32);
  g.fillStyle = 'rgba(20,10,10,.45)'; g.fillRect(0, 24, 32, 2); g.fillRect(24, 0, 2, 32);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 4, 32, 1); g.fillRect(4, 0, 1, 32);
});

// przód marynarki: czarna, biała koszula w dekolcie, czerwona kokarda (dziewczyny) albo krawat (chłopcy)
const blazerTex = (girl) => canvasTex('blazer' + girl, 32, 32, (g) => {
  g.fillStyle = '#16161c'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#f2f2f0';
  g.beginPath(); g.moveTo(9, 0); g.lineTo(23, 0); g.lineTo(16, 18); g.closePath(); g.fill();
  g.fillStyle = '#c8141c';
  if (girl) { g.beginPath(); g.moveTo(11, 3); g.lineTo(16, 6); g.lineTo(21, 3); g.lineTo(21, 9); g.lineTo(16, 6); g.lineTo(11, 9); g.closePath(); g.fill(); }
  else g.fillRect(15, 2, 3, 14);
  g.fillStyle = '#2a2a32'; g.fillRect(8, 0, 1, 20); g.fillRect(23, 0, 1, 20);
  g.fillStyle = '#c0a040'; for (const y of [20, 26]) g.fillRect(15, y, 2, 2);
});

// twarz anime (prośba #73: wyraźniej w stylu anime) — płaska tekstura na przodzie głowy 128×128: wielkie oczy
// z gradientem tęczówki, źrenicą i dwoma błyskami, gruba linia rzęs z „ogonkiem”, cienkie brwi, ledwie widoczny
// nosek, małe usta, rumieńce z kreskami (dziewczyny)
export function faceTex(skin, eye, girl, glasses) {
  return canvasTex(`anime${skin}${eye}${girl}${glasses}`, 128, 128, (g) => {
    g.fillStyle = skin; g.fillRect(0, 0, 128, 128);
    const rx = girl ? 14 : 12.5, ry = girl ? 19 : 15.5;
    for (const s of [-1, 1]) {
      const cx = 64 + s * 25, cy = 70;
      // białko
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
      // tęczówka z gradientem (ciemna u góry, jaśniejsza na dole)
      const gr = g.createLinearGradient(0, cy - ry, 0, cy + ry);
      gr.addColorStop(0, '#120a0a'); gr.addColorStop(0.35, eye); gr.addColorStop(1, '#ffffff');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(cx + s * 1, cy + 2, rx * 0.78, ry * 0.86, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = eye; g.globalAlpha = 0.55;
      g.beginPath(); g.ellipse(cx + s * 1, cy + 7, rx * 0.6, ry * 0.42, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      // źrenica i błyski
      g.fillStyle = '#0a0606'; g.beginPath(); g.ellipse(cx + s * 1, cy + 3, rx * 0.34, ry * 0.42, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(cx - s * 3 - 2, cy - 6, 4.2, 5.2, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx + s * 4, cy + 9, 2, 0, Math.PI * 2); g.fill();
      // gruba górna linia rzęs (łuk) z ogonkiem na zewnątrz, cienka dolna
      g.strokeStyle = '#140c0c'; g.lineCap = 'round';
      g.lineWidth = girl ? 5 : 4;
      g.beginPath(); g.ellipse(cx, cy + 2, rx + 1.5, ry + 1.5, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      g.beginPath(); g.moveTo(cx + s * (rx + 0.5), cy - ry * 0.55); g.lineTo(cx + s * (rx + (girl ? 7 : 4)), cy - ry * (girl ? 0.95 : 0.75)); g.stroke();
      g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(cx, cy, rx, ry + 1, 0, Math.PI * 0.25, Math.PI * 0.75); g.stroke();
      // brwi: cienkie łuki
      g.strokeStyle = '#3a2418'; g.lineWidth = girl ? 2 : 3;
      g.beginPath(); g.moveTo(cx - s * 11, cy - ry - 9); g.quadraticCurveTo(cx, cy - ry - 15, cx + s * 12, cy - ry - 8); g.stroke();
      if (glasses) {
        g.strokeStyle = '#303030'; g.lineWidth = 2.5;
        g.beginPath(); g.ellipse(cx, cy, rx + 6, ry + 4, 0, 0, Math.PI * 2); g.stroke();
      }
    }
    if (glasses) { g.fillStyle = '#303030'; g.fillRect(58, 66, 12, 2.5); }
    // nosek (mały cień), usta (mały uśmiech)
    g.strokeStyle = 'rgba(150,90,70,.7)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(64, 90); g.lineTo(62.5, 94); g.stroke();
    g.strokeStyle = girl ? '#c84a58' : '#8a4840'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(57, 104); g.quadraticCurveTo(64, 108, 71, 104); g.stroke();
    // rumieńce z kreskami
    if (girl) {
      g.fillStyle = 'rgba(255,110,130,.28)';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(64 + s * 30, 94, 11, 5, 0, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(230,80,100,.55)'; g.lineWidth = 1.4;
      for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(64 + s * 30 + k * 5 - 2, 97); g.lineTo(64 + s * 30 + k * 5 + 2, 91); g.stroke(); }
    }
  });
}

const HAIR = [0x1a1414, 0x2a1a12, 0x4a2c18, 0x6a4420, 0xb08a40, 0x101018];
const SKIN = ['#f2d4b8', '#eccaa8', '#f6dcc4', '#e2b894'];
const SKIN_HEX = [0xf2d4b8, 0xeccaa8, 0xf6dcc4, 0xe2b894];
const EYES = ['#4a2a18', '#2a1a10', '#3a4a7a', '#5a3a1a', '#2a3a2a'];

// opts: { girl, hair (indeks koloru), style (0..2), skin (0..3), eye (0..4), glasses, scale }
export function createStudent(opts) {
  const { girl, style = 0, glasses = false } = opts;
  const hairC = HAIR[opts.hair ?? 0], skinI = opts.skin ?? 0;
  const skinM = lam(SKIN_HEX[skinI]);
  const black = lam(0x16161c), shoe = lam(0x4a2a18), sock = lam(0x101014), white = lam(0xf2f2f0);
  const plaid = once('plaidM', () => new THREE.MeshLambertMaterial({ map: plaidTex() }));
  const hairM = lam(hairC);

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const H = girl ? 1 : 1.06;            // chłopcy trochę wyżsi
  const hipY = 0.8 * H;

  // nogi (grupa z biodra — huśtają się przy chodzeniu)
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(0.085 * s, hipY, 0);
    if (girl) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, hipY - 0.42, 6), skinM);
      thigh.position.y = -(hipY - 0.42) / 2; hip.add(thigh);
      const sockM = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.36, 6), sock);
      sockM.position.y = -(hipY - 0.42) - 0.18; hip.add(sockM);
    } else {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, hipY - 0.05, 6), plaid);
      leg.position.y = -(hipY - 0.05) / 2; hip.add(leg);
    }
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.25), shoe);
    sh.position.set(0, -hipY + 0.035, 0.04); hip.add(sh);
    body.add(hip); legs.push(hip);
  }

  // spódnica w kratę albo pasek spodni
  if (girl) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 0.3, 8, 1, true), new THREE.MeshLambertMaterial({ map: plaidTex(), side: THREE.DoubleSide }));
    skirt.position.y = hipY - 0.07; body.add(skirt);
  } else {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.19), plaid);
    belt.position.y = hipY + 0.02; body.add(belt);
  }

  // tułów: marynarka (przód z koszulą i kokardą/krawatem)
  const torsoH = 0.46 * H, torsoY = hipY + 0.05 + torsoH / 2;
  const front = once('blazerM' + girl, () => new THREE.MeshLambertMaterial({ map: blazerTex(girl) }));
  const torso = new THREE.Mesh(new THREE.BoxGeometry(girl ? 0.32 : 0.38, torsoH, 0.2), [black, black, black, black, front, black]);
  torso.position.y = torsoY; body.add(torso);
  const topY = torsoY + torsoH / 2;

  // ręce w rękawach marynarki z białym mankietem
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set((girl ? 0.2 : 0.235) * s, topY - 0.04, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.5 * H, 0.09), black);
    sleeve.position.y = -0.25 * H; sh.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.075), white);
    cuff.position.y = -0.5 * H - 0.01; sh.add(cuff);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.045), skinM);
    hand.position.y = -0.5 * H - 0.08; sh.add(hand);
    sh.rotation.z = 0.08 * s;
    body.add(sh); arms.push(sh);
  }

  // szyja i głowa (twarz na płaskiej teksturze z przodu)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.08, 6), skinM);
  neck.position.y = topY + 0.03; body.add(neck);
  const head = new THREE.Group();
  head.position.y = topY + 0.05;
  head.scale.setScalar(1.25);   // głowy większe, jak u NPC z obrazka
  body.add(head);
  const HR = { x: 0.125, y: 0.15, z: 0.13 };
  const faceGeo = once('faceGeo', () => {
    const geo = new THREE.SphereGeometry(1, 10, 8, 0, Math.PI);
    const p = geo.attributes.position, u = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + 1) / 2, (p.getY(i) + 1) / 2);
    return geo;
  });
  const ftex = faceTex(SKIN[skinI], EYES[opts.eye ?? 0], girl, glasses);
  // prośba #73: głowa anime z Blendera (models.js: head_face/head_back — wąski podbródek); bez pliku → dawna półkula
  const animeFace = part('head_face'), animeBack = part('head_back');
  const face = new THREE.Mesh(animeFace || faceGeo, once('faceM' + ftex.uuid, () => new THREE.MeshLambertMaterial({ map: ftex })));
  if (!animeFace) { face.scale.set(HR.x, HR.y, HR.z); face.position.y = 0.14; }
  head.add(face);
  const back = new THREE.Mesh(animeBack || once('backGeo', () => new THREE.SphereGeometry(1, 10, 8, Math.PI, Math.PI)), hairM);
  if (!animeBack) { back.scale.set(HR.x, HR.y, HR.z); back.position.y = 0.14; }
  head.add(back);

  // włosy: czapka na czubku + grzywka; dziewczyny: długie proste / bob / kucyk, chłopcy: krótkie / postrzępione
  const cap = new THREE.Mesh(once('capGeo', () => new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)), hairM);
  cap.scale.set(HR.x * 1.12, HR.y * 1.08, HR.z * 1.12); cap.position.y = 0.15; head.add(cap);
  const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.07, 0.05), hairM);
  bangs.position.set(0, 0.24, 0.11); bangs.rotation.x = -0.25; head.add(bangs);
  if (girl) {
    if (style === 0) {   // długie proste z grzywką (jak dziewczyna na środku obrazka)
      const longH = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.5, 0.1), hairM);
      longH.position.set(0, -0.02, -0.08); head.add(longH);
      for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.14), hairM); side.position.set(s * 0.13, 0.04, 0.02); head.add(side); }
    } else if (style === 1) {   // bob do brody
      const bob = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.26), hairM);
      bob.position.set(0, 0.1, -0.03); head.add(bob);
      for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.16), hairM); side.position.set(s * 0.135, 0.08, 0.04); head.add(side); }
    } else {   // kucyk
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, 0.36, 5), hairM);
      tail.position.set(0, 0.06, -0.17); tail.rotation.x = 0.35; head.add(tail);
      const tie = new THREE.Mesh(new THREE.SphereGeometry(0.03, 5, 4), lam(0xc8141c)); tie.position.set(0, 0.22, -0.15); head.add(tie);
    }
  } else if (style === 1) {   // postrzępione
    for (const [x, z, r] of [[-0.07, 0.04, 0.4], [0.06, 0.05, -0.4], [0, -0.06, 0], [-0.1, -0.05, 0.7], [0.1, -0.05, -0.7]]) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), hairM);
      sp.position.set(x, 0.3, z); sp.rotation.set(-z * 4, 0, r); head.add(sp);
    }
  }
  if (glasses) {
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 4, 10), lam(0x303030));
      ring.position.set(s * 0.047, 0.14, 0.13); head.add(ring);
    }
  }

  // ---------- animacja: stoi (lekko się buja), idzie (nogi i ręce na zmianę), rozmawia (gestykuluje) ----------
  let phase = Math.random() * 10;
  const seed = Math.random() * 10;
  function animate(dt, t, mode, speed = 1.2) {
    let lA = 0, rA = 0, lL = 0, rL = 0, bob = 0, headY = 0, headX = 0;
    if (mode === 'walk') {
      phase += dt * speed * 5.5;
      const s = Math.sin(phase);
      lL = s * 0.5; rL = -lL; lA = -s * 0.4; rA = -lA;
      bob = Math.abs(Math.cos(phase)) * 0.025;
    } else if (mode === 'talk') {
      rA = -0.5 - Math.max(0, Math.sin(t * 2.3 + seed)) * 0.6;
      headX = Math.sin(t * 1.7 + seed) * 0.08;
      headY = Math.sin(t * 0.6 + seed) * 0.15;
    } else {
      headY = Math.sin(t * 0.4 + seed) * 0.25;
      bob = Math.sin(t * 2 + seed) * 0.004;
    }
    legs[0].rotation.x = lL; legs[1].rotation.x = rL;
    arms[0].rotation.x = lA; arms[1].rotation.x = rA;
    head.rotation.set(headX, headY, 0);
    body.position.y = bob;
  }

  if (opts.scale) root.scale.setScalar(opts.scale);
  // nazwy części — port na Godota animuje je po nazwach (godot/scripts/npcs.gd)
  body.name = 'body'; head.name = 'head';
  legs[0].name = 'legL'; legs[1].name = 'legR'; arms[0].name = 'armL'; arms[1].name = 'armR';
  return { root, animate };
}
