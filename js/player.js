// Sterowanie w stylu Super Mario 64: prędkość "do przodu" + kierunek patrzenia,
// skoki łańcuchowe (1-2-3), salto w tył, salto w bok, długi skok, wall kick, ground pound, poślizg,
// ciosy (pięść-pięść-kopniak), kopnięcie z wyskoku, szczupak + ślizg na brzuchu + przewrót, wślizg,
// podcięcie (breakdance), odbicie od ściany z oszołomieniem. Wzór: film "super mario 64 all moves".
import * as THREE from 'three';
import { STEP, AIR_STEP } from './world.js?v=2612141900';

const R = 0.32;          // promień gracza
const H = 1.4;           // wysokość gracza
const H_LOW = 0.68;      // wysokość na czworaka (można przeczołgać się pod biurkiem i stołem)
const CRAWL = 1.8;       // prędkość czołgania
const GRAVITY = -34;
const MAX_FALL = -40;
const RUN = 7.5;         // maks. prędkość biegu
const ACCEL = 22;
const DECEL = 28;
// w mieście (player.sonic, prośba #58) rozpęd jak Sonic: do RUN szybko, potem powoli aż do SONIC_RUN, wolniej hamuje
const SONIC_RUN = 21;
const SONIC_ACCEL = 6;
const SONIC_DECEL = 12;
const DASH_ADD = 3.5;     // prośba #128: sprint jak w Mario 3D World — RUN + DASH_ADD po rozpędzie
const CHAIN_WINDOW = 0.25; // ile sekund po lądowaniu można zrobić kolejny skok w łańcuchu
const DIVE_MIN = 5;      // od tej prędkości cios = szczupak zamiast pięści
const PUNCH_TIME = { punch1: 0.24, punch2: 0.24, kick: 0.4 };
const NEXT_PUNCH = { punch1: 'punch2', punch2: 'kick' };
const SLIDES = ['bellyslide', 'kickslide'];

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class Player {
  constructor(world, model, spawn, facing) {
    this.world = world;
    this.model = model;
    this.pos = spawn.clone();
    this.facing = facing;
    this.speed = 0;          // prędkość w kierunku patrzenia
    this.sonic = false;      // rozpęd jak Sonic (main.js włącza w mieście)
    this.marioRun = false;   // prośba #128: rozpęd jak w Mario 3D World (Śnieżne Wzgórze): po ~1 s prostego biegu sprint do DASH
    this.runT = 0;
    this.ice = false;        // prośba #127: lód — wolne skręcanie i hamowanie (poślizg)
    this.vy = 0;
    this.onGround = true;
    this.state = 'idle';
    this.stateTime = 0;
    this.jumpChain = 0;      // 0 → następny skok zwykły, 1 → podwójny, 2 → potrójny
    this.landTimer = 99;     // czas od lądowania
    this.wallTimer = 0;
    this.wallNormal = null;
    this.prevJump = false;
    this.prevCrouch = false;
    this.prevAttack = false;
    this.comboQueued = false; // kolejny cios w kombinacji wciśnięty w trakcie poprzedniego
    this.dustAcc = 0;
    this.lockTimer = 0;     // krótkie "zamrożenie" (lądowanie po ground pound itp.)
    this.busy = 0;           // zajęty czynnością (np. palenie) — brak sterowania
    this.busyState = 'smoke';
    this.ragdollT = 0;
    this.climbing = false;
    this.speedMul = 1;       // mnożnik prędkości (np. na haju wolniej)
    this.h = H;              // aktualna wysokość (niższa przy kucaniu)
    this.holding = false;    // trzyma pudło (pushbox.js) — ręce wyciągnięte przed siebie
    this.carry = false;      // niesie przekąskę w prawej dłoni (snacks.js) — ręka zgięta do przodu
    this.eating = null;      // poza przy jedzeniu / piciu (snacks.js): hold2, bite, drink, chew, ahh, toss
  }

  setState(s) { if (this.state !== s) { this.state = s; this.stateTime = 0; } }

  // kurz spod nóg (efekt rysuje dust.js przez callback onDust)
  dust(n, spread = 0.3) { this.onDust?.(this.pos, n, spread); }
  dustTrail(dt, rate) {
    this.dustAcc += dt * rate;
    if (this.dustAcc >= 1) { this.dust(Math.floor(this.dustAcc), 0.2); this.dustAcc %= 1; }
  }

  // odbicie od ściany (jak Mario po długim skoku / szczupaku w ścianę): leci w tył, siada oszołomiony
  // hard = po długim skoku / szczupaku (dłuższe oszołomienie), inaczej po zwykłym biegu w ścianę
  bonk(hard = true) {
    this.hardBonk = hard;
    this.speed = hard ? -3.2 : -2.2; this.vy = Math.max(this.vy, hard ? 4.5 : 3); this.onGround = false;
    this.h = H; this.setState('bonk'); this.jumpChain = 0;
    this.dust(5, 0.4);
  }

  // zablokuj sterowanie na `time` sekund (np. palenie, przejście przez obraz)
  freeze(time, state = 'idle') { this.busy = time; this.busyState = state; this.speed = 0; this.busySpeed = 0; }   // (busySpeed: skrypt każe biec w miejscu — animacja biegu w QTE, prośba #89)

  // Odrzut jak ragdoll (np. od wybuchu): lot w tył od punktu `from`, potem leżenie i wstawanie
  ragdoll(from, power = 8) {
    this.freeze(3.2, 'ragdoll');
    this.ragdollT = 0;
    this.facing = Math.atan2(from.x - this.pos.x, from.z - this.pos.z); // twarzą do wybuchu
    this.speed = -power;                                                  // ...i lecimy plecami
    this.vy = power * 0.9;
    this.onGround = false;
    this.h = H;
  }

  // Drabina: łapiesz się spadając w jej obszarze albo idąc na nią (W). W/S = góra/dół, spacja = puść.
  // Zwraca true, jeśli postać jest na drabinie.
  climbLogic(mv, jump) {
    const lad = this.world.ladderAt(this.pos);
    if (!lad) {
      if (this.climbing && this.vy > 0) { // wyszła górą — mały podskok do przodu na krawędź
        this.vy = 5; this.speed = 2.2; this.onGround = false; this.setState('jump');
      }
      this.climbing = false;
      return false;
    }
    if (!this.climbing) {
      const grab = !this.onGround || mv.y > 0.3;
      if (!grab) return false;
      this.climbing = true;
      this.onGround = false;
      this.facing = lad.facing;
    }
    if (jump) { // puść drabinę i odskocz
      this.climbing = false; this.facing = lad.facing + Math.PI; this.speed = 3; this.vy = 7; this.setState('jump');
      return false;
    }
    this.speed = 0;
    this.vy = mv.y * 3.2;
    this.setState('climb');
    return true;
  }

  update(dt, input, camYaw) {
    const mv = input.move();
    // kierunek względem kamery
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const wx = fx * mv.y + rx * mv.x, wz = fz * mv.y + rz * mv.x;
    const mag = Math.min(1, Math.hypot(wx, wz));
    const target = Math.atan2(wx, wz);

    const jumpHeld = input.jumpHeld(), crouchHeld = input.crouchHeld(), attackHeld = input.attackHeld?.() || false;
    this.jumpHeldNow = jumpHeld;
    this.crouchHeldNow = crouchHeld;
    const jump = jumpHeld && !this.prevJump;
    const crouch = crouchHeld && !this.prevCrouch;
    const attack = attackHeld && !this.prevAttack;
    this.prevJump = jumpHeld; this.prevCrouch = crouchHeld; this.prevAttack = attackHeld;

    this.stateTime += dt;
    this.landTimer += dt;
    this.wallTimer -= dt;
    this.lockTimer -= dt;

    if (this.busy > 0) {
      this.busy -= dt;
      this.climbing = false;
      if (this.busyState === 'ragdoll') {
        // bezwładne ciało: leci z rozpędu, na ziemi szybko hamuje
        this.ragdollT += dt;
        if (this.onGround) this.speed *= Math.max(0, 1 - dt * 5);
      } else this.speed = this.busySpeed || 0;
      this.setState(this.busyState);
      if (this.busy <= 0) this.setState('idle');
    } else if (this.climbLogic(mv, jump)) {
      // na drabinie
    } else if (this.onGround) this.groundLogic(dt, mag * this.speedMul, target, jump, crouchHeld, attack);
    else this.airLogic(dt, mag, target, jump, crouch, jumpHeld, attack);

    // fizyka w kilku krokach, żeby nie przelatywać przez cienkie podłogi
    // (noPhysics = pozycją steruje skrypt, np. wirowanie w odpływie)
    const steps = this.noPhysics ? 0 : Math.ceil(dt / (1 / 120));
    const h = dt / Math.max(1, steps);
    for (let i = 0; i < steps; i++) this.integrate(h);

    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.facing;
  }

  groundLogic(dt, mag, target, jump, crouchHeld, attack) {
    const st = this.state;

    // trzymane pudło (pushbox.js, prośba #71): ruch prosto za WASD, bez zawracania łukiem i rozpędu (inaczej pudło
    // jechało bokiem po krzywej przy ciągnięciu); bez skoków; model i tak patrzy na pudło (pushbox.update)
    if (this.holding) {
      if (mag > 0.1) { this.facing = target; this.speed = RUN * 0.45 * mag; this.setState('walk'); }
      else { this.speed = 0; this.setState('idle'); }
      return;
    }

    // ślizg na brzuchu (po szczupaku) / na pupie (po wślizgu): hamuje, skok albo cios = przewrót do przodu
    if (SLIDES.includes(st)) {
      this.h = H_LOW;
      this.speed = Math.max(0, this.speed - 8 * dt);
      if (mag > 0.1) this.facing += Math.max(-1.5 * dt, Math.min(1.5 * dt, angleDiff(this.facing, target)));
      if (this.speed > 1) this.dustTrail(dt, 14);
      if ((jump || attack) && !this.blockedAboveAt(H)) {
        this.h = H; this.speed = Math.max(this.speed, 4.5); this.vy = 10; this.onGround = false;
        this.setState('rollout'); this.jumpChain = 0; return;
      }
      if (this.speed <= 0.3) { this.setState('getup'); this.lockTimer = 0.32; }
      return;
    }

    // kombinacja ciosów: pięść → pięść → kopniak (kolejny cios wciśnięty w trakcie poprzedniego)
    if (PUNCH_TIME[st]) {
      this.speed = Math.max(0, this.speed - 14 * dt);
      if (attack) this.comboQueued = true;
      const dur = PUNCH_TIME[st];
      if (NEXT_PUNCH[st] && this.comboQueued && this.stateTime > dur * 0.5) {
        this.comboQueued = false; this.speed = 1.8;
        if (mag > 0.1) this.facing = target;
        this.setState(NEXT_PUNCH[st]);
        return;
      }
      if (this.stateTime < dur && !jump) return;
      this.comboQueued = false;
      this.setState('idle');
    }

    // oszołomienie po uderzeniu w ścianę → wstawanie
    if (st === 'bonked' && this.lockTimer <= 0) { this.setState('getup'); this.lockTimer = 0.35; }
    if (this.lockTimer > 0) { this.speed = 0; return; }

    if (st === 'skid') {
      this.speed = Math.max(0, this.speed - 40 * dt);
      this.dustTrail(dt, 22);
      if (jump) { // salto w bok (skok podczas zawracania z poślizgiem)
        this.facing = target; this.speed = 3.5; this.vy = 15.5; this.onGround = false;
        this.setState('sideflip'); this.jumpChain = 0; this.dust(4); return;
      }
      if (this.speed <= 0.5) { this.facing = target; this.setState(mag > 0.1 ? 'walk' : 'idle'); }
      return;
    }

    // kucanie na czworaka (jak w Mario 64); pod niskim sufitem nie da się wstać
    if (crouchHeld || this.blockedAbove()) {
      if (attack) {
        if (this.speed > 3) { // wślizg: niski wyskok nogami do przodu, potem jazda na pupie
          this.h = H_LOW; this.speed = 11; this.vy = 5; this.onGround = false;
          this.setState('slidekick'); this.jumpChain = 0; this.dust(4); return;
        }
        // podcięcie (breakdance): obrót w kucki z nogą wyciągniętą
        this.h = H_LOW; this.speed = 0; this.setState('sweep'); this.lockTimer = 0.55; return;
      }
      if (jump && crouchHeld && !this.blockedAbove()) {
        this.h = H;
        if (this.speed > 3) { // długi skok
          this.speed = 13; this.vy = 8.5; this.onGround = false; this.setState('longjump'); this.jumpChain = 0; this.dust(5); return;
        }
        // salto w tył
        this.speed = -3.5; this.vy = 16; this.onGround = false; this.setState('backflip'); this.jumpChain = 0; return;
      }
      this.h = H_LOW;
      if (this.speed > CRAWL + 0.6) { // z biegu: ślizg w kucki
        this.speed = Math.max(0, this.speed - 9 * dt);
        this.setState('crouchslide');
        return;
      }
      if (mag > 0.1) { // czołganie
        const d = angleDiff(this.facing, target);
        const turn = 5 * dt;
        this.facing += Math.max(-turn, Math.min(turn, d));
        const want = CRAWL * mag * Math.max(0, Math.cos(d));
        this.speed += (want - this.speed) * Math.min(1, dt * 8);
        this.setState('crawl');
      } else {
        this.speed = Math.max(0, this.speed - DECEL * dt);
        this.setState('crouch');
      }
      return;
    }
    this.h = H;

    if (mag > 0.1) {
      const d = angleDiff(this.facing, target), ice = this.ice;
      if (this.speed > 5.5 && Math.abs(d) > 2.4 && !ice) { this.setState('skid'); this.runT = 0; return; }
      const turn = (this.speed < 2 ? 18 : this.speed > 12 ? 6 : 10) * dt * (ice ? 0.22 : this.runT > 1 ? 0.7 : 1);
      this.facing += Math.max(-turn, Math.min(turn, d));
      if (this.marioRun) this.runT = mag > 0.85 && Math.abs(d) < 0.4 ? this.runT + dt : Math.max(0, this.runT - dt * 4);
      const top = this.sonic ? SONIC_RUN : this.marioRun ? RUN + DASH_ADD * Math.max(0, Math.min(1, this.runT - 0.9)) : RUN;
      const want = top * mag * Math.max(0.3, Math.cos(d * 0.5)) * (ice ? 1.45 : 1);   // na łyżwach szybciej niż biegiem
      const before = this.speed, fast = (this.sonic || this.marioRun) && this.speed >= RUN;
      const rate = (want > this.speed ? (fast ? (this.sonic ? SONIC_ACCEL : 5) : ACCEL) : (fast ? SONIC_DECEL : DECEL)) * (ice ? (want > this.speed ? 0.6 : 0.25) : 1);
      this.speed += Math.sign(want - this.speed) * Math.min(Math.abs(want - this.speed), rate * dt);
      if (before < 1 && mag > 0.8 && this.state === 'idle') this.dust(2, 0.15);   // ruszanie z miejsca — kurz spod butów
      this.setState('walk');
    } else {
      this.runT = 0;
      this.speed = Math.max(0, this.speed - (this.sonic && this.speed > RUN ? SONIC_DECEL : DECEL) * dt * (this.ice ? 0.06 : 1));
      this.setState(this.speed > 0.3 ? 'walk' : (this.state === 'land' && this.stateTime < 0.1 ? 'land' : 'idle'));
    }

    if (attack) {
      if (this.speed > DIVE_MIN) { // szczupak z biegu
        this.speed = Math.max(this.speed, 9.5); this.vy = 4.5; this.onGround = false;
        this.setState('dive'); this.jumpChain = 0; return;
      }
      this.comboQueued = false; this.speed = Math.max(this.speed, 1.6);
      if (mag > 0.1) this.facing = target;
      this.setState('punch1');
      return;
    }

    if (jump) {
      if (this.landTimer > CHAIN_WINDOW) this.jumpChain = 0;
      if (this.jumpChain === 2 && this.speed > 4) {
        this.vy = 16.5; this.setState('triple'); this.jumpChain = 0;
      } else if (this.jumpChain === 1) {
        this.vy = 13.5; this.setState('double'); this.jumpChain = 2;
      } else {
        this.vy = 11; this.setState('jump'); this.jumpChain = 1;
      }
      this.speed *= 1.05;
      this.onGround = false;
    }
  }

  // czy nad głową jest za nisko, żeby wstać z kucania
  blockedAbove() {
    if (this.h >= H) return false;
    return this.blockedAboveAt(H);
  }
  blockedAboveAt(h) {
    const ch = this.world.ceilingHeight(this.pos.x, this.pos.z, R * 0.7, this.pos.y + H_LOW - 0.02);
    return this.pos.y + h > ch;
  }

  airLogic(dt, mag, target, jump, crouch, jumpHeld, attack) {
    const st = this.state;
    this.h = st === 'slidekick' ? H_LOW : H;

    if (st === 'groundpound') {
      this.speed = 0;
      this.vy = this.stateTime < 0.3 ? 0 : -28;
      return;
    }
    // bez sterowania: odrzut od ściany, szczupak, wślizg (lecą z rozpędu)
    if (st === 'bonk') return;
    if (st === 'dive' || st === 'slidekick') {
      if (mag > 0.1) this.facing += Math.max(-1.2 * dt, Math.min(1.2 * dt, angleDiff(this.facing, target)));
      return;
    }
    if (crouch && st !== 'longjump') { this.setState('groundpound'); this.vy = 0; return; }

    // cios w powietrzu: z rozpędem = szczupak, wolno = kopnięcie z wyskoku
    if (attack && st !== 'jumpkick' && st !== 'longjump' && st !== 'rollout') {
      if (this.speed > 4 && st !== 'backflip') {
        this.speed = Math.max(this.speed + 2, 8.5); this.vy = Math.max(this.vy * 0.4, 3);
        this.setState('dive'); this.jumpChain = 0; return;
      }
      this.vy = Math.max(this.vy, 3.5); this.setState('jumpkick'); return;
    }

    // wall kick
    if (jump && this.wallTimer > 0 && this.wallNormal) {
      this.facing = Math.atan2(this.wallNormal.x, this.wallNormal.y);
      this.speed = 7; this.vy = 14; this.wallTimer = 0;
      this.setState('wallkick'); this.jumpChain = 0;
      return;
    }

    // krótszy skok, gdy szybko puścisz spację
    if (!jumpHeld && this.vy > 3 && (st === 'jump' || st === 'double')) this.vy -= 60 * dt;

    // lekka kontrola w powietrzu
    if (mag > 0.1 && st !== 'longjump') {
      const d = angleDiff(this.facing, target);
      const turn = 2.5 * dt;
      if (st !== 'backflip' && st !== 'sideflip') this.facing += Math.max(-turn, Math.min(turn, d));
      const before = this.speed;
      this.speed = Math.max(-4, Math.min(Math.max(RUN, before), before + Math.cos(d) * mag * 8 * dt));
      if (this.speed > RUN && st !== 'wallkick') this.speed -= 2 * dt;
    }
    if (this.vy < -2 && (st === 'walk' || st === 'idle')) this.setState('fall');
  }

  integrate(dt) {
    const w = this.world;
    const prevY = this.pos.y;
    const vx = Math.sin(this.facing) * this.speed, vz = Math.cos(this.facing) * this.speed;
    this.pos.x += vx * dt;
    this.pos.z += vz * dt;

    const n = w.resolveHorizontal(this.pos, R, this.h, this.onGround ? STEP : AIR_STEP);
    if (n) {
      const dirx = Math.sin(this.facing), dirz = Math.cos(this.facing);
      const into = dirx * n.x + dirz * n.y;
      if (!this.onGround && into < -0.5 && this.speed > 2) {
        this.wallNormal = n; this.wallTimer = 0.25;
        const st = this.state;
        if (st === 'longjump' || st === 'dive' || st === 'slidekick') this.bonk();       // odbicie od ściany, oszołomienie
        else if (st === 'triple') { this.speed = -2; this.setState('fall'); }
        else this.speed = Math.min(this.speed, 0.5);
      } else if (this.onGround && into < -0.5 && SLIDES.includes(this.state)) this.speed = 0;
    }

    if (this.onGround) {
      const gh = w.groundHeight(this.pos.x, this.pos.z, R * 0.8, this.pos.y + STEP);
      if (gh >= this.pos.y - STEP) { this.pos.y = gh; this.vy = 0; }
      else { this.onGround = false; this.vy = 0; if (this.state !== 'skid') this.setState('fall'); this.jumpChain = 0; }
      return;
    }

    if (this.climbing) { // na drabinie bez grawitacji
      this.pos.y += this.vy * dt;
      if (this.vy < 0) {
        const gh = w.groundHeight(this.pos.x, this.pos.z, R * 0.8, prevY + AIR_STEP);
        if (this.pos.y <= gh) { this.pos.y = gh; this.vy = 0; this.onGround = true; this.climbing = false; this.setState('idle'); }
      }
      return;
    }

    this.vy = Math.max(MAX_FALL, this.vy + GRAVITY * dt);
    this.pos.y += this.vy * dt;

    if (this.vy > 0) {
      const ch = w.ceilingHeight(this.pos.x, this.pos.z, R * 0.7, prevY + this.h - 0.02);
      if (this.pos.y + this.h > ch) {
        // uderzenie głową w sufit; onBonk może go rozwalić (wtedy lecimy dalej w górę)
        if (!this.onBonk?.(w.ceilBox)) { this.pos.y = ch - this.h - 0.005; this.vy = 0; }
      }
    } else {
      const gh = w.groundHeight(this.pos.x, this.pos.z, R * 0.8, prevY + AIR_STEP);
      if (this.pos.y <= gh) {
        this.pos.y = gh;
        const box = w.groundBox;
        if (box && box.bouncy && this.state !== 'groundpound') {
          // łóżko jak trampolina: każde odbicie wyżej od poprzedniego (ze spacją szybciej), Shift = hamowanie
          const impact = -this.vy;
          const v = this.crouchHeldNow ? 0 : Math.min(box.bouncy, Math.max(7, impact + (this.jumpHeldNow ? 4.5 : 2.5)));
          if (v > 3) { this.vy = v; this.setState('bounce'); return; }
        }
        this.land();
      }
    }
  }

  land() {
    const st = this.state;
    const impact = -this.vy;
    this.onGround = true;
    this.vy = 0;
    this.landTimer = 0;
    if (impact > 9 && st !== 'groundpound') this.dust(Math.min(8, Math.round(impact / 3)), 0.3);
    if (st === 'groundpound') { this.lockTimer = 0.25; this.setState('land'); this.jumpChain = 0; this.dust(12, 0.55); }
    else if (st === 'dive') { this.speed = Math.max(this.speed * 0.9, 3); this.setState('bellyslide'); this.h = H_LOW; this.jumpChain = 0; this.dust(6, 0.4); }
    else if (st === 'slidekick') { this.setState('kickslide'); this.h = H_LOW; this.jumpChain = 0; this.dust(5, 0.3); }
    else if (st === 'bonk') { this.speed = 0; this.setState('bonked'); this.lockTimer = this.hardBonk ? 1.1 : 0.5; this.jumpChain = 0; this.dust(6, 0.4); }
    else if (st === 'longjump') { this.setState('walk'); this.speed = Math.min(this.speed, this.sonic ? SONIC_RUN : RUN); this.jumpChain = 0; }
    else if (st === 'backflip' || st === 'triple' || st === 'sideflip') { this.setState('land'); this.speed = Math.max(0, this.speed * 0.3); this.lockTimer = 0.12; this.jumpChain = 0; }
    else if (st === 'jump' || st === 'double') this.setState('land');
    else { this.setState('land'); this.jumpChain = 0; }
  }
}

export const PLAYER_HEIGHT = H;
