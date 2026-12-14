// MAGIC BEACH MOTEL — świat za zlewem w kuchni WrapDonald'sa (szyld jak reference/motel.png, podwórko w stylu
// hotelowego basenu z Sonic Adventure DX — prośba #61, ale zawsze noc). Kilkupiętrowy hotel z kamiennych bloków
// z jasnymi pasami, granatowymi liniami i oknami w kratkę, szklane drzwi pod daszkiem; basen o nieregularnym
// kształcie z granatowym obrzeżem i turkusową, przejrzystą wodą; taras z granitowej szachownicy; czerwone
// parasole, turkusowe leżaki, palmy, niski murek, za nim promenada, plaża i morze z księżycem.
// Anime dziewczyny vapują z e-papierosów eGo AIO (można wziąć jeden ze stolika).
// Spawn po południowej stronie basenu (od plaży), wyjście przez recepcję → lobby hotelu (portier, windy) → miasto.
// Parasole to trampoliny; z parasola da się wskoczyć do okna pokoju 207 (szyba się rozbija).
// Wyjście do domu: odpływ na dnie basenu (wraca do zlewu w kuchni).
//
//   z=-17..-11  hotel (5 pięter) + recepcja z szyldem; skrzydła x ±15..21 do z=1 (3 piętra)
//   POLY        basen (x -6.5..7, z -3..5; dno -0.9, woda -0.25)
//   z=10        murek (bez furtki); z 10..14 promenada, dalej plaża i morze
//   tło: bar (zachód), blok (wschód), miasteczko i wzgórza za hotelem (północ)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../textures.js?v=2612141300';
import { makeBuilder, splitAroundHoles } from '../builder.js?v=2612141300';
import { Smoke } from '../bong.js?v=2612141300';
import { VAPE_COLORS, makeVape } from '../items.js?v=2612141300';
import { createAnimeGirl, createCryingLady } from './npcs.js?v=2612141300';
import { buildRoom207 } from './room207.js?v=2612141300';
import { buildCinema } from './cinema.js?v=2612141300';
import { buildWinter } from './winter.js?v=2612141300';   // lewe wyjście z kina → korytarz → zimowe blokowisko   // sala kinowa za drzwiami recepcji   // strona motelu: zamiast całego miasta sam pokój 207
import { object } from '../models.js?v=2612141300';

export const ORIGIN = new THREE.Vector3(-600, 0, 0);
// obrys basenu (lokalnie [x, z]) — nieregularny jak w hotelu z SADX; Godot ma kopię w main.gd (MOTEL_POOL)
export const POOL_POLY = [[-5.5, -3], [4.2, -3], [5, -2.2], [6.2, -2.2], [7, -1.4], [7, 1.7], [6.2, 2.5], [4.2, 4.2], [3.2, 5], [-5.5, 5], [-6.5, 4], [-6.5, -2]];
// shortcut: kolizja tarasu to prostokąty wewnątrz obrysu — w małych trójkątach na ściętych rogach da się stanąć nad wodą
const POOL_HOLES = [[-5.5, -3, 4.2, 4.2], [-5.5, 4.2, 3.2, 5], [-6.5, -2, -5.5, 4], [4.2, -2.2, 6.2, 2.5], [6.2, -1.4, 7, 1.7]];
const POOL = [-6.5, -3, 7, 5];   // prostokąt otaczający
const POOL_FLOOR = -0.9, WATER = -0.25;
const YARD = { x0: -15, x1: 15, z0: -11, z1: 10 };   // podwórko: hotel od północy i z boków, murek od południa
const FH = 3.2;   // wysokość piętra
const WIN = { x: 10.6, f: 2 };   // rozbijane okno pokoju 207: kolumna nad parasolem (10.6, -7.9), 2. piętro

function inPool(x, z) {
  let c = false;
  for (let i = 0, j = POOL_POLY.length - 1; i < POOL_POLY.length; j = i++) {
    const [xi, zi] = POOL_POLY[i], [xj, zj] = POOL_POLY[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}

export const GIRL_LINES = [
  'Dziewczyna: „Hej! Chcesz bucha? E-papierosy leżą na stoliku.”',
  'Dziewczyna: „W tym motelu zawsze jest noc. Zawsze.”',
  'Dziewczyna: „Woda jest ciepła, wejdź!”',
  'Dziewczyna: „Mój ma smak arbuz z lodem. A twój?”',
  'Dziewczyna: „Ten neonowy królik czasem się rusza. Serio.”',
  'Dziewczyna: „Nie wiem, jak tu trafiłam. Przez zlew? Ja też!”',
];

// powtarzalny „los” (te same gwiazdy i okna przy każdym uruchomieniu i w eksporcie do Godota)
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ---------- tekstury ----------
function skyTex() {
  return canvasTexture('motel-sky2', 256, 128, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#050a24'); gr.addColorStop(0.35, '#1c2c7a'); gr.addColorStop(0.47, '#5a5aa8');
    gr.addColorStop(0.5, '#c890c8'); gr.addColorStop(0.53, '#2a1a3a'); gr.addColorStop(1, '#100818');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    const r = seeded(7);
    for (let i = 0; i < 160; i++) {   // gwiazdy (gęściej wysoko)
      const y = Math.floor(r() * r() * 52);
      g.fillStyle = r() < 0.15 ? '#ffe8f8' : '#c8d4ff';
      g.globalAlpha = 0.4 + r() * 0.6;
      g.fillRect(Math.floor(r() * 256), y, 1, 1);
    }
    g.globalAlpha = 1;
  });
}

function neonText(g, text, x, y, size, color) {
  g.font = `bold ${size}px "Arial Black", Arial`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 8;
  g.lineWidth = 4; g.strokeStyle = color; g.strokeText(text, x, y);
  g.shadowBlur = 0; g.fillStyle = '#fff2f6'; g.fillText(text, x, y);
}

function rabbit(g, x, y, s, color) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.shadowColor = color; g.shadowBlur = 10; g.fillStyle = color;
  g.beginPath(); g.ellipse(0, 0, 16, 9, -0.2, 0, Math.PI * 2); g.fill();          // tułów
  g.beginPath(); g.ellipse(14, -7, 7, 6, 0, 0, Math.PI * 2); g.fill();            // głowa
  g.beginPath(); g.ellipse(13, -18, 2.5, 8, -0.3, 0, Math.PI * 2); g.fill();      // uszy
  g.beginPath(); g.ellipse(18, -18, 2.5, 8, 0.3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(-16, 6, 7, 3, 0.4, 0, Math.PI * 2); g.fill();          // tylna łapa
  g.restore();
}

function star(g, x, y, r, color) {
  g.save(); g.shadowColor = color; g.shadowBlur = 8; g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill(); g.restore();
}

function signTex() {
  return canvasTexture('motel-sign', 256, 128, (g) => {
    g.clearRect(0, 0, 256, 128);
    // granatowa tablica z łukiem u góry
    g.fillStyle = '#14205a';
    g.beginPath(); g.moveTo(30, 120); g.lineTo(30, 70); g.quadraticCurveTo(128, 30, 226, 70); g.lineTo(226, 120); g.closePath(); g.fill();
    g.strokeStyle = '#ff5ab4'; g.lineWidth = 3; g.shadowColor = '#ff5ab4'; g.shadowBlur = 8; g.stroke(); g.shadowBlur = 0;
    // napis
    neonText(g, 'MAGIC BEACH', 134, 82, 22, '#ff2a6a');
    neonText(g, 'MOTEL', 160, 106, 18, '#ff2a6a');
    // cylinder z królikiem po lewej
    g.save(); g.shadowColor = '#3a7aff'; g.shadowBlur = 10;
    g.fillStyle = '#2a5ae8'; g.fillRect(14, 72, 30, 30); g.fillRect(8, 98, 42, 7);
    g.fillStyle = '#ff5ab4'; g.fillRect(14, 92, 30, 4); g.restore();
    rabbit(g, 30, 64, 0.8, '#ff8ad0');
    // króliki i gwiazdki na łuku
    rabbit(g, 92, 36, 1.1, '#ff8ad0');
    rabbit(g, 196, 40, 1.1, '#ff8ad0');
    star(g, 132, 30, 8, '#ffe14a'); star(g, 156, 34, 6, '#ffe14a'); star(g, 64, 50, 6, '#ffe14a'); star(g, 226, 56, 6, '#ffe14a');
  });
}

// kafelki basenu: turkus z jasnymi fugami (4×4 na metr)
const poolTileTex = () => canvasTexture('motel-pooltile2', 32, 32, (g) => {
  g.fillStyle = '#38b8c8'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#48c4d0'; for (let i = 0; i < 16; i += 3) g.fillRect((i * 8) % 32, Math.floor(i / 4) * 8, 8, 8);
  g.fillStyle = '#c8f0f4'; for (let i = 0; i < 32; i += 8) { g.fillRect(i, 0, 1, 32); g.fillRect(0, i, 32, 1); }
});
// taras: ukośna szachownica z dwóch granitów (szaroniebieski i różowobeżowy) z drobinkami; 1 tekstura = 2 m
const deckTex = () => canvasTexture('motel-deck2', 64, 64, (g) => {
  const r = seeded(13);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const a = Math.floor((x + y) / 32) + Math.floor((x - y + 64) / 32);
    const n = r();
    const base = a % 2 ? [150, 172, 176] : [206, 176, 168];
    const k = n < 0.12 ? 0.82 : n > 0.9 ? 1.1 : 1;
    g.fillStyle = `rgb(${base.map(c => Math.min(255, Math.round(c * k))).join(',')})`;
    g.fillRect(x, y, 1, 1);
  }
  g.fillStyle = 'rgba(90,90,100,0.5)';   // fugi
  for (let i = 0; i < 64; i++) { g.fillRect(i, (32 - i + 64) % 32, 1, 1); g.fillRect(i, i % 32, 1, 1); g.fillRect(i, ((32 - i + 64) % 32) + 32, 1, 1); g.fillRect(i, (i % 32) + 32, 1, 1); }
});
// kamienne bloki elewacji hotelu (różowobeżowe, boniowane); 1 tekstura = 2 m → bloki 1 × 0,5 m
const stoneTex = () => canvasTexture('motel-stone', 64, 64, (g) => {
  const r = seeded(17);
  g.fillStyle = '#a88a86'; g.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 4; row++) for (let col = -1; col < 2; col++) {
    const x = col * 32 + (row % 2) * 16, y = row * 16;
    const l = 196 + Math.floor(r() * 18);
    g.fillStyle = `rgb(${l},${l - 26},${l - 30})`; g.fillRect(x + 1, y + 1, 30, 14);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 1, y + 1, 30, 2);
    g.fillStyle = 'rgba(60,40,40,0.18)'; g.fillRect(x + 1, y + 13, 30, 2);
    for (let i = 0; i < 18; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.15)' : 'rgba(80,50,50,0.15)'; g.fillRect(x + 2 + Math.floor(r() * 28), y + 3 + Math.floor(r() * 10), 2, 1); }
  }
});
// okno w kratkę: białe ramy, 3×2 szybki; zapalone (ciepłe światło, zasłonki) albo ciemne (odbicie nocnego nieba)
const hotelWinTex = (lit) => canvasTexture('motel-hwin' + lit, 24, 24, (g) => {
  if (lit) {
    g.fillStyle = '#ffd890'; g.fillRect(0, 0, 24, 24);
    g.fillStyle = '#ffeab8'; g.fillRect(8, 6, 8, 12);
    g.fillStyle = '#b8708a'; g.fillRect(2, 2, 4, 20); g.fillRect(18, 2, 4, 20);
  } else {
    const gr = g.createLinearGradient(0, 0, 24, 24);
    gr.addColorStop(0, '#4a5a8a'); gr.addColorStop(0.5, '#1a2244'); gr.addColorStop(1, '#2a3460');
    g.fillStyle = gr; g.fillRect(0, 0, 24, 24);
  }
  g.fillStyle = '#f0f0f4';
  g.fillRect(0, 0, 24, 2); g.fillRect(0, 22, 24, 2); g.fillRect(0, 0, 2, 24); g.fillRect(22, 0, 2, 24);
  g.fillRect(11, 0, 2, 24); g.fillRect(0, 7, 24, 1); g.fillRect(0, 15, 24, 1);
});
// szklane drzwi na parterze (oświetlony hol)
const glassDoorTex = () => canvasTexture('motel-glassdoor', 16, 24, (g) => {
  g.fillStyle = '#a8c8d8'; g.fillRect(0, 0, 16, 24);
  g.fillStyle = '#d8ecf4'; g.fillRect(2, 2, 3, 20);
  g.fillStyle = '#ffe8c0'; g.fillRect(6, 10, 8, 12);
  g.fillStyle = '#8a8a96'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 23, 16, 1); g.fillRect(0, 0, 1, 24); g.fillRect(15, 0, 1, 24); g.fillRect(7, 0, 2, 24);
});
// automat z napojami (bez napisów — kolorowe puszki i podświetlenie)
const vendTex = () => canvasTexture('motel-vend', 16, 32, (g) => {
  g.fillStyle = '#c8203a'; g.fillRect(0, 0, 16, 32);
  g.fillStyle = '#e8f4ff'; g.fillRect(2, 3, 9, 20);
  const cans = ['#ff3a5a', '#3a8aff', '#ffd23a', '#3ad08a', '#ff8ad0'];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) { g.fillStyle = cans[(x + y * 2) % 5]; g.fillRect(3 + x * 3, 4 + y * 5, 2, 3); }
  g.fillStyle = '#202028'; g.fillRect(12, 6, 3, 10); g.fillRect(3, 26, 10, 3);
});
// rozbite okno (prośba #70): ciemne wnętrze pokoju z lampką, poszarpane resztki szyby przy ramie
function brokenWinTex() {
  return canvasTexture('hotel-win-broken', 26, 32, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 26, 32);
    g.fillStyle = '#1a1420'; g.fillRect(2, 2, 22, 28);
    g.fillStyle = '#5a3a2a'; g.fillRect(4, 20, 12, 10);   // łóżko w ciemności
    g.fillStyle = '#ffd890'; g.fillRect(18, 16, 3, 3);    // lampka
    g.fillStyle = 'rgba(190,225,255,.85)';
    for (const pts of [[[2, 2], [11, 2], [2, 13]], [[24, 2], [16, 2], [24, 8], [20, 5]], [[2, 30], [2, 22], [8, 30]], [[24, 30], [17, 30], [24, 19]], [[12, 2], [15, 2], [13, 7]]]) {
      g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.fill();
    }
  });
}

// paski parasola (wokół stożka)
const stripeTex = (a, b) => canvasTexture('motel-stripe' + a + b, 64, 4, (g) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 8, 0, 8, 4); }
});
// okna sąsiednich budynków (część zapalona)
const nbWinTex = () => canvasTexture('motel-nbwin', 64, 64, (g) => {
  g.fillStyle = '#3a3448'; g.fillRect(0, 0, 64, 64);
  const r = seeded(11);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = r() < 0.45 ? (r() < 0.3 ? '#9ad0ff' : '#ffcf7a') : '#1a1828';
    g.fillRect(x * 16 + 4, y * 16 + 4, 8, 9);
  }
});
// błysk księżyca na morzu
const glitterTex = () => canvasTexture('motel-glitter', 16, 128, (g) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 16, 128);
  const r = seeded(5);
  for (let i = 0; i < 70; i++) {
    const y = Math.floor(r() * 128), w = 2 + Math.floor(r() * 6);
    g.fillStyle = `rgba(255,240,220,${0.3 + (y / 128) * 0.7})`;
    g.fillRect(Math.floor(8 - w / 2 + (r() - 0.5) * 6), y, w, 1);
  }
});

// ---------- shadery wody ----------
const WATER_VERT = `
  uniform float uTime;
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    w.y += sin(w.x * 1.6 + uTime * 1.3) * 0.014 + cos(w.z * 1.9 + uTime * 1.1) * 0.014 + sin((w.x + w.z) * 3.1 - uTime * 2.2) * 0.007;
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// klasyczne "kaustyki" (świetlna siateczka jak na dnie basenu)
const CAUSTIC_FN = `
  float caustic(vec2 p, float t) {
    p += vec2(250.0);   // jak w klasycznym shaderze: z dala od zera — bez tego przy środku basenu c → ∞ i cała woda była biała
    vec2 i = p;
    float c = 1.0;
    float inten = 0.005;
    for (int n = 0; n < 4; n++) {
      float tt = t * (1.0 - (3.5 / float(n + 1)));
      i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
      c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
    }
    c /= 4.0;
    c = 1.17 - pow(c, 1.4);
    return clamp(pow(abs(c), 8.0), 0.0, 1.0);
  }`;

// turkusowa, przejrzysta woda jak w basenie hotelu z SADX (jasne siateczki światła na powierzchni), nocą.
// Dwie warstwy kaustyk (duża wolna + drobna szybka) przesuwane falkami, głębszy turkus w środku, jaśniejszy przy
// brzegach, odbicie księżyca i neonu, iskierki na grzbietach fal.
const WATER_FRAG = `
  uniform float uTime;
  uniform vec2 uCenter;
  varying vec3 vWorld;
  ${CAUSTIC_FN}
  void main() {
    vec2 p = vWorld.xz;
    vec2 lp = p - uCenter;              // współrzędne względem środka basenu
    float t = uTime;
    // trzy nakładające się zestawy falek → wektor normalny
    float dx = cos(p.x * 3.0 + t * 1.3) * 0.08 + cos((p.x + p.y) * 4.3 + t * 1.8) * 0.05 + cos(p.x * 9.0 - p.y * 2.0 + t * 3.1) * 0.025;
    float dz = cos(p.y * 2.7 - t * 1.1) * 0.08 + cos((p.x - p.y) * 3.7 - t * 1.5) * 0.05 + cos(p.y * 8.0 + p.x * 2.5 - t * 2.8) * 0.025;
    vec3 n = normalize(vec3(dx, 1.0, dz));
    vec3 V = normalize(cameraPosition - vWorld);
    float NdV = max(dot(n, V), 0.0);
    float fres = pow(1.0 - NdV, 3.0);
    // jaśniejszy turkus przy brzegach, głębszy w środku
    float edge = smoothstep(1.5, 5.5, max(abs(lp.x) * 0.75, abs(lp.y)));
    vec3 col = mix(vec3(0.0, 0.14, 0.28), vec3(0.02, 0.42, 0.52), edge);   // (liniowo — na ekranie: głęboki turkus → jasny turkus)
    // kaustyki: duża wolna siatka + drobna szybka, obie lekko rozchwiane falkami
    float c1 = caustic(lp * 0.9 + vec2(dx, dz) * 2.0, t * 0.6);
    float c2 = caustic(lp * 2.1 - vec2(dz, dx) * 2.0, -t * 0.9);
    float c = c1 * 0.7 + c2 * 0.45;
    col += vec3(0.45, 1.0, 0.9) * c * 0.42;
    // delikatne odbicie różowego neonu (szyld jest na północy)
    float wob = sin(lp.x * 7.0 + dx * 8.0 + t * 2.0) * 0.5 + 0.5;
    float pinkRefl = exp(-pow(lp.x / 2.6, 2.0)) * smoothstep(1.0, -4.0, lp.y) * (0.4 + 0.6 * wob);
    col += vec3(1.0, 0.35, 0.75) * pinkRefl * 0.22;
    // odbłysk księżyca, jasna krawędź fresnela, iskierki na grzbietach fal
    vec3 L = normalize(vec3(0.0, 0.5, -1.0));
    float spec = pow(max(dot(reflect(-L, n), V), 0.0), 60.0);
    col += vec3(1.0, 0.97, 0.9) * spec * 1.3 + vec3(0.6, 0.85, 0.95) * fres * 0.5;
    float sparkle = pow(c2, 3.0) * (0.3 + 0.7 * (1.0 - NdV));   // iskierki na szczytach drobnej siatki, mocniej pod kątem
    col += vec3(1.0) * sparkle * 0.5;
    float alpha = clamp(0.70 + fres * 0.2 + c * 0.08 + spec * 0.5, 0.0, 0.95);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }`;

const CAUSTIC_FRAG = `
  uniform float uTime;
  uniform vec2 uCenter;
  varying vec3 vWorld;
  ${CAUSTIC_FN}
  void main() {
    float c = caustic((vWorld.xz - uCenter) * 1.3, uTime * 0.7);
    gl_FragColor = vec4(vec3(0.5, 0.95, 0.9) * c * 0.45, 1.0);
    #include <colorspace_fragment>
  }`;

export function buildMotelWorld(scene, world, showMessage) {
  const root = new THREE.Group();
  scene.add(root);
  const B = makeBuilder(root, world, ORIGIN.x, ORIGIN.z);
  const O = (x, y, z) => new THREE.Vector3(x + ORIGIN.x, y, z + ORIGIN.z);
  const C = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const glow = (color) => new THREE.MeshBasicMaterial({ color });
  const updaters = [];
  const smoke = new Smoke(scene);
  updaters.push((dt) => smoke.update(dt));
  // mała grupa w punkcie (x, z) obrócona o rot; put(geometria, materiał, x, y, z, [rx, ry, rz]) dokłada część
  function piece(x, z, rot = 0, y = 0) {
    const g = new THREE.Group();
    g.position.copy(O(x, y, z)); g.rotation.y = rot;
    root.add(g);
    g.put = (geo, mat, px, py, pz, r) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); if (r) m.rotation.set(...r); g.add(m); return m; };
    return g;
  }
  const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const Cyl = (r0, r1, h, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n);
  // płaski kształt z punktów [x, z] (względem at), UV w metrach × uvScale
  const shapeOf = (pts, at = [0, 0]) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x - at[0], -(z - at[1]))));
  const pathOf = (pts, at = [0, 0]) => new THREE.Path(pts.map(([x, z]) => new THREE.Vector2(x - at[0], -(z - at[1]))));
  function flatShape(shape, y, mat, uvScale = 1, at = [0, 0]) {
    const geo = new THREE.ShapeGeometry(shape);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.copy(O(at[0], y, at[1]));
    root.add(m);
    return m;
  }
  // scalane siatki (okna, szyby, kinkiety) — po jednej na materiał
  const merged = new Map();
  const addGeo = (mat, geo) => { if (!merged.has(mat)) merged.set(mat, []); merged.get(mat).push(geo); };
  const plane = (mat, w, h, x, y, z, rotY) => addGeo(mat, new THREE.PlaneGeometry(w, h).rotateY(rotY).translate(x + ORIGIN.x, y, z + ORIGIN.z));

  // ---------------- niebo (kopuła z gwiazdami i księżycem) i grunt ----------------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(190, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false }));
  sky.position.copy(ORIGIN);
  root.add(sky);
  // księżyc nad morzem (dziecko kopuły — jedzie razem z nią za kamerą)
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 20), new THREE.MeshBasicMaterial({ color: 0xfff2dc, fog: false }));
  moon.position.set(0, 48, 160); moon.lookAt(0, 0, 0);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(18, 20), new THREE.MeshBasicMaterial({ color: 0x8a7ac8, fog: false, transparent: true, opacity: 0.25, depthWrite: false }));
  halo.position.set(0, 48, 161); halo.lookAt(0, 0, 0);
  moon.name = 'moon'; halo.name = 'moonHalo';   // (nie „Mesh…” — Godot nie scala ich z innymi)
  sky.add(halo, moon);
  // trawa dookoła (z otworem na basen, żeby go nie przykrywała)
  const grassShape = shapeOf([[-200, -200], [200, -200], [200, 14.4], [-200, 14.4]]);   // dalej plaża (niżej)
  grassShape.holes.push(pathOf(POOL_POLY));
  flatShape(grassShape, -0.02, C(0x1a2a24));

  // ---------------- taras i basen ----------------
  const tileT = poolTileTex();
  const tile = C(0xffffff, { map: tileT, emissive: 0x0a2a38, emissiveMap: tileT, side: THREE.DoubleSide });   // kafelki świecą od lamp pod wodą
  // taras z granitowej szachownicy (kształt z dziurą na basen); kolizja = prostokąty wokół dziur
  const deckM = C(0xffffff, { map: deckTex() });
  const deckShape = shapeOf([[YARD.x0 - 1, YARD.z0 - 1], [YARD.x1 + 1, YARD.z0 - 1], [YARD.x1 + 1, YARD.z1 + 1], [YARD.x0 - 1, YARD.z1 + 1]]);
  deckShape.holes.push(pathOf(POOL_POLY));
  flatShape(deckShape, 0, deckM, 0.5);
  splitAroundHoles(YARD.x0 - 1, YARD.z0 - 1, YARD.x1 + 1, YARD.z1 + 1, POOL_HOLES, (a, b, c, d) => B.solid(a, -1, b, c, 0, d));
  B.solid(POOL[0], POOL_FLOOR - 0.2, POOL[1], POOL[2], POOL_FLOOR, POOL[3]);
  flatShape(shapeOf(POOL_POLY), POOL_FLOOR, tile);
  // ściany basenu (kafelki) i granatowe obrzeże wzdłuż każdego boku obrysu
  const navy = C(0x2a3a6a), uwLight = glow(0xd8faff);
  POOL_POLY.forEach(([ax, az], i) => {
    const [bx, bz] = POOL_POLY[(i + 1) % POOL_POLY.length];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    let nx = dz / len, nz = -dx / len;                            // normalna do środka basenu
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (!inPool(mx + nx * 0.1, mz + nz * 0.1)) { nx = -nx; nz = -nz; }
    const h = -POOL_FLOOR;
    const wallGeo = new THREE.PlaneGeometry(len, h);
    const uv = wallGeo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * len, uv.getY(k) * h);
    const w = new THREE.Mesh(wallGeo, tile);
    w.position.copy(O(mx, POOL_FLOOR / 2, mz)); w.rotation.y = Math.atan2(nx, nz);
    root.add(w);
    const lip = new THREE.Mesh(Box(len + 0.32, 0.08, 0.34), navy);   // obrzeże
    lip.position.copy(O(mx - nx * 0.15, 0.04, mz - nz * 0.15)); lip.rotation.y = Math.atan2(-dz, dx);
    root.add(lip);
    if (len > 2) plane(uwLight, 0.3, 0.3, mx + nx * 0.01, -0.6, mz + nz * 0.01, Math.atan2(nx, nz));   // lampa pod wodą
  });
  // drabinka (chromowane poręcze) przy północnym brzegu — od strony spawnu
  const chrome = C(0xe0e8f0, { emissive: 0x303844 });
  const ladder = piece(2, -3, 0);
  for (const sx of [-0.25, 0.25]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(sx, -0.8, 0.12), new THREE.Vector3(sx, 0.4, 0.12), new THREE.Vector3(sx, 0.75, -0.1), new THREE.Vector3(sx, 0.5, -0.4), new THREE.Vector3(sx, 0.05, -0.45)]);
    ladder.put(new THREE.TubeGeometry(curve, 16, 0.03, 5), chrome, 0, 0, 0);
  }
  for (const y of [-0.15, -0.45, -0.75]) ladder.put(Box(0.5, 0.03, 0.1), chrome, 0, y, 0.12);
  // dmuchane koło i piłka plażowa na wodzie
  piece(-2.6, 2.6).put(new THREE.TorusGeometry(0.42, 0.15, 6, 14), C(0xff6aa8), 0, WATER + 0.04, 0, [Math.PI / 2, 0, 0]);
  piece(2.4, -0.6).put(new THREE.SphereGeometry(0.22, 10, 8), C(0xffffff, { map: stripeTex('#ff4a5a', '#ffffff') }), 0, WATER + 0.12, 0);
  // woda: przejrzysty shader — falki, błyski kaustyk, fresnel, lekkie różowe odbicie neonu
  const pc = [(POOL[0] + POOL[2]) / 2, (POOL[1] + POOL[3]) / 2];
  const poolCenter = O(pc[0], WATER, pc[1]);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector2(poolCenter.x, poolCenter.z) } },
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const water = flatShape(shapeOf(POOL_POLY, pc), WATER, waterMat, 1, pc);
  water.renderOrder = 2;
  water.name = 'poolWater';   // (nazwy: port na Godota podmienia shadery wody i animuje rzeczy po nazwach)
  // kaustyki (świetlne wzory) na dnie basenu
  const causticMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector2(poolCenter.x, poolCenter.z) } },
    vertexShader: WATER_VERT,
    fragmentShader: CAUSTIC_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const caustics = flatShape(shapeOf(POOL_POLY, pc), POOL_FLOOR + 0.02, causticMat, 1, pc);
  caustics.name = 'poolCaustics';
  updaters.push((dt, t) => { waterMat.uniforms.uTime.value = t; causticMat.uniforms.uTime.value = t; });
  const poolLight = new THREE.PointLight(0x40e0e0, 8, 11, 1.2);
  poolLight.position.copy(O(0, -0.5, 1));
  root.add(poolLight);
  // odpływ na dnie = wyjście
  const drain = new THREE.Mesh(new THREE.CircleGeometry(0.35, 12), new THREE.MeshBasicMaterial({ map: canvasTexture('drain', 16, 16, (g) => { g.fillStyle = '#222'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#888'; for (let i = 2; i < 16; i += 3) g.fillRect(i, 2, 1, 12); }) }));
  drain.rotation.x = -Math.PI / 2; drain.position.copy(O(0, POOL_FLOOR + 0.03, 1));
  root.add(drain);
  const drainIt = world.addInteract(ORIGIN.x, POOL_FLOOR + 0.5, 1 + ORIGIN.z, 1.0, '');
  drainIt.prompt = '[E] Wskocz do odpływu (powrót do kuchni)';

  // ---------------- hotel: kamienne bloki, jasne pasy, granatowe linie, okna w kratkę ----------------
  const stoneM = C(0xffffff, { map: stoneTex() });
  const creamM = C(0xece4d6), roofM = C(0x3a3a4a), canopyM = C(0xa8a8b4);
  const winLit = new THREE.MeshBasicMaterial({ map: hotelWinTex(1) });
  const winDark = C(0xffffff, { map: hotelWinTex(0), emissive: 0x101830 });
  const doorGlass = new THREE.MeshBasicMaterial({ map: glassDoorTex() });
  const sconceM = glow(0xfff0c0);
  const rnd = seeded(23);
  // fasada: axis 'z' = ściana na z=c (wzdłuż x od a0 do a1), 'x' = ściana na x=c (wzdłuż z); dir = na zewnątrz (±1).
  // skip(s, piętro) pomija okno/drzwi; canopy = odcinki daszka nad parterem
  function facade(axis, c, a0, a1, dir, floors, skip = () => false, canopy = [[a0, a1]]) {
    const P = (s, d) => axis === 'z' ? [s, c + dir * d] : [c + dir * d, s];
    const rot = axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir * Math.PI / 2;
    const bx = (s0, s1, y0, y1, d0, d1, m) => {
      const [x0, z0] = P(s0, d0), [x1, z1] = P(s1, d1);
      B.box(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), m, { collide: false });
    };
    for (let f = 1; f < floors; f++) {   // jasny pas i granatowa linia na wysokości każdego stropu
      bx(a0, a1, f * FH - 0.12, f * FH + 0.22, 0, 0.18, creamM);
      bx(a0, a1, f * FH - 0.2, f * FH - 0.12, 0, 0.22, navy);
    }
    bx(a0 - 0.2, a1 + 0.2, floors * FH - 0.15, floors * FH + 0.35, 0, 0.4, navy);   // gzyms
    for (const [s0, s1] of canopy) {   // daszek nad parterem z granatową krawędzią
      bx(s0, s1, 2.95, 3.15, 0, 1.7, canopyM);
      bx(s0, s1, 2.9, 3.2, 1.65, 1.75, navy);
    }
    for (let s = a0 + 1.4; s < a1 - 0.8; s += 2.4) {
      for (let f = 1; f < floors; f++) {
        if (skip(s, f)) continue;
        const [x, z] = P(s, 0.03);
        plane(rnd() < 0.4 ? winLit : winDark, 1.3, 1.6, x, f * FH + 1.5, z, rot);
        const [sx, sz] = P(s, 0.1);   // parapet
        addGeo(creamM, Box(1.5, 0.08, 0.16).rotateY(rot).translate(sx + ORIGIN.x, f * FH + 0.66, sz + ORIGIN.z));
      }
      if (skip(s, 0)) continue;
      const [x, z] = P(s, 0.03);
      plane(doorGlass, 1.9, 2.5, x, 1.25, z, rot);
      const [lx, lz] = P(s + 1.2, 0.1);
      addGeo(sconceM, new THREE.SphereGeometry(0.11, 6, 4).translate(lx + ORIGIN.x, 2.2, lz + ORIGIN.z));
    }
  }
  const body = (x0, z0, x1, z1, floors) => {
    B.box(x0, 0, z0, x1, floors * FH, z1, stoneM, { tile: 2 });
    B.box(x0, floors * FH, z0, x1, floors * FH + 0.2, z1, roofM, { collide: false });
  };
  body(-22, -17, 22, -11, 5);
  body(-21, -11, -15, 1, 3);
  body(15, -11, 21, 1, 3);
  facade('z', -11, -22, 22, 1, 5, (s, f) => (f === 0 && Math.abs(s) < 5.4) || (Math.abs(s) > 14.6 && f < 3) || (f === WIN.f && Math.abs(s - WIN.x) < 0.1), [[-15, -3.4], [3.4, 15]]);
  // OKNO POKOJU 207 (prośba #70): górne środkowe nad parasolem — wskok z parasola rozbija szybę (main.js → breakWindow)
  const winY = WIN.f * FH + 1.5;
  addGeo(creamM, Box(1.5, 0.08, 0.16).translate(WIN.x + ORIGIN.x, WIN.f * FH + 0.66, -10.9 + ORIGIN.z));
  const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), winDark);
  winGlass.name = 'hotelWindow';
  winGlass.position.copy(O(WIN.x, winY, -10.97));
  root.add(winGlass);
  const winHole = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ map: brokenWinTex() }));
  winHole.name = 'hotelWindowBroken';
  winHole.position.copy(O(WIN.x, winY, -10.97));
  winHole.visible = false;
  root.add(winHole);
  // odłamki: trójkąciki lecące z okna (fizyka w updaterze, potem znikają)
  const shardM = new THREE.MeshBasicMaterial({ color: 0xd0ecff, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  const shards = [];
  for (let k = 0; k < 18; k++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.07 + (k % 4) * 0.035, 3), shardM);
    m.visible = false; m.name = 'winShard' + k;
    root.add(m);
    shards.push({ m, v: new THREE.Vector3(), spin: new THREE.Vector3(), t: 0 });
  }
  const win = { x: WIN.x + ORIGIN.x, y0: winY - 0.8, y1: winY + 0.8, z: -11 + ORIGIN.z, broken: false };
  function breakWindow() {
    if (win.broken) return;
    win.broken = true;
    winGlass.visible = false; winHole.visible = true;
    shards.forEach((s, k) => {
      s.m.position.copy(O(WIN.x + (k % 6 - 2.5) * 0.2, winY + (Math.floor(k / 6) - 1) * 0.5, -10.85));
      s.v.set((k % 6 - 2.5) * 0.9, 1 + (k % 3), 2.5 + (k % 5) * 0.6);
      s.spin.set(3 + k % 4, 2 + k % 3, 4 - k % 5);
      s.t = 2.2; s.m.visible = true;
    });
  }
  updaters.push((dt) => {
    for (const s of shards) {
      if (s.t <= 0) continue;
      s.t -= dt;
      s.v.y -= 18 * dt;
      s.m.position.addScaledVector(s.v, dt);
      if (s.m.position.y < 0.02) { s.m.position.y = 0.02; s.v.set(0, 0, 0); s.spin.set(0, 0, 0); }
      s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt; s.m.rotation.z += s.spin.z * dt;
      if (s.t <= 0) s.m.visible = false;
    }
  });
  facade('x', -15, -11, 1, 1, 3);
  facade('x', 15, -11, 1, -1, 3);
  facade('z', 1, -21, -15, 1, 3, (s, f) => f === 0, []);
  facade('z', 1, 15, 21, 1, 3, (s, f) => f === 0, []);
  // klimatyzatory i maszynownia windy na dachu
  const acM = C(0xb8b8c4);
  for (const x of [-16, -6, 6, 16]) B.box(x - 0.6, 16.2, -15, x + 0.6, 16.9, -13.8, acM, { collide: false });
  B.box(-2.5, 16.2, -16, 2.5, 18.2, -13, stoneM, { tile: 2, collide: false });
  // recepcja z daszkiem i wielkim szyldem
  B.box(-3, 0, -11, 3, 3.2, -9.5, stoneM, { tile: 2 });
  B.box(-3.4, 3.2, -11.2, 3.4, 3.45, -8.4, roofM, { collide: false });
  B.box(-3.4, 3.15, -8.45, 3.4, 3.5, -8.35, navy, { collide: false });
  const pink = glow(0xff5ab4), cyan = glow(0x5af0ff), bulbM = glow(0xfff0c0), white = C(0xf4f4f4);
  B.box(-3.4, 3.1, -8.4, 3.4, 3.15, -8.3, pink, { collide: false });
  plane(doorGlass, 2.4, 2.4, 0, 1.2, -9.47, 0);
  for (const x of [-2.2, 2.2]) plane(new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), 1.2, 1.3, x, 1.55, -9.47, 0);   // okna lobby
  for (const x of [-3.2, 3.2]) B.box(x - 0.12, 0, -8.55, x + 0.12, 3.2, -8.31, creamM);   // kolumny
  for (const x of [-2.4, 2.4]) B.box(x - 0.1, 3.45, -9.6, x + 0.1, 5.2, -9.4, C(0x555566), { collide: false });
  const signM = new THREE.MeshBasicMaterial({ map: signTex(), transparent: true, alphaTest: 0.05, side: THREE.DoubleSide, fog: false });
  B.decal(0, 6.4, -9.5, 0, 9, 4.5, signM);
  const neonLight = new THREE.PointLight(0xff4aa8, 30, 26, 1.1);
  neonLight.position.copy(O(0, 5.5, -7.5));
  neonLight.name = 'neonLight'; signM.name = 'neonSign';
  root.add(neonLight);
  updaters.push((dt, t) => {   // neon lekko mruga
    const f = Math.sin(t * 23) > 0.97 ? 0.6 : 1;
    neonLight.intensity = 30 * f;
    signM.color.setScalar(f);
  });
  // automat z napojami i ławka przy recepcji
  // (strona motelu: automat z przekąskami robi vending.js — tu tylko ławka)
  const bench = piece(-4.2, -10.6);
  bench.put(Box(1.4, 0.06, 0.45), C(0x8a5a3a), 0, 0.45, 0);
  bench.put(Box(1.4, 0.4, 0.06), C(0x8a5a3a), 0, 0.75, -0.2);
  for (const sx of [-0.6, 0.6]) bench.put(Box(0.06, 0.45, 0.4), C(0x333340), sx, 0.22, 0);

  // ---------------- niski murek z donicami (granica) i furtka ----------------
  const wallSeg = (x0, z0, x1, z1) => {
    B.box(x0, 0, z0, x1, 0.8, z1, stoneM, { tile: 2, collide: false });
    B.box(x0 - 0.05, 0.8, z0 - 0.05, x1 + 0.05, 0.92, z1 + 0.05, creamM, { collide: false });
    B.solid(x0, -1, z0, x1, 6, z1);   // niewidzialna ściana — za murek się nie wychodzi
  };
  wallSeg(YARD.x0 - 0.4, 1, YARD.x0, YARD.z1 + 0.4);
  wallSeg(YARD.x1, 1, YARD.x1 + 0.4, YARD.z1 + 0.4);
  wallSeg(YARD.x0, YARD.z1, YARD.x1, YARD.z1 + 0.4);   // (prośba #70: bez furtki — do miasta wychodzi się przez lobby hotelu)
  // DRZWI RECEPCJI → lobby hotelu (sekcja lobby w city.js: portier, windy; dalej ulica) — prośba #70
  const doorIt = world.addInteract(ORIGIN.x, 0.5, -8.7 + ORIGIN.z, 1.4, '');
  doorIt.prompt = '[E] Wejdź do hotelu';
  // donice z krzewami wzdłuż murku (od środka) — scalone w jedną siatkę
  const planterM = C(0xece4d6);
  const shrubGeos = [];
  // krzak = kępa 5–7 nierównych kul (wierzchołki rozepchnięte szumem), ciemny dół, jasna góra, gdzieniegdzie kwiatki
  let bseed = 7;
  const brnd = () => (bseed = (bseed * 16807) % 2147483647) / 2147483647;
  const bhash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
  const col = new THREE.Color(), dark = new THREE.Color(0x163a20), light = new THREE.Color(0x4f9a48);
  const colored = (g, fn) => {
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i)); col.toArray(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    return g;
  };
  const bush = (x, z, s) => {
    const parts = 5 + Math.floor(brnd() * 3), tint = (brnd() - 0.5) * 0.12;
    for (let k = 0; k < parts; k++) {
      const a = brnd() * Math.PI * 2, d = k === 0 ? 0 : s * (0.3 + brnd() * 0.35);
      const r = s * (k === 0 ? 0.68 : 0.4 + brnd() * 0.22);
      const bx = Math.cos(a) * d, bz = Math.sin(a) * d, by = 0.4 + s * 0.5 + (k === 0 ? 0 : brnd() * s * 0.35);
      const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {   // ten sam szum dla wspólnych wierzchołków → bez szpar
        const f = 0.8 + bhash(p.getX(i), p.getY(i), p.getZ(i) + k) * 0.35;
        p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.85, p.getZ(i) * f);
      }
      g.translate(x + bx + ORIGIN.x, by, z + bz + ORIGIN.z);
      shrubGeos.push(colored(g, (vx, vy) => {
        col.copy(dark).lerp(light, THREE.MathUtils.clamp((vy - 0.4) / (s * 1.3), 0, 1));
        col.offsetHSL(tint, 0, (bhash(vx, vy, 1) - 0.5) * 0.06);
      }));
    }
    if (brnd() < 0.45) for (let k = 0; k < 4; k++) {   // kwiatki na wierzchu
      const a = brnd() * Math.PI * 2, d = s * brnd() * 0.5;
      const fc = [0xff7ac8, 0xffffff, 0xffe066][Math.floor(brnd() * 3)];
      const g = new THREE.IcosahedronGeometry(0.045, 0).translate(x + Math.cos(a) * d + ORIGIN.x, 0.4 + s * 1.05 + brnd() * 0.08, z + Math.sin(a) * d + ORIGIN.z);
      shrubGeos.push(colored(g, () => col.setHex(fc)));
    }
  };
  const shrubs = (x0, z0, x1, z1, size = 1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(len / (1.1 * size)));
    for (let i = 0; i <= n; i++) bush(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, (0.45 + ((i * 7) % 5) * 0.06) * size);
  };
  for (const [x0, z0, x1, z1] of [[YARD.x0, 4, YARD.x0 + 0.8, 9.2], [YARD.x1 - 0.8, 4, YARD.x1, 9.2], [YARD.x0 + 1, YARD.z1 - 0.8, -3, YARD.z1], [3, YARD.z1 - 0.8, YARD.x1 - 1, YARD.z1], [-2, YARD.z1 - 0.8, 2, YARD.z1]]) {
    B.box(x0, 0, z0, x1, 0.4, z1, planterM);
    if (x1 - x0 < 1) shrubs((x0 + x1) / 2, z0 + 0.4, (x0 + x1) / 2, z1 - 0.4, 0.8);
    else shrubs(x0 + 0.4, (z0 + z1) / 2, x1 - 0.4, (z0 + z1) / 2, 0.8);
  }

  // ---------------- palmy ----------------
  const trunkM = C(0x5a4a38), frondM = C(0x1e4a26, { side: THREE.DoubleSide }), cocoM = C(0x3a2a18);
  function palm(x, z, h, lean) {
    const pm = object('motel_palma');   // prośba #74: palma z Blendera (wys. modelu 8 m; pochylenie modelu ~ (0,25, 0,15))
    if (pm) {
      pm.scale.setScalar(h / 8);
      pm.rotation.y = Math.atan2(lean[0], lean[1] || 0.001) - Math.atan2(0.25, 0.15);
      pm.position.copy(O(x, 0, z)); root.add(pm);
      // korona: liście (w modelu wpieczone na stałe) przepinane na przeguby w koronie → kołyszą się na wietrze;
      // między nimi druga, ciemniejsza i niżej opuszczona warstwa liści (gęstsza korona, widać ją też od spodu)
      const CROWN = new THREE.Vector3(0.7, 7.8, 0.3), up = new THREE.Vector3(0, 1, 0);
      const leaves = pm.children.filter(c => c.name.startsWith('lisc'));
      const sway = [];
      for (const leaf of leaves) {
        leaf.material = leaf.material.clone(); leaf.material.side = THREE.DoubleSide;
        leaf.geometry.computeBoundingBox();
        const dir = leaf.geometry.boundingBox.getCenter(new THREE.Vector3()).sub(CROWN).setY(0).normalize();
        const axis = new THREE.Vector3().crossVectors(up, dir).normalize();   // oś zginania liścia (w poprzek)
        const mk = (mesh, droop, yaw) => {
          const piv = new THREE.Group(); piv.position.copy(CROWN);
          mesh.position.copy(CROWN).negate();
          piv.rotation.y = yaw; piv.rotateOnWorldAxis(axis, droop);
          piv.add(mesh); pm.add(piv);
          return { piv, axis, base: piv.quaternion.clone(), phase: Math.random() * 6.28, amp: 0.03 + Math.random() * 0.03 };
        };
        pm.remove(leaf);
        sway.push(mk(leaf, 0, 0));
        const dark = leaf.clone(); dark.material = leaf.material.clone(); dark.material.color.multiplyScalar(0.72); if (dark.material.emissive) dark.material.emissive.multiplyScalar(0.72);
        dark.scale.setScalar(0.88);
        sway.push(mk(dark, 0.32, Math.PI / leaves.length));
      }
      const q = new THREE.Quaternion(), windPhase = x * 0.37 + z * 0.23;
      updaters.push((dt, t) => {
        const gust = Math.sin(t * 0.7 + windPhase) * 0.5 + 0.5;   // porywy: raz mocniej, raz słabiej
        for (const sw of sway) {
          const a = Math.sin(t * 1.4 + sw.phase) * sw.amp * (0.6 + gust) + Math.sin(t * 3.1 + sw.phase * 2.0) * 0.012;
          sw.piv.quaternion.copy(sw.base).premultiply(q.setFromAxisAngle(sw.axis, a));
        }
      });
      return;
    }
    const pts = [];
    for (let i = 0; i <= 6; i++) { const k = i / 6; pts.push(new THREE.Vector3(x + lean[0] * k * k * h * 0.25, k * h, z + lean[1] * k * k * h * 0.25)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.17, 6), trunkM);
    trunk.position.set(ORIGIN.x, 0, ORIGIN.z);
    root.add(trunk);
    const topP = pts[6];
    for (let i = 0; i < 9; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(topP.x + ORIGIN.x, topP.y, topP.z + ORIGIN.z);
      pivot.rotation.y = i * (Math.PI * 2 / 9) + x;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.6, 4, 1), frondM);
      leaf.scale.z = 0.15;
      leaf.rotation.x = Math.PI / 2;
      leaf.position.z = 1.3;
      const tilt = new THREE.Group();
      tilt.rotation.x = 0.35 + (i % 3) * 0.15;   // opadające liście
      tilt.add(leaf);
      pivot.add(tilt);
      root.add(pivot);
    }
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), cocoM);
      c.position.set(topP.x + ORIGIN.x + Math.cos(i * 2) * 0.2, topP.y - 0.2, topP.z + ORIGIN.z + Math.sin(i * 2) * 0.2);
      root.add(c);
    }
  }
  for (const [x, z, h, lx, lz] of [
    // w donicach na podwórku (jak przy basenie hotelu)
    [-14.4, 5, 8, 0.3, 0.2], [-14.4, 8.6, 9, 0.2, 0.3], [14.4, 5.5, 8.5, -0.3, 0.2], [14.4, 8.8, 9.5, -0.2, 0.3], [-9, 9.6, 8, 0, 0.3], [9, 9.6, 8.5, 0.2, 0.3],
    // promenada i plaża
    [-22, 12.5, 8, -0.3, 0.4], [22, 12.5, 8.5, 0.3, 0.3], [-30, 18, 9, 0.4, 0.4], [-18, 20, 10, -0.2, 0.5], [-6, 17, 8.5, 0.3, 0.4],
    [6, 19, 9.5, 0.2, 0.5], [18, 17, 8, -0.3, 0.3], [30, 20, 9, 0.2, 0.4],
    // po bokach hotelu
    [-25, -6, 9, -0.2, 0], [25, -4, 10, 0.3, 0], [-26, 4, 8, 0, 0.3], [26, 6, 8.5, 0.2, -0.2],
  ]) palm(x, z, h, [lx, lz]);

  // ---------------- leżaki, parasole, stolik z e-papierosami, girlandy ----------------
  // miejsca, na których postać może usiąść / się położyć (main.js robi z nich interakcje): pos, facing, exit, kind
  const seats = [];
  const seatAt = (g, kind, lx, ly, lz, ex, ez, faceX, faceZ) => {
    g.updateMatrixWorld(true);
    const pos = new THREE.Vector3(lx, ly, lz).applyMatrix4(g.matrixWorld);
    const exit = new THREE.Vector3(ex, 0, ez).applyMatrix4(g.matrixWorld);
    const dir = new THREE.Vector3(faceX, 0, faceZ).transformDirection(g.matrixWorld);
    seats.push({ kind, pos, exit, facing: Math.atan2(dir.x, dir.z) });
  };
  const towelM = [C(0x5ac8f0), C(0xffe06a), C(0xff8ac8), C(0x8ae8a8)];
  const loungerM = C(0x3ab8b0);   // turkusowe leżaki jak przy hotelu z SADX
  // kolizja leżaka dopasowana do kształtu (dawniej kwadrat 1,2 m — końce i oparcie dało się przenikać): siedzisko na całej
  // długości i oparcie schodkami; prostokąty w układzie leżaka obracane razem z nim (pudełka świata są osiowe → obrys po obrocie)
  const loungerSolids = (g) => {
    g.updateMatrixWorld(true);
    for (const [x0, z0, x1, z1, h] of [[-0.33, -0.42, 0.33, 0.92, 0.42], [-0.33, -0.66, 0.33, -0.42, 0.7], [-0.33, -0.92, 0.33, -0.66, 1.0]]) {
      const v = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([a, b]) => new THREE.Vector3(a, 0, b).applyMatrix4(g.matrixWorld));
      world.addBox(Math.min(...v.map(q => q.x)), 0, Math.min(...v.map(q => q.z)), Math.max(...v.map(q => q.x)), h, Math.max(...v.map(q => q.z)));
    }
  };
  [[-8.5, -3, 0.2], [-8.5, -0.5, 0.2], [9.2, 5.5, -0.3], [9.2, 7.6, -0.3], [-7.4, -7.4, -Math.PI / 2], [-5.9, -7.4, -Math.PI / 2], [6.2, -7.4, -Math.PI / 2], [7.7, -7.4, -Math.PI / 2]].forEach(([x, z, r], i) => {
    const g = piece(x, z, r + Math.PI / 2);
    seatAt(g, 'lie', 0, 0.45, 0.15, 0.75, 0.1, 0, 1);   // leży na plecach, głowa na oparciu (−z), wstaje na bok
    const lz = object('motel_lezak');   // prośba #74: leżak z Blendera
    if (lz) { g.add(lz); loungerSolids(g); return; }
    g.put(Box(0.66, 0.05, 1.4), white, 0, 0.28, 0.2);
    for (const sx of [-0.28, 0.28]) for (const sz of [-0.4, 0.8]) g.put(Box(0.05, 0.28, 0.05), white, sx, 0.14, sz);
    g.put(Box(0.6, 0.07, 1.3), loungerM, 0, 0.34, 0.2);
    g.put(Box(0.66, 0.05, 0.85), white, 0, 0.55, -0.72, [-0.9, 0, 0]);
    g.put(Box(0.6, 0.07, 0.8), loungerM, 0, 0.58, -0.68, [-0.9, 0, 0]);
    if (i % 3 === 0) g.put(Box(0.5, 0.03, 0.55), towelM[i % 4], 0.02, 0.39, 0.4);
    loungerSolids(g);
  });
  // czerwone parasole z białymi stolikami i krzesełkami
  const umbrellaM = C(0xffffff, { map: stripeTex('#d8283a', '#f4f4f4'), side: THREE.DoubleSide });
  for (const [x, z] of [[-10.5, -6.8], [10.6, -7.9], [10.4, -2.5], [-5.8, 8.2], [10.6, 1.8]]) {
    const g = piece(x, z, 0.4);
    for (const s of [-1, 1]) seatAt(g, 'sit', s * 0.85, 0, 0, s * 1.45, 0, -s, 0);   // krzesełka po obu stronach stolika, przodem do stolika
    const um = object('motel_parasol');   // prośba #74: parasol ze stolikiem i krzesłami z Blendera
    if (um) g.add(um);
    else {
      g.put(Cyl(0.035, 0.035, 2.5), white, 0, 1.25, 0);
      g.put(new THREE.ConeGeometry(1.4, 0.45, 8, 1, true), umbrellaM, 0, 2.35, 0);
      g.put(Cyl(0.5, 0.5, 0.05, 14), white, 0, 0.72, 0);
      g.put(Cyl(0.05, 0.08, 0.72), white, 0, 0.36, 0);
      for (const s of [-1, 1]) {
        g.put(Box(0.45, 0.05, 0.45), white, s * 0.85, 0.45, 0);
        g.put(Box(0.05, 0.5, 0.45), white, s * 1.08, 0.7, 0);
        for (const lz of [-0.18, 0.18]) g.put(Box(0.04, 0.45, 0.04), white, s * 0.85, 0.22, lz);
      }
    }
    B.solid(x - 0.55, 0, z - 0.55, x + 0.55, 0.75, z + 0.55);
    // prośba #70: na parasol da się wskoczyć i odbijać się jak od łóżka (trampolina, coraz wyżej)
    world.addBox(x - 1.15 + ORIGIN.x, 2.2, z - 1.15 + ORIGIN.z, x + 1.15 + ORIGIN.x, 2.55, z + 1.15 + ORIGIN.z).bouncy = 22;
  }
  // koło ratunkowe na słupku
  const buoy = piece(-7.2, -3.6);
  buoy.put(Cyl(0.05, 0.05, 1.6), white, 0, 0.8, 0);
  buoy.put(new THREE.TorusGeometry(0.3, 0.09, 6, 12), C(0xffffff, { map: stripeTex('#e83a3a', '#ffffff') }), 0, 1.2, 0.08);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 14), white);
  table.position.copy(O(-7.5, 0.72, 5.5)); root.add(table);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.72, 8), white);
  leg.position.copy(O(-7.5, 0.36, 5.5)); root.add(leg);
  B.solid(-7.95, 0, 5.05, -7.05, 0.75, 5.95);
  const shelfVapes = VAPE_COLORS.map(([, glow, body], i) => {
    const v = makeVape(glow, body);
    v.scale.setScalar(1.3);
    v.position.copy(O(-7.75 + (i % 3) * 0.25, 0.745, 5.4 + Math.floor(i / 3) * 0.2));
    v.rotation.y = 0.3;
    v.userData.glow.name = 'shelfGlow' + i;
    root.add(v);
    return v;
  });
  const vapeLight = new THREE.PointLight(0x80f0ff, 3, 3, 1.5);
  vapeLight.position.copy(O(-7.5, 1.1, 5.5)); root.add(vapeLight);
  const vapeIt = world.addInteract(-7.5 + ORIGIN.x, 0.5, 5.5 + ORIGIN.z, 1.4, '');
  vapeIt.prompt = '[E] Weź e-papieros eGo AIO';
  // wysokie słupy i girlandy żarówek nad basenem
  const poles = [[-12.5, -5], [12.5, -5], [-12.5, 9], [12.5, 9]];
  for (const [x, z] of poles) {
    B.box(x - 0.07, 0, z - 0.07, x + 0.07, 3.7, z + 0.07, C(0x333340), { collide: false });
    addGeo(bulbM, new THREE.SphereGeometry(0.13, 8, 6).translate(x + ORIGIN.x, 3.78, z + ORIGIN.z));
  }
  const bulbMs = [glow(0xfff0c0), glow(0xff8ad0), glow(0x8af0ff)], wireM = C(0x22222a);
  const garland = ([ax, az], [bx, bz], sag) => {
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = 3.6 - sag * 4 * t * (1 - t);
      pts.push(new THREE.Vector3(x + ORIGIN.x, y, z + ORIGIN.z));
      if (i > 0 && i < 28) addGeo(bulbMs[i % 3], new THREE.SphereGeometry(0.06, 6, 4).translate(x + ORIGIN.x, y - 0.07, z + ORIGIN.z));
    }
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.012, 3), wireM));
  };
  garland(poles[0], poles[3], 1.1);
  garland(poles[1], poles[2], 1.1);
  for (const [x, z] of [[-6, 6], [6, -5]]) {
    const l = new THREE.PointLight(0xffd8c0, 8, 12, 1.3);
    l.position.copy(O(x, 2.5, z)); root.add(l);
  }

  // ---------------- anime dziewczyny vapujące z eGo AIO ----------------
  const girls = [];
  for (const [x, y, z, rot, c] of [[0.6, POOL_FLOOR, 0.2, Math.PI, 1], [-3.5, 0, -5.2, 0.2, 0], [8.8, 0, 0.5, -Math.PI / 2, 4], [-8.4, 0, 3.4, Math.PI / 2 + 0.3, 5]]) {
    const girl = createAnimeGirl(smoke, VAPE_COLORS[c][1], girls.length);
    girl.root.position.copy(O(x, y, z));
    girl.root.rotation.y = rot;
    root.add(girl.root);
    girl.solid = B.solid(x - 0.25, y, z - 0.25, x + 0.25, y + 1.7, z + 0.25);
    const it = girl.it = world.addInteract(x + ORIGIN.x, y + 0.5, z + ORIGIN.z, 1.5, '');
    it.prompt = '[E] Pogadaj';
    it.action = () => showMessage(GIRL_LINES[Math.floor(Math.random() * GIRL_LINES.length)]);
    girls.push(girl);
  }
  updaters.push((dt, t, pp) => girls.forEach(g => { if (!g.dead) g.update(dt, t, pp); }));

  // płaczka „lats lats” skulona w kącie podwórka (róg hotelu i zachodniego skrzydła), twarzą do basenu
  const lady = createCryingLady();
  lady.root.position.copy(O(-14.3, 0, -10.3));
  lady.root.rotation.y = Math.PI / 4;
  root.add(lady.root);
  B.solid(-14.8, 0, -10.8, -13.8, 1.3, -9.8);
  const ladyIt = world.addInteract(-14.3 + ORIGIN.x, 0.5, -10.3 + ORIGIN.z, 1.8, '');
  ladyIt.prompt = '[E] Pociesz';
  updaters.push((dt, t) => lady.update(dt, t));   // (pocieszanie: main.js — po 10 razach Lats zabiera cię do kina)
  updaters.push((dt, t) => shelfVapes.forEach((v, i) => v.userData.glow.color.setHex(Math.sin(t * 2 + i) > 0.95 ? 0xffffff : VAPE_COLORS[i][1])));

  // ---------------- tło: promenada, plaża, morze, sąsiedzi, miasteczko i wzgórza ----------------
  // (tylko do patrzenia — za murek się nie wychodzi; furtka prowadzi do miasta)
  B.flat(-60, YARD.z1 + 0.4, 60, 14, 0.002, deckM, 2);                                    // promenada z tej samej szachownicy
  B.box(-60, 0, 14, 60, 0.5, 14.4, stoneM, { tile: 2, collide: false });                // murek nad plażą
  B.box(-60, 0.5, 13.95, 60, 0.6, 14.45, creamM, { collide: false });
  for (let x = -56; x <= 56; x += 8) {   // latarnie z mlecznymi kulami
    B.box(x - 0.07, 0, 13.6, x + 0.07, 3.4, 13.74, C(0x2a3a3a), { collide: false });
    addGeo(bulbM, new THREE.SphereGeometry(0.22, 8, 6).translate(x + ORIGIN.x, 3.55, 13.67 + ORIGIN.z));
  }
  B.flat(-200, 14.4, 200, 34, -0.3, C(0x6a5a48));                                       // plaża
  B.flat(-220, 30, 220, 230, -0.28, C(0x0e2a4a, { emissive: 0x061026 }));                // morze
  B.flat(-200, 30.2, 200, 30.9, -0.27, new THREE.MeshBasicMaterial({ color: 0xc8e0ff, transparent: true, opacity: 0.35, depthWrite: false }));
  B.flat(-200, 32.5, 200, 32.9, -0.27, new THREE.MeshBasicMaterial({ color: 0xc8e0ff, transparent: true, opacity: 0.18, depthWrite: false }));
  B.flat(-7, 34, 7, 175, -0.265, new THREE.MeshBasicMaterial({ map: glitterTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 14);
  // bar przy promenadzie (zachód): duże okna, cyjanowy neon, okrągły szyld na słupie bez napisów
  B.box(-44, 0, -12, -29, 4.2, 4, C(0xd8e0e8), { collide: false });
  B.box(-44.3, 4.2, -12.3, -28.7, 4.6, 4.3, C(0x2a3a5a), { collide: false });
  B.box(-28.75, 4.25, -12.3, -28.65, 4.45, 4.3, cyan, { collide: false });
  B.box(-28.98, 1.0, -10, -28.94, 2.8, 2, glow(0xfff0c0), { collide: false });
  for (let z = -9.6; z < 2; z += 1.6) B.box(-28.97, 1.0, z - 0.04, -28.9, 2.8, z + 0.04, C(0xc8c8d0), { collide: false });
  const pole = piece(-27, 8);
  pole.put(Cyl(0.15, 0.18, 8), C(0x555566), 0, 4, 0);
  pole.put(Cyl(1.8, 1.8, 0.3, 18), pink, 0, 9, 0, [0, 0, Math.PI / 2]);
  pole.put(new THREE.TorusGeometry(1.95, 0.12, 6, 20), cyan, 0, 9, 0, [0, Math.PI / 2, 0]);
  // blok mieszkalny (wschód)
  const nbT = nbWinTex();
  const nbM = C(0xffffff, { map: nbT, emissive: 0xffffff, emissiveMap: nbT, emissiveIntensity: 0.55 });
  B.box(28, 0, -18, 42, 9, 4, nbM, { tile: 4, collide: false });
  B.box(27.7, 9, -18.3, 42.3, 9.6, 4.3, C(0x4a4458), { collide: false });
  B.box(46, 0, -6, 54, 6, 4, nbM, { tile: 4, collide: false });
  // miasteczko za hotelem (światła w oknach) i ciemne wzgórza na horyzoncie
  const r = seeded(19);
  for (let x = -90; x <= 90; x += 9 + r() * 6) {
    const z = -55 - r() * 25, w = 5 + r() * 5, d = 5 + r() * 4, h = 6 + r() * 14;
    B.box(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, nbM, { tile: 4, collide: false });
  }
  const hillM = C(0x141a2e, { flatShading: true });
  for (const [x, z, rr, h] of [[-110, -120, 45, 30], [-50, -135, 50, 40], [20, -125, 40, 28], [80, -130, 55, 36], [140, -100, 40, 24], [-150, -80, 40, 22]]) {
    piece(x, z).put(new THREE.ConeGeometry(rr, h, 7, 1), hillM, 0, h / 2 - 1, 0);
  }
  // wieża z czerwonym światłem na wzgórzu
  const tower = piece(-50, -128);
  tower.put(Cyl(0.3, 0.6, 22, 4), C(0x2a2a3a), 0, 50, 0);
  tower.put(new THREE.SphereGeometry(0.6, 6, 4), glow(0xff2a2a), 0, 61.5, 0);
  root.add(new THREE.Mesh(mergeGeometries(shrubGeos), C(0xffffff, { flatShading: true, vertexColors: true })));
  for (const [mat, geos] of merged) root.add(new THREE.Mesh(mergeGeometries(geos), mat));

  // ---------------- strefy z nazwami ----------------
  world.addRoom('Basen', POOL[0] + ORIGIN.x, -2, POOL[1] + ORIGIN.z, POOL[2] + ORIGIN.x, -0.2, POOL[3] + ORIGIN.z);
  world.addRoom('Magic Beach Motel', YARD.x0 + ORIGIN.x, -2, YARD.z0 + ORIGIN.z, YARD.x1 + ORIGIN.x, 20, YARD.z1 + ORIGIN.z);

  // ---------------- miasto (worlds/city.js): osobna mapa w tym samym świecie (noc, niebo), wejście furtką ----------------
  const city = buildRoom207(root, world, ORIGIN);
  const cinema = buildCinema(root, world, ORIGIN);
  const winter = buildWinter(root, world, ORIGIN);
  updaters.push((dt, t, pp) => winter.update(dt, t, pp));
  seats.push(...cinema.seats);
  // Lats w kinie: siedzi w pierwszym rzędzie (fotel 6), obok fotela, na który sadza pocieszyciela (fotel 5)
  const latsSeat = cinema.seats[5], latsSpot = cinema.seats[6];
  seats.splice(seats.indexOf(latsSpot), 1);   // jego fotel zajęty
  const cinemaLady = createCryingLady();
  cinemaLady.root.position.copy(latsSpot.pos).add(new THREE.Vector3(0, 0.3, 0.1));
  cinemaLady.root.rotation.y = latsSpot.facing;
  root.add(cinemaLady.root);
  updaters.push((dt, t) => cinemaLady.update(dt, t));
  updaters.push((dt, t) => city.update(dt, t));

  return {
    root,   // cały świat (main.js ukrywa światy, w których nie ma postaci)
    city,
    girls,  // postacie (nóż demona: kills.js)
    sky,    // kopuła nieba — main.js przesuwa ją za kamerą (miasto jest większe niż kopuła)
    // czy postać jest na podwórku motelu (tam gra muzyka)
    lady, ladyIt, latsSeat, cinemaLady,
    inMotelArea(p) { return p.z - ORIGIN.z < YARD.z1 + 0.3 && !cinema.inside(p) && !winter.inside(p); },
    cinema, winter,
    spawn: O(0, 0, 6.2),   // (strona motelu: dalej od murka, żeby kamera nie wchodziła w głowę) południowa strona basenu, przy murku od plaży; wejście do hotelu (recepcja) po drugiej stronie
    spawnFacing: Math.PI,
    env: { background: 0x101a40, fog: 0x3a2a60, fogNear: 40, fogFar: 180, sky: 0x8a90ff, ground: 0x402040, hemi: 1.1 },
    drainIt,
    seats,
    doorIt,                     // drzwi recepcji → sala kinowa
    doorSpot: O(0, 0, -7.6),    // tu wychodzisz z lobby na basen
    win, breakWindow,           // okno pokoju 207 (prośba #70): granice wskoku i rozbicie szyby
    drainCenter: O(0, POOL_FLOOR, 1),
    vapeIt,
    update(dt, t, playerPos) { for (const u of updaters) u(dt, t, playerPos); },
    inWater(p) { return p.y < WATER && inPool(p.x - ORIGIN.x, p.z - ORIGIN.z); },
  };
}
