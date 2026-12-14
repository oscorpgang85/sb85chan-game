// ZIMA: lewe wyjście z kina (cinema.js, DOOR) → zwykły korytarz ewakuacyjny → drzwi na zewnątrz → nocne podwórko
// między chruszczowkami we mgle (zielonkawe rtęciówki, brudny śnieg, zaspy, plac zabaw, auta pod śniegiem, lodowisko).
// Śnieżki (lepienie, rzut, rozbryzg) — snow.js; jazda na łyżwach — main.js (player.ice na lodzie).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../textures.js?v=2612142000';
import { makeBuilder } from '../builder.js?v=2612142000';
import { CZ, DOOR } from './cinema.js?v=2612142000';
import { saPerson } from '../peds.js?v=2612142000';
import { buildKlatka, KL, KL_HOLES, FRONT_HOLES, subBox } from './klatka.js?v=2612142000';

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
  // zwykły korytarz ewakuacyjny: ściany do 1,3 m w zielonej olejnej farbie z ciemną listwą, wyżej kremowe; lastryko na
  // podłodze, biały sufit z plafonami, zielone tabliczki ewakuacyjne, gaśnica i hydrant, na końcu drzwi z klamką antypaniczną
  const floorTex = canvasTexture('ew-lastryko', 32, 32, (g) => {
    g.fillStyle = '#8e8c86'; g.fillRect(0, 0, 32, 32);
    const r = rng(7); for (let i = 0; i < 160; i++) { g.fillStyle = r() < 0.4 ? '#a6a49c' : r() < 0.7 ? '#76746e' : '#b8a890'; g.fillRect(r() * 32 | 0, r() * 32 | 0, 1, 1); }
    g.fillStyle = '#6e6c66'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32);   // fugi płyt
  });
  const lit = (color, e, extra = {}) => L(color, { emissive: e, ...extra });
  const paintM = lit(0x3f6e56, 0x142a20), creamM = lit(0xe4dfcf, 0x4a463c), stripeM = L(0x2a3a30);
  const floorM = lit(0xffffff, 0x2a2826, { map: floorTex }), ceilM = lit(0xf0eee8, 0x50504a);
  const tubeM = glow(0xfdfbf2);

  // kratki: prosto na zachód, zakręt na południe, krótki odcinek do drzwi
  const cells = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [6, 1], [6, 2], [6, 3], [7, 3], [8, 3]];
  const has = new Set(cells.map(([i, j]) => i + ',' + j));
  const doorZ = (DOOR.z0 + DOOR.z1) / 2;
  const cc = (i, j) => [-10 - S / 2 - i * S, doorZ + j * S];   // środek kratki (lokalnie, kino)
  const END = [8, 3];
  const tubes = [];
  const wall = (x0, z0, x1, z1) => {   // ściana dwukolorowa: zielony dół, listwa, kremowa góra (kolizja w jednym pudle)
    C.box(x0, 0, z0, x1, 1.3, z1, paintM);
    C.box(x0 - 0.005, 1.3, z0 - 0.005, x1 + 0.005, 1.36, z1 + 0.005, stripeM, { collide: false });
    C.box(x0, 1.36, z0, x1, HC, z1, creamM, { collide: false });
    C.solid(x0, 1.3, z0, x1, HC, z1);
  };
  cells.forEach(([i, j], n) => {
    const [x, z] = cc(i, j), h = S / 2;
    C.box(x - h, -0.3, z - h, x + h, 0, z + h, floorM, { tile: 1.3 });
    C.box(x - h, HC, z - h, x + h, HC + 0.3, z + h, ceilM);
    if (n % 2 === 0) {   // plafon co drugą kratkę
      C.box(x - 0.35, HC - 0.06, z - 0.35, x + 0.35, HC, z + 0.35, L(0xd8d8d0), { collide: false });
      tubes.push(C.box(x - 0.28, HC - 0.075, z - 0.28, x + 0.28, HC - 0.06, z + 0.28, tubeM, { collide: false }));
    }
    const T = 0.3;
    if (!has.has(i - 1 + ',' + j) && !(i === 0 && j === 0)) wall(x + h, z - h - T, x + h + T, z + h + T);
    if (!has.has(i + 1 + ',' + j)) wall(x - h - T, z - h - T, x - h, z + h + T);
    if (!has.has(i + ',' + (j - 1))) wall(x - h - T, z - h - T, x + h + T, z - h);
    if (!has.has(i + ',' + (j + 1))) wall(x - h - T, z + h, x + h + T, z + h + T);
  });
  // tabliczki ewakuacyjne (zielone, biegnący ludzik + strzałka) pod sufitem
  const evac = (dir) => lin(canvasTexture('ew-znak-' + dir, 128, 64, (g, w, h) => {
    g.fillStyle = '#0a8f45'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(3, 3, w - 6, h - 6); g.fillStyle = '#0a8f45'; g.fillRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.arc(34, 16, 5, 0, 6.28); g.fill();                                   // głowa
    g.beginPath(); g.moveTo(32, 23); g.lineTo(26, 38); g.lineTo(16, 50); g.moveTo(26, 38); g.lineTo(36, 46); g.lineTo(34, 56); g.moveTo(31, 26); g.lineTo(42, 32); g.moveTo(31, 26); g.lineTo(20, 28); g.stroke();   // biegnie
    g.fillRect(52, 8, 4, 48);                                                             // drzwi
    g.beginPath(); if (dir === 'l') { g.moveTo(112, 32); g.lineTo(76, 32); g.moveTo(88, 20); g.lineTo(76, 32); g.lineTo(88, 44); } else { g.moveTo(68, 32); g.lineTo(108, 32); g.moveTo(96, 20); g.lineTo(108, 32); g.lineTo(96, 44); } g.stroke();
  }));
  const signM = (d) => glow(0xffffff, { map: evac(d) });
  for (const [i, j] of [[1, 0], [4, 0]]) { const [x, z] = cc(i, j); C.box(x - 0.02, HC - 0.4, z - 0.32, x + 0.02, HC - 0.1, z + 0.32, signM('r'), { collide: false }); C.box(x - 0.01, HC - 0.1, z - 0.01, x + 0.01, HC, z + 0.01, stripeM, { collide: false }); }
  { const [x, z] = cc(6, 2); C.box(x - 0.32, HC - 0.4, z - 0.02, x + 0.32, HC - 0.1, z + 0.02, signM('l'), { collide: false }); }
  // gaśnica na wieszaku i szafka hydrantowa
  { const [x, z] = cc(3, 0), zw = z - S / 2;
    const ext = new THREE.Group();
    ext.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 12), L(0xc81e1e)).translateY(0.25));
    ext.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.08, 8), L(0x222222)).translateY(0.54));
    ext.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), L(0xeeeeee)).translateY(0.3).translateZ(0.08));   // etykieta
    ext.add(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 10, Math.PI), L(0x111111)).translateY(0.5).translateZ(0.09));   // wąż
    ext.position.set(cx0 + x, 0.55, cz0 + zw + 0.12); CG.add(ext);
    C.box(x - 0.1, 1.05, zw, x + 0.1, 1.1, zw + 0.05, stripeM, { collide: false });
    const hyd = lin(canvasTexture('ew-hydrant', 64, 80, (g, w, h) => { g.fillStyle = '#c41a1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8e8f0'; g.fillRect(6, 18, w - 12, h - 26); g.fillStyle = '#fff'; g.font = 'bold 12px Arial'; g.textAlign = 'center'; g.fillText('HYDRANT', w / 2, 13); g.strokeStyle = '#c41a1a'; g.lineWidth = 4; g.beginPath(); g.arc(w / 2, 48, 14, 0, 6.28); g.stroke(); }));
    const [hx, hz] = cc(5, 0);
    C.box(hx - 0.35, 0.9, hz - S / 2, hx + 0.35, 1.75, hz - S / 2 + 0.2, L(0xc41a1a), { collide: false });
    C.decal(hx, 1.32, hz - S / 2 + 0.205, 0, 0.62, 0.78, L(0xffffff, { map: hyd, emissive: 0x202020 }));
  }
  // drzwi na końcu (zachodnia ściana): szare, metalowe, z poziomą klamką antypaniczną i podświetlanym znakiem nad nimi
  const [ex, ez] = cc(...END);
  const exitTex = lin(canvasTexture('ew-wyjscie', 192, 48, (g, w, h) => { g.fillStyle = '#0a8f45'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 19px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WYJŚCIE EWAKUACYJNE', w / 2, h / 2 + 1); }));
  const wx = ex - S / 2;
  C.box(wx + 0.02, 0, ez - 0.55, wx + 0.08, 2.1, ez + 0.55, L(0x7a7e82), { collide: false });           // skrzydło
  C.box(wx + 0.02, 2.1, ez - 0.62, wx + 0.1, 2.18, ez + 0.62, L(0x4a4e52), { collide: false });         // ościeżnica
  for (const s2 of [-1, 1]) C.box(wx + 0.02, 0, ez + s2 * 0.62 - 0.04, wx + 0.1, 2.18, ez + s2 * 0.62 + 0.04, L(0x4a4e52), { collide: false });
  C.box(wx + 0.12, 1.0, ez - 0.45, wx + 0.16, 1.06, ez + 0.45, L(0xc8ccd0), { collide: false });         // klamka antypaniczna
  for (const s2 of [-0.42, 0.42]) C.box(wx + 0.08, 0.98, ez + s2 - 0.03, wx + 0.14, 1.08, ez + s2 + 0.03, L(0x2a2a2a), { collide: false });
  C.box(wx + 0.02, 0, ez - 0.55, wx + 0.09, 0.03, ez + 0.55, glow(0x9ab0d0), { collide: false });        // zimne światło spod drzwi
  C.decal(wx + 0.05, 2.42, ez, Math.PI / 2, 1.1, 0.28, glow(0xffffff, { map: exitTex }));
  world.addRoom('Korytarz', cx0 - 10 - S * 12, -1, cz0 + doorZ - S * 4.5, cx0 - 9.5, HC + 1, cz0 + doorZ + S * 4.2);
  const corrLight = new THREE.PointLight(0xf4f8ff, 6, 18, 1.5); corrLight.position.set(cx0 + cc(5, 0)[0], 2.5, cz0 + cc(5, 0)[1]); CG.add(corrLight);
  const corrExitIt = world.addInteract(cx0 + ex - 0.6, 0.5, cz0 + ez, 1.3, ''); corrExitIt.prompt = '[E] Wyjdź na zewnątrz';
  const corrEnd = new THREE.Vector3(cx0 + ex + 0.4, 0, cz0 + ez);   // tu wracasz z blokowiska (twarzą na wschód)

  // ================= BLOKOWISKO (lokalnie: x wschód, z południe; środek = lodowisko) =================
  const ox = origin.x, oz = origin.z + EZ;
  const G = new THREE.Group(); G.name = 'blokowisko'; root.add(G);
  const B = makeBuilder(G, world, ox, oz);
  const at = (m, x, y, z) => { m.position.set(x + ox, y, z + oz); G.add(m); return m; };
  const R = rng(1971);
  const driftOutM = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });   // czarny kontur (zaspy, bałwan)

  // śnieg na ziemi: 256 px na 8 m, kafelkowy szum w kilku skalach (miękkie grudy), falki nawiane wiatrem, iskierki,
  // ślady butów i trochę brudu; ta sama tekstura jako mapa wypukłości (światło latarni łapie grudy)
  const SNOW_TILE = 8;
  const snowTex = canvasTexture('zima-snieg3', 256, 256, (g) => {
    const N = 256, img = g.createImageData(N, N), D = img.data, r = rng(11);
    const oct = [[8, 0.45], [16, 0.28], [32, 0.17], [64, 0.1]].map(([G, a]) => { const h = new Float32Array(G * G); for (let k = 0; k < h.length; k++) h[k] = r(); return [G, a, h]; });
    const sm = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0;
      for (const [G, a, h] of oct) {   // szum wartości zawinięty na krawędziach (kafelkuje się bez szwu)
        const fx = x / N * G, fy = y / N * G, ix = fx | 0, iy = fy | 0, tx = sm(fx - ix), ty = sm(fy - iy), i1 = (ix + 1) % G, j1 = (iy + 1) % G;
        const a0 = h[iy * G + ix] + (h[iy * G + i1] - h[iy * G + ix]) * tx, a1 = h[j1 * G + ix] + (h[j1 * G + i1] - h[j1 * G + ix]) * tx;
        v += (a0 + (a1 - a0) * ty) * a;
      }
      const rip = Math.sin((x * 2 + y) / N * Math.PI * 2 * 5 + Math.sin(y / N * Math.PI * 4) * 2.2 + v * 9) * 0.014 * Math.max(0, v - 0.35);   // delikatne, nieregularne falki od wiatru
      const l = 0.9 + (v - 0.5) * 0.26 + rip, o = (y * N + x) * 4;
      D[o] = Math.min(255, 236 * l); D[o + 1] = Math.min(255, 234 * l); D[o + 2] = Math.min(255, 238 * l + 6); D[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // ślady butów: dwa tory owalnych odcisków (cień u góry, jaśniejszy brzeg u dołu)
    for (const [x0, y0, dx, dy] of [[20, 230, 1, -0.55], [140, 250, 0.4, -1]]) for (let k = 0; k < 9; k++) {
      const px = (x0 + dx * k * 22 + (k % 2) * 9 * -dy) % N, py = (y0 + dy * k * 22 + (k % 2) * 9 * dx + N) % N;
      g.save(); g.translate(px, py); g.rotate(Math.atan2(dy, dx)); g.fillStyle = 'rgba(120,128,150,.32)'; g.beginPath(); g.ellipse(0, 0, 6, 3.4, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(1, 1.4, 5, 1.6, 0, 0, 3.1); g.fill(); g.restore();
    }
    for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(110,90,70,${0.08 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * N, r() * N, 3 + r() * 8, 2 + r() * 4, r() * 3, 0, 6.3); g.fill(); }   // trochę brudu
    for (let k = 0; k < 520; k++) { g.fillStyle = r() < 0.75 ? '#ffffff' : '#d8ecff'; g.fillRect(r() * N | 0, r() * N | 0, 1, 1); }                                                  // iskierki
  });
  snowTex.magFilter = THREE.LinearFilter; snowTex.minFilter = THREE.LinearMipmapLinearFilter; snowTex.generateMipmaps = true; snowTex.anisotropy = 8;
  const snowM = new THREE.MeshPhongMaterial({ map: snowTex, bumpMap: snowTex, bumpScale: 1.1, specular: 0x2a2a30, shininess: 18, emissive: 0x1c1c22 });
  const slushTex = canvasTexture('zima-chodnik2', 32, 32, (g) => {
    g.fillStyle = '#8a8078'; g.fillRect(0, 0, 32, 32);
    const r = rng(5); for (let i = 0; i < 110; i++) { g.fillStyle = r() < 0.45 ? '#b8b2a8' : r() < 0.8 ? '#6e645a' : '#4a4038'; g.fillRect(r() * 32 | 0, r() * 32 | 0, 2 + (r() * 4 | 0), 1); }   // wydeptany śnieg z błotem
  });
  const slushM = L(0xffffff, { map: slushTex });

  // ziemia, ścieżki, parking
  B.box(-80, -0.5, -80, 80, 0, 80, snowM, { tile: SNOW_TILE });
  // nawierzchnie w stylu pikselowym (jak fasady): 32 px/m, ostre piksele z bliska, mipmapy z daleka
  const pixelTex = (t) => { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t; };
  const dither = (g, x0, y0, w, h, base, r, spread = 1) => {   // 4 tony na piksel (kruszywo)
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const n = r(), d = (n < 0.1 ? -20 : n < 0.3 ? -8 : n > 0.93 ? 14 : 0) * spread;
      g.fillStyle = `rgb(${base[0] + d},${base[1] + d},${base[2] + d})`; g.fillRect(x, y, 1, 1);
    }
  };
  // płyty chodnikowe 50×50 cm (16 px), kafel 4×4 m: każda płyta inny odcień, fazowane brzegi (jasny lewy-górny,
  // ciemny prawy-dolny), pęknięcia, ukruszone rogi, zapadnięte płyty, ubity śnieg, plamy soli, zamarznięte kałuże, śnieg w fugach
  const WALK_TILE = 4;
  const slabTex = pixelTex(canvasTexture('zima-plyty3', 128, 128, (g) => {
    const r = rng(41), S = 16;
    for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
      const x0 = a * S, y0 = b * S, sunk = r() < 0.08, v = 124 + (r() * 22 | 0) - (sunk ? 16 : 0);
      dither(g, x0, y0, S, S, [v + 2, v, v - 5], r);
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x0 + 1, y0 + 1, S - 2, 1); g.fillRect(x0 + 1, y0 + 1, 1, S - 2);       // faza (światło)
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x0 + 1, y0 + S - 2, S - 2, 1); g.fillRect(x0 + S - 2, y0 + 1, 1, S - 2);     // faza (cień)
      if (r() < 0.3) { g.fillStyle = '#3c3832'; let x = x0 + 3 + (r() * 10 | 0), y = y0 + 1; const dx = r() < 0.5 ? 1 : -1; for (let k = 0; k < 13; k++) { g.fillRect(x, y, 1, 1); if (r() < 0.4) x += dx; y++; } }   // pęknięcie
      if (r() < 0.15) { g.fillStyle = '#4a463e'; const cx = r() < 0.5 ? x0 + 1 : x0 + S - 4, cy = r() < 0.5 ? y0 + 1 : y0 + S - 4; g.fillRect(cx, cy, 3, 3); g.fillRect(cx + (cx === x0 + 1 ? 0 : 1), cy + 1, 2, 2); }   // ukruszony róg
      if (r() < 0.3) {   // ubity śnieg: nieregularna pikselowa plama z cieniem od dołu
        const cx = x0 + 4 + r() * 8, cy = y0 + 4 + r() * 8, rx = 2 + r() * 4, ry = 1.5 + r() * 3;
        for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
          const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (r() - 0.5) * 0.5;
          if (q < 1) { g.fillStyle = q < 0.35 && y < cy ? '#ffffff' : '#e6e6e2'; g.fillRect(x, y, 1, 1); }
          else if (q < 1.35 && y > cy) { g.fillStyle = 'rgba(70,66,60,.35)'; g.fillRect(x, y, 1, 1); }
        }
      }
      if (r() < 0.12) { g.fillStyle = 'rgba(240,236,226,.35)'; g.beginPath(); g.ellipse(x0 + 8, y0 + 8, 6, 4, r() * 3, 0, 6.3); g.fill(); }   // plama soli
      if (sunk && r() < 0.6) { g.fillStyle = '#7c90a4'; g.fillRect(x0 + 3, y0 + 4, 9, 6); g.fillStyle = '#b4c8d8'; g.fillRect(x0 + 4, y0 + 5, 3, 1); g.fillRect(x0 + 8, y0 + 7, 2, 1); }   // zamarznięta kałuża
    }
    g.fillStyle = '#dcdcd6'; for (let k = 0; k < 128; k += S) { g.fillRect(0, k, 128, 1); g.fillRect(k, 0, 1, 128); }   // śnieg w fugach
    g.fillStyle = '#b8b6ae'; for (let k = 0; k < 40; k++) g.fillRect((r() * 8 | 0) * S, r() * 128 | 0, 1, 1 + (r() * 3 | 0));   // przetarte fugi
  }));
  const slabM = L(0xffffff, { map: slabTex });
  // asfalt parkingu (kafel 2 m): ciemne ziarno, łaty, ubity śnieg w kępkach i ślady opon
  const asphTex = pixelTex(canvasTexture('zima-asfalt3', 64, 64, (g) => {
    const r = rng(9);
    dither(g, 0, 0, 64, 64, [70, 67, 64], r, 0.8);
    g.fillStyle = '#3a3836'; g.fillRect(8, 30, 18, 12); g.fillStyle = '#44423e'; g.fillRect(9, 31, 16, 10);   // łata
    for (let k = 0; k < 18; k++) { const x = r() * 64 | 0, y = r() * 64 | 0, w = 2 + (r() * 6 | 0); g.fillStyle = '#e4e2dc'; g.fillRect(x, y, w, 1 + (r() * 2 | 0)); g.fillStyle = '#9a968e'; g.fillRect(x + 1, y + 2, w - 1, 1); }   // grudy śniegu
    for (const x of [20, 44]) for (let y = 0; y < 64; y += 3) { g.fillStyle = 'rgba(30,28,26,.5)'; g.fillRect(x, y, 4, 2); }   // bieżnik opon
  }));
  const asphM = L(0xffffff, { map: asphTex });
  // jezdnia (6 m × 3,2 m, u = wzdłuż ulicy): ubity śnieg, dwie mokre koleiny z błotem pośniegowym i bieżnikiem
  const rutTex = pixelTex(canvasTexture('zima-koleiny3', 192, 102, (g) => {
    const r = rng(13);
    dither(g, 0, 0, 192, 102, [200, 196, 188], r, 0.7);
    for (const y0 of [22, 68]) for (let x = 0; x < 192; x++) {
      const off = Math.round(Math.sin(x / 192 * Math.PI * 2) * 2), w = 12;
      for (let y = 0; y < w; y++) {
        const edge = y < 2 || y >= w - 2, n = r();
        g.fillStyle = edge ? (n < 0.5 ? '#8a8478' : '#a49e92') : n < 0.15 ? '#3a352e' : n < 0.5 ? '#5a5248' : n > 0.92 ? '#7a8494' : '#4c463e';   // brzeg błota, mokra koleina, odbłysk
        g.fillRect(x, y0 + off + y, 1, 1);
      }
      if (x % 4 === 0) { g.fillStyle = 'rgba(20,18,16,.45)'; g.fillRect(x, y0 + off + 3, 2, 6); }   // bieżnik
      if (r() < 0.06) { g.fillStyle = '#e8e6e0'; g.fillRect(x, y0 + off - 2 - (r() * 3 | 0), 2, 2); g.fillRect(x, y0 + off + w + (r() * 3 | 0), 2, 2); }   // grudy wyrzucone na boki
    }
  }));
  // krawężnik betonowy (kafel 1 m): ziarno, fuga co metr, ciemniejszy dół od błota
  const curbTex = pixelTex(canvasTexture('zima-kraweznik', 32, 32, (g) => {
    const r = rng(23);
    dither(g, 0, 0, 32, 32, [168, 166, 158], r);
    g.fillStyle = '#5a5852'; g.fillRect(0, 0, 1, 32); g.fillStyle = 'rgba(60,50,40,.35)'; g.fillRect(0, 20, 32, 12);
    g.fillStyle = '#dcdcd6'; g.fillRect(0, 0, 32, 2);
  }));
  const curbM = L(0xffffff, { map: curbTex }), curbSnowM = L(0xf2f2ee);
  const curb = (x0, z0, x1, z1) => {   // krawężnik z czapą śniegu
    B.box(x0, 0, z0, x1, 0.14, z1, curbM, { collide: false, tile: 1 });
    B.box(x0 + 0.02, 0.14, z0 + 0.02, x1 - 0.02, 0.18, z1 - 0.02, curbSnowM, { collide: false });
  };
  // chodniki: jedna spójna sieć — styka się z ścianami bloków, klatkami, lodowiskiem i ulicą (bez przerw i bez nakładania)
  const walks = [];
  const walk = (x0, z0, x1, z1) => { B.flat(x0, z0, x1, z1, 0.02, slabM, WALK_TILE); walks.push([x0 + ox, z0 + oz, x1 + ox, z1 + oz]); };
  walk(-52, -28, 34, -26.6);                              // wzdłuż bloku A (od bloku C do bloku B)
  walk(-52, -26.6, -50.6, 40);                            // przed blokiem C
  walk(30.12, -36, 34, -28); walk(30.12, -26.6, 34, 13.2);   // przed blokiem B i dalej do ulicy
  walk(50.6, -20, 52, 40);                                // przed blokiem E
  walk(-1.4, -26.6, 1.4, -6.6);                           // od klatki 12A do lodowiska
  walk(-15.6, -6.6, 15.6, -5.4); walk(-15.6, 11.4, 15.6, 13.2);   // dookoła lodowiska (od południa do ulicy)
  walk(-15.6, -5.4, -14.4, 11.4); walk(14.4, -5.4, 15.6, 11.4);
  walk(-50.6, 13.2, 30.12, 14.4); walk(34, 13.2, 50.6, 14.4);     // chodnik północny wzdłuż ulicy
  walk(16, 12.6, 30.12, 13.2);
  walk(-50.6, 17.6, 50.6, 18.8);                          // chodnik południowy
  walk(-50.6, 38.6, 50.6, 40);                            // przed blokiem D
  for (const x of [-14, 10, 30]) walk(x - 1.2, 18.8, x + 1.2, 38.6);   // ścieżki do klatek bloku D
  const road = new THREE.Mesh(new THREE.PlaneGeometry(101.2, 3.2).rotateX(-Math.PI / 2), L(0xffffff, { map: rutTex }));
  { const uv = road.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 101.2 / 6); }
  at(road, 0, 0.015, 16);
  curb(-50.6, 14.4, 50.6, 14.52); curb(-50.6, 17.48, 50.6, 17.6);
  B.flat(16, -26, 30, 12.6, 0.012, asphM, 2);           // parking
  for (let x = 17; x < 30; x += 2.6) B.flat(x, -24, x + 0.08, -18, 0.024, glow(0xd8dde6), 1);   // linie miejsc (spod śniegu)
  curb(15.88, -26, 16, 12.6);

  // ---------- bloki z wielkiej płyty: 5 pięter, jasnoszare płyty z fugami, okna w białych ramach (większość ciemna) ----------
  // fasada z wielkiej płyty, pikselowa („kraftowa”): 32 px na okno × 32 px na piętro (ok. 12 px/m), ostre piksele z bliska,
  // wygładzone z daleka (mipmapy). Każda płyta (2 okna) ma trochę inny odcień betonu, kruszywo w kropki, fugi z czarnym
  // uszczelnieniem (gdzieniegdzie łaty smoły), parapety z blachy i rdzawe zacieki pod nimi, okna: białe PCV albo stare
  // brązowe drewniane, szyby z odbiciem, firanki, zasłony, kwiatki; zapalone okna świecą (emissiveMap), czasem graffiti na parterze
  function facade(key, cols, floors) {
    const CW = 32, FH = 32, w = cols * CW, h = floors * FH;
    const r = rng(key.length * 97 + cols * 13 + floors);
    const win = [];
    for (let i = 0; i < floors * cols; i++) {
      const v = r();
      win.push({
        lit: v < 0.11 ? '#ffb060' : v < 0.18 ? '#ffd690' : v < 0.2 ? '#a8c4ff' : '',
        wood: r() < 0.3, curtain: r() < 0.5 ? ['#c8b8a0', '#8a3a30', '#3a5a8a', '#c89a40', '#6a8a50'][(r() * 5) | 0] : '', lace: r() < 0.6, plant: r() < 0.15, sill: r(),
      });
    }
    const draw = (g, emissive) => {
      const img = g.createImageData(w, h), D = img.data, rr = rng(cols * 7 + floors * 3 + key.length);
      // beton: odcień na płytę + kruszywo (dithering 4 tonami)
      const tone = []; for (let k = 0; k < Math.ceil(cols / 2) * floors; k++) tone.push((rr() - 0.5) * 16);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        if (emissive) { D[o] = D[o + 1] = D[o + 2] = 10; D[o + 3] = 255; continue; }
        const pt = tone[Math.floor(y / FH) * Math.ceil(cols / 2) + Math.floor(x / (CW * 2))], n = rr();
        const b = 150 + pt + (n < 0.08 ? -22 : n < 0.25 ? -9 : n > 0.94 ? 16 : 0) + (y % FH > FH - 4 ? -6 : 0);   // dół płyty ciemniejszy (brud)
        D[o] = b + 4; D[o + 1] = b + 2; D[o + 2] = b - 4; D[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      const px = (c, x, y, ww = 1, hh = 1) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); };
      for (let f = 0; f < floors; f++) {
        const y0 = f * FH;
        if (!emissive) {
          px('#4a4844', 0, y0, w, 1); px('#b4b2aa', 0, y0 + 1, w, 1);                      // fuga pozioma: uszczelnienie + jasny brzeg płyty
          for (let c = 0; c <= cols; c += 2) { px('#4a4844', c * CW, y0, 1, FH); px('#aaa8a0', c * CW + 1, y0, 1, FH); }
          if (rr() < 0.5) { const lx = (rr() * cols | 0) * CW; px('#2a2826', lx - 1, y0 + 2 + (rr() * 20 | 0), 3, 4 + (rr() * 6 | 0)); }   // łata smoły na fudze
        }
        for (let c = 0; c < cols; c++) {
          const x0 = c * CW, W = win[f * cols + c], wx = x0 + 7, wy = y0 + 6, ww = 18, wh = 17;
          if (emissive) {
            if (W.lit) {
              px(W.lit, wx + 2, wy + 2, ww - 4, wh - 4);
              if (W.curtain) { px('rgba(0,0,0,.55)', wx + 2, wy + 2, 4, wh - 4); px('rgba(0,0,0,.55)', wx + ww - 6, wy + 2, 4, wh - 4); }
              if (W.lace) for (let k = 0; k < ww - 4; k += 2) px('rgba(0,0,0,.25)', wx + 2 + k, wy + 2, 1, 3);
              px('#000', wx + 9, wy + 2, 1, wh - 4);
            }
            continue;
          }
          // zaciek spod parapetu (rdza + brud), różnej długości
          const sl = 3 + (W.sill * 9 | 0);
          for (let k = 0; k < sl; k++) { const a = 0.22 * (1 - k / sl); px(`rgba(110,80,55,${a})`, wx + 3, wy + wh + 2 + k, 2, 1); px(`rgba(70,66,60,${a})`, wx + ww - 6, wy + wh + 2 + k, 3, 1); }
          // ościeże (cień wnęki) i rama
          px('#5a5854', wx - 1, wy - 1, ww + 2, wh + 2);
          const fr = W.wood ? '#6a4428' : '#e8e8e2', frD = W.wood ? '#4a2e1a' : '#bcbcb4';
          px(fr, wx, wy, ww, wh); px(frD, wx, wy + wh - 1, ww, 1); px(frD, wx + ww - 1, wy, 1, wh);
          // szyby (dwa skrzydła): ciemne z ukośnym odbiciem latarni / zapalone
          for (const [sx, sw] of [[wx + 2, 7], [wx + 10, 6]]) {
            if (W.lit) { px(W.lit, sx, wy + 2, sw, wh - 4); }
            else { px('#1e2530', sx, wy + 2, sw, wh - 4); px('#2c3644', sx, wy + 2, sw, 4); for (let k = 0; k < 4; k++) px('rgba(160,190,210,.35)', sx + k + 1, wy + 9 - k, 1, 1); }
          }
          px(fr, wx + 9, wy + 1, 1, wh - 2);                                                         // słupek
          if (W.lace) for (let k = 0; k < ww - 4; k += 2) px(W.lit ? 'rgba(255,255,255,.55)' : 'rgba(220,220,215,.5)', wx + 2 + k, wy + 2, 1, 3 + (k % 4 ? 0 : 1));   // firanka (koronka)
          if (W.curtain) { px(W.curtain, wx + 2, wy + 2, 3, wh - 4); px(W.curtain, wx + ww - 5, wy + 2, 3, wh - 4); px('rgba(0,0,0,.2)', wx + 4, wy + 2, 1, wh - 4); }
          if (W.plant) { px('#a04a2a', wx + 4, wy + wh - 5, 3, 3); px('#3a7a3a', wx + 3, wy + wh - 8, 5, 3); px('#e05a8a', wx + 5, wy + wh - 9, 1, 1); }
          px('#8a8c90', wx - 2, wy + wh + 1, ww + 4, 2); px('#5e6064', wx - 2, wy + wh + 2, ww + 4, 1);   // parapet z blachy
        }
      }
      if (!emissive && floors > 1 && rr() < 0.8) {   // graffiti na parterze
        const gx = (rr() * (w - 60)) | 0, gy = h - 14, cols2 = ['#c83a8a', '#3aa0c8', '#e0c040', '#30303a'];
        for (let k = 0; k < 3; k++) { const c = cols2[(rr() * 4) | 0]; for (let q = 0; q < 12; q++) px(c, gx + k * 14 + (rr() * 10 | 0), gy + (rr() * 9 | 0), 2 + (rr() * 3 | 0), 1 + (rr() * 2 | 0)); }
      }
    };
    const pixel = (t) => { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t; };
    const map = pixel(canvasTexture(key + '-v2', w, h, (g) => draw(g, false)));
    const em = pixel(canvasTexture(key + '-v2-em', w, h, (g) => draw(g, true)));
    const mat = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: em, emissiveIntensity: 1 });
    mat.userData.win = win; mat.userData.cols = cols;
    return mat;
  }
  const roofM = L(0x3a3836), roofSnowM = L(0xe4e2dc);
  const balcM = L(0x8e908a), railM = L(0x2a2a2c), acM = L(0xd0d0c8), ledgeSnowM = L(0xeeece6);
  // blok: prostokąt x0..x1 × z0..z1, piętra 2,8 m; balkony i klimatyzatory na długich ścianach (scalone w kilka siatek)
  // cokół z okienkami piwnic (tekstura: dolna ćwiartka to pas 0,6 m)
  const plinthTex = canvasTexture('zima-cokol2', 32, 32, (g) => {
    const r = rng(19);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const n = r(); g.fillStyle = n < 0.1 ? '#46423c' : n < 0.3 ? '#55514a' : n > 0.93 ? '#726c62' : '#5e5a52'; g.fillRect(x, y, 1, 1); }
    g.fillStyle = '#3a3630'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32);                                            // fugi
    g.fillStyle = '#1e1c18'; g.fillRect(9, 24, 14, 6); g.fillStyle = '#5a5650'; for (let x = 10; x < 23; x += 2) g.fillRect(x, 24, 1, 6);   // kratka piwnicy
    g.fillStyle = 'rgba(30,26,20,.35)'; g.fillRect(0, 29, 32, 3);                                                         // brud przy ziemi
  });
  const plinthM = L(0xffffff, { map: plinthTex }), corniceM = L(0x6a6862), pipeM = L(0x7a7c80), antM = L(0x4a4a4e);
  const glassM = L(0x8aa4b4, { transparent: true, opacity: 0.6, emissive: 0x141c22 }), glassLitM = L(0xc8b890, { transparent: true, opacity: 0.75, emissive: 0x5a4422 });
  const clothM = [L(0xc83030), L(0x3060c0), L(0xe0e0d0), L(0x40a050)];
  // blok: prostokąt x0..x1 × z0..z1, piętra 2,8 m; front = strona z klatkami (doors: położenia klatek wzdłuż długiej ściany)
  // — nad klatkami nie ma balkonów, na dachu maszynownie wind dokładnie nad klatkami
  // sklep osiedlowy w parterze bloku B (od parkingu): otwór w ścianie x = 34 między klatkami, 4 okna szerokości, 6 m w głąb
  const SHOP = { za: -22.6, zb: -7.4, depth: 11.6, hh: 3.3 }, hiddenM = new THREE.MeshBasicMaterial({ visible: false });
  const KLP = { x0: 0, x1: 0, y0: 2.85, y1: 8.35 };   // łata na fasadzie bloku A (x liczone w block())
  const worldUVplane = (gm, xa, ya, t) => { const pa = gm.attributes.position, uv = gm.attributes.uv, w2 = gm.parameters.width / 2, h2 = gm.parameters.height / 2; for (let k = 0; k < pa.count; k++) uv.setXY(k, (xa + w2 + pa.getX(k)) / t, (ya + h2 + pa.getY(k)) / t); };
  function block(name, x0, z0, x1, z1, floors, frontSide, doors) {
    const shop = name === 'chrusz-b' ? SHOP : null;   // (blok B: !longX, ściana x0 = od parkingu)
    const w = x1 - x0, d = z1 - z0, h = floors * 2.8, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const longX = w >= d, len = longX ? w : d, colsL = Math.round(len / 2.6), colsS = Math.round((longX ? d : w) / 2.6);
    const fL = facade(name + '-L', colsL, floors), fS = facade(name + '-S', colsS, floors);
    const mats = longX ? [fS, fS, roofM, roofM, fL, fL] : [fL, fL, roofM, roofM, fS, fS];
    if (shop) mats[1] = hiddenM;   // ścianę od parkingu składamy z kawałków wokół otworu
    const kl = name === 'chrusz-a';   // blok A: otwarta klatka nr 12 (x = 18) i mieszkanie w środku (klatka.js)
    if (kl) mats[4] = hiddenM;
    at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats), cx, h / 2, cz);
    if (kl) {
      // front z otworami: drzwi klatki, drzwi balkonowe i okno salonu (UV jak cała ściana); kawałki = prostokąt minus otwory
      const holes = [[KL.dx0, 0, KL.dx1, KL.dh], ...FRONT_HOLES];
      const pieces = (r) => holes.reduce((rs, [a, b, c, e]) => rs.flatMap(q => subBox(q, [a, b, -1, c, e, 2])), [[r[0], r[1], 0, r[2], r[3], 1]]);
      for (const [xa, ya, , xb, yb] of pieces([x0, 0, x1, h])) {
        const gm = new THREE.PlaneGeometry(xb - xa, yb - ya), pa = gm.attributes.position, uv = gm.attributes.uv;
        for (let k = 0; k < pa.count; k++) uv.setXY(k, ((xa + xb) / 2 + pa.getX(k) - x0) / w, ((ya + yb) / 2 + pa.getY(k)) / h);
        at(new THREE.Mesh(gm, fL), (xa + xb) / 2, (ya + yb) / 2, z1);
      }
      // łata z gładkiego betonu na 2 komórkach × 2 piętrach przy balkonie mieszkania (zakrywa okna z tekstury)
      const cellA = w / colsL; KLP.x0 = x0 + 13 * cellA; KLP.x1 = x0 + 15 * cellA;
      const patchM = L(0xffffff, { map: pixelTex(canvasTexture('zima-lata', 32, 32, (g) => dither(g, 0, 0, 32, 32, [152, 150, 144], rng(66), 1))) });
      for (const [xa, ya, , xb, yb] of pieces([KLP.x0, KLP.y0, KLP.x1, KLP.y1])) {
        const gm = new THREE.PlaneGeometry(xb - xa, yb - ya); worldUVplane(gm, xa, ya, 1.6);
        at(new THREE.Mesh(gm, patchM), (xa + xb) / 2, (ya + yb) / 2, z1 + 0.012);   // (1,2 cm od ściany — przy 4 mm migało z daleka)
      }
      let bs = [[x0, 0, z0, x1, h, z1]];
      for (const hole of KL_HOLES) bs = bs.flatMap(b => subBox(b, hole));
      for (const b of bs) world.addBox(b[0] + ox, b[1], b[2] + oz, b[3] + ox, b[4], b[5] + oz);
      // cokół tylko pasami po obwodzie (pełna bryła byłaby podłogą na 0,6 m w środku klatki)
      for (const [a, b, c, e] of [[x0 - 0.06, z0 - 0.06, x1 + 0.06, z0 + 0.06], [x0 - 0.06, z1 - 0.06, KL.dx0, z1 + 0.06], [KL.dx1, z1 - 0.06, x1 + 0.06, z1 + 0.06], [x0 - 0.06, z0, x0 + 0.06, z1], [x1 - 0.06, z0, x1 + 0.06, z1]])
        B.box(a, 0, b, c, 0.6, e, plinthM, { collide: false, tile: 2.6 });
    } else if (!shop) {
      world.addBox(x0 + ox, 0, z0 + oz, x1 + ox, h, z1 + oz);
      B.box(x0 - 0.06, 0, z0 - 0.06, x1 + 0.06, 0.6, z1 + 0.06, plinthM, { collide: false, tile: 2.6 });   // cokół
    } else {
      for (const [za, zb, ya, yb] of [[z0, shop.za, 0, h], [shop.zb, z1, 0, h], [shop.za, shop.zb, shop.hh, h]]) {   // fasada z otworem (UV jak cała ściana)
        const gm = new THREE.PlaneGeometry(zb - za, yb - ya), pa = gm.attributes.position, uv = gm.attributes.uv;
        for (let k = 0; k < pa.count; k++) uv.setXY(k, ((za + zb) / 2 + pa.getX(k) - z0) / d, ((ya + yb) / 2 + pa.getY(k)) / h);
        at(new THREE.Mesh(gm.rotateY(-Math.PI / 2), fL), x0, (ya + yb) / 2, (za + zb) / 2);
      }
      world.addBox(x0 + ox, 0, z0 + oz, x1 + ox, h, shop.za + oz); world.addBox(x0 + ox, 0, shop.zb + oz, x1 + ox, h, z1 + oz);
      world.addBox(x0 + shop.depth + ox, 0, shop.za + oz, x1 + ox, h, shop.zb + oz); world.addBox(x0 + ox, shop.hh, shop.za + oz, x0 + shop.depth + ox, h, shop.zb + oz);
      for (const [a, b, c, e] of [[x0 - 0.06, z0 - 0.06, x1 + 0.06, shop.za], [x0 - 0.06, shop.zb, x1 + 0.06, z1 + 0.06], [x0 + shop.depth, shop.za, x1 + 0.06, shop.zb]])
        B.box(a, 0, b, c, 0.6, e, plinthM, { collide: false, tile: 2.6 });
    }
    B.box(x0 - 0.2, h - 0.1, z0 - 0.2, x1 + 0.2, h + 0.25, z1 + 0.2, corniceM, { collide: false });     // gzyms
    at(new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.25, d + 0.45), roofSnowM), cx, h + 0.37, cz);   // śnieg na dachu
    const balc = [], rail = [], ac = [], sn = [], gl = [], glL = [], roofG = [], ant = [], pipes = [], cloth = [[], [], [], []];
    const cell = len / colsL, rb = rng(name.length * 31 + colsL);
    const along0 = longX ? x0 : z0;
    const P = (side, along, up, out, sa, sy, so) => {   // pudełko przy ścianie: along = wzdłuż, out = od ściany
      const face = side < 0 ? (longX ? z0 : x0) : (longX ? z1 : x1);
      const gm = new THREE.BoxGeometry(longX ? sa : so, sy, longX ? so : sa);
      return longX ? gm.translate(along, up, face + side * out) : gm.translate(face + side * out, up, along);
    };
    for (const side of [-1, 1]) for (let f = 1; f < floors; f++) for (let c = 1; c < colsL - 1; c++) {
      const u = along0 + (c + 0.5) * cell, y = f * 2.8;
      if (doors.some(dd => Math.abs(dd - u) < 1.7)) continue;   // nad klatką: okna klatki, bez balkonów
      if (shop && side === -1 && f === 1 && u > shop.za - 1.3 && u < shop.zb + 1.3) continue;   // nad szyldem sklepu bez balkonów
      if (kl && side === 1 && (f === 1 || f === 2) && u > KLP.x0 && u < KLP.x1) continue;      // tu jest balkon mieszkania
      if (c % 3 === 1) {
        balc.push(P(side, u, y + 0.05, 0.55, 2.2, 0.12, 1.1));
        sn.push(P(side, u, y + 0.14, 0.55, 2.1, 0.06, 1.0));
        const v = rb();
        if (v < 0.3) {                                       // zabudowany balkon: szyby, daszek, czasem świeci w środku
          const arr = rb() < 0.4 ? glL : gl;
          arr.push(P(side, u, y + 0.85, 1.08, 2.2, 1.5, 0.04));
          for (const e of [-1, 1]) arr.push(P(side, u + e * 1.08, y + 0.85, 0.55, 0.04, 1.5, 1.1));
          balc.push(P(side, u, y + 1.62, 0.56, 2.25, 0.08, 1.14));
          balc.push(P(side, u, y + 0.35, 1.09, 2.2, 0.5, 0.05));   // pełny dół (blacha)
        } else {
          rail.push(P(side, u, y + 0.55, 1.08, 2.2, 0.9, 0.05));
          for (const e of [-1, 1]) rail.push(P(side, u + e * 1.08, y + 0.55, 0.55, 0.05, 0.9, 1.1));
          rail.push(P(side, u, y + 1.02, 1.08, 2.25, 0.05, 0.08));   // poręcz
          sn.push(P(side, u, y + 1.07, 1.08, 2.2, 0.04, 0.09));     // śnieg na poręczy
          if (v < 0.45) {                                     // pranie na sznurku
            rail.push(P(side, u, y + 1.5, 0.85, 2.0, 0.015, 0.015));
            for (let k = 0; k < 4; k++) cloth[(rb() * 4) | 0].push(P(side, u - 0.7 + k * 0.45, y + 1.3, 0.85, 0.28, 0.38, 0.02));
          } else if (v < 0.6) {                               // talerz satelitarny na balustradzie
            const dish = new THREE.CylinderGeometry(0.32, 0.05, 0.12, 12).rotateX(Math.PI / 2 * side * (longX ? 1 : 0)).rotateZ(longX ? 0 : Math.PI / 2 * side);
            const face = side < 0 ? (longX ? z0 : x0) : (longX ? z1 : x1);
            acList.push(longX ? dish.translate(u + 0.7, y + 1.3, face + side * 1.2) : dish.translate(face + side * 1.2, y + 1.3, u + 0.7));
          }
        }
      } else if (rb() < 0.14) ac.push(P(side, u + 0.5, y + 0.7, 0.16, 0.7, 0.5, 0.3));
    }
    // rynny na narożnikach + jedna na środku każdej długiej ściany
    const pipeAt = (x, z) => { pipes.push(new THREE.CylinderGeometry(0.07, 0.07, h, 8).translate(x, h / 2, z)); pipes.push(new THREE.CylinderGeometry(0.11, 0.07, 0.25, 8).translate(x, 0.2, z)); };
    for (const [x, z] of [[x0 - 0.12, z0 - 0.12], [x1 + 0.12, z0 - 0.12], [x0 - 0.12, z1 + 0.12], [x1 + 0.12, z1 + 0.12]]) pipeAt(x, z);
    const pm = along0 + len * 0.37;   // (z dala od klatek)
    if (longX) { pipeAt(pm, z0 - 0.12); pipeAt(pm, z1 + 0.12); } else { if (!shop) pipeAt(x0 - 0.12, pm); pipeAt(x1 + 0.12, pm); }   // (przed sklepem bez rynny)
    // dach: maszynownie wind nad klatkami, kominki wentylacyjne, anteny telewizyjne z czapkami śniegu
    for (const dd of doors) {
      const [mx, mz] = longX ? [dd, cz] : [cx, dd];
      roofG.push(new THREE.BoxGeometry(longX ? 2.6 : 3.2, 2.2, longX ? 3.2 : 2.6).translate(mx, h + 1.1, mz));
      sn.push(new THREE.BoxGeometry(longX ? 2.75 : 3.35, 0.2, longX ? 3.35 : 2.75).translate(mx, h + 2.3, mz));
    }
    for (let k = 0; k < Math.round(len / 7); k++) {
      const u = along0 + 2 + rb() * (len - 4), o2 = (rb() - 0.5) * ((longX ? d : w) - 3);
      const [vx, vz] = longX ? [u, cz + o2] : [cx + o2, u];
      if (rb() < 0.5) { roofG.push(new THREE.BoxGeometry(0.6, 0.9, 0.6).translate(vx, h + 0.7, vz)); sn.push(new THREE.BoxGeometry(0.7, 0.1, 0.7).translate(vx, h + 1.2, vz)); }
      else {
        ant.push(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 5).translate(vx, h + 1.5, vz));
        for (let q = 0; q < 3; q++) { const ln = 1.2 - q * 0.3; ant.push(new THREE.BoxGeometry(longX ? 0.03 : ln, 0.03, longX ? ln : 0.03).translate(vx, h + 2.0 + q * 0.3, vz)); sn.push(new THREE.BoxGeometry(longX ? 0.05 : ln, 0.03, longX ? ln : 0.05).translate(vx, h + 2.03 + q * 0.3, vz)); }
      }
    }
    // okna 3D na wszystkich ścianach: obramienie (opaska) wystające z muru, słupek, parapet z blachy ze śniegiem;
    // dokładnie na oknach z tekstury (okno 18/32 szerokości komórki, środek komórki; 0,79…2,28 m nad podłogą piętra)
    const faces = longX
      ? [[0, z1, 1, x0, w, fL, false], [Math.PI, z0, -1, x0, w, fL, true], [Math.PI / 2, x1, 1, z0, d, fS, true], [-Math.PI / 2, x0, -1, z0, d, fS, false]]
      : [[-Math.PI / 2, x0, -1, z0, d, fL, false], [Math.PI / 2, x1, 1, z0, d, fL, true], [0, z1, 1, x0, w, fS, false], [Math.PI, z0, -1, x0, w, fS, true]];
    for (const [rot, face, sgn, a0, alen, mat, flip] of faces) {
      const nC = mat.userData.cols, cellW = alen / nC, W = mat.userData.win, alongZ = Math.abs(rot) === Math.PI / 2;
      const isFront = (rot === 0 || rot === Math.PI) === longX && sgn === frontSide;
      for (let k = 0; k < nC; k++) {
        const u = a0 + (k + 0.5) * cellW;
        if (isFront && doors.some(dd => Math.abs(dd - u) < 1.7)) continue;   // klatka schodowa ma swoje okna
        const c = flip ? nC - 1 - k : k;
        for (let fb = 0; fb < floors; fb++) {
          if (shop && rot === -Math.PI / 2 && fb === 0 && u > shop.za && u < shop.zb) continue;   // parter: witryna sklepu
          if (kl && isFront && (fb === 1 || fb === 2) && u > KLP.x0 && u < KLP.x1) continue;       // łata z balkonem mieszkania
          const wd = W[(floors - 1 - fb) * nC + c], y = fb * 2.8 + 1.532;
          const [px, pz] = alongZ ? [face, u] : [u, face];
          winM.push(new THREE.Matrix4().compose(new THREE.Vector3(px + ox, y, pz + oz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(cellW / 2.6, 1, 1)));
          winC.push(wd.wood ? 0x6a4428 : 0xe8e8e2);
        }
      }
    }
    for (const [arr, m] of [[balc, balcM], [rail, railM], [ac, acM], [sn, ledgeSnowM], [gl, glassM], [glL, glassLitM], [roofG, roofM], [ant, antM], [pipes, pipeM], ...cloth.map((a, k) => [a, clothM[k]])])
      if (arr.length) at(new THREE.Mesh(mergeGeometries(arr), m), 0, 0, 0);
    return h;
  }
  const acList = [], winM = [], winC = [];
  const WW = 1.46, WH = 1.49;   // okno w metrach (jak w teksturze)
  const winFrameG = mergeGeometries([
    new THREE.BoxGeometry(WW + 0.16, 0.08, 0.1).translate(0, WH / 2 + 0.04, 0.05),          // nadproże
    new THREE.BoxGeometry(0.08, WH, 0.1).translate(-WW / 2 - 0.04, 0, 0.05),                // boki ościeża
    new THREE.BoxGeometry(0.08, WH, 0.1).translate(WW / 2 + 0.04, 0, 0.05),
    new THREE.BoxGeometry(0.06, WH, 0.04).translate(0, 0, 0.02),                            // słupek
    new THREE.BoxGeometry(WW, 0.05, 0.04).translate(0, 0.38, 0.02),                         // ślemię (górny lufcik)
  ]);
  const winSillG = new THREE.BoxGeometry(WW + 0.24, 0.05, 0.2).translate(0, -WH / 2 - 0.03, 0.1);
  const winSnowG = new THREE.BoxGeometry(WW + 0.16, 0.06, 0.16).scale(1, 1, 1).translate(0, -WH / 2 + 0.02, 0.1);
  block('chrusz-a', -30, -40, 30, -28, 5, 1, [-18, 0, 18]);   // blok za plecami (wejście 12A na środku = spawn)
  block('chrusz-b', 34, -36, 46, 6, 5, -1, [-24, -6]);        // po prawej, wzdłuż parkingu
  block('chrusz-c', -64, -18, -52, 34, 5, 1, [-4, 20]);       // po lewej
  block('chrusz-d', -30, 40, 40, 52, 5, -1, [-14, 10, 30]);   // za uliczką
  block('chrusz-e', 52, -20, 64, 30, 5, -1, [-6, 16]);        // za parkingiem
  if (acList.length) at(new THREE.Mesh(mergeGeometries(acList), L(0xe8e8e4)), 0, 0, 0);   // talerze satelitarne
  {   // okna 3D jako instancje (3 wywołania rysowania na całe osiedle)
    const RS = rng(321);
    const mk = (geo, mat, colors) => {
      const im = new THREE.InstancedMesh(geo, mat, winM.length);
      winM.forEach((m, i) => im.setMatrixAt(i, m));
      if (colors) { const c = new THREE.Color(); winC.forEach((v, i) => im.setColorAt(i, c.set(v))); }
      G.add(im); return im;
    };
    mk(winFrameG, L(0xffffff), true);
    mk(winSillG, L(0x8a8c90));
    const snowSills = winM.filter(() => RS() < 0.7);   // śnieg leży na większości parapetów
    const im = new THREE.InstancedMesh(winSnowG, ledgeSnowM, snowSills.length); snowSills.forEach((m, i) => im.setMatrixAt(i, m)); G.add(im);
  }
  // daszek i drzwi klatki (tu się pojawiasz)
  B.box(-2.4, 2.6, -28, 2.4, 2.8, -26.2, L(0x3a3a40));
  for (const s of [-1, 1]) B.box(s * 2.2 - 0.08, 0, -26.4, s * 2.2 + 0.08, 2.6, -26.2, L(0x3a3a40));
  const doorLamp = new THREE.PointLight(0xffd090, 5, 9, 1.4); at(doorLamp, 0, 2.4, -26.8);
  const nrTex = lin(canvasTexture('zima-nr', 64, 32, (g, w, h) => { g.fillStyle = '#1a3a8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 20px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('12A', w / 2, h / 2 + 1); }));
  B.decal(0, 3.2, -27.95, 0, 0.7, 0.35, glow(0xffffff, { map: nrTex }));
  // klatka: schodki, daszek ze śniegiem, drzwi drewniane z szybkami, domofon, lampka, numer, pas okien klatki do dachu
  const doorTex = lin(canvasTexture('zima-drzwi', 64, 96, (g, w, h) => {
    g.fillStyle = '#5a3a22'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a2414'; g.fillRect(w / 2 - 1, 0, 2, h);
    for (const x of [6, w / 2 + 5]) { g.fillStyle = '#ffe6a8'; g.fillRect(x, 10, w / 2 - 11, 40); g.fillStyle = '#3a2414'; g.fillRect(x, 29, w / 2 - 11, 2); g.fillStyle = '#4a3020'; g.fillRect(x, 58, w / 2 - 11, 30); }
    g.fillStyle = '#c8c0a0'; g.fillRect(w / 2 - 6, 54, 3, 10); g.fillRect(w / 2 + 3, 54, 3, 10);   // klamki
  }));
  const stairTex = lin(canvasTexture('zima-klatka-okna', 16, 120, (g, w, h) => {
    g.fillStyle = '#9c9e98'; g.fillRect(0, 0, w, h);
    for (let f = 0; f < 5; f++) { const y = h - (f + 1) * 24 + 4; g.fillStyle = '#c8c8c0'; g.fillRect(1, y, 14, 14); g.fillStyle = f % 2 ? '#d8e8a0' : '#f0d890'; g.fillRect(2, y + 1, 12, 12); g.fillStyle = '#c8c8c0'; g.fillRect(7, y + 1, 1, 12); }
  }));
  const stairEm = lin(canvasTexture('zima-klatka-okna-em', 16, 120, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let f = 0; f < 5; f++) { const y = h - (f + 1) * 24 + 4; g.fillStyle = f % 2 ? '#8a9a50' : '#a08a50'; g.fillRect(2, y + 1, 12, 12); }
  }));
  const stairM = new THREE.MeshLambertMaterial({ map: stairTex, emissive: 0xffffff, emissiveMap: stairEm });
  const doorM = L(0xffffff, { map: doorTex, emissive: 0x2a1a0c }), concM = L(0x8a8882), canopyM = L(0x5a5a58), smallLampM = glow(0xfff0c8);
  const smallHalo = halo('rgba(255,236,190,.9)', 'zima-halo-klatka');
  let entranceNo = 1;
  function entrance(x, z, nx, nz, main = false, open = false) {
    const g = new THREE.Group(); g.rotation.y = Math.atan2(nx, nz);
    const add = (geo, m, px, py, pz) => { const me = new THREE.Mesh(geo, m); me.position.set(px, py, pz); g.add(me); return me; };
    if (!main) {
      add(new THREE.BoxGeometry(2.6, 0.16, 1.4), concM, 0, 0.08, 0.7);                // schodek dolny
      add(new THREE.BoxGeometry(2.2, 0.16, 0.9), concM, 0, 0.24, 0.45);               // podest
      add(new THREE.BoxGeometry(2.3, 0.04, 0.95), curbSnowM, 0, 0.33, 0.47);          // śnieg na podeście (odgarnięty na środku nie)
      add(new THREE.BoxGeometry(2.4, 0.14, 1.6), canopyM, 0, 2.7, 0.8);               // daszek
      add(new THREE.BoxGeometry(2.45, 0.16, 1.65), roofSnowM, 0, 2.85, 0.8);          // śnieg na daszku
      for (const sx of [-1.1, 1.1]) add(new THREE.BoxGeometry(0.08, 2.4, 0.08), canopyM, sx, 1.45, 1.5);   // słupki
      // schodki i podest z kolizją (da się na nich stać); lokalne (lx, lz) → świat: (lx·nz + lz·nx, −lx·nx + lz·nz)
      const solidL = (ax, ay, az, bx2, by, bz) => {
        const xs = [ax * nz + az * nx, bx2 * nz + bz * nx], zs = [-ax * nx + az * nz, -bx2 * nx + bz * nz];
        world.addBox(x + ox + Math.min(...xs), ay, z + oz + Math.min(...zs), x + ox + Math.max(...xs), by, z + oz + Math.max(...zs));
      };
      solidL(-1.3, 0, 0, 1.3, 0.16, 1.4); solidL(-1.1, 0, 0, 1.1, 0.32, 0.9);
      if (open) for (const s of [-1, 1]) {   // dwa skrzydła otwarte na zewnątrz (~100°), każde z połową tekstury drzwi
        const geo = new THREE.BoxGeometry(0.7, 2.1, 0.06), uv = geo.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 0.5 + (s < 0 ? 0 : 0.5));
        const hg = new THREE.Group(); hg.position.set(s * 0.7, 0.32, 0.03); hg.rotation.y = s * 1.75;
        const leaf = new THREE.Mesh(geo, doorM); leaf.position.set(-s * 0.35, 1.05, 0); hg.add(leaf); g.add(hg);
      }
      else add(new THREE.BoxGeometry(1.4, 2.1, 0.06), doorM, 0, 1.37, 0.03);         // drzwi
      add(new THREE.BoxGeometry(0.2, 0.3, 0.05), L(0x2a2a2c), 0.95, 1.45, 0.04);      // domofon
      add(new THREE.BoxGeometry(0.12, 0.08, 0.02), glow(0x60ff80), 0.95, 1.52, 0.07); // wyświetlacz domofonu
      add(new THREE.BoxGeometry(0.3, 0.12, 0.2), smallLampM, 0, 2.55, 0.25);          // lampka nad drzwiami
      const sp = sprite(smallHalo, 1.8); sp.position.set(0, 2.5, 0.35); g.add(sp);
      const nr = String(10 + entranceNo++);
      const nt = lin(canvasTexture('zima-nr-' + nr, 64, 32, (q, w, h) => { q.fillStyle = '#1a3a8a'; q.fillRect(0, 0, w, h); q.fillStyle = '#fff'; q.font = 'bold 20px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(nr, w / 2, h / 2 + 1); }));
      add(new THREE.PlaneGeometry(0.5, 0.25), glow(0xffffff, { map: nt }), -0.95, 2.2, 0.04);
      // ławka i kosz przy klatce
      add(new THREE.BoxGeometry(1.4, 0.06, 0.4), L(0x6a4428), 2.4, 0.45, 0.9);
      add(new THREE.BoxGeometry(1.45, 0.08, 0.42), roofSnowM, 2.4, 0.5, 0.9);
      for (const bx of [1.8, 3.0]) add(new THREE.BoxGeometry(0.06, 0.45, 0.36), canopyM, bx, 0.22, 0.9);
      add(new THREE.CylinderGeometry(0.22, 0.2, 0.7, 10), L(0x3a5a3a), -2.0, 0.35, 0.6);
      add(new THREE.CylinderGeometry(0.23, 0.23, 0.08, 10), roofSnowM, -2.0, 0.72, 0.6);
    }
    if (main) {   // główna klatka 12A: szersze drzwi z szybkami (światło z klatki) i domofon
      add(new THREE.BoxGeometry(1.7, 2.25, 0.06), doorM, 0, 1.13, 0.03);
      add(new THREE.BoxGeometry(0.2, 0.3, 0.05), L(0x2a2a2c), 1.1, 1.45, 0.04);
      add(new THREE.BoxGeometry(0.12, 0.08, 0.02), glow(0x60ff80), 1.1, 1.52, 0.07);
    }
    add(new THREE.PlaneGeometry(1.2, 14 - 3.2), stairM, 0, 3.2 + (14 - 3.2) / 2, 0.03);   // okna klatki do dachu
    g.position.set(x + ox, 0, z + oz); G.add(g);
  }
  entrance(0, -28, 0, 1, true);
  for (const x of [-18, 18]) entrance(x, -28, 0, 1, false, x === 18);   // blok A (12 otwarta: klatka i mieszkanie)
  const klatka = buildKlatka({ G, B, ox, oz, pixelTex, dither });
  for (const z of [-24, -6]) entrance(34, z, -1, 0);        // blok B
  for (const z of [-4, 20]) entrance(-52, z, 1, 0);         // blok C
  for (const x of [-14, 10, 30]) entrance(x, 40, 0, -1);    // blok D
  for (const z of [-6, 16]) entrance(52, z, -1, 0);         // blok E

  // ---------- sklep osiedlowy (Polska, lata 2000) w parterze bloku B: witryna w zielonych ramach, czerwony szyld z
  // lampkami; w środku płytki, ściany i kolumny do 1 m obite blachą ryflowaną, wyżej miętowa farba, kasetony z jarzeniówkami,
  // kasa z taśmą przy wejściu (za nią dziadek), barierki, warzywa w skrzynkach, stojak z rogalikami, paleta z wodą,
  // trzy alejki regałów z cenówkami i tablicami działów, regały przyścienne, lodówki z przeszklonymi drzwiami,
  // otwarty regał chłodniczy z nabiałem, zamrażarki z lodami, lada z wędlinami, drzwi „tylko dla personelu” ----------
  let seller = null;
  {
    const X0 = 34, X1 = 34 + SHOP.depth, ZA = SHOP.za, ZB = SHOP.zb, HI = 3.1, ZC = (ZA + ZB) / 2;
    const DZ = -9.6, DW = 0.9;   // drzwi wejściowe (środek, pół szerokości)
    const R2 = rng(2004);
    const txt = (g, t, x, y, size, col, align = 'left') => { g.font = `bold ${size}px monospace`; g.fillStyle = col; g.textBaseline = 'middle'; g.textAlign = align; g.fillText(t, x, y); };
    const IN = (c, extra = {}) => L(c, { emissive: 0x2c2c2c, ...extra });   // wnętrze jaśniejsze (jarzeniówki)
    const box = (x0, y0, z0, x1, y1, z1, m, collide = true) => B.box(x0, y0, z0, x1, y1, z1, m, { collide });
    // ---- tekstury ----
    const tileTex = pixelTex(canvasTexture('sklep2-podloga', 32, 32, (g) => {   // kremowe płytki 40 cm
      const r = rng(71);
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const v = 226 + (r() * 10 | 0); dither(g, a * 16, b * 16, 16, 16, [v, v - 8, v - 26], r, 0.35); }
      g.fillStyle = '#a89c86'; for (let k = 0; k < 32; k += 16) { g.fillRect(0, k, 32, 1); g.fillRect(k, 0, 1, 32); }
      g.fillStyle = 'rgba(120,100,80,.18)'; g.fillRect(20, 6, 4, 2); g.fillRect(5, 24, 3, 3);
    }));
    const wallTex = pixelTex(canvasTexture('sklep2-sciana', 16, 96, (g) => {   // miętowa farba, od 1 m w dół blacha ryflowana
      const r = rng(72); dither(g, 0, 0, 16, 64, [170, 214, 196], r, 0.3);
      g.fillStyle = '#9aa0a4'; g.fillRect(0, 65, 16, 31);
      for (let y = 66; y < 96; y += 4) for (let x = ((y / 4) & 1) * 2; x < 16; x += 4) { g.fillStyle = '#c4c8cc'; g.fillRect(x, y, 2, 1); g.fillStyle = '#6e7478'; g.fillRect(x + 1, y + 1, 1, 1); }
      g.fillStyle = '#5a6064'; g.fillRect(0, 64, 16, 2); g.fillStyle = 'rgba(60,50,40,.3)'; g.fillRect(0, 92, 16, 4);
    }));
    const ceilTex = pixelTex(canvasTexture('sklep2-sufit', 20, 20, (g) => { const r = rng(73); dither(g, 0, 0, 20, 20, [232, 232, 226], r, 0.25); g.fillStyle = '#a4a49c'; g.fillRect(0, 0, 20, 1); g.fillRect(0, 0, 1, 20); }));
    const pkgTex = pixelTex(canvasTexture('sklep-towar', 16, 16, (g) => {
      g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#ffffff'; g.fillRect(1, 5, 14, 6);
      g.fillStyle = '#505050'; for (let x = 3; x < 13; x += 2) g.fillRect(x, 7, 1, 2); g.fillRect(2, 13, 6, 1); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1);
    }));
    const priceTex = pixelTex(canvasTexture('sklep2-ceny', 48, 8, (g) => {   // listwa cenowa: żółte i białe cenówki
      g.fillStyle = '#e8e8e4'; g.fillRect(0, 0, 48, 8);
      for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#ffe030'; g.fillRect(k * 12 + 1, 1, 10, 6); g.fillStyle = '#1a1a1a'; g.fillRect(k * 12 + 2, 2, 5, 1); g.fillStyle = '#c81e1e'; g.fillRect(k * 12 + 6, 4, 4, 2); }
    }));
    const beltTex = pixelTex(canvasTexture('sklep2-tasma', 8, 16, (g) => { g.fillStyle = '#1e1e20'; g.fillRect(0, 0, 8, 16); g.fillStyle = '#2e2e32'; for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 8, 1); }));
    const logoTex = pixelTex(canvasTexture('sklep2-logo', 32, 32, (g) => {   // własne logo: biały krąg, czerwony koszyk
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(16, 16, 15, 0, 6.3); g.fill(); g.fillStyle = '#d0101a';
      g.fillRect(8, 13, 16, 3); g.fillRect(9, 16, 14, 7); g.fillStyle = '#ffffff'; for (let x = 11; x < 22; x += 3) g.fillRect(x, 17, 1, 5);
      g.fillStyle = '#d0101a'; g.fillRect(10, 8, 2, 5); g.fillRect(20, 8, 2, 5); g.fillRect(10, 8, 12, 2);
    }));
    const card = (tex, w, h) => { const g = new THREE.Group(), m = glow(0xffffff, { map: tex }); g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)); const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); b.rotation.y = Math.PI; g.add(b); return g; };   // napis czytelny z obu stron
    const pixelText = (key, w, h, bg, lines) => pixelTex(canvasTexture(key, w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); for (const [t, x, y, sz, c, al] of lines) txt(g, t, x, y, sz, c, al); }));
    // ---- podłoga, ściany, sufit ----
    B.flat(X0, ZA, X1, ZB, 0.03, IN(0xffffff, { map: tileTex }), 0.8);
    const wallM = IN(0xffffff, { map: wallTex, side: THREE.DoubleSide });
    const wallP = (xa, za, xb, zb, hh = HI) => {
      const len = Math.hypot(xb - xa, zb - za), gm = new THREE.PlaneGeometry(len, hh), uv = gm.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * len * 1.2, uv.getY(k) * hh / HI);
      at(new THREE.Mesh(gm.rotateY(-Math.atan2(zb - za, xb - xa)), wallM), (xa + xb) / 2, hh / 2, (za + zb) / 2);
    };
    wallP(X0, ZA + 0.01, X1, ZA + 0.01); wallP(X0, ZB - 0.01, X1, ZB - 0.01); wallP(X1 - 0.01, ZA, X1 - 0.01, ZB);
    for (const [cx, cz] of [[38.45, -19.4], [38.45, -15.6]]) {   // kolumny (schowane w czołach regałów, nie zawężają przejść)
      const c = 0.26; wallP(cx - c, cz - c, cx + c, cz - c); wallP(cx - c, cz + c, cx + c, cz + c); wallP(cx - c, cz - c, cx - c, cz + c); wallP(cx + c, cz - c, cx + c, cz + c);
      B.solid(cx - c, 0, cz - c, cx + c, HI, cz + c);
    }
    { const gm = new THREE.PlaneGeometry(X1 - X0, ZB - ZA).rotateX(Math.PI / 2), uv = gm.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (X1 - X0) / 0.6, uv.getY(k) * (ZB - ZA) / 0.6); at(new THREE.Mesh(gm, IN(0xffffff, { map: ceilTex })), (X0 + X1) / 2, HI, ZC); }
    const lampG = [], lampFrame = [];
    for (let x = 35.2; x < X1 - 0.6; x += 2.4) for (let z = ZA + 1.5; z < ZB - 0.8; z += 3) {   // jarzeniówki (panele w kasetonach)
      lampG.push(new THREE.BoxGeometry(1.15, 0.03, 0.55).translate(x, HI - 0.02, z));
      lampFrame.push(new THREE.BoxGeometry(1.22, 0.02, 0.62).translate(x, HI - 0.012, z));
    }
    at(new THREE.Mesh(mergeGeometries(lampFrame), L(0xd0d0c8)), 0, 0, 0);
    at(new THREE.Mesh(mergeGeometries(lampG), glow(0xf6faff)), 0, 0, 0);
    for (const [x, z] of [[36, -20], [41, -10.5], [43.5, -19]]) box(x - 0.3, HI - 0.015, z - 0.3, x + 0.3, HI - 0.005, z + 0.3, IN(0xc8c8c0), false);   // kratki wentylacji
    { const cam = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6, 0, 6.3, Math.PI / 2, Math.PI / 2), L(0x1a1a1e)); at(cam, 35.0, HI - 0.01, -12.4); }   // kamera (kopułka)
    for (const [x, z] of [[37, -15], [41.8, -15]]) { const pl = new THREE.PointLight(0xf0f6ff, 6, 13, 1.1); at(pl, x, 2.7, z); }
    // ---- witryna od parkingu: zielone ramy, murek z płytek, szyby, drzwi (jedno skrzydło otwarte) ----
    const greenM = L(0x1e8a2e), glassShopM = new THREE.MeshLambertMaterial({ color: 0x9ab4c4, transparent: true, opacity: 0.26, emissive: 0x101820, depthWrite: false });
    const tilesOutTex = pixelTex(canvasTexture('sklep2-murek', 16, 16, (g) => { const r = rng(74); dither(g, 0, 0, 16, 16, [214, 208, 198], r, 0.3); g.fillStyle = '#8a8478'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 8, 16, 1); g.fillRect(0, 0, 1, 16); }));
    const segs = [[ZA, DZ - DW], [DZ + DW, ZB]];
    for (const [za, zb] of segs) {
      box(X0 - 0.14, 0, za, X0 + 0.02, 0.6, zb, L(0xffffff, { map: tilesOutTex }), false);
      box(X0 - 0.07, 0.6, za + 0.05, X0 - 0.05, 2.7, zb - 0.05, glassShopM, false);
      B.solid(X0 - 0.14, 0, za, X0 + 0.04, 2.75, zb);
      const n = Math.max(1, Math.round((zb - za) / 1.6));
      for (let k = 0; k <= n; k++) { const z = za + (zb - za) * k / n; box(X0 - 0.12, 0.6, z - 0.05, X0, 2.72, z + 0.05, greenM, false); }
      box(X0 - 0.12, 0.58, za, X0, 0.66, zb, greenM, false); box(X0 - 0.12, 2.68, za, X0, 2.76, zb, greenM, false);
    }
    box(X0 - 0.1, 2.76, ZA, X0, HI + 0.2, ZB, L(0x8a8c88), false);                         // pas nad witryną
    for (const z of [DZ - DW, DZ + DW]) box(X0 - 0.14, 0, z - 0.06, X0, 2.76, z + 0.06, greenM);
    box(X0 - 0.14, 2.4, DZ - DW, X0, 2.48, DZ + DW, greenM, false);
    box(X0 - 0.08, 2.48, DZ - DW + 0.05, X0 - 0.05, 2.7, DZ + DW - 0.05, glassShopM, false);
    const leaf = (hinge, sgn, open) => {
      const g = new THREE.Group(); g.position.set(X0 - 0.07 + ox, 0, hinge + oz); g.rotation.y = open * sgn;
      const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); g.add(me); };
      const wz = -sgn * DW / 2;
      add(new THREE.BoxGeometry(0.04, 2.3, DW - 0.06), glassShopM, 0, 1.2, wz);
      for (const [y, hh] of [[0.06, 0.12], [2.33, 0.1], [1.0, 0.07]]) add(new THREE.BoxGeometry(0.07, hh, DW - 0.02), greenM, 0, y, wz);
      for (const dz of [-1, 1]) add(new THREE.BoxGeometry(0.07, 2.4, 0.06), greenM, 0, 1.2, wz + dz * (DW / 2 - 0.03));
      add(new THREE.BoxGeometry(0.1, 0.4, 0.04), L(0xc8c8c8), -0.06, 1.1, wz - sgn * DW * 0.32);
      G.add(g);
    };
    leaf(DZ - DW, -1, 1.4); leaf(DZ + DW, 1, 1.4);
    box(X0 - 0.7, 0, DZ - 1.1, X0 - 0.14, 0.08, DZ + 1.1, L(0x8a8478), false);                 // próg / stopień
    box(X0 + 0.15, 0.035, DZ - 0.75, X0 + 1.4, 0.045, DZ + 0.75, IN(0x3a3632), false);        // wycieraczka
    const sticker = (tex, w, h, x, y, z, ry = -Math.PI / 2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(ry), L(0xffffff, { map: tex, emissive: 0x262626 })); at(m, x, y, z); return m; };
    sticker(pixelText('sklep2-promo', 64, 40, '#ffe020', [['PROMOCJA', 32, 7, 10, '#d81e1e', 'center'], ['-30%', 32, 26, 16, '#d81e1e', 'center']]), 0.8, 0.5, X0 - 0.08, 1.9, ZA + 1.6);
    sticker(pixelText('sklep2-pieczywo', 64, 32, '#f0d8a0', [['ŚWIEŻE', 32, 9, 10, '#6a3010', 'center'], ['PIECZYWO', 32, 21, 10, '#6a3010', 'center']]), 0.6, 0.3, X0 - 0.08, 1.7, ZA + 5.2);
    sticker(pixelText('sklep2-cola', 48, 64, '#d81e1e', [['ZIMNE', 24, 12, 10, '#ffffff', 'center'], ['NAPOJE', 24, 26, 10, '#ffffff', 'center'], ['2,49 zł', 24, 48, 10, '#ffe030', 'center']]), 0.45, 0.6, X0 - 0.08, 1.4, ZA + 9.2);
    // szyld: czerwona skrzynka, logo + napis, lampki na wysięgnikach, drugie logo nad drzwiami
    box(X0 - 0.4, 2.95, ZA - 0.2, X0, 3.55, ZB + 0.2, L(0xb8141e), false);
    box(X0 - 0.42, 2.93, ZA - 0.2, X0 - 0.38, 2.97, ZB + 0.2, L(0xe8e8e8), false);
    const signT = pixelText('sklep2-szyld', 192, 24, '#b8141e', [['SKLEP SPOŻYWCZY', 96, 13, 17, '#ffffff', 'center']]);
    sticker(signT, 8.4, 1.05, X0 - 0.41, 3.25, ZC - 1.2).material = glow(0xffffff, { map: signT });
    for (const z of [ZC - 6.3, DZ]) { const m = sticker(logoTex, 0.62, 0.62, X0 - 0.42, 3.25, z); m.material = glow(0xffffff, { map: logoTex, transparent: true }); }
    const signHalo = halo('rgba(255,250,235,.95)', 'sklep-halo');
    for (let k = 0; k < 7; k++) {
      const z = ZA + 0.6 + k * (ZB - ZA - 1.2) / 6;
      box(X0 - 0.8, 3.56, z - 0.025, X0 - 0.38, 3.6, z + 0.025, L(0x2a2a2a), false);
      box(X0 - 0.86, 3.5, z - 0.06, X0 - 0.74, 3.57, z + 0.06, glow(0xfff6e0), false);
      const sp = sprite(signHalo, 0.9); sp.position.set(X0 - 0.8 + ox, 3.5, z + oz); G.add(sp);
    }
    { const sp = sprite(signHalo, 11); sp.material.opacity = 0.22; sp.position.set(X0 - 1.2 + ox, 1.4, ZC + oz); G.add(sp); }
    // ---- towar (instancje) ----
    const boxes = [], bottles = [], cans = [], fruit = [], rails = [];
    const PK = [0xd82a2a, 0xf0c020, 0x2a6ad8, 0x30a040, 0xf07a20, 0xe8e8e0, 0x8a3ab0, 0x6a3a1a, 0x20a0b0, 0xc8a060, 0xe86aa0];
    const BT = [0x2a6a2a, 0x6a3a12, 0xc8e0e8, 0xd84020, 0xf0f0f0, 0xe0c020, 0x3a8ad8];
    const UPV = new THREE.Vector3(0, 1, 0);
    const M4 = (x, y, z, sx, sy, sz, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x + ox, y, z + oz), new THREE.Quaternion().setFromAxisAngle(UPV, ry), new THREE.Vector3(sx, sy, sz));
    // jedna półka: wzdłuż osi (ax 'x' | 'z') od a0 do a1, środek głębokości d, głębokość dd, wysokość y, rodzaj towaru
    const fill = (ax, a0, a1, d, dd, y, kind, maxH = 0.32) => {
      let a = a0 + 0.03;
      const PAL = kind === 'chem' ? [0xf0f0f0, 0x3a8ad8, 0xf07a20, 0x30a040, 0xe86aa0] : kind === 'dairy' ? [0xf4f4f0, 0x3a6ad8, 0xf0f0f0, 0xe8d040, 0xd84a7a] : kind === 'sweet' ? [0x6a3a1a, 0xd82a2a, 0x8a3ab0, 0xf0c020, 0x2a6ad8] : PK;
      while (a < a1 - 0.06) {
        const t = kind === 'drinks' ? (R2() < 0.6 ? 'b' : 'c') : kind === 'alko' ? 'b' : kind === 'cans' ? 'c' : kind === 'mix' && R2() < 0.15 ? 'c' : 'p';
        const w = t === 'b' ? 0.085 : t === 'c' ? 0.075 : kind === 'dairy' ? 0.08 + R2() * 0.05 : 0.07 + R2() * 0.14;
        if (a + w > a1 - 0.02) break;
        const run = 1 + (R2() * 4 | 0);   // kilka sztuk tego samego obok siebie (jak na półce)
        const col = t === 'b' ? (kind === 'alko' ? (R2() < 0.6 ? 0xd8eef4 : 0x8a4a1a) : BT[(R2() * BT.length) | 0]) : PAL[(R2() * PAL.length) | 0];
        const hh = t === 'b' ? Math.min(maxH, 0.28 + R2() * 0.06) : t === 'c' ? 0.12 : Math.min(maxH, kind === 'dairy' ? 0.1 + R2() * 0.12 : 0.1 + R2() * 0.2);
        for (let q = 0; q < run && a + w < a1 - 0.02; q++, a += w + 0.008) {
          const ca = a + w / 2;
          if (t === 'p') { const [px, pz, sx, sz] = ax === 'x' ? [ca, d, w, dd] : [d, ca, dd, w]; boxes.push([M4(px, y + hh / 2, pz, sx, hh, sz), col]); }
          else for (let r = 0; r < 2; r++) { const dq = d + (r - 0.5) * dd * 0.5; const [px, pz] = ax === 'x' ? [ca, dq] : [dq, ca]; (t === 'b' ? bottles : cans).push([M4(px, y, pz, 1, t === 'b' ? hh : 1, 1), col]); }
        }
        a += 0.015;
      }
    };
    const rail = (ax, a0, a1, d, y, face) => {   // listwa z cenówkami na krawędzi półki (face: +1/−1 = w którą stronę)
      const len = a1 - a0, gm = new THREE.PlaneGeometry(len, 0.045), uv = gm.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * len / 0.6);
      if (ax === 'x') { if (face < 0) gm.rotateY(Math.PI); gm.translate((a0 + a1) / 2, y, d); }
      else { gm.rotateY(face > 0 ? Math.PI / 2 : -Math.PI / 2); gm.translate(d, y, (a0 + a1) / 2); }
      rails.push(gm);
    };
    const steelG = [];   // konstrukcje regałów (jasnoszary metal)
    const SB = (x0, y0, z0, x1, y1, z1) => steelG.push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    // regał przyścienny wzdłuż osi x przy ścianie z = zw, głębokość dd w stronę sklepu (dir = +1 / −1)
    const wallUnit = (xa, xb, zw, dir, levels, kinds) => {
      const z0 = zw, z1 = zw + dir * 0.5, zm = (z0 + z1) / 2, top = 0.15 + levels * 0.36;
      SB(xa, 0, Math.min(z0, z1), xb, 0.12, Math.max(z0, z1)); SB(xa, 0, z0 - dir * 0.02, xb, top + 0.25, z0);
      for (const x of [xa, xb]) SB(x - 0.02, 0, Math.min(z0, z1), x + 0.02, top, Math.max(z0, z1));
      for (let l = 0; l < levels; l++) { const y = 0.15 + l * 0.36; SB(xa, y - 0.02, Math.min(z0, z1), xb, y, Math.max(z0, z1)); fill('x', xa, xb, zm, 0.38, y, kinds[l % kinds.length]); rail('x', xa, xb, z1 + dir * 0.005, y - 0.03, dir); }
      B.solid(xa, 0, Math.min(z0, z1), xb, top, Math.max(z0, z1));
    };
    // regał dwustronny (alejka) wzdłuż x, środek z = zc
    const gondola = (xa, xb, zc, kinds, label) => {
      const levels = 4, top = 0.15 + levels * 0.36;
      SB(xa, 0, zc - 0.45, xb, 0.12, zc + 0.45); SB(xa, 0, zc - 0.02, xb, top + 0.1, zc + 0.02);
      for (const x of [xa, xb]) SB(x - 0.02, 0, zc - 0.45, x + 0.02, top, zc + 0.45);
      for (let l = 0; l < levels; l++) {
        const y = 0.15 + l * 0.36;
        for (const s of [-1, 1]) { SB(xa, y - 0.02, Math.min(zc, zc + s * 0.45), xb, y, Math.max(zc, zc + s * 0.45)); fill('x', xa, xb, zc + s * 0.23, 0.36, y, kinds[(l + (s > 0 ? 1 : 0)) % kinds.length]); rail('x', xa, xb, zc + s * 0.455, y - 0.03, s); }
      }
      // czoło regału (od wejścia): promocja w kartonach
      SB(xa - 0.5, 0, zc - 0.45, xa, 0.1, zc + 0.45);
      for (let k = 0; k < 6; k++) boxes.push([M4(xa - 0.25, 0.1 + 0.15 + (k >> 1) * 0.3, zc - 0.22 + (k & 1) * 0.44, 0.42, 0.28, 0.4), [0xf0c020, 0xd82a2a, 0x2a6ad8][k % 3]]);
      B.solid(xa - 0.5, 0, zc - 0.46, xb, top, zc + 0.46);
      hangSign(label, (xa + xb) / 2, zc, 'x');
    };
    const hangG = [];
    const hangSign = (label, x, z, ax, bg = '#c8141e', fg = '#ffffff') => {   // tablica działu na dwóch drutach
      const t = pixelText('sklep2-tab-' + label, 96, 20, bg, [[label, 48, 11, 12, fg, 'center']]);
      const m = card(t, 1.6, 0.34);
      if (ax === 'z') m.rotation.y = Math.PI / 2;
      at(m, x, HI - 0.62, z);
      for (const e of [-0.7, 0.7]) { const [wx, wz] = ax === 'x' ? [x + e, z] : [x, z + e]; hangG.push(new THREE.BoxGeometry(0.008, 0.45, 0.008).translate(wx, HI - 0.23, wz)); }
    };
    // alejki
    gondola(39.2, 42.4, -19.4, ['sweet', 'mix', 'cans'], 'SŁODYCZE • MAKARONY');
    gondola(39.2, 42.4, -15.6, ['chem', 'mix'], 'CHEMIA');
    wallUnit(36.2, 44.4, ZA + 0.01, 1, 5, ['mix', 'sweet', 'mix', 'cans']);    // pod lewą ścianą
    hangSign('SPOŻYWCZE', 40.3, ZA + 0.9, 'x');
    // lodówki z przeszklonymi drzwiami pod tylną ścianą (napoje), podświetlone
    const FD = 0.78, fz0 = ZA + 0.6, nF = 7;
    for (let k = 0; k < nF; k++) {
      const z0 = fz0 + k * FD, z1 = z0 + FD, xb = X1 - 0.02, xa = X1 - 0.8;
      box(xa, 0, z0, xb, 2.15, z0 + 0.04, IN(0x2a2a2c), false); box(xa, 2.0, z0, xb, 2.3, z1, IN(0x2a2a2c), false);
      box(xa, 0, z0, xb, 0.18, z1, IN(0x2a2a2c), false);
      box(xb - 0.06, 0.18, z0 + 0.02, xb - 0.03, 2.0, z1 - 0.02, glow(0xe8f2ff), false);          // podświetlone plecy
      box(xa - 0.02, 0.18, z0 + 0.03, xa, 2.0, z1 - 0.03, glassShopM, false);                    // drzwi
      box(xa - 0.04, 0.2, z0 + 0.03, xa - 0.02, 1.98, z0 + 0.07, IN(0x2a2a2c), false);
      box(xa - 0.08, 0.9, z1 - 0.12, xa - 0.04, 1.3, z1 - 0.09, IN(0xc8c8c8), false);              // uchwyt
      for (let l = 0; l < 5; l++) { const y = 0.22 + l * 0.36; SB(xa + 0.04, y - 0.02, z0 + 0.04, xb - 0.06, y, z1 - 0.04); fill('z', z0 + 0.04, z1 - 0.04, (xa + xb) / 2, 0.5, y, 'drinks'); }
    }
    box(X1 - 0.82, 2.3, fz0, X1 - 0.02, 2.62, fz0 + nF * FD, glow(0xffffff, { map: pixelText('sklep2-napoje', 128, 16, '#1a5ab8', [['NAPOJE  •  WODA  •  SOKI  •  PIWO', 64, 9, 9, '#ffffff', 'center']]) }), false);
    B.solid(X1 - 0.85, 0, fz0, X1, 2.62, fz0 + nF * FD);
    // drzwi zaplecza
    const sz0 = fz0 + nF * FD + 0.25;
    box(X1 - 0.06, 0, sz0, X1 - 0.02, 2.1, sz0 + 0.9, IN(0x8a8c90), false);
    sticker(pixelText('sklep2-personel', 64, 24, '#ffffff', [['TYLKO DLA', 32, 7, 9, '#c81e1e', 'center'], ['PERSONELU', 32, 17, 9, '#c81e1e', 'center']]), 0.5, 0.19, X1 - 0.07, 1.6, sz0 + 0.45, Math.PI / 2);
    // lada z wędlinami i serami w prawym tylnym rogu (za nią półki i krajalnica)
    const lz0 = sz0 + 1.2, lz1 = ZB - 0.2, lx0 = X1 - 2.0, lx1 = X1 - 1.3;
    box(lx0, 0, lz0, lx1, 0.85, lz1, IN(0xe8e8e4));
    box(lx0 - 0.04, 0.05, lz0, lx0, 0.75, lz1, IN(0x8a2a22), false);
    box(lx0 + 0.02, 0.85, lz0, lx0 + 0.06, 1.3, lz1, glassShopM, false);
    box(lx0, 1.3, lz0, lx1, 1.34, lz1, IN(0xd0d0cc), false);
    box(lx0 + 0.1, 0.87, lz0 + 0.05, lx1 - 0.05, 0.89, lz1 - 0.05, glow(0xfff2e4), false);
    B.solid(lx0, 0, lz0, lx1, 1.34, lz1);
    for (let k = 0; k * 0.3 < lz1 - lz0 - 0.3; k++) {
      const z = lz0 + 0.25 + k * 0.3;
      if (k % 3 === 2) boxes.push([M4(lx0 + 0.4, 0.95, z, 0.22, 0.1, 0.2), 0xf0c840]);
      else fruit.push([new THREE.Matrix4().compose(new THREE.Vector3(lx0 + 0.35 + ox, 0.95, z + oz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), new THREE.Vector3(0.06, 0.14, 0.06)), [0xb83a3a, 0x8a3a2a, 0xd88080][k % 3]]);
    }
    box(lx1 + 0.3, 0, lz0, X1 - 0.03, 1.8, lz1, L(0xdedede), false);
    for (let l = 0; l < 3; l++) { const y = 0.9 + l * 0.32; fill('z', lz0, lz1, X1 - 0.3, 0.4, y, 'cans'); }
    { const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 16).rotateX(Math.PI / 2), L(0xd8d8d8)); at(sl, lx1 + 0.15, 1.05, lz0 + 0.5); box(lx1 + 0.05, 0.85, lz0 + 0.35, lx1 + 0.28, 0.92, lz0 + 0.7, L(0xe0e0e0), false); }
    box(lx0 + 0.15, 1.34, lz0 + 0.3, lx0 + 0.5, 1.4, lz0 + 0.65, IN(0xf0f0ec), false);         // waga
    box(lx0 + 0.15, 1.4, lz0 + 0.55, lx0 + 0.22, 1.6, lz0 + 0.65, IN(0xe0e0dc), false);
    hangSign('WĘDLINY • SERY', lx0 + 0.3, (lz0 + lz1) / 2, 'z', '#1e8a2e');
    // otwarty regał chłodniczy z nabiałem pod prawą ścianą
    const dx0 = 37.8, dx1 = lx0 - 0.3;
    box(dx0, 0, ZB - 0.85, dx1, 0.3, ZB - 0.02, IN(0xe8e8e4));
    box(dx0, 0, ZB - 0.25, dx1, 2.2, ZB - 0.02, IN(0xe8e8e4), false);
    box(dx0, 2.0, ZB - 0.9, dx1, 2.2, ZB - 0.25, IN(0xe8e8e4), false);
    box(dx0, 1.98, ZB - 0.85, dx1, 2.0, ZB - 0.3, glow(0xf0f8ff), false);
    box(dx0, 2.2, ZB - 0.92, dx1, 2.45, ZB - 0.88, glow(0xffffff, { map: pixelText('sklep2-nabial', 96, 16, '#3a7ad8', [['NABIAŁ  •  JOGURTY  •  MLEKO', 48, 9, 9, '#ffffff', 'center']]) }), false);
    for (const x of [dx0, dx1]) box(x - 0.02, 0, ZB - 0.9, x + 0.02, 2.2, ZB - 0.02, IN(0xd8d8d4), false);
    for (let l = 0; l < 4; l++) { const y = 0.32 + l * 0.38; SB(dx0, y - 0.02, ZB - 0.75 + l * 0.08, dx1, y, ZB - 0.25); fill('x', dx0, dx1, ZB - 0.48 + l * 0.04, 0.4 - l * 0.06, y, 'dairy', 0.24); rail('x', dx0, dx1, ZB - 0.755 + l * 0.08, y - 0.03, -1); }
    B.solid(dx0, 0, ZB - 0.9, dx1, 2.2, ZB);
    // zamrażarki z lodami (na środku, przy nabiale)
    const iceTex = pixelText('sklep2-lody', 64, 16, '#1a6ad8', [['LODY', 32, 9, 12, '#ffffff', 'center']]);
    for (const [xa, xb] of [[39.4, 40.6], [40.6, 41.8]]) {
      const za = -11.9, zb = -11.1;
      box(xa, 0, za, xb, 0.85, zb, IN(0xf4f4f0));
      box(xa + 0.05, 0.85, za + 0.05, xb - 0.05, 0.88, zb - 0.05, IN(0xb8d8f0, { transparent: true, opacity: 0.5 }), false);
      for (const z of [za - 0.006, zb + 0.006]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa - 0.1, 0.4), glow(0xffffff, { map: iceTex })); if (z < za) m.rotation.y = Math.PI; at(m, (xa + xb) / 2, 0.45, z); }
      for (let k = 0; k < 10; k++) boxes.push([M4(xa + 0.15 + (k % 5) * 0.22, 0.8, za + 0.2 + (k / 5 | 0) * 0.38, 0.18, 0.06, 0.3), [0xf0e8d0, 0xd84a7a, 0x6a3a1a, 0x4a9ad8, 0x30a040][k % 5]]);
    }
    // warzywa i owoce: zielone stojaki ze skrzynkami (pochylone), ceny na patyczkach
    const vegM = L(0x2a8a3a), crateM = IN(0xb8884a);
    const VEG = [[0xf08a10, 0.045], [0xd8202a, 0.04], [0xc8a060, 0.045], [0x6ab030, 0.08], [0xf0d020, 0.04], [0x7a3a8a, 0.035]];
    for (const [cx, cz] of [[35.5, -21.3], [35.5, -19.3]]) {
      box(cx - 0.6, 0, cz - 0.8, cx + 0.6, 0.6, cz + 0.8, vegM);
      for (let k = 0; k < 4; k++) {
        const qx = cx - 0.3 + (k & 1) * 0.6, qz = cz - 0.4 + (k >> 1) * 0.8, [col, r] = VEG[(k + (cz > -20 ? 2 : 0)) % VEG.length];
        box(qx - 0.28, 0.6, qz - 0.38, qx + 0.28, 0.78, qz + 0.38, crateM, false);
        for (let i = 0; i < 18; i++) fruit.push([new THREE.Matrix4().compose(new THREE.Vector3(qx - 0.22 + (i % 6) * 0.088 + ox, 0.78 + (i % 3) * 0.02, qz - 0.3 + (i / 6 | 0) * 0.22 + R2() * 0.05 + oz), new THREE.Quaternion(), new THREE.Vector3(r, r * 0.9, r)), col]);
        box(qx + 0.25, 0.78, qz - 0.03, qx + 0.27, 0.98, qz - 0.01, L(0x6a4a2a), false);
        box(qx + 0.2, 0.96, qz - 0.1, qx + 0.32, 1.04, qz + 0.06, L(0xffe030), false);
      }
    }
    hangSign('WARZYWA • OWOCE', 35.5, -20.3, 'x', '#1e8a2e');
    // stojak z rogalikami (czerwony, druciany, jak na zdjęciu) i paleta z wodą „AKCJA!”
    { const sx = 34.65, sz = -16.6;
      box(sx - 0.03, 0, sz - 0.4, sx + 0.03, 2.1, sz - 0.34, L(0x1a1a1a), false); box(sx - 0.03, 0, sz + 0.34, sx + 0.03, 2.1, sz + 0.4, L(0x1a1a1a), false);
      box(sx - 0.3, 0, sz - 0.42, sx + 0.3, 0.05, sz + 0.42, L(0x1a1a1a));
      box(sx - 0.04, 1.75, sz - 0.45, sx + 0.04, 2.2, sz + 0.45, L(0xc8141e), false);
      for (let l = 0; l < 6; l++) { box(sx - 0.2, 0.28 + l * 0.27, sz - 0.38, sx - 0.17, 0.34 + l * 0.27, sz + 0.38, L(0xc8141e), false); for (let k = 0; k < 4; k++) boxes.push([M4(sx - 0.08, 0.36 + l * 0.27, sz - 0.28 + k * 0.19, 0.06, 0.22, 0.17, 0.3), [0xd82a2a, 0xf0d020, 0x2a5ad8, 0x30b0c0, 0x8a2a8a][(l + k) % 5]]); }
      B.solid(sx - 0.3, 0, sz - 0.45, sx + 0.3, 2.2, sz + 0.45); }
    { const px = 35.95, pz = -16.6;   // paleta z wodą
      box(px - 0.6, 0, pz - 0.5, px + 0.6, 0.14, pz + 0.5, IN(0xb89060));
      for (let l = 0; l < 3; l++) for (let k = 0; k < 6; k++) boxes.push([M4(px - 0.4 + (k % 3) * 0.4, 0.14 + 0.16 + l * 0.32, pz - 0.24 + (k / 3 | 0) * 0.48, 0.38, 0.3, 0.46), 0x9ad0f0]);
      B.solid(px - 0.6, 0, pz - 0.5, px + 0.6, 1.1, pz + 0.5);
      const t = pixelText('sklep2-akcja', 64, 32, '#ffe020', [['AKCJA!', 32, 11, 13, '#d81e1e', 'center'], ['6 x 1,5 L', 32, 25, 9, '#1a1a1a', 'center']]);
      const m = card(t, 0.7, 0.35); m.rotation.y = Math.PI / 2; at(m, px, 1.35, pz);
      box(px - 0.01, 1.05, pz - 0.01, px + 0.01, 1.18, pz + 0.01, L(0x2a2a2a), false); }
    for (const [x, z, l] of [[40.8, -17.5, 'AKCJA!'], [40.8, -13.5, 'AKCJA!']]) hangSign(l, x, z, 'z', '#ffe020', '#d81e1e');
    // ---- kasa przy wejściu: lada z taśmą, kasa fiskalna z monitorem, terminal, krzesło, stojak z gumami; barierki ----
    const kx0 = 35.0, kx1 = 37.3, kz0 = -12.75, kz1 = -12.05;
    box(kx0, 0, kz0, kx1, 0.82, kz1, IN(0xd8d8d4));
    box(kx0, 0.05, kz1, kx1, 0.75, kz1 + 0.01, IN(0xc81e1e), false);
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.5).rotateX(-Math.PI / 2), IN(0xffffff, { map: beltTex })); const uv = m.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2, uv.getY(k) * 12); at(m, kx1 - 0.85, 0.825, (kz0 + kz1) / 2 + 0.05); }
    box(kx1 - 1.65, 0.82, kz0 + 0.06, kx1 - 1.6, 0.86, kz1, L(0x8a8c90), false);                // koniec taśmy
    box(kx0 + 0.15, 0.82, kz0 + 0.1, kx0 + 0.55, 0.95, kz0 + 0.5, L(0x3a3a3e), false);            // kasa fiskalna
    // radio kasjera (gra piosenkę użytkownika — main.js): obudowa, głośnik, skala, antena
    box(kx0 + 0.05, 0.82, kz1 - 0.17, kx0 + 0.45, 1.04, kz1 - 0.03, L(0x5a2a22), false);
    box(kx0 + 0.08, 0.86, kz1 - 0.03, kx0 + 0.24, 1.0, kz1 - 0.025, L(0x1c1c1c), false);
    box(kx0 + 0.28, 0.95, kz1 - 0.03, kx0 + 0.42, 0.99, kz1 - 0.025, glow(0xffc060), false);
    at(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 4).rotateZ(-0.5), L(0xb8bec4)), kx0 + 0.52, 1.25, kz1 - 0.1);
    SHOP.radio = new THREE.Vector3(kx0 + 0.25 + ox, 0.95, kz1 - 0.1 + oz);
    box(kx0 + 0.2, 0.95, kz0 + 0.15, kx0 + 0.5, 0.99, kz0 + 0.4, L(0x2a2a2e), false);
    box(kx0 + 0.3, 0.99, kz0 + 0.12, kx0 + 0.34, 1.08, kz0 + 0.16, glow(0x50ff80), false);
    box(kx0 + 0.7, 0.82, kz0 + 0.05, kx0 + 0.76, 1.1, kz0 + 0.11, L(0x2a2a2a), false);            // monitor na nóżce
    box(kx0 + 0.55, 1.1, kz0 + 0.03, kx0 + 0.95, 1.38, kz0 + 0.08, L(0x2a2a2a), false);
    box(kx0 + 0.58, 1.13, kz0 + 0.081, kx0 + 0.92, 1.35, kz0 + 0.085, glow(0x3a6ab8), false);
    box(kx0 + 0.15, 0.82, kz1 - 0.2, kx0 + 0.26, 0.86, kz1 - 0.05, L(0x2a2a2e), false);           // terminal
    box(kx0 + 0.17, 0.86, kz1 - 0.18, kx0 + 0.24, 0.87, kz1 - 0.12, glow(0x8ad8ff), false);
    box(kx0 + 0.3, 0, kz0 - 0.95, kx0 + 0.7, 0.5, kz0 - 0.55, L(0x2a2a3a));                       // krzesło
    box(kx0 + 0.3, 0.5, kz0 - 0.98, kx0 + 0.7, 0.95, kz0 - 0.93, L(0x2a2a3a), false);
    box(kx0 - 0.1, 0, kz0 - 1.5, kx0 + 1.6, 1.9, kz0 - 1.4, IN(0xe8e8e4));                         // ścianka za kasą
    for (let l = 0; l < 3; l++) fill('x', kx0, kx0 + 1.5, kz0 - 1.3, 0.16, 0.9 + l * 0.32, 'sweet', 0.12);   // papierosy/słodycze za kasą (półeczki)
    for (let l = 0; l < 3; l++) SB(kx0, 0.88 + l * 0.32, kz0 - 1.4, kx0 + 1.5, 0.9 + l * 0.32, kz0 - 1.2);
    { const gx = kx1 + 0.25, gz = (kz0 + kz1) / 2;   // stojak z gumami i batonami przy kasie
      box(gx - 0.2, 0, gz - 0.3, gx + 0.2, 0.05, gz + 0.3, L(0x2a2a2a));
      for (let l = 0; l < 5; l++) for (let k = 0; k < 4; k++) boxes.push([M4(gx, 0.25 + l * 0.22, gz - 0.21 + k * 0.14, 0.18, 0.06, 0.12), PK[(l * 4 + k) % PK.length]]);
      box(gx - 0.02, 0, gz - 0.02, gx + 0.02, 1.3, gz + 0.02, L(0x8a8c90), false); }
    B.solid(kx0, 0, kz0, kx1 + 0.45, 1.0, kz1);
    B.solid(kx0 - 0.1, 0, kz0 - 1.5, kx0 + 1.6, 1.9, kz0 - 1.4);
    { const m = card(pixelText('sklep2-dzieki', 128, 24, '#c8141e', [['DZIĘKUJEMY ZA ZAKUPY!', 64, 13, 10, '#ffffff', 'center']]), 1.9, 0.36); m.rotation.y = -Math.PI / 2; at(m, X0 + 0.25, 2.65, DZ - 0.4); }
    { const t = pixelText('sklep2-wyjscie', 48, 16, '#1a9a3a', [['WYJŚCIE', 24, 9, 10, '#ffffff', 'center']]); const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.48), [glow(0xffffff, { map: t }), glow(0xffffff, { map: t }), glow(0x1a9a3a), glow(0x1a9a3a), glow(0x1a9a3a), glow(0x1a9a3a)]); at(m, X0 + 0.12, 2.62, DZ); }
    for (let k = 0; k < 6; k++) box(X0 + 0.25, k * 0.13, ZB - 0.75, X0 + 0.75, k * 0.13 + 0.11, ZB - 0.3, L(0xd82a2a), false);   // koszyki
    B.solid(X0 + 0.25, 0, ZB - 0.75, X0 + 0.75, 0.8, ZB - 0.3);
    box(X0 + 0.9, 0, ZB - 0.8, X0 + 1.7, 2.0, ZB - 0.05, L(0xd8282a));                          // czerwona lodówka przy wejściu
    box(X0 + 0.92, 0.15, ZB - 0.82, X0 + 1.68, 1.75, ZB - 0.8, IN(0xb8e0f0, { transparent: true, opacity: 0.45, emissive: 0x6a8a98 }), false);
    for (let l = 0; l < 4; l++) fill('x', X0 + 0.95, X0 + 1.65, ZB - 0.45, 0.5, 0.2 + l * 0.38, 'drinks');
    { const t = pixelText('sklep2-zimne', 64, 16, '#d8282a', [['ZIMNE NAPOJE', 32, 9, 9, '#ffffff', 'center']]); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.2), glow(0xffffff, { map: t })); m.rotation.y = Math.PI; at(m, X0 + 1.3, 1.88, ZB - 0.815); }
    box(X0 + 0.05, 0.6, ZA + 0.2, X0 + 0.15, 1.2, ZA + 0.35, L(0xc81e1e), false);                // gaśnica
    // ---- instancje ----
    const pkgM = IN(0xffffff, { map: pkgTex }), btlM = new THREE.MeshPhongMaterial({ color: 0xffffff, emissive: 0x262626, shininess: 80, specular: 0x666666 });
    const btlG = new THREE.LatheGeometry([[0, 0], [0.035, 0], [0.036, 0.6], [0.02, 0.75], [0.013, 0.8], [0.013, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
    const canG = new THREE.CylinderGeometry(0.032, 0.032, 0.12, 10).translate(0, 0.06, 0);
    for (const [arr, geo, mat] of [[boxes, new THREE.BoxGeometry(1, 1, 1), pkgM], [bottles, btlG, btlM], [cans, canG, btlM], [fruit, new THREE.SphereGeometry(1, 8, 6), IN(0xffffff)]]) {
      if (!arr.length) continue;
      const im = new THREE.InstancedMesh(geo, mat, arr.length), c = new THREE.Color();
      arr.forEach(([m, col], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.set(col)); }); G.add(im);
    }
    at(new THREE.Mesh(mergeGeometries(steelG), IN(0xe2e4e6)), 0, 0, 0);
    at(new THREE.Mesh(mergeGeometries(rails), IN(0xffffff, { map: priceTex })), 0, 0, 0);
    at(new THREE.Mesh(mergeGeometries(hangG), L(0x8a8a8a)), 0, 0, 0);
    // dziadek za kasą (model SADX — tymczasowo, jak przechodnie; bez pliku: brak sprzedawcy)
    const p = saPerson('ManF004');
    if (p) { const sx = kx0 + 0.5 + ox, sz = kz0 - 0.55 + oz; p.root.position.set(sx, 0.03, sz); p.root.rotation.y = 0; G.add(p.root); seller = { p, x: sx, z: sz, t: 0 }; }
  }
  const homeIt = world.addInteract(ox, 0.5, -27.2 + oz, 1.3, ''); homeIt.prompt = '[E] Wróć do korytarza';
  const spawn = new THREE.Vector3(ox, 0, -22 + oz);

  // ---------- lodowisko: tafla z liniami, bandy z dwoma wejściami, maszty z naświetlaczami ----------
  // lód: niebiesko-biała tafla z przejaśnieniami, mlecznymi plamami, tysiącami rys po łyżwach (łuki), bandami szronu
  // przy brzegach, liniami boiska pod lodem (rozmyte) i ciemniejszymi „szybami” czystego lodu
  const iceTex = lin(canvasTexture('zima-lod2', 768, 420, (g, w, h) => {
    const r = rng(23);
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#a9d3ea'); bg.addColorStop(0.5, '#c8e6f5'); bg.addColorStop(1, '#a2cde6');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {   // ciemniejsze, przejrzyste płaty i mleczne plamy
      const x = r() * w, y = r() * h, rad = 20 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const dark = r() < 0.5; gr.addColorStop(0, dark ? 'rgba(70,130,170,.22)' : 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // linie boiska pod lodem (lekko rozmyte)
    g.filter = 'blur(1.5px)';
    g.fillStyle = 'rgba(200,30,40,.55)'; g.fillRect(w / 2 - 4, 0, 8, h);
    g.fillStyle = 'rgba(30,70,200,.5)'; g.fillRect(w * 0.3, 0, 7, h); g.fillRect(w * 0.7 - 7, 0, 7, h);
    g.fillStyle = 'rgba(200,30,40,.5)'; g.fillRect(w * 0.08, 0, 3, h); g.fillRect(w * 0.92 - 3, 0, 3, h);
    g.strokeStyle = 'rgba(200,30,40,.55)'; g.lineWidth = 4;
    g.beginPath(); g.arc(w / 2, h / 2, 60, 0, 6.28); g.stroke();
    for (const [x, y] of [[w * 0.18, h * 0.27], [w * 0.18, h * 0.73], [w * 0.82, h * 0.27], [w * 0.82, h * 0.73]]) { g.beginPath(); g.arc(x, y, 42, 0, 6.28); g.stroke(); g.fillStyle = 'rgba(200,30,40,.55)'; g.beginPath(); g.arc(x, y, 6, 0, 6.28); g.fill(); }
    g.fillStyle = 'rgba(30,70,200,.6)'; g.beginPath(); g.arc(w / 2, h / 2, 6, 0, 6.28); g.fill();
    g.filter = 'none';
    // rysy po łyżwach: długie łuki, krótkie zadrapania, ostre hamowania
    for (let i = 0; i < 520; i++) {
      const x = r() * w, y = r() * h, a = r() * 6.28, l = 20 + r() * 140, bend = (r() - 0.5) * l * 0.6;
      g.strokeStyle = `rgba(255,255,255,${0.15 + r() * 0.4})`; g.lineWidth = r() < 0.85 ? 1 : 2;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 - Math.sin(a) * bend, y + Math.sin(a) * l / 2 + Math.cos(a) * bend, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (let i = 0; i < 40; i++) {   // hamowania: krótkie, szerokie, matowe smugi pyłu lodowego
      g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6.28);
      const gr = g.createLinearGradient(0, 0, 30, 0); gr.addColorStop(0, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, -4, 30 + r() * 20, 8); g.restore();
    }
    for (let i = 0; i < 140; i++) { g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(r() * w, r() * h, 1, 1); }   // drobiny lodu
    // szron i odgarnięty śnieg przy bandach
    for (const [x, y, ww, hh, dx, dy] of [[0, 0, w, 26, 0, 1], [0, h - 26, w, 26, 0, -1], [0, 0, 26, h, 1, 0], [w - 26, 0, 26, h, -1, 0]]) {
      const gr = g.createLinearGradient(dx < 0 ? x + ww : x, dy < 0 ? y + hh : y, dx > 0 ? x + ww : x, dy > 0 ? y + hh : y);
      gr.addColorStop(0, 'rgba(245,250,255,.95)'); gr.addColorStop(1, 'rgba(245,250,255,0)');
      g.fillStyle = gr; g.fillRect(x, y, ww, hh);
    }
  }));
  iceTex.anisotropy = 8;
  const iceM = new THREE.MeshPhongMaterial({ map: iceTex, emissive: 0x16303e, specular: 0xe8f4ff, shininess: 70 });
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
  const poleM = L(0x40444c), floodM = glow(0xf4fbff), floodHalo = halo('rgba(230,245,255,.95)', 'zima-halo-bialy');
  for (const [x, z] of [[RINK.x0 - 1.2, RINK.z0 - 1.2], [RINK.x1 + 1.2, RINK.z0 - 1.2], [RINK.x0 - 1.2, RINK.z1 + 1.2], [RINK.x1 + 1.2, RINK.z1 + 1.2]]) {
    B.box(x - 0.12, 0, z - 0.12, x + 0.12, 8, z + 0.12, poleM);
    const head = at(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 0.3), floodM), x, 8.1, z);
    head.lookAt(ox, 0, oz + (RINK.z0 + RINK.z1) / 2);
    at(sprite(floodHalo, 4), x, 8.1, z);
  }
  for (const [x, z] of [[RINK.x0 + 3, RINK.z0 + 2], [RINK.x1 - 3, RINK.z0 + 2], [RINK.x0 + 3, RINK.z1 - 2], [RINK.x1 - 3, RINK.z1 - 2], [0, (RINK.z0 + RINK.z1) / 2]])
    at(new THREE.Mesh(new THREE.CircleGeometry(3.2, 20).rotateX(-Math.PI / 2), glow(0xdff2ff, { map: floodHalo, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), x, 0.075, z);   // odblask w lodzie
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

  // ---------- latarnie: rtęciowe (zielonkawo-białe) i sodowe (pomarańczowe), jak na podwórku nocą ----------
  const haloG = halo('rgba(200,255,210,.95)', 'zima-halo-rtec'), haloO = halo('rgba(255,170,80,.95)', 'zima-halo-sod');
  const lampG = glow(0xe8fff0), lampO = glow(0xffb060);
  const lamps = [[-3.5, -20, 1], [3.5, -12, 1], [-20, 19.2, 0], [0, 19.5, 1], [20, 12.9, 0], [31, -20, 1], [31, 4, 0], [-38, -20, 0], [-44, 8, 0], [-14, -4, 1]];
  for (const [x, z, green] of lamps) {
    B.box(x - 0.09, 0, z - 0.09, x + 0.09, 7, z + 0.09, poleM);
    at(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 5, 10, Math.PI / 2), poleM), x + 0.6, 7, z).rotation.z = Math.PI / 2;   // wygięte ramię
    at(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.35), green ? lampG : lampO), x + 0.75, 7.55, z);
    at(sprite(green ? haloG : haloO, green ? 5 : 3.4), x + 0.75, 7.45, z);
    at(new THREE.Mesh(new THREE.CircleGeometry(green ? 7 : 5, 24).rotateX(-Math.PI / 2), glow(green ? 0xb0ffc8 : 0xffa860, { map: green ? haloG : haloO, transparent: true, opacity: green ? 0.55 : 0.4, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), x + 0.75, 0.035, z);   // (nad chodnikiem 0,02 — inaczej z-fighting)
  }
  const greenL = new THREE.PointLight(0xb8ffd0, 14, 16, 1.2); at(greenL, -2.6, 7, -20);   // jedno prawdziwe światło przy klatce (oświetla postacie)

  // ---------- niskie metalowe płotki przed blokiem (ogródki) ----------
  const fence = (x0, z, x1) => {
    const g = [];
    g.push(new THREE.BoxGeometry(x1 - x0, 0.05, 0.05).translate((x0 + x1) / 2, 0.55, z), new THREE.BoxGeometry(x1 - x0, 0.05, 0.05).translate((x0 + x1) / 2, 0.12, z));
    for (let x = x0; x <= x1 + 0.01; x += 0.25) g.push(new THREE.BoxGeometry(0.03, 0.5, 0.03).translate(x, 0.35, z));
    for (let x = x0 + 0.5; x < x1; x += 1) g.push(new THREE.BoxGeometry(0.4, 0.04, 0.03).rotateZ(0.8).translate(x, 0.34, z));   // ozdobne skośne pręty
    at(new THREE.Mesh(mergeGeometries(g), railM), 0, 0, 0);
    B.solid(x0, 0, z - 0.05, x1, 0.6, z + 0.05);
  };
  fence(-28, -24.6, -3); fence(3, -24.6, 28);
  for (const x of [-28, 28]) { const g = new THREE.BoxGeometry(0.05, 0.05, 1.4); at(new THREE.Mesh(g, railM), x, 0.55, -25.3); }

  // ---------- plac zabaw ----------
  const swings = [];
  let slide;
  {
    const px = -15, pz = -14, gM = L(0x2f8a3e), redM = L(0xc8302a), yelM = L(0xe8c020), metal = new THREE.MeshPhongMaterial({ color: 0xb8bec4, specular: 0xffffff, shininess: 60 });
    // --- zjeżdżalnia pod postać (1,6 m wzrostu, głowa ~1 m szeroka): wieża z podestem 2,2 m, daszek-domek, barierki, szeroka drabinka, rynna z burtami i wybiegiem ---
    const H = 2.2, W = 1.2, LX = px - W - 0.32, LW = 0.66, PH = H + 2.1, RUNGS = 7, g = [], y = [], rd = [];
    for (const [dx, dz] of [[-W, -W], [W, -W], [-W, W], [W, W]]) g.push(new THREE.CylinderGeometry(0.07, 0.07, PH, 8).translate(px + dx, PH / 2, pz + dz));
    g.push(new THREE.BoxGeometry(W * 2 + 0.1, 0.08, W * 2 + 0.1).translate(px, H, pz));                     // podest
    for (const dz of [-W, W]) { g.push(new THREE.BoxGeometry(W * 2, 0.05, 0.05).translate(px, H + 0.5, pz + dz), new THREE.BoxGeometry(W * 2, 0.05, 0.05).translate(px, H + 0.95, pz + dz)); for (let k = -W + 0.3; k <= W - 0.29; k += 0.3) g.push(new THREE.BoxGeometry(0.03, 0.45, 0.03).translate(px + k, H + 0.72, pz + dz)); }   // barierki
    for (let k = 1; k <= RUNGS; k++) g.push(new THREE.CylinderGeometry(0.035, 0.035, LW * 2, 6).rotateX(Math.PI / 2).translate(LX, k * H / (RUNGS + 0.5), pz));   // szczeble drabinki
    for (const dz of [-LW, LW]) g.push(new THREE.BoxGeometry(0.07, H + 1.0, 0.07).translate(LX, (H + 1.0) / 2, pz + dz));   // boki drabinki
    rd.push(new THREE.ConeGeometry(W * 1.65, 1.0, 4).rotateY(Math.PI / 4).translate(px, PH + 0.5, pz));    // daszek
    y.push(new THREE.BoxGeometry(W * 2, 0.4, 0.04).translate(px, H + 0.22, pz - W - 0.02), new THREE.BoxGeometry(W * 2, 0.4, 0.04).translate(px, H + 0.22, pz + W + 0.02));   // żółte deski
    at(new THREE.Mesh(mergeGeometries(g), gM), 0, 0, 0); at(new THREE.Mesh(mergeGeometries(rd), redM), 0, 0, 0); at(new THREE.Mesh(mergeGeometries(y), yelM), 0, 0, 0);
    at(new THREE.Mesh(new THREE.ConeGeometry(W * 1.7, 0.5, 4).rotateY(Math.PI / 4), roofSnowM), px, PH + 0.85, pz);   // śnieg na daszku
    at(new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.05, 0.08, W * 2 + 0.05), ledgeSnowM), px, H + 0.07, pz);
    const RL = 5.0, CW = 1.25, ang = Math.atan2(H - 0.35, RL), L0 = Math.hypot(RL, H - 0.35) + 0.1;
    const sl = [new THREE.BoxGeometry(L0, 0.05, CW), new THREE.BoxGeometry(L0, 0.3, 0.05).translate(0, 0.15, CW / 2), new THREE.BoxGeometry(L0, 0.3, 0.05).translate(0, 0.15, -CW / 2)];
    at(new THREE.Mesh(mergeGeometries(sl).rotateZ(-ang), metal), px + W + RL / 2, (H + 0.35) / 2, pz);
    const run = [new THREE.BoxGeometry(1.3, 0.05, CW), new THREE.BoxGeometry(1.3, 0.3, 0.05).translate(0, 0.15, CW / 2), new THREE.BoxGeometry(1.3, 0.3, 0.05).translate(0, 0.15, -CW / 2)];
    at(new THREE.Mesh(mergeGeometries(run), metal), px + W + RL + 0.6, 0.33, pz);   // wybieg z burtami
    for (const dz of [-CW / 2 + 0.08, CW / 2 - 0.08]) at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.33, 6), gM), px + W + RL + 1.1, 0.16, pz + dz);
    B.solid(px - W - 0.05, 0, pz - W - 0.05, px + W + 0.05, PH, pz - W + 0.05); B.solid(px - W - 0.05, 0, pz + W - 0.05, px + W + 0.05, PH, pz + W + 0.05);
    slide = { bottom: new THREE.Vector3(LX - 0.9 + ox, 0, pz + oz), ladder: new THREE.Vector3(LX - 0.28 + ox, 0, pz + oz), top: new THREE.Vector3(px + W - 0.2 + ox, H + 0.04, pz + oz),
      end: new THREE.Vector3(px + W + RL + 1.2 + ox, 0.36, pz + oz), out: new THREE.Vector3(px + W + RL + 3 + ox, 0, pz + oz), H, ang, rungs: RUNGS };
    slide.it = world.addInteract(slide.bottom.x, 0.5, slide.bottom.z, 1.1, ''); slide.it.prompt = '[E] Zjedź ze zjeżdżalni'; slide.it.hintY = 1.6;

    // --- huśtawka podwójna: dwie ramy w kształcie A, belka, łańcuchy z ogniw, gumowe siedziska ---
    // wymiary pod postać: siedzi biodrami ~0,3 m nad stopami, głowa ma ~0,95 m szerokości — łańcuchy idą po bokach
    // głowy (±0,58), siedzisko 1,24 m, belka wysoko (2,9 m), siedzisko na 0,65 m
    const sx = px - 1, sz = pz + 6, top = 2.9, LCH = 2.28, CH = 0.58, EX = 1.45, FR = 2.85;
    const fr = [], legL = top / Math.cos(0.36);
    for (const ex of [-FR, FR]) for (const dz of [-1, 1]) fr.push(new THREE.CylinderGeometry(0.06, 0.07, legL, 8).rotateX(-dz * 0.36).translate(sx + ex, top / 2, sz + dz * Math.tan(0.36) * top / 2));
    fr.push(new THREE.CylinderGeometry(0.075, 0.075, FR * 2 + 0.2, 10).rotateZ(Math.PI / 2).translate(sx, top, sz));
    for (const ex of [-FR, FR]) fr.push(new THREE.BoxGeometry(0.05, 0.05, 1.2).translate(sx + ex, 0.9, sz));   // poprzeczka ramy
    at(new THREE.Mesh(mergeGeometries(fr), L(0x3a6aa8)), 0, 0, 0);
    at(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, FR * 2 + 0.2, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), roofSnowM), sx, top + 0.03, sz);   // śnieg na belce
    const linkG = []; for (let k = 0; k < 24; k++) linkG.push(new THREE.TorusGeometry(0.04, 0.01, 4, 8).rotateY(k % 2 ? Math.PI / 2 : 0).translate(0, -0.06 - k * (LCH - 0.12) / 24, 0));
    const chainGeo = mergeGeometries(linkG), chainM = L(0x9aa0a6), seatM = L(0x1a1a1a);
    for (const ex of [-EX, EX]) {
      const sw = new THREE.Group(); sw.position.set(sx + ex + ox, top, sz + oz);
      for (const cx of [-CH, CH]) {
        const c = new THREE.Mesh(chainGeo, chainM); c.position.x = cx; sw.add(c);
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 5, 10).rotateY(Math.PI / 2), chainM); hook.position.set(cx, -0.02, 0); sw.add(hook);   // zaczep na belce
        const hk = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.3), chainM); hk.position.set(cx, -LCH + 0.05, 0); sw.add(hk);   // okucie siedziska
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(CH * 2 + 0.1, 0.06, 0.34), seatM); seat.position.y = -LCH; sw.add(seat);
      const seatS = new THREE.Mesh(new THREE.BoxGeometry(CH * 2, 0.03, 0.28), ledgeSnowM); seatS.position.y = -LCH + 0.045; sw.add(seatS);
      root.add(sw);
      const it = world.addInteract(sw.position.x, 0.5, sw.position.z, 0.9, ''); it.prompt = '[E] Huśtaj się'; it.hintY = 1.5;
      swings.push({ group: sw, seatSnow: seatS, it, L: LCH, restY: top - LCH + 0.03 - 0.3, pos: new THREE.Vector3(sw.position.x, 0, sw.position.z), exit: new THREE.Vector3(sw.position.x, 0, sw.position.z - 1.3), facing: 0, a: 0, w: 0 });
    }
    for (const ex of [-FR, FR]) B.solid(sx + ex - 0.1, 0, sz - 0.6, sx + ex + 0.1, top, sz + 0.6);
    // piaskownica pod śniegiem
    const sb = []; for (const [w, d, x, z] of [[3, 0.15, 0, -1.5], [3, 0.15, 0, 1.5], [0.15, 3, -1.5, 0], [0.15, 3, 1.5, 0]]) sb.push(new THREE.BoxGeometry(w, 0.3, d).translate(px + 6 + x, 0.15, pz + 6 + z));
    at(new THREE.Mesh(mergeGeometries(sb), L(0xb04a20)), 0, 0, 0);
    at(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.45, 0.35, 1.45), ledgeSnowM), px + 6, 0.2, pz + 6);
  }

  // ---------- trzepak (klasyk podwórka) ----------
  {
    const tx = 8, tz = -18, tg = [];
    for (const ex of [-1.6, 1.6]) tg.push(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 8).translate(tx + ex, 1.0, tz));
    tg.push(new THREE.CylinderGeometry(0.045, 0.045, 3.2, 8).rotateZ(Math.PI / 2).translate(tx, 1.9, tz), new THREE.CylinderGeometry(0.04, 0.04, 3.2, 8).rotateZ(Math.PI / 2).translate(tx, 1.1, tz));
    at(new THREE.Mesh(mergeGeometries(tg), L(0x7a2a2a)), 0, 0, 0);
    at(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.05, 0.1), ledgeSnowM), tx, 1.97, tz);
    B.solid(tx - 1.7, 0, tz - 0.1, tx + 1.7, 2.0, tz + 0.1);
  }
  // ---------- bałwan z marchewką, guzikami, szalikiem i garnkiem na głowie ----------
  {
    const bx = -7, bz = 23, bm = L(0xf4f4f0, { emissive: 0x202020 });
    for (const [r0, y0] of [[0.55, 0.45], [0.4, 1.15], [0.28, 1.68]]) { const m = at(new THREE.Mesh(new THREE.SphereGeometry(r0, 16, 12), bm), bx, y0, bz); const o = new THREE.Mesh(m.geometry, driftOutM); o.scale.setScalar(1.06); m.add(o); }
    at(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 8).rotateX(Math.PI / 2), L(0xff7a10)), bx, 1.68, bz + 0.38);
    for (const ex of [-0.1, 0.1]) at(new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), L(0x111111)), bx + ex, 1.78, bz + 0.25);
    for (const y0 of [1.0, 1.15, 1.3]) at(new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), L(0x111111)), bx, y0, bz + 0.4 - Math.abs(y0 - 1.15) * 0.3);
    at(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 14).rotateX(Math.PI / 2), L(0xc82020)), bx, 1.45, bz);
    at(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.05), L(0xc82020)), bx + 0.18, 1.3, bz + 0.25);
    at(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.22, 12), L(0x6a6e74)), bx, 2.0, bz).rotation.z = 0.15;
    for (const s2 of [-1, 1]) at(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.7, 4), L(0x4a3020)), bx + s2 * 0.55, 1.25, bz).rotation.z = -s2 * 1.0;
    B.solid(bx - 0.5, 0, bz - 0.5, bx + 0.5, 1.9, bz + 0.5);
  }
  // ---------- altana śmietnikowa: kontenery za siatką ----------
  {
    const kx = 20, kz = 35;
    for (const [dx, c] of [[-1.3, 0x2a6a3a], [0, 0x3a4a6a], [1.3, 0x6a6a2a]]) {
      at(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 1.0), L(c)), kx + dx, 0.6, kz);
      at(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 1.05), roofSnowM), kx + dx, 1.25, kz);
    }
    const fz = []; for (let x = -2.1; x <= 2.11; x += 0.3) fz.push(new THREE.BoxGeometry(0.03, 1.6, 0.03).translate(kx + x, 0.8, kz - 0.8));
    fz.push(new THREE.BoxGeometry(4.3, 0.05, 0.05).translate(kx, 1.6, kz - 0.8), new THREE.BoxGeometry(4.3, 0.05, 0.05).translate(kx, 0.05, kz - 0.8));
    at(new THREE.Mesh(mergeGeometries(fz), railM), 0, 0, 0);
    B.solid(kx - 2.1, 0, kz - 0.85, kx + 2.1, 1.6, kz + 0.5);
  }

  // ---------- CHOINKA: wielka, ośnieżona, z bombkami, łańcuchem i migającymi lampkami, gwiazda na czubku, prezenty ----------
  const xmas = { lights: null, cols: [] };
  {
    const cx = 0, cz = 27, layers = 7, Hc = 9;
    const tree = [], snowT = [];
    tree.push(new THREE.CylinderGeometry(0.22, 0.3, 1.2, 8).translate(0, 0.6, 0));
    for (let k = 0; k < layers; k++) {
      const y0 = 1.0 + k * (Hc - 1.6) / layers, rad = 3.1 * (1 - k / layers) + 0.4, h = 2.2 - k * 0.12;
      tree.push(new THREE.ConeGeometry(rad, h, 14).translate(0, y0 + h / 2, 0));
      snowT.push(new THREE.ConeGeometry(rad * 0.98, h * 0.35, 14, 1, true).translate(0, y0 + h * 0.6, 0));   // czapy śniegu na gałęziach
    }
    at(new THREE.Mesh(mergeGeometries(tree.slice(1)), L(0x1e4a26, { emissive: 0x06140a })), cx, 0, cz);
    at(new THREE.Mesh(tree[0], L(0x4a3020)), cx, 0, cz);
    at(new THREE.Mesh(mergeGeometries(snowT), new THREE.MeshLambertMaterial({ color: 0xf0f2f4, side: THREE.DoubleSide, emissive: 0x181818 })), cx, 0, cz);
    // stożek do rozmieszczania ozdób na powierzchni
    const surf = (u, ang) => { const yy = 1.2 + u * (Hc - 1.8), rr = (3.3 * (1 - u) + 0.35) * 0.92; return [Math.cos(ang) * rr, yy, Math.sin(ang) * rr]; };
    // bombki
    const bc = [0xd02020, 0xe0b020, 0x2050d0, 0xc0c0c8, 0xb020b0];
    for (let i = 0; i < 46; i++) { const [x, yy, z] = surf(R() * 0.92, R() * 6.28); at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshPhongMaterial({ color: bc[i % 5], specular: 0xffffff, shininess: 90, emissive: bc[i % 5], emissiveIntensity: 0.25 })), cx + x, yy, cz + z); }
    // łańcuch (złota spirala z koralików)
    const beads = []; for (let i = 0; i < 260; i++) { const u = i / 260, [x, yy, z] = surf(u * 0.95, u * 6.28 * 5); beads.push(new THREE.SphereGeometry(0.045, 5, 4).translate(x, yy - 0.1, z)); }
    at(new THREE.Mesh(mergeGeometries(beads), L(0xe8c040, { emissive: 0x4a3a10 })), cx, 0, cz);
    // lampki (migają na zmianę kolorami)
    const N = 140, lg = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), N), dm = new THREE.Object3D();
    const lc = [0xff4040, 0x40ff60, 0x4080ff, 0xffd040, 0xff60ff];
    for (let i = 0; i < N; i++) { const u = i / N, [x, yy, z] = surf(u * 0.95, u * 6.28 * 7 + 1.5); dm.position.set(cx + x * 1.03 + ox, yy, cz + z * 1.03 + oz); dm.updateMatrix(); lg.setMatrixAt(i, dm.matrix); xmas.cols.push(new THREE.Color(lc[i % 5])); lg.setColorAt(i, xmas.cols[i]); }
    root.add(lg); xmas.lights = lg;
    // gwiazda
    const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 0.22 : 0.55; i ? st.lineTo(Math.cos(a) * rr, -Math.sin(a) * rr) : st.moveTo(Math.cos(a) * rr, -Math.sin(a) * rr); }
    xmas.star = at(new THREE.Mesh(new THREE.ExtrudeGeometry(st, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06), glow(0xffe060)), cx, Hc + 0.55, cz);
    at(sprite(halo('rgba(255,230,120,.95)', 'zima-halo-gwiazda'), 3.2), cx, Hc + 0.55, cz);
    const xl = new THREE.PointLight(0xffc080, 10, 14, 1.3); at(xl, cx, 3, cz + 3.5);
    // prezenty
    const gc = [[0xc02020, 0xf0d040], [0x2050c0, 0xffffff], [0x20a040, 0xc02020], [0xd0a020, 0x2050c0], [0x9020a0, 0xf0d040]];
    gc.forEach(([c, rb], i) => {
      const a = i * 1.25 + 0.3, d = 2.2 + (i % 2) * 0.5, s0 = 0.4 + (i % 3) * 0.15, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(s0, s0, s0), L(c)));
      g.add(new THREE.Mesh(new THREE.BoxGeometry(s0 + 0.01, s0 + 0.01, 0.07), L(rb)), new THREE.Mesh(new THREE.BoxGeometry(0.07, s0 + 0.01, s0 + 0.01), L(rb)));
      g.add(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 5, 10), L(rb)).translateY(s0 / 2 + 0.06));
      g.rotation.y = a; at(g, cx + x, s0 / 2, cz + z);
    });
    B.solid(cx - 1.6, 0, cz - 1.6, cx + 1.6, Hc, cz + 1.6);
  }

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
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.85, 0.4, 1.2), roofSnowM).translateY(1.44).translateZ(-0.2));   // gruba czapa śniegu
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.95), roofSnowM).translateY(0.96).translateZ(1.45));     // na masce
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.5), roofSnowM).translateY(0.95).translateZ(-1.75));      // na bagażniku
    for (const [wx, wz] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10).rotateZ(Math.PI / 2), L(0x111111)).translateX(wx).translateY(0.32).translateZ(wz));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.04), glow(0xfff2c0)).translateX(-0.55).translateY(0.62).translateZ(2.01));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.04), glow(0xfff2c0)).translateX(0.55).translateY(0.62).translateZ(2.01));
    g.rotation.y = rot; at(g, x, 0, z);
    B.solid(x - 0.9, 0, z - 2, x + 0.9, 1.5, z + 2);
    cars.push([x, z]);
  }

  // ---------- gołe drzewa: rozgałęziają się rekurencyjnie (pień → konary → gałęzie → gałązki), lekko wygięte,
  // ze śniegiem na górnej stronie grubszych gałęzi; kora pikselowa (ciemna z bruzdami albo brzoza: biała z czarnymi kreskami)
  const barkTex = pixelTex(canvasTexture('zima-kora', 16, 32, (g) => {
    const r = rng(61); dither(g, 0, 0, 16, 32, [48, 40, 34], r, 1.2);
    for (let x = 1; x < 16; x += 3 + (r() * 2 | 0)) { g.fillStyle = '#1c1714'; let y = 0, xx = x; while (y < 32) { g.fillRect(xx, y, 1, 2 + (r() * 3 | 0)); y += 3; if (r() < 0.4) xx += r() < 0.5 ? 1 : -1; } }   // bruzdy
  }));
  const birchTex = pixelTex(canvasTexture('zima-brzoza', 16, 32, (g) => {
    const r = rng(62); dither(g, 0, 0, 16, 32, [214, 210, 200], r, 0.6);
    for (let k = 0; k < 9; k++) { g.fillStyle = r() < 0.7 ? '#24201c' : '#5a524a'; g.fillRect(r() * 16 | 0, r() * 32 | 0, 3 + (r() * 6 | 0), 1 + (r() * 2 | 0)); }   // czarne przetchlinki
  }));
  const barkM = L(0xffffff, { map: barkTex }), birchM = L(0xffffff, { map: birchTex }), twigM = L(0x3a2c24);
  const trees = [[-24, -10], [-30, 4], [-16, 26], [13, 27], [24, 30], [-40, 30], [26, 24], [-8, -18], [12, -22], [-34, -14], [42, 20], [-46, -8], [-22, -20], [-42, 18], [8, 34], [-26, 34], [48, -26]];
  const treeGeo = { bark: [], birch: [], twig: [], snow: [] };
  const UP = new THREE.Vector3(0, 1, 0), tmpQ = new THREE.Quaternion();
  const limb = (arr, p, dir, len, r0, r1, segs) => {   // walec od p wzdłuż dir; v tekstury = metry
    const gm = new THREE.CylinderGeometry(r1, r0, len, segs, 1, true).translate(0, len / 2, 0);
    const uv = gm.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * len * 2);
    gm.applyQuaternion(tmpQ.setFromUnitVectors(UP, dir)).translate(p.x, p.y, p.z);
    arr.push(gm);
  };
  const grow = (kind, p, dir, len, rad, depth) => {
    const arr = depth >= 3 ? treeGeo.twig : treeGeo[kind];
    // gałąź z 2 odcinków z lekkim zgięciem
    const mid = p.clone().addScaledVector(dir, len * 0.5);
    const dir2 = dir.clone().add(new THREE.Vector3((R() - 0.5) * 0.3, (kind === 'birch' && depth >= 2 ? -0.15 : 0.08), (R() - 0.5) * 0.3)).normalize();
    const end = mid.clone().addScaledVector(dir2, len * 0.5);
    limb(arr, p, dir, len * 0.52, rad, rad * 0.82, depth >= 3 ? 3 : depth >= 2 ? 4 : 7);
    limb(arr, mid, dir2, len * 0.5, rad * 0.82, rad * 0.62, depth >= 3 ? 3 : depth >= 2 ? 4 : 7);
    if (depth <= 2 && dir.y < 0.9 && rad > 0.035) {   // śnieg na górze gałęzi
      for (const [q, dd] of [[p, dir], [mid, dir2]]) limb(treeGeo.snow, q.clone().add(new THREE.Vector3(0, rad * 0.75, 0)), dd, len * 0.45, rad * 0.55, rad * 0.4, 4);
    }
    if (depth >= 4) return;
    const n = depth === 0 ? 5 : depth === 1 ? 3 : 3;
    for (let k = 0; k < n; k++) {
      const t = depth === 0 ? 0.45 + k * 0.1 : 0.55 + R() * 0.45;
      const at0 = t < 0.5 ? p.clone().addScaledVector(dir, len * t) : mid.clone().addScaledVector(dir2, len * (t - 0.5));
      const side = new THREE.Vector3(Math.cos(R() * 6.28), 0, Math.sin(R() * 6.28));
      const spread = depth === 0 ? 0.9 + R() * 0.5 : 0.5 + R() * 0.5;
      const nd = (t < 0.5 ? dir : dir2).clone().multiplyScalar(1 - spread * 0.5).addScaledVector(side, spread).add(new THREE.Vector3(0, 0.25, 0)).normalize();
      grow(kind, at0, nd, len * (depth === 0 ? 0.55 : 0.68) * (0.8 + R() * 0.4), rad * (depth === 0 ? 0.42 : 0.55), depth + 1);
    }
    if (depth <= 1) grow(kind, end, dir2.clone().add(new THREE.Vector3(0, 0.4, 0)).normalize(), len * 0.6, rad * 0.62, depth + 1);   // przedłużenie przewodnika
  };
  trees.forEach(([x, z], ti) => {
    const kind = ti % 3 === 1 ? 'birch' : 'bark', hgt = kind === 'birch' ? 5 + R() * 2 : 4.5 + R() * 2.5;
    grow(kind, new THREE.Vector3(x, -0.1, z), new THREE.Vector3((R() - 0.5) * 0.12, 1, (R() - 0.5) * 0.12).normalize(), hgt, kind === 'birch' ? 0.17 : 0.26, 0);
    B.solid(x - 0.25, 0, z - 0.25, x + 0.25, 7, z + 0.25);
  });
  for (const [k, m] of [['bark', barkM], ['birch', birchM], ['twig', twigM], ['snow', ledgeSnowM]]) at(new THREE.Mesh(mergeGeometries(treeGeo[k]), m), 0, 0, 0);
  // krzaki: kępki suchych patyków przy ścieżkach
  const bush = [];
  for (const [x, z] of [[-5, -23], [5, -23], [-12, -22], [12, -23.5], [-19, 10], [19, 10], [-6, 20.6], [-40, -6]])
    for (let k = 0; k < 14; k++) { const l = 0.6 + R() * 0.8; bush.push(new THREE.CylinderGeometry(0.01, 0.025, l, 3).translate(0, l / 2, 0).rotateZ((R() - 0.5) * 1.2).rotateY(R() * 6.28).translate(x + (R() - 0.5) * 0.8, 0, z + (R() - 0.5) * 0.6)); }
  at(new THREE.Mesh(mergeGeometries(bush), L(0x3a2e24)), 0, 0, 0);

  // ---------- zaspy: miękkie zwały śniegu pod blokami, przy ścieżkach, bandach i autach ----------
  const driftSpots = [];
  // zaspa nawiana wiatrem: jedna gładka siatka (siatka 28×18 na elipsie), łagodny stok od wiatru, stromy zawietrzny
  // z lekko nawisającym grzbietem, nierówności z kilku fal; brzeg schodzi do zera i ma tę samą teksturę i UV co ziemia,
  // więc zaspa wyrasta ze śniegu bez szwu. Kolory wierzchołków: zawietrzna i dół w chłodnym cieniu, grzbiet jaśniejszy
  const driftMat = new THREE.MeshPhongMaterial({ map: snowTex, bumpMap: snowTex, bumpScale: 0.9, specular: 0x30303a, shininess: 22, vertexColors: true, emissive: 0x1c1c22 });
  const cShade = new THREE.Color(0x8494bc), cLit = new THREE.Color(0xffffff), cCrest = new THREE.Color(0xffffff);
  const driftGeo = [], driftOut = [];
  const drift = (x, z, sx, sy, sz, rot = 0) => {
    const NU = 28, NV = 18, geo = new THREE.PlaneGeometry(2, 2, NU, NV).rotateX(-Math.PI / 2);
    const pa = geo.attributes.position, ph = [R() * 6.3, R() * 6.3, R() * 6.3], lean = 0.25 + R() * 0.2;
    for (let v = 0; v < pa.count; v++) {
      const u = pa.getX(v), w = pa.getZ(v);
      const rr = Math.min(1, Math.hypot(u, w));
      const uu = u - lean;   // grzbiet przesunięty na zawietrzną (+u)
      const prof = uu < 0 ? Math.pow(Math.max(0, 1 - Math.pow(-uu / (1 + lean), 2) - w * w), 1.4)    // łagodny stok
                          : Math.pow(Math.max(0, 1 - Math.pow(uu / (1 - lean), 1.6) - w * w), 0.9);   // stromy zawietrzny
      const edge = Math.max(0, 1 - Math.pow(rr, 6));   // przy brzegu do zera
      const bumps = 1 + 0.12 * Math.sin(w * 5 + ph[0]) + 0.08 * Math.sin(u * 7 + w * 3 + ph[1]) + 0.05 * Math.sin(w * 11 + ph[2]);
      let h = sy * prof * edge * bumps;
      const lip = uu > 0 && uu < 0.25 ? Math.sin(uu / 0.25 * Math.PI) * 0.12 * sy * prof : 0;   // nawis grzbietu
      pa.setXYZ(v, u * sx + lip * 0.6, Math.max(0, h + lip) - 0.04, w * sz);   // 4 cm pod ziemią: płaski brzeg siatki i dół konturu nie migają razem ze śniegiem
    }
    geo.rotateY(rot).translate(x, 0, z);
    geo.computeVertexNormals();
    const pn = geo.attributes.normal, uv = geo.attributes.uv, col = new Float32Array(pa.count * 3), c = new THREE.Color();
    const wind = new THREE.Vector3(Math.cos(rot), 0, -Math.sin(rot));   // kierunek zawietrznej po obrocie
    for (let v = 0; v < pa.count; v++) {
      uv.setXY(v, pa.getX(v) / SNOW_TILE, -pa.getZ(v) / SNOW_TILE);   // UV jak na ziemi (bez szwu)
      const hy = pa.getY(v) / Math.max(0.01, sy), lee = Math.max(0, pn.getX(v) * wind.x + pn.getZ(v) * wind.z);
      c.copy(cLit).lerp(cShade, Math.min(1, lee * 1.4 * Math.min(1, hy * 4)));   // zawietrzny stok w niebieskim cieniu
      if (hy > 0.85) c.lerp(cCrest, (hy - 0.85) * 4);
      col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    driftGeo.push(geo);
    // kontur tylko na sylwetce u góry (u podstawy skorupa chowa się pod ziemię — bez czarnej obwódki na śniegu)
    const o = geo.clone(), op = o.attributes.position, on = o.attributes.normal;
    for (let v = 0; v < op.count; v++) { const k = Math.min(1, op.getY(v) / Math.max(0.01, sy) * 4) * 0.07 - 0.02; op.setXYZ(v, op.getX(v) + on.getX(v) * k, op.getY(v) + on.getY(v) * k, op.getZ(v) + on.getZ(v) * k); }
    o.deleteAttribute('color'); o.deleteAttribute('uv');
    driftOut.push(o);
    driftSpots.push({ x: x + ox, z: z + oz, r: Math.max(sx, sz) * 1.1 + 0.6 });
  };
  for (let x = -27; x < 28; x += 6) if (Math.abs(x) > 4 && Math.abs(Math.abs(x) - 18) > 3) drift(x + R() * 2, -25.6, 1.4 + R(), 0.6 + R() * 0.4, 0.7, R() * 0.3);   // ogródki pod blokiem A (wolne przy klatkach)
  for (let x = -46; x < 48; x += 5.5) if (![-14, 10, 30].some(px => Math.abs(x - px) < 3)) drift(x + R(), 19.7, 1.3, 0.5 + R() * 0.3, 0.6);   // odgarnięty śnieg wzdłuż uliczki
  for (let z = -14; z < 30; z += 8) if (Math.abs(z - 16) > 4) drift(-48.8, z, 1.1, 0.8 + R() * 0.4, 1.6 + R(), Math.PI / 2);                // pod blokiem C
  for (let z = -22; z < 10; z += 8) drift(15, z, 1.0, 0.7 + R() * 0.5, 1.6 + R(), Math.PI / 2);                     // pod blokiem B
  for (const x of [-11, -4, 4, 11]) { drift(x, RINK.z0 - 0.75, 1.3, 0.45, 0.45); drift(x, RINK.z1 + 0.75, 1.3, 0.45, 0.45); }   // przy bandach (odgarnięty śnieg)
  for (const [x, z] of cars) drift(x + 1.6, z + (R() - 0.5) * 2, 0.6, 0.6, 1.4);                                       // odśnieżone auta
  for (const [x, z] of [[-27, -3], [-26, 10], [16, 24], [-10, 30], [40, 10], [-36, 0], [36, 26]]) drift(x, z, 2 + R() * 1.5, 0.9 + R() * 0.6, 1.6 + R(), R() * 3);
  at(new THREE.Mesh(mergeGeometries(driftGeo), driftMat), 0, 0, 0);   // wszystkie zaspy jedną siatką
  at(new THREE.Mesh(mergeGeometries(driftOut), driftOutM), 0, 0, 0);
  const driftIts = driftSpots.map(d => { const it = world.addInteract(d.x, 0.5, d.z, Math.min(3.2, d.r), ''); it.prompt = '[E] Ulep śnieżkę'; it.snow = true; return it; });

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

  // ślady króliczych łap na śniegu: pierścień instancji (najstarszy nadpisywany), każdy odcisk powoli zasypuje śnieg (aFade → przezroczystość)
  const PRINTS = 300, PRINT_LIFE = 12;   // ślad znika po ~12 s
  const printTex = canvasTexture('zima-slad-krolik', 24, 40, (g) => {   // królicza łapa: wydłużona podeszwa + 4 palce w łuku
    g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(12, 26, 6.5, 11, 0, 0, 6.3); g.fill();
    for (const [x, y, rx, ry] of [[4.5, 11, 2.6, 3.6], [9.5, 6.5, 2.8, 4], [14.5, 6.5, 2.8, 4], [19.5, 11, 2.6, 3.6]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.3); g.fill(); }
  });
  const printGeo = new THREE.PlaneGeometry(0.2, 0.34).rotateX(-Math.PI / 2);
  const printFade = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS), 1);
  printGeo.setAttribute('aFade', printFade);
  const printMat = new THREE.MeshLambertMaterial({ color: 0x66729a, map: printTex, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  printMat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aFade;\nvarying float vFade;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
    sh.fragmentShader = 'varying float vFade;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vFade;');
  };
  const prints = new THREE.InstancedMesh(printGeo, printMat, PRINTS);
  prints.frustumCulled = false; prints.renderOrder = 1;
  const printBorn = new Float32Array(PRINTS).fill(-1e9), pM = new THREE.Matrix4(), pQ = new THREE.Quaternion(), pY = new THREE.Vector3(0, 1, 0), pS = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < PRINTS; i++) prints.setMatrixAt(i, pM.makeTranslation(0, -999, 0));
  root.add(prints);
  let printI = 0, printSide = 1, printT = 0;
  const footprint = (p, facing, both = false) => {
    for (const side of both ? [-1, 1] : [printSide = -printSide]) {
      const x = p.x + Math.cos(facing) * 0.15 * side, z = p.z - Math.sin(facing) * 0.15 * side;
      pQ.setFromAxisAngle(pY, facing + Math.PI + (Math.random() - 0.5) * 0.12);
      prints.setMatrixAt(printI, pM.compose(new THREE.Vector3(x, p.y + 0.012, z), pQ, pS));
      printBorn[printI] = printT; printI = (printI + 1) % PRINTS;
    }
    prints.instanceMatrix.needsUpdate = true;
  };
  const inEstate = (p) => Math.abs(p.x - ox) < 82 && Math.abs(p.z - oz) < 82;
  const inCorridor = (p) => p.x < cx0 - 9.9 && p.x > cx0 - 10 - S * 12.5 && Math.abs(p.z - (cz0 + doorZ)) < S * 4.5 && p.y < HC + 1 && p.y > -2;
  return {
    corrExitIt, homeIt, corrEnd, spawn, driftIts, swings, slide,
    inEstate, inCorridor, footprint,
    apt: klatka.apt, inKlatka: (p) => klatka.inside(p),
    inBuilding: (p) => klatka.inside(p) || (p.x - ox > 34 && p.x - ox < 34 + SHOP.depth && p.z - oz > SHOP.za && p.z - oz < SHOP.zb),
    shopRadio: SHOP.radio,
    inShop: (p) => p.x - ox > 34 && p.x - ox < 34 + SHOP.depth && p.z - oz > SHOP.za && p.z - oz < SHOP.zb,
    onPaved: (p) => (p.x - ox > 34 && p.x - ox < 34 + SHOP.depth && p.z - oz > SHOP.za && p.z - oz < SHOP.zb) || walks.some(w => p.x > w[0] && p.x < w[2] && p.z > w[1] && p.z < w[3]) || (Math.abs(p.z - oz - 16) < 1.7 && Math.abs(p.x - ox) < 50.6) || (p.x - ox > 16 && p.x - ox < 30 && p.z - oz > -26 && p.z - oz < 12.6),
    inside: (p) => inEstate(p) || inCorridor(p),
    onIce: (p) => inEstate(p) && p.x - ox > RINK.x0 && p.x - ox < RINK.x1 && p.z - oz > RINK.z0 && p.z - oz < RINK.z1 && p.y < 0.4,
    env: { background: 0x2a1c12, fog: 0x2e1f14, fogNear: 6, fogFar: 62, sky: 0x8a7058, ground: 0x2a2018, hemi: 0.95, sun: 0xb0c8a8, sunI: 0.22 },
    update(dt, t, cam) {
      printT = t;
      for (let i = 0; i < PRINTS; i++) printFade.array[i] = Math.max(0, Math.min(1, (PRINT_LIFE - (t - printBorn[i])) / 5));
      printFade.needsUpdate = true;
      // choinka: lampki mrugają falą kolorów, gwiazda się obraca
      if (inEstate(cam)) {
        const L2 = xmas.lights, k0 = Math.floor(t * 2.5), tmp = new THREE.Color();
        for (let i = 0; i < xmas.cols.length; i++) { const on = (i + k0) % 3 !== 0; tmp.copy(xmas.cols[(i + (k0 >> 2)) % xmas.cols.length]).multiplyScalar(on ? 1 : 0.15); L2.setColorAt(i, tmp); }
        L2.instanceColor.needsUpdate = true;
        xmas.star.rotation.y = t * 0.8;
        for (const sw of swings) if (!sw.busy) { sw.w += (-(9.8 / sw.L) * Math.sin(sw.a) - 0.7 * sw.w) * dt; sw.a += sw.w * dt; sw.group.rotation.x = -sw.a + Math.sin(t * 0.9 + sw.pos.x) * 0.02; }   // pusta huśtawka wygasa (wahadło z tłumieniem) i lekko kołysze się na wietrze
      }
      if (seller && inEstate(cam)) {   // sprzedawca: oddycha, odwraca głowę do gracza, czasem przeciera ladę
        const S2 = seller, dx = cam.x - S2.x, dz = cam.z - S2.z, near = dx * dx + dz * dz < 64;
        let rel = Math.atan2(dx, dz) - S2.p.root.rotation.y; rel = Math.atan2(Math.sin(rel), Math.cos(rel));   // kąt do gracza względem tułowia (−π…π)
        const want = near ? Math.max(-0.9, Math.min(0.9, rel)) : 0;
        if (S2.p.head) S2.p.head.rotation.y += (want - S2.p.head.rotation.y) * Math.min(1, dt * 3);
        if (S2.p.body) S2.p.body.position.y = (S2.p.body.userData.y0 ??= S2.p.body.position.y) + Math.sin(t * 1.6) * 0.004;
        const wipe = Math.max(0, Math.sin(t * 0.35)) > 0.85 ? Math.sin(t * 6) * 0.25 : 0;
        if (S2.p.arms[1]) S2.p.arms[1].rotation.x = -0.6 * (wipe ? 1 : 0) + wipe * 0.3;
      }
      flakes.visible = inEstate(cam) && !klatka.inside(cam);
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
    },
  };
}
