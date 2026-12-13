// Postacie ze Świata Mięsa: zmutowane muskularne szczury i kasjer — człowiek-mumia-palec.
import * as THREE from 'three';
import { canvasTexture } from '../textures.js?v=2612130120';
import { makeVape } from '../items.js?v=2612130120';
import { saPerson, saHandY } from '../peds.js?v=2612130120';
import { printTex } from '../hoodie.js?v=2612130120';

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });

function outlined(mesh, s = 1.06) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat);
  o.scale.setScalar(s);
  mesh.add(o);
  return mesh;
}

function ball(r, mat, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
  m.scale.set(sx, sy, sz);
  return m;
}

// ================= SZCZUR =================
// Umięśniony szczur z trzecim okiem. Gdy podejdziesz — obraca się, macha i szeroko się uśmiecha.
export function createRat(seed = 0) {
  const fur = lam(0x7d6d66);
  const pink = lam(0xf29aa8);
  const dark = lam(0x1a1010);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // tułów + klata
  body.add(outlined(ball(1, fur, 0.42, 0.5, 0.32)).translateY(0.85));
  for (const s of [-1, 1]) {
    const pec = ball(0.17, fur, 1, 0.8, 0.7);
    pec.position.set(0.14 * s, 1.02, 0.22);
    body.add(pec);
  }
  // kaloryfer na brzuchu
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const ab = ball(0.06, lam(0x8e7e76), 1, 0.8, 0.5);
    ab.position.set(0.07 * s, 0.82 - i * 0.12, 0.29);
    body.add(ab);
  }

  // głowa
  const head = new THREE.Group();
  head.position.y = 1.42;
  body.add(head);
  head.add(outlined(ball(0.24, fur, 1, 0.95, 1.05)));
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 8), fur);
  snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.04, 0.3);
  head.add(snout);
  head.add(ball(0.045, pink).translateZ(0.45).translateY(-0.04));
  for (const s of [-1, 1]) {
    const ear = outlined(ball(0.13, pink, 1, 1, 0.3));
    ear.position.set(0.18 * s, 0.2, -0.02);
    head.add(ear);
    const eye = ball(0.035, dark);
    eye.position.set(0.1 * s, 0.07, 0.2);
    head.add(eye);
    // wąsy
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 3), dark);
    wh.rotation.z = Math.PI / 2 + 0.2 * s; wh.position.set(0.14 * s, -0.04, 0.36);
    head.add(wh);
  }
  // trzecie (zmutowane) oko na czole
  const third = ball(0.05, lam(0xff3030, { emissive: 0x801010 }));
  third.position.set(0, 0.17, 0.2);
  head.add(third);
  // uśmiech
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 4, 12, Math.PI), dark);
  smile.rotation.z = Math.PI; smile.position.set(0, -0.12, 0.25);
  head.add(smile);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.02), lam(0xfff6d8));
  teeth.position.set(0, -0.14, 0.27);
  head.add(teeth);

  // ręce: wielkie bicepsy
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(0.43 * s, 1.12, 0);
    const bicep = outlined(ball(0.17, fur, 1, 1.25, 1));
    bicep.position.y = -0.17;
    sh.add(bicep);
    const elbow = new THREE.Group();
    elbow.position.y = -0.36;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.32, 8), fur);
    fore.position.y = -0.16;
    const fist = outlined(ball(0.1, pink));
    fist.position.y = -0.35;
    elbow.add(fore, fist);
    sh.add(elbow);
    sh.rotation.z = 0.35 * s;
    body.add(sh);
    arms.push({ sh, elbow });
  }
  // nogi + ogon
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.45, 8), fur);
    leg.position.set(0.17 * s, 0.25, 0);
    body.add(leg);
    const foot = ball(0.1, pink, 1, 0.5, 1.6);
    foot.position.set(0.17 * s, 0.04, 0.08);
    body.add(foot);
  }
  const tailCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.6, -0.25), new THREE.Vector3(0, 0.35, -0.6), new THREE.Vector3(0.2, 0.08, -0.95), new THREE.Vector3(0.45, 0.05, -1.2)]);
  body.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.035, 5), pink));

  // nazwy części — port na Godota animuje je po nazwach (godot/scripts/npcs.gd)
  root.name = 'rat'; body.name = 'body'; head.name = 'head'; smile.name = 'smile'; teeth.name = 'teeth'; third.name = 'third';
  arms.forEach((a, i) => { a.sh.name = i ? 'armR' : 'armL'; a.elbow.name = i ? 'elbowR' : 'elbowL'; });
  let wave = 0;
  const phase = seed * 1.7;
  function update(dt, t, playerPos) {
    const dx = playerPos.x - root.position.x, dz = playerPos.z - root.position.z;
    const near = Math.hypot(dx, dz) < 5.5 && Math.abs(playerPos.y - root.position.y) < 2.5;
    wave += ((near ? 1 : 0) - wave) * Math.min(1, dt * 4);
    if (near) {
      // obróć się do gracza
      const want = Math.atan2(dx, dz);
      let d = want - root.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      root.rotation.y += d * Math.min(1, dt * 5);
    }
    // oddychanie / napinanie mięśni
    body.position.y = Math.sin(t * 2 + phase) * 0.02;
    arms[0].sh.rotation.z = -0.35 - Math.sin(t * 1.5 + phase) * 0.08 * (1 - wave);
    arms[0].elbow.rotation.z = -0.3 * (1 - wave);
    // prawa ręka macha
    arms[1].sh.rotation.z = 0.35 + 2.3 * wave;
    arms[1].elbow.rotation.z = (0.3 + Math.sin(t * 9) * 0.7) * wave;
    // uśmiech szeroki, gdy machają
    smile.scale.set(1 + wave * 0.7, 1 + wave * 0.7, 1);
    teeth.scale.x = 1 + wave * 1.5;
    head.rotation.z = Math.sin(t * 4) * 0.12 * wave;
    third.scale.setScalar(1 + Math.sin(t * 6 + phase) * 0.15);
  }
  return { root, update };
}

// ================= CZŁOWIEK-MUMIA-PALEC =================
function bandageTex() {
  return canvasTexture('bandage', 32, 32, (g, w, h) => {
    g.fillStyle = '#e9dfc4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b9a98a'; g.lineWidth = 1.5;
    for (let i = -32; i < 64; i += 7) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 14, h); g.stroke(); }
    g.fillStyle = 'rgba(120,100,60,.25)'; g.fillRect(4, 18, 6, 4); g.fillRect(20, 6, 5, 3);
  });
}

export function createFingerMummy() {
  const bandage = new THREE.MeshLambertMaterial({ map: bandageTex() });
  const skin = lam(0xe2b48f);
  const nail = lam(0xf6cfc8, { emissive: 0x2a1a18 });
  const dark = lam(0x140c08);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.8, 8), bandage);
    leg.position.set(0.15 * s, 0.4, 0);
    body.add(leg);
  }
  const torso = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.55, 4, 10), bandage), 1.04);
  torso.position.y = 1.2;
  body.add(torso);

  // głowa = wielki palec
  const finger = new THREE.Group();
  finger.position.y = 1.75;
  body.add(finger);
  const tip = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.75, 6, 12), skin), 1.04);
  tip.position.y = 0.55;
  finger.add(tip);
  // paznokieć z przodu na czubku
  const nailM = ball(0.2, nail, 1, 1.3, 0.35);
  nailM.position.set(0, 0.88, 0.2);
  nailM.rotation.x = -0.25;
  finger.add(nailM);
  // zmarszczki na kostkach
  for (const y of [0.32, 0.38, 0.62]) {
    const crease = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.008, 3, 16, Math.PI), dark);
    crease.position.y = y; crease.rotation.x = Math.PI / 2; crease.rotation.z = Math.PI;
    finger.add(crease);
  }
  // bandaże owinięte na palcu (z przerwą na oczy)
  for (const [y, tilt] of [[0.12, 0.15], [0.22, -0.1], [0.75, 0.2]]) {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.045, 4, 16), bandage);
    wrap.position.y = y; wrap.rotation.x = Math.PI / 2 + tilt;
    finger.add(wrap);
  }
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = ball(0.04, dark, 1, 0.6, 0.5);
    e.position.set(0.09 * s, 0.48, 0.25);
    finger.add(e);
    eyes.push(e);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.02), dark);
  mouth.position.set(0, 0.36, 0.26);
  finger.add(mouth);

  // ręce
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(0.38 * s, 1.5, 0);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.7, 6), bandage);
    a.position.y = -0.33;
    sh.add(a);
    sh.rotation.x = -0.9;  // ręce oparte o ladę
    sh.rotation.z = 0.15 * s;
    body.add(sh);
    arms.push(sh);
  }

  root.name = 'cashier'; body.name = 'body'; finger.name = 'finger'; mouth.name = 'mouth'; eyes[0].name = 'eyeL'; eyes[1].name = 'eyeR';
  let talk = 0;
  function update(dt, t, playerPos) {
    body.rotation.z = Math.sin(t * 0.9) * 0.03;
    finger.rotation.z = Math.sin(t * 1.3) * 0.05;
    finger.rotation.x = Math.sin(t * 0.7) * 0.04;
    // mruganie
    const blink = (t % 4) < 0.12 ? 0.1 : 1;
    eyes[0].scale.y = eyes[1].scale.y = 0.6 * blink;
    talk = Math.max(0, talk - dt);
    mouth.scale.y = talk > 0 ? 1 + Math.abs(Math.sin(t * 18)) * 4 : 1;
    // patrzy na gracza
    const want = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
    let d = want - root.rotation.y;
    d = Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(d), Math.cos(d))));
    finger.rotation.y += (d - finger.rotation.y) * Math.min(1, dt * 2);
  }
  function speak(seconds = 2) { talk = seconds; }
  return { root, update, speak };
}

// ================= ANIME DZIEWCZYNA (Magic Beach Motel) =================
// TYMCZASOWO (prośba #86): WomanBikini003 z Sonic Adventure DX (z ZIP-ów użytkownika) w białym bikini, z czarnymi włosami —
// potem podmiana na własny model. Co kilka sekund zaciąga się e-papierosem eGo AIO i puszcza chmurę (smoke = Smoke z bong.js).
export function createAnimeGirl(smoke, vapeColor = 0x40e0ff, seed = 0) {
  const p = saPerson('WomanBikini003', 1.98 * (0.97 + (seed % 3) * 0.03), 0.64);
  const { root, body, head, legs } = p;
  const arms = p.arms.map((sh, i) => ({ sh, elbow: p.elbows[i] }));
  const vape = makeVape(vapeColor, seed % 2 ? 0xb8bcc0 : 0xffffff);
  vape.scale.setScalar(0.85 / root.scale.x);
  vape.position.set(0, saHandY(arms[1].elbow), 0.03);
  vape.rotation.x = Math.PI / 2;      // ustnikiem w stronę buzi, gdy ręka jest podniesiona
  arms[1].elbow.add(vape);
  // (Godot szuka tych nazw: włosy i kosmyki animowane w starej dziewczynie — tu puste)
  const back = new THREE.Group(), locks = [new THREE.Group(), new THREE.Group()];
  head.add(back, ...locks);

  root.name = 'girl'; back.name = 'hairBack'; locks[0].name = 'lockL'; locks[1].name = 'lockR';
  vape.userData.glow.name = 'glow';
  // ---------- zachowanie: rozglądanie się, vapowanie, chmura ----------
  const phase0 = seed * 2.3;
  let cycle = 3 + seed * 1.7;   // odliczanie do następnego bucha
  let state = 'idle', st = 0;
  const mouth = new THREE.Vector3();
  function update(dt, t, playerPos) {
    // lekkie kołysanie i włosy
    body.rotation.z = Math.sin(t * 0.8 + phase0) * 0.025;
    back.rotation.x = Math.sin(t * 1.3 + phase0) * 0.04;
    locks.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.7 + i + phase0) * 0.06; });
    legs[0].rotation.x = Math.sin(t * 0.8 + phase0) * 0.03;
    // patrzy na gracza, gdy jest blisko
    const dx = playerPos.x - root.position.x, dz = playerPos.z - root.position.z;
    let look = 0;
    if (dx * dx + dz * dz < 36) {
      look = Math.atan2(dx, dz) - root.rotation.y;
      look = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(look), Math.cos(look))));
    }
    head.rotation.y += (look - head.rotation.y) * Math.min(1, dt * 3);
    // cykl vapowania: idle → podnieś → zaciągnij → opuść → wydech
    st += dt;
    if (state === 'idle' && (cycle -= dt) <= 0) { state = 'up'; st = 0; }
    else if (state === 'up' && st > 0.5) { state = 'hit'; st = 0; }
    else if (state === 'hit' && st > 1.4) { state = 'down'; st = 0; }
    else if (state === 'down' && st > 0.4) { state = 'exhale'; st = 0; }
    else if (state === 'exhale' && st > 1.8) { state = 'idle'; st = 0; cycle = 4 + Math.random() * 5; }
    const k = state === 'up' ? st / 0.5 : state === 'hit' ? 1 : state === 'down' ? 1 - st / 0.4 : 0;
    arms[1].sh.rotation.x = -1.0 * k;
    arms[1].sh.rotation.z = 0.12 - 0.35 * k;
    arms[1].elbow.rotation.x = -2.0 * k;
    arms[0].sh.rotation.x = Math.sin(t * 0.8 + phase0) * 0.05;
    vape.userData.glow.color.setHex(state === 'hit' && Math.sin(t * 30) > -0.3 ? 0xffffff : vapeColor);
    if (state === 'exhale' && st < 1.3 && Math.random() < dt * 30) {
      head.updateMatrixWorld();
      mouth.set(0, 0.1, 0.09).applyMatrix4(head.matrixWorld);
      const yaw = root.rotation.y + head.rotation.y;
      smoke.puff(mouth, new THREE.Vector3(Math.sin(yaw) * 0.8 + (Math.random() - 0.5) * 0.3, 0.25 + Math.random() * 0.2, Math.cos(yaw) * 0.8 + (Math.random() - 0.5) * 0.3), 0.12, 3.5, 2.2, 0xf4f8ff);
    }
  }
  return { root, update };
}

// ================= PŁACZKA „LATS LATS” =================
// Postać z rysunku użytkownika: wielkie czarne afro, okulary, groźne brwi, duże różowe usta, niebieska bluza.
// Siedzi skulona w kącie, obejmuje kolana, trzęsie się i płacze; nad głową stały dymek „lats lats”.
export function createCryingLady() {
  const skin = lam(0xf3d6b8), hair = lam(0x111111), blue = lam(0x1f9ad6), jeans = lam(0x2c3550);
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const pink = lam(0xeba6c4), tearM = new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.9 });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // tułów w bluzie, lekko pochylony do przodu
  // nadruk z bluzy szczycego (tekst + swoosh) na piersi; phiStart −π/2 → środek płótna wypada z przodu
  const print = printTex('#1f9ad6', '#14709e'); print.offset.y = 0.05;   // niżej — górę piersi zasłania broda
  const torso = outlined(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20, -Math.PI / 2), lam(0xffffff, { map: print, emissive: 0xffffff, emissiveMap: print, emissiveIntensity: 0.35 })));
  torso.scale.set(0.34, 0.42, 0.26);
  torso.position.set(0, 0.62, -0.05); torso.rotation.x = 0.25;
  body.add(torso);
  // kolana pod brodą (dżinsy) i stopy
  for (const s of [-1, 1]) {
    const thigh = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 4, 8), jeans));
    thigh.position.set(0.12 * s, 0.42, 0.22); thigh.rotation.x = -0.9;
    body.add(thigh);
    const shin = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 4, 8), jeans));
    shin.position.set(0.12 * s, 0.3, 0.47); shin.rotation.x = 0.35;
    body.add(shin);
    const foot = outlined(ball(0.1, lam(0x222222), 1, 0.6, 1.5));
    foot.position.set(0.12 * s, 0.06, 0.58);
    body.add(foot);
    // ręce obejmują kolana
    const arm = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 4, 8), blue));
    arm.position.set(0.3 * s, 0.68, 0.22); arm.rotation.set(-1.25, 0, -0.35 * s);
    body.add(arm);
    body.add(ball(0.055, skin).translateX(0.06 * s).translateY(0.5).translateZ(0.66));   // dłonie splecione na goleniach
  }

  // głowa
  const head = new THREE.Group();
  head.position.set(0, 1.12, 0.08);
  body.add(head);
  head.add(outlined(ball(0.2, skin, 0.95, 1.1, 0.95)));
  // afro: chmura czarnych kul dookoła i nad głową
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, r = 0.25 + (i % 3) * 0.03;
    const b = outlined(ball(0.14 + (i % 4) * 0.02, hair), 1.04);
    b.position.set(Math.cos(a) * r, 0.12 + Math.sin(a) * r * 0.75, -0.08 - Math.abs(Math.sin(a * 2)) * 0.04);
    if (b.position.y < -0.05) b.position.z -= 0.08;   // dół afro schowany za twarzą
    head.add(b);
  }
  for (let i = 0; i < 6; i++) head.add(outlined(ball(0.17, hair), 1.04).translateX((i - 2.5) * 0.09).translateY(0.28).translateZ(-0.02 - (i % 2) * 0.06));
  // okulary: dwie oprawki + mostek
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 16), black);
    lens.position.set(0.075 * s, 0.03, 0.19);
    lens.scale.set(1.15, 0.8, 1);
    head.add(lens);
    head.add(ball(0.016, black).translateX(0.075 * s).translateY(0.025).translateZ(0.19));   // oko
    // groźne brwi skośne do środka
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.02), black);
    brow.position.set(0.075 * s, 0.11, 0.185); brow.rotation.z = 0.35 * s;
    head.add(brow);
  }
  head.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.01), black).translateY(0.04).translateZ(0.2));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 6), skin);
  nose.position.set(0, -0.03, 0.2); nose.rotation.x = Math.PI / 2 - 0.3;
  head.add(nose);
  // wielkie różowe usta
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.12, 0.17);
  head.add(mouth);
  mouth.add(outlined(ball(0.075, pink, 1, 0.38, 0.5), 1.1).translateY(0.018));
  mouth.add(outlined(ball(0.075, pink, 1, 0.42, 0.5), 1.1).translateY(-0.018));
  mouth.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.008, 0.01), black).translateZ(0.035));
  // golf bluzy pod brodą
  head.add(outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.12, 10), blue)).translateY(-0.23));

  // łzy: kapią spod okularów, lecą w dół i się powtarzają
  const tears = [];
  for (let i = 0; i < 4; i++) {
    const t = ball(0.022, tearM, 1, 1.4, 1);
    head.add(t);
    tears.push({ m: t, s: i % 2 ? 1 : -1, ph: i * 0.37 });
  }

  // dymek „lats lats” (stały, zawsze nad głową)
  // dymek z tekstem (say() zmienia napis — licznik pocieszeń w main.js)
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 128;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  function say(text) {
    const g = cv.getContext('2d'), w = cv.width;
    g.clearRect(0, 0, w, 128);
    g.font = 'bold 44px "Comic Sans MS", sans-serif';
    let lines = [text], size = 44;
    if (g.measureText(text).width > w - 60) {   // dłuższy tekst: dwie linijki mniejszą czcionką
      const ws = text.split(' '); let best = [text, ''], bestW = Infinity;
      g.font = `bold ${size = 26}px "Comic Sans MS", sans-serif`;
      for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), mw = Math.max(g.measureText(a).width, g.measureText(b).width); if (mw < bestW) { bestW = mw; best = [a, b]; } }
      lines = best;
    }
    const bw = Math.min(w - 16, Math.max(200, Math.max(...lines.map(l => g.measureText(l).width)) + 44)), x0 = (w - bw) / 2;
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 5;
    g.beginPath(); g.roundRect(x0, 6, bw, 88, 22); g.moveTo(w / 2 - 14, 93); g.lineTo(w / 2 - 2, 120); g.lineTo(w / 2 + 16, 93); g.fill(); g.stroke();
    g.fillRect(w / 2 - 12, 88, 26, 8);
    g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, w / 2, lines.length === 1 ? 52 : 34 + i * 34, bw - 24));
    tex.needsUpdate = true;
  }
  say('lats lats');
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  bubble.scale.set(1.95, 0.65, 1); bubble.position.y = 2.0; bubble.renderOrder = 11;
  root.add(bubble);

  root.name = 'cryingLady'; body.name = 'body'; head.name = 'head'; mouth.name = 'mouth';
  function update(dt, t) {
    // szloch: drżenie ramion i kiwanie głową
    const sob = Math.max(0, Math.sin(t * 2.2));
    body.position.y = Math.abs(Math.sin(t * 22)) * 0.012 * sob;
    head.rotation.x = 0.15 + Math.sin(t * 2.2) * 0.08;
    head.rotation.z = Math.sin(t * 1.1) * 0.06;
    mouth.scale.y = 1 + sob * 0.6;
    bubble.position.y = 2.0 + Math.sin(t * 3) * 0.04;
    for (const x of tears) {
      const k = ((t * 0.9 + x.ph) % 1);
      x.m.position.set(0.1 * x.s, -0.02 - k * 0.35, 0.17 - k * 0.02);
      x.m.visible = k < 0.9;
    }
  }
  return { root, update, say };
}
