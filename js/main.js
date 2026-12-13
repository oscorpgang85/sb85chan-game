// Magic Beach Motel — samodzielna strona z gry „Dom” (prośba #143): sam motel z basenem, pokój 207 tylko oknem,
// telewizor z filmem, multiplayer po nicku. Moduły skopiowane z game/js (bez zmian poza models.js i worlds/motel.js).
import * as THREE from 'three';
import { World } from './world.js?v=2612131600';
import { createCharacter } from './character.js?v=2612131600';
import { Player } from './player.js?v=2612131600';
import { GameCamera } from './camera.js?v=2612131600';
import { Input } from './input.js?v=2612131600';
import { TouchControls } from './touch.js?v=2612131600';
import { buildMotelWorld } from './worlds/motel.js?v=2612131600';
import { Music } from './music.js?v=2612131600';
import { Dust } from './dust.js?v=2612131600';
import { Net } from './net.js?v=2612131600';
import { RemotePlayers } from './remote.js?v=2612131600';
import { Footsteps } from './footsteps.js?v=2612131600';
import { SplashFX } from './splash.js?v=2612131600';
import { bbUi } from './bbui.js?v=2612131600';
import { Smoke } from './bong.js?v=2612131600';
import { ITEMS } from './items.js?v=2612131600';
import { setNick } from './remote.js?v=2612131600';
import { AirHockey } from './airhockey.js?v=2612131600';
import { Voice } from './voice.js?v=2612131600';
import { VendingMachine } from './vending.js?v=2612131600';
import { Inventory } from './inventory.js?v=2612131600';
import { foldedHoodie, HOODIE_ICON } from './hoodie.js?v=2612131600';
import { Snow, SNOWBALL_ICON } from './snow.js?v=2612131600';
import { SnackEater, SNACKS, POPCORN, holdInHand } from './snacks.js?v=2612131600';
import { CinemaScreen, parseYouTube } from './youtube.js?v=2612131600';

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
  setTimeout(() => { fn(); fadeEl.style.opacity = 0; setTimeout(() => { fading = false; }, 300); }, 260);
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
  else if (c.id.startsWith('snack_') && !eater.busy && !held) {
    const def = SNACKS[c.id] || ITEMS[c.id]?.snack;
    if (def && eater.start(def)) inv.consume(inv.selected);
  }
}
// wybrany przedmiot z ekwipunku jest trzymany w prawej dłoni (e-papieros przy zaciąganiu przechodzi do ust — held w useVape;
// przekąska przy jedzeniu przechodzi do animacji — eater)
const curHold = () => { const c = inv.current; if (!c) return null; return c.id.startsWith('vape_') ? ITEMS[c.id] : c.id.startsWith('snack_') ? (SNACKS[c.id] || null) : null; };
let inHand = null;
function updateHand() {
  const want = !held && !eater.busy ? curHold() : null;
  if ((inHand?.def || null) === want) return;
  if (inHand) model.rightHand.remove(inHand.mesh);
  inHand = null;
  if (!want) return;
  const mesh = want.make();
  if (want.kind) holdInHand(mesh, want);   // przekąska: pionowo w pięści, puszka / torebka lekko do przodu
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
for (const seat of motel.seats) {
  const it = world.addInteract(seat.pos.x, 0.5, seat.pos.z, seat.kind === 'lie' ? 1.0 : 0.75, seat.kind === 'lie' ? '[E] Połóż się' : '[E] Usiądź');
  it.prompt = seat.kind === 'lie' ? '[E] Połóż się' : '[E] Usiądź';
  it.hintY = seat.kind === 'lie' ? 1.3 : 1.4;
  it.action = () => {
    seated = seat;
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
motel.doorIt.prompt = '[E] Wejdź do kina';
cinema.exitIt.action = () => fadeTo(() => teleport(motel.doorSpot, 0));
// ---------- lewe wyjście z kina → korytarz (backrooms) → zimowe blokowisko (worlds/winter.js), śnieżki (snow.js) ----------
const winter = motel.winter;
const snow = new Snow(scene, world);
winter.corrExitIt.action = () => fadeTo(() => teleport(winter.spawn, 0));
winter.homeIt.action = () => fadeTo(() => teleport(winter.corrEnd, Math.PI / 2));
for (const it of winter.driftIts) it.action = () => {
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
let envNow = null;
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
  player.ice = player.skate = winter.onIce(player.pos);   // łyżwy: poślizg (player.js) i poza jazdy (character.js)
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
function screenCamera() {
  const s = cinema.screen.position, { w, h } = cinema.screenSize, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const d = Math.max(h / 2 / tan, w / 2 / (tan * camera.aspect)) * 1.02;   // cały ekran w kadrze, bez względu na proporcje okna
  camera.position.set(s.x, s.y, s.z + d); camera.lookAt(s);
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
  logChat(r?.nick || String(d.n || 'Gracz').slice(0, 16), String(d.m || ''));
  if (r) bubble(r.model.root, d.m);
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
  if (!d.ok) { isAdmin = false; adminKey = ''; try { localStorage.removeItem('mbm-admin'); } catch { /* */ } sysMsg('Złe hasło admina.'); return; }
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
    const text = chatIn.value.trim().slice(0, 120);
    if (text.startsWith('/')) { chatCommand(text); chatClose(); return; }   // komendy nie idą do czatu
    if (text) { net.sendChat(text, myNick); logChat(myNick, text); bubble(model.root, text); }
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
    sw: player.snow || 0, sk: player.skate ? 1 : 0,   // śnieżka w rękach / łyżwy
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
  myNick = nickIn.value.trim().slice(0, 16) || 'Gracz' + Math.floor(Math.random() * 1000);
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
  footsteps.update(dt, player, motel.inWater(player.pos) ? 'water' : 'stone', true);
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
  const watching = !!seated && cinema.inside(player.pos);   // siedzi w fotelu kinowym
  if (!watching) screenView = false;
  if (screenBtn.style.display !== (watching ? '' : 'none')) screenBtn.style.display = watching ? '' : 'none';
  screenBtn.textContent = screenView ? 'Zwykły widok' : 'Pełny ekran';
  if (screenView) screenCamera();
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
  else if (seated && (input.key('KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space') || (input.touchMove && Math.hypot(input.touchMove.x, input.touchMove.y) > 0.4) || input.touchJump)) getUp();   // (Enter otwiera czat)
  if (player.pos.y < -25) teleport(motel.spawn, motel.spawnFacing);   // wypadnięcie poza świat
  updateLats(dt, t);
  updateWinter(dt, t);
  updateYtCtl();
  updateLatsQuips(dt);
  cinema.update(t, yt.update(cinema.inside(player.pos), music.maxVolume > 0 ? music.userVolume : 0));   // film tylko w sali
  renderer.render(scene, camera);
  input.endFrame();
}
frame();
bbUi();   // GUI w stylu gry: Comic Sans, żółte napisy z czarnym obrysem
window.__motel = { player, world, motel, net, remotes, voice, snow, winter, teleport, video, music, tvIt, outIt, camera, gcam, renderer, scene, ah, vm, inv, eater };   // do testów z konsoli
