// Niebieska bluza z kapturem ze zdjęcia szczycego (granatowo-królewski niebieski, biały nadruk z tekstem i swooshem
// na przodzie, kieszeń-kangurka, ściągacze, sznurki kaptura). Zakłada się ją na postać (character.js → setHoodie),
// a złożona leży na ziemi, kiedy ktoś ją wyrzuci (main.js).
import * as THREE from 'three';

const BLUE = '#22309c', BLUE_D = '#1a2680', BLUE_L = '#2c3cb4';
const mat = (map, extra = {}) => new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.45, ...extra });
const outlineM = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// dzianina: kolor + drobny szum i pionowe prążki (żeby nie była plastikowo gładka)
function knit(g, w, h, base, rib = 0) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 40; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  if (rib) for (let x = 0; x < w; x += rib) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, rib / 3, h); }
}
// swoosh (sylwetka) w prostokącie x, y, w, h — tył przy lewym dolnym rogu, czubek w prawym górnym
function swooshPath(g, x, y, w, h) {
  const P = (u, v) => [x + u * w, y + v * h];
  g.beginPath();
  g.moveTo(...P(0.2, 0.3));                                              // czubek zawinięcia (tył)
  g.bezierCurveTo(...P(0.0, 0.55), ...P(-0.02, 0.95), ...P(0.25, 0.98));  // w dół wokół pięty
  g.bezierCurveTo(...P(0.45, 1.0), ...P(0.7, 0.7), ...P(1.0, 0.0));       // dolna krawędź do czubka
  g.bezierCurveTo(...P(0.65, 0.45), ...P(0.45, 0.6), ...P(0.32, 0.62));   // górna krawędź z powrotem (gruby środek)
  g.bezierCurveTo(...P(0.2, 0.64), ...P(0.14, 0.5), ...P(0.2, 0.3));
  g.closePath();
}
function swoosh(g, x, y, w, h) { swooshPath(g, x, y, w, h); g.fill(); }
// przeszycia: przerywana jasna linia (szwy na kieszeni, ściągaczach)
function stitch(g, x0, y0, x1, y1) { g.save(); g.strokeStyle = 'rgba(190,200,255,.55)'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); }
// cień i fałdy materiału: boki ciemniejsze (bryła), miękkie zmarszczki pod pachami i przy ściągaczu
function folds(g, w, h) {
  const sh = g.createLinearGradient(0, 0, w, 0);
  sh.addColorStop(0, 'rgba(0,0,30,.45)'); sh.addColorStop(0.3, 'rgba(0,0,30,0)'); sh.addColorStop(0.7, 'rgba(0,0,30,0)'); sh.addColorStop(1, 'rgba(0,0,30,.45)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  const fold = (x0, y0, x1, y1, a) => { g.strokeStyle = `rgba(0,0,40,${a})`; g.lineWidth = 7; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 12, (y0 + y1) / 2, x1, y1); g.stroke(); g.strokeStyle = `rgba(255,255,255,${a * 0.35})`; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + 5, y0 + 2); g.quadraticCurveTo((x0 + x1) / 2 + 17, (y0 + y1) / 2 + 2, x1 + 5, y1 + 2); g.stroke(); };
  for (const s of [-1, 1]) {   // pod pachami (skośnie w dół do środka)
    fold(512 + s * 175, 40, 512 + s * 130, 150, 0.35); fold(512 + s * 190, 90, 512 + s * 150, 200, 0.25);
  }
  for (let i = 0; i < 7; i++) { const x = 330 + i * 60 + Math.random() * 20; fold(x, h - 20, x + 10, h - 90 - Math.random() * 40, 0.22); }   // przy ściągaczu
}
// przód jak na zdjęciu: sześć linijek tekstu podobnej wielkości, a za środkowymi (3.–5.) duży biały swoosh czubkiem
// w górę w prawo — litery, które na niego wchodzą, są niebieskie. Całość wysoko na piersi (pod brodą), żeby duża głowa
// postaci jej nie zasłaniała. Na walcu (thetaStart = π) środek przodu to x = w/2; y na płótnie: 0 = góra tułowia.
// base / dark: kolor materiału i obwódki liter (Lats ma ten sam nadruk na swojej jaśniejszej bluzie — npcs.js)
export function printTex(base = BLUE, dark = BLUE_D) {
  return tex(1024, 512, (g, w, h) => {
    knit(g, w, h, base);
    folds(g, w, h);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(w * 0.25 - 2, 0, 4, h); g.fillRect(w * 0.75 - 2, 0, 4, h);   // szwy boczne
    stitch(g, 0, h - 26, w, h - 26);   // przeszycie nad ściągaczem
    const x0 = 398, lines = [['Nike® International', 104], ['Goddess of Victory', 134], ['MCMLXXI', 164], ['U.S.A. 1970’s', 194], ['Designed for sport,', 224], ['Made for life.', 254]];
    const text = () => { g.font = 'bold 25px Arial, Helvetica, sans-serif'; g.textBaseline = 'alphabetic'; for (const [t, y] of lines) g.fillText(t, x0, y, 232); };
    const sw = [372, 126, 300, 158];   // x, y, szer., wys. swoosha
    g.save(); g.shadowColor = 'rgba(0,0,40,.6)'; g.shadowBlur = 6; g.fillStyle = '#ffffff'; swoosh(g, ...sw); g.restore();   // biały, z lekkim cieniem — mocno odcina się od granatu
    g.fillStyle = '#ffffff'; text();
    // wszystkie litery białe; na białym swooshu dostają granatowy kontur, żeby było je widać
    g.save(); swooshPath(g, ...sw); g.clip(); g.strokeStyle = dark; g.lineWidth = 4; g.lineJoin = 'round'; g.font = 'bold 25px Arial, Helvetica, sans-serif'; for (const [t, y] of lines) g.strokeText(t, x0, y, 232); g.fillStyle = '#ffffff'; text(); g.restore();
  });
}

export function buildHoodie() {
  const blue = mat(printTex());
  const plain = mat(tex(128, 128, (g, w, h) => knit(g, w, h, BLUE)));
  const ribM = mat(tex(128, 32, (g, w, h) => knit(g, w, h, BLUE_D, 6)));
  const darkM = mat(tex(64, 64, (g, w, h) => knit(g, w, h, BLUE_D)));
  const lightM = mat(tex(64, 64, (g, w, h) => knit(g, w, h, BLUE_L)));
  const pocketM = mat(tex(256, 96, (g, w, h) => { knit(g, w, h, BLUE_L); stitch(g, 6, 8, w - 6, 8); stitch(g, 6, 8, 6, h); stitch(g, w - 6, 8, w - 6, h); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(0,0,30,.3)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
  const white = new THREE.MeshLambertMaterial({ color: 0xf4f6ff, emissive: 0xf4f6ff, emissiveIntensity: 0.5 });

  // ---------- tułów (na sukience postaci: y 0.165–0.665, promień 0.11 → 0.24) ----------
  const torso = new THREE.Group();
  const yB = 0.2, yT = 0.67, rT = 0.138, rB = 0.262;
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, yT - yB, 32, 4, true, Math.PI, Math.PI * 2), blue);
  shell.position.y = (yT + yB) / 2; torso.add(shell);
  const ol = new THREE.Mesh(new THREE.CylinderGeometry(rT * 1.06, rB * 1.04, yT - yB, 24, 1, true), outlineM); ol.position.y = shell.position.y; torso.add(ol);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(rT, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), plain);
  shoulders.scale.y = 0.45; shoulders.position.y = yT; torso.add(shoulders);
  // dolny ściągacz (prążek)
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(rB * 0.985, rB * 0.97, 0.05, 32, 1, true), ribM); hem.position.y = yB - 0.02; torso.add(hem);
  const hemO = new THREE.Mesh(new THREE.CylinderGeometry(rB * 1.03, rB * 1.01, 0.05, 24, 1, true), outlineM); hemO.position.y = hem.position.y; torso.add(hemO);
  // kieszeń-kangurka: wycinek walca na brzuchu, z ciemniejszymi brzegami (wejścia do kieszeni po bokach)
  const rAt = (y) => rB + (rT - rB) * (y - yB) / (yT - yB);
  const pY0 = 0.235, pY1 = 0.36, arc = 1.05;
  const pocket = new THREE.Mesh(new THREE.CylinderGeometry(rAt(pY1) + 0.006, rAt(pY0) + 0.006, pY1 - pY0, 16, 1, true, -arc / 2, arc), pocketM);
  pocket.position.y = (pY0 + pY1) / 2; torso.add(pocket);
  for (const s of [-1, 1]) {   // skośne wejścia do kieszeni
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.012, pY1 - pY0 + 0.01, 0.012), darkM);
    const a = s * arc / 2, r = rAt((pY0 + pY1) / 2) + 0.008;
    lip.position.set(Math.sin(a) * r, (pY0 + pY1) / 2, Math.cos(a) * r); lip.rotation.set(0, a, -s * 0.25); torso.add(lip);
  }
  const pTop = new THREE.Mesh(new THREE.TorusGeometry(rAt(pY1) + 0.006, 0.005, 4, 16, arc * 0.7), darkM);
  pTop.rotation.set(Math.PI / 2, 0, Math.PI / 2 - arc * 0.35); pTop.position.y = pY1; torso.add(pTop);

  // ---------- kaptur: gruby zwinięty kołnierz wokół szyi + płat na plecach, sznurki z białymi końcówkami ----------
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 10, 24), plain);
  hood.rotation.x = Math.PI / 2 + 0.15; hood.position.set(0, 0.665, -0.01); hood.scale.set(1, 1.15, 1); torso.add(hood);
  const hoodO = new THREE.Mesh(hood.geometry, outlineM); hoodO.scale.setScalar(1.08); hood.add(hoodO);
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 10, Math.PI * 0.6, Math.PI * 0.8, 0, Math.PI * 0.55), darkM);
  back.material = darkM.clone(); back.material.side = THREE.DoubleSide;
  back.position.set(0, 0.6, -0.08); back.scale.set(1, 0.9, 0.7); torso.add(back);
  for (const s of [-1, 1]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 5), white);
    cord.position.set(0.045 * s, 0.57, 0.165); cord.rotation.set(0.12, 0, s * 0.06); torso.add(cord);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 6), white);
    tip.position.set(0.05 * s, 0.475, 0.176); torso.add(tip);
    const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.003, 4, 8), white);
    eyelet.position.set(0.042 * s, 0.655, 0.152); torso.add(eyelet);
  }

  // ---------- rękawy (na rękach postaci: kapsuła r 0.06, długość 0.22, środek y −0.15 od barku) ----------
  const sleeves = [-1, 1].map(() => {
    const g = new THREE.Group();
    const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 4, 12), plain); sl.position.y = -0.14; g.add(sl);
    const so = new THREE.Mesh(sl.geometry, outlineM); so.scale.setScalar(1.1); sl.add(so);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.062, 0.05, 14, 1, true), ribM); cuff.position.y = -0.27; g.add(cuff);
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.004, 4, 14), darkM); seam.rotation.x = Math.PI / 2; seam.position.y = -0.245; g.add(seam);
    return g;
  });
  return { torso, sleeves };
}

// złożona bluza leżąca na ziemi (spód w 0) — widać nadruk na wierzchu
export function foldedHoodie() {
  const g = new THREE.Group();
  const top = tex(256, 192, (c, w, h) => {
    knit(c, w, h, BLUE);
    c.fillStyle = '#f4f6ff'; c.font = 'bold 15px Arial, sans-serif';
    ['Nike® International', 'Goddess of Victory', 'MCMLXXI', 'Designed for sport,'].forEach((s, i) => c.fillText(s, 50, 52 + i * 20));
    swoosh(c, 60, 128, 120, 46);
    c.fillStyle = BLUE_D; c.fillRect(0, 0, w, 14);   // kaptur złożony na górze
  });
  const side = mat(tex(64, 16, (c, w, h) => knit(c, w, h, BLUE_D, 4)));
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.32), [side, side, mat(top), side, side, side]);
  box.position.y = 0.045; g.add(box);
  const o = new THREE.Mesh(box.geometry, outlineM); o.scale.set(1.04, 1.12, 1.05); box.add(o);
  for (const s of [-1, 1]) {   // podwinięte rękawy z ściągaczami
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.26, 4, 8), side); arm.rotation.z = Math.PI / 2; arm.position.set(0, 0.1, 0.06 * s + 0.02); g.add(arm);
  }
  return g;
}

// ikonka 16×16 do paska ekwipunku: granatowa bluza z białym znaczkiem
export const HOODIE_ICON = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(3, 1, 10, 15); g.fillRect(0, 4, 16, 9);
  g.fillStyle = BLUE; g.fillRect(4, 2, 8, 13); g.fillRect(1, 5, 3, 7); g.fillRect(12, 5, 3, 7);
  g.fillStyle = BLUE_D; g.fillRect(5, 2, 6, 2); g.fillRect(5, 11, 6, 2);
  g.fillStyle = '#fff'; g.fillRect(6, 7, 1, 2); g.fillRect(7, 8, 3, 1); g.fillRect(10, 6, 1, 2); g.fillRect(6, 4, 1, 1); g.fillRect(9, 4, 1, 1);
  return c.toDataURL();
})();
