// Prośba #132: okna dialogu jak na obrazku użytkownika — półprzezroczysta granatowa zaokrąglona ramka z jasnym brzegiem,
// po lewej głowa postaci, która mówi (assets/glowy/<kto>.png), biały gruby tekst z ciemnym obrysem, migająca strzałka ▼.
// Kod gry dalej ustawia zwykłe el.textContent = '...' — obserwator przerabia to na okno (rozpoznaje „Imię: „...””).
// Godot: godot/scripts/dlg.gd (ten sam wygląd i to samo rozpoznawanie mówiącego).
export const SPEAKERS = {
  Ty: 'ty', Bob: 'bob', Gruby: 'gruby', Chudy: 'chudy', Dziewczyna: 'dziewczyna', 'Vape Girl': 'dziewczyna', Sprzedawca: 'sprzedawca',
  Portier: 'portier', Kalmarek: 'kalmarek', Demon: 'demon', Dankton: 'dankton', Klient: 'klient', Kierownik: 'kierownik', 'Woźny': 'wozny',
  Witacz: 'witacz', Ochroniarz: 'ochroniarz', Nauczycielka: 'nauczycielka', Nauczyciel: 'nauczyciel', Mama: 'mama', Krupierka: 'krupierka',
  Krupier: 'krupier', Dyrektor: 'dyrektor', Barmanka: 'barmanka', Graggle: 'graggle', Kasjer: 'klient',
};
// „Imię: „kwestia”” → { who, body }; cała wiadomość jedną kwestią = sam tekst bez imienia i cudzysłowu (głowa mówi, kto to)
export function parseSpeaker(text) {
  const m = /^([A-ZŻŹĆŁŚÓ][A-Za-ząęółśżźćńĄĘÓŁŚŻŹĆŃ ]*?)(?: zza drzwi)?(?: ♡)?: „/.exec(text);
  if (m && SPEAKERS[m[1]]) {
    const rest = text.slice(m[0].length - 1), one = /^„([^„”]*)”\.?$/.exec(rest);
    return { who: SPEAKERS[m[1]], body: one ? one[1] : text };
  }
  const q = /^„([^„”]*)”\.?$/.exec(text);   // sam cytat (np. w cutscence na start) = mówi postać gracza
  return { who: 'ty', body: q ? q[1] : text };
}

const CSS = `
.dlg { position: fixed; left: 50%; bottom: 84px;   /* (nad paskiem ekwipunku) */ transform: translateX(-50%); width: min(880px, 90vw); box-sizing: border-box; z-index: 34;
  min-height: 104px; padding: 16px 54px 18px 124px; border-radius: 20px; pointer-events: none; text-align: left;
  background: linear-gradient(rgba(30, 44, 98, .78), rgba(14, 22, 62, .80)); border: 3px solid rgba(178, 196, 236, .9);
  box-shadow: inset 0 0 0 2px rgba(8, 12, 40, .55), 0 3px 10px rgba(0, 0, 0, .35); }
.dlg .dlg-h { position: absolute; left: 16px; top: 50%; width: 96px; height: 96px; transform: translateY(-50%); image-rendering: auto;
  filter: drop-shadow(0 2px 2px rgba(0, 0, 0, .55)); }
.dlg .dlg-t { color: #fff; font: 900 27px/1.32 "Arial Rounded MT Bold", "VAG Rounded", "Nunito Black", Nunito, "Varela Round", "Segoe UI", sans-serif;
  -webkit-text-stroke: 6px #141c3c; paint-order: stroke fill; letter-spacing: .3px; }
.dlg .dlg-v { position: absolute; right: 20px; bottom: 12px; color: #fff; font: 22px sans-serif; -webkit-text-stroke: 4px #141c3c; paint-order: stroke fill;
  animation: dlg-bob .7s ease-in-out infinite alternate; }
@keyframes dlg-bob { from { transform: translateY(-2px); } to { transform: translateY(4px); } }
@media (max-width: 640px) { .dlg { padding-left: 92px; min-height: 84px; } .dlg .dlg-h { width: 70px; height: 70px; left: 12px; } .dlg .dlg-t { font-size: 19px; -webkit-text-stroke: 4px #141c3c; } }
`;
let styled = false;
const render = (el) => {
  if (el.firstElementChild?.classList.contains('dlg-h')) return;   // (już przerobione — to nasza własna zmiana)
  const { who, body } = parseSpeaker(el.textContent.trim());
  el.textContent = '';
  const h = document.createElement('img'); h.className = 'dlg-h'; h.src = `assets/glowy/${who}.png`; h.alt = '';
  const t = document.createElement('div'); t.className = 'dlg-t'; t.textContent = body;
  const v = document.createElement('span'); v.className = 'dlg-v'; v.textContent = '▼';
  el.append(h, t, v);
};
// el = istniejący element (np. #msg) albo nowy; zwraca go z klasą .dlg (bbui.js go nie przerabia)
export function dialogBox(el = null) {
  if (!styled) { styled = true; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); }
  if (!el) { el = document.createElement('div'); el.style.display = 'none'; document.body.append(el); }
  el.removeAttribute('style'); el.style.display = 'none';
  el.classList.add('dlg'); el.dataset.bb = '1';
  new MutationObserver(() => render(el)).observe(el, { childList: true, characterData: true, subtree: true });
  return el;
}
