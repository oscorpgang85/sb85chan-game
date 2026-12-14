// Przedmioty do ekwipunku: definicje (nazwa, ikonka pikselowa, model 3D, co się dzieje przy użyciu).
// Nowy przedmiot = nowy wpis w ITEMS (+ ewentualnie obsługa w main.js w useItem).
import * as THREE from 'three';
import { imageTexture } from './textures.js?v=2612141900';

// ikonka 16×16 rysowana pikselami → dataURL (pokazywana powiększona bez wygładzania)
function icon(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  draw(c.getContext('2d'));
  return c.toDataURL();
}
const px = (g, color, x, y, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };

const lam = (color) => new THREE.MeshLambertMaterial({ color });

function makeBurger() {
  const g = new THREE.Group();
  const bunM = lam(0xd8902a);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.05, 12), bunM);
  bottom.position.y = 0.025;
  const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.04, 12), lam(0x5a3018));
  patty.position.y = 0.07;
  const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.22), lam(0xffc820));
  cheese.position.y = 0.095; cheese.rotation.y = 0.4;
  const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.015, 10), lam(0x40c030));
  lettuce.position.y = 0.11;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), bunM);
  top.scale.y = 0.6; top.position.y = 0.12;
  g.add(bottom, patty, cheese, lettuce, top);
  const seedM = lam(0xfff6d8);
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.012, 4, 3), seedM);
    const a = i * 2.3, r = 0.03 + (i % 3) * 0.03;
    s.position.set(Math.cos(a) * r, 0.12 + 0.075 * Math.sqrt(1 - (r / 0.135) ** 2), Math.sin(a) * r);
    s.scale.y = 0.5;
    g.add(s);
  }
  return g;
}

function makeFries() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.16, 4), lam(0xd81e1e));
  box.rotation.y = Math.PI / 4; box.position.y = 0.08;
  g.add(box);
  const friesM = lam(0xffd040);
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.12, 0.018), friesM);
    f.position.set((i % 3 - 1) * 0.03, 0.19 + (i % 2) * 0.02, (Math.floor(i / 3) - 1) * 0.03);
    f.rotation.z = (i % 3 - 1) * 0.15;
    g.add(f);
  }
  // żółte "M" z przodu pudełka
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.005), lam(0xffc72c));
  m.position.set(0, 0.09, 0.075);
  g.add(m);
  return g;
}

function makeCola() {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.2, 10), lam(0xf4f4f4));
  cup.position.y = 0.1;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.08, 10), lam(0xd81e1e));
  band.position.y = 0.09;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.063, 0.015, 10), lam(0xffffff));
  lid.position.y = 0.205;
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 4), lam(0xffc72c));
  straw.position.set(0.015, 0.27, 0); straw.rotation.z = -0.15;
  g.add(cup, band, lid, straw);
  return g;
}

// E-papieros eGo AIO (jak na reference/vape-ego-aio.png): biały albo stalowy korpus,
// podświetlane kolorowe okienko na liquid, przycisk i przezroczysty ustnik
export const VAPE_COLORS = [
  ['zielony', 0x3cff4a, 0xffffff], ['błękitny', 0x40e0ff, 0xb8bcc0], ['żółty', 0xf4f040, 0xffffff],
  ['czerwony', 0xff2a2a, 0xb8bcc0], ['fioletowy', 0xc070ff, 0xffffff], ['niebieski', 0x2a50ff, 0xb8bcc0],
];

export function makeVape(glow, body = 0xffffff) {
  const g = new THREE.Group();
  const bodyM = lam(body);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.2, 10), bodyM);
  tube.position.y = 0.1;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.015, 10), lam(0xb8bcc0));
  ring.position.y = 0.2;
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.04, 8), new THREE.MeshLambertMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.6 }));
  tip.position.y = 0.228;
  const glowM = new THREE.MeshBasicMaterial({ color: glow });
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.035, 0.012), glowM);
  win.position.set(0, 0.15, 0.016);
  const button = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.008), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  button.position.set(0, 0.115, 0.018);
  const btnRing = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.006), glowM);
  btnRing.position.set(0, 0.115, 0.0165);
  g.add(tube, ring, tip, win, btnRing, button);
  g.userData.glow = glowM;
  return g;
}

function vapeIcon(glow, body) {
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  return icon(g => {
    px(g, '#dfefff', 7, 0, 2, 2); px(g, '#9a9ea2', 6, 2, 4, 1);
    px(g, hex(body), 6, 3, 4, 12); px(g, hex(glow), 7, 5, 2, 3); px(g, '#111', 7, 9, 2, 1); px(g, hex(glow), 7, 10, 2, 1);
    px(g, '#000', 5, 15, 6, 1);
  });
}

export const ITEMS = {
  burger: {
    name: 'Burger', verb: 'Zjedz', time: 1.8, make: makeBurger,
    msgs: ['Mniam! Burger zjedzony.', 'Smakuje jak w 2003 roku.', 'Najlepszy burger na świecie... chyba.'],
    highMsg: 'GASTRO ZASPOKOJONE. To był najlepszy burger w historii ludzkości.',
    icon: icon(g => {
      px(g, '#d8902a', 3, 3, 10, 3); px(g, '#e9a84a', 4, 2, 8, 1); px(g, '#fff6d8', 5, 3); px(g, '#fff6d8', 9, 4);
      px(g, '#40c030', 2, 6, 12, 1); px(g, '#ffc820', 3, 7, 10, 1); px(g, '#5a3018', 2, 8, 12, 2);
      px(g, '#d8902a', 3, 10, 10, 3); px(g, '#000', 2, 13, 12, 1);
    }),
  },
  frytki: {
    name: 'Frytki', verb: 'Zjedz', time: 1.6, make: makeFries,
    msgs: ['Chrup chrup. Frytki zjedzone.', 'Trochę za słone. Idealne.'],
    highMsg: 'Każda frytka to osobny wszechświat...',
    icon: icon(g => {
      for (const x of [4, 6, 8, 10]) px(g, '#ffd040', x, 2 + (x % 4), 1, 6);
      px(g, '#d81e1e', 3, 7, 10, 7); px(g, '#ffc72c', 6, 9, 4, 2); px(g, '#000', 3, 14, 10, 1);
    }),
  },
  cola: {
    name: 'Cola', verb: 'Wypij', time: 1.5, make: makeCola,
    msgs: ['Siorb siorb. Cola wypita.', 'Bąbelki w nosie!'],
    highMsg: 'Bąbelki mówią do ciebie. Mówią „siorb”.',
    icon: icon(g => {
      px(g, '#ffc72c', 9, 0, 1, 4); px(g, '#ffffff', 4, 3, 8, 1); px(g, '#f4f4f4', 4, 4, 8, 10);
      px(g, '#d81e1e', 4, 7, 8, 4); px(g, '#000', 4, 14, 8, 1);
    }),
  },
};

// cukierek z Ninja Kamieni — zatruty: po zjedzeniu wymioty tęczą i 10 s zawrotów głowy (main.js)
function makeCandy() {
  const g = new THREE.Group();
  const m = lam(0xff3a6a);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), m); body.scale.x = 1.3; g.add(body);
  for (const s of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 6), m);
    tip.rotation.z = s * Math.PI / 2; tip.position.x = s * 0.12; g.add(tip);
  }
  g.position.y = 0.07;
  const wrap = new THREE.Group(); wrap.add(g);
  return wrap;
}
ITEMS.cukierek = {
  name: 'Cukierek (z kamienia)', verb: 'Zjedz', time: 1.2, poison: true, make: makeCandy,
  msgs: ['Mmm... słodki. Chyba za słodki...'], highMsg: 'Słodki... coś jest nie tak...',
  icon: icon(g => {
    px(g, '#ff3a6a', 4, 6, 8, 5); px(g, '#ff7a9a', 5, 6, 4, 1);
    px(g, '#ff3a6a', 1, 5, 3, 1); px(g, '#ff3a6a', 1, 10, 3, 1); px(g, '#ff3a6a', 2, 6, 2, 4);
    px(g, '#ff3a6a', 12, 5, 3, 1); px(g, '#ff3a6a', 12, 10, 3, 1); px(g, '#ff3a6a', 12, 6, 2, 4);
    px(g, '#000', 4, 11, 8, 1);
  }),
};

// łom ze skrzyni na strychu — narzędzie (nie znika); wyważa kratkę wentylacji w salonie (main.js)
function makeCrowbar() {
  const g = new THREE.Group();
  const m = lam(0xc81e1e);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), m); g.add(bar);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 4, 8, Math.PI), m);
  hook.position.set(0.05, 0.27, 0); g.add(hook);
  const claw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.03), m);
  claw.position.set(0.03, -0.28, 0); claw.rotation.z = 0.5; g.add(claw);
  return g;
}
ITEMS.lom = {
  name: 'Łom', verb: 'Obejrzyj', tool: true, make: makeCrowbar,
  msgs: ['Solidny czerwony łom. Idealny do wyważania kratek wentylacyjnych (wiesz której).'],
  icon: icon(g => {
    for (let i = 0; i < 11; i++) px(g, '#c81e1e', 3 + i, 13 - i);
    px(g, '#c81e1e', 13, 2, 2, 1); px(g, '#c81e1e', 14, 3, 1, 2); px(g, '#c81e1e', 2, 13, 1, 2);
    px(g, '#ff6a6a', 6, 10); px(g, '#ff6a6a', 9, 7);
  }),
};

// nóż demona (świat demona za przeklętym programem w TV o 3:00) — w ręce każdy cios zabija postać (kills.js)
function makeKnife() {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.13, 6), lam(0x2a1010)); g.add(handle);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.03), lam(0x5a5a60));
  guard.position.y = 0.072; g.add(guard);
  const steel = new THREE.MeshLambertMaterial({ color: 0xd0d4d8, emissive: 0x303438 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.008), steel);
  blade.position.y = 0.19; g.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.07, 4), steel);
  tip.scale.z = 0.3; tip.position.y = 0.335; tip.rotation.y = Math.PI / 4; g.add(tip);
  const blood = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.07, 0.01), lam(0x8a000e));
  blood.position.y = 0.27; g.add(blood);
  return g;
}
ITEMS.noz = {
  name: 'Nóż demona', verb: 'Obejrzyj', tool: true, make: makeKnife,
  msgs: ['Nóż od demona. Ciepły, jakby żywy. Z nim każdy cios zabija — układ to układ.'],
  icon: icon(g => {
    for (let i = 0; i < 8; i++) px(g, '#d0d4d8', 6 + i, 9 - i, 2, 1);
    px(g, '#ffffff', 8, 7); px(g, '#8a000e', 12, 3, 2, 1); px(g, '#8a000e', 13, 2);
    px(g, '#5a5a60', 4, 9, 4, 1); px(g, '#5a5a60', 5, 8, 1, 3);
    for (let i = 0; i < 4; i++) px(g, '#2a1010', 1 + i, 14 - i, 2, 1);
  }),
};

// Pingas Cube (prośba #64): konsola ze sklepu z grami — sześcian z twarzą z obrazka użytkownika
// (assets/pingas_cube.png) na każdej ściance; podłączona do telewizora w salonie uruchamia menu jak w GameCubie
export function makePingasCube(size = 0.24) {
  const g = new THREE.Group();
  const cube = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshLambertMaterial({ map: imageTexture('assets/pingas_face.png'), emissive: 0x302018 }));   // (twarz wycięta z pingas_cube.png)
  cube.position.y = size / 2;
  g.add(cube);
  return g;
}
ITEMS.pingas = {
  name: 'Pingas Cube', verb: 'Obejrzyj', tool: true, make: () => makePingasCube(),
  msgs: ['Pingas Cube. Podłącz go do telewizora w salonie.', 'Na spodzie naklejka: „PINGAS”. Tylko tyle.'],
  icon: icon(g => {
    px(g, '#e8b898', 2, 3, 12, 11); px(g, '#c89070', 12, 3, 2, 11); px(g, '#f4d0b8', 2, 2, 11, 1);
    px(g, '#202020', 5, 5, 2, 2); px(g, '#202020', 9, 5, 2, 2); px(g, '#e04020', 5, 6); px(g, '#e04020', 10, 6);
    px(g, '#f08020', 2, 8, 4, 1); px(g, '#f08020', 10, 8, 4, 1); px(g, '#ff7ab0', 7, 7, 2, 2);
    px(g, '#7a1020', 6, 10, 4, 2); px(g, '#ffffff', 6, 10, 4, 1);
  }),
};

// działko grawitacyjne (prośba #68, własny wygląd w duchu gravity guna): szary korpus z rączką, trzy pazury
// z przodu i świecący błękitny rdzeń; w dłoni: PPM = złap / puść przedmiot, LPM = wystrzel / odepchnij (props.js)
export function makeGravGun() {
  const g = new THREE.Group();
  const dark = lam(0x3a3c44), mid = lam(0x7a7e88);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.34), dark); g.add(body);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.07), mid); grip.position.set(0, -0.11, -0.08); grip.rotation.x = 0.3; g.add(grip);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10), mid); ring.rotation.x = Math.PI / 2; ring.position.z = 0.19; g.add(ring);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0x5af0ff }));
  core.position.z = 0.2; core.name = 'gravCore'; g.add(core);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3, claw = new THREE.Group();
    claw.position.set(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.2); claw.rotation.z = a;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.16), dark); p.position.set(0.02, 0, 0.07); p.rotation.y = -0.35; claw.add(p);
    g.add(claw);
  }
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.02, 0.2), new THREE.MeshBasicMaterial({ color: 0x5af0ff })); stripe.position.set(0, 0.05, -0.02); g.add(stripe);
  g.userData.glow = core;
  return g;
}
ITEMS.grawiton = {
  name: 'Działko grawitacyjne', verb: 'Obejrzyj', tool: true, make: makeGravGun,
  msgs: ['Działko grawitacyjne. PPM = złap przedmiot, LPM = wystrzel albo odepchnij.'],
  icon: icon(g => {
    px(g, '#3a3c44', 3, 6, 8, 4); px(g, '#7a7e88', 5, 10, 2, 3); px(g, '#7a7e88', 11, 5, 2, 6);
    px(g, '#3a3c44', 13, 3, 2, 2); px(g, '#3a3c44', 13, 11, 2, 2); px(g, '#3a3c44', 14, 7, 2, 2);
    px(g, '#5af0ff', 12, 7, 2, 2); px(g, '#5af0ff', 4, 6, 6, 1);
  }),
};

// e-papierosy: osobny przedmiot dla każdego koloru; keep = nie znika po użyciu, cloud = puszczanie chmurki
for (const [name, glow, body] of VAPE_COLORS) {
  ITEMS['vape_' + name] = {
    name: `E-papieros eGo AIO (${name})`, verb: 'Zaciągnij się', time: 3.2, keep: true, cloud: true, glow,
    make: () => makeVape(glow, body),
    msgs: ['Puszczasz chmurkę... ☁️', 'Ale chmura!', 'Smak: arbuz z lodem.', 'Pssssss... ☁️☁️☁️'],
    highMsg: 'Chmura wygląda jak królik z neonu...',
    icon: vapeIcon(glow, body),
  };
}

// megafon (z łóżka w pokoju z komputerem w mieszkaniu na blokowisku): Q = fraza z nagrania użytkownika (main.js)
// tuba wzdłuż +z, rączka pod spodem (−y), środek rączki w (0, 0, 0) — tam trzyma dłoń
export function makeMegafon() {
  const g = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xf2f0ea, side: THREE.DoubleSide }), red = lam(0xd42a20), dark = lam(0x222226), grey = lam(0x8a8e94), yellow = lam(0xf0c020);
  const Y = 0.09;   // oś tuby nad rączką
  // tuba: wywinięty lejek (profil obracany), od gardła r 4,5 cm do wylotu r 13 cm
  const prof = []; for (let i = 0; i <= 10; i++) { const u = i / 10; prof.push(new THREE.Vector2(0.045 + 0.085 * Math.pow(u, 1.7), u * 0.26)); }
  const horn = new THREE.Mesh(new THREE.LatheGeometry(prof, 20).rotateX(Math.PI / 2), white); horn.position.set(0, Y, 0.02); g.add(horn);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(0.046, 16), dark); inner.position.set(0, Y, 0.022); g.add(inner);   // głośnik w gardle
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.05, 12).rotateX(Math.PI / 2), grey); cone.position.set(0, Y, 0.05); g.add(cone);   // korektor fazy
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.131, 0.012, 6, 24), red); rim.position.set(0, Y, 0.28); g.add(rim);   // gumowy brzeg wylotu
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.069, 0.008, 5, 20), red); band.position.set(0, Y, 0.15); g.add(band);
  // korpus z bateriami: czerwony walec, szare pierścienie, tylna pokrywa z kratką mikrofonu
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.16, 16).rotateX(Math.PI / 2), red); body.position.set(0, Y, -0.06); g.add(body);
  for (const z of [0.015, -0.135]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.018, 16).rotateX(Math.PI / 2), grey); r.position.set(0, Y, z); g.add(r); }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.03, 16).rotateX(Math.PI / 2), dark); cap.position.set(0, Y, -0.158); g.add(cap);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, rr = i ? 0.026 : 0; const h = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 6).rotateX(Math.PI / 2), grey); h.position.set(Math.cos(a) * rr, Y + Math.sin(a) * rr, -0.174); g.add(h); }
  // naklejka z boku i przyciski na górze (syrena, głośność)
  const label = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.04, 0.08), lam(0xffffff)); label.position.set(0.056, Y, -0.06); g.add(label);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.01, 0.08), red); stripe.position.set(0.057, Y, -0.06); g.add(stripe);
  const siren = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 10), yellow); siren.position.set(0, Y + 0.06, -0.03); g.add(siren);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 8), dark); knob.position.set(0, Y + 0.06, -0.09); g.add(knob);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.008), new THREE.MeshBasicMaterial({ color: 0x40ff60 })); led.position.set(0.018, Y + 0.057, -0.06); g.add(led);
  // pistoletowa rączka ze spustem i kabłąkiem, pasek na rękę od rączki do korpusu
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.05), dark); grip.position.set(0, 0, -0.07); grip.rotation.x = -0.25; g.add(grip);
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.008, 0.012), lam(0x111114)); r.position.set(0, -0.04 + i * 0.025, -0.05 + i * 0.006); r.rotation.x = -0.25; g.add(r); }   // ryflowanie
  const trig = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.04, 0.014), red); trig.position.set(0, 0.03, -0.022); trig.rotation.x = 0.3; g.add(trig);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 4, 10, Math.PI), dark); guard.rotation.y = Math.PI / 2; guard.position.set(0, 0.02, -0.03); g.add(guard);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.005, 4, 12, Math.PI), lam(0x1a1a1a)); strap.rotation.set(0, Math.PI / 2, Math.PI); strap.position.set(0, -0.03, -0.12); g.add(strap);
  g.userData.horn = horn;
  return g;
}
ITEMS.megafon = {
  name: 'Megafon', verb: 'Krzyknij', tool: true, make: makeMegafon,
  msgs: ['Megafon. Q = krzycz.'],
  icon: icon(g => {
    px(g, '#f2f0ea', 7, 4, 2, 8); px(g, '#f2f0ea', 9, 3, 2, 10); px(g, '#f2f0ea', 11, 2, 2, 12); px(g, '#d42a20', 13, 1, 2, 14);
    px(g, '#d42a20', 2, 6, 5, 4); px(g, '#8a8e94', 6, 6, 1, 4); px(g, '#222226', 1, 6, 1, 4);
    px(g, '#222226', 3, 10, 2, 4); px(g, '#f0c020', 4, 5, 1, 1);
  }),
};
