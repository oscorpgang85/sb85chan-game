// Sterowanie dotykowe na telefon: joystick (lewy dół), przyciski Skok / Kucnij / E (prawy dół),
// przeciąganie palcem po ekranie = kamera, krótkie dotknięcie = "klik" w świat (np. w obraz).
export function isTouchDevice() {
  return 'ontouchstart' in window || matchMedia('(pointer: coarse)').matches;
}

export class TouchControls {
  constructor(input, canvas, onTap, onInteract) {
    this.input = input;
    this.enabled = isTouchDevice();
    if (!this.enabled) return;
    document.body.classList.add('touch');

    const ui = document.createElement('div');
    ui.id = 'touch-ui';
    ui.innerHTML = `
      <div class="t-stick"><div class="t-knob"></div></div>
      <button class="t-btn t-jump"><i>⤒</i>Skok</button>
      <button class="t-btn t-crouch"><i>⤓</i>Kucnij</button>
      <button class="t-btn t-attack"><i>👊</i>Cios</button>
      <button class="t-btn t-use"><i>👆</i>Użyj</button>`;
    document.body.appendChild(ui);
    const stick = ui.querySelector('.t-stick'), knob = ui.querySelector('.t-knob');
    this.useBtn = ui.querySelector('.t-use');

    // joystick
    let stickId = null, cx = 0, cy = 0;
    const R = 50;
    stick.addEventListener('pointerdown', e => {
      stickId = e.pointerId; stick.setPointerCapture(e.pointerId);
      const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      moveStick(e);
    });
    const moveStick = e => {
      if (e.pointerId !== stickId) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const l = Math.hypot(dx, dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      input.touchMove = { x: dx / R, y: -dy / R };
    };
    stick.addEventListener('pointermove', moveStick);
    const endStick = e => { if (e.pointerId !== stickId) return; stickId = null; knob.style.transform = ''; input.touchMove = null; };
    stick.addEventListener('pointerup', endStick);
    stick.addEventListener('pointercancel', endStick);

    // przyciski (przytrzymanie)
    const hold = (el, key) => {
      el.addEventListener('pointerdown', e => { e.preventDefault(); input[key] = true; el.classList.add('on'); });
      const up = () => { input[key] = false; el.classList.remove('on'); };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
    };
    hold(ui.querySelector('.t-jump'), 'touchJump');
    hold(ui.querySelector('.t-crouch'), 'touchCrouch');
    hold(ui.querySelector('.t-attack'), 'touchAttack');
    this.useBtn.addEventListener('pointerdown', e => { e.preventDefault(); onInteract(); });

    // kamera: przeciąganie po ekranie gry; krótkie dotknięcie = tap
    const drags = new Map();
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      drags.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
    });
    addEventListener('pointermove', e => {
      const d = drags.get(e.pointerId);
      if (!d) return;
      input.mouseDX += (e.clientX - d.x) * 1.6;
      input.mouseDY += (e.clientY - d.y) * 1.6;
      d.x = e.clientX; d.y = e.clientY;
    });
    const endDrag = e => {
      const d = drags.get(e.pointerId);
      if (!d) return;
      drags.delete(e.pointerId);
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 12 && performance.now() - d.t < 350) onTap(e.clientX, e.clientY);
    };
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', endDrag);
  }

  // pokaż/ukryj przycisk E (gdy jest coś do zrobienia w pobliżu)
  setInteract(visible) {
    if (this.enabled) this.useBtn.style.display = visible ? 'block' : 'none';
  }
}
