// ZIMA: lewe wyjście z kina (cinema.js, DOOR) → korytarz jak backrooms (żółta tapeta, brzęczące świetlówki, wilgotna
// wykładzina, ślepe odnogi) → drzwi na zewnątrz → nocne blokowisko z wielkiej płyty (jak z Polski / Rosji): bloki z
// setkami okien, klatki schodowe świecące na niebiesko, zaspy, zaśnieżone auta, latarnie sodowe, brzozy, lodowisko.
// Śnieżki (lepienie, rzut, rozbryzg) — snow.js; jazda na łyżwach — main.js (player.ice na lodzie).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../textures.js?v=2612131600';
import { makeBuilder } from '../builder.js?v=2612131600';
import { CZ, DOOR } from './cinema.js?v=2612131600';

const S = 2.6, HC = 2.9;     // korytarz: bok kratki, wysokość sufitu
const EZ = -1000;            // blokowisko: przesunięcie względem podwórka motelu (daleko — osobne niebo i mgła)
const RINK = { x0: -13, x1: 13, z0: -4, z1: 10 };   // lodowisko (lokalnie, blokowisko)

// ziarno losowania — wszyscy gracze widzą te same okna i zaspy
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export function buildWinter(root, world, origin) {
  const L = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const glow = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
  const lin = (t) => { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; return t; };
  const halo = (color, key) => lin(canvasTexture(key, 32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  }));
  const sprite = (tex, s) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(s, s, 1); return sp; };

  // ================= KORYTARZ (współrzędne jak w kinie: x na zachód od lewej ściany sali, x < −10) =================
  const cx0 = origin.x, cz0 = origin.z + CZ;
  const CG = new THREE.Group(); CG.name = 'korytarz'; root.add(CG);
  const C = makeBuilder(CG, world, cx0, cz0);
  const wallTex = canvasTexture('br-tapeta', 32, 32, (g) => {
    g.fillStyle = '#c9b45c'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#b8a24c'; for (let x = 0; x < 32; x += 8) g.fillRect(x, 0, 3, 32);               // pionowe pasy
    g.fillStyle = '#d6c46c'; for (let y = 2; y < 32; y += 8) for (let x = 4; x < 32; x += 8) g.fillRect(x, y, 2, 2);   // drobny wzorek
  });
  const stainTex = canvasTexture('br-tapeta-plama', 32, 32, (g) => {
    g.drawImage(wallTex.image, 0, 0);
    const gr = g.createRadialGradient(16, 26, 1, 16, 26, 16); gr.addColorStop(0, 'rgba(90,70,20,.55)'); gr.addColorStop(1, 'rgba(90,70,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  });
  const carpetTex = canvasTexture('br-wykladzina', 32, 32, (g) => {
    g.fillStyle = '#8a7a3e'; g.fillRect(0, 0, 32, 32);
    const r = rng(7); for (let i = 0; i < 140; i++) { g.fillStyle = r() < 0.5 ? '#7c6c34' : '#96864a'; g.fillRect(r() * 32 | 0, r() * 32 | 0, 1, 1); }
    g.fillStyle = 'rgba(60,50,20,.35)'; g.fillRect(6, 10, 9, 6);   // wilgotna plama
  });
  const ceilTex = canvasTexture('br-sufit', 32, 32, (g) => {
    g.fillStyle = '#d8d2b0'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#a8a088'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32);
    const r = rng(3); for (let i = 0; i < 40; i++) { g.fillStyle = '#c4bc98'; g.fillRect(r() * 32 | 0, r() * 32 | 0, 1, 1); }
  });
  // jaskrawe, płaskie światło świetlówek: lekka poświata na wszystkim
  const lit = (map, e) => L(0xffffff, { map, emissive: e, emissiveMap: map, emissiveIntensity: 1 });
  const wallM = lit(wallTex, 0x6a5c30), stainM = lit(stainTex, 0x6a5c30);
  const carpetM = lit(carpetTex, 0x3a3018), ceilM = lit(ceilTex, 0x8a8470);
  const tubeM = glow(0xfff8d8), tubeOffM = glow(0x6a6650);

  // kratki korytarza (i na zachód, j na południe); kratka (0,0) przylega do drzwi kina
  const cells = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1], [2, 2], [4, -1], [4, -2], [4, -3], [5, -3], [6, -3], [7, -3],
    [5, -2], [6, -2], [5, -1], [7, -2], [7, -1], [7, 0], [7, 1], [7, 2], [6, 1], [8, 2], [9, 2], [10, 2], [11, 2], [9, 1], [9, 0], [10, 3]];
  const has = new Set(cells.map(([i, j]) => i + ',' + j));
  const doorZ = (DOOR.z0 + DOOR.z1) / 2;
  const cc = (i, j) => [-10 - S / 2 - i * S, doorZ + j * S];   // środek kratki (lokalnie, kino)
  const END = [11, 2];
  const tubes = [];
  cells.forEach(([i, j], n) => {
    const [x, z] = cc(i, j), h = S / 2;
    C.box(x - h, -0.3, z - h, x + h, 0, z + h, carpetM, { tile: 2 });
    C.box(x - h, HC, z - h, x + h, HC + 0.3, z + h, ceilM, { tile: 1.3 });
    if (n % 2 === 0) {   // świetlówka co drugą kratkę
      const m = C.box(x - 0.3, HC - 0.04, z - 0.9, x + 0.3, HC, z + 0.9, tubeM, { collide: false });
      tubes.push(m);
    }
    const T = 0.3, mat = (n * 7) % 5 === 0 ? stainM : wallM;
    // ściany tam, gdzie nie ma sąsiada (przy kinie ściana sali; na końcu — drzwi na zewnątrz)
    if (!has.has(i - 1 + ',' + j) && !(i === 0 && j === 0)) C.box(x + h, 0, z - h - T, x + h + T, HC, z + h + T, mat, { tile: 1.2 });
    if (!has.has(i + 1 + ',' + j)) C.box(x - h - T, 0, z - h - T, x - h, HC, z + h + T, mat, { tile: 1.2 });
    if (!has.has(i + ',' + (j - 1))) C.box(x - h - T, 0, z - h - T, x + h + T, HC, z - h, mat, { tile: 1.2 });
    if (!has.has(i + ',' + (j + 1))) C.box(x - h - T, 0, z + h, x + h + T, HC, z + h + T, mat, { tile: 1.2 });
  });
  // drzwi na końcu (zachodnia ściana ostatniej kratki): metalowe, z zielonym WYJŚCIE i prześwitem zimnego światła
  const [ex, ez] = cc(...END);
  const exitTex = lin(canvasTexture('br-wyjscie', 128, 40, (g, w, h) => { g.fillStyle = '#0a8a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#eaffea'; g.font = 'bold 26px "Comic Sans MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WYJŚCIE', w / 2, h / 2 + 1); }));
  C.box(ex - S / 2 + 0.02, 0, ez - 0.6, ex - S / 2 + 0.08, 2.2, ez + 0.6, L(0x5a6470), { collide: false });
  C.box(ex - S / 2 + 0.06, 1.0, ez + 0.35, ex - S / 2 + 0.14, 1.08, ez + 0.5, L(0xc0c4c8), { collide: false });   // klamka
  C.box(ex - S / 2 + 0.02, 0, ez - 0.62, ex - S / 2 + 0.09, 0.04, ez + 0.62, glow(0x9ad0ff), { collide: false });   // światło spod drzwi
  C.decal(ex - S / 2 + 0.05, 2.45, ez, Math.PI / 2, 0.9, 0.28, glow(0xffffff, { map: exitTex }));
  // strzałki na ścianach (żeby trafić w labiryncie)
  const arrowTex = lin(canvasTexture('br-strzalka', 64, 32, (g, w, h) => { g.fillStyle = '#c9b45c'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a6a3a'; g.beginPath(); g.moveTo(8, 12); g.lineTo(40, 12); g.lineTo(40, 4); g.lineTo(58, 16); g.lineTo(40, 28); g.lineTo(40, 20); g.lineTo(8, 20); g.fill(); }));
  const [ax, az] = cc(4, 0); C.decal(ax, 1.6, az - S / 2 + 0.01, 0, 0.6, 0.3, L(0xffffff, { map: arrowTex }));
  world.addRoom('Korytarz', cx0 - 10 - S * 12, -1, cz0 + doorZ - S * 4.5, cx0 - 9.5, HC + 1, cz0 + doorZ + S * 3.5);
  const corrLight = new THREE.PointLight(0xfff0b0, 6, 16, 1.5); corrLight.position.set(cx0 + cc(4, -1)[0], 2.5, cz0 + cc(4, -1)[1]); CG.add(corrLight);
  const corrExitIt = world.addInteract(cx0 + ex - 0.6, 0.5, cz0 + ez, 1.3, ''); corrExitIt.prompt = '[E] Wyjdź na zewnątrz';
  const corrEnd = new THREE.Vector3(cx0 + ex + 0.4, 0, cz0 + ez);   // tu wracasz z blokowiska (twarzą na wschód)

  // ================= BLOKOWISKO (lokalnie: x wschód, z południe; środek = lodowisko) =================
  const ox = origin.x, oz = origin.z + EZ;
  const G = new THREE.Group(); G.name = 'blokowisko'; root.add(G);
  const B = makeBuilder(G, world, ox, oz);
  const at = (m, x, y, z) => { m.position.set(x + ox, y, z + oz); G.add(m); return m; };
  const R = rng(1971);

  const snowTex = canvasTexture('zima-snieg', 64, 64, (g) => {
    g.fillStyle = '#dfe8f4'; g.fillRect(0, 0, 64, 64);
    const r = rng(11);
    for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.6 ? '#cfd9ea' : '#f4f8ff'; g.fillRect(r() * 64 | 0, r() * 64 | 0, 2, 1); }
    for (let i = 0; i < 18; i++) { g.fillStyle = '#ffffff'; g.fillRect(r() * 64 | 0, r() * 64 | 0, 1, 1); }   // iskierki
  });
  const snowM = L(0xffffff, { map: snowTex });
  const driftM = L(0xf2f6ff, { emissive: 0x1a2030 });
  const slushTex = canvasTexture('zima-chodnik', 32, 32, (g) => {
    g.fillStyle = '#6a6c74'; g.fillRect(0, 0, 32, 32);
    const r = rng(5); for (let i = 0; i < 90; i++) { g.fillStyle = r() < 0.5 ? '#c8d0dc' : '#585a62'; g.fillRect(r() * 32 | 0, r() * 32 | 0, 2 + (r() * 3 | 0), 1); }
  });
  const slushM = L(0xffffff, { map: slushTex });

  // ziemia, ścieżki, parking
  B.box(-80, -0.5, -80, 80, 0, 80, snowM, { tile: 4 });
  B.flat(-2, -26, 2, -4, 0.012, slushM, 2);           // od klatki do lodowiska
  B.flat(-40, 14, 40, 18, 0.012, slushM, 2);          // uliczka wzdłuż lodowiska
  B.flat(16, -26, 30, 14, 0.012, slushM, 2);          // parking
  for (let x = 17; x < 30; x += 2.6) B.flat(x, -24, x + 0.08, -18, 0.016, glow(0xd8dde6), 1);   // linie miejsc (spod śniegu)

  // ---------- bloki z wielkiej płyty ----------
  // fasada: siatka okien (świecą: żółte, pomarańczowe, czasem niebieskie od telewizora; część ciemna), pasy balkonów,
  // pionowe klatki schodowe ze szkła luksferowego świecące turkusowo — jak na zdjęciu
  function facade(key, cols, floors, stairs) {
    const cw = 12, fh = 12, w = cols * cw, h = floors * fh;
    const lit = [];
    const r = rng(key.length * 97 + cols * 13 + floors);
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      const v = r();
      lit.push(stairs.includes(c) ? 'S' : v < 0.34 ? '' : v < 0.72 ? '#ffd27a' : v < 0.86 ? '#ffb050' : v < 0.93 ? '#9ec2ff' : v < 0.97 ? '#c8f0a0' : '#ff9a9a');
    }
    const map = canvasTexture(key, w, h, (g) => {
      g.fillStyle = '#4c4640'; g.fillRect(0, 0, w, h);
      for (let f = 0; f < floors; f++) {
        g.fillStyle = '#5a534c'; g.fillRect(0, f * fh + fh - 3, w, 3);          // pas balkonów / płyt
        g.fillStyle = '#3e3934'; g.fillRect(0, f * fh, w, 1);                    // fuga
        for (let c = 0; c < cols; c++) {
          const L0 = lit[f * cols + c], x = c * cw;
          if (L0 === 'S') { g.fillStyle = '#6fe0ff'; g.fillRect(x + 2, f * fh, cw - 4, fh); g.fillStyle = '#3aa8d0'; g.fillRect(x + 2, f * fh + 5, cw - 4, 1); continue; }
          g.fillStyle = L0 || '#1c1a22'; g.fillRect(x + 3, f * fh + 2, 6, 6);
          if (L0) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 5, f * fh + 2, 1, 6); }   // ramka okna / firanka
        }
      }
      g.fillStyle = '#ffe0a0'; g.fillRect(w / 2 - 6, h - 9, 12, 9);   // oświetlone wejście na dole
    });
    const em = canvasTexture(key + '-em', w, h, (g) => {
      g.fillStyle = '#221c18'; g.fillRect(0, 0, w, h);   // beton lekko podświetlony przez miasto (nie czarna dziura)
      for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
        const L0 = lit[f * cols + c], x = c * cw;
        if (L0 === 'S') { g.fillStyle = '#4ab8e0'; g.fillRect(x + 2, f * fh, cw - 4, fh); }
        else if (L0) { g.fillStyle = L0; g.fillRect(x + 3, f * fh + 2, 6, 6); }
      }
      g.fillStyle = '#ffd890'; g.fillRect(w / 2 - 6, h - 9, 12, 9);
    });
    return new THREE.MeshLambertMaterial({ map: lin(map), emissive: 0xffffff, emissiveMap: lin(em), emissiveIntensity: 1 });
  }
  const roofM = L(0x2a2a30), roofSnowM = L(0xe8eef8);
  // blok: prostokąt x0..x1 × z0..z1, piętra 2,8 m; fasady na wszystkich bokach
  function block(name, x0, z0, x1, z1, floors, stairsLong) {
    const w = x1 - x0, d = z1 - z0, h = floors * 2.8;
    const longX = w >= d, colsL = Math.round((longX ? w : d) / 2.6), colsS = Math.round((longX ? d : w) / 2.6);
    const fL = facade(name + '-L', colsL, floors, stairsLong.map(f => Math.round(f * colsL))), fS = facade(name + '-S', colsS, floors, []);
    const mats = longX ? [fS, fS, roofM, roofM, fL, fL] : [fL, fL, roofM, roofM, fS, fS];
    at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats), (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    world.addBox(x0 + ox, 0, z0 + oz, x1 + ox, h, z1 + oz);
    at(new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.25, d + 0.2), roofSnowM), (x0 + x1) / 2, h + 0.12, (z0 + z1) / 2);   // śnieg na dachu
    // nadbudówka maszynowni windy na dachu
    at(new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, 3), roofM), (x0 + x1) / 2, h + 1.1, (z0 + z1) / 2);
    return h;
  }
  block('blok-a', -30, -40, 30, -28, 14, [0.25, 0.75]);   // długi blok za plecami (wejście na środku = spawn)
  block('blok-b', 34, -36, 46, 6, 16, [0.5]);                      // wysoki po prawej, wzdłuż parkingu
  block('blok-c', -64, -18, -52, 34, 12, [0.3, 0.7]);              // po lewej
  block('blok-d', -30, 40, 40, 52, 11, [0.2, 0.5, 0.8]);           // daleko z przodu, za uliczką
  // daszek i drzwi klatki (tu się pojawiasz)
  B.box(-2.4, 2.6, -28, 2.4, 2.8, -26.2, L(0x3a3a40));
  for (const s of [-1, 1]) B.box(s * 2.2 - 0.08, 0, -26.4, s * 2.2 + 0.08, 2.6, -26.2, L(0x3a3a40));
  B.box(-1, 0, -28.02, 1, 2.3, -27.96, glow(0xffe2a8), { collide: false });   // światło z klatki
  const doorLamp = new THREE.PointLight(0xffd090, 5, 9, 1.4); at(doorLamp, 0, 2.4, -26.8);
  const nrTex = lin(canvasTexture('zima-nr', 64, 32, (g, w, h) => { g.fillStyle = '#1a3a8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 20px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('12A', w / 2, h / 2 + 1); }));
  B.decal(0, 3.2, -27.95, 0, 0.7, 0.35, glow(0xffffff, { map: nrTex }));
  const homeIt = world.addInteract(ox, 0.5, -27.2 + oz, 1.3, ''); homeIt.prompt = '[E] Wróć do korytarza';
  const spawn = new THREE.Vector3(ox, 0, -22 + oz);

  // ---------- lodowisko: tafla z liniami, bandy z dwoma wejściami, maszty z naświetlaczami ----------
  const iceTex = lin(canvasTexture('zima-lod', 256, 140, (g, w, h) => {
    g.fillStyle = '#bfe4f6'; g.fillRect(0, 0, w, h);
    const r = rng(23);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1;
    for (let i = 0; i < 70; i++) { g.beginPath(); const x = r() * w, y = r() * h, a = r() * 6.28, l = 10 + r() * 40; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 + 6, y + Math.sin(a) * l / 2, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }   // rysy po łyżwach
    g.fillStyle = 'rgba(200,30,40,.7)'; g.fillRect(w / 2 - 2, 0, 4, h);              // czerwona linia środkowa
    g.fillStyle = 'rgba(30,70,200,.6)'; g.fillRect(w * 0.3, 0, 3, h); g.fillRect(w * 0.7 - 3, 0, 3, h);
    g.strokeStyle = 'rgba(200,30,40,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h / 2, 22, 0, 6.28); g.stroke();
  }));
  const iceM = new THREE.MeshLambertMaterial({ map: iceTex, emissive: 0x2a4a60 });
  // tafla: jedna tekstura na całe lodowisko (linie boiska), bok tafli zwykły jasny lód
  B.box(RINK.x0, 0, RINK.z0, RINK.x1, 0.06, RINK.z1, L(0xa8d4ec), { cam: false });
  at(new THREE.Mesh(new THREE.PlaneGeometry(RINK.x1 - RINK.x0, RINK.z1 - RINK.z0).rotateX(-Math.PI / 2), iceM), (RINK.x0 + RINK.x1) / 2, 0.062, (RINK.z0 + RINK.z1) / 2);
  const boardM = L(0xf4f6fa), boardStripe = L(0x2050c0), capM = L(0xd02030);
  const gaps = [[-1.2, 1.2]];   // wejścia na lód na środku długich boków
  const boardRun = (x0, z0, x1, z1) => {
    B.box(x0, 0, z0, x1, 1.05, z1, boardM);
    B.box(x0 - 0.01, 0.15, z0 - 0.01, x1 + 0.01, 0.3, z1 + 0.01, boardStripe, { collide: false });
    B.box(x0 - 0.02, 1.05, z0 - 0.02, x1 + 0.02, 1.12, z1 + 0.02, capM, { collide: false });
  };
  for (const z of [RINK.z0 - 0.15, RINK.z1]) { boardRun(RINK.x0 - 0.15, z, gaps[0][0], z + 0.15); boardRun(gaps[0][1], z, RINK.x1 + 0.15, z + 0.15); }
  for (const x of [RINK.x0 - 0.15, RINK.x1]) boardRun(x, RINK.z0, x + 0.15, RINK.z1);
  const rinkTex = lin(canvasTexture('zima-lodowisko', 256, 48, (g, w, h) => { g.fillStyle = '#1a3a8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = 'bold 30px "Comic Sans MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('❄ LODOWISKO ❄', w / 2, h / 2 + 2); }));
  B.decal(-6, 0.62, RINK.z0 - 0.17, Math.PI, 3.2, 0.6, L(0xffffff, { map: rinkTex, emissive: 0x202020 }));
  B.decal(6, 0.62, RINK.z1 + 0.17, 0, 3.2, 0.6, L(0xffffff, { map: rinkTex, emissive: 0x202020 }));
  const poleM = L(0x40444c), floodM = glow(0xf4fbff), floodHalo = halo('rgba(230,245,255,.95)', 'zima-halo-bialy');
  for (const [x, z] of [[RINK.x0 - 1.2, RINK.z0 - 1.2], [RINK.x1 + 1.2, RINK.z0 - 1.2], [RINK.x0 - 1.2, RINK.z1 + 1.2], [RINK.x1 + 1.2, RINK.z1 + 1.2]]) {
    B.box(x - 0.12, 0, z - 0.12, x + 0.12, 8, z + 0.12, poleM);
    const head = at(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 0.3), floodM), x, 8.1, z);
    head.lookAt(ox, 0, oz + (RINK.z0 + RINK.z1) / 2);
    at(sprite(floodHalo, 4), x, 8.1, z);
  }
  const rinkL = new THREE.PointLight(0xe8f4ff, 30, 34, 1.1); at(rinkL, 0, 8, 3);   // (mało świateł — każde kosztuje w całej grze)
  // ławka przy lodowisku (do zmiany butów na łyżwy)
  const bench = (x, z, rot) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 0.08, 0.45), L(0x7a4a2a)).translateY(0.45));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 0.45, 0.06), L(0x7a4a2a)).translateY(0.75).translateZ(-0.22));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.1, 0.48), roofSnowM).translateY(0.53));   // śnieg na siedzisku
    for (const s of [-0.85, 0.85]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.4), poleM).translateX(s).translateY(0.22));
    g.rotation.y = rot; at(g, x, 0, z);
    B.solid(x - 1, 0, z - 0.3, x + 1, 0.5, z + 0.3);
  };
  bench(-6, -6.2, 0); bench(6, 12.2, Math.PI);

  // ---------- latarnie sodowe (pomarańczowe) ----------
  const sodium = halo('rgba(255,170,80,.95)', 'zima-halo-sod');
  const lampM = glow(0xffb060);
  const lamps = [[-3.5, -20], [3.5, -12], [-20, 16], [0, 19.5], [20, 16], [31, -20], [31, 4], [-38, -20], [-44, 8]];
  lamps.forEach(([x, z], i) => {
    B.box(x - 0.08, 0, z - 0.08, x + 0.08, 6, z + 0.08, poleM);
    at(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.1), poleM), x + 0.4, 6, z);
    at(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.3), lampM), x + 0.8, 5.92, z);
    at(sprite(sodium, 3.2), x + 0.8, 5.85, z);
    at(new THREE.Mesh(new THREE.CircleGeometry(3.4, 20).rotateX(-Math.PI / 2), glow(0xffa860, { transparent: true, opacity: 0.18, depthWrite: false })), x + 0.8, 0.02, z);   // plama światła na śniegu
  });

  // ---------- zaśnieżone auta na parkingu ----------
  const carColors = [0x8a1c1c, 0x2a3a5a, 0xc8c8b8, 0x3a5a3a, 0x5a3a2a, 0x1a1a1a, 0x6a6a74];
  const cars = [];
  for (let i = 0; i < 9; i++) {
    const x = 18.3 + (i % 5) * 2.6, z = i < 5 ? -21 : -12, rot = i < 5 ? 0 : Math.PI;
    if (R() < 0.15) continue;   // wolne miejsce
    const g = new THREE.Group(), body = L(carColors[i % carColors.length]);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 4), body).translateY(0.55));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.1), body).translateY(1.17).translateZ(-0.2));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.4, 2.0), L(0x1a2230)).translateY(1.17).translateZ(-0.2));   // szyby
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.18, 2.14), roofSnowM).translateY(1.52).translateZ(-0.2));   // śnieg na dachu
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.95), roofSnowM).translateY(0.96).translateZ(1.45));     // na masce
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.5), roofSnowM).translateY(0.95).translateZ(-1.75));      // na bagażniku
    for (const [wx, wz] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10).rotateZ(Math.PI / 2), L(0x111111)).translateX(wx).translateY(0.32).translateZ(wz));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.04), glow(0xfff2c0)).translateX(-0.55).translateY(0.62).translateZ(2.01));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.04), glow(0xfff2c0)).translateX(0.55).translateY(0.62).translateZ(2.01));
    g.rotation.y = rot; at(g, x, 0, z);
    B.solid(x - 0.9, 0, z - 2, x + 0.9, 1.5, z + 2);
    cars.push([x, z]);
  }

  // ---------- brzozy / gołe drzewa z czapami śniegu ----------
  const trunkM = L(0xd8d4c8), barkM = L(0x2a2a2a);
  const trees = [[-24, -10], [-30, 4], [-16, 26], [10, 26], [24, 30], [-40, 30], [28, 24], [-8, -18], [12, -22], [-34, -14], [42, 20]];
  for (const [x, z] of trees) {
    const parts = [], dark = [];
    const hgt = 6 + R() * 3;
    parts.push(new THREE.CylinderGeometry(0.12, 0.2, hgt, 7).translate(0, hgt / 2, 0));
    for (let k = 0; k < 4; k++) dark.push(new THREE.BoxGeometry(0.22, 0.04, 0.02).translate(0, 0.6 + k * 1.3, 0.16));   // ciemne prążki brzozy
    for (let k = 0; k < 6; k++) {
      const a = R() * 6.28, y = hgt * (0.45 + k * 0.08), l = 1.4 + R() * 1.4;
      const br = new THREE.CylinderGeometry(0.03, 0.07, l, 5).translate(0, l / 2, 0).rotateZ(0.9).rotateY(a).translate(0, y, 0);
      parts.push(br);
    }
    at(new THREE.Mesh(mergeGeometries(parts), trunkM), x, 0, z);
    at(new THREE.Mesh(mergeGeometries(dark), barkM), x, 0, z);
    B.solid(x - 0.2, 0, z - 0.2, x + 0.2, hgt, z + 0.2);
  }

  // ---------- zaspy: miękkie zwały śniegu pod blokami, przy ścieżkach, bandach i autach ----------
  const driftSpots = [];
  const drift = (x, z, sx, sy, sz, rot = 0) => {
    const g = [];
    const n = 3 + (R() * 3 | 0);
    for (let k = 0; k < n; k++) {
      const s = 0.55 + R() * 0.45;
      g.push(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(sx * s, sy * (0.7 + R() * 0.5), sz * s).translate((k - n / 2) * sx * 0.55, 0, (R() - 0.5) * sz * 0.5));
    }
    const m = at(new THREE.Mesh(mergeGeometries(g), driftM), x, 0, z); m.rotation.y = rot;
    driftSpots.push({ x: x + ox, z: z + oz, r: Math.max(sx, sz) * 1.4 + 0.8 });
  };
  for (let x = -27; x < 28; x += 6) if (Math.abs(x) > 4) drift(x + R() * 2, -26 + R() * 0.6, 1.6 + R(), 0.7 + R() * 0.5, 1.0, R() * 0.3);   // pod blokiem A (wolne przy klatce)
  for (let z = -14; z < 30; z += 8) drift(-50 + R(), z, 1.1, 0.8 + R() * 0.4, 1.6 + R(), Math.PI / 2);                // pod blokiem C
  for (let z = -32; z < 4; z += 8) drift(32.5, z, 1.0, 0.7 + R() * 0.5, 1.6 + R(), Math.PI / 2);                     // pod blokiem B
  for (const x of [-11, -4, 4, 11]) { drift(x, RINK.z0 - 1.6, 1.3, 0.55, 0.8); drift(x, RINK.z1 + 1.6, 1.3, 0.55, 0.8); }   // przy bandach (odgarnięty śnieg)
  for (const [x, z] of cars) drift(x + 1.6, z + (R() - 0.5) * 2, 0.6, 0.6, 1.4);                                       // odśnieżone auta
  for (const [x, z] of [[-20, -6], [-26, 10], [16, 24], [-10, 30], [22, -2], [-36, 0], [36, 26]]) drift(x, z, 2 + R() * 1.5, 0.9 + R() * 0.6, 1.6 + R(), R() * 3);
  const driftIts = driftSpots.map(d => { const it = world.addInteract(d.x, 0.5, d.z, Math.min(3.2, d.r), ''); it.prompt = '[E] Ulep śnieżkę'; it.snow = true; return it; });

  // ---------- horyzont: ciemny las, światła miasta w oddali, czerwona lampka na maszcie ----------
  const forest = [];
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2, rr = 95 + R() * 20, h = 8 + R() * 10;
    forest.push(new THREE.ConeGeometry(2 + R() * 2, h, 5).translate(Math.cos(a) * rr, h / 2, Math.sin(a) * rr));
  }
  at(new THREE.Mesh(mergeGeometries(forest), new THREE.MeshBasicMaterial({ color: 0x0c0a10, fog: false })), 0, 0, 0);
  const cityLights = [];
  for (let i = 0; i < 90; i++) {
    const a = -0.6 + R() * 1.2 - Math.PI / 2, rr = 140 + R() * 30;
    cityLights.push(new THREE.BoxGeometry(0.7, 0.7, 0.7).translate(Math.cos(a) * rr, 3 + R() * 6, Math.sin(a) * rr));
  }
  at(new THREE.Mesh(mergeGeometries(cityLights), new THREE.MeshBasicMaterial({ color: 0xffd0a0, fog: false })), 0, 0, 0);
  const mastLight = at(new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020, fog: false })), 60, 34, -150);
  const mastHalo = at(sprite(halo('rgba(255,40,40,.9)', 'zima-halo-czerwony'), 7), 60, 34, -150); mastHalo.material.fog = false;
  // granice (niewidzialne ściany za zaspami)
  B.solid(-80, 0, -80, 80, 20, -78); B.solid(-80, 0, 78, 80, 20, 80); B.solid(-80, 0, -80, -78, 20, 80); B.solid(78, 0, -80, 80, 20, 80);
  world.addRoom('Blokowisko', ox - 80, -1, oz - 80, ox + 80, 60, oz + 80);

  // ---------- padający śnieg (wokół kamery) ----------
  const FLAKES = 1400, flakeBox = 36;
  const fPos = new Float32Array(FLAKES * 3), fSpd = new Float32Array(FLAKES);
  for (let i = 0; i < FLAKES; i++) { fPos[i * 3] = ox + (R() - 0.5) * flakeBox * 2; fPos[i * 3 + 1] = R() * 24; fPos[i * 3 + 2] = oz + (R() - 0.5) * flakeBox * 2; fSpd[i] = 0.8 + R() * 1.2; }
  const fGeo = new THREE.BufferGeometry(); fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  const flakeTex = lin(canvasTexture('zima-platek', 16, 16, (g) => { const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 16, 16); }));
  const flakes = new THREE.Points(fGeo, new THREE.PointsMaterial({ size: 0.16, map: flakeTex, transparent: true, depthWrite: false, color: 0xf0f4ff }));
  flakes.frustumCulled = false; root.add(flakes);

  const inEstate = (p) => Math.abs(p.x - ox) < 82 && Math.abs(p.z - oz) < 82;
  const inCorridor = (p) => p.x < cx0 - 9.9 && p.x > cx0 - 10 - S * 12.5 && Math.abs(p.z - (cz0 + doorZ)) < S * 4.5 && p.y < HC + 1 && p.y > -2;
  return {
    corrExitIt, homeIt, corrEnd, spawn, driftIts,
    inEstate, inCorridor,
    inside: (p) => inEstate(p) || inCorridor(p),
    onIce: (p) => inEstate(p) && p.x - ox > RINK.x0 && p.x - ox < RINK.x1 && p.z - oz > RINK.z0 && p.z - oz < RINK.z1 && p.y < 0.4,
    env: { background: 0x1e1820, fog: 0x2a2228, fogNear: 30, fogFar: 150, sky: 0x6a7a9a, ground: 0x2a2a3a, hemi: 0.9, sun: 0x9ab0e0, sunI: 0.35 },
    update(dt, t, cam) {
      flakes.visible = inEstate(cam);
      if (flakes.visible) {
        // płatki krążą wokół kamery: który wyleci poza pudełko, wraca z drugiej strony (nie widać krawędzi)
        const a = fGeo.attributes.position.array, B2 = flakeBox * 2;
        for (let i = 0; i < FLAKES; i++) {
          a[i * 3 + 1] -= fSpd[i] * dt;
          a[i * 3] += Math.sin(t * 0.7 + i) * 0.25 * dt;
          if (a[i * 3 + 1] < 0) a[i * 3 + 1] += 24;
          if (a[i * 3] - cam.x > flakeBox) a[i * 3] -= B2; else if (a[i * 3] - cam.x < -flakeBox) a[i * 3] += B2;
          if (a[i * 3 + 2] - cam.z > flakeBox) a[i * 3 + 2] -= B2; else if (a[i * 3 + 2] - cam.z < -flakeBox) a[i * 3 + 2] += B2;
        }
        fGeo.attributes.position.needsUpdate = true;
      }
      tubes.forEach((m, i) => { if (i % 5 === 2) m.material = Math.sin(t * 23 + i) + Math.sin(t * 3.1) > 1.6 ? tubeOffM : tubeM; });   // jedna świetlówka mruga
      mastLight.visible = mastHalo.visible = Math.sin(t * 3) > 0;
    },
  };
}
