// Magic Beach Motel — samodzielna strona z gry „Dom” (prośba #143): sam motel z basenem, pokój 207 tylko oknem,
// telewizor z filmem, multiplayer po nicku. Moduły skopiowane z game/js (bez zmian poza models.js i worlds/motel.js).
import * as THREE from 'three';
import { World } from './world.js?v=2612142000';
import { createCharacter } from './character.js?v=2612142000';
import { Player } from './player.js?v=2612142000';
import { GameCamera } from './camera.js?v=2612142000';
import { Input } from './input.js?v=2612142000';
import { TouchControls } from './touch.js?v=2612142000';
import { buildMotelWorld } from './worlds/motel.js?v=2612142000';
import { Music } from './music.js?v=2612142000';
import { Dust } from './dust.js?v=2612142000';
import { Net } from './net.js?v=2612142000';
import { RemotePlayers } from './remote.js?v=2612142000';
import { Footsteps } from './footsteps.js?v=2612142000';
import { SplashFX } from './splash.js?v=2612142000';
import { bbUi } from './bbui.js?v=2612142000';
import { Smoke } from './bong.js?v=2612142000';
import { ITEMS, makeMegafon } from './items.js?v=2612142000';
import { setNick } from './remote.js?v=2612142000';
import { AirHockey } from './airhockey.js?v=2612142000';
import { Voice } from './voice.js?v=2612142000';
import { VendingMachine } from './vending.js?v=2612142000';
import { Inventory } from './inventory.js?v=2612142000';
import { foldedHoodie, HOODIE_ICON } from './hoodie.js?v=2612142000';
import { Snow, SNOWBALL_ICON } from './snow.js?v=2612142000';
import { SnackEater, SNACKS, POPCORN, holdInHand } from './snacks.js?v=2612142000';
import { CinemaScreen, parseYouTube } from './youtube.js?v=2612142000';

// czcionka (Comic Sans / Comic Neue na telefonie) musi być gotowa, zanim gra narysuje napisy na canvasie (nicki, tablice, podpowiedzi)
try { await Promise.race([Promise.all(['400 20px "Comic Sans MS"', '700 20px "Comic Sans MS"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]); } catch { /* bez czekania */ }
const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });   // alfa: ekran kina to dziura, pod nią iframe YouTube (youtube.js)
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a6a8a, 1.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4e0, 0.9);
sun.position.set(3, 10, 6);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 260);
// styl DS: mała rozdzielczość rozciągnięta bez wygładzania
function resize() {
  // telefon w pionie: piksele liczone od szerokości (inaczej obraz miał ~140 px szerokości i był nieczytelny)
  const scale = Math.max(1, Math.min(innerWidth * 1.6, innerHeight) / (vm?.active ? 420 : 300));   // przy automacie trochę ostrzej — nadal piksele, ale numerki da się przeczytać
  renderer.setSize(Math.round(innerWidth / scale), Math.round(innerHeight / scale), false);
  camera.aspect = innerWidth / innerHeight;
  camera.zoom = Math.max(0.55, Math.min(1, camera.aspect / 0.9));   // wąski ekran: szerszy kąt, żeby postać nie zasłaniała pół ekranu
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);

// ---------- HUD ----------
const promptEl = document.getElementById('prompt');
function showMessage() {}   // użytkownik nie chce okienek z napisami przy czynnościach — komunikaty gry są wyciszone
const fadeEl = document.createElement('div');
fadeEl.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .25s;z-index:40';
document.body.append(fadeEl);
let fading = false;
function fadeTo(fn) {
  fading = true; fadeEl.style.opacity = 1;
  // rozjaśnienie dopiero po 2 klatkach w nowym miejscu: ewentualne zacięcie przy pierwszym rysowaniu jest za czarnym ekranem
  setTimeout(() => { fn(); requestAnimationFrame(() => requestAnimationFrame(() => { fadeEl.style.opacity = 0; setTimeout(() => { fading = false; }, 300); })); }, 260);
}

// ---------- świat ----------
const world = new World(scene);
const motel = buildMotelWorld(scene, world, showMessage);
const env = motel.env;
scene.background = new THREE.Color(env.background);
scene.fog = new THREE.Fog(env.fog, env.fogNear, env.fogFar);
hemi.color.set(env.sky); hemi.groundColor.set(env.ground); hemi.intensity = env.hemi;

// ---------- muzyka (bez suwaka głośności — użytkownik nie chce napisów w rogach) ----------
const music = new Music('assets/music/summer-night.mp3', 0.22, 1.5);
const winterMusic = new Music('assets/music/blokowisko.mp3', 0.22, 1.5);   // muzyka blokowiska (plik od użytkownika)
// suwak głośności muzyki (lewy górny róg, zapamiętany); klik w ikonkę = wycisz / przywróć
{
  const range = document.getElementById('vol-range'), icon = document.getElementById('vol-icon'), val = document.getElementById('vol-val');
  let saved = 50, lastLoud = 50;   // domyślnie 50 % (stockowa muzyka o połowę ciszej)
  try { const s = localStorage.getItem('mbm-glosnosc'); if (s !== null) saved = Math.max(0, Math.min(100, Number(s) || 0)); } catch { /* brak pamięci */ }
  const set = (pct) => {
    range.value = pct; music.userVolume = pct / 100; val.textContent = pct + '%';
    icon.textContent = pct === 0 ? 'Muzyka: wył.' : 'Muzyka';
    if (pct > 0) lastLoud = pct;
    try { localStorage.setItem('mbm-glosnosc', String(pct)); } catch { /* jw. */ }
  };
  set(saved);
  range.addEventListener('input', () => set(Number(range.value)));
  icon.addEventListener('click', () => set(Number(range.value) > 0 ? 0 : lastLoud));
  for (const ev of ['keydown', 'keyup']) range.addEventListener(ev, (e) => e.stopPropagation());
}
if (params.has('mute')) music.maxVolume = 0;   // ?mute = cisza (testy)

// ---------- postać ----------
const model = createCharacter();
scene.add(model.root);
const player = new Player(world, model, motel.spawn, motel.spawnFacing);
const dust = new Dust(scene);
player.onDust = (pos, n, spread) => dust.spawn(pos, n, spread);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.34, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
blob.rotation.x = -Math.PI / 2;
scene.add(blob);
const gcam = new GameCamera(camera, world);
gcam.snap(player);
const input = new Input(canvas);
const footsteps = new Footsteps(() => (music.maxVolume > 0 ? music.userVolume : 0));
const splashFx = new SplashFX(scene);
footsteps.onSplash = (s) => splashFx.spawn(player.pos, s, -0.25);
footsteps.onStep = (surface, loud) => { if (surface === 'snow' && player.onGround) winter.footprint(player.pos, player.facing, loud >= 1.3); };   // odciski na śniegu (lądowanie = obie stopy)

function teleport(pos, facing) {
  player.pos.copy(pos);
  player.facing = facing;
  player.vy = 0; player.speed = 0; player.onGround = true; player.climbing = false;
  gcam.snap(player);
}

// ---------- interakcje ----------
const C = motel.city;   // tu: sam pokój 207 (worlds/room207.js)
motel.drainIt.action = () => showMessage('Odpływ jest zatkany.');
// e-papieros ze stolika (jak w grze, bez ekwipunku): każdy klik = kolejny kolor, Q trzymane = zaciąganie, puszczenie = chmurka
const vapeCloud = new Smoke(scene);
const pinkEl = document.getElementById('vape-pink');
let vapeDef = null, held = null, vapeColorIdx = 0, vapeMusic = 0, vapePink = 0;
// stolik: e-papieros trafia do ekwipunku; kolejne wzięcie = zamiana na następny kolor
motel.vapeIt.action = () => {
  const ids = Object.keys(ITEMS).filter(id => id.startsWith('vape_'));
  const next = ids[vapeColorIdx++ % ids.length];
  const cur = inv.slots.findIndex(s => s && s.id.startsWith('vape_'));
  if (cur >= 0) { inv.slots[cur] = { id: next, count: 1 }; inv.select(cur); }
  else if (inv.add(next)) inv.select(inv.slots.findIndex(s => s && s.id === next));
};
const curVape = () => { const c = inv.current; return c && c.id.startsWith('vape_') ? ITEMS[c.id] : null; };
// Q / klik w slot: e-papieros = zaciąganie (trzymaj Q), przekąska / napój = animacja jedzenia / picia (snacks.js)
const eater = new SnackEater(scene, world, model, player, footsteps);
ITEMS.hoodie = { name: 'Niebieska bluza · [G] wyrzuć', verb: 'Załóż', icon: HOODIE_ICON };
ITEMS.snowball = { name: 'Śnieżka', verb: 'Rzuć', icon: SNOWBALL_ICON };   // lepi się z zaspy na blokowisku (snow.js)   // bluza ze zdjęcia: Q = załóż / zdejmij, G = wyrzuć
ITEMS[POPCORN.id] = { name: POPCORN.name, verb: POPCORN.verb, icon: POPCORN.icon, make: POPCORN.make, snack: POPCORN };   // kubełek z wózka w kinie
function useItem() {
  const c = inv.current;
  if (!c) return;
  if (c.id.startsWith('vape_')) { if (!eater.busy) useVape(); }   // (nie w trakcie jedzenia)
  else if (c.id === 'hoodie') wearHoodie(!model.hoodie);
  else if (c.id === 'snowball') throwSnow();
  else if (c.id === 'megafon') megaShout();
  else if (c.id.startsWith('snack_') && !eater.busy && !held) {
    const def = SNACKS[c.id] || ITEMS[c.id]?.snack;
    if (def && eater.start(def)) inv.consume(inv.selected);
  }
}
// wybrany przedmiot z ekwipunku jest trzymany w prawej dłoni (e-papieros przy zaciąganiu przechodzi do ust — held w useVape;
// przekąska przy jedzeniu przechodzi do animacji — eater)
const curHold = () => { const c = inv.current; if (!c) return null; return c.id === 'megafon' ? ITEMS.megafon : c.id.startsWith('vape_') ? ITEMS[c.id] : c.id.startsWith('snack_') ? (SNACKS[c.id] || null) : null; };
let inHand = null;
function updateHand() {
  const want = !held && !eater.busy ? curHold() : null;
  if ((inHand?.def || null) === want) return;
  if (inHand) model.rightHand.remove(inHand.mesh);
  inHand = null;
  if (!want) return;
  const mesh = want.make();
  if (want === ITEMS.megafon) holdMegafon(mesh);
  else if (want.kind) holdInHand(mesh, want);   // przekąska: pionowo w pięści, puszka / torebka lekko do przodu
  else {
    // oś dłoni patrzy w górę i do tyłu (we włosy) — obrót tak, żeby e-papieros wychodził z pięści w górę i lekko do przodu
    const dir = new THREE.Vector3(-0.16, 0.55, 0.83).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    mesh.position.copy(dir).multiplyScalar(-0.07);   // dół w pięści (dłoń = kula r 0,073), ustnik wystaje nad dłonią
  }
  model.rightHand.add(mesh);
  inHand = { def: want, mesh };
}
const updateCarry = () => { player.carry = !!(inHand && inHand.def.kind); };   // poza niesienia (character.js)
function updateEating(dt) { eater.update(dt); }
function startInhale() {
  held.inhale = 0; held.exhale = -1; held.power = 0;
  player.vaping = 'inhale';
  vapeMusic = 99;   // podczas vapowania gra muzyka
}
function useVape() {
  vapeDef = curVape();
  if (!vapeDef) return;
  if (held) { if (held.exhale >= 0) startInhale(); return; }   // kolejny buch także w trakcie wydechu
  held = { mesh: vapeDef.make(), t: 0, def: vapeDef };
  held.mesh.position.set(0.05, 0.62, 0.48);   // w prawej ręce, ustnik przy buzi
  held.mesh.rotation.x = -0.9;
  model.body.add(held.mesh);
  startInhale();
  music.restart();
  showMessage(held.def.msgs[Math.floor(Math.random() * held.def.msgs.length)]);
}
const mouthPos = new THREE.Vector3();
// inni gracze: e-papieros w ręce przy ustach, miganie diody przy zaciąganiu i chmura przy wydechu (dane z pakietu: vp, vi, vw)
const rMouth = new THREE.Vector3();
function updateRemoteVapes(dt) {
  for (const r of remotes.map.values()) {
    const vp = r.vape?.vp, root = r.model.root;
    if (vp && root.visible) {
      if (!r.vapeMesh || r.vapeMesh.userData.id !== r.vape.vi) {
        if (r.vapeMesh) r.model.body.remove(r.vapeMesh);
        const def = ITEMS[r.vape.vi] && ITEMS[r.vape.vi].make ? ITEMS[r.vape.vi] : ITEMS[Object.keys(ITEMS).find((k) => k.startsWith('vape_'))];
        r.vapeMesh = def.make(); r.vapeMesh.userData.id = r.vape.vi; r.vapeMesh.userData.def = def;
        r.vapeMesh.rotation.x = -0.9; r.model.body.add(r.vapeMesh); r.vapeT = 0;
      }
      const m = r.vapeMesh, inhale = vp === 'i';
      r.vapeT += dt;
      m.position.set(0.05, inhale ? 0.62 : 0.5, inhale ? 0.48 : 0.56);
      m.userData.glow?.color.setHex(inhale && Math.sin(r.vapeT * 30) > -0.4 ? 0xffffff : (m.userData.def.glow ?? 0x80f0ff));
      const p = r.vape.vw || 0;
      if (!inhale && Math.random() < dt * (30 + 40 * p)) {
        r.model.mouthWorld(rMouth);
        const f = r.facing, sp = 0.9 + p * 0.8;
        vapeCloud.puff(rMouth, new THREE.Vector3(Math.sin(f) * (sp + Math.random() * 0.5) + (Math.random() - 0.5) * 0.3, 0.2 + Math.random() * 0.2, Math.cos(f) * (sp + Math.random() * 0.5) + (Math.random() - 0.5) * 0.3), 0.16 * (1 + p), 4 + 3 * p, 2.4 + 1.5 * p, 0xf4f8ff);
      }
    } else if (r.vapeMesh) { r.model.body.remove(r.vapeMesh); r.vapeMesh = null; }
    // przekąska z automatu w prawej dłoni (przy jedzeniu ręka niesie ją do ust; wyrzucona — znika)
    const sn = SNACKS[r.snack] && r.proxy.eating !== 'toss' ? r.snack : 0;
    if ((r.snackMesh?.userData.sid || 0) !== sn) {
      if (r.snackMesh) r.model.rightHand.remove(r.snackMesh);
      r.snackMesh = null;
      if (sn) { const m = holdInHand(SNACKS[sn].make(), SNACKS[sn]); m.userData.sid = sn; r.model.rightHand.add(m); r.snackMesh = m; }
    }
  }
}
function updateVape(dt) {
  vapeCloud.update(dt);
  vapeCloud.blow(player.pos, Math.sin(player.facing) * player.speed, Math.cos(player.facing) * player.speed, dt);   // przejście przez chmurę ją rozdmuchuje
  if (held) {
    held.t += dt;
    const inhale = held.exhale < 0;
    if (inhale) {
      held.inhale += dt;
      if (!input.key('KeyQ') || held.inhale > 8) {
        held.power = Math.min(1, held.inhale / 4);
        held.exhaleDur = 0.6 + held.power * 3.4;
        held.exhale = 0;
        player.vaping = 'exhale';
        vapeMusic = held.exhaleDur + 1.0;
        if (held.inhale > 3) showMessage(held.inhale > 6 ? 'MEGA BUCH!' : 'Porządny buch!');
      }
    } else held.exhale += dt;
    held.mesh.userData.glow.color.setHex(inhale && Math.sin(held.t * 30) > -0.4 ? 0xffffff : held.def.glow);
    held.mesh.position.y = inhale ? 0.62 : 0.5;
    held.mesh.position.z = inhale ? 0.48 : 0.56;
    const p = held.power || 0;
    if (!inhale && held.exhale < held.exhaleDur - 0.2 && Math.random() < dt * (30 + 40 * p)) {
      model.mouthWorld(mouthPos);
      const f = player.facing, sp = 0.9 + p * 0.8;
      vapeCloud.puff(mouthPos, new THREE.Vector3(Math.sin(f) * (sp + Math.random() * 0.5) + (Math.random() - 0.5) * 0.3, 0.2 + Math.random() * 0.2, Math.cos(f) * (sp + Math.random() * 0.5) + (Math.random() - 0.5) * 0.3), 0.16 * (1 + p), 4 + 3 * p, 2.4 + 1.5 * p, 0xf4f8ff);
    }
    if (!inhale && held.exhale >= held.exhaleDur) { model.body.remove(held.mesh); held = null; player.vaping = null; }
  }
  vapeMusic -= dt;
  const pinkTarget = player.vaping ? 1 : 0;   // różowy ekran podczas vapowania
  vapePink += (pinkTarget - vapePink) * Math.min(1, dt * (pinkTarget ? 1.8 : 1.4));
  pinkEl.style.opacity = (vapePink * (0.85 + Math.sin(t * 2.5) * 0.15)).toFixed(3);
}
C.roomDoorIt.radius = 0;   // bez okienek z napisami: zamknięte drzwi i rozmowy z dziewczynami nie mają już co pokazać
motel.drainIt.radius = 0;
for (const g of motel.girls) g.it.radius = 0;
const R = C.roomFromWindow;   // pokój: środek (R.x, R.z − 2), okno na południu, TV pod wschodnią ścianą
const outIt = world.addInteract(R.x, R.y + 0.5, R.z + 0.5, 1.3, '');
outIt.prompt = '[E] Wyjdź przez okno';
outIt.action = () => fadeTo(() => { teleport(motel.doorSpot, 0); showMessage('Wyskakujesz oknem i lądujesz przy basenie.'); });

// telewizor na komodzie: film użytkownika na ekranie (E włącza / wyłącza)
const video = Object.assign(document.createElement('video'), { src: 'assets/tv_motel.mp4', loop: true, playsInline: true, muted: music.maxVolume === 0 });
const tvTex = new THREE.VideoTexture(video); tvTex.colorSpace = THREE.SRGBColorSpace;
const tvMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a });
const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.58), tvMat);
tvScreen.rotation.y = -Math.PI / 2; tvScreen.position.set(R.x + 3.485, 1.15, R.z - 2);
scene.add(tvScreen);
const tvIt = world.addInteract(R.x + 2.4, R.y + 0.5, R.z - 2, 1.6, '');
tvIt.prompt = '[E] Włącz telewizor';
// stan TV jest wspólny dla całego serwera: kto włączy, ten rozsyła { t:'tv', on, pos, at }; włączony TV co 6 s wysyła
// synchronizację czasu, żeby spóźnialscy widzieli ten sam moment filmu
function setTv(on, pos) {
  if (on) { if (pos !== undefined && Math.abs(video.currentTime - pos) > 1.5) { try { video.currentTime = pos; } catch { /* jeszcze nie wczytany */ } } video.play().catch(() => {}); }
  else video.pause();
  tvMat.map = on ? tvTex : null; tvMat.color.set(on ? 0xffffff : 0x0a0a0a); tvMat.needsUpdate = true;
  tvIt.prompt = on ? '[E] Wyłącz telewizor' : '[E] Włącz telewizor';
}
const sendTv = (on) => net.send({ t: 'tv', on: on ? 1 : 0, pos: Math.round(video.currentTime * 10) / 10, at: Date.now() });
tvIt.action = () => { const on = video.paused; setTv(on); sendTv(on); };
let tvSyncT = 0;
// postać w ukrytym pokoju 207 (osobne miejsce na mapie, wchodzi się oknem)
const inRoom207 = () => Math.hypot(player.pos.x - R.x, player.pos.z - (R.z - 2)) < 9;
function updateTv(dt) {
  // w pokoju 207: pełna głośność TV (muzyka gry wyciszona — patrz pętla). Na podwórku TV słychać przez okno ukrytego pokoju:
  // przy basenie cicho, im bliżej okna, tym głośniej
  let k = 0;
  if (inRoom207()) k = 1;
  else if (motel.inMotelArea(player.pos)) {
    const w = motel.win, d = Math.hypot(player.pos.x - w.x, player.pos.y - (w.y0 + w.y1) / 2, player.pos.z - w.z);
    k = 0.1 + 0.7 * Math.pow(Math.max(0, Math.min(1, 1 - (d - 1.5) / 24)), 2);   // (cicho w całym podwórku, głośniej pod oknem)
  }
  video.volume = Math.max(0, Math.min(1, k * (music.maxVolume > 0 ? music.userVolume : 0)));
  if (!video.paused && (tvSyncT += dt) > 6) { tvSyncT = 0; sendTv(true); }
}

// ---------- podpowiedź nad obiektem: mały klawisz „E” (na telefonie palec) i opis czynności, lekko podskakuje ----------
const hintCanvas = document.createElement('canvas'); hintCanvas.width = 320; hintCanvas.height = 128;
const hintTex = new THREE.CanvasTexture(hintCanvas); hintTex.colorSpace = THREE.SRGBColorSpace;
const hint = new THREE.Sprite(new THREE.SpriteMaterial({ map: hintTex, depthTest: false, transparent: true }));
hint.scale.set(1.25, 0.5, 1); hint.renderOrder = 12; hint.visible = false; scene.add(hint);
let hintKey = '';
function drawHint(text) {
  const g = hintCanvas.getContext('2d');
  g.clearRect(0, 0, 320, 128);
  g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  // klawisz: żółty kwadracik z czarną ramką i cieniem (jak przycisk PLAY)
  g.fillStyle = '#000'; g.beginPath(); g.roundRect(136, 12, 56, 56, 12); g.fill();
  g.fillStyle = '#ffd23a'; g.lineWidth = 5; g.strokeStyle = '#000'; g.beginPath(); g.roundRect(130, 6, 56, 56, 12); g.fill(); g.stroke();
  g.fillStyle = '#000'; g.font = `bold ${touch.enabled ? 19 : 36}px "Comic Sans MS", sans-serif`; g.fillText(touch.enabled ? 'Użyj' : 'E', 158, 36);   // telefon: napis jak na przycisku
  if (text) {
    g.font = 'bold 26px "Comic Sans MS", sans-serif'; g.lineWidth = 7; g.strokeStyle = '#000'; g.strokeText(text, 160, 96);
    g.fillStyle = '#fff'; g.fillText(text, 160, 96);
  }
  hintTex.needsUpdate = true;
}
function updateHint(it, t) {
  hint.visible = !!it;
  if (!it) { hintKey = ''; return; }
  const text = (it.prompt || '[E] Sprawdź').replace('[E] ', '').replace(/^Gra: /, '');
  const key = text + (touch.enabled ? '|t' : '');
  if (key !== hintKey) { hintKey = key; drawHint(text); }
  hint.position.set(it.pos.x, (it.hintY ?? it.pos.y + 0.9) + Math.sin(t * 3) * 0.04, it.pos.z);
}
function nearestInteract() {
  let best = null, bd = Infinity;
  for (const it of world.interactables) {
    if (Math.abs(it.pos.y - (player.pos.y + 0.5)) > 1.2) continue;
    const d = Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z);
    if (d < it.radius && d < bd) { bd = d; best = it; }
  }
  return best;
}
let currentIt = null;
function interact() {
  if (seated) { getUp(); return; }
  if (ah?.me) { standUp(); return; }
  if (vm?.active) { vm.close(); model.root.visible = true; return; }
  if (currentIt) currentIt.action ? currentIt.action() : showMessage(currentIt.text);
}
promptEl.addEventListener('click', interact);
const touch = new TouchControls(input, canvas, () => {}, interact);

// wskok w okno pokoju 207 (z parasola-trampoliny): szyba się rozbija, postać ląduje w pokoju
let windowJump = false;
function checkHotelWindow() {
  const w = motel.win, p = player.pos;
  if (windowJump || fading || player.onGround || Math.abs(p.x - w.x) > 0.75 || p.y < w.y0 - 0.9 || p.y > w.y1 - 0.4 || p.z > w.z + 0.7) return;
  windowJump = true;
  if (!w.broken) { motel.breakWindow(); footsteps.glass(); }
  setTimeout(() => fadeTo(() => {
    windowJump = false;
    teleport(R, Math.PI);
    showMessage('BRZDĘK! Wpadasz przez okno do pokoju 207. Na szczęście nikogo nie ma.');
  }), 150);
}

// ---------- multiplayer: nick → wszyscy w jednym stałym lobby (PeerJS, dołączający grają skinem kotki) ----------
// serwery: MOTEL, MOTEL2, MOTEL3... po maks. 16 graczy (net.js MAX_PLAYERS) — przy dużym ruchu gra się nie dławi
let srv = 1, mode = 'server', serverFails = 0;
// stały serwer gry w internecie (folder server/, WebSocket). Pusty adres = tylko serwery w przeglądarkach graczy.
const SERVER_URL = params.get('server') || 'wss://magic-beach-motel.onrender.com';
// darmowy hosting usypia serwer po bezczynności — zapytanie przy wejściu na stronę go budzi, zanim gracz wpisze nick
try { if (SERVER_URL) fetch(SERVER_URL.replace(/^ws/, 'http'), { mode: 'no-cors' }).catch(() => {}); } catch { /* */ }
const joinMain = () => { if (SERVER_URL) net.joinServer(SERVER_URL); else { mode = 'p2p'; net.join(srvCode()); } };   // mode: 'server' = stały host (host.html), 'p2p' = host w przeglądarce gracza
const srvCode = () => (srv === 1 ? LOBBY : LOBBY + srv);
const LOBBY = (params.get('lobby') || 'MOTEL').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 12) || 'MOTEL';   // ?lobby=KOD — osobny serwer (testy)
let myNick = '';
const censor = (s) => (globalThis.mbmCensor ? globalThis.mbmCensor(String(s)) : String(s));   // filtr wyzwisk (server/chatfilter.js; serwer filtruje też sam)
const remotes = new RemotePlayers(scene);
const seenAt = new Map();   // id → kiedy ostatnio przyszedł stan
const countPlayers = () => {};   // (bez licznika w rogu — prośba użytkownika)
const net = new Net({
  onHosted: () => { showMessage(`Serwer ${srv} — grasz jako ${myNick}.`); countPlayers(); },
  onJoined: () => { serverFails = 0; if (mode === 'server' && adminKey) net.send({ t: 'admin', k: adminKey }); showMessage(mode === 'server' ? `Grasz jako ${myNick}.` : `Serwer ${srv} — grasz jako ${myNick}.`); countPlayers(); },
  onPeerJoined: () => showMessage('Ktoś wszedł na serwer!'),
  onState: (d) => { const fresh = !remotes.map.has(d.id); remotes.onState(d); seenAt.set(d.id, performance.now()); if (fresh) { countPlayers(); voice?.onJoin(d.id); } },
  onLeave: (id) => { remotes.remove(id); countPlayers(); voice?.onLeave(id); },
  onCall: (c) => voice?.onCall(c),
  // nie ma lobby → zostajesz hostem; host wyszedł → łączysz się od nowa (losowe opóźnienie, żeby nie wszyscy naraz)
  onClosed: (reason) => {
    remotes.clear(); countPlayers(); voice?.reset();
    if (reason === 'BANNED') { sysMsg('Zostałeś zbanowany na tym serwerze.'); return; }   // bez ponownego łączenia
    // najpierw stały serwer (host.html u właściciela); jak go nie ma albo nie odpowiada → zwykłe serwery w przeglądarkach graczy
    if (mode === 'server') {
      serverFails++;
      // serwer w internecie nie odpowiada → zapasowo serwer host.html (PeerJS), a jak i tego nie ma → serwery w przeglądarkach
      if (serverFails >= 2 || reason.startsWith('Nie ma lobby') || reason.startsWith('Nie udało się') || reason === 'FULL') { mode = 'pserver'; serverFails = 0; net.join('SERVER'); }
      else setTimeout(() => joinMain(), 800 + Math.random() * 2000);   // serwer na chwilę zniknął → spróbuj znowu
      return;
    }
    if (mode === 'pserver') {
      if (reason.startsWith('Nie ma lobby') || reason.startsWith('Nie udało się') || reason === 'FULL' || ++serverFails >= 2) { mode = 'p2p'; srv = 1; serverFails = 0; net.join(srvCode()); }
      else setTimeout(() => net.join('SERVER'), 800 + Math.random() * 2000);
      return;
    }
    if (reason.startsWith('Host zamknął') || reason.startsWith('Połączenie')) { mode = 'server'; setTimeout(() => joinMain(), 500 + Math.random() * 2000); return; }
    if (reason === 'FULL') { srv = srv >= 40 ? 1 : srv + 1; net.join(srvCode()); return; }   // pełny → następny serwer
    // host tego serwera istnieje, ale nie odpowiada (zawieszona karta / telefon w tle) → następny serwer zamiast czekać w kółko
    if (reason.startsWith('Nie udało się połączyć')) { srv = srv >= 40 ? 1 : srv + 1; setTimeout(() => net.join(srvCode()), 200 + Math.random() * 600); return; }
    if (reason.startsWith('Nie ma lobby')) net.host(srvCode());
    else setTimeout(() => net.join(srvCode()), 500 + Math.random() * 2000);
  },
  onStatus: () => {},
  onList: (p) => { serverList = p; if (voice) voice.muted = new Set(p.filter(x => x.muted).map(x => x.id)); drawPlayers(); },
});
addEventListener('beforeunload', () => net.leave(true));

// ---------- tabelka graczy na serwerze: przycisk „Gracze” / klawisz Tab ----------
// stały serwer wysyła pełną listę nicków; w trybie zapasowym (serwery w przeglądarkach) — ja + gracze, których znam
let serverList = null;
const playersBtn = document.createElement('button'); playersBtn.id = 'players-btn'; document.body.append(playersBtn);
const playersBox = document.createElement('div'); playersBox.id = 'players-box'; document.body.append(playersBox);
function playerNicks() {
  if (mode === 'server' && serverList) return serverList;   // [{ n, id, admin }]
  return [myNick, ...[...remotes.map.values()].map(r => r.nick || 'Gracz')].filter(Boolean).map(n => ({ n }));
}
function drawPlayers() {
  const list = playerNicks();
  playersBtn.textContent = `Gracze: ${list.length}`;
  if (playersBox.style.display !== 'block') { drawPlayers.key = ''; return; }
  const key = JSON.stringify([list, isAdmin, net.myId]);
  if (key === drawPlayers.key) return;   // bez zmian — nie przerysowuj (inaczej kliknięcie w BAN trafia w znikający przycisk)
  drawPlayers.key = key;
  playersBox.replaceChildren();
  const h = document.createElement('div'); h.className = 'ph'; h.textContent = `Gracze na serwerze (${list.length})`; playersBox.append(h);
  const t = document.createElement('table');
  let mine = false;
  [...list].sort((a, b) => a.n.localeCompare(b.n, 'pl')).forEach(({ n, id, admin, muted }, i) => {
    const tr = t.insertRow();
    tr.insertCell().textContent = i + 1;
    const td = tr.insertCell();
    const me = id ? id === net.myId : n === myNick && !mine;
    if (me) { mine = true; td.append(Object.assign(document.createElement('b'), { textContent: n })); }   // własny nick na biało
    else td.textContent = n;
    if (admin) td.append(' ★');   // admin
    if (muted) td.append(' (mute)');   // wyciszony
    if (isAdmin && id && !me && !admin) {   // admin: ban z tabelki
      const b = Object.assign(document.createElement('button'), { className: 'ban-btn', textContent: 'BAN' });
      // potwierdzenie drugim kliknięciem (okienko confirm() bywa blokowane w ramce na stronie sklepu)
      b.addEventListener('click', (e) => { e.stopPropagation(); if (b.dataset.sure) net.send({ t: 'ban', target: id }); else { b.dataset.sure = 1; b.textContent = 'NA PEWNO?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'BAN'; }, 3000); } });
      const m = Object.assign(document.createElement('button'), { className: 'ban-btn mute-btn', textContent: muted ? 'ODCISZ' : 'MUTE' });
      m.addEventListener('click', (e) => { e.stopPropagation(); net.send({ t: 'mute', target: id }); });
      td.append(b, m);   // zaraz przy nicku
    }
  });
  playersBox.append(t);
}
const togglePlayers = () => { playersBox.style.display = playersBox.style.display === 'block' ? 'none' : 'block'; drawPlayers(); };
playersBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePlayers(); });
addEventListener('keydown', (e) => { if (e.code === 'Tab' && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); if (!e.repeat) togglePlayers(); } });
setInterval(drawPlayers, 1000);
// gra schowana (inna karta, telefon zablokowany): po 20 s oddaję serwer (host) / wychodzę (gracz), żeby nie blokować innych
// i nie wisieć jako zamrożona postać; po powrocie łączę się od nowa
let hiddenTimer = null, leftHidden = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(hiddenTimer);
    hiddenTimer = setTimeout(() => { if (net.active) { leftHidden = true; if (ah.me) standUp(); net.leave(true); remotes.clear(); voice?.reset(); } }, 20000);
  } else {
    clearTimeout(hiddenTimer);
    if (leftHidden && myNick) { leftHidden = false; srv = 1; mode = 'server'; joinMain(); }
  }
});

// ---------- czat głosowy (proximity): przycisk „Mikrofon” / klawisz V ----------
// ikonka nad głową gracza, który właśnie mówi: dymek z narysowanym mikrofonem i falami dźwięku (w stylu gry)
const talkTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = '#000'; g.beginPath(); g.roundRect(14, 14, 104, 88, 26); g.fill(); g.beginPath(); g.moveTo(50, 98); g.lineTo(64, 124); g.lineTo(78, 98); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(10, 8, 104, 88, 24); g.fill(); g.beginPath(); g.moveTo(48, 92); g.lineTo(60, 116); g.lineTo(74, 92); g.fill();
  g.strokeStyle = '#000'; g.lineWidth = 6; g.beginPath(); g.roundRect(10, 8, 104, 88, 24); g.stroke();
  g.fillStyle = '#5fe07a'; g.beginPath(); g.roundRect(50, 22, 24, 40, 12); g.fill(); g.stroke();   // mikrofon
  g.beginPath(); g.arc(62, 54, 20, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); g.beginPath(); g.moveTo(62, 74); g.lineTo(62, 84); g.stroke();
  g.lineWidth = 5; for (const s of [-1, 1]) for (const r of [30, 40]) { g.beginPath(); g.arc(62, 42, r, s > 0 ? -0.3 : Math.PI - 0.3 + 0.6 - 0.3, s > 0 ? 0.3 : Math.PI + 0.3); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
function setTalkIcon(root, on, t) {
  let s = root.userData.talk;
  if (!s) { if (!on) return; s = root.userData.talk = new THREE.Sprite(new THREE.SpriteMaterial({ map: talkTex, depthTest: false, transparent: true })); s.renderOrder = 11; root.add(s); }
  s.visible = on;
  if (on) { const k = 0.42 + Math.sin(t * 14) * 0.03; s.scale.set(k, k, 1); s.position.set(0, 2.55, 0); }
}
var voice = new Voice(net, remotes, () => player.pos);
window.__voice = voice;
const micBtn = document.createElement('button'); micBtn.id = 'mic-btn'; micBtn.textContent = 'Mikrofon: wył.'; document.body.append(micBtn);
async function toggleMic() {
  const r = await voice.toggle();
  if (r === null) showMessage('Brak dostępu do mikrofonu — zezwól w przeglądarce.');
  else if (r) showMessage('Mikrofon włączony — słyszą cię gracze w pobliżu.');
  micBtn.textContent = voice.on ? 'Mikrofon: wł.' : 'Mikrofon: wył.';
  micBtn.classList.toggle('on', voice.on);
}
micBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMic(); });
micBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
addEventListener('keydown', (e) => { if (e.code === 'KeyV' && !e.repeat && document.activeElement?.tagName !== 'INPUT' && !nickBox?.isConnected) toggleMic(); });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => voice.resume());   // telefony puszczają dźwięk dopiero po dotknięciu

// ---------- air hockey: stół w lewym dolnym rogu podwórka (południowy zachód, przy murku) ----------
var ah = new AirHockey(scene, world, net, () => myNick, params.has('mute'));
ah.ear = player.pos;
// jeden stół przy zachodnim murku — każdy gracz odpala na nim własne lobby (osobny mecz), do czekających można dołączyć
const ahTable = ah.addTable(motel.spawn.x - 11.8, 0);
const ahIts = ['a', 'b'].map((side) => {
  const sp = ah.standPos(ahTable, side); sp.z += (side === 'a' ? 1 : -1) * 1.0;   // przed barierą wokół stołu
  const it = world.addInteract(sp.x, 0.5, sp.z, 1.4, '');
  it.hintY = 1.5;
  it.action = () => openAhMenu(side);
  return it;
});
ah.onMove = (side) => teleport(ah.standPos(ahTable, side), ah.standFacing(side));   // automatyczne połączenie dwóch samotnych graczy
function ahSeat(side) { if (!side) return; closeAhMenu(); teleport(ah.standPos(ahTable, side), ah.standFacing(side)); }
// menu przy stole: „Nowa gra” (własne lobby) albo dołącz do kogoś, kto czeka
const ahMenu = document.createElement('div'); ahMenu.id = 'ah-menu'; document.body.append(ahMenu);
function openAhMenu(side) {
  const wait = ah.joinable();
  // 0–1 czekających: od razu do gry (dołączenie do czekającego albo własny stół po tej stronie, z której podszedłem)
  if (wait.length <= 1) { ahSeat(ah.quickPlay(side)); return; }
  document.exitPointerLock?.();
  ahMenu.innerHTML = '<div class="t">AIR HOCKEY</div>';
  const btn = (txt, fn, key) => { const b = document.createElement('button'); b.textContent = (touch.enabled ? '' : `[${key}] `) + txt; b.onclick = fn; ahMenu.append(b); };
  wait.slice(0, 4).forEach((l, i) => btn(`Zagraj z: ${(l.seats.a || l.seats.b).nick}`, () => ahSeat(ah.join(l)), i + 1));
  btn('Nowa gra (twój stół)', () => ahSeat(ah.createOwn(side)), Math.min(wait.length, 4) + 1);
  btn('Anuluj', closeAhMenu, 'Esc');
  ahMenu.style.display = 'flex';
}
function closeAhMenu() { ahMenu.style.display = 'none'; }
addEventListener('keydown', (e) => {
  if (ahMenu.style.display !== 'flex') return;
  const n = +e.key; const bs = ahMenu.querySelectorAll('button');
  if (e.code === 'Escape') closeAhMenu();
  else if (n >= 1 && n < bs.length) bs[n - 1].click();
});
function standUp() {
  const tb = ahTable, side = ah.me.side;
  ah.leave();
  model.root.visible = true;
  const back = ah.standPos(tb, side); back.z += (side === 'a' ? 1 : -1) * 1.3;   // za barierę wokół stołu
  teleport(back, ah.standFacing(side));
}
net.h.onAh = (d) => ah.onMsg(d);
{ const onLeave = net.h.onLeave, onClosed = net.h.onClosed;
  net.h.onLeave = (id) => { onLeave(id); ah.onLeave(id); };
  net.h.onClosed = (r) => { onClosed(r); ah.reset(); }; }
addEventListener('keydown', (e) => { if (e.code === 'Escape' && ah.me) standUp(); });

// ---------- krzesła i leżaki: E = usiądź / połóż się, ruch albo E = wstań ----------
let seated = null;
for (const seat of [...motel.seats, ...motel.winter.apt.seats]) {   // (base = podłoga, gdy siedzisko jest na piętrze: kanapa w mieszkaniu)
  const b = seat.base ?? 0;
  const it = world.addInteract(seat.pos.x, b + 0.5, seat.pos.z, seat.kind === 'lie' ? 1.0 : 0.75, seat.kind === 'lie' ? '[E] Połóż się' : '[E] Usiądź');
  it.prompt = seat.kind === 'lie' ? '[E] Połóż się' : '[E] Usiądź';
  it.hintY = b + (seat.kind === 'lie' ? 1.3 : 1.4);
  it.action = () => {
    seated = seat;
    if (seat.base !== undefined) player.noPhysics = true;   // od razu: inaczej kolizja kanapy wypchnie postać w tej samej klatce
    if (seat.base !== undefined) { gcam.yaw = Math.PI / 2; gcam.pitch = 0.08; }   // kanapa: wzrok na telewizor
    teleport(seat.pos, seat.facing);
    player.freeze(1e9, seat.kind);
  };
}
function getUp() {
  if (!seated) return;
  const s = seated; seated = null;
  player.busy = 0; player.setState('idle');
  teleport(s.exit, s.facing);
}

// ---------- automat z przekąskami przy recepcji (vending.js) ----------
var vm = new VendingMachine(scene, world, motel.spawn.x + 3.85, -10.55, net, params.has('mute'));
vm.ear = player.pos;
vm.it.action = () => { teleport(vm.standPos, Math.PI); vm.open(); };
// telefon: duża klawiatura automatu na ekranie (przyciski na modelu są za małe dla palca)
const vmPad = document.createElement('div'); vmPad.id = 'vm-pad';
for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK']) {
  const b = document.createElement('button'); b.textContent = k; if (k === 'C' || k === 'OK') b.className = k === 'C' ? 'c' : 'ok';
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); vm.press(k); });
  vmPad.append(b);
}
document.body.append(vmPad);
// telefon: przycisk pełnego ekranu (chowa pasek przeglądarki; działa też w okienku gry na stronie sklepu)
{
  const de = document.documentElement, can = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  if (touch.enabled && can) {
    const fs = document.createElement('button'); fs.id = 'fs-btn'; document.body.append(fs);
    const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const upd = () => { fs.textContent = isFs() ? 'Zamknij pełny ekran' : 'Pełny ekran'; };
    fs.addEventListener('click', () => {
      try {
        if (isFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' });
      } catch { /* przeglądarka nie pozwala */ }
    });
    addEventListener('fullscreenchange', upd); addEventListener('webkitfullscreenchange', upd); upd();
  }
}
vm.it.hintY = 2.15;   // „E” nad automatem

// ---------- ekwipunek: pasek 6 slotów (1–6 = wybór, Q = użyj), zapis w przeglądarce ----------
const inv = new Inventory((i, item, src) => { if (src === 'pointer' && item.id.startsWith('snack_')) useItem(); });
// pasek rośnie razem z oknem (na dużym ekranie wygląda tak samo jak w małym oknie)
const scaleHotbar = () => {
  const z = Math.max(1, innerHeight / 620);
  inv.el.style.zoom = touch.enabled ? Math.min(1, innerWidth / 460) * 0.72 : z * 0.75;   // telefon: pasek mieści się w szerokości ekranu
  inv.label.style.zoom = touch.enabled ? 0.8 : z * 0.8;   // napis czytelny, tuż nad paskiem
  if (!touch.enabled) inv.label.style.bottom = '70px';
};
scaleHotbar(); addEventListener('resize', scaleHotbar);
vm.onTake = (id) => { const ok = inv.add(id); if (ok) inv.select(inv.slots.findIndex(s => s && s.id === id)); return ok; };
addEventListener('keydown', (e) => {
  const m = /^Digit([1-6])$/.exec(e.code);
  if (m && !vm.active && !nickBox.isConnected) inv.select(+m[1] - 1);
});
net.h.onVm = (d) => vm.vend(String(d.k), false);
net.h.onTv = (d) => setTv(!!d.on, d.on ? (+d.pos || 0) + Math.max(0, (Date.now() - (+d.at || Date.now())) / 1000) : undefined);
addEventListener('keydown', (e) => { if (e.code === 'Escape' && vm.active) { vm.close(); model.root.visible = true; } });

// ---------- kino za drzwiami recepcji (worlds/cinema.js): wejście, wyjście, film z YouTube na ekranie (youtube.js) ----------
const cinema = motel.cinema;
const yt = new CinemaScreen(cinema, camera, net);
net.h.onYt = (d) => yt.onMsg(d);
// telewizor w salonie mieszkania (blok A): leci maraton SpongeBoba z oficjalnego kanału Nickelodeon Polska jak program
// w telewizji — wszyscy widzą to samo miejsce filmu (czas od północy modulo długość), bez wysyłania czegokolwiek
const TV_VIDEO = 'IhER9XpHKxo', TV_LEN = 13600;   // youtube.com/watch?v=IhER9XpHKxo (3:47:01, bez ostatnich sekund)
const tvPos = new THREE.Vector3();
// radio w sklepie: piosenka użytkownika przez filtry jak z małego głośnika (pasmo 380–3400 Hz, podbite środki, lekki przester, szum);
// słychać ją tym głośniej, im bliżej radia, przez ściany sklepu ciszej
const shopRadio = {};
function updateShopRadio() {
  const ctx = footsteps.ctx;
  if (!ctx || ctx.state !== 'running' || !winter.shopRadio) return;
  if (!shopRadio.out) {
    const el = shopRadio.el = new Audio('assets/music/decyzje.mp3'); el.loop = true;
    el.addEventListener('loadedmetadata', () => { el.currentTime = (Date.now() / 1000) % el.duration; }, { once: true });   // „radio” gra cały czas, nie od początku
    const f = (type, freq, q, gain) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = freq; if (q) b.Q.value = q; if (gain) b.gain.value = gain; return b; };
    const shaper = ctx.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); }
    shaper.curve = curve;
    const out = shopRadio.out = ctx.createGain(); out.gain.value = 0;
    const chain = [ctx.createMediaElementSource(el), f('highpass', 380, 0.8), f('lowpass', 3400, 0.9), f('peaking', 1600, 0.9, 7), shaper, out, ctx.destination];
    chain.reduce((a, b) => (a.connect(b), b));
    if (footsteps.noise) {   // cichy szum eteru
      const n = ctx.createBufferSource(); n.buffer = footsteps.noise; n.loop = true;
      const ng = ctx.createGain(); ng.gain.value = 0.035;
      n.connect(f('bandpass', 2500, 0.7)).connect(ng).connect(out); n.start();
    }
    el.play().catch(() => {});
  }
  const d = winter.shopRadio.distanceTo(player.pos), inside = winter.inShop(player.pos);
  const near = Math.pow(Math.max(0, Math.min(1, 1 - (d - 1) / 20)), 2) * (inside ? 1 : 0.4);
  const vol = (music.maxVolume > 0 ? music.userVolume * 0.35 : 0) * near;
  shopRadio.out.gain.setTargetAtTime(vol, ctx.currentTime, 0.15);
}
const aptTv = new CinemaScreen({ screen: motel.winter.apt.tvScreen, screenSize: motel.winter.apt.tvSize }, camera, { send() {} }, 640);
aptTv.play(TV_VIDEO, (Date.now() / 1000) % TV_LEN, false);
// 3:00 w nocy (czas polski), oglądając na pełnym ekranie: program przerwany — obrazek z napisem i muzyka (pliki gracza,
// assets/o3/). Po wyjściu z pełnego ekranu w rogu salonu stoi postać (w połowie za regałem); znika, gdy wstaniesz albo przełączysz kamerę.
// Do testu: &o3 w adresie udaje 3:00, albo panel pod ~.
const O3 = { state: 'idle', mat: null, model: null, audio: null, force: false };   // idle → shown (pełny ekran) → out (postać) → done (do wstania)
const o3Hour = () => O3.force || params.has('o3') || +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hour: 'numeric', hourCycle: 'h23' }).format(new Date()) === 3;
{
  const c = document.createElement('canvas'); c.width = 640; c.height = 480;   // proporcje ekranu telewizora (4:3)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  O3.mat = new THREE.MeshBasicMaterial({ map: tex });
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d'), k = Math.max(c.width / img.width, c.height / img.height);
    g.drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) / 2, img.width * k, img.height * k);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 352, 640, 128);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 6; g.lineJoin = 'round';
    for (const [t, y, px] of [['PROGRAM PRZERWANY', 400, 44], ['ZARAZ KTOŚ WEJDZIE DO TWOJEGO DOMU', 450, 26]]) {
      g.font = `bold ${px}px Arial`; g.strokeText(t, 320, y); g.fillText(t, 320, y);
    }
    tex.needsUpdate = true;
  };
  img.src = 'assets/o3/obraz.png';
}
function buildNeighbour() {   // „sąsiad”: wysoki, chudy, szary, w swetrze; ręce zwisają do kolan (stopy w 0, twarzą na +z)
  const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t; };
  const L = (color, map) => new THREE.MeshLambertMaterial({ color, map, emissive: 0x2a2a2a, emissiveMap: map ?? null });
  const skinM = new THREE.MeshLambertMaterial({ color: 0xc8c6bc, emissive: 0x4a4844 }), pantsM = L(0x2a2622), shoeM = L(0x141210);
  const knitM = L(0xffffff, cv(32, 32, (g, w, h) => {   // sweter: bordo, białe paski i romby, oczka dzianiny
    g.fillStyle = '#5a1a1c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8e0d0'; g.fillRect(0, 9, w, 2); g.fillRect(0, 21, w, 2);
    for (let x = 0; x < w; x += 8) for (const [dx, dy] of [[3, 13], [4, 14], [2, 14], [3, 15], [4, 16], [2, 16], [3, 17], [5, 15], [1, 15]]) g.fillRect(x + dx, dy, 1, 1);
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < h; y += 2) for (let x = (y / 2) % 2; x < w; x += 2) g.fillRect(x, y, 1, 1);
  }));
  const faceM = new THREE.MeshLambertMaterial({ transparent: true, emissive: 0x606060, map: cv(64, 64, (g) => {   // zapadnięte oczodoły z białymi kropkami, za szeroki zaciśnięty uśmiech
    g.fillStyle = '#14100e'; for (const x of [16, 38]) { g.beginPath(); g.ellipse(x + 5, 24, 7, 7, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#f4f0e8'; g.fillRect(20, 23, 2, 2); g.fillRect(42, 23, 2, 2);
    g.strokeStyle = '#2a1a18'; g.lineWidth = 3; g.beginPath(); g.moveTo(6, 40); g.quadraticCurveTo(32, 54, 58, 40); g.stroke();
    g.fillStyle = '#d8d2c0'; for (let x = 14; x < 50; x += 4) g.fillRect(x, 44 + Math.round(Math.sin((x - 14) / 36 * Math.PI) * 4), 2, 2);   // zęby przez szparę
    g.fillStyle = 'rgba(40,30,30,0.5)'; g.fillRect(30, 30, 4, 6);   // nos
  }) });
  const g = new THREE.Group(), add = (geo, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.z = rz; g.add(o); return o; };
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.12, 0.95, 0.13), pantsM, s * 0.09, 0.5, 0);
    add(new THREE.BoxGeometry(0.13, 0.07, 0.24), shoeM, s * 0.09, 0.035, 0.04);
    add(new THREE.BoxGeometry(0.085, 0.86, 0.1), knitM, s * 0.27, 1.17, 0, s * 0.04);                 // rękawy w dół
    add(new THREE.BoxGeometry(0.07, 0.14, 0.05), skinM, s * 0.29, 0.68, 0, s * 0.04);                 // dłoń
    for (let f = 0; f < 4; f++) add(new THREE.BoxGeometry(0.013, 0.17, 0.016), skinM, s * 0.29 + (f - 1.5) * 0.017, 0.54, 0.01, s * 0.04);   // długie palce
  }
  add(new THREE.BoxGeometry(0.44, 0.66, 0.22), knitM, 0, 1.3, 0);
  add(new THREE.BoxGeometry(0.46, 0.1, 0.24), knitM, 0, 1.6, 0);                                      // zgarbione ramiona
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 8), skinM, 0, 1.7, 0);
  const head = new THREE.Group(); head.position.set(0.02, 1.88, 0); head.rotation.z = -0.28; g.add(head);   // przekrzywiona głowa
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skinM); skull.scale.set(1, 1.3, 1.05); head.add(skull);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.26), faceM); face.position.set(0, -0.01, 0.15); head.add(face);
  return g;
}
// postać w rogu: domyślnie sąsiad; w panelu pod ~ można wczytać własny model (OBJ + tekstura albo GLB), przesunąć go,
// obrócić, przeskalować i (gdy ma szkielet) ustawić pozę kośćmi. Ustawienia w localStorage, pliki modelu w IndexedDB.
const O3_KEY = 'mbm-o3', O3_DEF = { dx: 0, dy: 0, dz: 0, rot: 0, h: 2.0, pose: {}, arm: 'T', armDeg: 85, sh: 1, flip: false };
const o3Set = (() => { try { return { ...O3_DEF, ...JSON.parse(localStorage.getItem(O3_KEY) || '{}') }; } catch { return { ...O3_DEF }; } })();
const o3Save = () => { try { localStorage.setItem(O3_KEY, JSON.stringify(o3Set)); } catch { /* */ } };
const o3db = (mode, fn) => new Promise((res, rej) => {   // jeden magazyn 'files', klucz 'model' → [{ name, blob }]
  const rq = indexedDB.open('mbm-o3', 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore('files');
  rq.onerror = () => rej(rq.error);
  rq.onsuccess = () => { const tx = rq.result.transaction('files', mode), r = fn(tx.objectStore('files')); tx.oncomplete = () => res(r?.result); tx.onerror = () => rej(tx.error); };
});
async function loadCustom(files, texBlob) {   // files: [{ name, blob }], texBlob: osobna tekstura → obiekt ze stopami w 0, wysokość 1
  const by = (re) => files.find((f) => re.test(f.name));
  const glb = by(/\.(glb|gltf)$/i), objF = by(/\.obj$/i), img = by(/\.(png|jpe?g|webp)$/i);
  let obj;
  if (glb) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    obj = (await new GLTFLoader().parseAsync(await glb.blob.arrayBuffer(), '')).scene;
  } else if (objF) {
    const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
    obj = new OBJLoader().parse(await objF.blob.text());
    o3Texture(obj, img ? await o3Map(img.blob) : null);
  } else throw new Error('Wybierz plik .obj (z teksturą .png/.jpg) albo .glb');
  if (texBlob) o3Texture(obj, await o3Map(texBlob));
  obj.userData.arms = prepArms(obj);
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = 1 / Math.max(size.y, 1e-6);
  const w = new THREE.Group(); obj.position.set(-c.x, -box.min.y, -c.z); w.add(obj); w.scale.setScalar(k);
  return w;
}
async function o3Map(blob) { const m = await new THREE.TextureLoader().loadAsync(URL.createObjectURL(blob)); m.colorSpace = THREE.SRGBColorSpace; m.magFilter = THREE.NearestFilter; return m; }
function o3Texture(obj, map) {   // ta sama tekstura na wszystkie siatki modelu (bez = szary)
  obj.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshLambertMaterial({ color: map ? 0xffffff : 0xbbbbbb, map, emissive: 0x404040, emissiveMap: map }); });
}
// ---------- pozy rąk dla modeli bez szkieletu (np. OBJ w T-pose) ----------
// Siatki zapieczone w układzie modelu; ramiona = wierzchołki dalej od osi niż tułów (mierzony na wysokości brzucha),
// obracane w barku: w dół (w pionie) albo do przodu (w poziomie). Przejście w barku wygładzone, żeby się nie rwało.
function prepArms(obj) {
  const meshes = [];
  obj.updateMatrixWorld(true);
  let skinned = false; obj.traverse((o) => { if (o.isSkinnedMesh) skinned = true; else if (o.isMesh) meshes.push(o); });
  if (skinned || !meshes.length) return null;   // ze szkieletem: pozę ustawia się kośćmi
  const inv = obj.matrixWorld.clone().invert();
  for (const m of meshes) {
    m.geometry = m.geometry.clone(); m.geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); obj.add(m);
    m.geometry.userData.p0 = m.geometry.attributes.position.array.slice();
    if (m.geometry.attributes.normal) m.geometry.userData.n0 = m.geometry.attributes.normal.array.slice();
  }
  const box = new THREE.Box3(); for (const m of meshes) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
  const H = box.max.y - box.min.y, ax = box.max.x - box.min.x >= box.max.z - box.min.z ? 0 : 2, fx = 2 - ax;   // oś rąk: x albo z
  const c = (box.min.getComponent(ax) + box.max.getComponent(ax)) / 2, fc = (box.min.getComponent(fx) + box.max.getComponent(fx)) / 2;
  let tw = 0, ys = 0, n = 0;
  const each = (fn) => { for (const m of meshes) { const p = m.geometry.userData.p0; for (let i = 0; i < p.length; i += 3) fn(p[i + ax] - c, p[i + 1]); } };
  each((a, y) => { if (y > box.min.y + 0.3 * H && y < box.min.y + 0.55 * H) tw = Math.max(tw, Math.abs(a)); });   // tułów na wysokości brzucha
  if (!tw) tw = (box.max.getComponent(ax) - box.min.getComponent(ax)) * 0.15;
  each((a, y) => { if (Math.abs(a) > tw * 1.25) { ys += y; n++; } });
  return { meshes, ax, fx, c, fc, tw, H, y0: box.min.y, ay: n ? ys / n : box.min.y + 0.8 * H, tpose: n > 0 };
}
function poseArms(A, mode, deg, shF, flip) {   // mode: 'T' | 'down' | 'fwd'; deg = kąt; shF = bark (× szerokość tułowia)
  if (!A) return;
  const s = A.tw * shF, th = (mode === 'T' ? 0 : deg) * Math.PI / 180, F = flip ? -1 : 1;
  for (const m of A.meshes) {
    const g = m.geometry, p0 = g.userData.p0, n0 = g.userData.n0, p = g.attributes.position.array, nn = g.attributes.normal?.array;
    for (let i = 0; i < p0.length; i += 3) {
      p[i] = p0[i]; p[i + 1] = p0[i + 1]; p[i + 2] = p0[i + 2]; if (nn) { nn[i] = n0[i]; nn[i + 1] = n0[i + 1]; nn[i + 2] = n0[i + 2]; }
      const a = p0[i + A.ax] - A.c, d = Math.abs(a), y = p0[i + 1];
      if (!th || d <= s || y < A.ay - 0.3 * A.H) continue;   // tułów (do barku) stoi w miejscu
      const w = Math.min(1, (d - s) / (s * 0.2)), t = th * w, cs = Math.cos(t), sn = Math.sin(t), sd = Math.sign(a);
      const u = d - s;
      if (mode === 'fwd') {   // w poziomie: na zewnątrz → do przodu
        const f = p0[i + A.fx] - A.fc;
        p[i + A.ax] = A.c + sd * (s + u * cs - F * sd * f * sn * sd); p[i + A.fx] = A.fc + F * u * sn + f * cs;
        if (nn) { const na = n0[i + A.ax] * sd, nf = n0[i + A.fx]; nn[i + A.ax] = sd * (na * cs - F * nf * sn); nn[i + A.fx] = F * na * sn + nf * cs; }
      } else {                // w pionie: na zewnątrz → w dół
        const v = y - A.ay;
        p[i + A.ax] = A.c + sd * (s + u * cs + v * sn); p[i + 1] = A.ay - u * sn + v * cs;
        if (nn) { const na = n0[i + A.ax] * sd, ny = n0[i + 1]; nn[i + A.ax] = sd * (na * cs + ny * sn); nn[i + 1] = -na * sn + ny * cs; }
      }
    }
    g.attributes.position.needsUpdate = true; if (nn) g.attributes.normal.needsUpdate = true; g.computeBoundingSphere();
  }
}
const O3P = { root: null, body: null, bones: [], preview: false };
function o3Root() {   // róg salonu za regałem (z kanapy widać pół postaci zza boku regału)
  if (O3P.root) return O3P.root;
  const tv = winter.apt.tvScreen.getWorldPosition(new THREE.Vector3());
  O3P.base = { x: tv.x - 0.5, y: tv.y - 1.2, z: tv.z - 3.42, rot: Math.atan2(3.8, 3.5) };   // twarzą w stronę kanapy
  O3P.root = new THREE.Group(); scene.add(O3P.root); o3Apply(); o3Vis();
  return O3P.root;
}
function o3Apply() {
  const r = O3P.root; if (!r) return;
  r.position.set(O3P.base.x + o3Set.dx, O3P.base.y + o3Set.dy, O3P.base.z + o3Set.dz);
  r.rotation.y = O3P.base.rot + THREE.MathUtils.degToRad(o3Set.rot);
  if (O3P.body) O3P.body.scale.setScalar(o3Set.h * (O3P.body.userData.unit || 1));
  poseArms(O3P.body?.children[0]?.userData.arms, o3Set.arm, o3Set.armDeg, o3Set.sh, o3Set.flip);
  for (const b of O3P.bones) { const d = o3Set.pose[b.name] || [0, 0, 0], r0 = b.userData.rest; b.rotation.set(r0.x + d[0] * Math.PI / 180, r0.y + d[1] * Math.PI / 180, r0.z + d[2] * Math.PI / 180); }
}
function o3Vis() { if (O3P.root) O3P.root.visible = O3.state === 'out' || O3P.preview; }
async function o3SetBody(files, tex) {   // files = null → sąsiad; tex = osobna tekstura (Blob)
  const root = o3Root();
  let body;
  if (files) { body = await loadCustom(files, tex); body.userData.unit = body.scale.x; }
  else { body = buildNeighbour(); body.userData.unit = 1 / 2.0; body.userData.def = true; }   // sąsiad ma 2 m
  if (O3P.body) root.remove(O3P.body);
  O3P.body = body; root.add(body);
  O3P.bones = []; body.traverse((o) => { if (o.isBone) { o.userData.rest = o.rotation.clone(); O3P.bones.push(o); } });
  o3Apply(); o3Panel?.bones(); o3Panel?.sync();
}
function o3Model() {   // wczytywane przy pierwszej potrzebie: zapisany własny model albo sąsiad
  return Promise.all([o3db('readonly', (st) => st.get('model')).catch(() => null), o3db('readonly', (st) => st.get('tex')).catch(() => null)])
    .then(([files, tex]) => o3SetBody(files || null, tex || null).catch((e) => { sysMsg('Nie udało się wczytać zapisanego modelu: ' + e.message); return o3SetBody(null); }))
    .then(() => O3P.root);
}
// ---------- panel pod ~ (tyldą) ----------
let o3Panel = null;
function makeO3Panel() {
  const el = document.createElement('div'); el.id = 'o3-panel';
  el.style.cssText = 'position:fixed;right:12px;top:60px;width:270px;max-height:80vh;overflow:auto;padding:10px 12px;background:rgba(10,10,14,0.88);color:#eee;font:12px Arial,sans-serif;border:1px solid #555;border-radius:6px;z-index:1000;display:none';
  const sl = (key, label, min, max, step) => `<label style="display:block;margin:6px 0 0">${label}: <b data-v="${key}"></b><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" style="width:100%"></label>`;
  el.innerHTML = `<div style="font-weight:bold;font-size:13px;margin-bottom:6px">Jumpscare / postać w rogu <span style="float:right;opacity:.6">~ zamyka</span></div>
    <label><input type="checkbox" data-c="force"> Jumpscare na TV teraz (bez czekania do 3:00)</label><br>
    <label><input type="checkbox" data-c="preview"> Pokaż postać (podgląd)</label>
    <div style="margin:8px 0 2px">Model: <b data-name></b></div>
    <input type="file" data-file multiple accept=".obj,.glb,.gltf,.png,.jpg,.jpeg,.webp" style="width:100%">
    <div style="opacity:.65;margin:2px 0 4px">.obj (+ tekstura, można zaznaczyć oba naraz) albo .glb</div>
    <div style="margin:6px 0 2px">Tekstura osobno: <b data-tname></b></div>
    <input type="file" data-tex accept=".png,.jpg,.jpeg,.webp" style="width:100%">
    <div data-armbox style="margin-top:8px;padding-top:6px;border-top:1px solid #444">
      <div style="font-weight:bold">Poza rąk (modele w T-pose)</div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;margin:4px 0"><button data-arm="T">T-pose</button><button data-arm="down" data-deg="85">Ręce w dół</button><button data-arm="down" data-deg="45">Luźno</button><button data-arm="fwd" data-deg="85">Do przodu</button></div>
      ${sl('armDeg', 'Kąt rąk', 0, 120, 1)}${sl('sh', 'Bark (gdzie się zgina)', 0.5, 2, 0.01)}
      <label><input type="checkbox" data-c="flip"> „Do przodu” idzie do tyłu → odwróć</label>
      <div data-armmsg style="opacity:.65"></div>
    </div>
    <button data-b="def">Domyślna postać</button> <button data-b="reset">Zeruj ustawienia</button>
    ${sl('dx', 'Przesuń X', -1, 4, 0.01)}${sl('dz', 'Przesuń Z', -0.5, 7, 0.01)}${sl('dy', 'Wysokość nad podłogą', -0.5, 2, 0.01)}
    ${sl('rot', 'Obrót', -180, 180, 1)}${sl('h', 'Wzrost postaci (m)', 0.3, 3.5, 0.01)}
    <div data-bones style="margin-top:8px"></div>`;
  document.body.append(el);
  const q = (s) => el.querySelector(s);
  for (const e of ['keydown', 'keyup']) el.addEventListener(e, (ev) => { if (ev.code !== 'Backquote') ev.stopPropagation(); });   // strzałki na suwakach nie chodzą postacią
  const sync = () => {
    for (const r of el.querySelectorAll('[data-k]')) { r.value = o3Set[r.dataset.k]; q(`[data-v="${r.dataset.k}"]`).textContent = (+o3Set[r.dataset.k]).toFixed(r.step < 1 ? 2 : 0); }
    q('[data-c="force"]').checked = !!O3.force; q('[data-c="preview"]').checked = O3P.preview; q('[data-c="flip"]').checked = !!o3Set.flip;
    const A = O3P.body?.children[0]?.userData.arms;
    q('[data-armmsg]').textContent = !O3P.body || O3P.body.userData.def ? 'Domyślny sąsiad ma już ręce w dół.' : !A ? 'Ten model ma szkielet: pozę ustaw kośćmi niżej.' : A.tpose ? `Aktualnie: ${{ T: 'T-pose', down: 'ręce w dół', fwd: 'do przodu' }[o3Set.arm]}` : 'Nie widzę rąk odstających od tułowia (to chyba nie T-pose).';
  };
  el.addEventListener('input', (ev) => {
    const k = ev.target.dataset.k;
    if (k) { o3Set[k] = +ev.target.value; o3Apply(); o3Save(); sync(); }
    const bk = ev.target.dataset.bk;
    if (bk !== undefined) { const b = O3P.bones[+q('[data-bsel]').value]; if (!b) return; const d = o3Set.pose[b.name] ||= [0, 0, 0]; d[+bk] = +ev.target.value; ev.target.previousElementSibling.textContent = d[+bk]; o3Apply(); o3Save(); }
  });
  el.addEventListener('change', async (ev) => {
    const c = ev.target.dataset.c;
    if (c === 'force') O3.force = ev.target.checked;
    if (c === 'flip') { o3Set.flip = ev.target.checked; o3Apply(); o3Save(); }
    if (ev.target.dataset.tex !== undefined && ev.target.files.length) {
      const tex = ev.target.files[0];
      try {
        if (!O3.model) await (O3.model = o3Model());
        if (!O3P.body || O3P.body.userData.def) throw new Error('najpierw wczytaj własny model');
        const map = await o3Map(tex); o3Texture(O3P.body.children[0], map);
        await o3db('readwrite', (st) => st.put(tex, 'tex'));
        q('[data-tname]').textContent = tex.name;
      } catch (e) { sysMsg('Tekstura: ' + e.message); }
      ev.target.value = '';
    }
    if (c === 'preview') { O3P.preview = ev.target.checked; if (!O3.model) O3.model = o3Model(); o3Vis(); }
    if (ev.target.dataset.bsel !== undefined) bonesSliders();
    if (ev.target.dataset.file !== undefined && ev.target.files.length) {
      const files = [...ev.target.files].map((f) => ({ name: f.name, blob: f }));
      try {
        if (!O3.model) await (O3.model = o3Model());
        o3Set.pose = {}; o3Set.arm = 'T'; await o3SetBody(files); o3Save();
        await o3db('readwrite', (st) => st.put(files, 'model')); await o3db('readwrite', (st) => st.delete('tex')); q('[data-tname]').textContent = '—';
        q('[data-name]').textContent = files.map((f) => f.name).join(', ');
        O3P.preview = true; o3Vis(); sync();
      } catch (e) { sysMsg('Model: ' + e.message); }
      ev.target.value = '';
    }
  });
  el.addEventListener('click', async (ev) => {
    if (ev.target.dataset.arm) { o3Set.arm = ev.target.dataset.arm; if (ev.target.dataset.deg) o3Set.armDeg = +ev.target.dataset.deg; o3Apply(); o3Save(); sync(); return; }
    const b = ev.target.dataset.b;
    if (b === 'def') { await o3db('readwrite', (st) => { st.delete('model'); st.delete('tex'); }).catch(() => {}); o3Set.pose = {}; o3Set.arm = 'T'; o3Save(); await o3SetBody(null); q('[data-name]').textContent = 'sąsiad (domyślny)'; q('[data-tname]').textContent = '—'; sync(); }
    if (b === 'reset') { Object.assign(o3Set, { ...O3_DEF, pose: {} }); o3Apply(); o3Save(); sync(); bonesSliders(); }
    if (b === 'bzero') { const bn = O3P.bones[+q('[data-bsel]').value]; if (bn) { delete o3Set.pose[bn.name]; o3Apply(); o3Save(); bonesSliders(); } }
  });
  function bonesSliders() {
    const box = q('[data-bones]'), sel = q('[data-bsel]');
    if (!O3P.bones.length) { box.innerHTML = '<div style="opacity:.65">Poza: ten model nie ma szkieletu (kości). Pozę ustaw w Blenderze albo wczytaj .glb ze szkieletem.</div>'; return; }
    const i = sel ? +sel.value : 0, bn = O3P.bones[i] || O3P.bones[0], d = o3Set.pose[bn.name] || [0, 0, 0];
    box.innerHTML = `<div style="font-weight:bold">Poza (kości)</div><select data-bsel style="width:100%">${O3P.bones.map((b, j) => `<option value="${j}"${j === i ? ' selected' : ''}>${b.name || 'kość ' + j}</option>`).join('')}</select>`
      + ['X', 'Y', 'Z'].map((a, j) => `<label style="display:block;margin-top:4px">Obrót ${a}: <b>${d[j]}</b><input type="range" data-bk="${j}" min="-180" max="180" step="1" value="${d[j]}" style="width:100%"></label>`).join('')
      + '<button data-b="bzero" style="margin-top:4px">Zeruj tę kość</button>';
  }
  o3db('readonly', (st) => st.get('tex')).then((t) => { q('[data-tname]').textContent = t?.name || '—'; }).catch(() => { q('[data-tname]').textContent = '—'; });
  o3db('readonly', (st) => st.get('model')).then((f) => { q('[data-name]').textContent = f ? f.map((x) => x.name).join(', ') : 'sąsiad (domyślny)'; }).catch(() => { q('[data-name]').textContent = 'sąsiad (domyślny)'; });
  return { el, sync, bones: bonesSliders };
}
// ~ (tylda): panel jumpscare'u i postaci w rogu — tylko dla admina (/admin hasło w czacie)
addEventListener('keydown', (e) => {
  if (e.code !== 'Backquote' || e.repeat || !isAdmin || (document.activeElement?.tagName === 'INPUT' && document.activeElement.type === 'text')) return;
  e.preventDefault();
  o3Panel ||= makeO3Panel();
  const open = o3Panel.el.style.display === 'none';
  o3Panel.el.style.display = open ? '' : 'none';
  if (open) { document.exitPointerLock?.(); o3Panel.sync(); o3Panel.bones(); if (!O3.model) O3.model = o3Model(); }
});
function updateO3(tvWatch) {
  const st = O3.state;
  if (st === 'idle' && tvWatch && screenView && o3Hour()) {
    O3.state = 'shown';
    if (!O3.audio) { O3.audio = new Audio('assets/o3/muzyka.mp3'); O3.audio.loop = true; }
    O3.audio.volume = music.maxVolume > 0 ? music.userVolume : 0; O3.audio.currentTime = 0; O3.audio.play().catch(() => {});
    if (!O3.model) O3.model = o3Model();
  } else if (st === 'shown' && !tvWatch) O3.state = 'done';
  else if (st === 'shown' && !screenView) O3.state = 'out';
  else if (st === 'out' && (!tvWatch || screenView)) O3.state = 'done';
  else if (st === 'done' && !tvWatch) O3.state = 'idle';
  if (O3.state !== st) {
    if (O3.state === 'done') O3.audio?.pause();
    o3Vis();
  }
  return O3.state === 'shown' || O3.state === 'out';
}
motel.doorIt.prompt = '[E] Wejdź do kina';
cinema.exitIt.action = () => fadeTo(() => teleport(motel.doorSpot, 0));
// ---------- lewe wyjście z kina → korytarz (backrooms) → zimowe blokowisko (worlds/winter.js), śnieżki (snow.js) ----------
const winter = motel.winter;
const snow = new Snow(scene, world);
winter.corrExitIt.action = () => fadeTo(() => teleport(winter.spawn, 0));
winter.homeIt.action = () => fadeTo(() => teleport(winter.corrEnd, Math.PI / 2));
// lepienie z każdego śniegu: niewidoczny punkt „E” tuż przed graczem, kiedy stoi na śniegu (nie na lodzie / w korytarzu);
// leży o krok dalej niż gracz, więc drzwi i inne rzeczy bliżej mają pierwszeństwo
const onSnow = () => winter.inEstate(player.pos) && !player.skate && !winter.inBuilding(player.pos) && !winter.onPaved(player.pos) && player.pos.y < 0.1;
const groundSnowIt = world.addInteract(0, -999, 0, 1.0, ''); groundSnowIt.prompt = '[E] Ulep śnieżkę';
for (const it of [...winter.driftIts, groundSnowIt]) it.action = () => {
  if (snow.busy || eater.busy || held || seated) return;
  snow.make(player, () => { if (inv.add('snowball')) inv.select(inv.slots.findIndex(s => s?.id === 'snowball')); });
};
const camDir = new THREE.Vector3();
function throwSnow() {
  if (snow.busy || eater.busy || held || seated || player.busy > 0) return;
  camera.getWorldDirection(camDir);
  inv.consume(inv.selected);
  snow.throw(player, camDir, (p, v) => net.send({ t: 'sb', x: r2(p.x), y: r2(p.y), z: r2(p.z), vx: r2(v.x), vy: r2(v.y), vz: r2(v.z) }));
}
net.h.onSb = (d) => {
  const n = [d.x, d.y, d.z, d.vx, d.vy, d.vz].map(Number);
  if (!n.every(Number.isFinite) || Math.hypot(n[3], n[4], n[5]) > 40) return;
  snow.spawn(new THREE.Vector3(n[0], n[1], n[2]), new THREE.Vector3(n[3], n[4], n[5]), String(d.id));
};
const snowTargets = [];
// ---------- megafon: leży na łóżku w pokoju z komputerem; E = do ekwipunku, Q = losowa fraza z nagrania (assets/sfx/mandarynki.mp3) ----------
// frazy wycięte po ciszy w nagraniu (sekundy od–do); dźwięk przez filtr jak z tuby megafonu; inni gracze słyszą (pole mg w pakiecie stanu), im bliżej, tym głośniej
const MEGA = [[0.4, 1.85], [2.1, 3.55], [5.5, 7.1], [7.1, 8.3], [8.5, 10.54]];   // (krótkie przerwy w środku słowa nie dzielą frazy — „supermenki” w całości)
let megaSeq = 0, megaLast = -1, megaUntil = 0, megaLoad = null;
function holdMegafon(mesh) {   // rączka w pięści, tuba do przodu
  mesh.scale.setScalar(0.9);
  mesh.rotation.set(0.15, Math.PI, 0);   // przód postaci to −z dłoni; tuba lekko w górę
  mesh.position.set(0, -0.02, 0);
}
{
  const meg = makeMegafon(), MP = new THREE.Vector3(12.62 - 600, 4.52 + 0.5 + 0.06, -31.4 - 1000);
  meg.rotation.set(0, 0.9, Math.PI / 2); meg.position.copy(MP); scene.add(meg);   // leży na boku na materacu
  const it = world.addInteract(MP.x, MP.y, MP.z, 1.1, ''); it.prompt = '[E] Weź megafon'; it.hintY = 0.6;
  if (inv.slots.some(s => s?.id === 'megafon')) { meg.visible = false; it.prompt = ''; }
  it.action = () => { if (!meg.visible) return; if (inv.add('megafon')) { meg.visible = false; it.prompt = ''; inv.select(inv.slots.findIndex(s => s?.id === 'megafon')); } };
}
// tuba zawsze w kierunku patrzenia postaci (lekko w górę), niezależnie od tego, jak obrócona jest dłoń w animacji
const megaQ = new THREE.Quaternion(), megaHandQ = new THREE.Quaternion(), megaE = new THREE.Euler(0, 0, 0, 'YXZ');
function aimMegafon(mesh, facing) {
  mesh.parent.updateWorldMatrix(true, false);
  megaQ.setFromEuler(megaE.set(-0.12, facing, 0));
  mesh.quaternion.copy(mesh.parent.getWorldQuaternion(megaHandQ).invert().multiply(megaQ));
}
function megaPlay(i, gain) {
  const ctx = footsteps.ctx;
  if (!ctx) return;
  if (!footsteps.buffers.mandarynki) { megaLoad ??= footsteps.load('mandarynki', 'assets/sfx/mandarynki.mp3'); return; }
  const [a, b] = MEGA[i], src = ctx.createBufferSource(); src.buffer = footsteps.buffers.mandarynki;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 450;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2000; pk.Q.value = 1; pk.gain.value = 9;
  const sh = ctx.createWaveShaper(), curve = new Float32Array(512);
  for (let k = 0; k < 512; k++) { const x = k / 255.5 - 1; curve[k] = Math.tanh(3.5 * x) / Math.tanh(3.5); }
  sh.curve = curve;
  const g = ctx.createGain(); g.gain.value = gain * 0.07;   // (użytkownik: o wiele ciszej)
  src.connect(hp).connect(lp).connect(pk).connect(sh).connect(g).connect(footsteps.master);
  src.start(0, a, b - a);
}
function megaShout() {
  if (performance.now() < megaUntil) return;   // jedna fraza naraz
  let i; do i = Math.floor(Math.random() * MEGA.length); while (i === megaLast && MEGA.length > 1);
  megaLast = i; megaSeq++;
  megaUntil = performance.now() + (MEGA[i][1] - MEGA[i][0]) * 1000;
  megaPlay(i, 1);
  if (inHand?.def === ITEMS.megafon) inHand.mesh.userData.shout = MEGA[i][1] - MEGA[i][0];
}
const megaRemoteMesh = new Map();
function updateMega(dt) {
  if (footsteps.ctx && !footsteps.buffers.mandarynki) megaLoad ??= footsteps.load('mandarynki', 'assets/sfx/mandarynki.mp3');
  const m = inHand?.def === ITEMS.megafon ? inHand.mesh : null;   // tuba drga przy krzyku
  if (m) { const s = m.userData.shout || 0; m.userData.shout = Math.max(0, s - dt); m.userData.horn.scale.setScalar(s > 0 ? 1 + Math.abs(Math.sin(performance.now() * 0.05)) * 0.06 : 1); aimMegafon(m, player.facing); }
  player.mega = m ? (m.userData.shout > 0 ? 2 : 1) : 0;
  for (const [id, r] of remotes.map) {
    const mg = r.mg | 0;
    if (r.mgSeen === undefined) r.mgSeen = mg;
    else if (mg !== r.mgSeen) { r.mgSeen = mg; const i = mg % 8, d = r.model.root.position.distanceTo(player.pos); if (mg && i < MEGA.length) { r.megaT = MEGA[i][1] - MEGA[i][0]; if (d < 40) megaPlay(i, Math.pow(1 - d / 40, 2)); } }
    r.megaT = Math.max(0, (r.megaT || 0) - dt);
    r.proxy.mega = r.mf ? (r.megaT > 0 ? 2 : 1) : 0;
    let mesh = megaRemoteMesh.get(id);
    if (r.mf && r.model.root.visible && !mesh) { mesh = makeMegafon(); holdMegafon(mesh); r.model.rightHand.add(mesh); megaRemoteMesh.set(id, mesh); }
    else if (!r.mf && mesh) { mesh.removeFromParent(); megaRemoteMesh.delete(id); }
    if (mesh) aimMegafon(mesh, r.facing);
  }
}
// trafienie śnieżką jak w Minecrafcie: trafiona postać na chwilę czerwona, odrzut w kierunku lotu kulki, „oof”
// (każdy liczy lot u siebie, więc odrzut dostaje tylko moja postać — innych przesuwa ich własna gra)
const hurtMats = new WeakMap(), hurtTint = new THREE.Color(1, 0.3, 0.3);
function hurtFlash(root) {
  if (!root.userData.hurt) root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    let r = hurtMats.get(o.material);
    if (!r) { r = o.material.clone(); r.color?.multiply(hurtTint); r.emissive?.setRGB(0.45, 0, 0); hurtMats.set(o.material, r); }
    o.userData.preHurt = o.material; o.material = r;
  });
  clearTimeout(root.userData.hurt);
  root.userData.hurt = setTimeout(() => { root.userData.hurt = 0; root.traverse((o) => { if (o.userData.preHurt) { o.material = o.userData.preHurt; delete o.userData.preHurt; } }); }, 450);
}
snow.onHit = (tg, dir) => {
  hurtFlash(tg.root);
  footsteps.play('oof', 1, Math.max(0, 1 - tg.pos.distanceTo(player.pos) / 30), 0.35);   // (plik ma 3 takie same uderzenia — gra pierwsze)   // ciszej, gdy trafiony jest daleko
  if (tg.me && !seated && !sliding && player.busy <= 0) {
    player.facing = Math.atan2(-dir.x, -dir.z); player.speed = -7; player.vy = 6.5; player.onGround = false;   // plecami w tył z podskokiem (jak w Minecrafcie)
  }
};
let envNow = null;
// huśtawki: E = usiądź, wahadło samo się rozbuja (gracz jedzie po łuku), ruch / E = zejdź
for (const sw of winter.swings) sw.it.action = () => {
  if (seated || sw.busy) return;
  seated = { kind: 'sit', pos: sw.pos, exit: sw.exit, facing: sw.facing, swing: sw };
  sw.busy = true; sw.seatSnow.visible = false;
  teleport(sw.pos, sw.facing); player.freeze(1e9, 'sit');
};
// zjeżdżalnia: wspinaczka po drabince → przejście po podeście → zjazd na siedząco → wybieg
let sliding = null;
winter.slide.it.action = () => { if (!sliding && !seated && !snow.busy) sliding = { t: 0 }; };
function updateSlide(dt) {
  // podejście → wspinanie szczebel po szczeblu → wejście na podest → siada → zjazd z przyspieszeniem → wylot z wybiegu
  const S = winter.slide, k = sliding; k.t += dt;
  const lerp = (a, b, u) => player.pos.lerpVectors(a, b, Math.min(1, Math.max(0, u)));
  const ease = (u) => u * u * (3 - 2 * u);
  const ladTop = new THREE.Vector3(S.ladder.x, S.H + 0.04, S.ladder.z), T0 = 0.35, TC = 0.32 * S.rungs, T1 = T0 + TC, T2 = T1 + 0.45, T3 = T2 + 0.35, T4 = T3 + 1.25;
  player.slideA = player.climbPh = undefined;
  if (k.t < T0) { lerp(S.bottom, S.ladder, k.t / T0); player.facing = Math.PI / 2; player.freeze(0.1, 'walk'); }
  else if (k.t < T1) {
    const r = (k.t - T0) / TC * S.rungs, step = Math.floor(r), f = r - step;   // jeden szczebel na krok: podciągnięcie, potem chwila oparcia
    player.pos.set(S.ladder.x, (step + ease(Math.min(1, f * 1.6))) * S.H / S.rungs, S.ladder.z);
    player.climbPh = r * Math.PI; player.facing = Math.PI / 2; player.freeze(0.1, 'climb');
  }
  else if (k.t < T2) { const u = (k.t - T1) / (T2 - T1); lerp(ladTop, S.top, ease(u)); player.pos.y = S.H + 0.04 + Math.sin(u * Math.PI) * 0.18; player.freeze(0.1, 'walk'); }   // przełazi na podest
  else if (k.t < T3) { player.pos.copy(S.top); player.slideA = 0; player.freeze(0.1, 'sit'); }   // siada na górze rynny
  else if (k.t < T4) { const u = (k.t - T3) / (T4 - T3); lerp(S.top, S.end, u < 0.8 ? 0.7 * (u / 0.8) ** 2 + 0 : 0.7 + 0.3 * (u - 0.8) / 0.2); player.slideA = S.ang * (u < 0.8 ? 1 : 1 - (u - 0.8) / 0.2); player.freeze(0.1, 'sit'); }   // rozpędza się, na wybiegu się prostuje
  else { player.busy = 0; player.setState('jump'); player.pos.copy(S.end); player.speed = 7; player.vy = 3.2; player.onGround = false; player.facing = Math.PI / 2; sliding = null; return; }   // wylatuje z wybiegu
  player.vy = 0;
}
let sprayT = 0, sprayLeg = 1, winterScripted = false;
function updateWinter(dt, t) {
  // na blokowisku: noc zimowa (inne niebo, mgła, światło); w reszcie gry jak było
  const e = winter.inEstate(player.pos) ? winter.env : env;
  if (e !== envNow) {
    envNow = e;
    scene.background.set(e.background); scene.fog.color.set(e.fog); scene.fog.near = e.fogNear; scene.fog.far = e.fogFar;
    hemi.color.set(e.sky); hemi.groundColor.set(e.ground); hemi.intensity = e.hemi;
    sun.color.set(e.sun ?? 0xfff4e0); sun.intensity = e.sunI ?? 0.9;
    motel.sky.visible = e === env;
  }
  player.ice = player.skate = winter.onIce(player.pos);
  // piruet: F na lodzie (stoi w miejscu i kręci się; puszczenie = koniec)
  const wantSpin = player.skate && input.key('KeyF') && !snow.busy && document.activeElement?.tagName !== 'INPUT';
  if (wantSpin !== !!player.spin) { player.spin = wantSpin; netT = 1; }
  if (player.spin) { if (Math.random() < dt * 30) { const a = Math.random() * 6.28; snow.spray(new THREE.Vector3(player.pos.x + Math.cos(a) * 0.15, player.pos.y + 0.03, player.pos.z + Math.sin(a) * 0.15), { x: Math.cos(a), z: Math.sin(a) }, { x: -Math.sin(a), z: Math.cos(a) }); } }
  // huśtawka: wahadło (łuk o promieniu łańcucha), amplituda narasta do ~40°
  const sw = seated?.swing;
  for (const s2 of winter.swings) if (s2.busy && s2 !== sw) { s2.busy = false; s2.seatSnow.visible = true; }
  if (sw) {
    // wahadło: W = odepchnięcie do przodu, S = do tyłu; naciskane w rytm bujania rozbujują coraz mocniej (bez górnej granicy)
    const typing = document.activeElement?.tagName === 'INPUT';
    const fw = !typing && input.key('KeyW', 'ArrowUp'), bw = !typing && input.key('KeyS', 'ArrowDown');
    const pump = ((fw ? 1 : 0) - (bw ? 1 : 0)) * ((fw && sw.w > 0) || (bw && sw.w < 0) ? 0.8 : 0.3);   // wolne rozbujanie, bez limitu wysokości (można aż zrobić pętlę)
    sw.w += (-(9.8 / sw.L) * Math.sin(sw.a) - 0.05 * sw.w + pump) * dt;
    sw.a += sw.w * dt;
    if (Math.abs(sw.a) > Math.PI) sw.a -= Math.sign(sw.a) * 2 * Math.PI;   // po pełnym obrocie wracamy do zakresu kąta
    sw.group.rotation.x = -sw.a;
    const R = sw.L - 0.5;   // środek obrotu ciała (0,77 m nad stopami) leży 0,5 m nad siedziskiem — kładziemy go na łańcuchu, żeby biodra zawsze były na siedzisku
    player.pos.set(sw.pos.x, sw.restY + sw.L - R * Math.cos(sw.a) - 0.5, sw.pos.z + R * Math.sin(sw.a));   // biodra na siedzisku player.vy = 0;
    player.swingA = sw.a; player.swingV = Math.max(-1, Math.min(1, sw.w / 2.5));
  } else if (player.swingA !== undefined) { player.swingA = player.swingV = undefined; }
  // huśtawka i zjeżdżalnia sterują pozycją same (bez grawitacji — inaczej postać „spadałaby” z siedziska)
  const scripted = !!(sw || sliding || seated?.base !== undefined);   // (kanapa ma kolizję — siedząc nie liczymy fizyki)
  if (scripted !== winterScripted) { winterScripted = scripted; player.noPhysics = scripted; }
  if (sliding) updateSlide(dt);
  footsteps.glide(player.skate && player.onGround ? Math.abs(player.speed) : 0, !!player.spin);
  if (onSnow()) {   // śnieżki tylko ze śniegu (nie z chodnika, schodków, klatki, sklepu)
    const f = player.facing; groundSnowIt.pos.set(player.pos.x + Math.sin(f) * 0.95, player.pos.y + 0.5, player.pos.z + Math.cos(f) * 0.95); groundSnowIt.hintY = player.pos.y + 0.25;
  } else groundSnowIt.pos.y = -999;
  // łyżwy: pył lodowy spod nogi, która się odpycha (rytm jak animacja w character.js)
  if (player.skate && Math.abs(player.speed) > 2) {
    sprayT -= dt;
    if (sprayT <= 0) {
      sprayT = 0.07; sprayLeg = -sprayLeg;
      const f = player.facing, sx = Math.cos(f) * sprayLeg, sz = -Math.sin(f) * sprayLeg;
      snow.spray(new THREE.Vector3(player.pos.x + sx * 0.2, player.pos.y + 0.03, player.pos.z + sz * 0.2), { x: sx, z: sz }, { x: -Math.sin(f), z: -Math.cos(f) });
    }
  }   // łyżwy: poślizg (player.js) i poza jazdy (character.js)
  const pose = snow.pose;
  if (pose !== player.snow) { player.snow = pose; netT = 1; }   // zmiana pozy od razu do innych
  snowTargets.length = 0;
  snowTargets.push({ id: net.myId || 'me', pos: player.pos, root: model.root, me: true });
  for (const [id, r] of remotes.map) if (r.model.root.visible) snowTargets.push({ id, pos: r.model.root.position, root: r.model.root });
  const k = snow.update(dt, t, snowTargets, net.myId || 'me');
  snow.hand(model, pose, k);
  for (const r of remotes.map.values()) snow.hand(r.model, r.proxy.snow, (t * 1.3) % 1);
}
// siedząc w kinie: F / przycisk = widok samego ekranu (kamera tak, że film wypełnia obraz), jeszcze raz = zwykła kamera
let screenView = false;
const screenBtn = document.createElement('button'); screenBtn.id = 'screen-btn'; screenBtn.style.display = 'none'; document.body.append(screenBtn);
screenBtn.addEventListener('click', (e) => { e.stopPropagation(); screenView = !screenView; });
addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && document.activeElement?.tagName !== 'INPUT' && screenBtn.style.display !== 'none') screenView = !screenView; });
function screenCamera(scr) {   // scr: kino albo telewizor ({ screen, screenSize }); kamera na wprost ekranu
  const s = scr.screen.getWorldPosition(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).applyQuaternion(scr.screen.getWorldQuaternion(new THREE.Quaternion()));
  const { w, h } = scr.screenSize, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const d = Math.max(h / 2 / tan, w / 2 / (tan * camera.aspect)) * 1.02;   // cały ekran w kadrze, bez względu na proporcje okna
  camera.position.copy(s).addScaledVector(n, d); camera.lookAt(s);
}
// płaczka „lats lats” przy basenie: pocieszona 10 razy podskakuje do drzwi recepcji i znika w środku; kto za nią wejdzie,
// siada obok niej w kinie i leci podcast z Latsem. Gdy ktoś puści w kinie coś innego — Lats wraca płakać przy basenie.
const LATS_VIDEO = 'aaCT3PaVsoc', LATS_START = 736;   // youtube.com/watch?v=aaCT3PaVsoc&t=736s
const LATS_LINES = ['chlip…', 'lats lats…', '*smark*', 'lats…?', 'lats lats', 'chlip chlip', 'lats :(', 'lats :|', 'lats :)'];
const LATS_HOME = motel.lady.root.position.clone(), LATS_HOME_ROT = motel.lady.root.rotation.y, LATS_DOOR = motel.doorSpot.clone();
let comfort = 0, latsT = 0, latsAt = 'pool', latsPlayed = false;   // latsAt: pool | lead (idzie do drzwi) | cinema
motel.ladyIt.action = () => {
  clearTimeout(latsT);
  if (++comfort < 10) { motel.lady.say(LATS_LINES[comfort - 1]); latsT = setTimeout(() => motel.lady.say('lats lats'), 15000); return; }
  comfort = 0; latsAt = 'lead';
  motel.lady.say('LATS! chodź za mną!');
};
motel.doorIt.action = () => fadeTo(() => {
  if (latsAt === 'cinema' && !latsPlayed) {   // wchodzisz za Latsem: fotel obok niego i podcast dla wszystkich w kinie
    latsPlayed = true;
    seated = motel.latsSeat;
    teleport(seated.pos, seated.facing);
    player.freeze(1e9, 'sit');
    yt.play(LATS_VIDEO, LATS_START);
  } else teleport(cinema.entry, Math.PI);
});
function updateLats(dt, t) {
  const L = motel.lady.root;
  if (yt.vid === LATS_VIDEO && latsAt !== 'cinema') { latsAt = 'cinema'; latsPlayed = true; }   // podcast puścił ktoś inny — Lats już jest w kinie
  if (latsAt === 'lead') {
    const d = LATS_DOOR.clone().sub(L.position); d.y = 0;
    const dist = d.length();
    if (dist < 0.3) { latsAt = 'cinema'; motel.lady.say('lats lats'); }
    else { L.position.addScaledVector(d.normalize(), Math.min(dist, dt * 2.2)); L.rotation.y = Math.atan2(d.x, d.z); L.position.y = Math.abs(Math.sin(t * 9)) * 0.18; }   // podskakuje w stronę drzwi
  }
  if (latsAt === 'cinema' && latsPlayed && yt.vid !== LATS_VIDEO) {   // w kinie leci coś innego → z powrotem w kąt
    latsAt = 'pool'; latsPlayed = false;
    L.position.copy(LATS_HOME); L.rotation.y = LATS_HOME_ROT;
    motel.lady.say('lats lats'); motel.cinemaLady.say('lats lats'); quipOn = false;
  }
  L.visible = latsAt !== 'cinema';
  motel.cinemaLady.root.visible = latsAt === 'cinema';
  motel.ladyIt.radius = latsAt === 'pool' ? 1.8 : 0;
}
// podczas podcastu z Latsem Lats w kinie co jakiś czas rzuca tekstem
const LATS_QUIPS = ['zjadłbym kurczaka', 'muszę znaleźć beaty na epkę z Nogilem, a nie oglądać to', 'ej, a jest popcorn?', 'kto to w ogóle puścił', 'zjadłbym kebaba', 'lats lats… nudy', 'dobra, jeszcze 5 minut i idę nagrywać', 'kurczak z frytkami by wszedł'];
let quipT = 8, quipOn = false;
function updateLatsQuips(dt) {
  if (yt.vid !== LATS_VIDEO || !cinema.inside(player.pos)) { quipT = 8; if (quipOn) { motel.cinemaLady.say('lats lats'); quipOn = false; } return; }
  if ((quipT -= dt) > 0) return;
  quipOn = !quipOn;
  motel.cinemaLady.say(quipOn ? LATS_QUIPS[Math.floor(Math.random() * LATS_QUIPS.length)] : 'lats lats');
  quipT = quipOn ? 6 : 12 + Math.random() * 14;   // tekst wisi 6 s, potem przerwa 12–26 s
}
// wózek w kinie: kubełek popcornu do ekwipunku (jedzenie: Q / klik w slot, jak przekąski z automatu)
cinema.popIt.action = () => { if (inv.add(POPCORN.id)) inv.select(inv.slots.findIndex(s => s && s.id === POPCORN.id)); else showMessage('Plecak pełny'); };
// ---------- bluza: zakładanie, wyrzucanie na ziemię, podnoszenie (przedmioty na ziemi trzyma serwer — widzą je wszyscy) ----------
function wearHoodie(on) {
  model.setHoodie(on);
  ITEMS.hoodie.verb = on ? 'Zdejmij' : 'Załóż'; inv.render();
  try { localStorage.setItem('mbm-hoodie-on', on ? '1' : ''); } catch { /* */ }
}
try { if (localStorage.getItem('mbm-hoodie-on') && inv.slots.some(s => s?.id === 'hoodie')) wearHoodie(true); } catch { /* */ }
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyG' || e.repeat || document.activeElement?.tagName === 'INPUT' || inv.current?.id !== 'hoodie') return;
  if (mode !== 'server' || !net.connected) { sysMsg('Wyrzucać można tylko na głównym serwerze.'); return; }
  const f = player.facing;
  net.send({ t: 'drop', k: 'hoodie', x: r2(player.pos.x + Math.sin(f) * 0.8), y: r2(player.pos.y), z: r2(player.pos.z + Math.cos(f) * 0.8) });
  inv.consume(inv.selected);
  if (!inv.slots.some(s => s?.id === 'hoodie')) wearHoodie(false);
});
const ground = new Map();   // iid → { mesh, it }
net.h.onItems = (list) => {
  const ids = new Set(list.map(l => String(l.i)));
  for (const [iid, g] of ground) if (!ids.has(iid)) { scene.remove(g.mesh); world.interactables.splice(world.interactables.indexOf(g.it), 1); ground.delete(iid); }
  for (const l of list) {
    const iid = String(l.i);
    if (ground.has(iid) || l.k !== 'hoodie' || ![l.x, l.y, l.z].every(Number.isFinite)) continue;
    const mesh = foldedHoodie(); mesh.position.set(l.x, l.y, l.z); mesh.rotation.y = Math.random() * 6; scene.add(mesh);
    const it = world.addInteract(l.x, l.y + 0.3, l.z, 1.3, ''); it.prompt = '[E] Podnieś bluzę';
    it.action = () => net.send({ t: 'pick', iid });
    ground.set(iid, { mesh, it });
  }
};
net.h.onGot = (k) => { if (k === 'hoodie' && inv.add('hoodie')) inv.select(inv.slots.findIndex(s => s?.id === 'hoodie')); };
// sterowanie filmem w kinie (dla wszystkich): ⏪ 10 s, pauza, 10 s ⏩ — przyciski albo J / P / L
const ytCtl = document.createElement('div'); ytCtl.id = 'yt-ctl'; ytCtl.style.display = 'none';
ytCtl.innerHTML = '<button data-a="-30">«30</button><button data-a="-10">«10</button><button data-a="p"></button><button data-a="10">10»</button><button data-a="30">30»</button><span></span>';
document.body.append(ytCtl);
const ytPauseBtn = ytCtl.querySelector('[data-a="p"]'), ytTime = ytCtl.querySelector('span');
ytCtl.addEventListener('click', (e) => { const a = e.target.dataset?.a; if (!a) return; e.stopPropagation(); a === 'p' ? yt.togglePause() : yt.seek(+a); });
addEventListener('keydown', (e) => {
  if (ytCtl.style.display === 'none' || e.repeat || document.activeElement?.tagName === 'INPUT') return;
  if (e.code === 'KeyJ') yt.seek(-10); else if (e.code === 'KeyL') yt.seek(10); else if (e.code === 'KeyP') yt.togglePause();
});
const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function updateYtCtl() {
  const on = !!yt.vid && cinema.inside(player.pos);
  if (ytCtl.style.display !== (on ? '' : 'none')) ytCtl.style.display = on ? '' : 'none';
  if (!on) return;
  const pl = yt.paused ? '▶' : '❚❚'; if (ytPauseBtn.textContent !== pl) ytPauseBtn.textContent = pl;
  const tt = fmtT(yt.pos()); if (ytTime.textContent !== tt) ytTime.textContent = tt;
}
// pulpit z tyłu sali: okienko na link do filmu
const ytBox = document.createElement('div'); ytBox.id = 'yt-box';
ytBox.innerHTML = '<div>Wklej link do filmu z YouTube</div><input type="text" maxlength="200" placeholder="https://youtu.be/..."><div class="yt-hint">Enter = puść dla wszystkich · Esc = anuluj</div>';
document.body.append(ytBox);
const ytIn = ytBox.querySelector('input');
const closeYtBox = () => { ytBox.style.display = 'none'; ytIn.blur(); };
cinema.deskIt.action = () => { ytBox.style.display = 'block'; ytIn.value = ''; ytIn.placeholder = 'https://youtu.be/...'; ytIn.focus(); document.exitPointerLock?.(); };
for (const ev of ['keydown', 'keyup']) ytIn.addEventListener(ev, (e) => {
  e.stopPropagation();
  if (ev !== 'keydown') return;
  if (e.key === 'Escape') closeYtBox();
  else if (e.key === 'Enter') {
    const v = parseYouTube(ytIn.value);
    if (v) { yt.play(v, 0); closeYtBox(); } else { ytIn.value = ''; ytIn.placeholder = 'To nie jest link do YouTube — spróbuj jeszcze raz'; }
  }
});

// ---------- okno pokoju 207: w środku mruga światło (widać z basenu) ----------
const winGlassM = scene.getObjectByName('hotelWindow'), winHoleM = scene.getObjectByName('hotelWindowBroken');
winGlassM.material = new THREE.MeshBasicMaterial({ color: 0xffd890 });
const winLight = new THREE.PointLight(0xffc870, 0, 8, 1.5);
winLight.position.copy(winGlassM.position).add(new THREE.Vector3(0, 0, 0.7));
scene.add(winLight);
function winFlicker(t) {
  const n = Math.sin(t * 7.3) + Math.sin(t * 13.7 + 1) * 0.8 + Math.sin(t * 2.3 + 2);   // nierówne mruganie jak psująca się świetlówka
  const on = n > -0.2 ? 1 : 0.08;
  winGlassM.material.color.setHex(on > 0.5 ? 0xffd890 : 0x1c2236);
  winHoleM.material.color.setScalar(on > 0.5 ? 1.0 : 0.25);
  winLight.intensity = on > 0.5 ? 9 : 0;
}

// ---------- czat: Enter / T = pisz, Enter = wyślij, Esc = anuluj; wiadomość w dymku nad postacią i na liście w rogu ----------
const chatBox = document.getElementById('chat-box'), chatIn = chatBox.querySelector('input'), chatLog = document.getElementById('chat-log');
function bubble(root, text) {
  if (root.userData.bubble) { root.remove(root.userData.bubble); root.userData.bubble.material.map.dispose(); root.userData.bubble.material.dispose(); }
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const font = 'bold 30px "Comic Sans MS", sans-serif';
  g.font = font;
  const lines = [];   // zawijanie do ~360 px, najwyżej 3 linijki
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && g.measureText(last + ' ' + word).width < 360) lines[lines.length - 1] = last + ' ' + word;
    else lines.push(word);
  }
  if (lines.length > 3) { lines.length = 3; lines[2] += '…'; }
  const w = Math.min(400, Math.max(...lines.map(l => g.measureText(l).width))) + 36, h = lines.length * 36 + 28;
  c.width = 420; c.height = h + 20;
  const x0 = (420 - w) / 2;
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 4;
  g.beginPath(); g.roundRect(x0, 2, w, h, 18); g.moveTo(200, h + 1); g.lineTo(210, h + 18); g.lineTo(222, h + 1); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.fillRect(201, h - 2, 20, 4);   // ogonek dymka bez kreski u nasady
  g.font = font; g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, 210, 16 + 18 + i * 36));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  s.scale.set(2.8, 2.8 * c.height / c.width, 1); s.position.y = 2.45 + s.scale.y / 2; s.renderOrder = 11;
  root.add(s); root.userData.bubble = s;
  clearTimeout(root.userData.bubbleT);
  root.userData.bubbleT = setTimeout(() => { if (root.userData.bubble === s) { root.remove(s); root.userData.bubble = null; } }, 6000 + text.length * 60);
}
function logChat(nick, text) {
  const row = document.createElement('div');
  const b = document.createElement('b'); b.textContent = nick + ': ';
  row.append(b, document.createTextNode(text));
  chatLog.append(row);
  while (chatLog.children.length > 40) chatLog.firstChild.remove();   // historia zostaje w okienku (przewijana)
  chatLog.scrollTop = chatLog.scrollHeight;
  if (touch.enabled && chatPanel.classList.contains('collapsed')) {   // telefon: nowa wiadomość pokazuje się na 6 s
    chatPanel.classList.remove('collapsed'); clearTimeout(logChat.t);
    logChat.t = setTimeout(() => { if (chatBox.style.display !== 'block') chatPanel.classList.add('collapsed'); }, 6000);
  }
}
net.h.onChat = (d) => {
  const r = remotes.map.get(d.id);   // (przy stałym serwerze nadawca może być daleko — wtedy sam napis w okienku czatu)
  const m = censor(d.m || '');
  logChat(r?.nick || censor(String(d.n || 'Gracz').slice(0, 16)), m);
  if (r) bubble(r.model.root, m);
};
// ---------- admin: „/admin hasło” w czacie (hasło sprawdza serwer), ban z tabelki graczy, „/unban” = zdejmij wszystkie bany ----------
const sysMsg = (m) => logChat('★', m);
let isAdmin = false, adminKey = '';
try { adminKey = localStorage.getItem('mbm-admin') || ''; } catch { /* */ }
function chatCommand(text) {
  const [cmd, ...rest] = text.split(' ');
  if (cmd === '/admin') {
    if (mode !== 'server') { sysMsg('Admin działa tylko na głównym serwerze.'); return; }
    adminKey = rest.join(' ').trim(); net.send({ t: 'admin', k: adminKey });
  } else if (cmd === '/unban' && isAdmin) net.send({ t: 'unban' });
  else sysMsg('Nie ma takiej komendy.');
}
net.h.onAdmin = (d) => {
  if (d.banned) { sysMsg(`Zbanowano: ${d.banned}`); return; }
  if (d.unbanned) { sysMsg('Wszystkie bany zdjęte.'); return; }
  if (d.muted) { sysMsg(d.on ? `Wyciszono: ${d.muted}` : `Odciszono: ${d.muted}`); return; }
  if (!d.ok && d.ip) { sysMsg('Admin działa tylko z komputera właściciela.'); return; }
  if (!d.ok) { isAdmin = false; if (o3Panel) o3Panel.el.style.display = 'none'; adminKey = ''; try { localStorage.removeItem('mbm-admin'); } catch { /* */ } sysMsg('Złe hasło admina.'); return; }
  try { localStorage.setItem('mbm-admin', adminKey); } catch { /* */ }
  if (!isAdmin) sysMsg('Jesteś adminem. Ban i mute w tabelce graczy (Tab).');
  isAdmin = true; drawPlayers();
  // bluzy ze zdjęcia: przy każdym wejściu admin ma ich w ekwipunku 9 (może je rozdawać — G = wyrzuć, inni podnoszą)
  const have = () => inv.slots.reduce((n, s) => n + (s?.id === 'hoodie' ? s.count : 0), 0);
  let added = 0; while (have() < 9 && inv.add('hoodie')) added++;
  if (added) sysMsg(`Masz w ekwipunku ${have()} niebieskich bluz (Q = załóż, G = wyrzuć).`);
};
net.h.onMuted = (on) => sysMsg(on ? 'Admin cię wyciszył — inni nie widzą twojego czatu ani nie słyszą mikrofonu.' : 'Admin zdjął ci wyciszenie.');
function chatOpen() { chatBox.style.display = 'block'; chatIn.value = ''; chatIn.focus(); input.down.clear(); }
function chatClose() { chatBox.style.display = 'none'; chatIn.blur(); }
chatIn.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    let text = chatIn.value.trim().slice(0, 120);
    if (text.startsWith('/')) { chatCommand(text); chatClose(); return; }   // komendy nie idą do czatu
    if (text) { text = censor(text); net.sendChat(text, myNick); logChat(myNick, text); bubble(model.root, text); }
    chatClose();
  } else if (e.key === 'Escape') chatClose();
});
chatIn.addEventListener('keyup', (e) => e.stopPropagation());
addEventListener('keydown', (e) => {
  if (!nickBox.isConnected && !vm?.active && chatBox.style.display !== 'block' && (e.key === 'Enter' || e.code === 'KeyT')) { e.preventDefault(); chatOpen(); }
});
chatIn.addEventListener('blur', () => { if (!chatIn.value.trim()) chatClose(); });   // telefon: dotknięcie obok zamyka pusty czat
// nagłówek CHAT / przycisk „Napisz” otwiera pole do pisania (to samo co Enter / T); na telefonie panel startuje zwinięty
const chatPanel = document.getElementById('chat-panel');
if (touch.enabled) chatPanel.classList.add('collapsed');
document.getElementById('chat-head').addEventListener('pointerdown', (e) => {
  e.preventDefault(); if (nickBox.isConnected) return;
  if (chatPanel.classList.contains('collapsed')) { chatPanel.classList.remove('collapsed'); chatOpen(); return; }
  if (chatBox.style.display === 'block') { chatClose(); if (touch.enabled) chatPanel.classList.add('collapsed'); } else chatOpen();
});
for (const ev of ['keydown', 'keyup', 'pointerdown']) document.getElementById('chat-panel').addEventListener(ev, (e) => { if (ev !== 'pointerdown' || e.target.id !== 'chat-log') e.stopPropagation(); });

// ---------- telefon: przyciski Vape (przytrzymaj = zaciąganie, jak Q) i Czat ----------
if (touch.enabled) {
  const ui = document.getElementById('touch-ui');
  ui.insertAdjacentHTML('beforeend', '<button class="t-btn t-vape">Vape</button><button class="t-btn t-chat">Czat</button>');
  const vapeBtn = ui.querySelector('.t-vape'), chatBtn = ui.querySelector('.t-chat');
  const q = (type) => dispatchEvent(new KeyboardEvent(type, { code: 'KeyQ', key: 'q' }));
  vapeBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); vapeBtn.classList.add('on'); q('keydown'); });
  const up = () => { if (!vapeBtn.classList.contains('on')) return; vapeBtn.classList.remove('on'); q('keyup'); };
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) vapeBtn.addEventListener(ev, up);
  chatBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); chatOpen(); });
  setInterval(() => { vapeBtn.style.display = curVape() ? 'block' : 'none'; }, 300);   // Vape, gdy w ręce (wybrany slot) jest e-papieros
}
let netT = 0;
const r2 = (v) => Math.round(v * 100) / 100;
function netTick(dt) {
  // ruch: 12 razy/s; stoi w miejscu: 3 razy/s (mniej ruchu w sieci przy wielu graczach)
  const moving = Math.abs(player.speed) > 0.05 || !player.onGround || player.state !== netTick.st || !!held;
  if (!net.connected || (netT += dt) < (moving ? 1 / 12 : 1 / 3)) return;
  netT = 0; netTick.st = player.state;
  net.sendState({
    t: 's', skin: 'postac', w: 'motel', n: myNick,   // wszyscy ta sama (niebieska) postać
    x: r2(player.pos.x), y: r2(player.pos.y), z: r2(player.pos.z), f: r2(player.facing),
    st: player.state, sp: r2(player.speed), vy: r2(player.vy), g: player.onGround, b: r2(player.busy), rt: r2(player.ragdollT || 0),
    hd: model.hoodie ? 1 : 0,   // bluza na sobie (inni ją widzą)
    // sw: śnieżka w ręce (tekst) albo megafon w ręce (liczba 1 + numer okrzyku seq·8 + fraza) — serwer przepuszcza tylko znane pola, a obu naraz nie da się trzymać
    sw: inHand?.def === ITEMS.megafon ? 1 + (megaSeq ? megaSeq * 8 + megaLast : 0) : player.snow || 0, sk: player.skate ? 1 : 0, pr: player.spin ? 1 : 0, hs: player.swingA !== undefined ? r2(player.swingA) : undefined, hv: player.swingV !== undefined ? r2(player.swingV) : undefined,   // śnieżka w rękach / łyżwy
    pk: net.peer?.open ? net.peer.id : '',   // moje id do czatu głosowego (PeerJS) — bywa inne niż id na serwerze, gdy PeerJS wstał późno
    ea: player.eating || 0, ca: player.carry ? 1 : 0,   // poza jedzenia / niesienia przekąski (inni widzą ruch rąk)
    sn: eater.cur?.d.id || (inHand?.def.kind ? inHand.def.id : 0),   // która przekąska jest w ręce (inni ją widzą)
    vp: held ? (held.exhale < 0 ? 'i' : 'e') : 0, vi: held ? held.def.id || inv.current?.id || '' : '', vw: held ? r2(held.power || 0) : 0,   // vapowanie: inni widzą e-papierosa, zaciąganie i chmurę
  });
}
const nickBox = document.getElementById('nick-box');
const nickIn = nickBox.querySelector('input');
try { nickIn.value = localStorage.getItem('mbm-nick') || ''; } catch { /* brak pamięci */ }
function start() {
  myNick = censor(nickIn.value.trim().slice(0, 16)) || 'Gracz' + Math.floor(Math.random() * 1000);
  try { localStorage.setItem('mbm-nick', myNick); } catch { /* jw. */ }
  nickBox.remove();
  setNick({ model }, myNick);   // nick nad własną postacią (ten sam napis, co widzą inni)
  mode = 'server'; joinMain();
}
for (const ev of ['keydown', 'keyup']) nickIn.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Enter') start(); });
nickIn.focus();
nickBox.querySelector('#play-btn').addEventListener('click', start);   // przycisk PLAY pod nickiem (to samo co Enter)

// ---------- pętla ----------
let hiRes = false;
const clock = new THREE.Clock();
let t = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 1 / 20);
  t += dt;
  player.speedMul = motel.inWater(player.pos) ? 0.6 : 1;
  if (!ah.me && !vm.active) player.update(dt, input, gcam.yaw);   // przy stole postać stoi, mysz/palec steruje łopatką
  model.animate(player, dt, t);
  footsteps.update(dt, player, motel.inWater(player.pos) ? 'water' : winter.inEstate(player.pos) ? (player.skate ? 'ice' : onSnow() ? 'snow' : 'stone') : 'stone', true);
  remotes.update(dt, t, 'motel');
  updateRemoteVapes(dt);
  // stały serwer wysyła tylko najbliższych graczy: kto zniknął z zasięgu na dłużej niż 4 s, znika też u mnie
  if (mode === 'server' || mode === 'pserver') { const nowMs = performance.now(); for (const id of [...remotes.map.keys()]) if (nowMs - (seenAt.get(id) || 0) > 4000) { remotes.remove(id); voice.onLeave(id); seenAt.delete(id); } }
  voice.update();
  for (const [id, r] of remotes.map) setTalkIcon(r.model.root, voice.speaking.has(id), t);
  setTalkIcon(model.root, voice.meSpeaking, t);
  micBtn.style.display = nickBox.isConnected ? 'none' : '';
  for (const id of ah.hiddenIds()) { const r = remotes.map.get(id); if (r) r.model.root.visible = false; }   // gracze z innych lobby air hockeya
  netTick(dt);
  dust.update(dt);
  splashFx.update(dt);
  model.root.updateMatrixWorld();
  motel.update(dt, t, player.pos);
  checkHotelWindow();
  if (input.hit('KeyQ') && !vm.active) useItem();
  updateVape(dt);
  updateEating(dt);
  updateTv(dt);
  updateHand(); updateCarry();
  const room = inRoom207();   // w pokoju z telewizorem gra tylko TV (muzyka gry cichnie, wraca po wyjściu)
  music.want('motel', !room && motel.inMotelArea(player.pos));
  music.want('vape', !room && vapeMusic > 0);
  music.update(dt);
  winterMusic.userVolume = music.userVolume; winterMusic.maxVolume = music.maxVolume > 0 ? 0.22 : 0;
  winterMusic.want('zima', !room && !winter.apt.inSalon(player.pos) && !winter.inShop(player.pos) && (winter.inEstate(player.pos) || winter.inCorridor(player.pos)));   // w salonie gra telewizor
  winterMusic.update(dt);
  motel.sky.position.copy(camera.position);
  ah.update(dt, camera);
  vm.update(dt, camera);
  if (vm.active !== hiRes) { hiRes = vm.active; resize(); }
  winFlicker(t);
  const hbShow = ah.me || vm.active ? 'none' : '';   // przy air hockeyu i automacie bez ekwipunku (zasłaniał okienko odbioru)
  document.body.classList.toggle('in-ui', !!(ah.me || vm.active));
  document.body.classList.toggle('in-vm', !!vm.active);   // telefon: chowa joystick i akcje, zostaje „Użyj” = odejdź
  if (inv.el.style.display !== hbShow) { inv.el.style.display = hbShow; inv.label.style.display = hbShow; }
  if (ah.me) { ah.camera(camera); model.root.visible = false; }
  else if (vm.active) { vm.camera(camera); model.root.visible = false; }
  else {
    gcam.update(dt, input, player);
    if (camera.position.y < 0.1 && motel.inWater({ x: camera.position.x, y: -1, z: camera.position.z })) { camera.position.y = 0.1; camera.lookAt(gcam.target); }   // nad basenem nie pod taflę wody
  }
  const tvWatch = seated?.base !== undefined && winter.apt.inSalon(player.pos);   // siedzi na kanapie przed telewizorem
  const watching = (!!seated && cinema.inside(player.pos)) || tvWatch;   // siedzi w fotelu kinowym
  if (!watching) screenView = false;
  if (screenBtn.style.display !== (watching ? '' : 'none')) screenBtn.style.display = watching ? '' : 'none';
  screenBtn.textContent = screenView ? 'Zwykły widok' : 'Pełny ekran';
  if (screenView) screenCamera(tvWatch ? { screen: winter.apt.tvScreen, screenSize: winter.apt.tvSize } : cinema);
  else if (tvWatch) {   // kanapa stoi pod ścianą (kamera za plecami nie ma miejsca): widok zza głowy prosto na telewizor
    const cp = Math.cos(gcam.pitch);   // głowa w miejscu, myszką się rozglądasz (na start patrzy na telewizor)
    camera.position.set(seated.pos.x + 0.45, seated.pos.y + 1.5, seated.pos.z);
    camera.lookAt(camera.position.x - Math.sin(gcam.yaw) * cp, camera.position.y - Math.sin(gcam.pitch), camera.position.z - Math.cos(gcam.yaw) * cp);
  }
  cinema.beam.visible = !screenView;   // snop projektora nie mgli filmu w widoku samego ekranu
  for (const it of ahIts) it.prompt = ah.label();
  if (ahMenu.style.display === 'flex' && (ah.me || !currentIt || !ahIts.includes(currentIt))) closeAhMenu();

  const gh = world.groundHeight(player.pos.x, player.pos.z, 0.05, player.pos.y + 0.05);
  if (isFinite(gh) && !player.climbing) {
    blob.visible = true;
    blob.position.set(player.pos.x, gh + 0.015, player.pos.z);
    blob.scale.setScalar(Math.max(0.4, 1 - (player.pos.y - gh) * 0.12));
  } else blob.visible = false;

  currentIt = !ah.me && !vm.active && player.onGround && player.busy <= 0 ? nearestInteract() : null;
  // podpowiedź „E” wisi nad obiektem (klawisz + krótki opis); napis w rogu zostaje tylko przy stole / automacie (nie ma nad czym)
  const promptText = ah.me ? '[E] Odejdź od stołu' : vm.active ? '[E] Odejdź od automatu' : seated ? '[E] Wstań' : '';
  promptEl.style.display = ah.me || vm.active || seated ? 'block' : 'none';
  promptEl.textContent = touch.enabled ? promptText.replace('[E] ', '') : promptText;
  updateHint(currentIt, t);
  touch.setInteract(!!currentIt || !!ah.me || vm.active || !!seated);
  if ((currentIt || ah.me || vm.active || seated) && input.hit('KeyE')) interact();
  // siedzi/leży: ruch albo skok = wstań
  else if (seated && (input.key(...(seated.swing ? ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space'] : ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'])) || (input.touchMove && Math.hypot(input.touchMove.x, input.touchMove.y) > 0.4) || input.touchJump)) getUp();   // (Enter otwiera czat)
  if (player.pos.y < -25) teleport(motel.spawn, motel.spawnFacing);   // wypadnięcie poza świat
  updateLats(dt, t);
  updateWinter(dt, t);
  updateYtCtl();
  updateLatsQuips(dt);
  cinema.update(t, yt.update(cinema.inside(player.pos), music.maxVolume > 0 ? music.userVolume : 0));   // film tylko w sali
  const o3on = updateO3(tvWatch);   // 3:00 w nocy: przerwany program zamiast bajki
  {   // telewizor w salonie: widać tylko w salonie, słychać w całym mieszkaniu i na klatce — im bliżej, tym głośniej
    const inKl = winter.inKlatka(player.pos), d = winter.apt.tvScreen.getWorldPosition(tvPos).distanceTo(player.pos);
    const near = Math.pow(Math.max(0, Math.min(1, 1 - (d - 1.5) / 11)), 2);   // pełna głośność do 1,5 m, cisza od 12,5 m
    aptTv.update(winter.apt.inSalon(player.pos) && !o3on, (music.maxVolume > 0 ? music.userVolume * 0.8 : 0) * near, true, inKl && !o3on);   // (ładowany od startu gry: ładowanie odtwarzacza YouTube zacina grę — niech to będzie na ekranie startowym)
    updateShopRadio();
    updateMega(dt);
  }
  if (o3on) winter.apt.tvScreen.material = O3.mat;
  renderer.render(scene, camera);
  input.endFrame();
}
// rozgrzewka przy wczytaniu: shadery i tekstury całej mapy (też ukrytych rzeczy, np. płatków śniegu) od razu —
// inaczej pierwsze wejście na blokowisko, do sklepu czy do klatki zacina grę (kompilacja i wysyłanie tekstur w trakcie gry)
{
  const hidden = [], texs = new Set();
  scene.traverse((o) => {
    if (!o.visible) { hidden.push(o); o.visible = true; }
    for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture) texs.add(m[k]);
  });
  const temps = [yt, aptTv].map((c) => scene.add(new THREE.Mesh(c.cinema.screen.geometry, c.holeMat)).children.at(-1));   // materiał „dziury” ekranu (pojawia się dopiero przy filmie)
  for (const t of texs) renderer.initTexture(t);
  renderer.compile(scene, camera);
  for (const o of hidden) o.visible = false;
  for (const o of temps) scene.remove(o);
}
frame();
bbUi();   // GUI w stylu gry: Comic Sans, żółte napisy z czarnym obrysem
window.__motel = { player, world, motel, net, remotes, voice, snow, winter, teleport, video, music, tvIt, outIt, camera, gcam, renderer, scene, ah, vm, inv, eater, footsteps, aptTv, shopRadio, o3: { setBody: (f) => o3SetBody(f), set: o3Set, P: O3P, apply: () => o3Apply() } };   // do testów z konsoli
