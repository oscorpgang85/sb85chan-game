// Filtr czatu i nicków: wyzwiska rasistowskie / homofobiczne, nawoływanie do samobójstwa, hasła nazistowskie → gwiazdki.
// Zwykłe przekleństwa zostają. Działa na serwerze (require) i w grze (<script>, globalThis.mbmCensor) — jeden plik.
// Łapie obejścia: wielkie litery, polskie znaki, leet (n1gg4, @, $), powtórzenia (niiiigga), rozstrzelenie (n i g g a, n.i.g.g.a).
(function () {
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e' };
  const DIA = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z', а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', і: 'i', у: 'y', х: 'x', к: 'k', г: 'r', ѕ: 's' };   // + litery z cyrylicy udające łacińskie
  // fragment słowa (po zwinięciu powtórzeń liter): niggers, n1gg4z, czarnuchy…
  const ROOTS = ['niga', 'niger', 'nigr', 'nigur', 'niglet', 'nigah', 'niba', 'niber', 'fagot', 'czarnuch', 'trany', 'kike', 'retard'];
  const ROOT_OK = ['nigeria', 'nigerii', 'nigerie', 'nigerze'];   // kraj, nie wyzwisko
  // całe słowa (krótkie: jako fragment trafiałyby w zwykłe słowa)
  const WORDS = new Set(['fag', 'fags', 'kys', 'cwel', 'cwele', 'cwelu', 'cwela', 'pedal', 'pedale', 'pedaly', 'pedalu', 'pedalow', 'ciota', 'cioty', 'ciote',
    'chink', 'chinks', 'spic', 'spics', 'gok', 'goks', 'negro', 'negros', 'negr', 'negry', 'zydek', 'zydki', 'parch', 'parchy']);
  // dwa słowa obok siebie
  const PAIRS = [['kil', 'yourself'], ['kil', 'urself'], ['kil', 'yourselves'], ['zabij', 'sie'], ['zabijcie', 'sie'], ['powies', 'sie'], ['heil', 'hitler'],
    ['sieg', 'heil'], ['white', 'power'], ['jebac', 'zydow']];
  const norm = (ch) => { const c = ch.toLowerCase()[0] || ch; return DIA[c] || LEET[c] || c.normalize('NFKD')[0] || c; };   // NFKD: ｎｉｇｇａ / 𝐧𝐢𝐠𝐠𝐚 → nigga
  const GHOST = /[\p{M}\p{Cf}]/u;   // niewidzialne znaki i „zalgo” wstawione w środek słowa — pomijane
  const isL = (c) => c >= 'a' && c <= 'z';
  function censor(text) {
    const s = String(text ?? '');
    // słowa: ciągi liter (cyfry / znaki leet liczą się jako litery), z pozycjami w oryginale
    const toks = []; let cur = null;
    for (let i = 0; i < s.length; i++) {
      if (GHOST.test(s[i])) { if (cur) cur.b = i + 1; continue; }
      const c = norm(s[i]);
      if (isL(c)) { if (!cur) toks.push(cur = { a: i, b: i, w: '' }); cur.b = i + 1; cur.w += c; } else cur = null;
    }
    for (const t of toks) t.c = t.w.replace(/(.)\1+/g, '$1');   // niiigggaaa → niga
    // pojedyncze litery jedna po drugiej (n i g g a, n.i.g.g.a) → jedno słowo
    const words = [];
    for (const t of toks) { const p = words[words.length - 1]; if (t.c.length === 1 && p && p.single) { p.b = t.b; p.c = (p.c + t.c).replace(/(.)\1+/g, '$1'); } else words.push({ ...t, single: t.c.length === 1 }); }
    const hit = [];
    for (const w of words) if (WORDS.has(w.c) || (!ROOT_OK.some(ok => w.c.startsWith(ok)) && ROOTS.some(r => w.c.includes(r)))) hit.push([w.a, w.b]);
    for (let k = 0; k + 1 < words.length; k++) for (const [x, y] of PAIRS) if (words[k].c === x && words[k + 1].c.startsWith(y)) hit.push([words[k].a, words[k + 1].b]);
    if (!hit.length) return s;
    const bad = new Uint8Array(s.length); for (const [a, b] of hit) bad.fill(1, a, b);
    let out = ''; for (let i = 0; i < s.length; i++) out += bad[i] && !/\s/.test(s[i]) ? '*' : s[i];
    return out;
  }
  if (typeof module === 'object' && module.exports) module.exports = { censor };
  else globalThis.mbmCensor = censor;
})();
