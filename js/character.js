// Model 3D postaci 1:1 z rysunku reference/postac.png.
// Wymiary wzięte z rysunku (640 px wysokości = 1.45 m, 1 px ≈ 0.00227 m).
// Twarz to wycinek rysunku (assets/twarz.png) rzutowany płasko na przód głowy,
// więc z przodu postać wygląda dokładnie jak na obrazku.
// Postać patrzy w +Z (lokalnie). Pozycja grupy = stopy.
import * as THREE from 'three';
import { imageTexture } from './textures.js?v=2612142000';
import { buildHoodie } from './hoodie.js?v=2612142000';

const CYAN = 0x00ffff;    // dokładnie jak w Paincie
const BLACK = 0x000000;
const GRAY = 0x8c8c8c;

// emissive = kolory prawie płaskie i jaskrawe jak w Paincie, ale z lekkim cieniowaniem 3D
const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.55, ...extra });
const outlineBlack = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
const outlineGray = new THREE.MeshBasicMaterial({ color: GRAY, side: THREE.BackSide });

// kontur jak w rysunku z Painta (odwrócona skorupa)
function outline(mesh, mat = outlineBlack, s = 1.07) {
  const o = new THREE.Mesh(mesh.geometry, mat);
  o.scale.setScalar(s);
  mesh.add(o);
  return mesh;
}

// Wymiary głowy (elipsoida): środek 1.03 m, sięga od brody 0.61 do czubka włosów 1.45
const HEAD_C = 1.03, HEAD_RX = 0.46, HEAD_RY = 0.42, HEAD_RZ = 0.40;
const NECK = 0.62;

function buildHead() {
  const g = new THREE.Group();
  g.scale.set(HEAD_RX, HEAD_RY, HEAD_RZ);

  // przód: półkula z twarzą rzutowaną płasko (u = x, v = y)
  const front = new THREE.SphereGeometry(1, 32, 24, 0, Math.PI);
  const pos = front.attributes.position, uv = front.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 1) / 2, (pos.getY(i) + 1) / 2);
  const faceTex = imageTexture('assets/twarz.png');
  g.add(new THREE.Mesh(front, new THREE.MeshLambertMaterial({ map: faceTex, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: 0.55 })));

  // tył: czarne włosy
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16, Math.PI, Math.PI), lambert(BLACK)));

  // kontur całej głowy
  const o = new THREE.Mesh(new THREE.SphereGeometry(1.035, 24, 16), outlineBlack);
  g.add(o);
  return g;
}

// Długie włosy: otwarty "lejek" z tyłu i po bokach, rozszerzający się w dół, z postrzępionymi końcówkami
function buildLongHair() {
  const top = HEAD_C - NECK, bottom = 0.38 - NECK, h = top - bottom;
  const open = 0.95; // połowa kąta wycięcia z przodu (na twarz i ciało)
  const geo = new THREE.CylinderGeometry(0.455, 0.56, h, 22, 3, true, open, Math.PI * 2 - open * 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < -h / 2 + 0.001) {
      // zygzak na dole (co drugi wierzchołek wyżej)
      const ang = Math.atan2(pos.getX(i), pos.getZ(i));
      const k = Math.round((ang + Math.PI) / (Math.PI * 2 / 22));
      if (k % 2) pos.setY(i, y + 0.11);
    }
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, lambert(BLACK, { side: THREE.DoubleSide }));
  m.position.y = (top + bottom) / 2;
  m.scale.z = 0.92;
  return m;
}

// Ucho: płaska kropla, węższa u góry, szersza na dole
function buildEar(side) {
  const geo = new THREE.SphereGeometry(1, 14, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const taper = y > 0 ? 1 - y * 0.45 : 1 + y * 0.1;
    pos.setX(i, pos.getX(i) * taper);
  }
  geo.computeVertexNormals();
  const ear = outline(new THREE.Mesh(geo, lambert(CYAN)), outlineBlack, 1.06);
  ear.scale.set(0.12, 0.42, 0.055);
  ear.position.set(0.05 * side, -0.37, 0);
  return ear;
}

// łyżwa: but, cholewka, sznurówki, płoza z płozą-łukiem na przodzie (wspólne geometrie)
let skateParts = null;
function makeSkate() {
  if (!skateParts) {
    const boot = new THREE.MeshLambertMaterial({ color: 0x1a1a1e }), lace = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }), blade = new THREE.MeshPhongMaterial({ color: 0xd8dde4, specular: 0xffffff, shininess: 90 });
    // współrzędne biodra: noga to walec y −0,12…0 — cholewka go obejmuje, but zastępuje stopę, płoza pod spodem
    const pad = new THREE.MeshLambertMaterial({ color: 0x3a3a40 });
    skateParts = [
      [new THREE.CylinderGeometry(0.1, 0.106, 0.18, 14), boot, 0, -0.08, 0],                     // cholewka na całą nogę
      [new THREE.CylinderGeometry(0.108, 0.108, 0.035, 14), pad, 0, 0.012, 0],                   // wyściółka u góry
      [new THREE.BoxGeometry(0.17, 0.09, 0.22), boot, 0, -0.165, 0.035],                         // but
      [new THREE.SphereGeometry(1, 12, 8).scale(0.085, 0.05, 0.07), boot, 0, -0.165, 0.145],     // zaokrąglony nosek
      [new THREE.BoxGeometry(0.16, 0.025, 0.06), pad, 0, -0.2, -0.065],                          // obcas
      [new THREE.BoxGeometry(0.025, 0.012, 0.13), lace, 0, -0.118, 0.105],                       // język
      ...[-0.03, -0.065, -0.1].map(y => [new THREE.BoxGeometry(0.1, 0.012, 0.012), lace, 0, y, 0.102]),   // sznurowanie na cholewce
      ...[0.06, 0.1].map(z => [new THREE.BoxGeometry(0.13, 0.012, 0.012), lace, 0, -0.118, z]),          // sznurowanie na bucie
      [new THREE.BoxGeometry(0.03, 0.05, 0.04), blade, 0, -0.232, 0.12],                         // mocowanie płozy (przód)
      [new THREE.BoxGeometry(0.03, 0.05, 0.04), blade, 0, -0.232, -0.06],                        // (tył)
      [new THREE.BoxGeometry(0.014, 0.028, 0.36), blade, 0, -0.268, 0.03],                       // płoza
      [new THREE.TorusGeometry(0.035, 0.007, 4, 8, Math.PI / 2).rotateY(Math.PI / 2), blade, 0, -0.247, 0.205],   // podwinięty czubek
    ];
  }
  const g = new THREE.Group();
  for (const [geo, m, x, y, z] of skateParts) { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); g.add(me); }
  return g;
}

// ---------- skin „postac” (reference/postac.png) ----------
function buildPostac(body) {
  const skin = lambert(CYAN);
  const black = lambert(BLACK);

  // --- krótkie nóżki i stopy rozstawione na boki (jak na rysunku) ---
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(0.1 * s, 0.17, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.12, 8), skin);
    leg.position.y = -0.06;
    const foot = outline(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), skin), outlineBlack, 1.08);
    foot.scale.set(0.15, 0.06, 0.1);
    foot.position.set(0.06 * s, -0.12, 0.02);
    foot.rotation.y = 0.45 * s;
    hip.add(leg, foot);
    body.add(hip);
    legs.push(hip);
  }

  // --- czarna sukienka z szarym konturem i szarym dołem ---
  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, 0.5, 14), black);
  dress.add(new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.255, 0.5, 14, 1, true), outlineGray)); // kontur bez denka
  dress.position.y = 0.165 + 0.25;
  body.add(dress);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 4, 20), new THREE.MeshBasicMaterial({ color: GRAY }));
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.175;
  body.add(hem);

  // --- ręce: czarne rękawy przy bokach, z szarym konturem (dłoni na rysunku nie widać) ---
  const arms = [], hands = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(0.12 * s, 0.58, 0);
    const sleeve = outline(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8), black), outlineGray, 1.15);
    sleeve.position.y = -0.15;
    sh.add(sleeve);
    // dłoń (jak rękawiczka Mario) — widać ją tylko w ruchach akcji, w spoczynku chowa się w rękawie jak na rysunku
    const hand = outline(new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), skin), outlineBlack, 1.12);
    hand.position.y = -0.31;
    hand.scale.setScalar(0.001);
    sh.add(hand);
    hands.push(hand);
    sh.rotation.z = 0.35 * s;
    body.add(sh);
    arms.push(sh);
  }

  // --- głowa ---
  const head = new THREE.Group();
  head.position.y = NECK;
  body.add(head);
  const skull = buildHead();
  skull.position.y = HEAD_C - NECK;
  head.add(skull);
  head.add(buildLongHair());

  // mały kosmyk sterczący z prawej strony (jest na rysunku)
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 5), black);
  tuft.position.set(0.5, HEAD_C - NECK - 0.12, 0.05);
  tuft.rotation.z = -1.2;
  head.add(tuft);

  // uszy — przyczepione do górnych rogów głowy, zwisają na zewnątrz włosów
  const ears = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.4 * s, 1.33 - NECK, -0.02);
    p.add(buildEar(s));
    p.rotation.z = 0.22 * s;
    head.add(p);
    ears.push(p);
  }

  return {
    legs, arms, hands, head, ears,
    earMode: 'hang',        // długie uszy zwisają i dyndają
    armBias: 0,             // dodatkowe odwiedzenie rąk w spoczynku
    stretch: true,          // ręce rozłożone na boki wydłużają się (inaczej giną we włosach)
    alwaysHands: true,      // dłonie zawsze widoczne (takie jak w animacji skoku — prośba użytkownika)
    restFwd: -0.55,         // w spoczynku/chodzie ręce lekko do przodu, żeby dłonie nie chowały się za włosami
    starY: HEAD_C - NECK + 0.5,
    mouth: new THREE.Vector3(0, HEAD_C - 0.27, HEAD_RZ * 0.85),
  };
}

// ---------- skin „kotka” (reference/postac2.png) — postać osób dołączających do lobby ----------
// Wymiary z rysunku: 1 px = 0.0032 m, środek postaci x = 400 px, ziemia y = 563 px (od czubków uszu do butów ≈ 1.46 m).
// Kolory dokładnie z Painta. Twarz (assets/twarz2.png) i fartuch z plamami (assets/fartuch.png) to wycinki rysunku.
const KS = 0.0032;
const kx = (px) => (px - 400) * KS, ky = (py) => (563 - py) * KS;
const K_GREEN = 0x91ff91, K_PINK = 0xffbfff, K_WHITE = 0xffffff;
const K_NECK = 0.66;

function buildKotka(body) {
  const green = lambert(K_GREEN), pink = lambert(K_PINK, { side: THREE.DoubleSide }), white = lambert(K_WHITE);

  // --- nogi (zielone) i białe buty ---
  const legs = [];
  const legTop = ky(498), legBot = ky(533);
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(0.1 * s, legTop, 0);
    const leg = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.105, legTop - legBot, 10), green), outlineBlack, 1.06);
    leg.position.y = -(legTop - legBot) / 2;
    const shoe = outline(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), white), outlineBlack, 1.07);
    shoe.scale.set(0.135, legBot / 2 + 0.005, 0.15);
    shoe.position.set(0.035 * s, -(legTop - legBot) - legBot / 2, 0.02);
    hip.add(leg, shoe);
    body.add(hip);
    legs.push(hip);
  }

  // --- tułów: biała koszulka (od pasa do szyi), z przodu błękitny fartuch z plamami ---
  const tBot = ky(498), tTop = ky(350), rBot = 0.17, rTop = 0.1;
  const torso = outline(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, tTop - tBot, 16), white), outlineBlack, 1.05);
  torso.position.y = (tTop + tBot) / 2;
  body.add(torso);
  const rAt = (y) => rBot + (rTop - rBot) * (y - tBot) / (tTop - tBot);
  {
    // siatka dopasowana do trapezu fartucha z rysunku (góra x 350..422 px, dół 340..443 px, y 405..500 px)
    const NX = 10, NY = 6, pos = [], uv = [], idx = [];
    for (let j = 0; j <= NY; j++) {
      const v = j / NY, py = 405 + 95 * (1 - v);
      const l = 340 + (350 - 340) * v, r = 443 + (422 - 443) * v;
      const y = ky(py), rad = rAt(y) + 0.012;
      for (let i = 0; i <= NX; i++) {
        const px = l + (r - l) * i / NX, x = kx(px);
        pos.push(x, y, Math.sqrt(Math.max(0, rad * rad - x * x)));
        uv.push((px - 338) / 107, 1 - (py - 405) / 95);
      }
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const tex = imageTexture('assets/fartuch.png');
    body.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55 })));
  }

  // --- ręce: białe rękawy, zielone dłonie; prawa z kciukiem w górę, lewa zaciśnięta ---
  const arms = [], hands = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(0.11 * s, ky(362), 0);
    const sleeve = outline(new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.2, 4, 8), white), outlineBlack, 1.15);
    sleeve.position.y = -0.14;
    sh.add(sleeve);
    const hand = new THREE.Group();
    hand.position.y = -0.29;
    const palm = outline(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), green), outlineBlack, 1.1);
    palm.scale.set(0.06, 0.07, 0.05);
    hand.add(palm);
    if (s === -1) {
      // kciuk w górę (przy rękach w spoczynku wskazuje pionowo do góry, jak na rysunku)
      const thumb = outline(new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.06, 4, 6), green), outlineBlack, 1.2);
      thumb.rotation.z = 0.93;
      thumb.position.set(-0.8 * 0.08, 0.6 * 0.08, 0);
      hand.add(thumb);
    }
    sh.add(hand);
    hands.push(hand);
    sh.rotation.z = 0.93 * s;
    body.add(sh);
    arms.push(sh);
  }

  // --- głowa: twarz z rysunku, wielkie różowe włosy (czubek + boki z postrzępionym dołem), kocie uszy ---
  const head = new THREE.Group();
  head.position.y = K_NECK;
  body.add(head);
  const rel = (y) => y - K_NECK;

  const faceGeo = new THREE.SphereGeometry(1, 32, 24, 0, Math.PI);
  {
    const p = faceGeo.attributes.position, u = faceGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + 1) / 2, (p.getY(i) + 1) / 2);
  }
  const faceTex = imageTexture('assets/twarz2.png');
  const face = new THREE.Mesh(faceGeo, new THREE.MeshLambertMaterial({ map: faceTex, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: 0.55 }));
  face.scale.set(0.224, 0.213, 0.2);
  face.position.set(0, rel(ky(281.5)), 0.12);
  head.add(face);

  const HC = 1.0, HRX = 0.425, HRY = 0.38, HRZ = 0.36;
  const cap = Math.acos((1.11 - HC) / HRY);   // włosy z przodu kończą się nad twarzą (grzywka jest na teksturze twarzy)
  const dome = new THREE.Group();
  dome.position.y = rel(HC);
  dome.scale.set(HRX, HRY, HRZ);
  dome.add(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16, Math.PI, Math.PI), pink));          // tył
  dome.add(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI, 0, cap), pink));        // przód nad twarzą
  dome.add(new THREE.Mesh(new THREE.SphereGeometry(1.035, 24, 16), outlineBlack));
  head.add(dome);
  {
    // boki i tył włosów do ramion, z przodu wycięcie na twarz, dół w zygzak
    const top = HC, bottom = ky(377), h = top - bottom, open = 0.6, SEG = 22;
    const geo = new THREE.CylinderGeometry(HRX, 0.44, h, SEG, 3, true, open, Math.PI * 2 - open * 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < -h / 2 + 0.001) {
        const ang = Math.atan2(p.getX(i), p.getZ(i));
        if (Math.round((ang + Math.PI) / (Math.PI * 2 / SEG)) % 2) p.setY(i, y + 0.17);
      }
    }
    geo.computeVertexNormals();
    const curtain = new THREE.Mesh(geo, pink);
    curtain.position.y = rel((top + bottom) / 2);
    curtain.scale.z = HRZ / HRX;
    head.add(curtain);
  }

  // kocie uszy: zielone trójkąty z czarnym konturem na górnych rogach włosów
  const ears = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.305 * s, rel(1.285), 0);
    const shape = new THREE.Shape([new THREE.Vector2(0.095 * s, 0.165), new THREE.Vector2(-0.065 * s, 0.065), new THREE.Vector2(0.065 * s, -0.065)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
    geo.translate(0, 0, -0.02);
    const ear = new THREE.Mesh(geo, green);
    const o = new THREE.Mesh(geo, outlineBlack);
    o.scale.setScalar(1.14); o.position.set(-0.004 * s, -0.012, 0);
    p.add(ear, o);
    head.add(p);
    ears.push(p);
  }

  return {
    legs, arms, hands, head, ears,
    earMode: 'cat', armBias: 0.45, stretch: false, alwaysHands: true,
    starY: rel(1.55),
    mouth: new THREE.Vector3(0, ky(312), 0.3),
  };
}

export function createCharacter(skinName = 'postac') {
  const root = new THREE.Group();
  const squashG = new THREE.Group();   // zgniatanie przy lądowaniu — liczone od stóp, więc stopy zostają na ziemi
  root.add(squashG);
  const pivot = new THREE.Group();     // obroty całego ciała (salta) wokół środka
  pivot.position.y = 0.65;
  squashG.add(pivot);
  const body = new THREE.Group();
  body.position.y = -0.65;
  pivot.add(body);

  // gwiazdki krążące nad głową po uderzeniu w ścianę (jak u oszołomionego Mario)
  const stars = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xffe030 }));
    const a = i / 3 * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
    stars.add(s);
  }
  stars.visible = false;
  pivot.rotation.order = 'YXZ';   // skręt tułowia (ciosy, obrót) → salto przód/tył → salto w bok

  // części ciała zależą od skina; setSkin podmienia je w miejscu (root/body zostają te same)
  let P, legs, arms, hands, head, ears;
  let skin = null;
  function setSkin(name) {
    if (name === skin) return;
    skin = name;
    for (const c of [...body.children]) body.remove(c);
    P = name === 'kotka' ? buildKotka(body) : buildPostac(body);
    ({ legs, arms, hands, head, ears } = P);
    stars.position.y = P.starY;
    head.add(stars);
    if (hoodieOn) attachHoodie();
  }
  // bluza ze zdjęcia (hoodie.js): tułów na ciało, rękawy na ramiona; po zmianie skina doczepia się na nowo
  let hoodie = null, hoodieOn = false;
  function attachHoodie() { body.add(hoodie.torso); hoodie.sleeves.forEach((s, i) => arms[i].add(s)); }
  function setHoodie(on) {
    if (!!on === hoodieOn) return;
    hoodieOn = !!on;
    if (on) { hoodie ||= buildHoodie(); attachHoodie(); }
    else { hoodie.torso.removeFromParent(); hoodie.sleeves.forEach(s => s.removeFromParent()); }
  }
  setSkin(skinName);

  // ---------- animacje (wzorowane klatka po klatce na filmie "super mario 64 all moves") ----------
  let walkPhase = 0;
  let skPhase = 0, skZL = 0, skZR = 0, spinV = 0, spinA = 0;   // spinV/spinA: piruet (prędkość, kąt obrotu tułowia)   // łyżwy: faza odepchnięć, odchylenie nóg na boki
  let squash = 0;
  let wasGround = true;
  let crawlBlend = 0;   // 0 = stoi, 1 = na czworaka (płynne przejście)
  let ragAngle = 0;     // obrót ciała przy ragdollu (koziołki w powietrzu → leżenie na plecach)
  let bonkAngle = 0;    // koziołki w tył po odbiciu od ściany
  // aktualna poza (płynnie dociągana do docelowej, żeby ruchy nie skakały)
  // sL/sR, kL/kR = rozciągnięcie rąk/nóg (kreskówkowo jak w Mario 64 — inaczej czarne rękawy giną we włosach)
  const cur = { aL: 0, aR: 0, oL: 0.35, oR: 0.35, lL: 0, lR: 0, lean: 0, headTilt: 0, headYaw: 0, lift: 0, sL: 1, sR: 1, kL: 1, kR: 1, hand: 0 };
  // stany "spokojne": dłonie schowane w rękawach (postać wygląda jak na rysunku)
  const REST = ['idle', 'crouch', 'crawl', 'crouchslide', 'land', 'getup', 'vomit', 'ragdoll'];
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
  const jab = (time, dur) => Math.sin(Math.PI * clamp01(time / dur));   // 0 → 1 → 0 (wyprowadzenie ciosu)

  function animate(p, dt, t) {
    const st = p.state;
    const sp = Math.abs(p.speed);
    const T = p.stateTime;
    // poza docelowa: aL/aR = ręce (ujemne = do przodu/w górę), oL/oR = odwiedzenie rąk na boki,
    // lL/lR = nogi (ujemne = do przodu), lean = pochylenie (+ do przodu), flip/roll/twist = obroty całego ciała
    let aL = 0, aR = 0, oL = 0.35, oR = 0.35, lL = 0, lR = 0;
    let bob = 0, lean = 0, headTilt = 0, headYaw = 0, lift = 0;
    let flip = 0, roll = 0, twist = 0, sy = 1, lying = 0, snap = false;
    let sL = 0, sR = 0, kL = 1, kR = 1;   // sL/sR = dodatkowe wydłużenie rąk (np. cios); rozłożenie na boki dodaje samo

    if (p.onGround && !wasGround) squash = 1;
    wasGround = p.onGround;
    squash = Math.max(0, squash - dt * 6);

    if (st === 'walk' && p.marioRun) {
      // prośba #128: bieg jak u Mario (Śnieżne Wzgórze): chód drobnymi krokami → bieg z wysokimi kolanami i zgiętymi
      // łokciami, odbicie przy każdym kroku → sprint (po rozpędzie): mocno pochylona, ręce wyrzucone do tyłu, szybkie nogi
      const dash = Math.min(1, Math.max(0, (p.runT || 0) - 0.9)), run = Math.min(1, Math.max(0, (sp - 2.5) / 4));
      walkPhase += dt * (5 + Math.min(sp, 12) * 1.5 + dash * 4);
      const s = Math.sin(walkPhase), c = Math.cos(walkPhase), amp = Math.min(1, sp / 2.5);
      lL = s * (0.55 + 0.6 * run) * amp; lR = -lL;
      lift = Math.max(0, -s) * 0.06 * run;                              // kolano do góry
      aL = -s * (0.45 + 0.65 * run) * amp * (1 - dash); aR = -aL;
      oL = oR = 0.35 + 0.25 * run;                                      // łokcie lekko na boki
      if (dash > 0) { aL += dash * 1.15; aR += dash * 1.15; oL += dash * 0.35; oR += dash * 0.35; }   // sprint: ręce do tyłu
      bob = Math.abs(c) * (0.03 + 0.07 * run) * amp;                    // podskok co krok
      lean = 0.06 * amp + 0.16 * run + 0.22 * dash;
      headTilt = -0.08 * run - 0.12 * dash;                             // głowa patrzy przed siebie mimo pochylenia
      sy = 1 - Math.abs(c) * 0.04 * run;                                 // lekkie spłaszczenie przy lądowaniu stopy
      snap = true;
    } else if (st === 'walk') {
      // chód/bieg (stara animacja — użytkownik woli ją od biegu "jak Mario"): nogi i ręce na zmianę
      walkPhase += dt * (4 + Math.min(sp, 15) * 1.6);
      const amp = Math.min(1, sp / 6);
      const s = Math.sin(walkPhase);
      lL = s * 0.9 * amp; lR = -lL;
      aL = -s * 0.7 * amp; aR = -aL;
      bob = Math.abs(Math.cos(walkPhase)) * 0.05 * amp;
      lean = 0.1 * amp + Math.min(0.3, Math.max(0, sp - 9) * 0.03);   // rozpęd w mieście (powyżej zwykłego biegu): mocniej pochylona
      snap = true;
    } else if (st === 'skate' || st === 'skateAir' || st === 'skateGrab' || st === 'skateGrind' || st === 'skateManual') {
      // deskorolka (skate.js): postać stoi bokiem na desce (stopy wzdłuż deski)
      const bal = p.balance || 0;
      if (st === 'skate') {
        sy = 0.93; lean = 0.08; oL = oR = 0.75; aL = aR = -0.15;
        if (p.skatePush) { walkPhase += dt * 9; lR = Math.sin(walkPhase) * 0.7; lean = 0.2; }
        bob = Math.sin(t * 3) * 0.006;
      } else if (st === 'skateAir') {
        sy = 0.82; lL = lR = -0.9; oL = oR = 1.3; aL = aR = 0.3; lean = 0.1;
      } else if (st === 'skateGrab') {
        sy = 0.76; lean = 0.4; lL = lR = -1.1; aR = -1.7; oR = 0.25; aL = 0.4; oL = 1.7; sR = 0.4;
      } else if (st === 'skateGrind') {
        sy = 0.9; oL = oR = 1.6 + bal * 0.3; aL = aR = 0; twist = bal * 0.35; roll = bal * 0.25; lean = 0.1;
      } else {
        sy = 0.95; lean = -0.35; aL = aR = -1.1; oL = oR = 0.9; roll = bal * 0.3; lL = -0.2; lR = 0.25;
      }
    } else if (st === 'skid') {
      // zawracanie z poślizgiem: odchylona do tyłu, noga zaparta z przodu, ręce do przodu
      lean = -0.45; lL = -0.7; lR = 0.35; aL = aR = -0.9; oL = oR = 1.0; sy = 0.92;
    } else if (st === 'idle') {
      // oddycha i co chwilę rozgląda się na boki (jak Mario stojący w miejscu)
      bob = Math.sin(t * 2.5) * 0.01;
      sy = 1 + Math.sin(t * 2.5) * 0.008;
      if (T > 2) { const s = Math.sin((T - 2) * 0.9); headYaw = 0.7 * Math.sign(s) * Math.pow(Math.abs(s), 0.35) * clamp01(T - 2); }
      oL = oR = 0.38;
    } else if (st === 'crawl') {
      // czołganie: ręce i nogi na krzyż
      walkPhase += dt * (4 + sp * 4);
      lL = Math.sin(walkPhase) * 0.45; lR = -lL;
      aL = -Math.sin(walkPhase) * 0.45; aR = -aL;
      oL = oR = 0.15;
      bob = Math.abs(Math.cos(walkPhase)) * 0.025;
    } else if (st === 'sit') {
      // siedzi na krześle: nogi zgięte do przodu, ręce na kolanach, lekko odchylona
      lift = 0.12; lL = lR = -1.45; aL = aR = -0.55; oL = oR = 0.25; lean = -0.08;
      headTilt = Math.sin(t * 0.7) * 0.05; headYaw = Math.sin(t * 0.4) * 0.25;
      if (p.swingA !== undefined) {
        // huśtawka: ręce w górę na łańcuchach, w przód — nogi wyprostowane i odchylenie do tyłu, w tył — nogi pod siedzisko;
        // tułów przechyla się razem z łańcuchami
        const kick = p.swingV || 0;
        aL = aR = -2.6; oL = oR = 0.42;   // dłonie na łańcuchach po bokach głowy
        lL = lR = -1.35 - 0.45 * kick; kL = kR = 1 - 0.15 * Math.max(0, -kick);
        flip = -p.swingA; lean = -0.3 * kick;   // całe ciało obraca się z łańcuchami bez opóźnienia (lean jest wygładzany i odstawał od siedziska) headTilt = 0.25 * kick; headYaw = 0;
      }
      if (p.slideA !== undefined) {
        // zjeżdżalnia: nogi wyprostowane w dół rynny, plecy odchylone tym mocniej, im szybciej jedzie, ręce w górę („łiii”) i lekko machają
        const k = Math.min(1, p.slideA / 0.45);
        lL = lR = -1.5 + 0.15 * k; kL = kR = 1; lift = 0.08;
        lean = -0.12 - 0.55 * k; headTilt = -0.15 * k; headYaw = 0;
        aL = -2.3 - 0.4 * k + Math.sin(t * 9) * 0.15 * k; aR = -2.3 - 0.4 * k - Math.sin(t * 9) * 0.15 * k; oL = oR = 0.55 + 0.4 * k;
      }
      bob = Math.sin(t * 1.6) * 0.006;
      snap = true;
    } else if (st === 'lie') {
      // leży na leżaku: plecy na oparciu, nogi wyprostowane, ręce za głową
      flip = -1.3; lying = 0.6; lL = lR = 0.1; aL = aR = 0.15; oL = oR = 0.3;
      headTilt = 0.35; headYaw = Math.sin(t * 0.3) * 0.15; bob = Math.sin(t * 1.2) * 0.008;
      snap = true;
    } else if (st === 'ragdoll') {
      // odrzut od wybuchu: koziołki w tył z wymachującymi kończynami, potem leży na plecach i wstaje
      const RT = p.ragdollT;
      const getUp = clamp01((0.7 - p.busy) / 0.7);
      if (!p.onGround) ragAngle -= dt * 11;
      else {
        ragAngle = Math.atan2(Math.sin(ragAngle), Math.cos(ragAngle));
        let d = -Math.PI / 2 - ragAngle;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        ragAngle += d * Math.min(1, dt * 12);
      }
      flip = ragAngle * (1 - getUp);
      lying = p.onGround ? 1 - getUp : 0;
      if (p.onGround) {
        oL = oR = 1.5 + Math.sin(t * 6) * 0.08; lL = 0.35; lR = -0.35; headTilt = Math.sin(t * 3) * 0.1;
      } else {
        oL = oR = 2.2 + Math.sin(RT * 22) * 0.6; aL = aR = Math.sin(RT * 17) * 0.8; lL = Math.sin(RT * 25) * 0.9; lR = -lL;
      }
      snap = true;
    } else if (st === 'eat') {
      // jedzenie: obie ręce przy buzi, przeżuwanie
      aL = aR = -1.45; oL = oR = 0.12;
      bob = Math.abs(Math.sin(t * 14)) * 0.012;
      headTilt = 0.08 + Math.sin(t * 14) * 0.04;
    } else if (st === 'vape') {
      // e-papieros: prawa ręka przy buzi, potem głowa lekko do góry przy wydechu
      aR = -1.45; oL = oR = 0.12;
      if (p.vapeExhale ?? T > 1.5) { aR = -1.0; headTilt = -0.25; }   // wydech (main.js: po puszczeniu Q)
    } else if (st === 'vomit') {
      // wymiotowanie: pochylona, trzyma się za brzuch, falami
      lean = 0.55; headTilt = 0.3; aL = aR = -0.6; oL = oR = 0.2;
      bob = Math.max(0, Math.sin(t * 9)) * 0.04;
    } else if (st === 'ride' || st === 'pedal' || st === 'drive') {
      // na motorze/rowerze: siedzi pochylona, ręce na kierownicy; na rowerze nogi pedałują
      lean = 0.3; aL = aR = -1.25; oL = oR = 0.25;
      if (st === 'pedal') {
        // (prośba #102: nogi w rytmie korby BMX — dno.js ustawia p.crank; w sprincie i w locie na stojąco, mocniej pochylona)
        if (p.crank !== undefined) walkPhase = p.crank; else walkPhase += dt * Math.max(0, p.speed) * 2.2;
        const s = Math.sin(walkPhase) * 0.45;
        lL = -1.0 + s; lR = -1.0 - s;
        if (p.bikeStand) { lean = 0.55; aL = aR = -1.05; lL = -0.55 + s * 0.8; lR = -0.55 - s * 0.8; }
      } else lL = lR = -1.1;
      snap = true;
    } else if (st === 'climb') {
      // wspinanie: ręce w górę na szczeblach, na zmianę
      // na drabince: ręka i przeciwna noga sięgają wyżej na zmianę (p.climbPh = szczeble × π), tułów przy szczeblach, głowa patrzy w górę
      if (p.climbPh !== undefined) walkPhase = p.climbPh; else walkPhase += dt * Math.abs(p.vy) * 3;
      const s = Math.sin(walkPhase), up = Math.abs(Math.sin(walkPhase));
      aL = -2.45 - s * 0.45; aR = -2.45 + s * 0.45;          // wyciągnięta ręka sięga po wyższy szczebel
      lL = -0.35 + s * 0.75; lR = -0.35 - s * 0.75;          // przeciwna noga wchodzi stopień wyżej (zgięta do przodu)
      kL = 1 - Math.max(0, s) * 0.25; kR = 1 - Math.max(0, -s) * 0.25;
      oL = oR = 0.28; lean = 0.12 + up * 0.06; headTilt = -0.3; bob = up * 0.03;
    } else if (st === 'crouch' || st === 'crouchslide') {
      oL = oR = 0.15;
      bob = st === 'crouch' ? Math.sin(t * 2.5) * 0.008 : 0;
    } else if (st === 'jump') {
      // zwykły skok: jedna ręka w górę, kolano podciągnięte; przy opadaniu ręce na boki
      if (p.vy > 0) { aR = 0.4; oR = 2.4; aL = -0.5; oL = 0.9; lL = -0.9; lR = 0.3; lean = -0.08; }
      else { oL = oR = 1.3; aL = aR = -0.3; lL = -0.5; lR = 0.2; lean = 0.05; }
    } else if (st === 'double' || st === 'bounce') {
      // podwójny skok: obie ręce szeroko w górę ("wahoo!")
      aL = aR = 0.6; oL = oR = 2.3; lL = -0.6; lR = 0.4; lean = -0.1;
    } else if (st === 'fall') {
      // spadanie: ręce machają w górze
      oL = 1.7 + Math.sin(t * 14) * 0.3; oR = 1.7 - Math.sin(t * 14) * 0.3; aL = aR = 0.4;
      lL = Math.sin(t * 10) * 0.4; lR = -lL;
    } else if (st === 'wallkick') {
      // odbicie od ściany: najpierw przyklejona do ściany (skulona), potem wyskok z rozłożonymi rękami
      if (T < 0.12) { sy = 0.8; lL = lR = -0.8; aL = aR = -0.6; oL = oR = 1.2; lean = -0.2; }
      else { oL = oR = 2.2; aL = aR = 0.5; lL = -0.6; lR = 0.5; lean = -0.15; }
    } else if (st === 'triple') {
      // potrójny: salto w przód skulona, potem rozkłada ręce ("yahoo!")
      const k = T / 0.55;
      flip = ease(k) * Math.PI * 2;
      if (k < 1) { sy = 0.85; aL = aR = -1.3; oL = oR = 0.5; lL = lR = -1.5; }
      else { oL = oR = 2.1; aL = aR = 0.5; lL = -0.5; lR = 0.3; }
      snap = k < 1;
    } else if (st === 'backflip') {
      // salto w tył: ręce rozłożone, nogi podkurczone w połowie obrotu
      const k = T / 0.7;
      flip = -ease(k) * Math.PI * 2;
      oL = oR = 1.6; aL = aR = -0.3;
      lL = lR = -0.9 * Math.sin(Math.PI * clamp01(k));
      snap = k < 1;
    } else if (st === 'sideflip') {
      // salto w bok: obrót na boki z rozłożonymi rękami
      const k = T / 0.65;
      roll = ease(k) * Math.PI * 2;
      oL = oR = 1.8; lL = -0.4; lR = 0.4;
      snap = k < 1;
    } else if (st === 'longjump') {
      // długi skok: ciało poziomo, ręce wyciągnięte do przodu, nogi z tyłu, głowa patrzy przed siebie
      lean = 1.3; aL = aR = -2.8; oL = oR = 0.25; lL = 0.5; lR = 0.4; headTilt = -0.8; sL = sR = 0.5;
    } else if (st === 'dive') {
      // szczupak: rzut do przodu, ręce wyprostowane przed sobą
      lean = 1.45 * ease(T / 0.15); aL = aR = -3.0; oL = oR = 0.15; lL = lR = 0.15; headTilt = -0.9; sL = sR = 0.6;
    } else if (st === 'bellyslide') {
      // ślizg na brzuchu: leży płasko, ręce do przodu, nogi lekko w górze
      lean = Math.PI / 2; lift = -0.3; aL = aR = -3.0; oL = oR = 0.3; lL = lR = 0.4; headTilt = -1.0; sL = sR = 0.6;
      bob = Math.sin(t * 20) * 0.01 * Math.min(1, sp / 3);
    } else if (st === 'slidekick') {
      // wślizg w powietrzu: odchylona w tył, noga wyprostowana do przodu
      lean = -1.0; lL = -1.6; lR = -0.5; aL = aR = 0.6; oL = oR = 1.0; headTilt = 0.4; kL = 2.0;
    } else if (st === 'kickslide') {
      // jazda na pupie po wślizgu
      lean = -1.15; lift = -0.32; lL = -1.5; lR = -0.9; aL = aR = 0.7; oL = oR = 1.0; headTilt = 0.6; kL = 1.8;
    } else if (st === 'rollout') {
      // przewrót z ślizgu: szybkie salto w przód w kulce, potem ręce na boki
      const k = T / 0.45;
      flip = ease(k) * Math.PI * 2;
      if (k < 1) { sy = 0.78; aL = aR = -1.6; oL = oR = 0.4; lL = lR = -1.6; }
      else { oL = oR = 1.3; aL = aR = -0.3; lL = -0.4; lR = 0.2; }
      snap = k < 1;
    } else if (st === 'getup') {
      // podnoszenie się z ziemi
      sy = 0.85; lean = 0.25 * (1 - T / 0.35); oL = oR = 0.6; lL = lR = -0.3;
    } else if (st === 'punch1' || st === 'punch2') {
      // ciosy: prosty prawą, potem lewą, z obrotem tułowia
      const j = jab(T, 0.24), right = st === 'punch1';
      if (right) { aR = -1.65 * j; aL = 0.2; oR = 0.15; twist = -0.4 * j; sR = 0.7 * j; }
      else { aL = -1.65 * j; aR = 0.2; oL = 0.15; twist = 0.4 * j; sL = 0.7 * j; }
      lL = -0.3; lR = 0.3; lean = 0.12 * j;
      snap = true;
    } else if (st === 'kick') {
      // kopniak na koniec kombinacji: noga wysoko do przodu, ręce na boki, lekki podskok
      const j = jab(T, 0.4);
      lR = -1.7 * j; lL = 0.2 * j; lean = -0.3 * j; oL = oR = 1.3; aL = aR = -0.2; twist = 0.3 * j; lift = 0.08 * j; kR = 1 + 1.3 * j;
      snap = true;
    } else if (st === 'jumpkick') {
      // kopnięcie z wyskoku: noga wyprostowana do przodu
      const j = T < 0.35 ? 1 : Math.max(0.5, 1 - (T - 0.35) * 2);
      lR = -1.5 * j; lL = 0.4; oL = oR = 1.3; lean = -0.25 * j; kR = 1 + 1.1 * j;
    } else if (st === 'sweep') {
      // podcięcie (breakdance): przysiad i obrót z nogą wyciągniętą na bok
      twist = ease(T / 0.5) * Math.PI * 2; lean = 0.45; sy = 0.72; lift = -0.2;
      lR = -1.4; lL = -0.5; aL = aR = -0.6; oL = 0.4; oR = 1.2; kR = 2.0;
      snap = true;
    } else if (st === 'groundpound') {
      // ground pound: salto w przód w kulce, potem prosto w dół pupą, ręce w górze
      if (T < 0.3) { flip = ease(T / 0.3) * Math.PI * 2; sy = 0.8; aL = aR = -1.4; oL = oR = 0.5; lL = lR = -1.4; snap = true; }
      else { oL = oR = 2.0; aL = aR = 0.4; lL = lR = 0.1; lean = -0.15; }
    } else if (st === 'land') {
      sy = 0.75; oL = oR = 0.8; lL = lR = -0.3;
    } else if (st === 'bonk') {
      // odbicie od ściany: koziołkuje w tył, ręce i nogi latają
      bonkAngle -= dt * 12;
      flip = bonkAngle;
      oL = oR = 2.0 + Math.sin(t * 20) * 0.4; lL = Math.sin(t * 22) * 0.8; lR = -lL;
      snap = true;
    } else if (st === 'bonked') {
      // oszołomiona: siedzi na ziemi, trzyma się za głowę, głowa się kiwa, nad głową gwiazdki
      lean = -0.35; lift = -0.42; lL = lR = -1.45; aL = aR = -2.3; oL = oR = 0.7;
      headYaw = Math.sin(t * 5) * 0.3; headTilt = Math.sin(t * 3.5) * 0.15;
    } else if (st === 'smoke') {
      // trzyma bongo oburącz przy ustach → wydech z głową lekko do góry (czasy jak w bong.js)
      const hold = Math.min(1, T / 0.45, Math.max(0, (5.0 - T) / 0.6));
      aL = aR = -1.25 * hold;
      oL = oR = 0.35 * (1 - hold) + 0.12 * hold;
      if (T > 3.1 && T < 4.4) { headTilt = -0.22; bob = Math.sin(T * 6) * 0.008; }
    }
    if (st !== 'bonk') bonkAngle = 0;
    stars.visible = st === 'bonked';
    if (stars.visible) stars.rotation.y = t * 5;

    // płynne dociąganie pozy (przy szybkich ruchach i saltach — natychmiast)
    // ręce rozłożone na boki wydłużają się, żeby wystawały spod długich włosów
    const out = o => 1.0 * clamp01((o - 0.45) / 0.9);
    const hand = P.alwaysHands || !(REST.includes(st) || st === 'walk') ? 1 : 0;
    oL += P.armBias; oR += P.armBias;
    if (P.restFwd && (st === 'idle' || st === 'walk' || st === 'land')) { aL += P.restFwd; aR += P.restFwd; oL -= 0.1; oR -= 0.1; }
    // niesie przekąskę / napój z automatu (snacks.js, main.js): prawa ręka zgięta do przodu, przedmiot widać przed ciałem
    if (p.carry && !p.eating && !p.vaping && (st === 'idle' || st === 'walk' || st === 'land')) { aL = -1.3; oL = 0.4; }
    // trzyma pudło: obie ręce wyciągnięte przed siebie
    if (p.holding && (st === 'walk' || st === 'idle')) { aL = aR = -1.4; oL = oR = 0.2; }
    if (p.shoving > 0 && (st === 'walk' || st === 'idle')) { aL = aR = -1.5; oL = 0.5; oR = 0.5; lean = 0.25; }   // prośba #93: przepycha się przez klientów
    // telefon (phone.js): w prawej ręce (arms[0]); aparat = oburącz przed twarzą; selfie = ręka z telefonem
    // wyciągnięta do przodu, druga ręka pozuje (0 = „peace” przy twarzy, 1 = macha, 2 = ręka na biodrze)
    // e-papieros (main.js): prawa ręka przy buzi — można przy tym chodzić i skakać; wydech = głowa lekko w górę
    if (p.vaping && !p.phonePose) {
      aR = p.vaping === 'inhale' ? -1.45 : -1.0; oR = 0.12;
      if (p.vaping === 'exhale') headTilt = -0.25;
    }
    // megafon (main.js): prawa ręka (arms[0] = aL) trzyma go przed sobą; przy krzyku przy ustach, głowa i tułów pulsują w rytm słów
    if (p.mega && !p.phonePose && !p.vaping && !p.eating) {
      if (p.mega === 2) { aL = -1.5; oL = 0.1; headTilt = -0.12 + Math.sin(t * 19) * 0.07; lean = -0.06 + Math.abs(Math.sin(t * 9.5)) * 0.06; }
      else { aL = -0.85; oL = 0.2; }
    }
    // przekąski (snacks.js): prawa ręka = arms[0] (aL). hold2 = oburącz przed sobą (otwieranie), bite = do ust,
    // drink = do ust z głową w tył, chew = żucie, chew2 = balon z gumy, ahh = po napoju, toss = wyrzut opakowania
    const ea = p.eating;
    if (ea && !p.phonePose && !p.vaping) {
      if (ea === 'hold2') { aL = aR = -1.15; oL = oR = 0.1; headTilt = 0.18; }
      else if (ea === 'bite') { aL = -1.55; oL = 0.06; aR = -1.1; oR = 0.12; headTilt = 0.1 + Math.sin(t * 14) * 0.03; }
      else if (ea === 'drink') { aL = -1.75; oL = 0.06; aR = -0.3; headTilt = -0.4; }
      else if (ea === 'chew') { aL = -0.9; oL = 0.2; headTilt = 0.05 + Math.sin(t * 13) * 0.05; headYaw = Math.sin(t * 6.5) * 0.06; }
      else if (ea === 'chew2') { aL = -0.9; oL = 0.2; headTilt = -0.08; }
      else if (ea === 'ahh') { aL = -0.8; oL = 0.3; headTilt = -0.2; oR = 0.6; }
      else if (ea === 'toss') { aL = -2.3; oL = 0.7; lean = -0.05; }
    }
    // śnieżki (snow.js): scoop = schyla się i nabiera śnieg, roll = toczy kulkę w dłoniach, pat = ubija,
    // aim = zamach prawą ręką za głowę, throw = wyrzut do przodu
    const sn = p.snow;
    if (sn) {
      if (sn === 'scoop') { aL = aR = -0.35 + Math.sin(t * 10) * 0.08; oL = oR = 0.18; lean = 0.6; headTilt = 0.35; }
      else if (sn === 'roll') { aL = -1.15 + Math.sin(t * 13) * 0.22; aR = -1.15 - Math.sin(t * 13) * 0.22; oL = oR = 0.04; lean = 0.2; headTilt = 0.3; }
      else if (sn === 'pat') { aL = aR = -1.3; oL = oR = 0.02 + Math.abs(Math.sin(t * 22)) * 0.12; lean = 0.15; headTilt = 0.25; }
      else if (sn === 'aim') { aL = -2.9; oL = 0.35; aR = -1.25; oR = 0.1; lean = -0.18; headTilt = -0.05; }
      else if (sn === 'throw') { aL = -1.0; oL = 0.1; aR = 0.35; oR = 0.2; lean = 0.3; headTilt = 0.08; }
    }
    // łyżwy na lodowisku: długie wymachy nóg na boki, pochylenie, ręce na zmianę
    // jazda (walk): odepchnięcie nogą w bok i do tyłu, druga noga ugięta niesie ciężar, tułów pochylony i przechyla się
    // nad nogą podporową, ręce zamiatają na przemian w poprzek ciała; ślizg (idle z prędkością): nogi razem, przykuc,
    // ręce rozłożone do balansu; stanie na lodzie: lekkie chwianie się i machanie rękami
    let zL = 0, zR = 0;
    const onSkates = p.skate && !sn && (st === 'walk' || st === 'idle');
    // piruet: prędkość obrotu narasta, ręce schodzą nad głowę, wolna noga uniesiona i zgięta; po puszczeniu obrót wygasa
    spinV = p.spin && onSkates ? Math.min(17, spinV + dt * 22) : Math.max(0, spinV - dt * 14);
    if (spinV > 0) spinA += spinV * dt; else spinA = 0;
    if (onSkates) {
      const v = Math.abs(p.speed || 0);
      if (spinV > 0.5) {
        const k = Math.min(1, spinV / 12);
        aL = aR = -1.4 - 1.5 * k; oL = oR = 0.9 - 0.75 * k;   // ręce z boków nad głowę (szybszy obrót)
        lR = -0.75 * k; kR = 1 - 0.3 * k; zR = 0.25 * k; zL = -0.04;
        lean = 0.05; headTilt = -0.1; lift = 0.02 * k; bob = 0;
      } else if (st === 'walk') {
        skPhase += dt * (2.2 + v * 0.3);
        const w = Math.sin(skPhase), pL = Math.max(0, w), pR = Math.max(0, -w);   // która noga się odpycha
        zL = -0.55 * pL; zR = 0.55 * pR;                 // noga odpychająca wyjeżdża w bok…
        lL = 0.45 * pL - 0.1 * pR; lR = 0.45 * pR - 0.1 * pL;   // …i do tyłu, podporowa lekko do przodu
        kL = 1 - 0.14 * pR; kR = 1 - 0.14 * pL;          // kolano nogi podporowej ugięte
        aL = -w * 1.0; aR = w * 1.0; oL = 0.25 + 0.25 * pR; oR = 0.25 + 0.25 * pL;
        lean = 0.42; roll += w * 0.13; twist += w * 0.12; lift = -0.05 - 0.03 * Math.abs(w);
        headTilt = -0.25;                                 // głowa patrzy przed siebie mimo pochylenia
        bob = 0;                                          // na łyżwach się nie podskakuje, tylko sunie
      } else if (v > 0.4) {
        const sw = Math.sin(t * 1.6);
        lL = lR = 0.05; kL = kR = 0.9; zL = -0.06; zR = 0.06;
        aL = aR = -0.35; oL = oR = 0.95 + sw * 0.08; lean = 0.32; roll += sw * 0.06; lift = -0.07; headTilt = -0.2;
      } else {
        const wob = Math.sin(t * 2.3) + Math.sin(t * 3.7) * 0.5;
        zL = -0.1; zR = 0.1; kL = kR = 0.94;
        aL = -0.3 + Math.sin(t * 5.1) * 0.25; aR = -0.3 - Math.sin(t * 4.3) * 0.25; oL = oR = 0.6 + wob * 0.12;
        roll += wob * 0.045; lean = 0.12;
      }
      lift += 0.1;   // stoi na płozach (płoza ~10 cm pod podeszwą)
    }
    const ph = p.phonePose;
    if (ph && (st === 'walk' || st === 'idle' || st === 'land')) {
      if (ph === 'hold') { aL = -1.25; oL = 0.25; }
      else if (ph === 'camera') { aL = aR = -1.55; oL = oR = 0.12; headTilt = 0.05; }
      else if (ph === 'selfie') {
        aL = -1.9; oL = 0.35; headTilt = -0.12;
        const pose = p.selfiePose || 0;
        if (pose === 0) { aR = -2.75; oR = 0.55; headYaw = 0.12; }
        else if (pose === 1) { oR = 2.5 + Math.sin(t * 9) * 0.35; aR = 0.2; }
        else { aR = 0.25; oR = 0.75; lean = -0.05; headYaw = -0.2; }
      }
    }
    const target = { aL, aR, oL, oR, lL, lR, lean, headTilt, headYaw, lift, sL: 1 + (P.stretch ? out(oL) : 0) + sL, sR: 1 + (P.stretch ? out(oR) : 0) + sR, kL, kR, hand };
    const k = snap ? 1 : Math.min(1, dt * 18);
    for (const key in cur) cur[key] += (target[key] - cur[key]) * k;

    // na czworaka: tułów poziomo i nisko, głowa patrzy do przodu, ręce i nogi podparte o ziemię
    const low = st === 'crouch' || st === 'crawl' || st === 'crouchslide';
    crawlBlend += ((low ? 1 : 0) - crawlBlend) * Math.min(1, dt * 14);
    const C = crawlBlend;

    sy *= 1 - squash * 0.25;
    legs[0].rotation.x = cur.lL - 1.2 * C;
    legs[1].rotation.x = cur.lR - 1.2 * C;
    arms[0].rotation.x = cur.aL - 1.2 * C;
    arms[1].rotation.x = cur.aR - 1.2 * C;
    arms[0].rotation.z = -cur.oL; arms[1].rotation.z = cur.oR;
    arms[0].scale.y = cur.sL; arms[1].scale.y = cur.sR;
    const hs = Math.max(0.001, cur.hand);
    hands[0].scale.set(hs, hs / cur.sL, hs); hands[1].scale.set(hs, hs / cur.sR, hs);   // dłoń się nie rozciąga razem z ręką
    legs[0].scale.y = cur.kL; legs[1].scale.y = cur.kR;
    const kz = Math.min(1, dt * 12); skZL += (zL - skZL) * kz; skZR += (zR - skZR) * kz;
    legs[0].rotation.z = skZL; legs[1].rotation.z = skZR;
    // łyżwy na stopach: czarny but z białymi sznurówkami i srebrna płoza
    for (const leg of legs) {
      let sk = leg.userData.skate;
      if (!sk && onSkates) {
        sk = leg.userData.skate = makeSkate();
        const foot = leg.children.find(c => c.isMesh && c.geometry.type === 'SphereGeometry');
        leg.userData.foot = foot;
        // but stoi w miejscu stopy; płoza kończy się na wysokości podeszwy (nie wchodzi w lód)
        // (cała postać jest na łyżwach podniesiona o wysokość płozy — lift w pozie)
        leg.add(sk);
      }
      if (sk) { sk.visible = onSkates; if (leg.userData.foot) leg.userData.foot.visible = !onSkates; }
    }
    pivot.rotation.set(flip + cur.lean + 1.2 * C, twist + spinA, roll);
    pivot.position.y = 0.65 + bob + cur.lift - 0.27 * C - 0.33 * lying;
    if (st !== 'ragdoll') ragAngle = 0;
    squashG.scale.set(1 + (1 - sy) * 0.5, sy, 1 + (1 - sy) * 0.5);
    head.rotation.x = cur.headTilt - 1.0 * C;
    head.rotation.y = cur.headYaw;
    head.rotation.z = Math.sin(walkPhase * 0.5) * 0.04 * Math.min(1, sp / 6);

    // uszy dyndają
    const earSwing = Math.sin(t * 3) * 0.04 + (p.onGround ? Math.sin(walkPhase) * 0.12 * Math.min(1, sp / 6) : Math.max(-0.6, Math.min(0.9, -p.vy * 0.05)));
    if (P.earMode === 'hang') {
      ears[0].rotation.z = -0.22 - Math.abs(earSwing) * 0.5;
      ears[1].rotation.z = 0.22 + Math.abs(earSwing) * 0.5;
      ears[0].rotation.x = ears[1].rotation.x = earSwing;
    } else {
      // sterczące kocie uszy tylko lekko się chybocą
      ears[0].rotation.z = Math.abs(earSwing) * 0.15;
      ears[1].rotation.z = -Math.abs(earSwing) * 0.15;
      ears[0].rotation.x = ears[1].rotation.x = earSwing * 0.3;
    }
  }

  // pozycja ust w świecie (do dymu przy wydechu)
  function mouthWorld(out) {
    return out.copy(P.mouth).applyMatrix4(body.matrixWorld);
  }

  // dłoń do trzymania przedmiotów (łom, telefon): prawa ręka postaci = arms[0]
  return { root, body, animate, mouthWorld, setSkin, setHoodie, get hoodie() { return hoodieOn; }, get skin() { return skin; }, get rightHand() { return hands[0]; }, get head() { return head; }, get mouth() { return P.mouth; } };
}
