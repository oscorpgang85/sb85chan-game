// Modele z Blendera (prośba #73): biblioteki (.glb z blender/modele/*.py) wczytywane PRZED budową świata
// (top-level await — moduły, które importują models.js, czekają na wczytanie).
//  - part(nazwa)   = geometria części (wspólna; materiały nadaje kod gry) — npc.glb (ludzie)
//  - object(nazwa) = kopia całego obiektu z jego materiałami (węzły-rodzice z Blendera, np. metro_gate) — metro.glb
// Brak pliku = null (gra działa dalej na bryłach z kodu).
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const geos = {}, objs = {};
async function load(file) {
  try {
    const g = await new GLTFLoader().loadAsync(file);
    g.scene.traverse(o => { if (o.isMesh) geos[o.name] = o.geometry; });
    for (const o of g.scene.children) objs[o.name] = o;
    // lekkie podświetlenie (jak bryły z kodu — emissive), żeby obiekty nie były ciemniejsze od reszty nocnych scen
    g.scene.traverse(o => {
      const m = o.isMesh && o.material;
      if (m && m.emissive && m.emissive.getHex() === 0) {
        m.emissive.copy(m.color).multiplyScalar(0.25);
        if (m.map) m.emissiveMap = m.map;   // (prośba #99: z teksturą poświata w jej kolorach — biała wybielała etykietę puszki)
        if (m.name === 'dk_skora') m.emissive.setHex(0x2a0406);   // (prośba #103: skóra Danktona w kolorach wierzchołków — biała poświata by ją wybieliła)
      }
    });
  } catch (e) {
    console.warn('Brak modeli', file, e);
  }
}
await Promise.all(['assets/models/npc.glb', 'assets/models/motel_rzeczy.glb', 'assets/models/sadx_npc.glb'].map(load));   // strona motelu: tylko modele z basenu (sadx_npc = dziewczyny, TYMCZASOWE)

export function part(name) { return geos[name] || null; }
export function object(name) { return objs[name] ? objs[name].clone(true) : null; }
