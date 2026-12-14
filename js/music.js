// Muzyka z płynnym wchodzeniem i wyciszaniem.
// Gra, dopóki jest choć jeden "powód" (np. 'motel' = jesteś na poziomie motelu, 'vape' = właśnie vapujesz).
export class Music {
  constructor(url, volume = 0.25, fadeSpeed = 1.2) {
    this.audio = new Audio(url);
    this.audio.loop = true;
    this.audio.volume = 0;
    this.maxVolume = volume;
    this.userVolume = 1;          // suwak głośności gracza (0..1)
    this.fadeSpeed = fadeSpeed;   // o ile zmienia się głośność na sekundę
    this.reasons = new Set();
    this.audio.addEventListener('error', () => { this.broken = true; });   // brak pliku = cisza (bez ponawiania)
  }

  // od początku utworu (np. przy każdym buchu z e-papierosa)
  restart() {
    this.audio.currentTime = 0;
  }

  want(reason, on) {
    if (on) this.reasons.add(reason);
    else this.reasons.delete(reason);
  }

  update(dt) {
    if (this.broken) return;
    const max = this.maxVolume * this.userVolume;
    const target = this.reasons.size ? max : 0;
    const a = this.audio;
    if (target > 0 && a.paused) a.play().catch(() => { /* przeglądarka czeka na pierwsze kliknięcie/klawisz */ });
    // wchodzenie/wyciszanie płynne; zmiana suwaka działa od razu
    const step = Math.max(dt * this.fadeSpeed * max, a.volume > max ? 1 : 0);
    const v = a.volume + Math.sign(target - a.volume) * Math.min(Math.abs(target - a.volume), step);
    a.volume = Math.max(0, Math.min(1, v));
    if (target === 0 && a.volume < 0.01 && !a.paused) a.pause();
  }
}
