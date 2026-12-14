// SALA KINOWA w Magic Beach Motel — wchodzi się drzwiami recepcji. Osobne miejsce na mapie (jak pokój 207):
// 400 m na północ od podwórka, więc z basenu jej nie widać. Schodkowa widownia (6 rzędów po 12 czerwonych
// foteli), scena z wielkim ekranem (YouTube — youtube.js), kurtyny, kinkiety, gwiazdki na suficie,
// podświetlane stopnie, okienko projektora ze snopem światła, napisy WYJŚCIE, wózek z popcornem.
//   lokalnie: x −8..8, z −11..11 (ekran na północy z = −11), wejście z tyłu (z = 11) na najwyższym podeście
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../textures.js?v=2612142000';
import { makeBuilder } from '../builder.js?v=2612142000';

export const CZ = -400;               // przesunięcie sali względem podwórka motelu
const W = 8, D = 11, H = 7.2;    // pół szerokości, pół głębokości, wysokość
const ROWS = 6, PER_ROW = 12, TIER = 0.3, ROW0 = -4.2, ROW_GAP = 1.35;
const SCREEN = { y: 3.9, w: 11.2, h: 6.3, z: -10.8 };
const BACK_Y = ROWS * TIER;      // wysokość tylnego podestu (wejście)
export const DOOR = { z0: -8.4, z1: -7.0, h: 2.3 };   // wyjście w lewej ścianie (x = −W), przy ekranie

export function buildCinema(root, world, origin) {
  const ox = origin.x, oz = origin.z + CZ;
  const G = new THREE.Group(); G.name = 'kino'; root.add(G);
  const B = makeBuilder(G, world, ox, oz);
  const L = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const glow = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
  const at = (m, x, y, z) => { m.position.set(x + ox, y, z + oz); G.add(m); return m; };

  // ---------- tekstury ----------
  const carpetTex = canvasTexture('kino-dywan', 32, 32, (g) => {
    g.fillStyle = '#5a0f1c'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#7a1a2a'; for (let i = 0; i < 32; i += 8) for (let j = 0; j < 32; j += 8) g.fillRect(i + ((j / 8) % 2) * 4, j, 4, 4);
    g.fillStyle = '#d8a83a'; for (let i = 0; i < 32; i += 16) for (let j = 0; j < 32; j += 16) { g.fillRect(i + 7, j + 6, 2, 4); g.fillRect(i + 6, j + 7, 4, 2); }
  });
  const velvetTex = canvasTexture('kino-welur', 16, 32, (g) => {
    const gr = g.createLinearGradient(0, 0, 16, 0);
    gr.addColorStop(0, '#4a0a14'); gr.addColorStop(0.5, '#8a1a28'); gr.addColorStop(1, '#4a0a14');
    g.fillStyle = gr; g.fillRect(0, 0, 16, 32);
  });
  const panelTex = canvasTexture('kino-panel', 32, 32, (g) => {
    g.fillStyle = '#2a0c14'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#3a1420'; for (let y = 0; y < 32; y += 4) g.fillRect(2, y + 1, 28, 2);   // pikowanie
    g.strokeStyle = '#c9a040'; g.lineWidth = 2; g.strokeRect(1, 1, 30, 30);
  });
  const starsTex = canvasTexture('kino-gwiazdy', 64, 64, (g) => {
    g.fillStyle = '#0a0c1e'; g.fillRect(0, 0, 64, 64);
    let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.3 ? '#fff4c0' : '#9ab0ff'; g.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1, 1); }
  });
  const sign = (key, text, w, h, fg, bg, font) => canvasTexture(key, w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 1);
  });
  const lin = (t) => { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; return t; };

  // ---------- materiały ----------
  const carpetM = L(0xffffff, { map: carpetTex });
  const wallM = L(0xffffff, { map: velvetTex });
  const panelM = L(0xffffff, { map: panelTex });
  const darkM = L(0x14080c), goldM = L(0xd8b04a, { emissive: 0x4a3008 }), blackM = L(0x050505);
  const seatM = L(0xb01828), seatDarkM = L(0x6a0c16), metalM = L(0x2a2a30);
  const curtainM = L(0xa01020, { emissive: 0x1a0204 });

  // ---------- podłoga, ściany, sufit ----------
  // grube ściany, sufit i podłoga (T): kamera opiera się o nie i nie zagląda na zewnątrz sali
  const T = 2;
  B.box(-W - T, -T, -D - T, W + T, 0, D + T, carpetM, { tile: 2 });
  // lewa ściana z prawdziwym wyjściem obok sceny (DOOR) — za nim korytarz do blokowiska (worlds/winter.js)
  B.box(-W - T, 0, -D - T, -W, H, DOOR.z0, wallM, { tile: 1.5 });
  B.box(-W - T, 0, DOOR.z1, -W, H, D + T, wallM, { tile: 1.5 });
  B.box(-W - T, DOOR.h, DOOR.z0, -W, H, DOOR.z1, wallM, { tile: 1.5 });
  B.box(W, 0, -D - T, W + T, H, D + T, wallM, { tile: 1.5 });
  B.box(-W, 0, -D - T, W, H, -D, darkM);
  B.wallZ(D + T / 2, -W, W, 0, H, wallM, wallM, [[-0.8, 0.8, BACK_Y + 2.3]], { t: T });   // tylna ściana z drzwiami (na wysokości podestu)
  B.box(-0.8, 0, D, 0.8, BACK_Y, D + T, wallM);   // pod progiem drzwi
  B.box(-0.8, BACK_Y, D + 0.03, 0.8, BACK_Y + 2.3, D + T, darkM);   // drzwi są tylko na ścianie — za nimi pełny mur
  B.box(-W - T, H, -D - T, W + T, H + T, D + T, L(0xffffff, { map: starsTex, emissive: 0xffffff, emissiveMap: starsTex }), { tile: 4 });

  // panele akustyczne w złotych ramkach i kinkiety na bocznych ścianach
  const sconceM = glow(0xffc070);
  for (const s of [-1, 1]) {
    for (let z = -8; z <= 8; z += 4) {
      if (!(s < 0 && z === -8)) B.box(s * (W - 0.12), 1.6, z - 1.3, s * W, 5.6, z + 1.3, panelM, { collide: false });   // (nad wyjściem bez panelu)
      const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.08, 0.32, 10, 1, true, s > 0 ? Math.PI : 0, Math.PI), sconceM);
      sc.material.side = THREE.DoubleSide;
      at(sc, s * (W - 0.02), 5.95, z + 2);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: lin(canvasTexture('kino-halo', 32, 32, (g) => {
        const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,190,110,.9)'); gr.addColorStop(1, 'rgba(255,190,110,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      })), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.set(1.4, 1.4, 1);
      at(halo, s * (W - 0.25), 5.95, z + 2);
    }
    if (s > 0) B.box(W - 0.08, 1.0, -D, W, 1.08, D, goldM, { collide: false });   // złota listwa
    else { B.box(-W, 1.0, -D, -W + 0.08, 1.08, DOOR.z0, goldM, { collide: false }); B.box(-W, 1.0, DOOR.z1, -W + 0.08, 1.08, D, goldM, { collide: false }); }
  }

  // ---------- scena, ekran, kurtyny ----------
  B.box(-W, 0, -D, W, 0.6, -9.2, L(0x1a0a10));
  B.box(-W, 0.55, -9.25, W, 0.62, -9.15, goldM, { collide: false });
  B.box(-SCREEN.w / 2 - 0.25, SCREEN.y - SCREEN.h / 2 - 0.25, -D, SCREEN.w / 2 + 0.25, SCREEN.y + SCREEN.h / 2 + 0.25, SCREEN.z - 0.02, blackM, { collide: false });
  // ekran: siatka, której youtube.js podmienia materiał (dziura w obrazie WebGL, pod nią iframe YouTube)
  const screen = at(new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), glow(0xffffff, { map: lin(canvasTexture('kino-ekran2', 256, 144, (g, w, h) => {
    g.fillStyle = '#0c0c14'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffef00'; g.strokeStyle = '#000'; g.lineWidth = 6; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 13px "Comic Sans MS", sans-serif'; g.lineWidth = 4;
    g.strokeText('Puść film przy pulpicie z tyłu sali', w / 2, h / 2); g.fillText('Puść film przy pulpicie z tyłu sali', w / 2, h / 2);
  })) })), 0, SCREEN.y, SCREEN.z);
  // kurtyny: fałdy z walców po bokach ekranu + lambrekin u góry
  const folds = [];
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const g = new THREE.CylinderGeometry(0.16, 0.2, H - 0.4, 8, 1);
    g.translate(s * (SCREEN.w / 2 + 0.35 + i * 0.27), (H - 0.4) / 2, -10.55 + (i % 2) * 0.08);
    folds.push(g);
  }
  for (let i = 0; i < 46; i++) {
    const g = new THREE.CylinderGeometry(0.13, 0.13, 0.9, 6, 1);
    g.translate(-W + 0.2 + i * ((W * 2 - 0.4) / 45), H - 0.45, -10.4 + (i % 2) * 0.06);
    folds.push(g);
  }
  at(new THREE.Mesh(mergeGeometries(folds), curtainM), 0, 0, 0);
  B.box(-W, H - 0.95, -10.35, W, H - 0.88, -10.25, goldM, { collide: false });   // złoty frędzel lambrekinu
  // napis nad sceną (pod lambrekinem nie ma miejsca — złoty szyld na ścianach obok ekranu)
  for (const s of [-1, 1]) {
    const t = lin(sign('kino-szyld', '★ KINO ★', 128, 32, '#ffd860', '#1a0408', 'bold 22px "Comic Sans MS", sans-serif'));
    B.decal(s * (W - 0.14), 6.4, -6.5, -s * Math.PI / 2, 2.2, 0.55, glow(0xffffff, { map: t }), { frame: 0xc9a040, frameT: 0.06 });
  }

  // ---------- widownia: stopnie z podświetlanymi krawędziami i fotele ----------
  const ledM = glow(0x40c8ff), aisleLedM = glow(0xffb040);
  for (let r = 1; r <= ROWS; r++) {
    const z0 = ROW0 + (r - 0.5) * ROW_GAP - 0.1;
    B.box(-W, (r - 1) * TIER, z0, W, r * TIER, D, carpetM, { tile: 2 });
    B.box(-W, r * TIER - 0.04, z0 - 0.015, W, r * TIER - 0.01, z0 + 0.02, ledM, { collide: false });   // niebieska linia na krawędzi stopnia
    for (const s of [-1, 1]) B.box(s * 5.6 - 0.06, (r - 1) * TIER + 0.05, z0 - 0.02, s * 5.6 + 0.06, (r - 1) * TIER + 0.1, z0 + 0.01, aisleLedM, { collide: false });   // lampki w przejściach
  }
  const seats = [];
  const velvet = [], dark = [], metal = [];
  const put = (arr, geo, x, y, z, rx = 0) => { if (rx) geo.rotateX(rx); geo.translate(x, y, z); arr.push(geo); };
  for (let r = 0; r < ROWS; r++) {
    const y = r * TIER, z = ROW0 + r * ROW_GAP;
    for (let i = 0; i < PER_ROW; i++) {
      const k = i - (PER_ROW - 1) / 2, x = k * 0.82 + Math.sign(k) * 0.1;   // przejście środkiem nie — tylko lekka przerwa w środku
      put(velvet, new THREE.BoxGeometry(0.6, 0.14, 0.52), x, y + 0.4, z + 0.02);                 // siedzisko
      put(velvet, new THREE.BoxGeometry(0.6, 0.78, 0.14), x, y + 0.82, z + 0.34, -0.14);          // oparcie
      put(dark, new THREE.BoxGeometry(0.62, 0.1, 0.16), x, y + 1.22, z + 0.4, -0.14);             // wałek na oparciu
      put(metal, new THREE.BoxGeometry(0.5, 0.33, 0.08), x, y + 0.17, z + 0.26);                  // nóżka / podstawa
      // podłokietnik z uchwytem na kubek (po lewej każdego fotela, ostatni też po prawej)
      for (const sx of i === PER_ROW - 1 ? [-0.41, 0.41] : [-0.41]) {
        put(dark, new THREE.BoxGeometry(0.08, 0.06, 0.58), x + sx, y + 0.66, z + 0.08);
        put(metal, new THREE.BoxGeometry(0.06, 0.6, 0.08), x + sx, y + 0.33, z + 0.3);
        put(metal, new THREE.CylinderGeometry(0.05, 0.04, 0.06, 8), x + sx, y + 0.7, z - 0.16);
      }
      seats.push({ kind: 'sit', pos: new THREE.Vector3(x + ox, y, z + 0.05 + oz), exit: new THREE.Vector3(x + ox, y, z - 0.62 + oz), facing: Math.PI });
    }
  }
  at(new THREE.Mesh(mergeGeometries(velvet), seatM), 0, 0, 0);
  at(new THREE.Mesh(mergeGeometries(dark), seatDarkM), 0, 0, 0);
  at(new THREE.Mesh(mergeGeometries(metal), metalM), 0, 0, 0);

  // ---------- tył sali: drzwi, WYJŚCIE, okienko projektora ze snopem światła, pulpit filmowy, popcorn ----------
  B.box(-0.8, BACK_Y, D - 0.02, 0.8, BACK_Y + 2.3, D + 0.02, L(0x3a1a12), { collide: false });
  for (const s of [-1, 1]) B.box(s * 0.08 - 0.04, BACK_Y + 1.05, D - 0.06, s * 0.08 + 0.04, BACK_Y + 1.25, D - 0.02, goldM, { collide: false });
  const exitT = lin(sign('kino-wyjscie', 'WYJŚCIE', 128, 40, '#eaffea', '#0a8a3a', 'bold 26px "Comic Sans MS", sans-serif'));
  B.decal(0, BACK_Y + 2.6, D - 0.04, Math.PI, 1.3, 0.4, glow(0xffffff, { map: exitT }));
  B.decal(W - 0.04, 1.5, -8.6, -Math.PI / 2, 0.9, 0.28, glow(0xffffff, { map: exitT }));
  B.decal(-W + 0.04, DOOR.h + 0.35, (DOOR.z0 + DOOR.z1) / 2, Math.PI / 2, 1.1, 0.34, glow(0xffffff, { map: exitT }));   // nad lewym wyjściem
  // futryna lewego wyjścia (drzwi otwarte na korytarz)
  for (const z of [DOOR.z0, DOOR.z1]) B.box(-W - 0.02, 0, z - 0.06, -W + 0.06, DOOR.h, z + 0.06, goldM, { collide: false });
  B.box(-W - 0.02, DOOR.h - 0.06, DOOR.z0, -W + 0.06, DOOR.h + 0.02, DOOR.z1, goldM, { collide: false });
  // okienko kabiny projekcyjnej nad drzwiami i snop światła na ekran
  B.box(-0.9, 5.3, D - 0.05, 0.9, 6.1, D - 0.02, glow(0xfff2c8), { collide: false });
  const beamLen = Math.hypot(D - SCREEN.z, 5.7 - SCREEN.y);
  const beamM = glow(0xbfd8ff, { transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beamGeo = new THREE.ConeGeometry(SCREEN.w * 0.5, beamLen, 4, 1, true).translate(0, -beamLen / 2, 0);   // wierzchołek w okienku
  const beam = at(new THREE.Mesh(beamGeo, beamM), 0, 5.7, D - 0.1);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, SCREEN.y - 5.7, SCREEN.z - D).normalize());
  // pulpit: na nim „tablet” — tu puszcza się film z YouTube
  const desk = new THREE.Group();
  desk.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.4), goldM).translateY(0.5));
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.42), blackM); tablet.position.y = 1.05; tablet.rotation.x = 0.5; desk.add(tablet);
  const tabScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.34), glow(0xffffff, { map: lin(sign('kino-yt', '▶ YouTube', 128, 84, '#ffffff', '#e01c24', 'bold 24px "Comic Sans MS", sans-serif')) }));
  tabScreen.position.set(0, 1.075, 0.01); tabScreen.rotation.x = 0.5 - Math.PI / 2; desk.add(tabScreen);
  desk.rotation.y = Math.PI;
  at(desk, 2.4, BACK_Y, 8.6);
  B.solid(2.15, BACK_Y, 8.4, 2.65, BACK_Y + 1.1, 8.8);
  // wózek z popcornem (szklana gablota z żółtymi kulkami)
  const pop = new THREE.Group();
  pop.add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 0.6), L(0xd8202a)).translateY(0.4));
  pop.add(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.7, 0.56), glow(0xfff0c0, { transparent: true, opacity: 0.25 })).translateY(1.15));
  const kernels = [];
  for (let i = 0; i < 70; i++) { const g = new THREE.IcosahedronGeometry(0.045, 0); g.translate((Math.random() - 0.5) * 0.85, 0.85 + Math.random() * 0.22, (Math.random() - 0.5) * 0.45); kernels.push(g); }
  pop.add(new THREE.Mesh(mergeGeometries(kernels), L(0xfff0a0, { emissive: 0x403010 })));
  pop.add(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.66), L(0xd8202a)).translateY(1.56));
  const popT = lin(sign('kino-popcorn', 'POPCORN', 128, 32, '#ffe040', '#b01020', 'bold 22px "Comic Sans MS", sans-serif'));
  const popSign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), glow(0xffffff, { map: popT })); popSign.position.set(0, 1.78, 0); pop.add(popSign);
  pop.rotation.y = Math.PI;
  at(pop, -3.2, BACK_Y, 9.6);
  B.solid(-3.7, BACK_Y, 9.3, -2.7, BACK_Y + 1.6, 9.9);

  // ---------- światło ----------
  const warm = new THREE.PointLight(0xffb070, 10, 22, 1.4); at(warm, 0, 6.2, 4);
  const front = new THREE.PointLight(0xffc090, 6, 14, 1.4); at(front, 0, 5.5, -6);
  const screenLight = new THREE.PointLight(0x9ab8ff, 0, 18, 1.2); at(screenLight, 0, SCREEN.y, -8.5);

  const P = (x, y, z) => new THREE.Vector3(x + ox, y, z + oz);
  const exitIt = world.addInteract(ox, BACK_Y + 0.5, D - 0.8 + oz, 1.2, ''); exitIt.prompt = '[E] Wyjdź z kina';
  const deskIt = world.addInteract(2.4 + ox, BACK_Y + 0.5, 8.0 + oz, 1.1, ''); deskIt.prompt = '[E] Puść film z YouTube';
  const popIt = world.addInteract(-3.2 + ox, BACK_Y + 0.5, 8.9 + oz, 1.1, ''); popIt.prompt = '[E] Weź popcorn';
  world.addRoom('Kino', -W + ox, -1, -D + oz, W + ox, H + 1, D + oz);
  return {
    seats, exitIt, deskIt, popIt, screen, screenLight, beam,
    screenSize: { w: SCREEN.w, h: SCREEN.h },
    entry: P(0, BACK_Y, D - 4.6),   // kawałek od tylnej ściany: kamera (4,5 m za postacią) mieści się w sali
    inside: (p) => Math.abs(p.x - ox) < W + 1 && Math.abs(p.z - oz) < D + 1 && p.y > -2 && p.y < H + 2,
    update(t, playing) { screenLight.intensity = playing ? 5 + Math.sin(t * 7) * 0.8 + Math.sin(t * 2.3) * 0.6 : 0; },
  };
}
