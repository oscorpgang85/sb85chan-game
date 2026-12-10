// Klawiatura, mysz i pad.
export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressed = new Set();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    this.locked = false;
    // ustawiane przez sterowanie dotykowe (touch.js)
    this.touchMove = null;
    this.touchJump = false;
    this.touchCrouch = false;
    this.touchAttack = false;
    this.mouseAttack = false;   // LPM przy złapanej myszy = cios (jak B w Mario 64)

    addEventListener('keydown', e => {
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());

    canvas.addEventListener('click', () => { if (!document.body.classList.contains('title-mode') && !document.body.classList.contains('console-mode')) canvas.requestPointerLock?.(); });   // w menu kursor zostaje wolny
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
    addEventListener('mousemove', e => {
      if (this.locked || e.buttons & 2) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; }
    });
    canvas.addEventListener('mousedown', e => {
      if (e.button === 0 && this.locked) this.mouseAttack = true;
      if (e.button === 2) this.mouseGrab = true;   // PPM = grab na deskorolce
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouseAttack = false; if (e.button === 2) this.mouseGrab = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
  }

  key(...codes) { return codes.some(c => this.down.has(c)); }
  hit(...codes) { return codes.some(c => this.pressed.has(c)); }

  pad() {
    const p = navigator.getGamepads?.()[0];
    return p && p.connected ? p : null;
  }

  // ruch: x = w prawo, y = do przodu (-1..1)
  move() {
    let x = 0, y = 0;
    if (this.key('KeyA', 'ArrowLeft')) x -= 1;
    if (this.key('KeyD', 'ArrowRight')) x += 1;
    if (this.key('KeyW')) y += 1;   // (strzałka w górę = telefon, phone.js)
    if (this.key('KeyS', 'ArrowDown')) y -= 1;
    const p = this.pad();
    if (p) {
      const ax = p.axes[0], ay = -p.axes[1];
      if (Math.hypot(ax, ay) > 0.2) { x = ax; y = ay; }
    }
    if (this.touchMove && Math.hypot(this.touchMove.x, this.touchMove.y) > 0.15) ({ x, y } = this.touchMove);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  jumpHeld() { const p = this.pad(); return this.key('Space') || this.touchJump || !!(p && p.buttons[0]?.pressed); }
  // LPM/R/przycisk Cios; suppressAttack = trzyma pudło (wtedy ten przycisk nie zadaje ciosów)
  attackRaw() { const p = this.pad(); return this.key('KeyR') || this.mouseAttack || this.touchAttack || !!(p && p.buttons[2]?.pressed); }
  attackHeld() { return !this.suppressAttack && this.attackRaw(); }
  grabHeld() { const p = this.pad(); return this.key('KeyK') || !!this.mouseGrab || !!(p && p.buttons[1]?.pressed); }
  crouchHeld() { const p = this.pad(); return this.key('ShiftLeft', 'ShiftRight') || this.touchCrouch || !!(p && (p.buttons[6]?.pressed || p.buttons[7]?.pressed)); }

  endFrame() {
    this.pressed.clear();
    this.mouseDX = this.mouseDY = this.wheel = 0;
  }
}
