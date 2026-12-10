// Proceduralne tekstury w niskiej rozdzielczości (styl Mario 64 DS: mało pikseli, NearestFilter).
import * as THREE from 'three';

const cache = new Map();

export function canvasTexture(key, w, h, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

export function imageTexture(url) {
  if (cache.has(url)) return cache.get(url);
  const t = new THREE.TextureLoader().load(url);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(url, t);
  return t;
}

// deterministyczny "losowy" szum, żeby tekstury wyglądały tak samo przy każdym uruchomieniu
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function shade(hex, f) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return '#' + c.getHexString();
}

export function noiseTex(key, base, amount = 0.08, size = 16) {
  return canvasTexture(key, size, size, (g, w, h) => {
    const r = rng(key.length * 97 + 13);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      g.fillStyle = shade(base, 1 - amount + r() * amount * 2);
      g.fillRect(x, y, 1, 1);
    }
  });
}

export function wallpaperTex(key, base, accent, kind = 'stripes') {
  return canvasTexture(key, 16, 16, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.fillStyle = accent;
    if (kind === 'stripes') { g.fillRect(0, 0, 3, h); g.fillRect(8, 0, 1, h); }
    else if (kind === 'dots') { g.fillRect(3, 3, 2, 2); g.fillRect(11, 11, 2, 2); }
    else if (kind === 'diamonds') { for (let i = 0; i < 4; i++) { g.fillRect(8 - i, 4 + i, i * 2 + 1, 1); g.fillRect(8 - i, 11 - i, i * 2 + 1, 1); } }
  });
}

export function planksTex(key, base) {
  return canvasTexture(key, 32, 32, (g, w, h) => {
    const r = rng(7);
    for (let row = 0; row < 4; row++) {
      g.fillStyle = shade(base, 0.9 + r() * 0.2);
      g.fillRect(0, row * 8, w, 8);
      g.fillStyle = shade(base, 0.6);
      g.fillRect(0, row * 8, w, 1);
      const off = (row * 13) % 32;
      g.fillRect(off, row * 8, 1, 8);
      g.fillStyle = shade(base, 0.8);
      g.fillRect((off + 9) % 32, row * 8 + 4, 5, 1);
    }
  });
}

export function checkerTex(key, a, b, n = 2) {
  return canvasTexture(key, 16, 16, (g, w, h) => {
    const s = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? a : b;
      g.fillRect(x * s, y * s, s, s);
    }
    g.fillStyle = 'rgba(0,0,0,.15)';
    for (let i = 0; i <= n; i++) { g.fillRect(i * s, 0, 1, h); g.fillRect(0, i * s, w, 1); }
  });
}

// brązowy dywan z czarnymi "zawijasami" — dokładnie jak na rysunku pokoju
export function rugTex() {
  return canvasTexture('rug', 128, 96, (g, w, h) => {
    g.fillStyle = '#7f3f00'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#000'; g.lineWidth = 1.5;
    const r = rng(42);
    for (let i = 0; i < 22; i++) {
      const x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 3, y - 4, x + 6, y);
      g.quadraticCurveTo(x + 9, y + 3, x + 12, y - 1);
      g.stroke();
    }
    g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2);
  });
}

export function skyTex() {
  return canvasTexture('sky', 8, 32, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#4aa8ff'); gr.addColorStop(0.7, '#bfe6ff'); gr.addColorStop(0.72, '#5cbf4a'); gr.addColorStop(1, '#3d8f30');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

// obraz z żaglówką (salon, klimat domu Simpsonów)
export function boatPaintingTex() {
  return canvasTexture('boat', 48, 32, (g, w, h) => {
    g.fillStyle = '#8fd3ff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a6fcf'; g.fillRect(0, 20, w, 12);
    g.fillStyle = '#fff'; g.fillRect(14, 22, 20, 1);
    g.fillStyle = '#8b4a1c'; g.fillRect(16, 18, 18, 4);
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(25, 4); g.lineTo(25, 17); g.lineTo(34, 17); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(24, 6); g.lineTo(24, 17); g.lineTo(17, 17); g.closePath(); g.fill();
    g.fillStyle = '#ffe14a'; g.fillRect(40, 4, 5, 5);
  });
}

// kartka z bazgrołami (białe kartki na dywanie)
export function paperTex() {
  return canvasTexture('paper', 16, 20, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#000'; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h);
  });
}

// Ekran komputera w pokoju: pulpit Vista — tapeta użytkownika (assets/tapeta.webp) + czarny szklany pasek z orbem Start
export function monitorTex() {
  const drawTaskbar = (g, w, h) => {
    const tb = g.createLinearGradient(0, h - 9, 0, h);
    tb.addColorStop(0, 'rgba(70,80,95,.95)'); tb.addColorStop(1, 'rgba(10,12,18,.98)');
    g.fillStyle = tb; g.fillRect(0, h - 9, w, 9);
    const orb = g.createRadialGradient(6, h - 5, 0, 6, h - 5, 5);
    orb.addColorStop(0, '#9fe0ff'); orb.addColorStop(0.5, '#2a7ad8'); orb.addColorStop(1, '#0a2a5a');
    g.fillStyle = orb; g.beginPath(); g.arc(6, h - 4.5, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#dfe8f4'; g.font = '6px sans-serif'; g.textBaseline = 'middle'; g.fillText('12:00', w - 20, h - 4.5);
  };
  const tex = canvasTexture('monitor', 128, 84, (g, w, h) => {
    g.fillStyle = '#1a2a5a'; g.fillRect(0, 0, w, h);
    drawTaskbar(g, w, h);
  });
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  if (!tex.userData.wallpaper) {
    tex.userData.wallpaper = true;
    const img = new Image();
    img.onload = () => {
      const c = tex.image, g = c.getContext('2d'), w = c.width, h = c.height;
      const s = Math.max(w / img.width, h / img.height);   // „wypełnij” jak tapeta
      g.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
      drawTaskbar(g, w, h);
      tex.needsUpdate = true;
    };
    img.src = 'assets/tapeta.webp';
  }
  return tex;
}

// Kłąb dymu (sprite) — miękkie koło w niskiej rozdzielczości
export function smokeTex() {
  return canvasTexture('smoke', 32, 32, (g, w, h) => {
    const gr = g.createRadialGradient(16, 16, 2, 16, 16, 15);
    gr.addColorStop(0, 'rgba(235,235,240,0.95)');
    gr.addColorStop(0.6, 'rgba(210,210,220,0.55)');
    gr.addColorStop(1, 'rgba(200,200,210,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
