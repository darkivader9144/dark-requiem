'use strict';
/* =====================================================================
   DARK REQUIEM · Pintor raster
   Herramientas para pintar piezas de personaje con volumen en alta resolución:
   materiales (acero, hierro oxidado, cuero, tela, hueso, carne), sombreado de forma,
   reflejos de entorno, texturas de ruido, arañazos, desgaste, remaches, oclusión
   y biseles. Todo se pinta en canvas offscreen (sin SVG ni dependencias).
   ===================================================================== */
window.DRPaint = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function mk(w, h, cpu) {   // cpu: lienzo en memoria normal (se leen sus píxeles sin esperar a la tarjeta gráfica)
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return [c, cpu ? c.getContext('2d', { willReadFrequently: true }) : c.getContext('2d')];
  }
  function rng(seed) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---------- Ruido de valor fractal ----------
  function field(w, h, cell, oct, seed, ax, ay) {
    const r = rng(seed), out = new Float32Array(w * h);
    let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) {
      const cw = Math.max(1, cell * (ax || 1) / (1 << o)), ch = Math.max(1, cell * (ay || 1) / (1 << o));
      const gw = Math.ceil(w / cw) + 2, gh = Math.ceil(h / ch) + 2, grid = new Float32Array(gw * gh);
      for (let i = 0; i < grid.length; i++) grid[i] = r();
      for (let y = 0; y < h; y++) {
        const fy = y / ch, iy = fy | 0, ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
        for (let x = 0; x < w; x++) {
          const fx = x / cw, ix = fx | 0, tx = fx - ix, sx = tx * tx * (3 - 2 * tx), i0 = iy * gw + ix;
          const a = grid[i0], b = grid[i0 + 1], c = grid[i0 + gw], d = grid[i0 + gw + 1];
          const top = a + (b - a) * sx, bot = c + (d - c) * sx;
          out[y * w + x] += amp * (top + (bot - top) * sy);
        }
      }
      tot += amp; amp *= .55;
    }
    for (let i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }
  // Mapea el ruido a un canvas: gris (lo, hi) o color con alfa por umbral
  function texCanvas(n, f, map) {
    const [c, g] = mk(n, n), id = g.createImageData(n, n), d = id.data;
    for (let i = 0; i < f.length; i++) { const [r, gg, b, a] = map(f[i]); d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = a; }
    g.putImageData(id, 0, 0);
    return c;
  }
  const TEX = {};
  function initTextures() {
    if (TEX.ready) return;
    const N = 256;
    const con = (v, c) => clamp((v - .5) * c + .5, 0, 1);
    let f = field(N, N, 30, 6, 11);
    TEX.grime = texCanvas(N, f, v => { const t = con(v, 2.4), l = 120 + 135 * t; return [l, l * .98, l * .95, 255]; });           // multiplicar: manchas oscuras
    f = field(N, N, 3, 2, 12);
    TEX.grain = texCanvas(N, f, v => { const l = 128 + (con(v, 2.2) - .5) * 120; return [l, l, l, 255]; });                     // superponer: grano fino
    f = field(N, N, 20, 4, 13, .08, 2.2);
    TEX.streak = texCanvas(N, f, v => { const l = 128 + (con(v, 2.6) - .5) * 150; return [l, l, l, 255]; });                    // superponer: vetas verticales
    f = field(N, N, 36, 5, 14);
    TEX.blot = f;                                                                                                                // máscara de manchas (óxido, suciedad)
    f = field(N, N, 7, 3, 15);
    TEX.pores = texCanvas(N, f, v => { const t = con(v, 3); return [40, 30, 25, t < .3 ? (.3 - t) * 600 : 0]; });              // poros/picaduras
    TEX.stains = {}; TEX.fields = {};
    TEX.ready = true;
  }
  function stainTex(color, lo, hi, seed) {
    // (el ruido base sale de 12 variantes cacheadas: generar uno de 256² a 5 octavas por cada semilla distinta
    //  —cada losa del Coloso, cada pieza— era lo más caro de la primera carga)
    const sb = seed ? 1 + Math.abs(seed | 0) % 12 : 0, key = color + lo + hi + sb;
    if (TEX.stains[key]) return TEX.stains[key];
    const N = 256;
    const f = sb ? (TEX.fields[sb] || (TEX.fields[sb] = field(N, N, 36, 5, 7000 + sb * 131))) : TEX.blot;
    const [r, g, b] = hex(color);
    return (TEX.stains[key] = texCanvas(N, f, v => { const t = clamp((v - lo) / (hi - lo), 0, 1); return [r, g, b, t * t * (3 - 2 * t) * 255]; }));
  }
  function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }

  // ---------- Estado de la pieza en curso ----------
  let K = 1;            // píxeles por unidad
  let TRIM = null;      // color del ribete metálico activo (lo fija cada personaje)
  let BOX = [0, 0, 1, 1];
  function part(box, k, draw, o) {
    const pad = 3, x0 = box[0] - pad, y0 = box[1] - pad, x1 = box[2] + pad, y1 = box[3] + pad;
    const [c, g] = mk((x1 - x0) * k, (y1 - y0) * k, FX && !FXLITE);
    g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const pk = K, pb = BOX; K = k; BOX = box;
    draw(g);
    K = pk; BOX = pb;
    if (FX) { CRISP = !!(o && o.crisp); painterly(c, k); CRISP = false; }
    return { cv: c, ox: -x0, oy: -y0, k };
  }
  // pieza de acero forjado (hojas, astas, arcos): pasa por el óleo sin el temblor del contorno. Con él, los filos
  // rectos de las espadas ondulaban como un fideo (2026-12-02); las pinceladas de la superficie se conservan
  const cpart = (box, k, draw) => part(box, k, draw, { crisp: true });
  let CRISP = false;

  // ---------- PASE PICTÓRICO (solo piezas de personaje: lo activa la forja con setFX) ----------
  // Las piezas salían como formas vectoriales: degradados lisos, contorno oscuro nítido y borde de recorte.
  // Aquí cada pieza, ya pintada, se «repinta»: los detalles se funden un poco (copia desenfocada encima), se
  // le superponen pinceladas cortas de luz y sombra que siguen a la pieza (no hierven al animar) y el borde
  // de la silueta se suaviza. La forma, la luz y el color de cada material no cambian.
  let FX = false, FXS = null;
  const FILTER_OK = (() => { try { const g = document.createElement('canvas').getContext('2d'); g.filter = 'blur(1px)'; return g.filter === 'blur(1px)'; } catch (e) { return false; } })();
  let FXLITE = false;
  function setFX(on, lite) { FX = !!on; FXLITE = !!lite; }   // lite: sin óleo (piezas que solo se usan como iconos del HUD)
  function brushTex() {
    if (TEX.brush) return TEX.brush;
    const N = 256, [c, g] = mk(N, N), r = rng(4242);
    g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
    for (let i = 0; i < 1500; i++) {
      const x = r() * N, y = r() * N, len = 4 + r() * 13, a = (r() < .75 ? 1.15 : -.5) + (r() - .5) * .9, light = r() < .5;
      g.strokeStyle = light ? `rgba(255,250,240,${.1 + r() * .22})` : `rgba(0,0,6,${.12 + r() * .26})`; g.lineWidth = .8 + r() * 2.4;
      for (const ox of [0, -N, N]) for (const oy of [0, -N, N]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * len * .5 + (r() - .5) * 2, y + oy + Math.sin(a) * len * .5, x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len); g.stroke(); }
    }
    return (TEX.brush = c);
  }
  // ÓLEO (2026-11-21): las piezas seguían leyéndose como formas vectoriales (curvas de Bézier perfectas, degradados
  // continuos). Sobre los píxeles de cada pieza:
  // · trazo a mano: la pieza entera se desplaza con un ruido suave (~1 px final), así ningún borde ni línea es
  //   una curva perfecta
  // · repintado a pinceladas: miles de trazos cortos con el color medio de debajo, orientados según la forma; los
  //   degradados lisos se rompen en pinceladas y los detalles nítidos se conservan encima (un filtro de Kuwahara
  //   dejaba manchas cuadradas, como de camuflaje)
  // Se hace una sola vez por pieza al hornear (las pinceladas siguen a la pieza, no hierven al animar).
  let OILB = null;
  function oil(c, k) {
    const w = c.width, h = c.height, g = c.getContext('2d');
    let id; try { id = g.getImageData(0, 0, w, h); } catch (e) { return; }
    const s = id.data, n = w * h, out = new Uint8ClampedArray(s.length);
    // 1 · desplazamiento (dos campos de ruido de baja frecuencia). Se generan a 1/4 de resolución y se interpolan:
    // son suaves (celda ≥ 6 px) y generarlos a tamaño completo era la mitad del coste de todo el pase
    const amp = Math.max(.8, k * .55), cell = Math.max(6, k * 5), seed = (w * 7919 + h * 104729) | 0, Q = 4;
    const qw = Math.ceil(w / Q) + 2, qh = Math.ceil(h / Q) + 2;
    const fxq = field(qw, qh, cell / Q, 2, seed + 1), fyq = field(qw, qh, cell / Q, 2, seed + 2);
    const fx = new Float32Array(n), A2 = amp * 3.2;
    for (let y = 0; y < h; y++) {
      const fy0 = y / Q, iy = fy0 | 0, ty = fy0 - iy, r0 = iy * qw, r1 = r0 + qw;
      for (let x = 0; x < w; x++) {
        const fx0 = x / Q, ix = fx0 | 0, tx = fx0 - ix, a = r0 + ix, b = r1 + ix;
        const vx = (fxq[a] * (1 - tx) + fxq[a + 1] * tx) * (1 - ty) + (fxq[b] * (1 - tx) + fxq[b + 1] * tx) * ty;
        const vy = (fyq[a] * (1 - tx) + fyq[a + 1] * tx) * (1 - ty) + (fyq[b] * (1 - tx) + fyq[b + 1] * tx) * ty;
        const i = y * w + x; fx[i] = vx;
        let sx = CRISP ? x : (x + (vx - .5) * A2 + .5) | 0, sy = CRISP ? y : (y + (vy - .5) * A2 + .5) | 0;
        sx = sx < 0 ? 0 : sx >= w ? w - 1 : sx; sy = sy < 0 ? 0 : sy >= h ? h - 1 : sy;
        const j = (sy * w + sx) * 4, o = i * 4;
        out[o] = s[j]; out[o + 1] = s[j + 1]; out[o + 2] = s[j + 2]; out[o + 3] = s[j + 3];
      }
    }
    id.data.set(out); g.putImageData(id, 0, 0);
    // 2 · color medio del entorno (tabla de sumas con el alfa como peso: el transparente no ensucia los bordes)
    const W1 = w + 1, N1 = W1 * (h + 1);
    if (!OILB || OILB.length < N1 * 4) OILB = new Float64Array(N1 * 4);
    const T = OILB; T.fill(0, 0, N1 * 4);
    for (let y = 0; y < h; y++) {
      let ra = 0, rr = 0, rg = 0, rb = 0;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4, a = out[o + 3] / 255;
        ra += a; rr += a * out[o]; rg += a * out[o + 1]; rb += a * out[o + 2];
        const t = ((y + 1) * W1 + x + 1) * 4, u = (y * W1 + x + 1) * 4;
        T[t] = T[u] + ra; T[t + 1] = T[u + 1] + rr; T[t + 2] = T[u + 2] + rg; T[t + 3] = T[u + 3] + rb;
      }
    }
    const avg = (x, y, r, res) => {   // res = [a medio, r, g, b]
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      const A = (y1 * W1 + x1) * 4, B = (y0 * W1 + x1) * 4, C = (y1 * W1 + x0) * 4, Dd = (y0 * W1 + x0) * 4;
      const a = T[A] - T[B] - T[C] + T[Dd]; res[0] = a / ((x1 - x0) * (y1 - y0));
      if (a < 1e-6) { res[1] = res[2] = res[3] = 0; return res; }
      for (let q = 1; q < 4; q++) res[q] = (T[A + q] - T[B + q] - T[C + q] + T[Dd + q]) / a;
      return res;
    };
    // 3 · los detalles nítidos (bordes de material, ojos, remaches, ranuras) se guardan aparte para ponerlos encima.
    // Luminancia media del entorno de cada píxel calculada UNA vez (-1 = casi transparente); el gradiente sale de ella
    const sr = Math.max(1, Math.round(k * .45)), tmp = [0, 0, 0, 0];
    const LB = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { avg(x, y, sr, tmp); LB[y * w + x] = tmp[0] < .3 ? -1 : .3 * tmp[1] + .59 * tmp[2] + .11 * tmp[3]; }
    const lb = (x, y) => LB[(y < 0 ? 0 : y >= h ? h - 1 : y) * w + (x < 0 ? 0 : x >= w ? w - 1 : x)];
    const [E, ge] = mk(w, h), ed = ge.createImageData(w, h), e = ed.data;
    const GX = new Float32Array(n), GY = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, o = i * 4; if (out[o + 3] < 20) continue;
      const l1 = lb(x + sr, y), l0 = lb(x - sr, y), l3 = lb(x, y + sr), l2 = lb(x, y - sr);
      const gx = l1 < 0 || l0 < 0 ? 0 : l1 - l0, gy = l3 < 0 || l2 < 0 ? 0 : l3 - l2; GX[i] = gx; GY[i] = gy;
      const L = .3 * out[o] + .59 * out[o + 1] + .11 * out[o + 2], loc = LB[i], dev = loc < 0 ? 0 : Math.abs(L - loc);
      const keep = clamp((dev - 14) / 30, 0, 1);   // lo que se aparta mucho de su entorno es detalle: se conserva
      if (keep > 0) { e[o] = out[o]; e[o + 1] = out[o + 1]; e[o + 2] = out[o + 2]; e[o + 3] = out[o + 3] * keep; }
    }
    ge.putImageData(ed, 0, 0);
    // 4 · pinceladas: trazos cortos con el color medio de debajo, a lo largo de la forma (perpendiculares al
    // cambio de luz); donde la superficie es lisa siguen una dirección diagonal que ondula como la de un pintor
    const sp = Math.max(2, k * .8), pts = [], rr = rng(seed + 3);
    for (let y = sp * .5; y < h; y += sp) for (let x = sp * .5; x < w; x += sp) pts.push([x + (rr() - .5) * sp, y + (rr() - .5) * sp, rr()]);
    pts.sort((a, b) => a[2] - b[2]);
    g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round';
    for (const [px, py] of pts) {
      const x = clamp(px | 0, 0, w - 1), y = clamp(py | 0, 0, h - 1), i = y * w + x;
      avg(x, y, sr, tmp); if (tmp[0] < .45) continue;
      const gx = GX[i], gy = GY[i], gm = Math.hypot(gx, gy);
      const ang = gm > 6 ? Math.atan2(gy, gx) + Math.PI / 2 : -.6 + (fx[i] - .5) * 2.2;
      const len = k * (1.3 + rr() * 1.3) * (gm > 40 ? .6 : 1), wd = k * (.5 + rr() * .4), ca = Math.cos(ang) * len / 2, sa = Math.sin(ang) * len / 2, bend = (rr() - .5) * wd;
      const j = .92 + rr() * .16;   // cada trazo con su carga de pintura (algo más claro u oscuro)
      g.globalAlpha = .55 + rr() * .3; g.lineWidth = wd;
      g.strokeStyle = `rgb(${clamp(tmp[1] * j, 0, 255) | 0},${clamp(tmp[2] * j, 0, 255) | 0},${clamp(tmp[3] * j, 0, 255) | 0})`;
      g.beginPath(); g.moveTo(px - ca, py - sa); g.quadraticCurveTo(px - sa / len * bend * 2, py + ca / len * bend * 2, px + ca, py + sa); g.stroke();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(E, 0, 0);
    g.restore();
  }
  function painterly(c, k) {
    const w = c.width, h = c.height; if (w < 4 || h < 4) return;
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0);
    if (!FXS) FXS = [mk(w, h), mk(w, h)];
    const fit = s => { if (s[0].width < w || s[0].height < h) { s[0].width = Math.max(s[0].width, w); s[0].height = Math.max(s[0].height, h); } s[1].setTransform(1, 0, 0, 1, 0, 0); s[1].globalAlpha = 1; s[1].globalCompositeOperation = 'source-over'; s[1].filter = 'none'; s[1].clearRect(0, 0, w, h); return s; };
    const [A, Bl] = [fit(FXS[0]), fit(FXS[1])];
    if (!FXLITE) oil(c, k);                                                    // 0 · trazo a mano y óleo (ver arriba)
    A[1].drawImage(c, 0, 0);                                                   // copia (y silueta ya irregular)
    if (FILTER_OK) {                                                           // 1 · fundido de detalle (menos: el óleo ya rompe el acabado vectorial)
      Bl[1].filter = `blur(${Math.max(.6, k * .42)}px)`; Bl[1].drawImage(c, 0, 0); Bl[1].filter = 'none';
      g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .22; g.drawImage(Bl[0], 0, 0, w, h, 0, 0, w, h); g.restore();
    }
    const pat = g.createPattern(brushTex(), 'repeat'), s = Math.max(.6, k / 2.6);   // 2 · pinceladas
    if (pat.setTransform) pat.setTransform(new DOMMatrix([s, 0, 0, s, (w * 37) % 256, (h * 53) % 256]));
    g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .9; g.fillStyle = pat; g.fillRect(0, 0, w, h); g.restore();
    g.save(); g.globalCompositeOperation = 'destination-in';                   // 3 · silueta original con el borde suavizado
    if (FILTER_OK) {   // máscara = silueta desenfocada + algo de la nítida (las piezas finas no se vuelven translúcidas), recortada a la original
      Bl[1].clearRect(0, 0, w, h); Bl[1].filter = `blur(${Math.max(.4, k * .18)}px)`; Bl[1].drawImage(A[0], 0, 0, w, h, 0, 0, w, h); Bl[1].filter = 'none';
      Bl[1].globalAlpha = .55; Bl[1].drawImage(A[0], 0, 0, w, h, 0, 0, w, h); Bl[1].globalAlpha = 1;
      Bl[1].globalCompositeOperation = 'destination-in'; Bl[1].drawImage(A[0], 0, 0, w, h, 0, 0, w, h); Bl[1].globalCompositeOperation = 'source-over';
      g.drawImage(Bl[0], 0, 0, w, h, 0, 0, w, h);
    }
    else g.drawImage(A[0], 0, 0, w, h, 0, 0, w, h);
    g.restore();
  }
  const P = d => new Path2D(d);
  // Pintar encima de una pieza ya creada (ornamentos), con el mismo sistema de coordenadas
  function paintOn(p, box, draw) {
    const g = p.cv.getContext('2d');
    g.save(); g.setTransform(p.k, 0, 0, p.k, p.ox * p.k, p.oy * p.k); g.lineJoin = 'round'; g.lineCap = 'round';
    const pk = K, pb = BOX; K = p.k; BOX = box; draw(g); K = pk; BOX = pb;
    g.restore();
  }
  // Filigrana dorada embutida: surco oscuro, hilo de oro y brillo
  function gild(g, d, w, col) {
    const p = typeof d === 'string' ? P(d) : d; w = w || .7;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.translate(.18, .38); g.strokeStyle = 'rgba(8,4,0,.85)'; g.lineWidth = w * 1.9; g.stroke(p); g.translate(-.18, -.38);
    g.strokeStyle = col || '#c8963a'; g.lineWidth = w; g.stroke(p);
    g.translate(-.14, -.2); g.strokeStyle = FX ? 'rgba(255,238,180,.38)' : 'rgba(255,238,180,.75)'; g.lineWidth = w * .35; g.stroke(p);
    g.restore();
  }
  // Voluta en espiral (para componer filigranas): devuelve la ruta SVG
  function curl(x, y, r, dir, rot) {
    let d = '', a0 = rot || 0;
    for (let i = 0; i <= 18; i++) { const t = i / 18, a = a0 + dir * t * Math.PI * 1.7, rr = r * (1 - t * .78); d += (i ? ' L ' : 'M ') + (x + Math.cos(a) * rr).toFixed(2) + ' ' + (y + Math.sin(a) * rr).toFixed(2); }
    return d;
  }
  // Gema facetada con brillo
  function gem(g, x, y, r, col, glow) {   // glow: intensidad del halo (por defecto .5; 0 = granate apagado)
    g.save();
    g.fillStyle = 'rgba(0,0,0,.7)'; g.beginPath(); g.arc(x + r * .2, y + r * .3, r * 1.25, 0, TAU); g.fill();
    g.fillStyle = '#7a5418'; g.beginPath(); g.arc(x, y, r * 1.2, 0, TAU); g.fill();
    g.fillStyle = rad(g, x - r * .35, y - r * .4, r * .05, x, y, r, [[0, '#ffd0c8'], [.3, col || '#c0101e'], [1, '#2a0206']]); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    const gw = glow === undefined ? .5 : glow;
    if (gw > 0) { g.globalCompositeOperation = 'lighter'; glowDot(g, x, y, r * 2.4, `rgba(255,40,40,${gw})`, .8); }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(x - r * .35, y - r * .4, r * .22, 0, TAU); g.fill();
    g.restore();
  }

  // ---------- Primitivas ----------
  function tex(g, name, box, op, alpha, tile) {
    const T = tile || 64, img = TEX[name] || name, b = box || BOX;
    g.save(); g.globalCompositeOperation = op; g.globalAlpha = alpha;
    const ox = Math.floor(b[0] / T) * T, oy = Math.floor(b[1] / T) * T;
    for (let x = ox; x < b[2]; x += T) for (let y = oy; y < b[3]; y += T) g.drawImage(img, x, y, T + .5, T + .5);
    g.restore();
  }
  function stain(g, color, amount, seed, tile, box) {
    const lo = .62 - amount * .3, img = stainTex(color, lo, lo + .18, seed);
    tex(g, img, box, 'source-over', 1, tile || 70);
  }
  // Sombra interior (oclusión en los bordes). (dx,dy) desplaza: la sombra entra por los bordes opuestos.
  function inner(g, path, blur, color, dx, dy) {
    g.save(); g.clip(path);
    g.shadowColor = color; g.shadowBlur = blur * K; g.shadowOffsetX = (dx || 0) * K; g.shadowOffsetY = (dy || 0) * K;
    const p = new Path2D(); p.rect(-4000, -4000, 8000, 8000); p.addPath(path);
    g.fillStyle = '#000'; g.fill(p, 'evenodd');
    g.restore();
  }
  // Dibujo difuminado: se pinta muy lejos y solo se aprovecha su sombra borrosa
  function soft(g, blur, color, fn) {
    g.save(); const off = 3000;
    g.shadowColor = color; g.shadowBlur = blur * K; g.shadowOffsetX = -off * K;
    g.translate(off, 0); g.fillStyle = g.strokeStyle = '#000';
    fn(g);
    g.restore();
  }
  function softLine(g, d, w, color, blur) { const p = typeof d === 'string' ? P(d) : d; soft(g, blur, color, gg => { gg.lineWidth = w; gg.stroke(p); }); }
  function softFill(g, d, color, blur) { const p = typeof d === 'string' ? P(d) : d; soft(g, blur, color, gg => gg.fill(p)); }
  function glowDot(g, x, y, r, color, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.globalAlpha = a == null ? 1 : a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  }
  function ellipseGlow(g, x, y, rx, ry, rot, color, a) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(1, ry / rx);
    glowDot(g, 0, 0, rx, color, a); g.restore();
  }
  function lin(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(s => gr.addColorStop(s[0], s[1])); return gr; }
  function rad(g, x, y, r0, x1, y1, r1, stops) { const gr = g.createRadialGradient(x, y, r0, x1, y1, r1); stops.forEach(s => gr.addColorStop(s[0], s[1])); return gr; }
  function fillGrad(g, path, grad, alpha, op) {
    g.save(); g.globalAlpha = alpha == null ? 1 : alpha; if (op) g.globalCompositeOperation = op;
    g.fillStyle = grad; g.fill(path); g.restore();
  }

  function scratches(g, box, n, seed, o) {
    o = o || {}; const r = rng(seed);
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = lerp(box[0], box[2], r()), y = lerp(box[1], box[3], r());
      const a = (o.ang || 0) + (r() - .5) * (o.spread == null ? 2.6 : o.spread), l = lerp(1.2, o.len || 6, r());
      const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l, cx = (x + ex) / 2 + (r() - .5) * l * .35, cy = (y + ey) / 2 + (r() - .5) * l * .35;
      const w = (o.w || .32) * (.5 + r());
      g.lineWidth = w * 1.4; g.strokeStyle = `rgba(0,0,0,${.3 + .3 * r()})`;
      g.beginPath(); g.moveTo(x, y + w * .7); g.quadraticCurveTo(cx, cy + w * .7, ex, ey + w * .7); g.stroke();
      g.lineWidth = w; g.strokeStyle = o.col ? o.col(r()) : `rgba(${o.rgb || '215,225,240'},${(o.a || .45) * (.35 + .65 * r())})`;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(cx, cy, ex, ey); g.stroke();
    }
    g.restore();
  }
  function dabs(g, box, n, seed, colors, size, alpha) {
    const r = rng(seed);
    g.save();
    for (let i = 0; i < n; i++) {
      const x = lerp(box[0], box[2], r()), y = lerp(box[1], box[3], r()), s = size * (.4 + r()), c = colors[(r() * colors.length) | 0];
      g.globalAlpha = alpha * (.3 + .7 * r());
      ellipseGlow(g, x, y, s, s * (.4 + r() * .6), r() * TAU, c, 1);
    }
    g.restore();
  }
  function rivet(g, x, y, r, o) {
    o = o || {};
    g.save();
    g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(x + r * .25, y + r * .35, r * 1.15, 0, TAU); g.fill();
    g.fillStyle = rad(g, x - r * .4, y - r * .45, r * .1, x, y, r, [[0, o.hi || '#dde4f2'], [.35, o.mid || '#6d7584'], [1, o.lo || '#101116']]);
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x - r * .35, y - r * .4, r * .25, 0, TAU); g.fill();
    g.restore();
  }
  // Contorno: estilo v2 → filo de sombra fino y translúcido (pintura), no una línea de tinta de dibujo animado
  // (en piezas de personaje, con el pase pictórico, el contorno se afloja: la forma la marca la luz, no una línea)
  function outline(g, path, w, color) { g.save(); if (FX) g.globalAlpha *= .5; g.lineWidth = (w || .9) * .6; g.strokeStyle = color || 'rgba(6,6,10,.55)'; g.stroke(path); g.restore(); }
  // Línea grabada (surco): sombra + luz desplazada
  function groove(g, d, w, a) {
    const p = typeof d === 'string' ? P(d) : d;
    g.save(); g.lineWidth = w || .7;
    g.strokeStyle = `rgba(0,0,0,${a || .75})`; g.stroke(p);
    g.translate(-.25, .45); g.strokeStyle = `rgba(190,205,230,${(a || .75) * .35})`; g.lineWidth = (w || .7) * .6; g.stroke(p);
    g.restore();
  }
  // Borde desgastado: trazo claro discontinuo siguiendo el contorno
  function edgeWear(g, path, seed, col, w) {
    const r = rng(seed), dash = []; for (let i = 0; i < 14; i++) dash.push(.6 + r() * 4, 1 + r() * 6);
    g.save(); g.clip(path); g.setLineDash(dash); g.lineWidth = w || .9; g.strokeStyle = col || 'rgba(200,212,232,.5)'; g.stroke(path); g.restore();
  }
  // Cota de malla: anillas pequeñas
  function mail(g, box, step, seed, light) {
    const r = rng(seed); step = step || 1.7;
    g.save(); g.lineWidth = step * .32;
    let row = 0;
    for (let y = box[1]; y < box[3] + step; y += step * .8, row++) {
      for (let x = box[0] + (row % 2) * step * .5; x < box[2] + step; x += step) {
        g.strokeStyle = 'rgba(0,0,0,.85)'; g.beginPath(); g.arc(x, y, step * .48, .2, Math.PI - .2); g.stroke();
        g.strokeStyle = `rgba(${light || '150,160,180'},${.25 + r() * .35})`; g.beginPath(); g.arc(x, y - step * .08, step * .42, Math.PI + .5, TAU - .5); g.stroke();
      }
    }
    g.restore();
  }

  // ---------- Materiales ----------
  // Paletas de metal: gradiente transversal (borde de contorno → sombra → medio → brillo → núcleo → rebote)
  const METALS = {
    black: { base: '#1e2129', stops: [[0, '#3c4862'], [.1, '#14161c'], [.34, '#363c48'], [.5, '#97a3ba'], [.55, '#e2eaf8'], [.61, '#5a6272'], [.8, '#1b1e25'], [1, '#4a4440']], spec: '240,246,255', scr: '210,220,240', grime: .32 },
    steel: { base: '#4b525f', stops: [[0, '#3a4252'], [.12, '#1b1e25'], [.36, '#5c6474'], [.5, '#c6cfdd'], [.55, '#f6f9ff'], [.62, '#7a8394'], [.82, '#2a2e36'], [1, '#6a6f78']], spec: '255,255,255', scr: '235,240,250' },
    rust: { base: '#272322', stops: [[0, '#3c3e48'], [.12, '#121112'], [.38, '#38322e'], [.52, '#8a8078'], [.57, '#bcb0a2'], [.63, '#4a423c'], [.82, '#161312'], [1, '#3a302a']], spec: '235,225,210', scr: '205,195,185' },
    bronze: { base: '#3a2a16', stops: [[0, '#2c2a26'], [.12, '#140c05'], [.36, '#5a3e1c'], [.5, '#c8a060'], [.55, '#f4dca0'], [.62, '#7a5628'], [.82, '#24170a'], [1, '#4a3420']], spec: '255,240,200', scr: '240,220,170' },
    // acero ennegrecido y gastado (estilo v2 del protagonista): brillo contenido, sin reflejos de juguete
    worn: { base: '#24262c', stops: [[0, '#30343c'], [.12, '#0f1013'], [.36, '#2c2f36'], [.5, '#62666f'], [.55, '#8f949e'], [.62, '#3a3c42'], [.82, '#111215'], [1, '#33302c']], spec: '200,206,218', scr: '165,170,182', grime: .5 },
    iron: { base: '#2b2c30', stops: [[0, '#363c48'], [.12, '#121316'], [.38, '#34363c'], [.52, '#8a8e98'], [.57, '#b8bcc6'], [.63, '#4a4c52'], [.82, '#16171a'], [1, '#3a3836']], spec: '240,240,250', scr: '210,215,225' }
  };
  // metal(g, path, box, o): o.kind, o.axis [x0,y0,x1,y1] (eje transversal del sombreado), o.hot [[x,y,rx,ry,a,rot]],
  // o.rust (0..1), o.scr (nº arañazos), o.seed, o.rivets [[x,y,r]], o.grooves [d...], o.hz (horizonte del reflejo 0..1)
  function metal(g, path, box, o) {
    o = o || {}; const M = METALS[o.kind || 'black'], seed = o.seed || 1;
    const ax = o.axis || [box[0], 0, box[2], 0];
    g.save();
    g.fillStyle = M.base; g.fill(path);
    g.clip(path);
    fillGrad(g, path, lin(g, ax[0], ax[1], ax[2], ax[3], M.stops), o.ga == null ? .95 : o.ga);
    // reflejo del entorno: cielo nocturno arriba, suelo oscuro abajo, línea de horizonte nítida
    const hz = o.hz == null ? .42 : o.hz, y0 = box[1], y1 = box[3];
    if (o.env !== false) fillGrad(g, path, lin(g, 0, y0, 0, y1, [[0, 'rgba(150,172,230,.22)'], [hz - .02, 'rgba(120,140,200,.08)'], [hz, 'rgba(0,0,0,0)'], [hz + .015, 'rgba(0,0,0,.32)'], [1, 'rgba(0,0,0,.42)']]), 1);
    // brillos especulares
    (o.hot || []).forEach(h => ellipseGlow(g, h[0], h[1], h[2], h[3], h[5] || 0, `rgba(${M.spec},1)`, h[4]));
    // texturas
    tex(g, 'grime', box, 'multiply', o.grime == null ? (M.grime || .5) : o.grime);
    tex(g, 'streak', box, 'overlay', .22, 48);
    tex(g, 'grain', box, 'overlay', .35, 40);
    const rust = o.rust != null ? o.rust : (o.kind === 'rust' ? .38 : 0);
    // ÓXIDO (2026-12-02): antes eran manchas grandes y opacas de naranja repartidas al azar (en el Aparecido se leían
    // como camuflaje o piel de vaca) y un picado de poros que en los escudos parecía papel de lija. Ahora se forma
    // donde se forma de verdad: picado fino y oscuro en manchas pequeñas, costra en las juntas y bordes de cada placa
    // y regueros que bajan desde arriba
    if (rust) {
      stain(g, '#4a2412', rust * .4, seed + 3, 30, box);
      g.save(); g.globalAlpha = .6; stain(g, '#7a3e18', rust * .22, seed + 9, 24, box); g.restore();
      inner(g, path, 2.2, `rgba(120,56,22,${Math.min(.85, rust)})`, 0, 0);
      const rr = rng(seed + 31), bw = box[2] - box[0], bh = box[3] - box[1], n = Math.round(2 + rust * Math.min(10, bw * bh / 120));
      g.save(); g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const x = box[0] + rr() * bw, y = box[1] + rr() * bh * .45, L = bh * (.2 + rr() * .45), a = (.25 + rr() * .3) * rust;
        g.strokeStyle = lin(g, 0, y, 0, y + L, [[0, `rgba(118,54,20,${a})`], [1, 'rgba(118,54,20,0)']]); g.lineWidth = .3 + rr() * .7;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (rr() - .5) * 1.2, y + L * .5, x + (rr() - .5) * .8, y + L); g.stroke();
      }
      g.restore();
      tex(g, 'pores', box, 'source-over', .22 * rust, 30);
    }
    if (o.paint) o.paint(g);
    scratches(g, box, o.scr == null ? 14 : o.scr, seed, { len: o.scrLen || 5, rgb: M.scr, a: .5, w: .28, ang: o.scrAng || 0 });
    (o.grooves || []).forEach(d => groove(g, d, o.gw || .7));
    inner(g, path, 2.6, 'rgba(0,0,0,.9)', .9, -1.1);            // oclusión abajo/detrás
    inner(g, path, FX ? 1.6 : 1.1, `rgba(${M.spec},${FX ? .26 : .45})`, -.45, .55);       // bisel de luz arriba/delante (más difuso en el pase pictórico)
    edgeWear(g, path, seed + 5, `rgba(${M.scr},.38)`, .7);
    // ribete de bronce envejecido en el borde interior de las placas (solo armaduras)
    const trim = o.trim !== undefined ? o.trim : TRIM;
    if (trim && (o.kind === 'black' || o.kind === 'rust' || !o.kind)) {
      g.save(); g.lineWidth = 1.7; g.strokeStyle = 'rgba(20,12,4,.8)'; g.stroke(path);
      if (FX) {   // dorado gastado: tramos interrumpidos y de brillo desigual (una línea perfecta se leía como trazo vectorial)
        const rr = rng(seed + 77), dash = []; for (let i = 0; i < 14; i++) dash.push(3 + rr() * 14, .6 + rr() * 2.6);
        g.setLineDash(dash); g.lineDashOffset = rr() * 20;
      }
      g.lineWidth = 1.15; g.strokeStyle = trim; g.stroke(path);
      g.lineWidth = .35; g.strokeStyle = FX ? 'rgba(255,236,180,.3)' : 'rgba(255,236,180,.55)'; g.translate(-.25, .3); g.stroke(path);
      g.restore();
      edgeWear(g, path, seed + 9, 'rgba(40,26,10,.6)', 1.2);
      if (FX) tex(g, 'grime', box, 'multiply', .5);   // mugre sobre el ribete: no brilla igual en toda su longitud
    }
    (o.rivets || []).forEach(rv => rivet(g, rv[0], rv[1], rv[2] || .9, o.kind === 'rust' ? { hi: '#c8a888', mid: '#6a4a36', lo: '#140c08' } : o.kind === 'bronze' ? { hi: '#fff0c0', mid: '#a07a40', lo: '#1c1206' } : null));
    g.restore();
    outline(g, path, o.lw || .85);
  }

  // Tela: o.base, o.hi, o.lo (colores), o.folds [d...], o.dirt, o.seed, o.axis (gradiente de luz)
  function cloth(g, path, box, o) {
    o = o || {}; const seed = o.seed || 7;
    g.save();
    g.fillStyle = o.base; g.fill(path);
    g.clip(path);
    const ax = o.axis || [box[2], box[1], box[0], box[3]];
    fillGrad(g, path, lin(g, ax[0], ax[1], ax[2], ax[3], [[0, o.hi], [.45, o.base], [1, o.lo]]), .9);
    // pliegues: sombra suave + luz contigua
    (o.folds || []).forEach((d, i) => {
      softLine(g, d, o.fw || 2.2, `rgba(0,0,0,${o.fdark || .55})`, 1.6);
      g.save(); g.translate(o.fo == null ? -1.3 : o.fo, 0); softLine(g, d, (o.fw || 2.2) * .7, o.fhi || 'rgba(255,255,255,.18)', 1.4); g.restore();
    });
    tex(g, 'streak', box, 'overlay', o.weave == null ? .38 : o.weave, 36);
    tex(g, 'grain', box, 'overlay', .3, 30);
    tex(g, 'grime', box, 'multiply', o.grime == null ? .45 : o.grime);
    if (o.dirt) { fillGrad(g, path, lin(g, 0, lerp(box[1], box[3], .55), 0, box[3], [[0, 'rgba(40,28,18,0)'], [1, `rgba(40,28,18,${o.dirt})`]])); stain(g, '#2a1c12', o.dirt * .8, seed + 2, 50, box); }
    if (o.paint) o.paint(g);
    inner(g, path, 2.4, `rgba(0,0,0,${o.ao || .75})`, .8, -1);
    inner(g, path, 1, o.rim || 'rgba(255,255,255,.18)', -.4, .5);
    g.restore();
    outline(g, path, o.lw || .7, o.ol || 'rgba(6,5,8,.85)');
  }

  // Orgánico (hueso, carne, cuero): gradiente radial de volumen + manchas + poros
  function organic(g, path, box, o) {
    o = o || {}; const seed = o.seed || 3;
    g.save();
    g.fillStyle = o.base; g.fill(path);
    g.clip(path);
    const c = o.center || [lerp(box[0], box[2], .62), lerp(box[1], box[3], .35)], R = o.r || Math.max(box[2] - box[0], box[3] - box[1]) * .8;
    fillGrad(g, path, rad(g, c[0], c[1], R * .05, c[0], c[1], R, [[0, o.hi], [.5, o.base], [1, o.lo]]), .95);
    if (o.axis) fillGrad(g, path, lin(g, o.axis[0], o.axis[1], o.axis[2], o.axis[3], [[0, 'rgba(0,0,0,0)'], [.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']]));
    if (o.mottle) { stain(g, o.mottle[0], o.mottle[1], seed, 40, box); if (o.mottle[2]) stain(g, o.mottle[2], o.mottle[1] * .8, seed + 11, 30, box); }
    tex(g, 'grain', box, 'overlay', o.grain == null ? .45 : o.grain, 26);
    tex(g, 'grime', box, 'multiply', o.grime == null ? .4 : o.grime);
    if (o.pores) tex(g, 'pores', box, 'source-over', o.pores, 22);
    if (o.paint) o.paint(g);
    if (o.cracks) scratches(g, box, o.cracks, seed + 1, { len: 4, rgb: '20,14,10', a: .6, w: .25 });
    inner(g, path, 2.4, `rgba(${o.aoc || '0,0,0'},${o.ao || .8})`, .8, -1);
    if (FX) g.globalAlpha = .55; inner(g, path, FX ? 1.5 : 1, o.rim || 'rgba(255,250,235,.25)', -.4, .5); g.globalAlpha = 1;
    g.restore();
    outline(g, path, o.lw || .75, o.ol);
  }

  // Cuero: base marrón oscuro, granulado, costuras
  function leather(g, path, box, o) {
    o = o || {};
    organic(g, path, box, Object.assign({ base: '#2c1d15', hi: '#5a3e2c', lo: '#0e0805', grain: .55, grime: .5, pores: .4, rim: 'rgba(220,190,160,.22)' }, o, {
      paint: gg => {
        if (o.stitch) { gg.save(); gg.setLineDash([.8, .9]); gg.lineWidth = .35; gg.strokeStyle = 'rgba(190,160,120,.55)'; o.stitch.forEach(d => gg.stroke(P(d))); gg.restore(); }
        scratches(gg, box, 8, (o.seed || 1) + 7, { len: 3, rgb: '150,110,80', a: .35, w: .3 });
        if (o.paint) o.paint(gg);
      }
    }));
  }

  // ---------- Utilidades de piezas ----------
  // Copia oscurecida y desaturada (miembros lejanos, efecto de profundidad)
  function shade(p, amt, col) {
    const [c, g] = mk(p.cv.width, p.cv.height);
    g.drawImage(p.cv, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = amt; g.fillStyle = col || '#06070e'; g.fillRect(0, 0, c.width, c.height);
    return { cv: c, ox: p.ox, oy: p.oy, k: p.k };
  }
  function tinted(img, color, alpha) {
    const [c, g] = mk(img.width, img.height);
    g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  // Dibuja una pieza en unidades con su pivote en el origen actual
  function put(g, p) { if (p) g.drawImage(p.cv, -p.ox, -p.oy, p.cv.width / p.k, p.cv.height / p.k); }

  return {
    TAU, clamp, lerp, mk, rng, P, part, put, shade, tinted, initTextures, TEX,
    tex, stain, inner, soft, softLine, softFill, glowDot, ellipseGlow, lin, rad, fillGrad,
    scratches, dabs, rivet, outline, groove, edgeWear, mail, metal, cloth, organic, leather, METALS, setFX, cpart,
    get K() { return K; }, setTrim(c) { TRIM = c || null; }, paintOn, gild, curl, gem
  };
})();
