// Przekąski z automatu (vending.js): typowy asortyment — chipsy, chrupki, batony, ciastka, guma, puszki, woda.
// Każdy rodzaj ma własny model 3D (bez prawdziwych marek — zmyślone etykiety), ikonkę do ekwipunku i własną
// animację jedzenia / picia (SnackEater): otwieranie, gryzy z okruszkami, łyki z bąbelkami, zgniecenie puszki,
// balon z gumy; po wszystkim opakowanie leci na ziemię i po chwili znika.
import * as THREE from 'three';

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const STEEL = lam(0xc8ccd4), DARK = lam(0x1a1a22), CHOC = lam(0x4a2410), WAFER = lam(0xe8c070), COOKIE = lam(0xb8783a), CHIP = lam(0xf4d070), STICK = lam(0xe8b860), WATER = lam(0x8ad0ff, { transparent: true, opacity: 0.55 });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// opakowanie: jaskrawy kolor, pasek, owalna „plakietka” ze zmyśloną nazwą i obrazek produktu
function wrapTex(d) {
  return canvasTex(64, 96, (g, w, h) => {
    g.fillStyle = d.color; g.fillRect(0, 0, w, h);
    if (d.stripes) { g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 8; i++) g.fillRect(i * 16, 0, 8, h); }
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 8, w, 3); g.fillRect(0, h - 11, w, 3);
    const k = d.kind;
    if (k === 'can' || k === 'slim' || k === 'bottle') { g.fillStyle = d.accent; g.fillRect(0, 34, w, 26); g.fillStyle = d.color; g.beginPath(); g.arc(32, 47, 10, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(28, 44, 3, 0, Math.PI * 2); g.fill(); }
    else { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 38, 26, 15, -0.15, 0, Math.PI * 2); g.fill(); g.fillStyle = d.accent; g.beginPath(); g.ellipse(32, 38, 22, 11, -0.15, 0, Math.PI * 2); g.fill(); }
    // obrazek produktu na dole
    if (k === 'chips') { g.fillStyle = '#ffe680'; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(13 + i * 13, 74 + (i % 2) * 4, 7, 5, i * 0.7, 0, Math.PI * 2); g.fill(); } }
    else if (k === 'sticks') { g.fillStyle = '#e8b860'; for (let i = 0; i < 5; i++) g.fillRect(12 + i * 9, 62, 4, 26); }
    else if (k === 'bar' || k === 'wafer') { g.fillStyle = k === 'bar' ? '#4a2410' : '#e8c070'; g.fillRect(8, 68, 48, 14); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(8, 68, 48, 3); }
    else if (k === 'cookies') { g.fillStyle = '#b8783a'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(16 + i * 16, 74, 7, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#3a1a08'; for (let i = 0; i < 6; i++) g.fillRect(12 + i * 8, 70 + (i % 2) * 5, 2, 2); }
    else if (k === 'gum') { g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) g.fillRect(10 + i * 16, 66, 12, 20); }
    else if (k === 'dragees') { for (let i = 0; i < 5; i++) { g.fillStyle = ['#ff4040', '#40c040', '#4060ff', '#ffe040', '#ff80c0'][i]; g.beginPath(); g.arc(10 + i * 11, 76, 4, 0, Math.PI * 2); g.fill(); } }
    // nazwa (zmyślona)
    g.fillStyle = k === 'can' || k === 'slim' || k === 'bottle' ? '#fff' : '#111';
    g.font = `bold ${d.label.length > 6 ? 9 : 11}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (k === 'can' || k === 'slim' || k === 'bottle') { g.fillStyle = '#fff'; g.fillText(d.label, 32, 20); }
    else g.fillText(d.label, 32, 39);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);   // zgrzewy
  });
}
const wrapMat = (d) => { const tex = wrapTex(d); return new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 }); };

// ---------- modele (lokalnie: +y w górę, spód w (0,0,0), przód +z) ----------
function bag(d, w, h, dp) {
  const g = new THREE.Group(), m = wrapMat(d);
  const geo = new THREE.BoxGeometry(w, h, dp, 1, 3, 1), p = geo.attributes.position;   // poduszka: środek wybrzuszony
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (Math.abs(y) < h * 0.4) { p.setZ(i, p.getZ(i) * 1.5); p.setX(i, p.getX(i) * 1.05); } }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, m); body.position.y = h / 2; g.add(body);
  for (const s of [-1, 1]) {
    const crimp = new THREE.Mesh(new THREE.BoxGeometry(w + 0.006, 0.012, dp * 0.45), m);
    crimp.position.y = h / 2 + s * (h / 2 - 0.004);
    if (s === 1) { const piv = new THREE.Group(); piv.position.y = h; crimp.position.y = 0; piv.add(crimp); g.add(piv); g.userData.top = piv; } else g.add(crimp);
  }
  g.userData.size = [w, h, dp];
  return g;
}
function bar(d, w, h, dp) {
  const g = new THREE.Group();
  const inner = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, h * 0.92, dp * 0.8), d.kind === 'wafer' ? WAFER : CHOC);
  inner.position.y = h / 2; g.add(inner);
  if (d.kind === 'bar') for (let i = 0; i < 4; i++) { const seg = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h * 0.16, dp * 0.3), CHOC); seg.position.set(0, h * 0.13 + i * h * 0.22, dp * 0.45); inner.add(seg); seg.position.y -= h / 2; }
  const wrap = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), wrapMat(d)); wrap.position.y = h / 2; g.add(wrap);
  for (const s of [-1, 1]) { const crimp = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, 0.01, dp * 0.4), wrap.material); crimp.position.y = h / 2 + s * h / 2; wrap.add(crimp); crimp.position.y -= h / 2; }
  g.userData.wrap = wrap; g.userData.inner = inner; g.userData.size = [w, h, dp];
  return g;
}
function cookiePack(d, r, h) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), wrapMat(d)); body.position.y = h / 2; g.add(body);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.012, 14), STEEL); lid.position.y = h; g.add(lid);
  g.userData.top = lid; g.userData.size = [r * 2, h, r * 2];
  return g;
}
function gumBox(d, w, h, dp) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), wrapMat(d)); box.position.y = h / 2; g.add(box);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.22, dp * 1.02), box.material); const piv = new THREE.Group(); piv.position.set(0, h, -dp / 2); lid.position.set(0, -h * 0.11, dp / 2); piv.add(lid); g.add(piv);
  g.userData.top = piv; g.userData.size = [w, h, dp];
  return g;
}
function tube(d, r, h) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), wrapMat(d)); body.position.y = h / 2; g.add(body);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r * 1.08, 0.014, 10), lam(d.accent)); cap.position.y = h; g.add(cap);
  g.userData.top = cap; g.userData.size = [r * 2, h, r * 2];
  return g;
}
function can(d, r, h) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), wrapMat(d)); body.position.y = h / 2; g.add(body);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, 0.012, 14), STEEL); top.position.y = h; g.add(top);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, 0.01, 14), STEEL); bottom.position.y = 0.005; g.add(bottom);
  const tab = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.004, 0.022), STEEL); tab.position.set(0, h + 0.008, -0.004); g.add(tab);
  g.userData.tab = tab; g.userData.size = [r * 2, h, r * 2];
  return g;
}
function bottle(d, r, h) {
  const g = new THREE.Group();
  const clear = new THREE.MeshLambertMaterial({ color: 0xe8f8ff, transparent: true, opacity: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.95, h * 0.72, 12), clear); body.position.y = h * 0.36; g.add(body);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.85, h * 0.6, 12), WATER); water.position.y = h * 0.31; g.add(water);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r, h * 0.18, 12), clear); neck.position.y = h * 0.81; g.add(neck);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.28, 12, 1, true), wrapMat(d)); label.position.y = h * 0.4; g.add(label);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.46, r * 0.46, 0.022, 10), lam(d.accent)); cap.position.y = h * 0.9 + 0.011; g.add(cap);
  g.userData.top = cap; g.userData.water = water; g.userData.size = [r * 2, h, r * 2];
  return g;
}

// kubełek popcornu z kina: biało-czerwone pasy, rozszerza się ku górze, czubata górka kulek (userData.heap opada przy jedzeniu)
const POP_M = lam(0xfff2b8, { emissive: 0x3a2a08 }), POP_M2 = lam(0xffe070, { emissive: 0x3a2a08 });
function popGeo(r) {   // nieregularna kulka popcornu (rozdęta ikosfera)
  const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.75 + Math.random() * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}
const POP_GEOS = [popGeo(0.017), popGeo(0.02), popGeo(0.015)];
function bucket(d, r0, r1, h) {
  const g = new THREE.Group();
  const tex = canvasTex(64, 32, (c, w, hh) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : '#d0202a'; c.fillRect(i * 8, 0, 8, hh); } c.fillStyle = '#ffd23a'; c.fillRect(0, 12, w, 9); c.fillStyle = '#b01020'; c.font = 'bold 8px Arial'; c.textAlign = 'center'; c.fillText('POPCORN', 32, 19); });
  tex.wrapS = THREE.RepeatWrapping;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 16, 1, true), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 }));
  body.position.y = h / 2; g.add(body);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(r0, 16), lam(0xd0202a)); bottom.rotation.x = Math.PI / 2; bottom.position.y = 0.002; g.add(bottom);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r1, 0.004, 4, 20), lam(0xffffff)); rim.rotation.x = Math.PI / 2; rim.position.y = h; g.add(rim);
  const heap = new THREE.Group(); heap.position.y = h * 0.82; g.add(heap);
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r1 * 0.95;
    const m = new THREE.Mesh(POP_GEOS[i % 3], i % 5 ? POP_M : POP_M2);
    m.position.set(Math.cos(a) * rr, (1 - rr / r1) * 0.05 + Math.random() * 0.02, Math.sin(a) * rr);
    m.rotation.set(Math.random() * 6, Math.random() * 6, 0); heap.add(m);
  }
  g.userData.heap = heap; g.userData.size = [r1 * 2, h, r1 * 2];
  return g;
}
// garść kulek popcornu (do ręki przy jedzeniu)
function handful(n) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(POP_GEOS[i % 3], i % 4 ? POP_M : POP_M2); m.position.set((Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.02); g.add(m); }
  return g;
}

// ikonka 16×16 do paska ekwipunku
function icon(d) {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'), k = d.kind;
  g.fillStyle = '#000';
  if (k === 'can' || k === 'slim') { g.fillRect(4, 1, 8, 14); g.fillStyle = d.color; g.fillRect(5, 3, 6, 10); g.fillStyle = '#ccc'; g.fillRect(5, 2, 6, 1); g.fillRect(5, 13, 6, 1); g.fillStyle = d.accent; g.fillRect(5, 6, 6, 3); }
  else if (k === 'bottle') { g.fillRect(5, 0, 6, 16); g.fillStyle = d.accent; g.fillRect(6, 1, 4, 2); g.fillStyle = '#bfe8ff'; g.fillRect(6, 3, 4, 12); g.fillStyle = d.color; g.fillRect(6, 7, 4, 4); }
  else if (k === 'bar' || k === 'wafer') { g.fillRect(1, 5, 14, 6); g.fillStyle = d.color; g.fillRect(2, 6, 12, 4); g.fillStyle = d.accent; g.fillRect(6, 7, 4, 2); }
  else if (k === 'cookies') { g.fillRect(3, 1, 10, 14); g.fillStyle = d.color; g.fillRect(4, 2, 8, 12); g.fillStyle = '#b8783a'; g.fillRect(5, 6, 6, 4); }
  else if (k === 'gum') { g.fillRect(2, 3, 12, 10); g.fillStyle = d.color; g.fillRect(3, 4, 10, 8); g.fillStyle = '#fff'; g.fillRect(5, 6, 2, 4); g.fillRect(9, 6, 2, 4); }
  else if (k === 'bucket') { g.fillRect(2, 2, 12, 13); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#fff' : '#d0202a'; g.fillRect(3 + i * 2, 6, 2, 8); } g.fillStyle = '#fff2b8'; g.fillRect(2, 1, 12, 5); g.fillStyle = '#ffe070'; g.fillRect(4, 2, 2, 2); g.fillRect(9, 3, 2, 2); }
  else if (k === 'dragees') { g.fillRect(6, 1, 4, 14); g.fillStyle = d.color; g.fillRect(7, 3, 2, 11); g.fillStyle = d.accent; g.fillRect(6, 1, 4, 2); }
  else { g.fillRect(2, 1, 12, 14); g.fillStyle = d.color; g.fillRect(3, 2, 10, 12); g.fillStyle = d.accent; g.fillRect(5, 5, 6, 4); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(3, 2, 10, 1); g.fillRect(3, 13, 10, 1); }
  return c.toDataURL();
}

const MAKE = {
  chips: (d) => bag(d, ...(d.size || [0.13, 0.19, 0.05])),
  sticks: (d) => bag(d, ...(d.size || [0.09, 0.19, 0.035])),
  bar: (d) => bar(d, ...(d.size || [0.058, 0.15, 0.026])),
  wafer: (d) => bar(d, ...(d.size || [0.055, 0.13, 0.03])),
  cookies: (d) => cookiePack(d, 0.045, 0.13),
  gum: (d) => gumBox(d, 0.065, 0.1, 0.02),
  dragees: (d) => tube(d, 0.017, 0.12),
  can: (d) => can(d, 0.033, 0.115),
  slim: (d) => can(d, 0.027, 0.15),
  bottle: (d) => bottle(d, 0.03, 0.17),
  bucket: () => bucket(null, 0.06, 0.088, 0.2),
};
const VERB = { can: 'Wypij', slim: 'Wypij', bottle: 'Wypij', gum: 'Żuj' };

// rzędy automatu (5 × 4) — numer = rząd + kolumna (11–54)
export const SNACK_ROWS = [
  { name: 'Chipsy', items: [
    { kind: 'chips', name: 'Chipsy paprykowe', color: '#e8283a', accent: '#ffd23a', label: 'PAPRYKA' },
    { kind: 'chips', name: 'Chipsy solone', color: '#ffcc22', accent: '#fff6c0', label: 'SOLONE' },
    { kind: 'chips', name: 'Chipsy cebulkowe', color: '#30b050', accent: '#d8ffd0', label: 'CEBULKA' },
    { kind: 'chips', name: 'Chipsy serowe', color: '#ff8a1a', accent: '#ffe680', label: 'SEROWE' } ] },
  { name: 'Słone', items: [
    { kind: 'chips', name: 'Chrupki kukurydziane', color: '#ff9a2a', accent: '#ffffff', label: 'CHRUPKI', size: [0.12, 0.17, 0.05] },
    { kind: 'chips', name: 'Orzeszki solone', color: '#2a4ad8', accent: '#ffd23a', label: 'ORZESZKI', size: [0.09, 0.13, 0.045] },
    { kind: 'chips', name: 'Popcorn', color: '#d02a2a', accent: '#ffffff', label: 'POPCORN', size: [0.12, 0.17, 0.05], stripes: true },
    { kind: 'sticks', name: 'Paluszki', color: '#f0c040', accent: '#ffffff', label: 'PALUSZKI' } ] },
  { name: 'Batony', items: [
    { kind: 'bar', name: 'Baton czekoladowy', color: '#5a2a14', accent: '#ffd23a', label: 'CZEKO' },
    { kind: 'bar', name: 'Baton karmelowy', color: '#d02a2a', accent: '#ffe680', label: 'KARMEL' },
    { kind: 'bar', name: 'Baton kokosowy', color: '#2a6ad8', accent: '#ffffff', label: 'KOKOS' },
    { kind: 'bar', name: 'Baton orzechowy', color: '#f0d040', accent: '#8a4a10', label: 'ORZECH' } ] },
  { name: 'Słodycze', items: [
    { kind: 'cookies', name: 'Ciastka', color: '#3a6ad0', accent: '#ffffff', label: 'CIASTKA' },
    { kind: 'wafer', name: 'Wafelek', color: '#e85050', accent: '#ffe680', label: 'WAFELEK' },
    { kind: 'gum', name: 'Guma do żucia', color: '#50c8a0', accent: '#ffffff', label: 'GUMA' },
    { kind: 'dragees', name: 'Drażetki', color: '#d8a050', accent: '#e83a3a', label: 'DRAŻE' } ] },
  { name: 'Napoje', items: [
    { kind: 'can', name: 'Kola', color: '#d0203a', accent: '#ffffff', label: 'KOLA' },
    { kind: 'can', name: 'Oranżada', color: '#ff8a1a', accent: '#ffffff', label: 'ORANŻADA' },
    { kind: 'slim', name: 'Energetyk', color: '#1a1a22', accent: '#40ff60', label: 'ENERGIA' },
    { kind: 'bottle', name: 'Woda', color: '#2a90e8', accent: '#2a60c8', label: 'WODA' } ] },
];
for (let r = 0; r < SNACK_ROWS.length; r++) for (let c = 0; c < 4; c++) {
  const d = SNACK_ROWS[r].items[c];
  d.code = `${r + 1}${c + 1}`; d.id = 'snack_' + d.code;
  d.verb = VERB[d.kind] || 'Zjedz';
  d.make = () => MAKE[d.kind](d);
  d.icon = icon(d);
}
export const SNACKS = Object.fromEntries(SNACK_ROWS.flatMap(r => r.items).map(d => [d.id, d]));
// kubełek popcornu z wózka w kinie (nie ma go w automacie)
export const POPCORN = { kind: 'bucket', id: 'snack_pop', name: 'Popcorn z kina', verb: 'Jedz', color: '#d0202a', accent: '#fff2b8', label: 'POPCORN' };
POPCORN.make = () => MAKE.bucket(POPCORN); POPCORN.icon = icon(POPCORN);
SNACKS[POPCORN.id] = POPCORN;

// jak trzymać w prawej dłoni (dłoń = kula na końcu ręki zgiętej ok. 1 rad do przodu — poza carry w character.js):
// przedmiot stoi pionowo w świecie, pięść chwyta go w zależności od rodzaju: torebkę za górny zgrzew (wisi pod dłonią),
// puszkę / butelkę w połowie, baton / tubkę nisko (wystaje nad pięścią)
export function holdInHand(mesh, d) {
  const h = (mesh.userData.size || [0.1, 0.12, 0.05])[1] * 1.3;
  mesh.scale.setScalar(1.3);
  const grip = d.kind === 'chips' || d.kind === 'sticks' ? 0.82 : d.kind === 'bar' || d.kind === 'wafer' || d.kind === 'dragees' ? 0.22 : 0.42;
  const rx = 1.2;    // ≈ −(zgięcie ręki): oś +y przedmiotu znów pionowo
  mesh.rotation.set(rx, 0.15, 0);
  const up = new THREE.Vector3(0, Math.cos(rx), Math.sin(rx));
  mesh.position.copy(up).multiplyScalar(-h * grip).add(new THREE.Vector3(0, 0, 0.035));
  return mesh;
}

// ---------- drobinki: okruszki, bąbelki, kawałki gumy, drażetki (jedna InstancedMesh) ----------
class Bits {
  constructor(scene) {
    this.max = 160;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: 0xffffff }), this.max);
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3);
    scene.add(this.mesh);
    this.parts = []; this.m4 = new THREE.Matrix4(); this.col = new THREE.Color();
  }
  // n drobinek z pozycji pos (świat), kolor, prędkość bazowa v (+ rozrzut), grawitacja g, czas życia, rozmiar
  spawn(pos, n, color, v, { g = 9, life = 0.6, s = 1, spread = 0.6 } = {}) {
    for (let i = 0; i < n && this.parts.length < this.max; i++) {
      this.parts.push({ p: pos.clone(), v: new THREE.Vector3(v.x + (Math.random() - 0.5) * spread, v.y + (Math.random() - 0.5) * spread, v.z + (Math.random() - 0.5) * spread), g, life: 0, max: life * (0.7 + Math.random() * 0.6), s: s * (0.6 + Math.random() * 0.8), color, r: Math.random() * 6 });
    }
  }
  update(dt) {
    for (const q of this.parts) { q.life += dt; q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); }
    this.parts = this.parts.filter(q => q.life < q.max);
    this.parts.forEach((q, i) => {
      const k = q.life / q.max, s = q.s * (1 - k * k);
      this.m4.makeRotationY(q.r + q.life * 5).scale(new THREE.Vector3(s, s, s)).setPosition(q.p);
      this.mesh.setMatrixAt(i, this.m4);
      this.mesh.setColorAt(i, this.col.setHex(q.color));
    });
    this.mesh.count = this.parts.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------- animacja jedzenia / picia ----------
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const FRONT = new THREE.Vector3(-0.03, 0, 0.4);   // przed sobą (oburącz) — y uzupełnia się z ust
const MOUTH = new THREE.Vector3(-0.02, 0, 0.06);  // przy ustach
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

export class SnackEater {
  // model = createCharacter(), player = Player (pozy: player.eating), sfx = Footsteps (dźwięki), world = kolizje (ziemia pod śmieciem)
  constructor(scene, world, model, player, sfx) {
    this.scene = scene; this.world = world; this.model = model; this.player = player; this.sfx = sfx;
    this.bits = new Bits(scene);
    this.litter = [];
    this.cur = null;
    this.onDone = null;
  }
  get busy() { return !!this.cur; }

  start(d) {
    if (this.cur) return false;
    const mesh = d.make();
    const S = 1.35;   // przy jedzeniu trochę większe niż w automacie (kreskówkowo — lepiej widać przy dużej głowie)
    mesh.scale.setScalar(S);
    this.model.body.add(mesh);
    const m = this.model.mouth;
    this.cur = { d, mesh, S, t: 0, step: -1, bites: 0, front: new THREE.Vector3(FRONT.x, m.y - 0.3, FRONT.z), mouth: new THREE.Vector3(MOUTH.x, m.y - 0.01, m.z + MOUTH.z), extra: null };
    this.player.eating = 'hold2';
    return true;
  }

  // ustaw przedmiot między „przed sobą” a „przy ustach” (k = 0..1), z obrotem
  // kotwica: który punkt przedmiotu ląduje w celu — przed sobą trzyma za środek (0,5 wysokości), przy ustach koniec (0,9)
  place(c, k, rot, lift = 0, anchor = null) {
    const pose = this.player.eating;
    if (anchor === null) anchor = pose === 'bite' || pose === 'drink' ? 0.9 : 0.5;
    c.mesh.rotation.set(rot[0], rot[1], rot[2]);
    c.mesh.position.lerpVectors(c.front, c.mouth, ease(k));
    c.mesh.position.y += lift;
    const h = (c.mesh.userData.size || [0, 0.1, 0])[1];
    c.mesh.position.sub(tmpV.set(0, anchor * h * c.S, 0).applyEuler(c.mesh.rotation));
  }
  mouthWorld() { return this.model.mouthWorld(tmpV).clone(); }
  // kierunek przodu postaci (świat) do rozrzutu okruszków
  fwd() { const f = this.player.facing; return new THREE.Vector3(Math.sin(f), 0, Math.cos(f)); }
  crumbs(color, n = 6) { const p = this.mouthWorld(); p.y -= 0.04; const f = this.fwd(); this.bits.spawn(p, n, color, new THREE.Vector3(f.x * 0.4, -0.3, f.z * 0.4), { g: 7, life: 0.7, s: 0.6, spread: 0.7 }); }
  fizz(pos, n = 5, color = 0xffffff) { this.bits.spawn(pos, n, color, new THREE.Vector3(0, 0.9, 0), { g: -1.5, life: 0.7, s: 0.5, spread: 0.5 }); }

  update(dt) {
    this.bits.update(dt);
    this.updateLitter(dt);
    const c = this.cur;
    if (!c) return;
    c.t += dt;
    const d = c.d, k = d.kind, t = c.t, u = c.mesh.userData;
    const once = (n) => { if (c.step < n) { c.step = n; return true; } return false; };   // zdarzenie jednorazowe nr n
    let done = false;
    if (k === 'chips' || k === 'sticks') {
      // 0–0.6: trzyma oburącz, rozrywa torebkę (szelest, górny zgrzew odgina się); 3–4 gryzy: kawałek z torebki do buzi; koniec: zgnieciona torebka leci
      const bites = k === 'sticks' ? 4 : 3, per = k === 'sticks' ? 0.6 : 0.8, t1 = 0.6 + bites * per;
      if (t < 0.6) { this.player.eating = 'hold2'; this.place(c, 0, [-0.7 + Math.sin(t * 40) * (t > 0.3 && t < 0.5 ? 0.08 : 0), 0, 0]); if (once(0)) this.sfx.rustle(); if (t > 0.45 && u.top) u.top.rotation.x = Math.min(1.4, u.top.rotation.x + dt * 12); }
      else if (t < t1) {
        this.player.eating = 'bite';
        const bt = (t - 0.6) % per, kk = bt / per, n = Math.floor((t - 0.6) / per);
        this.place(c, 0.15, [-0.9, 0, 0.15], -0.05, 0.5);   // torebka zostaje przed sobą (lewa ręka), lekko niżej
        if (!c.extra) { c.extra = k === 'sticks' ? new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.09, 0.008), STICK) : new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.006, 8), CHIP); this.model.body.add(c.extra); c.extra.rotation.x = 1.2; c.extra.scale.setScalar(c.S); }
        const seg = Math.min(1, kk / 0.45);   // 0–45 %: kawałek jedzie z torebki do ust, potem znika (gryz)
        c.extra.visible = kk < 0.5;
        c.extra.position.lerpVectors(tmpV.copy(c.front).add(new THREE.Vector3(0, 0.1, 0.02)), c.mouth, ease(seg));
        if (kk >= 0.5 && once(10 + n)) { this.sfx.crunch(); this.crumbs(k === 'sticks' ? 0xe8b860 : 0xf4d070); c.bites++; }
      } else if (t < t1 + 0.35) { this.player.eating = 'toss'; if (once(50)) { if (c.extra) { this.model.body.remove(c.extra); c.extra = null; } this.sfx.rustle(); } const s = c.S * (1 - (t - t1) / 0.35 * 0.45); c.mesh.scale.set(s, s * 0.8, s); c.mesh.rotation.z += dt * 6; }
      else done = true;
    } else if (k === 'bar' || k === 'wafer') {
      // 0–0.6: odrywa papierek (zsuwa się w dół); 3 gryzy: baton do ust, po każdym krótszy; koniec: papierek leci
      const bites = 3, per = 0.7, t1 = 0.6 + bites * per, h = u.size[1];
      if (t < 0.6) { this.player.eating = 'hold2'; this.place(c, 0.1, [-1.3, 0, 0.4]); if (once(0)) this.sfx.rustle(); const w = ease((t - 0.25) / 0.3); u.wrap.scale.y = 1 - 0.55 * w; u.wrap.position.y = h / 2 - h * 0.275 * w; }
      else if (t < t1) {
        this.player.eating = 'bite';
        const bt = (t - 0.6) % per, kk = bt / per, n = Math.floor((t - 0.6) / per);
        const go = kk < 0.5 ? ease(kk / 0.4) : 1 - ease((kk - 0.5) / 0.4);   // do ust i z powrotem
        this.place(c, go, [-1.3 - 0.5 * go, 0, 0.4 - 0.5 * go]);
        if (kk >= 0.45 && once(10 + n)) { this.sfx.crunch(); this.crumbs(k === 'wafer' ? 0xe8c070 : 0x4a2410, 5); c.bites++; const left = 1 - (n + 1) / bites * 0.9; u.inner.scale.y = Math.max(0.08, left); u.inner.position.y = h / 2 * u.inner.scale.y; }
      } else if (t < t1 + 0.35) { this.player.eating = 'toss'; if (once(50)) { u.inner.visible = false; this.sfx.rustle(); } c.mesh.scale.setScalar(c.S * (1 - (t - t1) / 0.35 * 0.4)); c.mesh.rotation.z += dt * 7; }
      else done = true;
    } else if (k === 'cookies') {
      // 0–0.5: zdejmuje wieczko; 3 ciastka: z paczki do ust (2 chrupnięcia na ciastko); koniec: paczka leci
      const per = 1.0, t1 = 0.5 + 3 * per;
      if (t < 0.5) { this.player.eating = 'hold2'; this.place(c, 0, [-1.4, 0, 0]); if (once(0)) this.sfx.rustle(); if (u.top) u.top.position.y += dt * 0.5; }
      else if (t < t1) {
        this.player.eating = 'bite';
        const bt = (t - 0.5) % per, kk = bt / per, n = Math.floor((t - 0.5) / per);
        this.place(c, 0.1, [-1.4, 0, 0.2], -0.04, 0.5);
        if (!c.extra) { c.extra = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 10), COOKIE); c.extra.rotation.x = 1.3; this.model.body.add(c.extra); }
        c.extra.scale.setScalar(c.S * (kk < 0.45 ? 1 : 0.6));
        c.extra.visible = kk < 0.75;
        c.extra.position.lerpVectors(tmpV.copy(c.front).add(new THREE.Vector3(0, 0.08, 0.04)), c.mouth, ease(kk / 0.35));
        if (kk >= 0.4 && once(10 + n * 2)) { this.sfx.crunch(); this.crumbs(0xb8783a, 5); }
        if (kk >= 0.72 && once(11 + n * 2)) { this.sfx.crunch(); this.crumbs(0xb8783a, 5); c.bites++; }
      } else if (t < t1 + 0.35) { this.player.eating = 'toss'; if (once(50)) { if (c.extra) { this.model.body.remove(c.extra); c.extra = null; } this.sfx.rustle(); } c.mesh.rotation.z += dt * 7; }
      else done = true;
    } else if (k === 'gum') {
      // otwiera pudełko, drażetka gumy do ust, żucie, potem balon, który pęka
      if (t < 0.5) { this.player.eating = 'hold2'; this.place(c, 0, [-1.1, 0, 0]); if (once(0)) this.sfx.click(); if (u.top) u.top.rotation.x = Math.max(-1.6, u.top.rotation.x - dt * 8); }
      else if (t < 1.0) {
        this.player.eating = 'bite'; this.place(c, 0.1, [-1.1, 0, 0.2], -0.04, 0.5);
        if (!c.extra) { c.extra = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.018), lam(0xffffff)); this.model.body.add(c.extra); }
        c.extra.position.lerpVectors(tmpV.copy(c.front).add(new THREE.Vector3(0, 0.08, 0.02)), c.mouth, ease((t - 0.5) / 0.4));
        if (t > 0.9 && once(10)) { c.extra.visible = false; }
      } else if (t < 2.6) { this.player.eating = 'chew'; this.place(c, 0, [-1.1, 0, 0], -0.1); const n = Math.floor((t - 1.0) / 0.4); if (once(20 + n)) this.sfx.chew(); }
      else if (t < 4.0) {
        this.player.eating = 'chew2';
        if (once(40)) { c.extra.visible = true; c.extra.geometry.dispose(); c.extra.geometry = new THREE.SphereGeometry(1, 12, 10); c.extra.material = new THREE.MeshLambertMaterial({ color: 0xff9ad0, transparent: true, opacity: 0.85 }); }
        const r = 0.005 + ease((t - 2.6) / 1.3) * 0.125;   // balon rośnie
        c.extra.scale.setScalar(r); c.extra.position.copy(c.mouth); c.extra.position.x = 0; c.extra.position.z += r * 0.8;
        if (t > 3.95 && once(41)) { this.sfx.pop(); c.extra.visible = false; const p = this.mouthWorld(); const f = this.fwd(); this.bits.spawn(p.addScaledVector(f, 0.1), 14, 0xff9ad0, new THREE.Vector3(f.x, 0.4, f.z), { g: 6, life: 0.6, s: 0.7, spread: 1.4 }); }
      } else if (t < 4.3) { this.player.eating = 'toss'; if (once(50)) { if (c.extra) { this.model.body.remove(c.extra); c.extra = null; } } }
      else done = true;
    } else if (k === 'dragees') {
      // odkręca kapsel, tubka do ust (głowa w tył), drażetki sypią się z grzechotem, 2 chrupnięcia
      if (t < 0.5) { this.player.eating = 'hold2'; this.place(c, 0.1, [-1.3, 0, 0.3]); if (once(0)) this.sfx.click(); if (u.top) { u.top.rotation.y += dt * 12; u.top.position.y += dt * 0.15; if (t > 0.45) u.top.visible = false; } }
      else if (t < 1.7) {
        this.player.eating = 'drink'; const g = ease((t - 0.5) / 0.4);
        this.place(c, g, [-1.3 - 1.7 * g, 0, 0.3 - 0.3 * g], 0.02 * g);
        if (t > 0.95 && t < 1.5) { const n = Math.floor((t - 0.95) / 0.1); if (once(10 + n)) { this.sfx.rattle(); const p = this.mouthWorld(); p.y += 0.06; this.bits.spawn(p, 2, [0xff4040, 0x40c040, 0x4060ff, 0xffe040, 0xff80c0][n % 5], new THREE.Vector3(0, -0.6, 0), { g: 8, life: 0.25, s: 0.5, spread: 0.3 }); } }
      } else if (t < 2.9) { this.player.eating = 'chew'; this.place(c, 0, [-1.3, 0, 0.3], -0.1); const n = Math.floor((t - 1.7) / 0.4); if (once(30 + n)) this.sfx.crunch(0.6); }
      else if (t < 3.2) { this.player.eating = 'toss'; }
      else done = true;
    } else if (k === 'bucket') {
      // popcorn: potrząsa kubełkiem (szelest, kulki podskakują); 6 garści — ręka nurkuje w kubełek, garść leci do ust łukiem,
      // czasem kulka wypada i spada na ziemię, chrup-chrup-chrup i żucie, górka opada; na koniec głowa w tył i dosypuje resztę
      // prosto z kubełka (kulki sypią się do ust), mlaśnięcie i pusty, zgnieciony kubełek leci w bok
      const GR = 6, per = 1.15, t1 = 0.7 + GR * per, t2 = t1 + 1.5;
      const heap = u.heap, h = u.size[1];
      if (t < 0.7) {
        this.player.eating = 'hold2'; this.place(c, 0, [-0.15 + Math.sin(t * 30) * 0.12, 0, Math.sin(t * 23) * 0.1]);
        if (once(0)) this.sfx.rustle();
        heap.children.forEach((m, i) => { m.position.y += Math.sin(t * 40 + i) * 0.0015; });
      } else if (t < t1) {
        const n = Math.floor((t - 0.7) / per), kk = ((t - 0.7) % per) / per;
        this.place(c, 0.05, [-0.2, 0, 0.1], -0.06, 0.5);   // kubełek w lewej ręce, przed brzuchem
        if (!c.extra || c.extra.userData.n !== n) {   // nowa garść
          if (c.extra) this.model.body.remove(c.extra);
          c.extra = handful(3 + (n % 3)); c.extra.userData.n = n; c.extra.scale.setScalar(c.S); this.model.body.add(c.extra);
          c.drop = n % 2 === 0;   // co druga garść gubi kulkę
        }
        const top = tmpV.copy(c.front).add(new THREE.Vector3(0.02, h * c.S * 0.9 - 0.06, 0.01));
        if (kk < 0.2) { this.player.eating = 'hold2'; c.extra.position.copy(top); c.extra.position.y -= Math.sin(kk / 0.2 * Math.PI) * 0.05; c.extra.visible = kk > 0.1; if (kk > 0.08 && once(10 + n * 5)) this.sfx.rustle(); }   // ręka nurkuje w kubełek
        else if (kk < 0.45) {   // garść łukiem do ust
          this.player.eating = 'bite';
          const s = ease((kk - 0.2) / 0.25);
          c.extra.position.lerpVectors(top, c.mouth, s); c.extra.position.y += Math.sin(s * Math.PI) * 0.06;
          c.extra.rotation.y = s * 2;
          if (c.drop && s > 0.5 && once(11 + n * 5)) { const k0 = c.extra.children.pop(); c.extra.remove(k0); const p = c.extra.getWorldPosition(new THREE.Vector3()); this.bits.spawn(p, 1, 0xfff2b8, new THREE.Vector3(0, 0.3, 0), { g: 9, life: 1.1, s: 1.3, spread: 0.6 }); }
        } else {   // w buzi: 3 chrupnięcia, żucie
          this.player.eating = kk < 0.7 ? 'bite' : 'chew';
          c.extra.visible = false;
          for (let j = 0; j < 3; j++) if (kk > 0.45 + j * 0.13 && once(12 + n * 5 + j)) { this.sfx.crunch(0.5 + Math.random() * 0.4); this.crumbs(0xfff2b8, 3); }
          heap.position.y = h * (0.82 - (n + kk) / GR * 0.55);   // górka powoli opada
          heap.scale.setScalar(1 - (n + kk) / GR * 0.25);
        }
      } else if (t < t2) {
        // dosypka: kubełek do ust jak przy piciu, kulki lecą z krawędzi, chrupanie seriami
        if (c.extra) { this.model.body.remove(c.extra); c.extra = null; }
        this.player.eating = 'drink';
        const g = ease((t - t1) / 0.35);
        this.place(c, g, [-0.2 - 1.9 * g, 0, 0.1], 0.03 * g, 0.5 + 0.45 * g);
        if (t > t1 + 0.35 && Math.random() < dt * 14) { const p = c.mesh.localToWorld(new THREE.Vector3(0, h, 0)); this.bits.spawn(p, 1, Math.random() < 0.7 ? 0xfff2b8 : 0xffe070, new THREE.Vector3(0, -0.4, 0), { g: 6, life: 0.3, s: 1.1, spread: 0.3 }); }
        const nn = Math.floor((t - t1 - 0.35) / 0.25); if (t > t1 + 0.35 && once(60 + nn)) this.sfx.crunch(0.4 + Math.random() * 0.4);
        if (t > t1 + 0.6) heap.visible = false;
      } else if (t < t2 + 0.6) { this.player.eating = 'ahh'; this.place(c, 0.2, [-0.2, 0, 0.1]); if (once(90)) this.sfx.ahh(); }
      else if (t < t2 + 0.9) { this.player.eating = 'hold2'; this.place(c, 0, [-0.2, 0, 0.1]); const s = 1 - ease((t - t2 - 0.6) / 0.2) * 0.5; c.mesh.scale.set(c.S * (1 + (1 - s) * 0.3), c.S * s, c.S * (1 + (1 - s) * 0.3)); if (once(91)) this.sfx.crush(); }
      else if (t < t2 + 1.2) { this.player.eating = 'toss'; }
      else done = true;
    } else if (k === 'can' || k === 'slim') {
      // 0–0.6: otwiera (psst + bąbelki z góry), 3 łyki (głowa w tył, puszka coraz bardziej przechylona), „aaah”, zgniata puszkę i rzuca
      const per = 0.7, t1 = 0.6 + 3 * per, h = u.size[1];
      if (t < 0.6) { this.player.eating = 'hold2'; this.place(c, 0.05, [-1.1, 0, 0]); if (t > 0.3 && once(0)) { this.sfx.psst(); if (u.tab) u.tab.rotation.x = -1.2; } if (t > 0.3 && Math.random() < dt * 40) { const p = c.mesh.localToWorld(new THREE.Vector3(0, h, 0)); this.fizz(p, 1, 0xffffff); } }
      else if (t < t1) {
        this.player.eating = 'drink';
        const n = Math.floor((t - 0.6) / per), kk = ((t - 0.6) % per) / per;
        const g = t < 0.9 ? ease((t - 0.6) / 0.3) : 1;
        const tilt = 1.0 + n * 0.3 + Math.sin(kk * Math.PI) * 0.15;
        this.place(c, g, [-1.1 - g * tilt, 0, 0], 0.03 * g);
        if (kk > 0.3 && once(10 + n)) { this.sfx.gulp(); }
        if (Math.random() < dt * 8) { const p = c.mesh.localToWorld(new THREE.Vector3(0, h, 0)); this.fizz(p, 1, 0xffffff); }
      } else if (t < t1 + 0.5) { this.player.eating = 'ahh'; this.place(c, 0.2, [-1.1, 0, 0]); if (once(30)) this.sfx.ahh(); }
      else if (t < t1 + 0.85) { this.player.eating = 'hold2'; this.place(c, 0, [-1.1, 0, 0]); const s = 1 - ease((t - t1 - 0.5) / 0.2) * 0.55; c.mesh.scale.set(c.S * (1 + (1 - s) * 0.4), c.S * s, c.S * (1 + (1 - s) * 0.4)); if (once(40)) this.sfx.crush(); }
      else if (t < t1 + 1.1) { this.player.eating = 'toss'; }
      else done = true;
    } else if (k === 'bottle') {
      // odkręca nakrętkę (odlatuje), 3 łyki — poziom wody opada, „aaah”, butelka leci
      const per = 0.75, t1 = 0.7 + 3 * per, h = u.size[1];
      if (t < 0.7) { this.player.eating = 'hold2'; this.place(c, 0.05, [-1.1, 0, 0]); if (u.top) { u.top.rotation.y += dt * 14; if (t > 0.45 && once(0)) { this.sfx.click(); const p = c.mesh.localToWorld(new THREE.Vector3(0, h * 0.92, 0)); this.bits.spawn(p, 1, parseInt(d.accent.slice(1), 16), new THREE.Vector3(-0.6, 1.5, 0.4), { g: 9, life: 1.2, s: 1.4, spread: 0.3 }); u.top.visible = false; } } }
      else if (t < t1) {
        this.player.eating = 'drink';
        const n = Math.floor((t - 0.7) / per), kk = ((t - 0.7) % per) / per;
        const g = t < 1.0 ? ease((t - 0.7) / 0.3) : 1;
        this.place(c, g, [-1.1 - g * (1.3 + n * 0.25), 0, 0], 0.03 * g);
        if (kk > 0.3 && once(10 + n)) { this.sfx.gulp(); if (u.water) { u.water.scale.y = Math.max(0.1, 1 - (n + 1) * 0.3); u.water.position.y = h * 0.01 + h * 0.3 * u.water.scale.y; } }
      } else if (t < t1 + 0.5) { this.player.eating = 'ahh'; this.place(c, 0.2, [-1.1, 0, 0]); if (once(30)) this.sfx.ahh(); }
      else if (t < t1 + 0.8) { this.player.eating = 'toss'; }
      else done = true;
    } else done = true;

    if (done) this.finish();
  }

  // opakowanie wylatuje z ręki na ziemię (prosta fizyka), leży kilka sekund i znika
  finish() {
    const c = this.cur; if (!c) return;
    const mesh = c.mesh;
    mesh.getWorldPosition(tmpV); mesh.getWorldQuaternion(tmpQ);
    this.model.body.remove(mesh);
    if (c.extra) this.model.body.remove(c.extra);
    mesh.position.copy(tmpV); mesh.quaternion.copy(tmpQ);
    this.scene.add(mesh);
    const f = this.player.facing;
    const vx = Math.sin(f) * 1.6 - Math.cos(f) * 1.0, vz = Math.cos(f) * 1.6 + Math.sin(f) * 1.0;   // do przodu i w prawo
    this.litter.push({ mesh, v: new THREE.Vector3(vx, 2.4, vz), w: new THREE.Vector3(6, 3, 8), t: 0, landed: false, ground: this.player.pos.y });
    if (this.litter.length > 8) { const old = this.litter.shift(); this.scene.remove(old.mesh); }
    this.cur = null;
    this.player.eating = null;
    this.onDone?.(c.d);
  }
  updateLitter(dt) {
    for (let i = this.litter.length - 1; i >= 0; i--) {
      const l = this.litter[i], m = l.mesh;
      l.t += dt;
      if (!l.landed) {
        l.v.y -= 9.8 * dt; m.position.addScaledVector(l.v, dt);
        m.rotation.x += l.w.x * dt; m.rotation.y += l.w.y * dt; m.rotation.z += l.w.z * dt;
        const gh = this.world.groundHeight(m.position.x, m.position.z, 0.05, m.position.y + 0.3);
        const g = isFinite(gh) ? gh : l.ground;
        if (m.position.y <= g + 0.02 && l.v.y < 0) { m.position.y = g + 0.02; l.landed = true; l.t = 0; this.sfx.thud?.(); }
      } else if (l.t > 6) {
        const s = Math.max(0.01, 1 - (l.t - 6) / 0.5); m.scale.setScalar(s);
        if (l.t > 6.5) { this.scene.remove(m); this.litter.splice(i, 1); }
      }
    }
  }
}
