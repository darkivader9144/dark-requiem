'use strict';
/* =====================================================================
   DARK REQUIEM · Paquetes de arte pintado a mano (assets/art/)
   Permite sustituir, pieza a pieza, el arte pintado por código de cualquier personaje por
   ilustraciones hechas a mano (PNG con transparencia), SIN tocar el esqueleto, las animaciones,
   la cinemática inversa ni la forja: todas las animaciones usan las mismas piezas, así que el
   diseño nunca cambia entre movimientos. Si una pieza no existe, se usa la pintada por código.

   Estructura:
     assets/art/manifest.json          { "characters": ["knight", "skeleton", ...] }
     assets/art/<personaje>/meta.json  {
        "unitsPerPx": 0.5,                      // unidades del mundo por píxel de la imagen (0.5 = dibujado a 2×)
        "headSc": 0.84,                         // (opcional) escala de la cabeza
        "parts": {
          "torso":  { "file": "torso.png",  "pivot": [64, 140] },   // pivote en píxeles de la imagen
          "sword":  { "file": "sword.png",  "pivot": [58, 34], "tip": 114, "hilt": 11 },
          ...
        } }
   Nombres de pieza del caballero: torso, head, pauldron, armU, armL, thigh, shin, foot, clothF, clothB,
   sword, axe (las versiones lejanas se oscurecen solas). Orientación: mirando a la derecha, con la
   pieza en su pose de reposo del rig (brazos y piernas colgando hacia abajo desde el pivote).
   ===================================================================== */
window.DRArtPack = (() => {
  const packs = {};
  async function load() {
    try {
      const r = await fetch('assets/art/manifest.json', { cache: 'no-cache' });
      if (!r.ok) return;
      const man = await r.json();
      for (const ch of man.characters || []) {
        const mr = await fetch(`assets/art/${ch}/meta.json`, { cache: 'no-cache' }); if (!mr.ok) continue;
        const m = await mr.json(), parts = {};
        await Promise.all(Object.entries(m.parts || {}).map(([name, p]) => new Promise(res => {
          const im = new Image();
          im.onload = () => { parts[name] = Object.assign({ img: im, upp: p.unitsPerPx || m.unitsPerPx || .5 }, p); res(); };
          im.onerror = () => { console.warn('Arte no encontrado:', ch, p.file); res(); };
          im.src = `assets/art/${ch}/${p.file}`;
        })));
        packs[ch] = { parts, headSc: m.headSc };
      }
    } catch (e) { /* sin paquetes: se usa el arte pintado por código */ }
  }
  // Sustituye las piezas pintadas por código (S) por las del paquete, a la resolución de horneado k
  function apply(name, S, k) {
    const pk = packs[name]; if (!pk) return S;
    for (const [n, p] of Object.entries(pk.parts)) {
      const w = p.img.width * p.upp, h = p.img.height * p.upp, c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w * k)); c.height = Math.max(1, Math.ceil(h * k));
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p.img, 0, 0, c.width, c.height);
      S[n] = { cv: c, ox: p.pivot[0] * p.upp, oy: p.pivot[1] * p.upp, k };
      if (p.tip != null) S[n].tip = p.tip;
      delete S[n + 'B'];
    }
    if (pk.headSc) S.headSc = pk.headSc;
    return S;
  }
  return { load, apply, has: n => !!packs[n], list: () => Object.keys(packs) };
})();
