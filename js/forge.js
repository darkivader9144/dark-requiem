'use strict';
/* =====================================================================
   DARK REQUIEM · Forja de sprites
   Hornea cada animación en fotogramas raster con transparencia:
   1) pinta las piezas una vez (a 2x de la resolución final),
   2) compone cada pose con sombras proyectadas entre piezas (oclusión),
   3) reduce a la resolución final (supermuestreo),
   4) aplica luz de contorno lunar, luz principal, gradación y halo.
   El resultado son hojas de sprites en memoria; cada fotograma guarda
   anclaje y puntos clave (mano, filo de la espada, anclaje de la capa...).
   ===================================================================== */
window.DRForge = (() => {
  const D = window.DRPaint, C = window.DRChars;
  const mk = D.mk;
  let hiA = null, hiB = null, lo = null, rim = null, mask = null;
  function scratch(c, w, h) {
    if (!c) c = D.mk(w, h);
    const cv = c[0];
    if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h); }
    const g = c[1]; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.shadowColor = 'rgba(0,0,0,0)'; g.shadowBlur = 0; g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    return c;
  }

  // Luz de contorno: banda del borde de la silueta en el lado opuesto al desplazamiento
  function rimPass(g, src, w, h, dx, dy, color, alpha, op, blur) {
    rim = scratch(rim, w, h); const r = rim[1];
    r.drawImage(src, 0, 0);
    r.globalCompositeOperation = 'source-in'; r.fillStyle = color; r.fillRect(0, 0, w, h);
    r.globalCompositeOperation = 'destination-out'; r.drawImage(src, dx, dy);
    g.save(); g.globalCompositeOperation = op || 'lighter'; g.globalAlpha = alpha; if (blur) g.filter = `blur(${blur}px)`; g.drawImage(rim[0], 0, 0, w, h, 0, 0, w, h); g.restore();
  }
  const FILTER_OK = (() => { try { const g = document.createElement('canvas').getContext('2d'); g.filter = 'blur(1px)'; return g.filter === 'blur(1px)'; } catch (e) { return false; } })();
  let blr = null;

  function renderFrame(ch, rig, ps, RES, look) {
    const sc = ch.scale || 1, S2 = RES * 2;
    const rec = { bbox: [1e9, 1e9, -1e9, -1e9], pts: {} }, comp = ch.compose || C.compose;
    comp(C.NULLG, rig, ps, [1, 0, 0, 1, 0, 0], rec, false);
    if (rec.pts.bowG) { rec.bbox[2] = Math.max(rec.bbox[2], rec.pts.bowG[0] + 26); }
    const pad = 8;
    const bx0 = Math.floor(rec.bbox[0] * sc - pad), by0 = Math.floor(rec.bbox[1] * sc - pad);
    const bx1 = Math.ceil(rec.bbox[2] * sc + pad), by1 = Math.ceil(rec.bbox[3] * sc + pad);
    const wl = Math.ceil((bx1 - bx0) * RES), hl = Math.ceil((by1 - by0) * RES), wh = wl * 2, hh = hl * 2;
    const base = [S2 * sc, 0, 0, S2 * sc, -bx0 * S2, -by0 * S2];
    hiA = scratch(hiA, wh, hh); hiB = scratch(hiB, wh, hh);
    const ga = hiA[1], gb = hiB[1];
    ga.setTransform(...base); gb.setTransform(...base);
    comp(ga, rig, ps, base, null, true);
    comp(gb, rig, ps, base, null, false);
    if (ch.extra) { ga.setTransform(...base); gb.setTransform(...base); ch.extra(ga, rig, ps, rec.pts); ch.extra(gb, rig, ps, rec.pts); }
    ga.setTransform(1, 0, 0, 1, 0, 0); ga.globalCompositeOperation = 'destination-in'; ga.drawImage(hiB[0], 0, 0); ga.globalCompositeOperation = 'source-over';
    // reducción 2x → resolución final
    lo = scratch(lo, wl, hl); const gl = lo[1];
    gl.drawImage(hiA[0], 0, 0, wh, hh, 0, 0, wl, hl);
    // ILUMINACIÓN v2 (común a TODOS los personajes, para que compartan la luz del escenario):
    // · luz cenital de luna: arriba más clara, piernas y pies en sombra (claroscuro, asienta la figura)
    // · contraluz fino y frío solo en los cantos superiores (no un contorno luminoso alrededor)
    // · paleta unificada: algo de desaturación hacia el gris azulado de la escena
    // · sin halo de color alrededor del sprite (era lo que lo hacía parecer una pegatina)
    const R = Math.max(1, RES);
    mask = scratch(mask, wl, hl); mask[1].drawImage(lo[0], 0, 0);
    gl.save(); gl.globalCompositeOperation = 'multiply';
    const top = -by0 * RES - (rec.pts.head ? -rec.pts.head[1] * sc * RES : 150 * RES);
    const sh = gl.createLinearGradient(0, Math.max(0, top), 0, hl);
    sh.addColorStop(0, 'rgb(255,255,255)'); sh.addColorStop(.38, 'rgb(214,214,226)'); sh.addColorStop(1, 'rgb(86,88,108)');
    gl.fillStyle = sh; gl.fillRect(0, 0, wl, hl);
    gl.globalCompositeOperation = 'saturation'; gl.globalAlpha = look.desat == null ? .32 : look.desat; gl.fillStyle = 'rgb(128,128,128)'; gl.fillRect(0, 0, wl, hl);
    gl.restore();
    gl.save(); gl.globalCompositeOperation = 'destination-in'; gl.drawImage(mask[0], 0, 0); gl.restore();   // se recupera la silueta exacta
    const soft = look.painterly !== false && FILTER_OK;   // pase pictórico: el contraluz se difumina (una línea nítida perfilando la silueta era muy vectorial)
    rimPass(gl, mask[0], wl, hl, .5 * R, 1.3 * R, look.rim || '#9aaad6', (look.rimA || .55) * (soft ? .4 : .48), null, soft ? .8 * R : 0);     // contraluz lunar cenital, fino
    rimPass(gl, mask[0], wl, hl, -1.2 * R, .6 * R, look.key || '#ffd9b0', (look.keyA || .16) * .7, null, soft ? 1 * R : 0);      // relleno cálido muy tenue
    if (soft) {   // fundido final muy leve (el fotograma deja de tener un acabado de recorte) y silueta exacta otra vez
      blr = scratch(blr, wl, hl); blr[1].filter = `blur(${.55 * R}px)`; blr[1].drawImage(lo[0], 0, 0); blr[1].filter = 'none';
      gl.save(); gl.globalCompositeOperation = 'source-atop'; gl.globalAlpha = .22; gl.drawImage(blr[0], 0, 0, wl, hl, 0, 0, wl, hl); gl.restore();
      gl.save(); gl.globalCompositeOperation = 'destination-in'; gl.drawImage(mask[0], 0, 0); gl.restore();
    }
    gl.save(); gl.globalCompositeOperation = 'source-atop';
    if (look.tint) { gl.fillStyle = look.tint; gl.fillRect(0, 0, wl, hl); }   // tonalidad propia (variantes de jefe)
    gl.restore();
    // fotograma final (sin halo)
    const [F, gf] = mk(wl, hl);
    gf.drawImage(lo[0], 0, 0, wl, hl, 0, 0, wl, hl);
    const pts = {};
    for (const k in rec.pts) pts[k] = [rec.pts[k][0] * sc, rec.pts[k][1] * sc];
    return { cv: F, ax: -bx0 * RES, ay: -by0 * RES, pts, res: RES };
  }

  const tick = () => new Promise(r => setTimeout(r, 0));
  // FOTOGRAMAS COMO ImageBitmap: Safari (iPhone) limita la memoria TOTAL de los lienzos (≈384 MB, menos en modelos
  // antiguos) y, al pasarse, los lienzos nuevos dejan de funcionar; un nivel con miles de fotogramas como lienzos
  // rondaba ese límite. Las ImageBitmap no cuentan para él (y los fotogramas que salen de la caché ya lo son).
  const BITMAPS = typeof createImageBitmap === 'function';
  async function settle(frames) {
    if (!BITMAPS) return;
    for (const f of frames) { try { const b = await createImageBitmap(f.cv); f.cv.width = f.cv.height = 0; f.cv = b; } catch (e) { /* se queda como lienzo */ } }
  }
  // PIEZAS PINTADAS COMPARTIDAS: los personajes que usan el mismo arte a la misma escala (revenant y revenant sin
  // escudo, las dos variantes de jefe…) se pintan una sola vez por carga. Cada uno recibe una copia del objeto de
  // piezas (los rigs le añaden las de la espalda) y forget() lo libera al terminar la carga.
  const PMEMO = new Map(), FNID = new WeakMap(); let fnN = 0;
  function paintParts(name, ch, k, lite) {
    // piezas pregeneradas en el PC del autor (js/parts.js): si están y corresponden al dibujo actual, no se pinta nada
    const pre = window.DRParts && window.DRParts.get(name);
    if (pre) { const parts = Object.assign({}, pre); if (window.DRArtPack) window.DRArtPack.apply(ch.pack || name, parts, k); return parts; }
    if (!FNID.has(ch.paint)) FNID.set(ch.paint, ++fnN);
    const key = `${ch.paintKey || FNID.get(ch.paint)}|${k.toFixed(4)}|${ch.painterly !== false}|${lite ? 1 : 0}`;
    let p = PMEMO.get(key);
    if (!p) { D.setFX(ch.painterly !== false, lite); try { p = ch.paint(k); } finally { D.setFX(false); } PMEMO.set(key, p); }   // pase pictórico en las piezas (js/paint.js)
    const parts = Object.assign({}, p);
    if (window.DRArtPack) window.DRArtPack.apply(ch.pack || name, parts, k);   // arte pintado a mano (si existe)
    return parts;
  }
  function forget() { PMEMO.clear(); if (window.DRParts) window.DRParts.forget(); }
  const prefetch = name => window.DRParts ? window.DRParts.ensure(name) : null;   // (descarga la hoja de piezas, si la hay)
  // Hornea un personaje: devuelve { anims: { nombre: { frames, n, loop, ...meta } } }
  // nOf(anim, A, ch) (opcional): número de fotogramas a hornear de cada animación (cadencia uniforme)
  async function bake(name, RES, progress, nOf) {
    D.initTextures();
    const ch = window.DRChars.CHARS[name];
    const k = RES * 2 * (ch.scale || 1);
    await prefetch(name);
    const parts = paintParts(name, ch, k, false);
    const rig = ch.rig(parts, k);
    const out = { name, anims: {}, res: RES, scale: ch.scale || 1 };
    let t0 = performance.now();
    for (const an in ch.anims) {
      const A = ch.anims[an], frames = [], N = nOf ? nOf(an, A, ch) : A.n;
      if (N === 0) continue;   // (animación que este personaje no usa: no se hornea ni ocupa memoria)
      for (let i = 0; i < N; i++) {
        const u = A.loop ? i / N : (N > 1 ? i / (N - 1) : 0);
        frames.push(renderFrame(ch, rig, A.pose(u, i), RES, ch));
        if (progress) progress(1);
        if (performance.now() - t0 > 30) { await tick(); t0 = performance.now(); }
      }
      await settle(frames);
      const meta = {}; for (const key in A) if (typeof A[key] !== 'function') meta[key] = A[key];
      out.anims[an] = Object.assign(meta, { frames, n: N });
    }
    if (ch.after) ch.after(out, rig, k);
    return out;
  }
  // Como bake, pero leyendo de la caché de sprites (js/spritecache.js) si ya se hornearon antes con el mismo
  // código de arte, resolución y número de fotogramas. Lo recién horneado se guarda en segundo plano.
  async function bakeCached(name, RES, progress, nOf) {
    const Cc = window.DRCache, ch = window.DRChars.CHARS[name];
    const counts = Object.keys(ch.anims).map(an => nOf ? nOf(an, ch.anims[an], ch) : ch.anims[an].n);
    const total = counts.reduce((a, b) => a + b, 0);
    const k = Cc ? await Cc.key(name, RES, counts.join('.')) : null;
    if (k) {
      const rec = await Cc.get(k);
      if (rec) {
        try {
          const out = await Cc.unpack(rec);
          if (ch.after && !out.icons) {   // (datos extra que dependen de las piezas pintadas, p. ej. el icono del hacha; si la caché ya los trae, no se repinta nada)
            D.initTextures(); const kk = RES * 2 * (ch.scale || 1); await prefetch(name);
            ch.after(out, ch.rig(paintParts(name, ch, kk, true), kk), kk);
          }
          if (progress) progress(total);
          return out;
        } catch (e) { /* caché dañada: se hornea de nuevo */ }
      }
    }
    const out = await bake(name, RES, progress, nOf);
    if (k) pending.push([k, out]);   // se guarda con flushCache(), ya en partida, sin competir con la carga
    return out;
  }
  const pending = [];
  let flushing = false;
  async function flushCache() {
    if (flushing || !window.DRCache) return; flushing = true;
    try { while (pending.length) { const [k, out] = pending.shift(); await window.DRCache.save(k, out); } } finally { flushing = false; }
  }
  // Retrato (un solo fotograma en reposo) para el bestiario: devuelve una URL de imagen
  async function portrait(name, RES) {
    D.initTextures();
    const ch = window.DRChars.CHARS[name], k = RES * 2 * (ch.scale || 1);
    await prefetch(name);
    const rig = ch.rig(paintParts(name, ch, k, false), k), A = ch.anims.idle || ch.anims.float || ch.anims.fly || ch.anims[Object.keys(ch.anims)[0]];
    await tick();
    return renderFrame(ch, rig, A.pose(0, 0), RES, ch).cv.toDataURL('image/png');
  }
  function count(names, nOfFor) { let n = 0; names.forEach(nm => { const ch = window.DRChars.CHARS[nm], f = nOfFor && nOfFor(nm); for (const a in ch.anims) n += f ? f(a, ch.anims[a], ch) : ch.anims[a].n; }); return n; }

  // Tinte de impacto de un fotograma (brasa carmesí, no blanco puro); se cachea en el propio fotograma
  function white(fr) {
    if (fr.w) return fr.w;
    const [c, g] = mk(fr.cv.width, fr.cv.height);
    g.drawImage(fr.cv, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    const gr = g.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, 'rgba(255,170,120,.85)'); gr.addColorStop(1, 'rgba(200,40,30,.85)');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    return (fr.w = c);
  }
  // Hoja de sprites de una animación (para exportar a PNG)
  function sheet(anim) {
    let w = 0, h = 0, ay = 0, ax = 0;
    anim.frames.forEach(f => { ax = Math.max(ax, f.ax); ay = Math.max(ay, f.ay); });
    anim.frames.forEach(f => { w = Math.max(w, ax + (f.cv.width - f.ax)); h = Math.max(h, ay + (f.cv.height - f.ay)); });
    const [c, g] = mk(w * anim.frames.length, h);
    anim.frames.forEach((f, i) => g.drawImage(f.cv, i * w + ax - f.ax, ay - f.ay));
    return c;
  }
  return { bake, bakeCached, flushCache, forget, count, white, sheet, portrait };
})();
