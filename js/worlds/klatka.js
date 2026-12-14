// Klatka schodowa w bloku A (wejście nr 12, x = 18) i mieszkanie na 1. piętrze — jak w starym polskim bloku:
// lastryko na schodach i podestach, zielona lamperia lakierem do 1,5 m (idzie ukosem wzdłuż biegu), wyżej kremowy tynk,
// zielone tralki z drewnianą poręczą, skrzynki pocztowe, skrzynki elektryczne, drzwi obite skajem z numerkami,
// okna na półpiętrach. Parter jest podniesiony o pół piętra (jak w prawdziwych blokach): z wejścia bieg w górę.
// Mieszkanie (drzwi lewe na podeście 1. piętra, otwarte): przedpokój, salon (meblościanka, kanapa, choinka, dywan
// na ścianie), kuchnia (szafki, kuchenka, cerata, lodówka), pokój (biurko z komputerem, worek treningowy), łazienka
// (wanna z zasłonką, granatowe kafle ze szlaczkiem, pralka, sedes, umywalka z lustrem).
// Wszystko we współrzędnych bloku (jak reszta winter.js; ox/oz dodaje się przy wstawianiu).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../textures.js?v=2612141900';
import { worldUV } from '../builder.js?v=2612141900';
import { buildMieszkanie, FY as AFY, CY as ACY, DH as ADH, ADZ as AADZ, APT_RECTS, BALC_DOOR, FRONT_HOLES } from './mieszkanie.js?v=2612141900';
export { FRONT_HOLES };

export const KL = { x0: 16.2, x1: 19.8, z0: -34, z1: -28, top: 12.6, dx0: 17.3, dx1: 18.7, dh: 2.45 };   // klatka (dziura w bryle bloku)
// dziury w kolizji bloku A: klatka, mieszkanie (3 prostokąty), drzwi mieszkania z klatki, drzwi balkonowe
export const KL_HOLES = [[KL.x0, 0, KL.z0, KL.x1, KL.top, KL.z1 + 0.01], ...APT_RECTS.map(([a, b, c, d]) => [a, AFY, b, c, ACY, d]),
  [16.0, AFY, AADZ[0], KL.x0 + 0.1, AFY + ADH, AADZ[1]], [BALC_DOOR[0], AFY, -28.4, BALC_DOOR[1], AFY + ADH, -27.9]];
// pudełko a minus pudełko h (oba [x0,y0,z0,x1,y1,z1]) → do 6 pudełek wokół dziury
export function subBox(a, h) {
  if (h[0] >= a[3] || h[3] <= a[0] || h[1] >= a[4] || h[4] <= a[1] || h[2] >= a[5] || h[5] <= a[2]) return [a];
  const out = [], c = [...a];
  for (let ax = 0; ax < 3; ax++) {
    if (h[ax] > c[ax]) { const p = [...c]; p[ax + 3] = h[ax]; out.push(p); c[ax] = h[ax]; }
    if (h[ax + 3] < c[ax + 3]) { const p = [...c]; p[ax] = h[ax + 3]; out.push(p); c[ax + 3] = h[ax + 3]; }
  }
  return out;
}

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export function buildKlatka({ G, B, ox, oz, pixelTex, dither }) {
  const tex = (key, w, h, fn) => pixelTex(canvasTexture(key, w, h, fn));
  const D = THREE.DoubleSide;
  // materiały wnętrz: tekstura świeci sama w ~35% (emissiveMap), resztę dają lampy — w środku nie jest czarno
  // (bez własnych PointLightów: każde dodatkowe światło kosztuje we wszystkich materiałach całej gry)
  const memo = new Map(), once = (key, mk) => memo.get(key) || memo.set(key, mk()).get(key);
  const IM = (map, e = 0x8a867e) => once(map.uuid + e, () => new THREE.MeshLambertMaterial({ map, emissive: e, emissiveMap: map, side: D }));
  const IC = (c, k = 0.55) => once(c + ':' + k, () => new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(k), side: D }));
  const GL = (c) => new THREE.MeshBasicMaterial({ color: c });
  // ---- zestaw: geometrie zbierane per materiał, na końcu łączone (kilkadziesiąt wywołań rysowania na całość) ----
  const kit = new Map();
  const put = (m, g) => { if (!kit.has(m)) kit.set(m, []); kit.get(m).push(g); };
  const bx = (m, x0, y0, z0, x1, y1, z1, tile = 1) => {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0), g = new THREE.BoxGeometry(w, h, d);
    worldUV(g, w, h, d, tile); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); put(m, g); return g;
  };
  const sol = (x0, y0, z0, x1, y1, z1) => B.solid(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));
  const bxs = (m, x0, y0, z0, x1, y1, z1, tile) => { bx(m, x0, y0, z0, x1, y1, z1, tile); sol(x0, y0, z0, x1, y1, z1); };
  const quad = (m, p, uv) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); put(m, g);
  };
  // ściana pionowa: stała x (wzdłuż z) albo stała z (wzdłuż x); UV w metrach / tile (tapeta ciągła przez kawałki)
  const wallX = (m, x, za, zb, ya, yb, tu = 1, tv = tu, y0 = 0) => quad(m, [[x, ya, za], [x, ya, zb], [x, yb, zb], [x, yb, za]], [[za / tu, (ya - y0) / tv], [zb / tu, (ya - y0) / tv], [zb / tu, (yb - y0) / tv], [za / tu, (yb - y0) / tv]]);
  const wallZ = (m, z, xa, xb, ya, yb, tu = 1, tv = tu, y0 = 0) => quad(m, [[xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z]], [[xa / tu, (ya - y0) / tv], [xb / tu, (ya - y0) / tv], [xb / tu, (yb - y0) / tv], [xa / tu, (yb - y0) / tv]]);
  const floorQ = (m, xa, za, xb, zb, y, t = 1) => quad(m, [[xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb]], [[xa / t, -za / t], [xb / t, -za / t], [xb / t, -zb / t], [xa / t, -zb / t]]);
  const cyl = (m, rt, rb, h, x, y, z, seg = 10) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y + h / 2, z); put(m, g); return g; };
  const sph = (m, r, x, y, z, seg = 8) => { const g = new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)); g.translate(x, y, z); put(m, g); };
  const plane = (m, w, h, x, y, z, ry = 0, rx = 0) => { const g = new THREE.PlaneGeometry(w, h); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); put(m, g); };
  const addMesh = (o) => { o.position.x += ox; o.position.z += oz; G.add(o); return o; };

  // ---------- tekstury ----------
  const R = rng(1212);
  const plasterT = tex('kl-tynk', 32, 32, (g) => { dither(g, 0, 0, 32, 32, [212, 198, 168], rng(5), 0.4); g.fillStyle = 'rgba(120,100,70,.12)'; g.fillRect(3, 20, 9, 5); g.fillRect(22, 4, 6, 9); });
  const lampT = tex('kl-lamperia', 32, 32, (g) => {   // lakier olejny: lekko błyszczący, zacieki, ciemna kreska na górze
    dither(g, 0, 0, 32, 32, [74, 128, 94], rng(6), 0.35);
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 0; x < 32; x += 7) g.fillRect(x, 0, 2, 32);
    g.fillStyle = '#2e5a3a'; g.fillRect(0, 0, 32, 2); g.fillStyle = 'rgba(40,30,20,.25)'; g.fillRect(0, 29, 32, 3);
  });
  const terrT = tex('kl-lastryko', 32, 32, (g) => {   // lastryko: brązowe z kamyczkami
    dither(g, 0, 0, 32, 32, [146, 104, 80], rng(7), 0.5);
    const r = rng(8); for (let i = 0; i < 70; i++) { g.fillStyle = ['#e8dcc8', '#2a1a12', '#b8481c', '#d8c0a0', '#5a3a28'][i % 5]; g.fillRect(r() * 32 | 0, r() * 32 | 0, 1 + (r() < 0.2), 1); }
  });
  const ceilT = tex('kl-sufit', 16, 16, (g) => dither(g, 0, 0, 16, 16, [214, 210, 202], rng(9), 0.35));
  const skajT = tex('kl-skaj', 32, 64, (g) => {   // drzwi obite skajem, pikowane guzikami
    g.fillStyle = '#5a3020'; g.fillRect(0, 0, 32, 64);
    g.fillStyle = '#6e3c28'; for (let y = 0; y < 64; y += 8) for (let x = (y / 8 & 1) * 4; x < 32; x += 8) { g.fillRect(x + 1, y + 1, 6, 6); }
    g.fillStyle = '#c8a060'; for (let y = 4; y < 64; y += 8) for (let x = (y / 8 & 1) ? 0 : 4; x < 32; x += 8) g.fillRect(x, y, 1, 1);
    g.fillStyle = '#3a1e12'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 63, 32, 1); g.fillRect(0, 0, 1, 64); g.fillRect(31, 0, 1, 64);
  });
  const woodT = tex('kl-drewno', 32, 64, (g) => {   // fornir „olcha” z płycinami (drzwi, szafki)
    dither(g, 0, 0, 32, 64, [168, 92, 44], rng(10), 0.3);
    g.fillStyle = 'rgba(90,40,10,.35)'; for (let x = 0; x < 32; x += 3) g.fillRect(x, 0, 1, 64);
    g.strokeStyle = '#6a3412'; g.lineWidth = 1; g.strokeRect(4.5, 5.5, 23, 24); g.strokeRect(4.5, 34.5, 23, 24);
    g.fillStyle = 'rgba(255,220,170,.25)'; g.fillRect(5, 6, 22, 1); g.fillRect(5, 35, 22, 1);
  });
  const cabT = tex('kl-szafka', 32, 32, (g) => {   // front szafki kuchennej z łukiem
    dither(g, 0, 0, 32, 32, [170, 90, 40], rng(11), 0.3);
    g.strokeStyle = '#6a3010'; g.beginPath(); g.moveTo(6, 28); g.lineTo(6, 10); g.quadraticCurveTo(16, 2, 26, 10); g.lineTo(26, 28); g.closePath(); g.stroke();
    g.fillStyle = '#2a1a10'; g.fillRect(27, 14, 1, 6); g.fillStyle = '#4a2a14'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32);
  });
  const nightT = tex('kl-noc', 32, 32, (g) => {   // za oknem: noc, śnieg, światła bloku naprzeciwko
    const gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, '#0a1020'); gr.addColorStop(1, '#2a2a3a'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#3a3a44'; g.fillRect(0, 12, 32, 20);
    const r = rng(12); for (let y = 14; y < 30; y += 4) for (let x = 1; x < 32; x += 4) { g.fillStyle = r() < 0.3 ? '#e8b060' : r() < 0.5 ? '#8a90a8' : '#22222a'; g.fillRect(x, y, 2, 2); }
    g.fillStyle = '#e8ecf4'; for (let i = 0; i < 14; i++) g.fillRect(r() * 32 | 0, r() * 32 | 0, 1, 1);
    g.fillStyle = '#d8dce4'; g.fillRect(0, 30, 32, 2);
  });
  const mailT = tex('kl-skrzynki', 32, 24, (g) => {
    g.fillStyle = '#8a8e90'; g.fillRect(0, 0, 32, 24);
    for (let y = 0; y < 24; y += 6) for (let x = 0; x < 32; x += 8) { g.fillStyle = '#a8acae'; g.fillRect(x + 1, y + 1, 6, 4); g.fillStyle = '#1a1a1a'; g.fillRect(x + 2, y + 2, 4, 1); g.fillStyle = '#e8e8e0'; g.fillRect(x + 5, y + 4, 1, 1); }
  });

  const plasterM = IM(plasterT), lampM = IM(lampT), terrM = IM(terrT, 0x4a4038), ceilM = IM(ceilT, 0x6a6860);
  const riserM = IC(0xa89c8c, 0.45), stairBaseM = IC(0x4a805e, 0.4);
  const nosM = IC(0x8a3a20, 0.3), railM = IC(0x2e6a40, 0.3), handM = IC(0x5a2e14, 0.3), skajM = IM(skajT, 0x3a2a20), woodM = IM(woodT, 0x4a3420);
  const nightM = new THREE.MeshBasicMaterial({ map: nightT, side: D }), frameM = IC(0xe8e4dc, 0.4), brassM = IC(0xc8a040, 0.4);
  const steelM = new THREE.MeshPhongMaterial({ color: 0xb8bcc0, emissive: 0x303234, shininess: 80, specular: 0xffffff, side: D });
  const glassM = new THREE.MeshPhongMaterial({ color: 0xc8d8e0, transparent: true, opacity: 0.25, emissive: 0x202830, shininess: 90, specular: 0xffffff, depthWrite: false, side: D });
  const mirrorT = tex('kl-lustro', 32, 48, (g) => {   // lustro: jasne srebro z odbiciem pokoju i ukośnymi odblaskami (ciemne wyglądało jak dziura w ścianie)
    const gr = g.createLinearGradient(0, 0, 32, 48); gr.addColorStop(0, '#d8e0e6'); gr.addColorStop(0.5, '#a4b0ba'); gr.addColorStop(1, '#c4ccd2'); g.fillStyle = gr; g.fillRect(0, 0, 32, 48);
    g.fillStyle = 'rgba(120,90,70,.35)'; g.fillRect(0, 30, 32, 18);   // odbite ściany/meble na dole
    g.fillStyle = 'rgba(255,255,255,.55)'; for (const [x, w] of [[6, 4], [13, 2], [22, 3]]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w - 14, 48); g.lineTo(x - 14, 48); g.fill(); }
  });
  const mirrorM = new THREE.MeshBasicMaterial({ map: mirrorT, color: 0xc8ccd0, side: D });
  const enamelM = new THREE.MeshPhongMaterial({ color: 0xeae6dc, emissive: 0x4a4844, shininess: 60, specular: 0x888888, side: D });

  const hand2M = IC(0x7a4422, 0.35);
  // listwa po skosie (stała x): od (z0,y0) do (z1,y1), przekrój w (pion) × h (poziom)
  const rail = (m, x, z0, y0, z1, y1, w, h) => {
    const g = new THREE.BoxGeometry(h, w, Math.hypot(z1 - z0, y1 - y0));
    g.rotateX(-Math.atan2(y1 - y0, z1 - z0)); g.translate(x, (y0 + y1) / 2, (z0 + z1) / 2); put(m, g);
  };
  // ================= KLATKA SCHODOWA =================
  const SX0 = KL.x0, SX1 = KL.x1, SZF = -28.12, SZB = KL.z0, ZLF = -29.6, ZLB = -32.6, XW0 = 17.95, XW1 = 18.05, T = 0.375;
  const yk = (k) => 0.32 + 1.4 * k, KMAX = 7, TOP = KL.top;
  // podesty: przednie (parzyste) przy oknach, tylne (nieparzyste) z drzwiami mieszkań
  for (let k = 0; k <= KMAX; k++) {
    const y = yk(k);
    if (k % 2 === 0) bxs(terrM, SX0, k ? y - 0.25 : 0, ZLF, SX1, y, k ? SZF : -27.99);   // parter: aż do progu
    else bxs(terrM, SX0, k === 1 ? 0 : y - 0.25, SZB, SX1, y, ZLB);
  }
  // biegi: 8 stopni po 17,5 cm (przechodzi się bez skoku), lastryko z rudym kantem, podniebienie i policzek od strony duszy
  for (let k = 0; k < KMAX; k++) {
    const A = k % 2 === 0, xa = A ? SX0 : XW1, xb = A ? XW0 : SX1, y0 = yk(k);
    for (let i = 1; i <= 8; i++) {
      const top = y0 + i * 0.175, za = A ? ZLF - i * T : ZLB + (i - 1) * T, zb = A ? ZLF - (i - 1) * T : ZLB + i * T;
      const bot = k < 2 ? 0 : y0 - 0.3 + (i - 1) * 0.175;
      bx(terrM, xa, top - 0.04, za, xb, top, zb, 0.5); bx(k < 2 ? stairBaseM : riserM, xa, bot, za, xb, top - 0.04, zb); sol(xa, bot, za, xb, top, zb);   // stopnica z lastryka, pod nią beton (parter: zamurowany, malowany)
      if (A) bx(nosM, xa, top - 0.035, zb - 0.04, xb, top + 0.004, zb + 0.004); else bx(nosM, xa, top - 0.035, za - 0.004, xb, top + 0.004, za + 0.04);
    }
    const zl = A ? ZLF : ZLB, zh = A ? ZLB : ZLF, yl = y0 - 0.48, yh = y0 + 1.4 - 0.48;
    if (k >= 2) quad(ceilM, [[xa, yl, zl], [xb, yl, zl], [xb, yh, zh], [xa, yh, zh]], [[0, 0], [1, 0], [1, 3], [0, 3]]);
    const xs = A ? XW0 + 0.002 : XW1 - 0.002;
    quad(plasterM, [[xs, k < 2 ? 0 : yl, zl], [xs, k < 2 ? 0 : yh, zh], [xs, yh + 0.68, zh], [xs, yl + 0.68, zl]], [[0, 0], [3, 0], [3, 1], [0, 1]]);
    // balustrada jak w bloku z lat 70.: płaskownik po skosie nad kantami stopni, dwie kwadratowe tralki na stopień
    // (od stopnicy do poręczy), pod poręczą stalowy płaskownik, na nim brązowa poręcz z PCV; słupki na końcach
    const xr = A ? XW0 - 0.035 : XW1 + 0.035, sy = (z) => y0 + 1.4 * (z - zl) / (zh - zl);   // linia kantów stopni
    rail(railM, xr, zl, sy(zl) + 0.1, zh, sy(zh) + 0.1, 0.012, 0.04);                    // dolny płaskownik
    rail(railM, xr, zl, sy(zl) + 0.86, zh, sy(zh) + 0.86, 0.014, 0.03);                  // płaskownik pod poręczą
    rail(handM, xr, zl, sy(zl) + 0.9, zh, sy(zh) + 0.9, 0.06, 0.05);                     // poręcz
    rail(hand2M, xr, zl, sy(zl) + 0.925, zh, sy(zh) + 0.925, 0.044, 0.012);              // jaśniejszy wierzch poręczy
    for (let i = 1; i <= 8; i++) for (const f of [0.28, 0.72]) {
      const z = A ? ZLF - (i - 1 + f) * T : ZLB + (i - 1 + f) * T, foot = y0 + i * 0.175;
      bx(railM, xr - 0.009, foot, z - 0.009, xr + 0.009, sy(z) + 0.86, z + 0.009);
    }
    for (const z of [zl, zh]) bx(railM, xr - 0.02, sy(z), z - 0.02, xr + 0.02, sy(z) + 0.9, z + 0.02);   // słupki
  }
  // zakręt poręczy nad duszą: przy każdym podeście łącznik między biegiem w górę i w dół (ta sama wysokość)
  for (let k = 1; k < KMAX; k++) {
    const y = yk(k), z = k % 2 ? ZLB : ZLF;
    for (const [m, dy, w, h] of [[railM, 0.1, 0.04, 0.012], [railM, 0.86, 0.03, 0.014], [handM, 0.9, 0.05, 0.06], [hand2M, 0.925, 0.012, 0.044]]) bx(m, XW0 - 0.035 - h / 2, y + dy - w / 2, z - h / 2, XW1 + 0.035 + h / 2, y + dy + w / 2, z + h / 2);
    for (const x of [XW0 + 0.02, XW1 - 0.02]) bx(railM, x - 0.009, y, z - 0.009, x + 0.009, y + 0.86, z + 0.009);
  }
  sol(XW0, 0, ZLB, XW1, TOP, ZLF);   // dusza schodów (nie przeskoczysz na drugi bieg)
  {   // najwyższy podest: barierka nad dalszym biegiem w dół
    const y = yk(KMAX);
    const z = ZLB, x0 = XW0 - 0.035, x1 = SX1 - 0.02;   // ten sam przekrój co na biegach, od ostatniego biegu do ściany
    for (const [m, dy, w, h] of [[railM, 0.1, 0.04, 0.012], [railM, 0.86, 0.03, 0.014], [handM, 0.9, 0.05, 0.06], [hand2M, 0.925, 0.012, 0.044]]) bx(m, x0, y + dy - w / 2, z - h / 2, x1, y + dy + w / 2, z + h / 2);
    for (let x = XW1 + 0.06; x < x1; x += 0.125) bx(railM, x - 0.009, y, z - 0.009, x + 0.009, y + 0.86, z + 0.009);
    bx(railM, x1 - 0.04, y, z - 0.02, x1, y + 0.9, z + 0.02);
    sol(XW1, y, ZLB - 0.03, SX1, y + 1.1, ZLB + 0.03);
  }
  // ściany: tynk na całą wysokość (z otworem drzwi mieszkania na 1. piętrze), lamperia lakierem ukosem po biegach
  const AY = AFY, ADZ0 = AADZ[0], ADZ1 = AADZ[1];
  for (const [za, zb, ya, yb] of [[SZB, ADZ0, 0, TOP], [ADZ1, SZF, 0, TOP], [ADZ0, ADZ1, 0, AY], [ADZ0, ADZ1, AY + ADH, TOP]]) wallX(plasterM, SX0 + 0.004, za, zb, ya, yb);
  wallX(plasterM, SX1 - 0.004, SZB, SZF, 0, TOP);
  wallZ(plasterM, SZB + 0.004, SX0, SX1, 0, TOP);
  for (const [xa, xb, ya, yb] of [[SX0, KL.dx0, 0, TOP], [KL.dx1, SX1, 0, TOP], [KL.dx0, KL.dx1, KL.dh, TOP]]) wallZ(plasterM, SZF - 0.004, xa, xb, ya, yb);
  floorQ(ceilM, SX0, SZB, SX1, SZF, TOP - 0.01);
  const LH = 1.5;
  const lampFlatX = (x, za, zb, y) => quad(lampM, [[x, y, za], [x, y, zb], [x, y + LH, zb], [x, y + LH, za]], [[za, 0], [zb, 0], [zb, 1], [za, 1]]);
  const lampSlopeX = (x, za, ya, zb, yb) => quad(lampM, [[x, ya, za], [x, yb, zb], [x, yb + LH, zb], [x, ya + LH, za]], [[za, 0], [zb, 0], [zb, 1], [za, 1]]);
  const lampFlatZ = (z, xa, xb, y) => quad(lampM, [[xa, y, z], [xb, y, z], [xb, y + LH, z], [xa, y + LH, z]], [[xa, 0], [xb, 0], [xb, 1], [xa, 1]]);
  const LX0 = SX0 + 0.01, LX1 = SX1 - 0.01;
  for (let k = 0; k < KMAX; k += 2) {   // lewa ściana: bieg w górę (parzyste) + oba podesty
    const y = yk(k);
    lampFlatX(LX0, ZLF, SZF, y); lampSlopeX(LX0, ZLF, y, ZLB, y + 1.4);
    if (k + 1 === 3) { lampFlatX(LX0, SZB, ADZ0, y + 1.4); lampFlatX(LX0, ADZ1, ZLB, y + 1.4); } else lampFlatX(LX0, SZB, ZLB, y + 1.4);
  }
  for (let k = 1; k < KMAX; k += 2) { const y = yk(k); lampFlatX(LX1, SZB, ZLB, y); lampSlopeX(LX1, ZLB, y, ZLF, y + 1.4); lampFlatX(LX1, ZLF, SZF, y + 1.4); }
  lampFlatX(LX1, ZLF, SZF, yk(0)); lampFlatX(LX1, SZB, ZLB, yk(KMAX));
  for (let k = 1; k <= KMAX; k += 2) lampFlatZ(SZB + 0.01, SX0, SX1, yk(k));
  lampFlatZ(SZF - 0.01, SX0, KL.dx0, yk(0)); lampFlatZ(SZF - 0.01, KL.dx1, SX1, yk(0));
  for (let k = 2; k <= KMAX; k += 2) lampFlatZ(SZF - 0.01, SX0, SX1, yk(k));
  // ściana frontowa (kolizja) z otworem wejścia, ościeżnica
  for (const [xa, xb, ya, yb] of [[SX0, KL.dx0, 0, TOP], [KL.dx1, SX1, 0, TOP], [KL.dx0, KL.dx1, KL.dh, TOP]]) sol(xa, ya, SZF, xb, yb, -27.98);
  for (const x of [KL.dx0 - 0.08, KL.dx1]) bx(handM, x, 0.32, -28.16, x + 0.08, KL.dh, -27.96);
  bx(handM, KL.dx0 - 0.08, KL.dh, -28.16, KL.dx1 + 0.08, KL.dh + 0.1, -27.96);
  // okna na półpiętrach (przednie podesty)
  for (let k = 2; k <= KMAX; k += 2) {
    const y = yk(k) + 1.55, x0 = 17.35, x1 = 18.65;
    wallZ(nightM, SZF - 0.02, x0, x1, y, y + 0.95, 1.3, 0.95, y);
    for (const xx of [x0 - 0.05, 18 - 0.025, x1]) bx(frameM, xx, y, SZF - 0.08, xx + 0.05, y + 0.95, SZF - 0.02);
    for (const yy of [y - 0.05, y + 0.95]) bx(frameM, x0 - 0.05, yy, SZF - 0.08, x1 + 0.05, yy + 0.05, SZF - 0.02);
    bx(terrM, x0 - 0.1, y - 0.08, SZF - 0.25, x1 + 0.1, y - 0.04, SZF);   // parapet z lastryka
  }
  // drzwi mieszkań na tylnych podestach (obite skajem, ościeżnica, numerek, wycieraczka)
  let aptNo = 1;
  const doorPlate = (x, y, z, ry) => { plane(brassM, 0.1, 0.07, x, y, z, ry); };
  for (let k = 1; k <= KMAX; k += 2) {
    const y = yk(k);
    for (const side of [-1, 1, 0]) {
      const no = aptNo++;
      if (k === 3 && side === -1) continue;   // to są otwarte drzwi do mieszkania (niżej)
      if (side === 0) {   // tylna ściana
        bx(skajM, 17.55, y, SZB, 18.45, y + 2.05, SZB + 0.05); bx(handM, 17.49, y, SZB, 17.55, y + 2.1, SZB + 0.08); bx(handM, 18.45, y, SZB, 18.51, y + 2.1, SZB + 0.08); bx(handM, 17.49, y + 2.05, SZB, 18.51, y + 2.11, SZB + 0.08);
        bx(brassM, 18.3, y + 1.0, SZB + 0.05, 18.4, y + 1.03, SZB + 0.1); doorPlate(18, y + 1.65, SZB + 0.056, 0);
        bx(IC(0x5a4a3a, 0.3), 17.6, y + 0.002, SZB + 0.1, 18.4, y + 0.012, SZB + 0.55);
      } else {
        const x = side < 0 ? SX0 : SX1, s = side < 0 ? 1 : -1;
        bx(skajM, x, y, ADZ0, x + s * 0.05, y + 2.05, ADZ1); bx(handM, x, y, ADZ0 - 0.06, x + s * 0.08, y + 2.1, ADZ0); bx(handM, x, y, ADZ1, x + s * 0.08, y + 2.1, ADZ1 + 0.06); bx(handM, x, y + 2.05, ADZ0 - 0.06, x + s * 0.08, y + 2.11, ADZ1 + 0.06);
        bx(brassM, x + s * 0.05, y + 1.0, ADZ1 - 0.15, x + s * 0.1, y + 1.03, ADZ1 - 0.05); doorPlate(x + s * 0.056, y + 1.65, (ADZ0 + ADZ1) / 2, s > 0 ? Math.PI / 2 : -Math.PI / 2);
        bx(IC(0x4a3a2a, 0.3), x + s * 0.1, y + 0.002, ADZ0 + 0.05, x + s * 0.55, y + 0.012, ADZ1 - 0.05);
      }
    }
    bx(IC(0x8a8c88, 0.35), 18.95, y + 1.5, SZB, 19.6, y + 2.2, SZB + 0.12);   // skrzynka elektryczna z licznikami
    bx(IC(0x1a1a1a, 0.2), 19.0, y + 1.6, SZB + 0.12, 19.55, y + 1.62, SZB + 0.125);
    cyl(IC(0x2a2a2a, 0.2), 0.015, 0.015, TOP - y - 2.2, 19.7, y + 2.2, SZB + 0.06, 5);   // kable w górę
  }
  // parter: skrzynki pocztowe, kaloryfer, wycieraczka przy wejściu
  { const m = IM(mailT, 0x4a4a4a); bx(m, SX1 - 0.12, 1.0, -29.5, SX1, 1.75, -28.4); }
  for (let i = 0; i < 6; i++) bx(IC(0xd8d4c8, 0.4), SX0 + 0.04, 0.45, -29.4 + i * 0.13, SX0 + 0.12, 1.05, -29.31 + i * 0.13);
  bx(IC(0x3a3632, 0.3), 17.4, 0.322, -29.4, 18.6, 0.332, -28.3);
  // lampy: mleczne klosze pod każdym podestem + dwie żarówki świecące naprawdę
  for (let k = 0; k <= KMAX; k++) {
    const front = k % 2 === 0, y = Math.min(yk(k) + 2.52, TOP - 0.05), z = front ? -28.86 : -33.3;
    sph(GL(0xfff0d0), 0.13, 18.9, y - 0.06, z, 10);
  }

  // ================= MIESZKANIE (mieszkanie.js) =================
  const apt = buildMieszkanie({ ox, oz, bx, sol, quad, wallX, wallZ, floorQ, cyl, sph, plane, put, addMesh, IM, IC, GL, tex, dither, rng,
    M: { plasterM, woodM, skajM, handM, brassM, glassM, mirrorM, enamelM, steelM, frameM, nightM, cabM: IM(cabT, 0x6a4a30) } });

  // ---- połącz wszystko per materiał ----
  for (const [m, list] of kit) {
    const geo = mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g));
    if (!geo) { console.warn('klatka: nie da się połączyć', m); continue; }
    addMesh(new THREE.Mesh(geo, m));
  }
  const inside = (p) => {
    const x = p.x - ox, z = p.z - oz;
    return (x > SX0 && x < SX1 && z > SZB && z < -27.98 && p.y < TOP) || (p.y > AFY - 0.3 && p.y < ACY && APT_RECTS.some(([a, b, c, d]) => x > a && x < c + 0.2 && z > b && z < d));
  };
  return { inside, apt };
}
