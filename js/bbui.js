// Prośba #114/#116: motyw GUI — wszystkie napisy Comic Sansem, żółte z grubym czarnym obrysem (jak napis „BUNNYBOY PROBLEMS” użytkownika),
// BEZ TEŁ (prośba #116) — tło ma tylko pasek ekwipunku (białe sloty, wybrany żółty).
// Każde dziecko <body> (też dodane później) dostaje klasę .bb, a mające tło lub ramkę — .bb-panel (tło i ramka znikają).
// Pomijane: urządzenia udające prawdziwe (telefon Docomo, pulpit Visty i gry na PC, telewizor, Pingas Cube), plansza Persony
// i pełnoekranowe nakładki (ściemnienia, winiety).
const SKIP_ID = new Set(['game', 'vape-pink', 'chat-panel', 'prompt', 'touch-ui', 'ah-menu', 'vm-pad', 'fs-btn', 'mic-btn', 'pc', 'desk', 'phone', 'photo-ui', 'photo-flash', 'photo-toast', 'jumpscare', 'tv-full', 'pingas-full', 'p5-splash', 'yt-layer']);
const SKIP_CLASS = ['pcapp', 'shide-menu'];

const CSS = `
/* prośba #116: bez teł — same napisy, wszystkie Comic Sansem (żółte z czarnym obrysem); tło ma tylko pasek ekwipunku */
:root { --bb-font: "Comic Sans MS", "Comic Neue", "Chalkboard SE", "Segoe UI Emoji", cursive; --bb-yellow: #ffef00; }
.bb, .bb * { font-family: var(--bb-font) !important; }
.bb { color: var(--bb-yellow) !important; font-weight: bold !important;
  -webkit-text-stroke: 4px #000; paint-order: stroke fill; text-shadow: none !important; }
.bb b, .bb strong { color: #fff !important; }
#help.bb { font-size: 14px !important; -webkit-text-stroke: 3px #000; }
.bb-panel { background: transparent !important; border: none !important; box-shadow: none !important; }
.bb button, .bb select { font-family: var(--bb-font) !important; font-weight: bold !important; background: transparent !important; color: var(--bb-yellow) !important;
  -webkit-text-stroke: 4px #000; paint-order: stroke fill; text-shadow: none !important; border: none !important; box-shadow: none !important; cursor: pointer; }
.bb button:hover { color: #fff !important; }
.bb input { font-family: var(--bb-font) !important; font-weight: bold !important; background: transparent !important; color: var(--bb-yellow) !important;
  -webkit-text-stroke: 3px #000; paint-order: stroke fill; border: none !important; border-bottom: 3px solid #000 !important; border-radius: 0 !important; box-shadow: none !important; }
#hotbar { filter: url(#bb-rys-panel); }
#hotbar .slot { background: #fff !important; border: 4px solid #000 !important; border-radius: 14px 6px 16px 8px / 8px 14px 6px 15px !important; box-shadow: none !important; }
#hotbar .slot.sel { background: var(--bb-yellow) !important; box-shadow: none !important; transform: rotate(-4deg) scale(1.1); }
#hotbar .slot .k { color: #000 !important; -webkit-text-stroke: 0; }
#hotbar .slot .n { -webkit-text-stroke: 3px #000; paint-order: stroke fill; color: var(--bb-yellow) !important; text-shadow: none !important; }
#hajs.plus { transform: scale(1.25) rotate(-4deg); }
#room { font-size: 34px !important; transform: translateX(-50%) rotate(-2deg) !important; -webkit-text-stroke: 7px #000; }
#vol input { accent-color: #000; }
`;

export function bbUi() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  // „krzywa kreska” jak rysowana myszką w Paincie: lekkie przesunięcie krawędzi szumem
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
  // bb-rys: litery „wyklepane” jak w Paincie (drobny szum, wyraźne przesunięcie); bb-rys-panel: ramki falują szerzej
  svg.innerHTML = '<filter id="bb-rys" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>'
    + '<filter id="bb-rys-panel" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.022 0.03" numOctaves="2" seed="11"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>';
  document.body.append(svg);
  const skin = (el) => {
    if (!(el instanceof HTMLElement) || el.dataset.bb || el.tagName !== 'DIV') return;
    if (SKIP_ID.has(el.id) || SKIP_CLASS.some((c) => el.classList.contains(c))) return;
    const t = el.style.cssText.replace(/\s/g, '');
    if (/inset:0/.test(t) || (/width:100(vw|%)/.test(t) && /height:100(vh|%)/.test(t))) return;   // (pełnoekranowe nakładki)
    el.dataset.bb = '1'; el.classList.add('bb');
    const cs = getComputedStyle(el), bg = cs.backgroundColor;
    const hasBg = bg && !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(bg);
    if (hasBg || parseFloat(cs.borderTopWidth) > 0) el.classList.add('bb-panel');
  };
  for (const el of document.body.children) skin(el);
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) skin(n); }).observe(document.body, { childList: true });
}
