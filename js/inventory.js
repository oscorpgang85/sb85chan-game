// Ekwipunek postaci: pasek 6 slotów na dole ekranu (jak hotbar).
// Te same przedmioty układają się w stos (do 9 w slocie). 1-6 = wybór slotu, Q = użyj, klik/dotyk w slot = użyj.
import { ITEMS } from './items.js?v=2612110041';

const SLOTS = 6;
const STACK = 9;
const SAVE_KEY = 'mbm-ekwipunek';   // (strona motelu: własny zapis)

export class Inventory {
  constructor(onUse) {
    this.slots = Array(SLOTS).fill(null);   // { id, count } albo null
    this.selected = 0;
    this.onUse = onUse;                      // (slotIndex, item) => void
    const css = document.createElement('style');
    css.textContent = `
      #hotbar { position: fixed; bottom: 12px; left: 50%; transform: translateX(-50%); display: flex; gap: 4px; z-index: 5;
        background: rgba(0,0,0,.45); padding: 4px; border: 2px solid #fff; border-radius: 8px; }
      #hotbar .slot { position: relative; width: 44px; height: 44px; background: rgba(60,40,80,.75); border: 2px solid #777; border-radius: 6px; cursor: pointer; }
      #hotbar .slot.sel { border-color: #ffe14a; box-shadow: 0 0 6px #ffe14a; }
      #hotbar .slot img { width: 36px; height: 36px; margin: 4px; image-rendering: pixelated; }
      #hotbar .slot .n { position: absolute; right: 3px; bottom: 1px; color: #fff; font: bold 13px monospace; text-shadow: 1px 1px 0 #000; }
      #hotbar .slot .k { position: absolute; left: 3px; top: 1px; color: #bbb; font: 10px monospace; }
      #hotbar-label { position: fixed; bottom: 70px; left: 50%; transform: translateX(-50%); color: #fff; font: bold 14px sans-serif;
        text-shadow: 2px 2px 0 #000; pointer-events: none; z-index: 5; white-space: nowrap; }
      body.touch #hotbar { bottom: auto; top: 54px; }
      body.touch #hotbar-label { bottom: auto; top: 112px; }
    `;
    document.head.appendChild(css);
    this.el = document.createElement('div');
    this.el.id = 'hotbar';
    this.label = document.createElement('div');
    this.label.id = 'hotbar-label';
    document.body.append(this.el, this.label);
    this.load();
    this.render();
  }

  // ekwipunek zapisuje się w przeglądarce — przedmioty zostają po odświeżeniu strony ("do końca gry")
  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (Array.isArray(saved)) saved.slice(0, SLOTS).forEach((s, i) => { if (s && ITEMS[s.id]) this.slots[i] = { id: s.id, count: Math.max(1, s.count | 0) }; });
    } catch (e) { /* brak dostępu do localStorage — ekwipunek tylko na tę sesję */ }
  }

  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.slots)); } catch (e) { /* jw. */ }
  }

  // dodaj przedmiot; false = brak miejsca
  add(id) {
    let i = this.slots.findIndex(s => s && s.id === id && s.count < STACK);
    if (i < 0) i = this.slots.findIndex(s => !s);
    if (i < 0) return false;
    if (this.slots[i]) this.slots[i].count++;
    else this.slots[i] = { id, count: 1 };
    this.render();
    return true;
  }

  has(id) { return this.slots.some(s => s && s.id === id); }

  // zabierz jedną sztukę ze slotu (np. po zjedzeniu) — pusty slot znika
  consume(i) {
    const s = this.slots[i];
    if (!s) return;
    if (--s.count <= 0) this.slots[i] = null;
    this.render();
  }

  select(i) { this.selected = i; this.render(); }
  get current() { return this.slots[this.selected]; }

  // src = 'key' (Q) albo 'pointer' (klik/dotyk w slot) — e-papieros zaciąga się, dopóki trzymasz Q / palec
  useSelected() { if (this.current) this.onUse(this.selected, this.current, 'key'); }

  render() {
    this.save();
    this.el.innerHTML = '';
    this.slots.forEach((s, i) => {
      const d = document.createElement('div');
      d.className = 'slot' + (i === this.selected ? ' sel' : '');
      d.innerHTML = `<span class="k">${i + 1}</span>` + (s ? `<img src="${ITEMS[s.id].icon}" alt="${ITEMS[s.id].name}">` + (s.count > 1 ? `<span class="n">${s.count}</span>` : '') : '');
      d.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.select(i);
        if (this.slots[i]) this.onUse(i, this.slots[i], 'pointer');
      });
      this.el.appendChild(d);
    });
    const cur = this.current;
    const key = document.body.classList.contains('touch') ? 'dotknij:' : '[Q]';   // telefon: dotknięcie slotu = użycie
    this.label.textContent = cur ? `${ITEMS[cur.id].name} — ${key} ${ITEMS[cur.id].verb.toLowerCase()}` : '';
  }
}
