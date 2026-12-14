// Mieszkanie na 1. piętrze klatki nr 12 (blok A), wg zdjęć: długi przedpokój (na wprost salon, po prawej kuchnia,
// po lewej pokój i łazienka), salon z choinką, kanapą, regałem z książkami, telewizorem i wyjściem na balkon,
// pokój z dywanem na ścianie, łóżkiem, workiem bokserskim i biurkiem z komputerem, kuchnia z ceratą i firanką,
// łazienka z wanną. Wymiary pod postać (promień 0,32 m): drzwi 1,1–1,2 m, przedpokój 2,4 m, sufit 2,9 m,
// między meblami ≥ 1,2 m przejścia. Współrzędne bloku (ox/oz dodaje klatka.js).
import * as THREE from 'three';

export const FY = 4.52, CY = 7.42, DH = 2.3;                 // podłoga, sufit, wysokość drzwi
export const ADZ = [-33.95, -32.85];                         // drzwi z klatki (ściana x = 16.08…16.2)
// prostokąty mieszkania (x0, z0, x1, z1): przedpokój + pokój + łazienka, salon, kuchnia
export const APT_RECTS = [[9.0, -35.2, 16.08, -28.3], [4.8, -36.0, 9.0, -28.3], [11.4, -39.7, 16.08, -35.2]];
export const BALC_DOOR = [7.2, 8.3], SALON_WIN = [5.35, 6.95], SILL = 0.85;
export const FRONT_HOLES = [[BALC_DOOR[0], FY, BALC_DOOR[1], FY + DH], [SALON_WIN[0], FY + SILL, SALON_WIN[1], FY + DH]];   // otwory w fasadzie (x0, y0, x1, y1)

export function buildMieszkanie(K) {
  const { bx, sol, quad, wallX, wallZ, floorQ, cyl, sph, plane, put, addMesh, IM, IC, GL, tex, dither, rng, M, ox, oz } = K;
  const { plasterM, woodM, skajM, handM, brassM, glassM, mirrorM, enamelM, steelM, frameM, nightM, cabM } = M;
  const D = THREE.DoubleSide, H = CY - FY, WT = 0.05, seats = [];
  const bxs = (m, x0, y0, z0, x1, y1, z1, t) => { bx(m, x0, y0, z0, x1, y1, z1, t); sol(x0, y0, z0, x1, y1, z1); };
  const alphaM = (map, e = 0x8a867e) => new THREE.MeshLambertMaterial({ map, emissive: e, emissiveMap: map, side: D, alphaTest: 0.5, transparent: true });

  // ================= tekstury =================
  const wpRoseT = tex('m-tapeta-roze', 64, 64, (g) => {   // kremowa w pasy z różami (salon, pokój)
    dither(g, 0, 0, 64, 64, [228, 206, 178], rng(31), 0.22);
    for (const x0 of [0, 32]) {
      g.fillStyle = '#ecd8be'; g.fillRect(x0 + 2, 0, 13, 64);
      g.fillStyle = '#c89a78'; g.fillRect(x0 + 1, 0, 1, 64); g.fillRect(x0 + 15, 0, 1, 64);
      g.fillStyle = 'rgba(170,110,80,.35)'; g.fillRect(x0 + 21, 0, 1, 64); g.fillRect(x0 + 25, 0, 1, 64);
    }
    const rose = (x, y) => {
      g.fillStyle = '#7a8a4a'; g.fillRect(x - 5, y + 2, 3, 2); g.fillRect(x + 3, y - 3, 3, 2); g.fillRect(x - 1, y + 4, 1, 3);
      g.fillStyle = '#c8604c'; g.beginPath(); g.arc(x, y, 3.4, 0, 6.3); g.fill();
      g.fillStyle = '#e8987e'; g.fillRect(x - 2, y - 2, 3, 2); g.fillStyle = '#8a2e26'; g.fillRect(x, y, 1, 1); g.fillRect(x - 1, y + 1, 1, 1);
    };
    for (const [x, y] of [[8, 9], [8, 41], [40, 25], [40, 57]]) rose(x, y);
    g.fillStyle = 'rgba(200,130,100,.55)'; for (const [x, y] of [[8, 25], [40, 9], [8, 57], [40, 41]]) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
  });
  const wpHallT = tex('m-tapeta-hall', 64, 64, (g) => {   // brązowa z ornamentem w pasy (przedpokój)
    dither(g, 0, 0, 64, 64, [128, 80, 48], rng(32), 0.25);
    g.strokeStyle = 'rgba(70,36,16,.7)'; g.lineWidth = 1;
    for (const x0 of [0, 32]) {
      g.fillStyle = 'rgba(80,40,18,.5)'; g.fillRect(x0 + 2, 0, 1, 64); g.fillRect(x0 + 14, 0, 1, 64);
      for (let y = 0; y < 64; y += 16) { g.beginPath(); g.moveTo(x0 + 8, y); g.bezierCurveTo(x0 + 13, y + 4, x0 + 3, y + 10, x0 + 8, y + 16); g.stroke(); g.fillStyle = 'rgba(170,110,60,.5)'; g.fillRect(x0 + 7, y + 7, 3, 2); }
      g.fillStyle = 'rgba(160,104,64,.35)'; for (let y = 4; y < 64; y += 8) g.fillRect(x0 + 24, y, 2, 2);
    }
  });
  const wpKitchT = tex('m-tapeta-kuchnia', 32, 32, (g) => {
    dither(g, 0, 0, 32, 32, [230, 214, 186], rng(33), 0.2);
    g.fillStyle = 'rgba(190,150,100,.5)'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32);
    g.fillStyle = '#b8784a'; g.fillRect(15, 14, 3, 3); g.fillStyle = '#7a8a4a'; g.fillRect(18, 16, 3, 1); g.fillRect(13, 13, 2, 1);
  });
  const ceilT = tex('m-sufit', 32, 32, (g) => {   // stary tynk z zaciekami
    dither(g, 0, 0, 32, 32, [182, 170, 156], rng(34), 0.45);
    g.fillStyle = 'rgba(110,90,70,.12)'; g.fillRect(4, 6, 12, 7); g.fillRect(19, 18, 9, 10); g.fillStyle = 'rgba(255,250,240,.12)'; g.fillRect(8, 22, 8, 5);
  });
  const parqT = tex('m-parkiet', 64, 64, (g) => {   // jodełka, klepki 8×2 px
    g.fillStyle = '#5a3418'; g.fillRect(0, 0, 64, 64);
    const r = rng(35);
    for (let y = -16; y < 80; y += 8) for (let x = 0; x < 64; x += 16) {
      for (const [dx, s] of [[0, 1], [8, -1]]) {
        const c = 112 + (r() * 46 | 0); g.fillStyle = `rgb(${c},${c * 0.6 | 0},${c * 0.32 | 0})`;
        for (let k = 0; k < 8; k++) g.fillRect(x + dx + (s > 0 ? k : 7 - k), y + k + (s > 0 ? 0 : 4), 8, 1);
      }
    }
    g.fillStyle = 'rgba(30,14,4,.4)'; for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 1);
    g.fillStyle = 'rgba(255,220,170,.08)'; for (let i = 0; i < 40; i++) g.fillRect(r() * 64 | 0, r() * 64 | 0, 3, 1);
  });
  const hexT = tex('m-linoleum-hex', 64, 64, (g) => {   // linoleum w sześciokąty z ornamentem (kuchnia)
    g.fillStyle = '#a8784e'; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#e4c898'; g.lineWidth = 2;
    const hx = (cx, cy, r) => { g.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * 6.283 + 0.5236; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.stroke(); };
    for (const [cx, cy] of [[16, 16], [48, 16], [0, 44], [32, 44], [64, 44], [16, 72], [48, 72], [16, -12], [48, -12]]) { hx(cx, cy, 15); g.fillStyle = '#7a4a2a'; g.fillRect(cx - 3, cy - 3, 6, 6); g.fillStyle = '#e4c898'; g.fillRect(cx - 1, cy - 1, 2, 2); }
  });
  const ovalRug = (key, border, field, orn, seed) => tex(key, 128, 80, (g) => {   // owalny dywan z ornamentem i frędzlami
    g.clearRect(0, 0, 128, 80);
    g.strokeStyle = '#f0e8d8'; g.lineWidth = 1; for (let a = 0; a < 6.28; a += 0.05) { g.beginPath(); g.moveTo(64 + Math.cos(a) * 60, 40 + Math.sin(a) * 36); g.lineTo(64 + Math.cos(a) * 63, 40 + Math.sin(a) * 39); g.stroke(); }
    g.fillStyle = border; g.beginPath(); g.ellipse(64, 40, 60, 36, 0, 0, 6.3); g.fill();
    g.fillStyle = orn; g.beginPath(); g.ellipse(64, 40, 55, 32, 0, 0, 6.3); g.fill();
    g.fillStyle = field; g.beginPath(); g.ellipse(64, 40, 52, 29, 0, 0, 6.3); g.fill();
    const r = rng(seed);
    for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = Math.sqrt(r()); const x = 64 + Math.cos(a) * 48 * d, y = 40 + Math.sin(a) * 26 * d; g.fillStyle = [orn, border, '#f0e4c8', '#6a3a2a'][i % 4]; g.fillRect(x | 0, y | 0, 1 + (i % 3 === 0), 1); }
    g.fillStyle = border; g.beginPath(); g.ellipse(64, 40, 16, 10, 0, 0, 6.3); g.fill(); g.fillStyle = orn; g.beginPath(); g.ellipse(64, 40, 10, 6, 0, 0, 6.3); g.fill();
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.fillStyle = i % 2 ? orn : '#f0e4c8'; g.fillRect(64 + Math.cos(a) * 57 | 0, 40 + Math.sin(a) * 33.5 | 0, 2, 2); }
  });
  const rugBlueT = ovalRug('m-dywan-niebieski', '#d8c8a8', '#7a9cb8', '#3a5a7a', 41);
  const rugBeigeT = ovalRug('m-dywan-bezowy', '#e4d4b4', '#c8b088', '#7a4a30', 42);
  const persianT = tex('m-dywan-sciana', 96, 128, (g) => {   // dywan na ścianę: czerwień, czerń, krem, medalion
    g.fillStyle = '#5a1410'; g.fillRect(0, 0, 96, 128);
    g.fillStyle = '#e0d0b0'; g.fillRect(4, 4, 88, 120); g.fillStyle = '#1a1210'; g.fillRect(8, 8, 80, 112); g.fillStyle = '#8a2418'; g.fillRect(12, 12, 72, 104);
    const r = rng(43);
    for (let i = 0; i < 500; i++) { const x = 12 + r() * 72 | 0, y = 12 + r() * 104 | 0; g.fillStyle = ['#2a1a14', '#d8b880', '#5a1a12', '#c88a50'][i % 4]; g.fillRect(x, y, 1 + (i % 5 === 0), 1); }
    for (let y = 10; y < 120; y += 4) { g.fillStyle = (y / 4) % 2 ? '#d8b880' : '#8a2418'; g.fillRect(9, y, 2, 2); g.fillRect(85, y, 2, 2); }
    g.fillStyle = '#1a1210'; g.beginPath(); g.ellipse(48, 64, 26, 40, 0, 0, 6.3); g.fill();
    g.fillStyle = '#e0d0b0'; g.beginPath(); g.ellipse(48, 64, 22, 35, 0, 0, 6.3); g.fill();
    g.fillStyle = '#8a2418'; g.beginPath(); g.ellipse(48, 64, 18, 30, 0, 0, 6.3); g.fill();
    for (let i = 0; i < 120; i++) { const a = r() * 6.283, d = Math.sqrt(r()); g.fillStyle = ['#1a1210', '#d8b880', '#3a5a6a'][i % 3]; g.fillRect(48 + Math.cos(a) * 16 * d | 0, 64 + Math.sin(a) * 27 * d | 0, 2, 1); }
    g.fillStyle = '#1a1210'; g.beginPath(); g.ellipse(48, 64, 7, 11, 0, 0, 6.3); g.fill(); g.fillStyle = '#d8b880'; g.fillRect(46, 60, 4, 8);
    for (const [x, y] of [[22, 22], [74, 22], [22, 106], [74, 106]]) { g.fillStyle = '#1a1210'; g.beginPath(); g.arc(x, y, 7, 0, 6.3); g.fill(); g.fillStyle = '#d8b880'; g.fillRect(x - 2, y - 2, 4, 4); }
  });
  const runnerT = tex('m-chodnik', 64, 32, (g) => {   // chodnik w czarno-białe pasy z frędzlami
    g.fillStyle = '#e8e2d4'; g.fillRect(0, 0, 64, 32);
    const r = rng(44); for (let x = 4; x < 60; x += 5) { g.fillStyle = '#1a1816'; for (let y = 3; y < 29; y++) g.fillRect(x + (r() < 0.25 ? 1 : 0), y, 3, 1); }
    g.fillStyle = '#d8d0c0'; for (let y = 3; y < 29; y += 2) { g.fillRect(0, y, 3, 1); g.fillRect(61, y, 3, 1); }
    g.clearRect(0, 0, 64, 3); g.clearRect(0, 29, 64, 3);
  });
  const floralT = tex('m-zaslona-kwiaty', 64, 64, (g) => {   // zasłony: białe w czerwone kwiaty
    dither(g, 0, 0, 64, 64, [238, 228, 220], rng(45), 0.15);
    const r = rng(46);
    for (let i = 0; i < 22; i++) {
      const x = r() * 60 | 0, y = r() * 60 | 0;
      g.fillStyle = '#7a8a5a'; g.fillRect(x - 2, y + 3, 5, 1); g.fillRect(x + 2, y - 3, 1, 4);
      g.fillStyle = i % 3 ? '#c83a40' : '#e07a7a'; g.fillRect(x, y, 3, 3); g.fillRect(x - 1, y + 1, 5, 1); g.fillStyle = '#7a1a1a'; g.fillRect(x + 1, y + 1, 1, 1);
    }
  });
  const tulleT = tex('m-firanka', 32, 32, (g) => {   // koronkowa firanka (przezroczysta)
    g.clearRect(0, 0, 32, 32); g.fillStyle = 'rgba(250,248,240,.45)'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = 'rgba(255,255,255,.95)';
    for (let y = 0; y < 32; y += 8) for (let x = (y / 8 & 1) * 4; x < 32; x += 8) { g.fillRect(x + 1, y, 2, 1); g.fillRect(x, y + 1, 1, 2); g.fillRect(x + 3, y + 1, 1, 2); g.fillRect(x + 1, y + 3, 2, 1); }
    for (let x = 0; x < 32; x += 2) g.fillRect(x, 30, 1, 2);
  });
  const booksT = tex('m-ksiazki', 64, 32, (g) => {
    g.fillStyle = '#1a1210'; g.fillRect(0, 0, 64, 32);
    const r = rng(47); let x = 0;
    while (x < 64) {
      const w = 2 + (r() * 3 | 0), h = 18 + (r() * 14 | 0), c = ['#5a1a14', '#1a2a4a', '#2a4a2a', '#c8a050', '#3a2a1a', '#e8dcc4', '#6a5a4a', '#7a2a3a'][r() * 8 | 0];
      g.fillStyle = c; g.fillRect(x, 32 - h, w, h); g.fillStyle = 'rgba(255,230,160,.45)'; g.fillRect(x, 32 - h + 3, w, 1); g.fillRect(x, 32 - h + h * 0.6 | 0, w, 1);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w - 1, 32 - h, 1, h); x += w;
    }
  });
  const cherryT = tex('m-wisnia', 32, 32, (g) => { dither(g, 0, 0, 32, 32, [110, 36, 20], rng(48), 0.35); g.fillStyle = 'rgba(40,8,4,.35)'; for (let x = 0; x < 32; x += 4) g.fillRect(x + (x * 7 % 3), 0, 1, 32); g.fillStyle = 'rgba(255,160,120,.08)'; g.fillRect(0, 10, 32, 2); });
  const tvT = tex('m-tv', 64, 48, (g) => {   // wiadomości: niebieskie studio, prezenter, pasek
    const gr = g.createLinearGradient(0, 0, 64, 48); gr.addColorStop(0, '#1a3a8a'); gr.addColorStop(1, '#5a9ad8'); g.fillStyle = gr; g.fillRect(0, 0, 64, 48);
    g.fillStyle = '#c8d8f0'; for (let i = 0; i < 6; i++) g.fillRect(4 + i * 10, 6, 6, 14);
    g.fillStyle = '#d8b090'; g.fillRect(28, 16, 8, 8); g.fillStyle = '#1a1a1a'; g.fillRect(28, 14, 8, 3); g.fillStyle = '#1a1a2a'; g.fillRect(24, 24, 16, 14);
    g.fillStyle = '#f0f0f0'; g.fillRect(30, 24, 4, 6); g.fillStyle = '#c81a1a'; g.fillRect(0, 38, 64, 6); g.fillStyle = '#ffffff'; for (let x = 3; x < 60; x += 6) g.fillRect(x, 40, 4, 2);
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 48; y += 2) g.fillRect(0, y, 64, 1);
  });
  const pcT = tex('m-monitor', 32, 24, (g) => { g.fillStyle = '#2a6ab8'; g.fillRect(0, 0, 32, 24); g.fillStyle = '#e8e8e8'; for (let y = 2; y < 18; y += 5) g.fillRect(2, y, 4, 3); g.fillStyle = '#c8c8c8'; g.fillRect(0, 22, 32, 2); g.fillStyle = '#2a8a2a'; g.fillRect(0, 22, 5, 2); g.fillStyle = '#f0f0f0'; g.fillRect(10, 5, 16, 11); g.fillStyle = '#1a4a8a'; g.fillRect(10, 5, 16, 2); });
  const clockT = tex('m-zegar', 32, 40, (g) => {
    g.fillStyle = '#141414'; g.fillRect(0, 0, 32, 40); g.fillStyle = '#2a2a2a'; g.fillRect(1, 1, 30, 38);
    g.fillStyle = '#e8e4d8'; g.font = 'bold 6px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 1; k <= 12; k++) { const a = k / 12 * 6.283; g.fillText(String(k), 16 + Math.sin(a) * 11, 20 - Math.cos(a) * 13); }
    g.fillStyle = '#e8e4d8'; g.fillRect(16, 12, 1, 8); g.fillRect(16, 20, 6, 1); g.fillStyle = '#c8a040'; g.fillRect(15, 19, 3, 3);
  });
  const seaT = tex('m-obraz-morze', 48, 32, (g) => { const gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, '#6a9ad8'); gr.addColorStop(1, '#d8e4f0'); g.fillStyle = gr; g.fillRect(0, 0, 48, 32); g.fillStyle = '#2a4a7a'; g.fillRect(0, 21, 48, 11); g.fillStyle = '#f8f8f8'; g.fillRect(28, 10, 1, 11); g.beginPath(); g.moveTo(29, 10); g.lineTo(35, 19); g.lineTo(29, 19); g.fill(); g.fillStyle = '#3a2a1a'; g.fillRect(25, 20, 12, 2); g.fillStyle = '#f0f0f0'; g.beginPath(); g.ellipse(12, 7, 7, 3, 0, 0, 6.3); g.fill(); });
  const mountT = tex('m-obraz-gory', 48, 32, (g) => { g.fillStyle = '#a8c8e0'; g.fillRect(0, 0, 48, 32); g.fillStyle = '#4a5a6a'; g.beginPath(); g.moveTo(0, 24); g.lineTo(14, 8); g.lineTo(26, 20); g.lineTo(36, 6); g.lineTo(48, 22); g.lineTo(48, 32); g.lineTo(0, 32); g.fill(); g.fillStyle = '#f0f4f8'; g.fillRect(13, 8, 3, 3); g.fillRect(35, 6, 3, 3); g.fillStyle = '#3a6a3a'; g.fillRect(0, 26, 48, 6); g.fillStyle = '#2a4a2a'; for (let x = 2; x < 48; x += 5) g.fillRect(x, 22, 2, 5); });
  const calT = tex('m-kalendarz', 32, 64, (g) => { g.fillStyle = '#101010'; g.fillRect(0, 0, 32, 34); g.fillStyle = '#c81a24'; g.beginPath(); g.arc(16, 16, 10, 0, 6.3); g.fill(); g.fillStyle = '#e8c020'; g.fillRect(8, 12, 16, 3); g.fillRect(20, 8, 3, 12); g.fillStyle = '#7a0a10'; g.fillRect(14, 14, 4, 4); g.fillStyle = '#f2f0ea'; g.fillRect(0, 34, 32, 30); g.fillStyle = '#4a4a4a'; for (let y = 38; y < 62; y += 4) for (let x = 2; x < 30; x += 4) g.fillRect(x, y, 2, 2); g.fillStyle = '#c81a24'; g.fillRect(26, 38, 2, 22); });
  const oilT = tex('m-cerata', 32, 32, (g) => { g.fillStyle = '#f2e6b0'; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(220,170,40,.55)'; for (let k = 0; k < 32; k += 8) { g.fillRect(k, 0, 4, 32); g.fillRect(0, k, 32, 4); } g.fillStyle = '#c87a20'; for (const [x, y] of [[2, 2], [18, 18]]) g.fillRect(x, y, 2, 2); });
  const mattressT = tex('m-materac', 32, 32, (g) => { for (let x = 0; x < 32; x += 4) { g.fillStyle = (x / 4) % 3 === 0 ? '#9aa4b8' : '#e4dcc8'; g.fillRect(x, 0, 4, 32); } g.fillStyle = 'rgba(120,100,80,.2)'; g.fillRect(0, 12, 32, 6); });
  const bagT = tex('m-worek', 32, 64, (g) => { g.fillStyle = '#b8141a'; g.fillRect(0, 0, 32, 64); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 4, 64); g.fillRect(28, 0, 4, 64); g.fillStyle = '#f4f0ec'; g.font = 'bold 11px sans-serif'; g.save(); g.translate(16, 32); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BOXING', 0, 0); g.restore(); });
  const bathDarkT = tex('m-kafle-granat', 32, 32, (g) => { dither(g, 0, 0, 32, 32, [56, 70, 100], rng(49), 0.3); g.fillStyle = 'rgba(120,150,200,.25)'; g.fillRect(3, 4, 7, 5); g.fillRect(20, 20, 8, 4); g.fillStyle = '#242c3c'; for (let k = 0; k < 32; k += 16) { g.fillRect(0, k, 32, 1); g.fillRect(k, 0, 1, 32); } });
  const bathLightT = tex('m-kafle-krem', 32, 32, (g) => { dither(g, 0, 0, 32, 32, [222, 212, 192], rng(50), 0.2); g.fillStyle = '#a8a090'; for (let k = 0; k < 32; k += 16) { g.fillRect(0, k, 32, 1); g.fillRect(k, 0, 1, 32); } });
  const borderT = tex('m-szlaczek', 32, 8, (g) => { g.fillStyle = '#dcd4c4'; g.fillRect(0, 0, 32, 8); g.fillStyle = '#3a5a9a'; for (let x = 0; x < 32; x += 8) { g.fillRect(x, 3, 5, 2); g.fillRect(x + 2, 1, 1, 6); g.fillRect(x + 5, 2, 1, 1); } g.fillStyle = '#7a8aa8'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 7, 32, 1); });
  const bathFloorT = tex('m-kafle-podloga', 32, 32, (g) => { dither(g, 0, 0, 32, 32, [70, 80, 104], rng(51), 0.35); g.fillStyle = '#2a3040'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32); });
  const showerT = tex('m-zaslona-prysznic', 32, 32, (g) => { dither(g, 0, 0, 32, 32, [118, 92, 76], rng(52), 0.3); g.fillStyle = '#3a2a22'; const r = rng(53); for (let i = 0; i < 16; i++) { const x = r() * 30 | 0, y = r() * 30 | 0; g.fillRect(x, y, 3, 1); g.fillRect(x + 1, y - 1, 1, 3); } });
  const ventT = tex('m-kratka', 16, 16, (g) => { g.fillStyle = '#8a8478'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#2a2622'; for (let y = 2; y < 15; y += 2) g.fillRect(2, y, 12, 1); });
  const paperT = tex('m-papier', 32, 16, (g) => { g.fillStyle = '#c81a2a'; g.fillRect(0, 0, 32, 16); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(16, 9, 11, 4, 0, 0, 6.3); g.fill(); g.fillStyle = '#1a1a1a'; g.fillRect(8, 8, 16, 2); g.fillStyle = '#f0d020'; g.fillRect(2, 2, 4, 3); });
  const splashT = tex('m-kafle-kuchnia', 16, 16, (g) => { g.fillStyle = '#ece8e0'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#b8b0a0'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 0, 1, 16); g.fillStyle = '#5a7ab0'; g.fillRect(7, 7, 2, 2); g.fillStyle = '#d0a040'; g.fillRect(8, 8, 1, 1); });
  const graniteT = tex('m-granit', 16, 16, (g) => dither(g, 0, 0, 16, 16, [140, 132, 124], rng(54), 1.2));
  const concT = tex('m-beton', 32, 32, (g) => dither(g, 0, 0, 32, 32, [150, 148, 142], rng(55), 0.6));

  const wpRoseM = IM(wpRoseT), wpHallM = IM(wpHallT, 0x6a6660), wpKitchM = IM(wpKitchT), ceilM = IM(ceilT, 0x7a7670), parqM = IM(parqT, 0x6a5a4a), hexM = IM(hexT, 0x6a5a4a);
  const cherryM = IM(cherryT, 0x5a3a30), floralM = IM(floralT), booksM = IM(booksT, 0x8a8478), concM = IM(concT, 0x5a5854);
  const tulleM = new THREE.MeshLambertMaterial({ map: tulleT, transparent: true, emissive: 0x6a6a66, emissiveMap: tulleT, side: D, depthWrite: false });
  const skirtM = IC(0x6a3a1c, 0.35), corniceM = IC(0xf2eee6, 0.55), darkCorniceM = IC(0x4a2a16, 0.35), blackM = IC(0x1a1a1a, 0.25), whiteM = IC(0xeeeae2, 0.55);
  const leatherM = new THREE.MeshPhongMaterial({ color: 0x5a2c18, emissive: 0x3a1c10, shininess: 45, specular: 0x6a4a3a, side: D });
  const snowM = IC(0xeef0f4, 0.6), railM = IC(0x2a2a2c, 0.3);

  // ================= ściany, drzwi, okna =================
  // pokój: podłoga, sufit, ściany (pasy materiałów od podłogi), listwy, sztukateria;
  // gaps[strona] = [[od, do, góra, dół = podłoga]] — drzwi (dół = podłoga) albo okno (dół = parapet)
  function room(x0, z0, x1, z1, bands, floorM, ft, gaps = {}, cornM = corniceM) {
    const ix0 = x0 + WT, ix1 = x1 - WT, iz0 = z0 + WT, iz1 = z1 - WT;
    floorQ(floorM, ix0, iz0, ix1, iz1, FY + 0.003, ft);
    floorQ(ceilM, ix0, iz0, ix1, iz1, CY - 0.003, 1.2);
    for (const [ax, c, a0, a1, gp = [], inw] of [['x', ix0, iz0, iz1, gaps.x0, 1], ['x', ix1, iz0, iz1, gaps.x1, -1], ['z', iz0, ix0, ix1, gaps.z0, 1], ['z', iz1, ix0, ix1, gaps.z1, -1]]) {
      const segs = []; let a = a0;
      for (const [ga, gb, top, bot = FY] of [...gp].sort((p, q) => p[0] - q[0])) { segs.push([a, ga, FY, CY]); if (bot > FY) segs.push([ga, gb, FY, bot]); segs.push([ga, gb, top, CY]); a = gb; }
      segs.push([a, a1, FY, CY]);
      for (const [sa, sb, ya, yb] of segs) {
        if (sb - sa < 0.001 || yb - ya < 0.001) continue;
        for (const [m, ba, bb, tu, tv] of bands) {
          const y0 = Math.max(FY + ba, ya), y1 = Math.min(FY + bb, yb); if (y1 <= y0) continue;
          (ax === 'x' ? wallX : wallZ)(m, c, sa, sb, y0, y1, tu, tv, FY + ba);
        }
        if (ya === FY) { if (ax === 'x') bx(skirtM, c, FY, sa, c + inw * 0.02, FY + 0.08, sb); else bx(skirtM, sa, FY, c, sb, FY + 0.08, c + inw * 0.02); }
      }
      if (ax === 'x') { bx(cornM, c, CY - 0.09, a0, c + inw * 0.06, CY, a1); bx(cornM, c, CY - 0.13, a0, c + inw * 0.02, CY - 0.09, a1); }
      else { bx(cornM, a0, CY - 0.09, c, a1, CY, c + inw * 0.06); bx(cornM, a0, CY - 0.13, c, a1, CY - 0.09, c + inw * 0.02); }
    }
  }
  function partition(ax, c, a0, a1, gaps) {   // ściana działowa (kolizja) z otworami drzwi
    let a = a0;
    const piece = (pa, pb, ya, yb) => ax === 'x' ? sol(c - WT, ya, pa, c + WT, yb, pb) : sol(pa, ya, c - WT, pb, yb, c + WT);
    for (const [ga, gb, top] of gaps) { if (ga > a) piece(a, ga, FY, CY); piece(ga, gb, top, CY); a = gb; }
    if (a1 > a) piece(a, a1, FY, CY);
  }
  function casing(ax, c, ga, gb, top, m = woodM) {   // ościeżnica z opaskami po obu stronach
    const t = WT + 0.025;
    if (ax === 'x') { bx(m, c - t, FY, ga - 0.08, c + t, top, ga); bx(m, c - t, FY, gb, c + t, top, gb + 0.08); bx(m, c - t, top, ga - 0.08, c + t, top + 0.08, gb + 0.08); bx(m, c - t, FY, ga, c + t, FY + 0.012, gb); }
    else { bx(m, ga - 0.08, FY, c - t, ga, top, c + t); bx(m, gb, FY, c - t, gb + 0.08, top, c + t); bx(m, ga - 0.08, top, c - t, gb + 0.08, top + 0.08, c + t); bx(m, ga, FY, c - t, gb, FY + 0.012, c + t); }   // (ostatni: próg — podłogi pokoi kończą się przy ścianach, bez niego w przejściu szpara)
  }
  // otwarte skrzydło: zawias (hx, hz), ang = kierunek skrzydła od zawiasu (0 = +z, −π/2 = −x)
  function openDoor(hx, hz, ang, w, m = woodM, glass = true) {
    const g = new THREE.Group(); g.position.set(hx, FY, hz); g.rotation.y = ang;
    const add = (geo, mm, x, y, z) => { const me = new THREE.Mesh(geo, mm); me.position.set(x, y, z); g.add(me); };
    add(new THREE.BoxGeometry(0.04, DH - 0.04, w - 0.02), m, 0, (DH - 0.04) / 2, w / 2);
    if (glass) for (const y of [1.25, 1.75]) add(new THREE.BoxGeometry(0.046, 0.42, w * 0.55), glassM, 0, y, w / 2);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.05, 0.025, 0.13), brassM, s * 0.04, 1.02, w - 0.13); add(new THREE.BoxGeometry(0.03, 0.08, 0.04), brassM, s * 0.03, 1.0, w - 0.08); }
    addMesh(g);
  }
  // zasłona w fałdach (harmonijka) wzdłuż x przy ścianie z (dir = w głąb pokoju)
  function pleats(m, xa, xb, z, dir, ya, yb) {
    const n = Math.max(2, Math.round((xb - xa) / 0.13));
    for (let i = 0; i < n; i++) {
      const a = xa + (xb - xa) * i / n, b = xa + (xb - xa) * (i + 1) / n, za = z + dir * (i % 2 ? 0.07 : 0), zb = z + dir * (i % 2 ? 0 : 0.07);
      quad(m, [[a, ya, za], [b, ya, zb], [b, yb, zb], [a, yb, za]], [[a / 0.7, ya / 0.7], [b / 0.7, ya / 0.7], [b / 0.7, yb / 0.7], [a / 0.7, yb / 0.7]]);
    }
  }
  const radiator = (xa, xb, z, dir) => { for (let x = xa; x < xb - 0.04; x += 0.09) bx(whiteM, x, FY + 0.16, z + dir * 0.05, x + 0.06, FY + 0.72, z + dir * 0.15); cyl(whiteM, 0.015, 0.015, 0.4, xb + 0.03, FY + 0.05, z + dir * 0.06, 6); };
  // okno z nocą za szybą (kuchnia, pokój): ramy, parapet, kaloryfer, zasłony (closed = prawie zasunięte), firanka, karnisz
  function fakeWindow(z, dir, xc, w, curtM, closed) {
    const x0 = xc - w / 2, x1 = xc + w / 2, y0 = FY + SILL, y1 = FY + DH;
    wallZ(nightM, z + dir * 0.003, x0, x1, y0, y1, w, y1 - y0, y0);
    for (const x of [x0 - 0.07, xc - 0.03, x1]) bx(whiteM, x, y0, z, x + 0.07, y1, z + dir * 0.08);
    for (const y of [y0 - 0.07, y1, y1 - 0.5]) bx(whiteM, x0 - 0.07, y, z, x1 + 0.07, y + 0.07, z + dir * 0.08);
    bx(whiteM, x0 - 0.14, y0 - 0.11, z, x1 + 0.14, y0 - 0.07, z + dir * 0.3);
    radiator(xc - 0.6, xc + 0.6, z, dir);
    const zr = z + dir * 0.22, open = closed ? w * 0.18 : w * 0.55;
    pleats(curtM, x0 - 0.55, xc - open / 2, zr, dir, FY + 0.12, CY - 0.16); pleats(curtM, xc + open / 2, x1 + 0.55, zr, dir, FY + 0.12, CY - 0.16);
    wallZ(tulleM, zr - dir * 0.05, x0 - 0.05, x1 + 0.05, y0 - 0.25, CY - 0.16, 0.4);
    bx(brassM, x0 - 0.65, CY - 0.16, zr - 0.02, x1 + 0.65, CY - 0.13, zr + 0.02);
  }
  const domeLamp = (x, z) => { const g = new THREE.SphereGeometry(0.26, 14, 7, 0, 6.283, Math.PI / 2, Math.PI / 2); g.scale(1, 0.4, 1); g.translate(x, CY - 0.01, z); put(IC(0x6a4a2a, 0.5), g); sph(GL(0xfff2d8), 0.07, x, CY - 0.1, z, 8); cyl(brassM, 0.27, 0.27, 0.015, x, CY - 0.02, z, 14); };
  const switchAt = (x, y, z, ry) => { plane(whiteM, 0.09, 0.09, x, y, z, ry); plane(IC(0xd8d4c8, 0.5), 0.04, 0.05, x + Math.sin(ry) * 0.004, y, z + Math.cos(ry) * 0.004, ry); };
  const picture = (m, w, h, x, y, z, ry) => { plane(IC(0x3a2210, 0.3), w + 0.08, h + 0.08, x, y, z, ry); plane(m, w, h, x + Math.sin(ry) * 0.006, y, z + Math.cos(ry) * 0.006, ry); };
  const plant = (x, y, z, s = 1) => {   // doniczka z sansewierią
    cyl(IC(0xa85a30, 0.4), 0.13 * s, 0.1 * s, 0.2 * s, x, y, z, 10);
    const r = rng(Math.round(x * 100 + z));
    for (let i = 0; i < 9; i++) { const g = new THREE.BoxGeometry(0.035 * s, (0.35 + r() * 0.3) * s, 0.012); g.translate(0, g.parameters.height / 2, 0); g.rotateZ((r() - 0.5) * 0.9); g.rotateY(r() * 6.28); g.translate(x, y + 0.18 * s, z); put(IC(0x3a6a2a, 0.35), g); }
  };

  // ================= układ =================
  const SD = [-34.6, -33.4], PD = [9.4, 10.6], BD = [13.6, 14.7], KD = [12.5, 13.7], TOPD = FY + DH;
  const [B0, B1] = BALC_DOOR, [W0, W1] = SALON_WIN;
  room(9.0, -35.2, 16.08, -32.8, [[wpHallM, 0, H, 0.8, 0.8]], parqM, 1.2, { x0: [[SD[0], SD[1], TOPD]], x1: [[ADZ[0], ADZ[1], TOPD]], z0: [[KD[0], KD[1], TOPD]], z1: [[PD[0], PD[1], TOPD], [BD[0], BD[1], TOPD]] }, darkCorniceM);
  room(4.8, -36.0, 9.0, -28.3, [[wpRoseM, 0, H, 0.8, 0.8]], parqM, 1.2, { x1: [[SD[0], SD[1], TOPD]], z1: [[B0, B1, TOPD], [W0, W1, TOPD, FY + SILL]] });
  room(9.0, -32.8, 13.2, -28.3, [[wpRoseM, 0, H, 0.8, 0.8]], parqM, 1.2, { z0: [[PD[0], PD[1], TOPD]] });
  const bathBands = [[IM(bathDarkT, 0x3a4458), 0, 1.5, 0.4, 0.4], [IM(borderT, 0x6a6a6a), 1.5, 1.6, 0.8, 0.1], [IM(bathLightT, 0x6a6660), 1.6, H, 0.4, 0.4]];
  room(13.2, -32.8, 16.08, -28.3, bathBands, IM(bathFloorT, 0x2a3040), 0.6, { z0: [[BD[0], BD[1], TOPD]] });
  room(11.4, -39.7, 16.08, -35.2, [[wpKitchM, 0, H, 0.6, 0.6]], hexM, 1.3, { z1: [[KD[0], KD[1], TOPD]] });
  partition('x', 9.0, -35.2, -28.3, [[SD[0], SD[1], TOPD]]);
  partition('z', -32.8, 9.0, 16.08, [[PD[0], PD[1], TOPD], [BD[0], BD[1], TOPD]]);
  partition('x', 13.2, -32.8, -28.3, []);
  partition('z', -35.2, 11.4, 16.08, [[KD[0], KD[1], TOPD]]);
  casing('x', 9.0, SD[0], SD[1], TOPD); casing('z', -32.8, PD[0], PD[1], TOPD); casing('z', -32.8, BD[0], BD[1], TOPD); casing('z', -35.2, KD[0], KD[1], TOPD, IC(0x3a1e10, 0.3));
  // drzwi wejściowe: ościeżnica w grubości muru, skrzydło obite skajem otwarte do przedpokoju (leży przy ścianie)
  bx(handM, 16.0, FY, ADZ[0] - 0.08, 16.26, TOPD + 0.08, ADZ[0]); bx(handM, 16.0, FY, ADZ[1], 16.26, TOPD + 0.08, ADZ[1] + 0.08); bx(handM, 16.0, TOPD, ADZ[0] - 0.08, 16.26, TOPD + 0.08, ADZ[1] + 0.08);
  bx(woodM, 16.0, FY, ADZ[0], 16.26, FY + 0.012, ADZ[1]);   // próg w drzwiach wejściowych (między podłogą przedpokoju a podestem klatki)
  openDoor(16.04, ADZ[1] - 0.02, -Math.PI / 2, 1.08, skajM, false);
  openDoor(9.0, SD[1], -Math.PI / 2 + 0.12, 1.15);        // salon (do salonu)
  openDoor(BD[0], -32.8, 0.05, 1.08, woodM, false);       // łazienka (do środka)

  // ================= przedpokój =================
  { const g = new THREE.PlaneGeometry(5.4, 0.95); g.rotateX(-Math.PI / 2); g.translate(12.6, FY + 0.006, -34.0); put(alphaM(runnerT, 0x8a8478), g); }
  bx(IC(0x2a1a10, 0.3), 9.95, FY + 0.55, -35.15, 10.95, FY + 2.05, -35.12); plane(mirrorM, 0.88, 1.38, 10.45, FY + 1.3, -35.115);   // lustro w ramie
  bx(darkCorniceM, 11.1, FY + 2.0, -32.85, 11.9, FY + 2.03, -33.1); plant(11.5, FY + 2.03, -32.98, 0.9);   // półka z kwiatkiem
  bx(cabM, 14.95, FY, -35.15, 15.95, FY + 0.55, -34.8); sol(14.95, FY, -35.15, 15.95, FY + 0.55, -34.8);   // szafka na buty
  bx(darkCorniceM, 15.0, FY + 1.72, -35.15, 15.95, FY + 1.77, -35.08);   // wieszak
  for (const [x, c] of [[15.2, 0x2a3a5a], [15.6, 0x5a4a2a]]) { bx(IC(c, 0.35), x - 0.17, FY + 0.85, -35.12, x + 0.17, FY + 1.72, -34.88); bx(IC(c, 0.3), x - 0.12, FY + 1.6, -35.12, x + 0.12, FY + 1.76, -34.95); }
  cyl(IC(0x6a1a1a, 0.4), 0.11, 0.12, 0.12, 15.45, FY + 0.55, -34.98, 10);   // czapka na szafce
  for (const [x, z] of [[15.25, -34.55], [15.45, -34.55], [15.75, -34.5]]) bx(blackM, x - 0.06, FY, z - 0.14, x + 0.06, FY + 0.1, z + 0.14);
  bx(IC(0x5a4a3a, 0.35), 15.35, FY + 0.004, -33.85, 16.0, FY + 0.014, -32.95);   // wycieraczka
  switchAt(8.95 + 0.1, FY + 1.1, -34.8, Math.PI / 2); switchAt(14.8, FY + 1.1, -35.145, 0);
  domeLamp(11.4, -34.0); domeLamp(14.6, -34.0);

  // ================= salon (jak na zdjęciu) =================
  { const g = new THREE.PlaneGeometry(2.3, 4.6); g.rotateX(-Math.PI / 2); g.translate(6.9, FY + 0.007, -31.8); put(alphaM(rugBlueT), g); }
  // okno i drzwi balkonowe: ościeża, ramy (białe, drewniane), szyby, parapety, kaloryfer, zasłony w fałdach, firanka
  const reveal = (x0, y0, x1, y1) => bx(plasterM, x0, y0, -28.35, x1, y1, -28.0);
  reveal(B0 - 0.01, FY, B0, TOPD); reveal(B1, FY, B1 + 0.01, TOPD); reveal(B0, TOPD, B1, TOPD + 0.01);
  reveal(W0 - 0.01, FY + SILL, W0, TOPD); reveal(W1, FY + SILL, W1 + 0.01, TOPD); reveal(W0, TOPD, W1, TOPD + 0.01);
  for (const x of [W0, (W0 + W1) / 2 - 0.035, W1 - 0.07]) bx(whiteM, x, FY + SILL, -28.22, x + 0.07, TOPD, -28.1);
  for (const y of [FY + SILL, TOPD - 0.07, TOPD - 0.55]) bx(whiteM, W0, y, -28.22, W1, y + 0.07, -28.1);
  wallZ(glassM, -28.16, W0, W1, FY + SILL, TOPD, 1);
  bx(whiteM, W0 - 0.12, FY + SILL - 0.05, -28.62, W1 + 0.12, FY + SILL, -28.05);   // parapet
  bx(IC(0x8a8c90, 0.35), W0 - 0.04, FY + SILL - 0.06, -28.02, W1 + 0.04, FY + SILL - 0.03, -27.82);   // blacha za oknem
  for (const x of [B0, B1 - 0.06]) bx(whiteM, x, FY, -28.22, x + 0.06, TOPD, -28.1);
  bx(whiteM, B0, TOPD - 0.06, -28.22, B1, TOPD, -28.1); bx(IC(0x8a8478, 0.4), B0, FY, -28.36, B1, FY + 0.05, -27.98);   // próg (od podłogi salonu, bez szpary)
  { // skrzydło balkonowe otwarte do środka, przy oknie
    const g = new THREE.Group(); g.position.set(B0 + 0.06, FY, -28.24); g.rotation.y = Math.PI + 0.35;
    const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); g.add(me); };
    const w = B1 - B0 - 0.14, hh = DH - 0.1;
    for (const z of [0.035, w - 0.035]) add(new THREE.BoxGeometry(0.06, hh, 0.07), whiteM, 0, hh / 2 + 0.02, z);
    for (const y of [0.05, 0.9, hh - 0.03]) add(new THREE.BoxGeometry(0.06, 0.08, w), whiteM, 0, y, w / 2);
    add(new THREE.BoxGeometry(0.03, 0.8, w - 0.1), whiteM, 0, 0.48, w / 2);
    add(new THREE.BoxGeometry(0.02, hh - 1.0, w - 0.12), glassM, 0, 0.95 + (hh - 1.0) / 2, w / 2);
    add(new THREE.BoxGeometry(0.1, 0.03, 0.03), IC(0xd8d8d0, 0.5), 0.04, 1.05, w - 0.08);
    addMesh(g);
  }
  radiator(W0 + 0.12, W1 - 0.12, -28.35, -1);
  pleats(floralM, 4.86, W0 + 0.15, -28.58, -1, FY + 0.06, CY - 0.17); pleats(floralM, B1 - 0.05, 8.93, -28.58, -1, FY + 0.06, CY - 0.17);
  wallZ(tulleM, -28.52, W0 - 0.05, W1 + 0.05, FY + SILL - 0.3, CY - 0.17, 0.4);
  wallZ(tulleM, -28.5, B0 + 0.05, B1, TOPD - 0.25, CY - 0.17, 0.4);   // firanka nad drzwiami (przejście wolne)
  bx(brassM, 4.86, CY - 0.17, -28.6, 8.94, CY - 0.14, -28.56);
  // regał z książkami (prawa ściana): cokół, boki, półki, szafki na dole, książki, kwiat na górze
  { const x0 = 4.85, x1 = 5.3, z0 = -33.7, z1 = -31.75, top = FY + 2.05;
    bx(cherryM, x0, FY, z0, x1, FY + 0.06, z1); bx(cherryM, x0, top - 0.04, z0 - 0.02, x1 + 0.02, top, z1 + 0.02);
    for (const z of [z0, z1 - 0.03, (z0 + z1) / 2 - 0.015]) bx(cherryM, x0, FY, z, x1, top, z + 0.03);
    bx(IC(0x3a1408, 0.3), x0, FY, z0, x0 + 0.015, top, z1);
    bx(cherryM, x1 - 0.02, FY + 0.06, z0, x1, FY + 0.78, z1);
    for (const z of [z0 + 0.4, (z0 + z1) / 2 + 0.4, z1 - 0.45]) bx(brassM, x1, FY + 0.6, z, x1 + 0.02, FY + 0.7, z + 0.02);
    for (const y of [FY + 0.78, FY + 1.2, FY + 1.62]) bx(cherryM, x0, y, z0, x1, y + 0.025, z1);
    const r = rng(77);
    for (const y of [FY + 0.805, FY + 1.225, FY + 1.645]) for (const [za, zb] of [[z0 + 0.03, (z0 + z1) / 2 - 0.02], [(z0 + z1) / 2 + 0.02, z1 - 0.03]]) {
      const end = zb - r() * 0.25; bx(booksM, x0 + 0.03, y, za, x1 - 0.04, y + 0.3 + r() * 0.05, end, 0.5);
      if (r() < 0.6) bx(booksM, x0 + 0.05, y, end + 0.02, x1 - 0.06, y + 0.06, zb - 0.02, 0.5);   // leżące
    }
    sol(x0, FY, z0, x1, top, z1); plant(5.07, top, -32.3, 1.2);
  }
  // duży telewizor kineskopowy naprzeciw kanapy (ekran = osobny mesh: na nim leci YouTube, patrz youtube.js),
  // srebrna ramka, głośniki, przyciski, dioda, serwetka i figurka na obudowie; pod spodem szafka RTV z magnetowidem i kasetami
  const TVZ = -30.5, TVY = FY + 1.2, TVW = 1.0, TVH = 0.75, TVX = 5.63;
  { const cz0 = -31.6, cz1 = -29.4, ch = FY + 0.6, darkM = IC(0x2a0e06, 0.3), silverM = IC(0x9a9ca2, 0.5), bodyM = IC(0x2a2a2e, 0.35);
    bxs(cherryM, 4.85, FY, cz0, 5.62, ch, cz1);
    bx(cherryM, 4.83, ch, cz0 - 0.02, 5.65, ch + 0.03, cz1 + 0.02);
    for (const [za, zb] of [[cz0 + 0.04, -30.52], [-30.48, cz1 - 0.04]]) { wallX(glassM, 5.625, za, zb, FY + 0.08, ch - 0.04, 1); bx(darkM, 5.62, FY + 0.06, za, 5.63, FY + 0.08, zb); }
    bx(darkM, 4.9, FY + 0.3, cz0 + 0.03, 5.6, FY + 0.32, cz1 - 0.03);   // półka w środku
    bx(IC(0x1a1a1c, 0.3), 4.95, FY + 0.32, -31.3, 5.55, FY + 0.42, -30.65); bx(IC(0xc8c8c0, 0.5), 5.55, FY + 0.35, -31.25, 5.552, FY + 0.39, -30.95); sph(GL(0x40ff60), 0.006, 5.552, FY + 0.37, -30.75, 4);   // magnetowid
    for (let i = 0; i < 6; i++) bx(IC([0x1a1a1a, 0x2a3a6a, 0x1a1a1a, 0x8a1a1a, 0x1a1a1a, 0x2a6a3a][i], 0.4), 4.95, FY + 0.32, -30.35 + i * 0.12, 5.15, FY + 0.52, -30.26 + i * 0.12);   // kasety VHS
    bx(IC(0x1a1a1c, 0.3), 4.95, FY + 0.08, -30.2, 5.5, FY + 0.18, -29.6);   // dekoder
    // obudowa: przód z ramką, tył zwężany, kratki wentylacyjne
    bx(bodyM, 5.05, ch + 0.03, TVZ - 0.66, TVX - 0.02, ch + 0.03 + 1.0, TVZ + 0.66);
    bx(bodyM, 4.88, ch + 0.13, TVZ - 0.46, 5.05, ch + 0.88, TVZ + 0.46);
    for (const [za, zb, ya, yb] of [[TVZ - 0.66, TVZ - TVW / 2, ch + 0.03, ch + 1.03], [TVZ + TVW / 2, TVZ + 0.66, ch + 0.03, ch + 1.03], [TVZ - TVW / 2, TVZ + TVW / 2, TVY + TVH / 2, ch + 1.03], [TVZ - TVW / 2, TVZ + TVW / 2, ch + 0.03, TVY - TVH / 2]])
      bx(silverM, TVX - 0.02, ya, za, TVX, yb, zb);
    for (const s2 of [-1, 1]) for (let k = 0; k < 6; k++) bx(IC(0x1a1a1c, 0.25), TVX, ch + 0.08 + k * 0.016, TVZ + s2 * 0.42 - 0.12, TVX + 0.003, ch + 0.088 + k * 0.016, TVZ + s2 * 0.42 + 0.12);   // głośniki
    for (let k = 0; k < 5; k++) bx(IC(0x5a5a60, 0.4), TVX, ch + 0.1, TVZ - 0.12 + k * 0.05, TVX + 0.01, ch + 0.125, TVZ - 0.09 + k * 0.05);   // przyciski
    sph(GL(0xff2a1a), 0.008, TVX + 0.004, ch + 0.11, TVZ + 0.2, 5);
    bx(IC(0xd8d8d8, 0.6), TVX, ch + 0.95, TVZ - 0.08, TVX + 0.003, ch + 0.98, TVZ + 0.08);   // znaczek
    for (let k = 0; k < 8; k++) bx(IC(0x1a1a1c, 0.25), 4.95 + k * 0.012, ch + 0.881, TVZ - 0.3, 4.956 + k * 0.012, ch + 0.884, TVZ + 0.3);
    plane(IC(0xf4f0e6, 0.6), 0.55, 0.45, 5.33, ch + 1.035, TVZ, 0, -Math.PI / 2);   // serwetka
    cyl(IC(0x3a7ab8, 0.5), 0.05, 0.07, 0.2, 5.33, ch + 1.035, TVZ + 0.1, 10); sph(IC(0xe8e0c0, 0.5), 0.045, 5.3, ch + 1.08, TVZ - 0.14, 8);
    sol(4.85, FY, TVZ - 0.66, TVX, ch + 1.03, TVZ + 0.66);
    bx(blackM, 8.45, FY + 0.53, -29.85, 8.6, FY + 0.55, -29.75);   // pilot na kanapie
  }
  const tvIdle = new THREE.MeshBasicMaterial({ map: tvT });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(TVW, TVH), tvIdle);
  tvScreen.rotation.y = Math.PI / 2; tvScreen.position.set(TVX + 0.002, TVY, TVZ); addMesh(tvScreen);
  // meblościanka pod tylną ścianą: szafki, witryna z kieliszkami, nadstawka
  { const z0 = -35.95, z1 = -35.5;
    bxs(cherryM, 5.1, FY, z0, 8.4, FY + 0.75, z1);
    for (let x = 5.1; x < 8.3; x += 0.82) { bx(IC(0x3a1408, 0.3), x + 0.4, FY + 0.06, z1, x + 0.42, FY + 0.72, z1 + 0.005); bx(brassM, x + 0.33, FY + 0.5, z1, x + 0.36, FY + 0.6, z1 + 0.02); bx(brassM, x + 0.46, FY + 0.5, z1, x + 0.49, FY + 0.6, z1 + 0.02); }
    bx(cherryM, 5.1, FY + 0.75, z0, 5.14, FY + 2.15, z1); bx(cherryM, 8.36, FY + 0.75, z0, 8.4, FY + 2.15, z1); bx(cherryM, 5.1, FY + 1.75, z0, 8.4, FY + 2.15, z1);
    bx(IC(0x4a1a0a, 0.3), 5.14, FY + 0.75, z0, 8.36, FY + 1.75, z0 + 0.02);
    wallZ(glassM, z1 - 0.01, 5.14, 8.36, FY + 0.75, FY + 1.75, 1);
    for (const y of [FY + 1.08, FY + 1.42]) bx(IC(0x5a2a14, 0.35), 5.14, y, z0, 8.36, y + 0.02, z1 - 0.02);
    for (let i = 0; i < 14; i++) for (const y of [FY + 0.76, FY + 1.1, FY + 1.44]) { const x = 5.3 + i * 0.22; if (y > FY + 1.4 && i % 3 === 0) { bx(booksM, x - 0.08, y, z0 + 0.05, x + 0.12, y + 0.28, z0 + 0.25, 0.5); continue; } cyl(glassM, 0.03, 0.02, 0.1, x, y, z0 + 0.18, 8); cyl(glassM, 0.004, 0.004, 0.06, x, y, z0 + 0.18, 4); }
    sol(5.1, FY, z0, 8.4, FY + 2.15, z1);
    plant(6.0, FY + 2.15, -35.72, 0.8); cyl(IC(0x2a5a8a, 0.45), 0.08, 0.1, 0.32, 7.6, FY + 2.15, -35.72, 10);   // wazon
  }
  // kanapa skórzana (lewa ściana): podstawa, oparcie, boki, 3 poduchy na siedzisku i 3 w oparciu
  { const x0 = 8.05, x1 = 8.95, z0 = -31.7, z1 = -29.3;
    bx(leatherM, x0, FY + 0.08, z0, x1, FY + 0.4, z1); bx(IC(0x1a0e08, 0.2), x0 + 0.05, FY, z0 + 0.05, x1 - 0.05, FY + 0.08, z1 - 0.05);
    bx(leatherM, x1 - 0.25, FY + 0.4, z0, x1, FY + 0.98, z1);
    for (const z of [z0, z1 - 0.22]) bx(leatherM, x0, FY + 0.4, z, x1, FY + 0.68, z + 0.22);
    const n = 3, L = (z1 - z0 - 0.44) / n;
    for (let i = 0; i < n; i++) {
      const a = z0 + 0.22 + i * L;
      bx(leatherM, x0 + 0.02, FY + 0.4, a + 0.01, x1 - 0.25, FY + 0.53, a + L - 0.01);
      const g = new THREE.BoxGeometry(0.18, 0.46, L - 0.03); g.rotateZ(0.18); g.translate(x1 - 0.33, FY + 0.76, a + L / 2); put(leatherM, g);
    }
    sol(x0, FY, z0, x1, FY + 0.98, z1);
    for (let i = 0; i < n; i++) { const zc = z0 + 0.22 + (i + 0.5) * L; seats.push({ kind: 'sit', base: FY, pos: new THREE.Vector3(8.5 + ox, FY + 0.06, zc + oz), exit: new THREE.Vector3(7.6 + ox, FY, zc + oz), facing: -Math.PI / 2 }); }
  }
  // choinka: stojak, pień, 7 pięter igieł, bombki, łańcuch lampek, łańcuch świecący spiralą, gwiazda
  { const cx = 8.35, cz = -32.45, gM = IC(0x1c4424, 0.3), tM = IC(0x2a5a30, 0.3);
    cyl(IC(0x8a1a1a, 0.4), 0.2, 0.22, 0.22, cx, FY, cz, 10); cyl(IC(0x4a2a1a, 0.3), 0.04, 0.05, 0.4, cx, FY + 0.15, cz, 6);
    const tiers = [[0.35, 0.56, 0.5], [0.65, 0.5, 0.45], [0.92, 0.43, 0.42], [1.17, 0.36, 0.4], [1.4, 0.29, 0.36], [1.6, 0.21, 0.32], [1.78, 0.13, 0.28]];
    tiers.forEach(([y, r, h], i) => { const g = new THREE.ConeGeometry(r, h, 10); g.rotateY(i * 0.4); g.translate(cx, FY + y + h / 2, cz); put(i % 2 ? tM : gM, g); });
    const rr = rng(78), bc = [0xc81a2a, 0xe8c040, 0x2a5ad8, 0xe8e8f0, 0x9a2ab0, 0xd8d8d0];
    for (let i = 0; i < 40; i++) { const t = rr(), y = 0.4 + t * 1.5, r = 0.54 * (1 - t * 0.82) + 0.02, a = rr() * 6.28; sph(IC(bc[i % 6], 0.55), 0.04 - t * 0.012, cx + Math.sin(a) * r, FY + y, cz + Math.cos(a) * r, 8); }
    for (let i = 0; i < 70; i++) { const t = i / 70, y = 0.4 + t * 1.5, r = 0.55 * (1 - t * 0.82) + 0.03, a = i * 1.9; sph(GL([0xffe080, 0xff5040, 0x60c0ff, 0x80ff80][i % 4]), 0.014, cx + Math.sin(a) * r, FY + y, cz + Math.cos(a) * r, 4); }
    for (let i = 0; i < 90; i++) { const t = i / 90, y = 0.45 + t * 1.35, r = 0.53 * (1 - t * 0.82) + 0.035, a = t * 6.283 * 4; bx(IC(0xd8d8e0, 0.7), cx + Math.sin(a) * r - 0.012, FY + y - 0.012, cz + Math.cos(a) * r - 0.012, cx + Math.sin(a) * r + 0.012, FY + y + 0.012, cz + Math.cos(a) * r + 0.012); }
    const st = new THREE.OctahedronGeometry(0.11); st.scale(1, 1.3, 0.4); st.translate(cx, FY + 2.15, cz); put(IC(0xb0b0b8, 0.6), st);
    for (let i = 0; i < 3; i++) bx(IC([0xc82a2a, 0x2a6ad8, 0xe8c040][i], 0.5), cx - 0.45 + i * 0.25, FY, cz + 0.25 - i * 0.12, cx - 0.25 + i * 0.25, FY + 0.18, cz + 0.45 - i * 0.12);   // prezenty
    sol(cx - 0.5, FY, cz - 0.5, cx + 0.5, FY + 2.0, cz + 0.5);
  }
  bx(blackM, 8.93, FY + 1.6, -30.95, 8.95, FY + 2.05, -30.6); plane(IM(clockT, 0x7a7a7a), 0.33, 0.43, 8.928, FY + 1.825, -30.775, -Math.PI / 2);   // zegar
  picture(IM(seaT), 0.48, 0.32, 8.94, FY + 1.75, -29.75, -Math.PI / 2);
  picture(IM(mountT), 0.42, 0.3, 8.94, FY + 1.9, -28.95, -Math.PI / 2);
  picture(IM(seaT), 0.5, 0.34, 4.86, FY + 1.75, -29.9, Math.PI / 2);
  picture(IM(mountT), 0.36, 0.26, 4.86, FY + 2.35, -31.9, Math.PI / 2);
  { cyl(IC(0x7a4a2a, 0.4), 0.16, 0.13, 0.3, 5.2, FY, -28.85, 12); const r = rng(79); for (let i = 0; i < 16; i++) { const g = new THREE.SphereGeometry(0.16, 6, 4); g.translate(5.2 + (r() - 0.5) * 0.3, FY + 0.6 + r() * 0.9, -28.85 + (r() - 0.5) * 0.3); put(IC(0x2a5a2a, 0.3), g); } cyl(IC(0x4a2a1a, 0.3), 0.02, 0.02, 1.2, 5.2, FY + 0.3, -28.85, 5); sol(5.0, FY, -29.05, 5.4, FY + 1.5, -28.65); }   // fikus
  switchAt(8.94, FY + 1.1, -34.75, -Math.PI / 2);
  domeLamp(6.9, -32.2);

  // ================= pokój (jak na zdjęciu) =================
  { const g = new THREE.PlaneGeometry(1.9, 2.7); g.rotateX(-Math.PI / 2); g.translate(10.8, FY + 0.007, -30.3); put(alphaM(rugBeigeT), g); }
  fakeWindow(-28.3 - WT, -1, 11.05, 1.3, floralM, true);
  plane(IM(persianT, 0x8a8478), 2.7, 1.95, 13.143, FY + 1.42, -31.25, -Math.PI / 2);   // dywan na ścianie
  { const x0 = 12.22, x1 = 13.13, z0 = -32.65, z1 = -30.45;   // łóżko: rama, wezgłowie (od okna), materac w pasy, poduszka
    bx(cherryM, x0, FY + 0.12, z0, x1, FY + 0.36, z1); for (const [x, z] of [[x0 + 0.04, z0 + 0.04], [x1 - 0.04, z0 + 0.04], [x0 + 0.04, z1 - 0.04], [x1 - 0.04, z1 - 0.04]]) bx(cherryM, x - 0.03, FY, z - 0.03, x + 0.03, FY + 0.12, z + 0.03);
    bx(cherryM, x0, FY, z1 - 0.05, x1, FY + 0.85, z1); bx(cherryM, x0, FY, z0, x1, FY + 0.58, z0 + 0.05);
    bx(IM(mattressT, 0x8a8478), x0 + 0.03, FY + 0.36, z0 + 0.05, x1 - 0.03, FY + 0.5, z1 - 0.05, 0.6);
    bx(whiteM, x0 + 0.12, FY + 0.5, z1 - 0.5, x1 - 0.12, FY + 0.6, z1 - 0.08);
    sol(x0, FY, z0, x1, FY + 0.5, z1);
  }
  { const x0 = 12.58, z0 = -29.45;   // szafa w rogu
    bxs(cherryM, x0, FY, z0, 13.14, FY + 2.15, -28.36);
    bx(IC(0x3a1408, 0.3), x0 - 0.005, FY + 0.05, (z0 - 28.36) / 2 - 0.01, x0, FY + 2.1, (z0 - 28.36) / 2 + 0.01);
    for (const dz of [-0.06, 0.04]) bx(brassM, x0 - 0.025, FY + 1.0, (z0 - 28.36) / 2 + dz, x0, FY + 1.18, (z0 - 28.36) / 2 + dz + 0.02);
  }
  { const cx = 12.72, cz = -29.95;   // worek bokserski na wysięgniku ze ściany
    bx(blackM, 12.6, CY - 0.42, cz - 0.03, 13.15, CY - 0.36, cz + 0.03); bx(blackM, 13.1, CY - 0.7, cz - 0.04, 13.15, CY - 0.36, cz + 0.04);
    cyl(IC(0x5a5a5a, 0.3), 0.01, 0.01, 0.42, cx, CY - 0.82, cz, 4);
    for (const a of [0, 2.09, 4.19]) { const g = new THREE.CylinderGeometry(0.006, 0.006, 0.3, 4); g.translate(0, 0.15, 0); g.rotateX(0.5); g.rotateY(a); g.translate(cx, FY + 1.6, cz); put(IC(0x7a7a7a, 0.4), g); }
    cyl(IM(bagT, 0x8a2020), 0.2, 0.2, 1.0, cx, FY + 0.6, cz, 16); cyl(blackM, 0.205, 0.205, 0.06, cx, FY + 1.6, cz, 16); cyl(blackM, 0.205, 0.19, 0.05, cx, FY + 0.55, cz, 16);
    sol(cx - 0.2, FY + 0.55, cz - 0.2, cx + 0.2, FY + 1.66, cz + 0.2);
  }
  { // biurko (prawa ściana) z kontenerem szuflad, monitor, komputer, klawiatura, myszka, kubek, głośniczek; krzesło obrotowe; taboret
    const x0 = 9.05, x1 = 9.8, z0 = -30.35, z1 = -28.95, ty = FY + 0.76;
    bx(cherryM, x0, ty - 0.035, z0, x1, ty, z1); bx(cherryM, x0, FY, z0, x1, ty - 0.035, z0 + 0.4); bx(cherryM, x0, FY, z1 - 0.03, x1, ty - 0.035, z1); bx(cherryM, x0, FY + 0.3, z0, x0 + 0.02, ty, z1);
    for (const y of [FY + 0.12, FY + 0.33, FY + 0.53]) { bx(IC(0x3a1408, 0.3), x1, y + 0.17, z0 + 0.02, x1 + 0.004, y + 0.18, z0 + 0.38); bx(brassM, x1, y + 0.08, z0 + 0.16, x1 + 0.02, y + 0.1, z0 + 0.24); }
    sol(x0, FY, z0, x1, ty, z1);
    bx(blackM, 9.12, ty, -29.75, 9.3, ty + 0.02, -29.45); bx(blackM, 9.18, ty, -29.62, 9.21, ty + 0.12, -29.58);
    bx(IC(0x2a2a2e, 0.3), 9.15, ty + 0.12, -29.88, 9.22, ty + 0.46, -29.32); plane(new THREE.MeshBasicMaterial({ map: pcT }), 0.52, 0.3, 9.222, ty + 0.29, -29.6, Math.PI / 2);
    bx(IC(0x2a2a2e, 0.3), 9.1, ty, -29.22, 9.35, ty + 0.44, -29.02); sph(GL(0x40ff60), 0.008, 9.352, ty + 0.35, -29.1, 4);
    bx(IC(0xd8d4c8, 0.45), 9.42, ty, -29.9, 9.58, ty + 0.02, -29.3); bx(IC(0xd8d4c8, 0.45), 9.45, ty, -29.18, 9.52, ty + 0.02, -29.12);
    cyl(whiteM, 0.04, 0.04, 0.1, 9.55, ty, -30.05, 10); bx(IC(0xe8e4d8, 0.5), 9.1, ty, -30.3, 9.3, ty + 0.08, -30.1);
    bx(blackM, 9.12, ty, -29.0, 9.2, ty + 0.14, -28.98 + 0.0);
    const cx = 10.2, cz = -29.62, chM = IC(0x1e2a4a, 0.35);
    bx(chM, cx - 0.24, FY + 0.46, cz - 0.24, cx + 0.24, FY + 0.54, cz + 0.24); bx(chM, cx + 0.2, FY + 0.6, cz - 0.21, cx + 0.27, FY + 1.12, cz + 0.21);
    bx(blackM, cx + 0.22, FY + 0.54, cz - 0.03, cx + 0.25, FY + 0.65, cz + 0.03);
    for (const s of [-1, 1]) { bx(blackM, cx - 0.15, FY + 0.7, cz + s * 0.25 - 0.02, cx + 0.15, FY + 0.73, cz + s * 0.25 + 0.02); bx(blackM, cx - 0.02, FY + 0.54, cz + s * 0.25 - 0.02, cx + 0.02, FY + 0.73, cz + s * 0.25 + 0.02); }
    cyl(blackM, 0.03, 0.03, 0.4, cx, FY + 0.06, cz, 6);
    for (let i = 0; i < 5; i++) { const a = i * 1.2566, g = new THREE.BoxGeometry(0.28, 0.03, 0.04); g.translate(0.14, 0, 0); g.rotateY(a); g.translate(cx, FY + 0.05, cz); put(blackM, g); sph(blackM, 0.025, cx + Math.cos(a) * 0.28, FY + 0.025, cz - Math.sin(a) * 0.28, 5); }
    sol(cx - 0.25, FY, cz - 0.25, cx + 0.27, FY + 0.55, cz + 0.25);
    const sx = 9.35, sz = -30.85, stM = IC(0xb8642a, 0.4);
    bx(stM, sx - 0.2, FY + 0.45, sz - 0.18, sx + 0.2, FY + 0.49, sz + 0.18);
    for (const [dx, dz] of [[-0.15, -0.13], [0.15, -0.13], [-0.15, 0.13], [0.15, 0.13]]) bx(stM, sx + dx - 0.025, FY, sz + dz - 0.025, sx + dx + 0.025, FY + 0.45, sz + dz + 0.025);
    bx(stM, sx - 0.15, FY + 0.15, sz - 0.12, sx + 0.15, FY + 0.18, sz - 0.1);
    sol(sx - 0.2, FY, sz - 0.18, sx + 0.2, FY + 0.49, sz + 0.18);
    bx(cherryM, 9.05, FY + 1.65, -30.5, 9.32, FY + 1.68, -29.6); bx(cherryM, 9.05, FY + 1.68, -29.63, 9.32, FY + 1.98, -29.6); bx(booksM, 9.07, FY + 1.68, -30.45, 9.28, FY + 1.96, -29.9, 0.5);   // półka z książkami
    plane(IM(calT, 0x7a7a7a), 0.34, 0.66, 9.057, FY + 1.6, -31.35, Math.PI / 2);   // kalendarz
    { const pt = new THREE.TextureLoader().load('assets/plakat.webp'); pt.colorSpace = THREE.SRGBColorSpace;   // plakat od użytkownika nad monitorem
      plane(whiteM, 0.64, 0.94, 9.056, FY + 1.66, -29.0, Math.PI / 2); plane(IM(pt, 0x8a8478), 0.6, 0.9, 9.059, FY + 1.66, -29.0, Math.PI / 2); }
    plane(whiteM, 0.08, 0.08, 9.057, FY + 0.9, -30.6, Math.PI / 2); for (const dz of [-0.015, 0.015]) plane(blackM, 0.01, 0.01, 9.059, FY + 0.9, -30.6 + dz, Math.PI / 2);   // gniazdko
  }
  switchAt(10.85, FY + 1.1, -32.745, 0);
  domeLamp(11.1, -30.55);

  // ================= kuchnia =================
  { const x0 = 11.45, x1 = 12.05, ty = FY + 0.86;
    bxs(cabM, x0, FY, -39.0, x1, FY + 0.83, -36.15, 0.45); bx(IC(0x1a1008, 0.2), x0 + 0.05, FY, -39.0, x1 - 0.05, FY + 0.08, -36.15);
    bx(IM(graniteT, 0x5a5a5a), x0, FY + 0.83, -39.62, x1 + 0.04, ty, -36.15, 0.5);
    bxs(whiteM, x0, FY, -39.62, x1, FY + 0.83, -39.0);   // kuchenka
    bx(IC(0x1a1a1a, 0.2), x0 + 0.04, ty, -39.58, x1 - 0.03, ty + 0.004, -39.04);
    for (const [dx, dz] of [[0.15, -0.14], [0.4, -0.14], [0.15, -0.43], [0.4, -0.43]]) cyl(IC(0x3a3a3a, 0.25), 0.075, 0.075, 0.015, x0 + dx, ty, -39.0 + dz, 12);
    bx(IC(0x2a2a2e, 0.3), x1, FY + 0.12, -39.55, x1 + 0.006, FY + 0.6, -39.07); bx(steelM, x1 + 0.006, FY + 0.64, -39.5, x1 + 0.03, FY + 0.66, -39.12);
    cyl(steelM, 0.12, 0.11, 0.16, x0 + 0.4, ty + 0.015, -39.14, 12);   // garnek
    bx(steelM, x0 + 0.06, ty - 0.005, -37.95, x1 - 0.06, ty + 0.01, -37.3); bx(IC(0x5a5c60, 0.35), x0 + 0.1, ty - 0.01, -37.9, x1 - 0.1, ty + 0.012, -37.35);
    cyl(steelM, 0.015, 0.015, 0.3, x0 + 0.06, ty, -37.62, 6); bx(steelM, x0 + 0.06, ty + 0.28, -37.635, x0 + 0.28, ty + 0.3, -37.605);
    bx(steelM, x0 + 0.1, ty, -37.15, x1 - 0.05, ty + 0.02, -36.55); for (let i = 0; i < 5; i++) cyl(IC(0xf4f4f0, 0.55), 0.11, 0.11, 0.012, x0 + 0.33, ty + 0.02 + i * 0.015, -36.85, 14);   // suszarka z talerzami
    cyl(IC(0xf0f0e8, 0.5), 0.04, 0.045, 0.22, x0 + 0.45, ty, -38.15, 8); cyl(IC(0xe8c020, 0.5), 0.02, 0.02, 0.04, x0 + 0.45, ty + 0.22, -38.15, 6);
    bx(IC(0xa06030, 0.4), x0 + 0.12, ty, -38.7, x0 + 0.5, ty + 0.02, -38.3);   // deska
    wallX(IM(splashT), x0 + 0.003, -39.62, -36.15, ty, FY + 1.5, 0.15, 0.15, ty);
    bx(cabM, x0, FY + 1.55, -39.0, x0 + 0.35, FY + 2.3, -36.15, 0.37); bx(glassM, x0 + 0.351, FY + 1.6, -37.0, x0 + 0.355, FY + 2.25, -36.2);
    bx(whiteM, x0, FY + 1.8, -39.62, x0 + 0.5, FY + 2.0, -39.0);   // okap
    bx(IC(0x6a6a72, 0.35), x1 + 0.05, FY + 0.004, -38.0, x1 + 0.6, FY + 0.012, -37.2);   // dywanik
    cyl(IC(0x3a6a9a, 0.45), 0.13, 0.11, 0.35, 12.3, FY, -36.0, 10);   // kosz
  }
  fakeWindow(-39.7 + WT, 1, 13.75, 1.4, floralM, false);
  { const x0 = 15.15, x1 = 16.0, z0 = -39.25, z1 = -37.55, ty = FY + 0.74, tM = IC(0x5a2a14, 0.35);   // stół z ceratą
    bx(tM, x0, ty - 0.04, z0, x1, ty, z1); for (const [x, z] of [[x0 + 0.05, z0 + 0.05], [x1 - 0.05, z0 + 0.05], [x0 + 0.05, z1 - 0.05], [x1 - 0.05, z1 - 0.05]]) bx(tM, x - 0.025, FY, z - 0.025, x + 0.025, ty - 0.04, z + 0.025);
    const g = new THREE.PlaneGeometry(1.0, 1.9); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2 - 0.05, ty + 0.002, (z0 + z1) / 2); put(IM(oilT, 0x7a7466), g);
    bx(IM(oilT, 0x7a7466), x0 - 0.12, ty - 0.12, z0 - 0.05, x0 - 0.11, ty + 0.002, z1 + 0.05, 0.25);
    sol(x0, FY, z0, x1, ty, z1);
    for (const z of [-38.75, -38.05]) { cyl(IC(0xf4f4f0, 0.55), 0.13, 0.1, 0.02, 15.45, ty, z, 14); for (const dz of [-0.03, 0.03]) { const s = new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6); s.rotateZ(Math.PI / 2); s.translate(15.45, ty + 0.035, z + dz); put(IC(0xd8806a, 0.5), s); } }
    cyl(IC(0x8a8c90, 0.4), 0.09, 0.11, 0.22, 15.82, ty, -38.95, 12); cyl(blackM, 0.03, 0.03, 0.03, 15.82, ty + 0.22, -38.95, 8);   // czajnik
    { const sp = new THREE.CylinderGeometry(0.015, 0.02, 0.14, 6); sp.rotateZ(0.9); sp.translate(15.72, ty + 0.12, -38.95); put(IC(0x8a8c90, 0.4), sp); }
    bx(blackM, 15.88, ty + 0.06, -38.97, 15.94, ty + 0.24, -38.93);
    cyl(IC(0xe8e4d8, 0.5), 0.04, 0.04, 0.09, 15.7, ty, -37.85, 10); cyl(IC(0xc83a2a, 0.5), 0.04, 0.04, 0.09, 15.4, ty, -37.7, 10);
    bx(IC(0xc8a060, 0.45), 15.75, ty, -38.45, 15.95, ty + 0.1, -38.2);   // chleb
    cyl(IC(0xf0f0f0, 0.55), 0.06, 0.05, 0.08, 15.85, ty, -37.7, 10);   // cukiernica
    for (const z of [-38.85, -38.0]) {   // krzesła
      const cx = 14.75, cM = IC(0x2a1408, 0.3);
      bx(cM, cx - 0.21, FY + 0.43, z - 0.21, cx + 0.21, FY + 0.47, z + 0.21);
      for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) bx(cM, cx + dx - 0.02, FY, z + dz - 0.02, cx + dx + 0.02, FY + 0.43, z + dz + 0.02);
      for (const dz of [-0.18, 0.18]) bx(cM, cx - 0.21, FY + 0.47, z + dz - 0.02, cx - 0.17, FY + 0.98, z + dz + 0.02);
      for (const y of [FY + 0.7, FY + 0.92]) bx(cM, cx - 0.21, y, z - 0.18, cx - 0.17, y + 0.06, z + 0.18);
      sol(cx - 0.21, FY, z - 0.21, cx + 0.21, FY + 0.47, z + 0.21);
    }
    bx(darkCorniceM, 15.75, FY + 1.6, -39.25, 16.03, FY + 1.63, -38.0); for (let i = 0; i < 5; i++) cyl(glassM, 0.05, 0.05, 0.16, 15.9, FY + 1.63, -39.15 + i * 0.25, 10), cyl(IC([0xd88a2a, 0xc83a2a, 0x8a5a2a, 0xe8c040, 0x5a8a3a][i], 0.5), 0.04, 0.04, 0.12, 15.9, FY + 1.63, -39.15 + i * 0.25, 8);
    bx(blackM, 16.01, FY + 1.85, -38.75, 16.03, FY + 2.2, -38.45); plane(IM(clockT, 0x7a7a7a), 0.26, 0.33, 16.008, FY + 2.025, -38.6, -Math.PI / 2);
  }
  { const fx0 = 15.35, fz0 = -36.3, fz1 = -35.3;   // lodówka z zamrażarką i magnesami
    bxs(IC(0xe4e6e8, 0.55), fx0, FY, fz0, 16.02, FY + 1.75, fz1);
    bx(IC(0x9a9ca0, 0.4), fx0 - 0.005, FY + 1.18, fz0, fx0, FY + 1.2, fz1);
    for (const y of [FY + 0.9, FY + 1.35]) bx(IC(0xb8babe, 0.4), fx0 - 0.03, y, fz1 - 0.12, fx0, y + 0.22, fz1 - 0.08);
    const r = rng(80); for (let i = 0; i < 6; i++) bx(IC([0xc83a2a, 0x2a6ad8, 0xe8c040, 0x3a9a4a][i % 4], 0.55), fx0 - 0.012, FY + 1.25 + r() * 0.4, fz0 + 0.1 + r() * 0.6, fx0, FY + 1.3 + r() * 0.4, fz0 + 0.17 + r() * 0.6);
    plane(IM(calT, 0x7a7a7a), 0.25, 0.48, fx0 - 0.013, FY + 0.6, -35.8, -Math.PI / 2);
  }
  { cyl(IC(0x3a3a3a, 0.3), 0.008, 0.008, 0.6, 13.7, CY - 0.6, -37.5, 4); const g = new THREE.ConeGeometry(0.3, 0.2, 16, 1, true); g.translate(13.7, CY - 0.7, -37.5); put(IC(0xd8702a, 0.6), g); sph(GL(0xfff0c8), 0.06, 13.7, CY - 0.78, -37.5, 8); }

  // ================= łazienka =================
  { const tub = enamelM, x0 = 13.28, x1 = 15.05, z0 = -29.1, z1 = -28.38;
    bx(tub, x0, FY + 0.1, z0, x1, FY + 0.15, z1);
    bx(tub, x0, FY + 0.15, z0, x1, FY + 0.55, z0 + 0.06); bx(tub, x0, FY + 0.15, z1 - 0.06, x1, FY + 0.55, z1);
    bx(tub, x0, FY + 0.15, z0, x0 + 0.06, FY + 0.55, z1); bx(tub, x1 - 0.06, FY + 0.15, z0, x1, FY + 0.55, z1);
    for (const [a0, b0, a1, b1] of [[x0 - 0.02, z0 - 0.02, x1 + 0.02, z0 + 0.08], [x0 - 0.02, z1 - 0.08, x1 + 0.02, z1], [x0 - 0.02, z0, x0 + 0.1, z1], [x1 - 0.1, z0, x1 + 0.02, z1]]) bx(IC(0xeae6dc, 0.55), a0, FY + 0.53, b0, a1, FY + 0.58, b1);
    for (const [x, z] of [[x0 + 0.12, z0 + 0.1], [x1 - 0.12, z0 + 0.1]]) bx(IC(0xc8c0b0, 0.4), x - 0.04, FY, z - 0.04, x + 0.04, FY + 0.1, z + 0.04);
    sol(x0 - 0.02, FY, z0 - 0.02, x1 + 0.02, FY + 0.58, z1);
    bx(steelM, x0 + 0.05, FY + 0.85, z1 - 0.06, x0 + 0.3, FY + 0.9, z1); cyl(steelM, 0.012, 0.012, 1.0, x0 + 0.18, FY + 0.9, z1 - 0.03, 6); cyl(steelM, 0.04, 0.03, 0.06, x0 + 0.18, FY + 1.9, z1 - 0.06, 8);   // bateria i słuchawka
    bx(steelM, x0, FY + 2.02, z0 - 0.03, x1 + 0.02, FY + 2.04, z0 - 0.01);   // drążek
    pleats(IM(showerT, 0x4a3a30), x0 + 0.02, x0 + 0.75, z0 - 0.02, -1, FY + 0.4, FY + 2.02);
    for (let x = x0 + 0.05; x < x1; x += 0.15) cyl(steelM, 0.012, 0.012, 0.02, x, FY + 2.02, z0 - 0.02, 6);
  }
  { // umywalka, lustro, półeczka z kubkiem
    bxs(enamelM, 15.58, FY + 0.8, -30.4, 16.03, FY + 0.88, -29.75); bx(IC(0xc8c4bc, 0.4), 15.65, FY + 0.881, -30.32, 15.95, FY + 0.885, -29.83);
    cyl(enamelM, 0.09, 0.12, 0.8, 15.82, FY, -30.07, 10);
    cyl(steelM, 0.012, 0.012, 0.18, 15.98, FY + 0.88, -30.07, 6); bx(steelM, 15.86, FY + 1.04, -30.08, 15.99, FY + 1.055, -30.06);
    plane(mirrorM, 0.55, 0.75, 16.027, FY + 1.6, -30.07, -Math.PI / 2); bx(whiteM, 15.9, FY + 1.17, -30.35, 16.03, FY + 1.19, -29.8);
    cyl(IC(0x3a8ad8, 0.5), 0.03, 0.03, 0.09, 15.96, FY + 1.19, -30.2, 8); cyl(IC(0xf0f0f0, 0.5), 0.025, 0.025, 0.12, 15.96, FY + 1.19, -29.95, 8);
    cyl(IC(0xe8e4d0, 0.5), 0.035, 0.04, 0.24, 15.62, FY, -29.6, 8); cyl(IC(0x3a8a3a, 0.5), 0.02, 0.02, 0.04, 15.62, FY + 0.24, -29.6, 6);
  }
  { const tx = 15.72, tz = -31.45;   // sedes ze spłuczką
    cyl(enamelM, 0.17, 0.13, 0.38, tx, FY, tz, 12); const s = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 14); s.scale(1.25, 1, 1); s.translate(tx - 0.03, FY + 0.4, tz); put(enamelM, s);
    bx(enamelM, 15.86, FY + 0.38, tz - 0.21, 16.03, FY + 0.82, tz + 0.21); bx(steelM, 15.9, FY + 0.82, tz - 0.03, 15.96, FY + 0.84, tz + 0.03);
    sol(tx - 0.26, FY, tz - 0.22, 16.03, FY + 0.8, tz + 0.22);
    cyl(IC(0xf4f4f0, 0.55), 0.05, 0.05, 0.1, 16.0, FY + 0.6, tz + 0.4, 10);
  }
  { // pralka z okrągłymi drzwiczkami i paczką papieru
    bxs(whiteM, 13.25, FY, -31.3, 13.87, FY + 0.85, -30.68);
    const g = new THREE.CylinderGeometry(0.18, 0.18, 0.02, 18); g.rotateZ(Math.PI / 2); g.translate(13.88, FY + 0.42, -30.99); put(IC(0x8a8c90, 0.45), g);
    const g2 = new THREE.CylinderGeometry(0.13, 0.13, 0.022, 18); g2.rotateZ(Math.PI / 2); g2.translate(13.885, FY + 0.42, -30.99); put(glassM, g2);
    bx(IC(0x3a3a3a, 0.35), 13.87, FY + 0.72, -31.25, 13.875, FY + 0.8, -30.75);
    bx(IM(paperT, 0x6a6a6a), 13.32, FY + 0.85, -31.25, 13.78, FY + 1.17, -30.8, 0.46);
    cyl(IC(0x8ab0d8, 0.5), 0.18, 0.16, 0.45, 13.5, FY, -30.25, 12);   // kosz na pranie
  }
  plane(IM(ventT, 0x5a5a5a), 0.25, 0.3, 15.6, CY - 0.35, -28.354, Math.PI);
  cyl(IC(0x5a4a3a, 0.3), 0.03, 0.03, H, 15.98, FY, -28.43, 8);
  bx(IC(0x6a6a72, 0.35), 14.0, FY + 0.004, -29.85, 14.8, FY + 0.012, -29.3);
  bx(whiteM, 13.25, FY + 1.55, -32.2, 13.3, FY + 1.6, -31.9); bx(IC(0x4a8ab8, 0.5), 13.26, FY + 0.95, -32.18, 13.32, FY + 1.55, -31.92);   // ręcznik
  sph(GL(0xfff4e0), 0.1, 14.65, CY - 0.1, -30.5, 10);

  // ================= balkon =================
  { const x0 = 4.6, x1 = 8.95, z0 = -28.0, z1 = -26.6;
    bx(concM, x0, FY - 0.18, z0, x1, FY, z1, 0.5); sol(x0, FY - 0.18, z0, x1, FY, z1);
    bx(IC(0x8a8882, 0.4), x0 - 0.03, FY - 0.22, z1 - 0.03, x1 + 0.03, FY - 0.16, z1 + 0.03);   // kapinos
    bx(snowM, x0 + 0.05, FY, -27.55, x1 - 0.05, FY + 0.025, z1 - 0.04); bx(snowM, x0 + 0.05, FY, z0, x0 + 0.6, FY + 0.06, z1 - 0.04);
    const bar = (x, z) => bx(railM, x - 0.01, FY, z - 0.01, x + 0.01, FY + 1.0, z + 0.01);
    for (let x = x0 + 0.04; x <= x1 - 0.03; x += 0.12) bar(x, z1 - 0.03);
    for (let z = z0 + 0.1; z < z1 - 0.05; z += 0.12) { bar(x0 + 0.03, z); bar(x1 - 0.03, z); }
    for (const y of [FY + 0.08, FY + 1.0]) { bx(railM, x0, y, z1 - 0.06, x1, y + 0.04, z1); bx(railM, x0, y, z0, x0 + 0.06, y + 0.04, z1); bx(railM, x1 - 0.06, y, z0, x1, y + 0.04, z1); }
    for (const [a, b, c, d] of [[x0, z1 - 0.07, x1, z1 + 0.01], [x0 - 0.01, z0, x0 + 0.07, z1], [x1 - 0.07, z0, x1 + 0.01, z1]]) bx(snowM, a, FY + 1.04, b, c, FY + 1.09, d);
    sol(x0, FY, z1 - 0.07, x1, FY + 1.15, z1); sol(x0, FY, z0, x0 + 0.07, FY + 1.15, z1); sol(x1 - 0.07, FY, z0, x1, FY + 1.15, z1);
    // skrzynka na kwiaty z suchymi badylami, sanki oparte o barierkę, skrzynka ze słoikami, krzesełko, miotła
    bx(IC(0x6a3a1a, 0.35), 5.4, FY + 0.82, z1 - 0.2, 6.6, FY + 1.0, z1 - 0.05); bx(snowM, 5.4, FY + 1.0, z1 - 0.2, 6.6, FY + 1.04, z1 - 0.05);
    for (let i = 0; i < 9; i++) { const g = new THREE.CylinderGeometry(0.005, 0.005, 0.3, 3); g.rotateZ((i - 4) * 0.12); g.translate(5.5 + i * 0.13, FY + 1.15, z1 - 0.12); put(IC(0x6a5a3a, 0.35), g); }
    { const g = new THREE.BoxGeometry(0.05, 0.9, 0.42); g.rotateZ(-0.25); g.translate(x0 + 0.2, FY + 0.45, -27.2); put(IC(0x9a3a1a, 0.4), g); const r2 = new THREE.BoxGeometry(0.04, 0.95, 0.03); r2.rotateZ(-0.25); for (const dz of [-0.19, 0.19]) put(railM, r2.clone().translate(x0 + 0.24, FY + 0.45, -27.2 + dz)); }
    bxs(IC(0x8a6a3a, 0.4), 8.2, FY, -27.6, 8.75, FY + 0.32, -27.1); for (let i = 0; i < 6; i++) { cyl(glassM, 0.06, 0.06, 0.15, 8.3 + (i % 3) * 0.17, FY + 0.32, -27.5 + (i >> 1 & 1) * 0.25, 10); cyl(IC([0xc83a2a, 0xd8a03a, 0x5a8a3a][i % 3], 0.45), 0.05, 0.05, 0.12, 8.3 + (i % 3) * 0.17, FY + 0.32, -27.5 + (i >> 1 & 1) * 0.25, 8); }
    { const cx = 6.0, cz = -27.15, cM = IC(0xe8e8e2, 0.55); bx(cM, cx - 0.22, FY + 0.42, cz - 0.22, cx + 0.22, FY + 0.46, cz + 0.22); bx(cM, cx - 0.22, FY + 0.46, cz + 0.18, cx + 0.22, FY + 0.88, cz + 0.22); for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) bx(cM, cx + dx - 0.02, FY, cz + dz - 0.02, cx + dx + 0.02, FY + 0.42, cz + dz + 0.02); bx(snowM, cx - 0.22, FY + 0.46, cz - 0.22, cx + 0.22, FY + 0.5, cz + 0.18); sol(cx - 0.22, FY, cz - 0.22, cx + 0.22, FY + 0.46, cz + 0.22); }
    { const g = new THREE.CylinderGeometry(0.012, 0.012, 1.3, 5); g.rotateX(0.2); g.translate(8.82, FY + 0.65, -27.85); put(IC(0x8a6a3a, 0.4), g); const b = new THREE.BoxGeometry(0.25, 0.2, 0.06); b.translate(8.82, FY + 0.08, -27.98 + 0.12); put(IC(0x3a6a2a, 0.4), b); }
  }
  // salon: telewizor (ekran do YouTube), miejsca na kanapie, czy punkt jest w salonie (do pokazywania filmu)
  return { tvScreen, tvSize: { w: TVW, h: TVH }, seats, inSalon: (p) => p.x - ox > 4.8 && p.x - ox < 9.0 && p.z - oz > -36.0 && p.z - oz < -28.3 && p.y > FY - 0.5 && p.y < CY };
}
