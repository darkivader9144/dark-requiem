'use strict';
/* =====================================================================
   DARK REQUIEM · Jefes propios de cada nivel
   Cada nivel de la campaña (salvo el I-1, que termina en emboscada) tiene un jefe DISTINTO, con silueta,
   materiales y repertorio propios. Aquí se pintan y animan los que no comparten cuerpo con nadie:
     · La Reina Araña (II-2)        · El Coloso de la Forja (II-3)   · La Gárgola del Santuario (II-4)
     · La Serpiente de la Ciénaga (III-3) · La Condesa Sangrienta (IV-2) · El Archimago Hueco (IV-4)
   Mismo sistema que js/characters.js: piezas pintadas en raster (DRPaint) y poses por fotogramas clave.
   ===================================================================== */
(() => {
  const D = window.DRPaint, C = window.DRChars;
  const { P, part, organic, metal, cloth, leather, lin, glowDot, ellipseGlow, scratches, groove, stain, rivet, TAU, lerp, clamp } = D;
  const { kf, ease, eIn, eOut, snap, Mx, helpers, stunOf, bone, backs } = C;
  const shade = (p, a, col) => D.shade(p, a, col || '#06070e');
  const glow = (g, fn) => { g.save(); g.globalCompositeOperation = 'lighter'; fn(); g.restore(); };

  // =================================================================
  //  LA REINA ARAÑA — araña lobo gigante: quitina negra parda con brillo húmedo, cuerpo y patas cubiertos de
  //  vello, abdomen ovoide con una hilera de marcas de sangre seca, patas largas de tres tramos con las rodillas
  //  por encima del cuerpo, quelíceros peludos con colmillos curvos, pedipalpos y ocho ojos de brasa.
  //  (2026-11-22: antes era una bola lisa con una calavera roja de dibujo animado —se leía como una cara
  //  sonriente— sobre patas cortas de tubo: un juguete. La araña menor comparte el cuerpo.)
  // =================================================================
  const CHIT = { base: '#1a1210', hi: '#5e4a42', lo: '#030202', grain: .55, grime: .5, pores: .25, rim: 'rgba(225,205,195,.3)', ol: 'rgba(4,2,2,.9)' };
  const chit = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, CHIT, { seed: s }, x || {}));
  // contorno ovoide muestreado con su normal hacia fuera ([x, y, nx, ny]); `egg` engorda el lado +x (o el −x si
  // es negativo) y `wob` ondula el borde con senos de fase aleatoria (un óvalo perfecto se leía vectorial)
  function ovoid(cx, cy, rx, ry, egg, rot, n, wob, seed) {
    const r = D.rng(seed || 1), f1 = r() * TAU, f2 = r() * TAU, c = Math.cos(rot), s = Math.sin(rot), pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU, w = 1 + (wob || 0) * (.6 * Math.sin(3 * t + f1) + .4 * Math.sin(7 * t + f2));
      const x = rx * Math.cos(t) * w, y = ry * Math.sin(t) * (1 + egg * Math.cos(t)) * w;
      pts.push([cx + x * c - y * s, cy + x * s + y * c]);
    }
    return pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1; return [p[0], p[1], ty / L, -tx / L]; });
  }
  function ptsPath(pts) {
    const p = new Path2D(), n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = m(pts[n - 1], pts[0]);
    p.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) { const q = pts[i], e = m(q, pts[(i + 1) % n]); p.quadraticCurveTo(q[0], q[1], e[0], e[1]); }
    p.closePath(); return p;
  }
  // vello del borde: cerdas cortas que nacen un poco dentro de la silueta y salen peinadas según `flow`;
  // las de arriba cogen la luz de la luna. (o.open: polilínea abierta; o.only(x, y, nx, ny): filtra tramos)
  function hair(g, pts, o) {
    const r = D.rng(o.seed || 5), len = o.len || 3, fl = o.flow || [-.6, .2], k = o.k || 2, n = pts.length;
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < (o.open ? n - 1 : n); i++) for (let j = 0; j < k; j++) {
      const a = pts[i], b = pts[(i + 1) % n], t = r();
      const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), nx = lerp(a[2], b[2], t), ny = lerp(a[3], b[3], t);
      if (o.only && !o.only(x, y, nx, ny)) continue;
      const L = len * (.4 + r() * .8), dx = nx + fl[0] + (r() - .5) * .6, dy = ny + fl[1] + (r() - .5) * .6, dl = Math.hypot(dx, dy) || 1;
      const x0 = x - nx * L * .3, y0 = y - ny * L * .3, x1 = x + dx / dl * L, y1 = y + dy / dl * L;
      const lit = ny < -.25 && r() < .3;
      g.strokeStyle = lit ? `rgba(${o.hi || '132,118,108'},${.2 + r() * .25})` : `rgba(${o.col || '12,8,6'},${.55 + r() * .4})`;
      g.lineWidth = (o.w || .3) * (.6 + r() * .7);
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(lerp(x0, x1, .5) - dy / dl * L * .12, lerp(y0, y1, .5) + dx / dl * L * .12, x1, y1); g.stroke();
    }
    g.restore();
  }
  // pelaje: trazos cortos dentro de la pieza (llamar con la pieza recortada), peinados según `flow`,
  // más claros arriba (luz de luna) y casi negros abajo
  function pelt(g, box, n, seed, flow, o) {
    o = o || {}; const r = D.rng(seed), fl = flow || [-1, .3], fL = Math.hypot(fl[0], fl[1]);
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = lerp(box[0], box[2], r()), y = lerp(box[1], box[3], r()), v = (y - box[1]) / (box[3] - box[1]);
      const L = (o.len || 2.4) * (.5 + r() * .8), a = (r() - .5) * .7, c = Math.cos(a), s = Math.sin(a);
      const dx = (fl[0] * c - fl[1] * s) / fL, dy = (fl[0] * s + fl[1] * c) / fL;
      const lit = r() < .5 - v * .45;
      g.strokeStyle = lit ? `rgba(${o.hi || '140,122,110'},${(.12 + r() * .22) * (1 - v)})` : `rgba(${o.col || '6,4,3'},${.25 + r() * .35})`;
      g.lineWidth = (o.w || .28) * (.6 + r() * .7);
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx * L * .5 - dy * .4, y + dy * L * .5 + dx * .4, x + dx * L, y + dy * L); g.stroke();
    }
    g.restore();
  }
  const SP_LF = 50, SP_LT = 60;   // fémur y tibia+metatarso (el pie va por IK)
  function paintSpider(k) {
    const S = {};
    S.abd = part([-88, -46, -2, 32], k, g => {
      const pts = ovoid(-44, -8, 35, 25, -.22, .14, 72, .025, 1203), path = ptsPath(pts);
      // hileras al final del abdomen, por debajo (se pintan antes: asoman por el borde)
      const sp = pts[29];
      chit(g, `M ${sp[0] + 4} ${sp[1] - 3} C ${sp[0] - 2} ${sp[1] - 1} ${sp[0] - 5} ${sp[1] + 2} ${sp[0] - 6} ${sp[1] + 5} C ${sp[0] - 2} ${sp[1] + 4} ${sp[0] + 2} ${sp[1] + 3} ${sp[0] + 5} ${sp[1] + 1} Z`, [sp[0] - 6, sp[1] - 3, sp[0] + 5, sp[1] + 5], 1204, { base: '#2a1c16', hi: '#6a5244' });
      chit(g, path, [-80, -38, -8, 22], 1201, {
        center: [-40, -24], r: 46, paint: gg => {
          blot(gg, -40, 12, 30, 12, .55);                                     // vientre en sombra
          blot(gg, -46, -25, 24, 9, .3, '210,190,176');                       // brillo húmedo de la quitina bajo la luna
          blot(gg, -50, -29, 10, 3, .22, '235,222,210');
          // bandas de los segmentos, apenas marcadas
          for (let i = 0; i < 6; i++) { const x = -20 - i * 9.6; groove(gg, `M ${x + 2} -34 C ${x - 3} -22 ${x - 4} -6 ${x - 1} 14`, .5, .18); }
          // hilera dorsal de marcas de sangre seca: manchas en punta de flecha que se apagan hacia atrás
          for (let i = 0; i < 6; i++) {
            const t = i / 5, x = lerp(-18, -70, t), y = lerp(-27, -27, t) - Math.sin(t * Math.PI) * 6 + t * 7, s = 1 - t * .45;
            blot(gg, x, y, 5.4 * s, 3 * s, .6 - t * .25, '124,20,16');
            gg.fillStyle = `rgba(104,14,12,${.75 - t * .35})`;
            gg.fill(P(`M ${x + 3.4 * s} ${y} L ${x - 2 * s} ${y - 2.2 * s} L ${x - 1 * s} ${y} L ${x - 2 * s} ${y + 2.2 * s} Z`));
          }
          blot(gg, -34, 17, 5, 2.4, .55, '120,14,14');                         // el reloj de arena del vientre, de canto
          pelt(gg, [-82, -38, -6, 24], 900, 1205, [-1, .35]);
          // hebras de seda pegadas al abdomen
          gg.strokeStyle = 'rgba(200,196,190,.14)'; gg.lineWidth = .25;
          [['-70 6', '-58 -14', '-40 -30'], ['-76 -6', '-64 0', '-52 18'], ['-30 -32', '-24 -12', '-30 12']].forEach(([a, b, c]) => { gg.beginPath(); gg.moveTo(...a.split(' ').map(Number)); gg.quadraticCurveTo(...b.split(' ').map(Number), ...c.split(' ').map(Number)); gg.stroke(); });
          scratches(gg, [-80, -38, -8, 22], 30, 1202, { len: 2, rgb: '190,170,160', a: .25, w: .22 });
        }
      });
      hair(g, pts, { len: 3, flow: [-.7, .35], k: 6, seed: 1206 });
    });
    // cefalotórax: caparazón bajo que sube hacia la cabeza, surco central y estrías radiales, tubérculo de los ojos
    const THX = 'M -12 2 C -14 -6 -10 -14 -2 -17 C 6 -20 14 -21 20 -21 C 24 -21 27 -19 28.6 -16 C 31 -12 31.6 -6 30 -1 C 28.6 3 25 6 20 7 C 12 9 2 9 -6 7 C -10 6 -12 4 -12 2 Z';
    S.thx = part([-18, -28, 38, 22], k, g => {
      // pedipalpo lejano (en sombra), por detrás del cuerpo
      const palp = (dx, dy, sh, seed) => {
        chit(g, `M ${24 + dx} ${4 + dy} C ${28 + dx} ${5 + dy} ${31 + dx} ${8 + dy} ${32 + dx} ${12 + dy} L ${29.6 + dx} ${12.6 + dy} C ${28.6 + dx} ${9.6 + dy} ${26 + dx} ${8 + dy} ${23 + dx} ${7.4 + dy} Z`, [23 + dx, 4 + dy, 32 + dx, 12.6 + dy], seed, { base: sh ? '#0e0908' : '#1c1310', hi: sh ? '#2e2420' : '#5a463c' });
        chit(g, `M ${30 + dx} ${11.6 + dy} C ${32.6 + dx} ${13 + dy} ${35 + dx} ${15 + dy} ${36 + dx} ${18 + dy} L ${33.6 + dx} ${18.4 + dy} C ${33 + dx} ${16 + dy} ${31 + dx} ${14.4 + dy} ${29.4 + dx} ${13.6 + dy} Z`, [29.4 + dx, 11.6 + dy, 36 + dx, 18.4 + dy], seed + 1, { base: sh ? '#0e0908' : '#1c1310', hi: sh ? '#2e2420' : '#5a463c' });
        hair(g, [[24 + dx, 4 + dy, 0, -1], [32 + dx, 11 + dy, .6, -.8], [36 + dx, 17.6 + dy, .9, -.3]], { len: 1.8, flow: [.7, .3], k: 6, open: true, seed: seed + 2, w: .25 });
      };
      palp(-2, -1, true, 1240);
      const path = P(THX);
      chit(g, path, [-12, -21, 31.6, 9], 1211, {
        center: [12, -18], r: 30, paint: gg => {
          blot(gg, 8, 6, 20, 5, .5);                                           // esternón y coxas en sombra
          blot(gg, 10, -17, 12, 3, .22, '210,190,176');                        // brillo del caparazón
          groove(gg, 'M -2 -14 C 4 -17 10 -18 14 -18', .55, .45);             // surco central (fóvea)
          [[-6, -12, -2, 2], [0, -16, 2, 4], [6, -18, 8, 5], [12, -18, 14, 5]].forEach(([a, b, c, d]) => groove(gg, `M ${a} ${b} C ${(a + c) / 2 - 1} ${(b + d) / 2} ${c} ${d - 3} ${c} ${d}`, .4, .25));
          groove(gg, 'M 16 -20 C 18 -14 22 -10 28 -9', .45, .35);             // límite de la cabeza
          pelt(gg, [-12, -21, 31, 9], 380, 1212, [-1, .2], { len: 1.8 });
          // coxas: bultos donde nacen las patas
          [[-2, 4], [4, 6], [10, 6], [16, 5]].forEach(([x, y]) => { blot(gg, x, y, 3.6, 2.4, .5); blot(gg, x - .6, y - 1.4, 2.4, 1, .14, '210,190,176'); });
        }
      });
      hair(g, ovoid(10, -6, 21, 13.6, .1, 0, 40, 0, 1213), { len: 2.4, flow: [-.6, .1], k: 3, seed: 1214, only: (x, y, nx, ny) => ny < .1 });
      // ocho ojos de brasa en el tubérculo: dos grandes al frente, el resto pequeños y en hileras
      chit(g, 'M 20 -21 C 23 -24 27 -23 29 -19 C 29.6 -17 29 -15.6 28 -15 C 26 -16.6 23 -18.6 20 -19 Z', [20, -24, 29.6, -15], 1215, { base: '#24181a', hi: '#6e5650' });
      const eyes = [[28.2, -13.4, 1.7], [29.8, -10.6, 1.3], [26.4, -17.6, 1], [24.6, -19.4, .9], [28.2, -19.4, .8], [22.6, -20, .7], [30.4, -7.8, .7], [26.6, -11.2, .7]];
      eyes.forEach(([x, y, r]) => { g.fillStyle = '#0c0204'; g.beginPath(); g.arc(x, y, r * 1.35, 0, TAU); g.fill(); g.fillStyle = '#3a0808'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); });
      glow(g, () => eyes.forEach(([x, y, r]) => { glowDot(g, x, y, r * 1.7, 'rgba(255,50,30,.7)', .6); glowDot(g, x - r * .35, y - r * .35, r * .35, 'rgba(255,226,200,1)', .9); }));
      palp(0, 0, false, 1242);
    });
    // quelícero: segmento basal grueso y peludo, y el colmillo curvo y negro que se pliega debajo
    S.fang = part([-6, -6, 14, 22], k, g => {
      const pts = ovoid(3, 5, 5, 8, .1, -.25, 30, .04, 1223), path = ptsPath(pts);
      chit(g, path, [-3, -4, 9, 13.6], 1221, { base: '#1e1412', hi: '#6a544a', center: [4, 0], paint: gg => { pelt(gg, [-3, -4, 9, 14], 120, 1224, [.2, 1], { len: 1.6 }); blot(gg, 1, 9, 4, 4, .45); } });
      hair(g, pts, { len: 2, flow: [.2, .8], k: 3, seed: 1225 });
      chit(g, 'M 2 11 C 6 11 8.4 13 8.6 16 C 8.8 18.6 7.4 20.6 5 21.6 C 6.4 19.6 6.6 17.4 5.4 15.6 C 4.4 14.4 2.6 13.8 1.2 13.4 Z', [1.2, 11, 8.8, 21.6], 1222, { base: '#0c0808', hi: '#5a4a46', lo: '#000', grain: .3, pores: 0, rim: 'rgba(230,220,210,.5)' });
    });
    // pata: tramo cónico de quitina con vello a ambos lados, espinas, banda rojiza apagada y nudo en la articulación
    const legPart = (len, w0, w1, seed, distal) => part([-5, -w0 - 5, len + 6, w0 + 5], k, g => {
      const d = `M 0 ${-w0} C ${len * .3} ${-w0 * 1.12} ${len * .7} ${-w1 * 1.15} ${len} ${-w1} ${distal ? `L ${len + 2.6} ${w1 * .2}` : `L ${len} ${w1}`} C ${len * .7} ${w1 * 1.1} ${len * .3} ${w0 * 1.05} 0 ${w0} Z`;
      chit(g, d, [0, -w0, len + 2.6, w0], seed, { axis: [0, -w0, 0, w0], center: [len * .35, -w0 * .8], r: len * .7, paint: gg => {
        pelt(gg, [0, -w0, len, w0], len * 5, seed + 3, [1, .15], { len: 1.6, w: .24 });
        blot(gg, len * .45, -w0 * .55, len * .4, w0 * .3, .16, '210,190,176');   // brillo a lo largo del tramo
        if (distal) {   // tibia | metatarso: estrechamiento a media pata y banda oscura de sangre seca
          groove(gg, `M ${len * .48} ${-w0} L ${len * .5} ${w0}`, .45, .55);
          blot(gg, len * .44, 0, 2.6, w0, .45, '92,16,14');
        } else blot(gg, len - 3.6, 0, 3, w1 * 1.2, .5, '92,16,14');
      } });
      const T = [], B = []; for (let i = 0; i <= 18; i++) { const t = i / 18, x = t * len, w = lerp(w0, w1, t); T.push([x, -w, 0, -1]); B.push([x, w, 0, 1]); }
      hair(g, T, { len: distal ? 2 : 2.4, flow: [.9, 0], k: 3, open: true, seed: seed + 5, w: .26 });
      hair(g, B, { len: distal ? 1.8 : 2.2, flow: [.9, 0], k: 2, open: true, seed: seed + 6, w: .26 });
      const r = D.rng(seed + 7);   // espinas largas y finas
      for (let i = 0; i < (distal ? 6 : 3); i++) {
        const x = len * (.15 + r() * .75), s = r() < .5 ? -1 : 1, w = lerp(w0, w1, x / len) * s;
        g.strokeStyle = 'rgba(14,9,7,.85)'; g.lineWidth = .32; g.beginPath(); g.moveTo(x, w); g.lineTo(x + 2.6, w + s * 2.2); g.stroke();
      }
      if (distal) { g.strokeStyle = 'rgba(8,5,4,.9)'; g.lineWidth = .45; g.beginPath(); g.moveTo(len + 1.6, 0); g.quadraticCurveTo(len + 3.6, .2, len + 3.4, 2); g.stroke(); }   // uña
      else chit(g, `M ${len - 1} ${-w1 * 1.3} C ${len + 2.4} ${-w1 * 1.4} ${len + 3} ${w1 * 1.3} ${len - 1} ${w1 * 1.3} Z`, [len - 1, -w1 * 1.4, len + 3, w1 * 1.3], seed + 9, { base: '#241814' });   // rótula
    });
    S.femur = legPart(SP_LF, 3.4, 2.5, 1231, false);
    S.tibia = legPart(SP_LT, 2.4, .9, 1232, true);
    S.femurB = shade(S.femur, .55); S.tibiaB = shade(S.tibia, .55); S.fangB = shade(S.fang, .5);
    return S;
  }
  // ancla de cada pata en el cefalotórax (coxa) y su apoyo de reposo (pie) respecto al centro del cuerpo;
  // los pies quedan cerca del cuerpo para que las rodillas suban por encima del caparazón (silueta de araña)
  const SP_LEGS = [[-2, 4, -72], [4, 6, -32], [10, 6, 38], [16, 5, 76]];
  const SP_OFF = [[0, .5, 0, .5], [.5, 0, .5, 0]];   // desfase de la zancada (cercanas / lejanas)
  function ik2(L1, L2, dx, dy) {
    const Dd = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + .5, L1 + L2 - .2), a = Math.atan2(dy, dx);
    const al = Math.acos(clamp((L1 * L1 + Dd * Dd - L2 * L2) / (2 * L1 * Dd), -1, 1));
    return a + (dx >= 0 ? -al : al);   // rodilla siempre hacia arriba
  }
  function composeSpider(g, rig, ps, base, rec, shadows) {
    const M = new Mx(g, base), { pp, mark, drop } = helpers(g, M, base, rec, shadows), p = rig.parts;
    const bh = ps.bh, ST = .6;
    const footOf = (i, side) => {
      const [ax, ay, fx0] = SP_LEGS[i], far = side === 1;
      let fx = fx0 * (far ? .86 : 1) + (far ? (i < 2 ? 6 : -6) : 0), fy = bh;
      if (ps.st) {
        const ph = ((ps.u + SP_OFF[side][i]) % 1 + 1) % 1;
        if (ph < ST) fx += ps.st * (.5 - ph / ST);
        else { const t = (ph - ST) / (1 - ST); fx += ps.st * (-.5 + ease(t)); fy -= ps.lift * Math.sin(Math.PI * t); }
      }
      if (i === 3 && ps.raise) { fx = lerp(fx, fx0 + 6, ps.raise); fy = lerp(fy, -44, ps.raise); }
      if (i === 2 && ps.raise) { fx = lerp(fx, fx0 + 16, ps.raise * .5); fy = lerp(fy, bh - 34, ps.raise * .5); }
      const tk = Math.max(ps.tuck || 0, ps.dead || 0);
      if (tk) { fx = lerp(fx, ax + (fx0 - ax) * .25, tk); fy = lerp(fy, ay + 14, tk); }
      return [fx - ps.bx, fy];
    };
    const leg = (i, side) => {
      const [ax, ay] = SP_LEGS[i], [fx, fy] = footOf(i, side), far = side === 1;
      const A = [ax, ay + (far ? -2 : 0)], fa = ik2(SP_LF, SP_LT, fx - A[0], fy - A[1]);
      const K = [A[0] + Math.cos(fa) * SP_LF, A[1] + Math.sin(fa) * SP_LF], ta = Math.atan2(fy - K[1], fx - K[0]);
      M.save(); M.translate(A[0], A[1]); M.rotate(fa); pp(far ? p.femurB : p.femur); M.restore();
      M.save(); M.translate(K[0], K[1]); M.rotate(ta); pp(far ? p.tibiaB : p.tibia); M.restore();
    };
    M.save(); M.translate(ps.bx || 0, -bh); M.rotate(ps.tilt || 0);
    for (let i = 3; i >= 0; i--) leg(i, 1);
    M.save(); M.translate(-8, -4); M.rotate(ps.abd || 0); M.translate(8, 4); pp(p.abd); M.restore();
    M.save(); M.translate(23, 2); M.rotate(-(ps.fang || 0) * .5 + .1); pp(p.fangB); M.restore();
    pp(p.thx); mark('head', 24, -18); mark('eye', 28, -13);
    for (let i = 0; i < 4; i++) leg(i, 0);
    M.save(); M.translate(25, 1); M.rotate(-(ps.fang || 0) * .7); pp(p.fang); M.restore();
    M.restore(); drop(false);
  }
  const SPB = { bh: 30, tilt: 0, u: 0, st: 0, lift: 12, fang: .1, raise: 0, abd: 0, dead: 0, bx: 0, tuck: 0 };
  const SPIDER_ANIMS = {
    idle: { n: 12, loop: true, dur: 1.6, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, SPB, { bh: 30 + 1.4 * s, abd: .04 * s, fang: .12 + .12 * Math.max(0, Math.sin(u * TAU * 2)), tilt: -.02 * s }); } },
    walk: { n: 16, loop: true, stride: 50, pose: u => Object.assign({}, SPB, { u, st: 30, bh: 30 + 1.2 * Math.cos(u * TAU * 4), abd: .05 * Math.sin(u * TAU * 2), fang: .15 }) },
    attack: { n: 14, dur: .9, wind: .42, strike: .14, pose: u => kf(SPB, [
      [0, {}],
      [.4, { raise: 1, bh: 42, tilt: -.28, fang: 1, bx: -8, abd: -.1 }, eOut],      // se alza con las patas delanteras en alto
      [.52, { raise: .2, bh: 22, tilt: .22, fang: 0, bx: 16, abd: .1 }, snap],        // mordisco
      [.76, { raise: .1, bh: 24, tilt: .16, fang: .2, bx: 14 }],
      [1, {}]
    ], u) },
    cast: { n: 12, dur: 1.0, rel: .55, pose: u => kf(SPB, [[0, {}], [.45, { tilt: -.3, abd: .35, fang: 1, bh: 36 }, eOut], [.58, { tilt: .14, abd: -.1, fang: .7, bh: 30 }, snap], [1, {}]], u) },
    leap: { n: 3, pose: u => kf(SPB, [[0, { bh: 16, tilt: -.1, fang: .5 }], [.5, { bh: 34, tuck: .7, tilt: .1, fang: 1 }], [1, { bh: 28, tuck: .3, tilt: .2, fang: .8 }]], u) },
    stun: { n: 10, loop: true, dur: .9, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, SPB, { bh: 22 + 2 * s, tilt: .12 * s, fang: .6, u: u * 2, st: 6, lift: 4 }); } },
    hurt: { n: 4, dur: .3, pose: u => kf(SPB, [[0, {}], [.3, { tilt: -.22, bh: 36, bx: -6, fang: .9 }, snap], [1, {}]], u) },
    death: { n: 16, dur: 1.4, pose: u => kf(SPB, [[0, { tilt: -.2, bh: 36, fang: 1 }], [.4, { dead: .6, bh: 18, tilt: .2, fang: .8 }, eIn], [1, { dead: 1, bh: 8, tilt: .35, fang: .3, abd: .2 }]], u) }
  };

  // =================================================================
  //  LA GÁRGOLA DEL SANTUARIO — gárgola de catedral: cabeza de demonio con arco superciliar pesado, hocico largo
  //  que enseña los dientes y cuernos curvados hacia atrás; torso encorvado y enjuto con costillas y espinazo,
  //  brazos fibrosos con garras, piernas de ave, cola con crestas, y piedra gastada por el agua y el liquen.
  //  (2026-11-21: antes era cabeza de rata —hocico redondo—, cuerpo de saco ovalado, brazos de tubo y piedra con
  //  un moteado verde de camuflaje)
  // =================================================================
  const STONE = { base: '#5a5a60', hi: '#a8a8b0', lo: '#101014', mottle: ['#4a4a3c', .4, '#3e3a34'], grain: .7, grime: .5, pores: .45, cracks: 10, rim: 'rgba(210,220,240,.26)', ol: 'rgba(8,8,10,.85)' };
  const stone = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, STONE, { seed: s }, x || {}));
  // la piedra a la intemperie: chorreones oscuros de agua que bajan y alguna mancha de liquen apagado
  function weather(g, box, seed, n) {
    const r = D.rng(seed);
    for (let i = 0; i < (n || 6); i++) {
      const x = lerp(box[0], box[2], r()), y = lerp(box[1], lerp(box[1], box[3], .5), r()), L = (box[3] - box[1]) * (.3 + r() * .6);
      const gr = g.createLinearGradient(0, y, 0, y + L); gr.addColorStop(0, 'rgba(10,10,12,.32)'); gr.addColorStop(1, 'rgba(10,10,12,0)');
      g.strokeStyle = gr; g.lineWidth = .5 + r() * 1.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - .5) * 1.4, y + L * .5, x + (r() - .5) * 1.6, y + L); g.stroke();
    }
    for (let i = 0; i < (n || 6); i++) blot(g, lerp(box[0], box[2], r()), lerp(box[1], box[3], r()), .6 + r() * 1.6, .5 + r() * 1.2, .22, r() < .5 ? '120,116,86' : '96,104,84');
  }
  function paintGargoyle(k) {
    const S = {};
    S.torso = part([-20, -34, 20, 14], k, g => stone(g, 'M 12 -24 C 6 -30 -4 -31 -10 -27 C -15 -23 -16 -14 -14 -6 C -13 0 -12 4 -9 8 C -5 10 0 9 3 6 C 4 2 4 -2 6 -5 C 10 -8 14 -12 14.6 -17 C 15 -21 14 -23 12 -24 Z', [-16, -31, 15, 10], 1301, {
      center: [6, -20], paint: gg => {
        // costillas, esternón y omóplato
        [[-16, .9], [-13, 1], [-10, .9], [-7.2, .8]].forEach(([y, s]) => groove(gg, `M 5 ${y} C 8 ${y - 1.4 * s} 11 ${y - 1} 13.6 ${y + 1.4}`, .55, .5));
        groove(gg, 'M 12.6 -21 C 12 -16 10 -10 6.4 -5.6', .5, .45);
        blot(gg, -4, -22, 5, 4, .22, '255,250,240'); groove(gg, 'M -9 -20 C -5 -16 -1 -16 2 -19', .5, .4);
        blot(gg, 0, -2, 6, 6, .5);   // vientre hundido, en sombra
        // vértebras del espinazo a lo largo de la espalda
        for (let i = 0; i < 7; i++) { const t = i / 6, x = lerp(-7, -14.4, t) + Math.sin(t * 3) * .6, y = lerp(-28.4, -4, t); blot(gg, x + 1, y, 1.2, .9, .3, '255,250,240'); blot(gg, x + 1.4, y + .9, 1.2, .5, .4); }
        weather(gg, [-15, -30, 14, 9], 1305, 7);
      }
    }));
    S.head = part([-20, -36, 28, 8], k, g => {
      // cuernos curvados hacia atrás, con anillos (el lejano, más oscuro)
      stone(g, 'M 3 -15 C 0 -22 -6 -27 -14 -29.6 C -16 -30 -17 -29 -17.4 -27.6 C -11 -26 -5 -21 -1.4 -15.6 Z', [-17.4, -30, 3, -15], 1310, { base: '#3e3e44', hi: '#7a7a84', paint: gg => { for (let i = 1; i < 5; i++) groove(gg, `M ${-1 - i * 3} ${-17 - i * 2.6} l 1.2 1.8`, .3, .5); } });
      stone(g, 'M 1 -13 C -3 -20 -10 -24 -18 -23.6 C -21 -23.4 -22.6 -25 -22 -27.6 C -24.6 -24 -23 -20.6 -19.6 -20 C -14 -19 -10 -17 -7.6 -13.4 Z', [-24.6, -27.6, 1, -13], 1311, { base: '#4a4a52', paint: gg => { for (let i = 1; i < 6; i++) groove(gg, `M ${-1 - i * 3} ${-14.6 - i * 1.8} l .8 2.2`, .35, .5); } });
      // oreja puntiaguda
      stone(g, 'M -1 -9 L -9 -13.6 L -6 -9 L -3.4 -5.4 Z', [-9, -13.6, -1, -5.4], 1314, { base: '#4e4e56' });
      // cráneo y hocico largo (mandíbula superior)
      stone(g, 'M -6 2 C -8 -4 -7 -11 -2 -15 C 2 -18 8 -18 12 -15 C 14 -13 15 -11 18 -10 C 21 -9 24 -8 26 -6 C 26.6 -4.6 26 -3.4 24.6 -3 L 22 -2.4 L 18 -1 C 12 1 6 3 0 4 C -3 4.4 -5 3.6 -6 2 Z', [-8, -18, 26.6, 4.4], 1312, {
        center: [16, -10], paint: gg => {
          blot(gg, 11, -10.4, 3.4, 2.6, .8);                        // cuenca profunda bajo el arco
          blot(gg, 2, -6, 5, 6, .45);                               // sien y nuca
          blot(gg, 16, -2, 8, 2, .4);                               // bajo el hocico
          blot(gg, 20, -7.4, 5, 1.2, .25, '255,250,240');           // dorso del hocico
          groove(gg, 'M 15 -9 C 17 -8 19 -8 21 -7', .4, .45); groove(gg, 'M 16 -7.4 C 18 -6.6 20 -6.4 22 -5.8', .35, .4);   // arrugas del morro
          groove(gg, 'M 12 -2.6 C 16 -3 20 -3.4 24 -3.6', .5, .7);  // labio retraído
          gg.fillStyle = '#060608'; gg.beginPath(); gg.ellipse(24.6, -5.4, .9, .55, -.3, 0, TAU); gg.fill();   // narina
          weather(gg, [-6, -18, 26, 4], 1316, 4);
        }
      });
      // arco superciliar pesado que sobresale y deja el ojo en sombra
      stone(g, 'M 3 -16 C 7 -19 12 -18.6 15.6 -14 C 13.6 -13.4 11.6 -13 10 -11.8 C 8.4 -13.4 6 -14.4 3.4 -14.6 Z', [3, -19, 15.6, -11.8], 1315, { base: '#64646c' });
      // dientes de arriba: hileras cortas y un colmillo largo
      for (let x = 13; x < 24; x += 1.9) { const c = Math.abs(x - 19) < 1 ? 2.6 : 1.1; stone(g, `M ${x} -2.8 L ${x + .5} ${-2.8 + c} L ${x + 1} -3 Z`, [x, -3, x + 1, -2.8 + c], 1317 + (x | 0), { base: '#8e887a', hi: '#c8c0ae', lo: '#2a2620', lw: .2, cracks: 0, pores: 0 }); }
      glow(g, () => { ellipseGlow(g, 11.4, -10, 2, 1.2, -.2, 'rgba(255,140,40,.85)', 1); glowDot(g, 11.6, -10, .6, 'rgba(255,236,190,1)', 1); });
    });
    S.jaw = part([-2, -4, 22, 6], k, g => {
      stone(g, 'M 0 0 C 6 1 13 1 20 -.6 C 20.6 1 19.6 2.6 17 3.2 C 11 4 5 3.6 0 2.4 Z', [0, -.6, 20.6, 4], 1313, { paint: gg => blot(gg, 10, 3, 9, 1.4, .45) });
      for (let x = 6; x < 19; x += 2) { const c = Math.abs(x - 16) < 1.2 ? 2.4 : 1.1; stone(g, `M ${x} .4 L ${x + .5} ${.4 - c} L ${x + 1} .2 Z`, [x, .4 - c, x + 1, .4], 1330 + x, { base: '#8e887a', hi: '#c8c0ae', lo: '#2a2620', lw: .2, cracks: 0, pores: 0 }); }
    });
    S.arm = part([-8, -3, 14, 42], k, g => {
      // brazo largo y fibroso: bíceps, codo marcado y antebrazo que se estrecha hasta la muñeca
      stone(g, 'M -4 0 C -6 6 -5.6 11 -3.4 15 C -3.4 20 -2.4 24 -1.4 27 L 4 27 C 4.8 23 5 19 4.4 15 C 6 10 6.6 4 5 0 C 3 -3 -2 -3 -4 0 Z', [-6, -3, 6.6, 27], 1321, { axis: [-6, 0, 6.6, 0], paint: gg => {
        groove(gg, 'M -3 15 C -1 14 1.6 14 4 15', .45, .5); blot(gg, 1, 7, 2.4, 4, .2, '255,250,240'); groove(gg, 'M 1 17 C 1.4 21 1.6 24 1.6 26', .35, .35);
      } });
      stone(g, 'M -2 26 C -3 28.6 -2 31 0 32 L 5 32 C 6 30 6 28 4.4 26 Z', [-3, 26, 6, 32], 1323);
      [[-1.4, 0, 5], [.6, 1.4, 6], [2.6, 1, 6], [4.4, 0, 4.6]].forEach(([x, e, L], i) => stone(g, `M ${x - .7} 31 C ${x - .8} ${33 + e} ${x} ${35 + e + L * .3} ${x + 2.4} ${36 + e + L * .6} C ${x + 1} ${34 + e + L * .2} ${x + .7} ${33 + e} ${x + .7} 31 Z`, [x - 1, 31, x + 2.6, 37 + e + L], 1324 + i, { base: '#2c2a28', hi: '#7a7670', lo: '#060606', lw: .3, cracks: 0 }));
    });
    S.leg = part([-8, -6, 22, 36], k, g => {
      // pierna de ave: muslo potente, corvejón hacia atrás y pie largo con tres dedos de garra y un espolón
      stone(g, 'M -6 -2 C -7 6 -3 12 4 14 C 6 15 7 16 6 18 C 4 22 1 26 0 30 L 5 31 C 7 27 10 22 12 17 C 13 13 12 9 10 6 C 8 0 4 -4 -1 -4 C -3 -4 -5 -3 -6 -2 Z', [-7, -4, 13, 31], 1331, { paint: gg => { blot(gg, 2, 3, 5, 5, .2, '255,250,240'); groove(gg, 'M 4 14 C 7 13 9.6 13 11.6 15', .45, .5); weather(gg, [-6, -4, 13, 30], 1336, 3); } });
      stone(g, 'M 4 14.4 L -1 16.6 L 3.6 16.4 Z', [-1, 14.4, 4, 16.6], 1337, { base: '#3a3a40', lw: .3 });   // espolón
      [[-1, 0, 5], [3, 1, 6], [7, 0, 5]].forEach(([x, e, L], i) => stone(g, `M ${x} 30 C ${x + 1} ${32 + e} ${x + 3} ${33 + e} ${x + L} ${33.4 + e} C ${x + L - 2} ${31.4 + e} ${x + 3} 30 ${x + 2} 29 Z`, [x, 29, x + L, 33.4 + e], 1334 + i, { base: '#2c2a28', hi: '#7a7670', lo: '#060606', lw: .35, cracks: 0 }));
    });
    S.tail = part([-50, -4, 0, 28], k, g => {
      // cola fina con crestas a lo largo del lomo y punta de lanza
      stone(g, 'M 0 0 C -8 4 -18 10 -28 14 C -34 16 -38 18 -40 20 L -37 20.6 C -30 18.6 -22 16 -12 12 C -6 10 -2 6 0 3.4 Z', [-40, 0, 0, 20.6], 1341, { pores: .2 });
      for (let i = 1; i < 8; i++) { const t = i / 8, x = lerp(0, -38, t), y = lerp(0, 18, t) + Math.sin(t * 2) * 2; stone(g, `M ${x + 1.6} ${y - .2} L ${x} ${y - 2.6 + t} L ${x - 1.2} ${y + .2} Z`, [x - 1.2, y - 2.6, x + 1.6, y + .2], 1343 + i, { base: '#44444c', lw: .25, cracks: 0 }); }
      stone(g, 'M -37 14 C -41 16 -45 19 -48 23 C -44 23.6 -40 24.4 -36 25 C -37.4 23.4 -38 22 -37.6 20 Z', [-48, 14, -36, 25], 1342, { base: '#4a4a52' });
    });
    S.wing = part([-50, -44, 6, 8], k, g => {
      const mem = P('M 0 0 L -9 -21 L -46 -33 C -41 -27 -41 -21 -42 -15.6 C -36 -15 -33 -12 -31.5 -7.5 C -27 -9 -22.5 -6 -21 -.9 C -15 -2.1 -9 0 -4.5 4.5 Z');
      stone(g, mem, [-46, -33, 0, 4.5], 1351, { base: '#3e3e46', hi: '#7e7e8a', lo: '#0a0a0e', pores: .3, cracks: 14, center: [-18, -18], paint: gg => weather(gg, [-44, -32, -2, 4], 1353, 8) });
      const fing = 'M 0 0 L -9 -21 M -9 -21 L -46 -33 M -9 -21 L -42 -15.6 M -9 -21 L -31.5 -7.5 M -9 -21 L -21 -.9';
      // (varillas de piedra con relieve, no tubos grises con contorno negro)
      g.save(); g.lineCap = 'round'; g.translate(0, .5); g.strokeStyle = 'rgba(6,6,8,.6)'; g.lineWidth = 2.6; g.stroke(P(fing)); g.translate(0, -.5); g.strokeStyle = '#34343a'; g.lineWidth = 1.6; g.stroke(P(fing)); g.translate(0, -.45); g.strokeStyle = 'rgba(150,150,160,.42)'; g.lineWidth = .5; g.stroke(P(fing)); g.restore();
      stone(g, 'M -10 -24 C -12 -28 -11 -31 -8 -32 C -8.4 -29 -7.6 -26.4 -6.4 -24 Z', [-12, -32, -6.4, -24], 1352, { base: '#4a4a52' });
    });
    S.wingB = shade(S.wing, .5); S.armB = shade(S.arm, .5); S.legB = shade(S.leg, .5);
    return S;
  }
  function composeGargoyle(g, rig, ps, base, rec, shadows) {
    const M = new Mx(g, base), { pp, mark, drop } = helpers(g, M, base, rec, shadows), p = rig.parts;
    M.save(); M.translate(0, ps.by || 0); M.rotate(ps.tilt || 0);
    const wing = (part, a, sy) => { M.save(); M.translate(-4, -22); M.rotate(a); M.scale(1.4); M.g.scale(1, sy); M.m[2] *= sy; M.m[3] *= sy; pp(part); M.restore(); };
    wing(p.wingB, (ps.wa || 0) - .25, (ps.ws == null ? 1 : ps.ws) * .85);
    M.save(); M.translate(-12, 6); M.rotate(ps.tail || 0); pp(p.tail); M.restore();
    M.save(); M.translate(-6, 6); M.rotate(-(ps.legB || 0)); pp(p.legB); M.restore();
    M.save(); M.translate(2, -20); M.rotate(-(ps.armB || 0)); pp(p.armB); M.restore();
    pp(p.torso);
    M.save(); M.translate(-2, 6); M.rotate(-(ps.leg || 0)); pp(p.leg); M.restore();
    M.save(); M.translate(10, -22); M.rotate(ps.head || 0); pp(p.head); mark('head', 6, -22); mark('eye', 11, -9);
    M.save(); M.translate(4, 1); M.rotate(ps.jaw || 0); pp(p.jaw); M.restore(); M.restore();
    M.save(); M.translate(6, -18); M.rotate(-(ps.arm || 0)); pp(p.arm); mark('hand', 2, 34); M.restore();
    wing(p.wing, ps.wa || 0, ps.ws == null ? 1 : ps.ws);
    M.restore(); drop(false);
  }
  const GGB = { wa: 0, ws: 1, by: 0, tilt: 0, arm: .3, armB: .2, leg: .2, legB: .1, head: 0, jaw: .1, tail: 0 };
  const GARGOYLE_ANIMS = {
    fly: { n: 14, loop: true, dur: .56, pose: u => { const s = Math.cos(u * TAU); return Object.assign({}, GGB, { wa: .1 + .42 * s, ws: s * 1.05 + (s < 0 ? -.05 : 0), by: 3.4 * s, arm: .35 + .12 * s, armB: .25 - .1 * s, tail: .12 * Math.sin(u * TAU), head: .04 * s, leg: .25 + .06 * s }); } },
    dive: { n: 3, pose: u => Object.assign({}, GGB, { wa: -1.0 - .1 * u, ws: .45, tilt: .5, arm: 1.5, armB: 1.3, leg: -.2, legB: -.3, head: -.3, jaw: .7, tail: -.3 }) },
    // ESTATUA: sentada en su cornisa, alas alzadas y recogidas a la espalda, la cabeza algo gacha (la gárgola menor duerme así)
    perch: { n: 1, pose: () => Object.assign({}, GGB, { wa: .55, ws: .5, by: 6, tilt: .08, arm: .4, armB: .3, leg: .5, legB: .35, head: .35, jaw: 0, tail: .6 }) },
    cast: { n: 14, dur: 1.0, rel: .55, pose: u => kf(GGB, [[0, {}], [.45, { arm: 2.7, armB: 2.5, wa: .6, ws: .9, tilt: -.2, head: -.3, jaw: .6, by: -4 }, eOut], [.58, { arm: .7, armB: .5, wa: -.3, ws: -.6, tilt: .25, head: .1, jaw: .8 }, snap], [1, {}]], u) },
    stun: { n: 10, loop: true, dur: .9, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, GGB, { wa: .5 + .1 * s, ws: .7, tilt: .15 * s, by: 4, head: .3 * s, jaw: .5, arm: .1, armB: .1 }); } },
    hurt: { n: 4, dur: .3, pose: u => kf(GGB, [[0, {}], [.3, { tilt: -.3, by: -5, head: -.4, jaw: .7, wa: .7, ws: -.5 }, snap], [1, {}]], u) },
    death: { n: 16, dur: 1.4, pose: u => kf(GGB, [[0, { tilt: -.3, head: -.4, jaw: .8, wa: .7 }], [.5, { tilt: .4, wa: 1.0, ws: -.3, arm: .1, head: .4, jaw: .6, by: 6 }, eIn], [1, { tilt: 1.2, wa: 1.2, ws: -.2, arm: 0, head: .6, jaw: .4, by: 14, leg: .8 }]], u) }
  };

  // =================================================================
  //  LA SERPIENTE DE LA CIÉNAGA — víbora gigante que se alza del lodo en ese: cuerpo continuo de escamas
  //  aquilladas pardo oliva con bandas oscuras en silla de montar, vientre de escudos pálidos, cabeza triangular
  //  de víbora (sienes anchas, ceja que deja el ojo en sombra, pupila de rendija, foseta y franja oscura tras el ojo),
  //  colmillos que se despliegan al abrir la boca, lengua bífida y un montículo de barro mojado.
  //  (2026-11-22: antes el cuerpo era una pila de discos —se leía como un collar de cuentas o una oruga— con pinchos
  //  de hueso, verde saturado, y una cabeza pequeña con ojo amarillo de neón: un juguete. La cría comparte el cuerpo.)
  // =================================================================
  const SCALE = { base: '#2a2a1c', hi: '#77704f', lo: '#060604', mottle: ['#3a2c18', .4, '#3a3a22'], grain: .6, grime: .5, pores: .4, rim: 'rgba(225,220,190,.28)', ol: 'rgba(5,5,3,.9)' };
  const scl = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, SCALE, { seed: s }, x || {}));
  const SE_W = 13;   // medio grosor del cuerpo (antes de escalar)
  function paintSerpent(k) {
    const S = {};
    // RODAJA del cuerpo: el tubo se dibuja con muchas rodajas solapadas a lo largo de la columna. La luz va de un
    // costado a otro (no hay brillo redondo por rodaja: eso hacía las cuentas) y los extremos se funden, sin costura.
    // x = a lo largo del cuerpo, −y = lomo, +y = vientre (mira hacia delante cuando la serpiente se alza)
    const slice = (seed, band) => part([-8, -SE_W - 2, 8, SE_W + 2], k, g => {
      const r = D.rng(seed), Wd = SE_W;
      g.save(); g.beginPath(); g.rect(-8, -Wd, 16, Wd * 2); g.clip();
      g.fillStyle = lin(g, 0, -Wd, 0, Wd, [[0, '#060604'], [.08, '#24221a'], [.22, '#6e684c'], [.34, '#3c3826'], [.56, '#1c1a12'], [.64, '#0a0906'], [.68, '#4e4632'], [.8, '#857a58'], [.93, '#40382a'], [1, '#080705']]);
      g.fillRect(-8, -Wd, 16, Wd * 2);
      // banda oscura en silla de montar, de borde irregular, con un filo algo más claro
      if (band) {
        const y1 = 2.6 + (r() - .5) * 1.4;
        g.fillStyle = 'rgba(16,11,6,.72)'; g.beginPath(); g.moveTo(-8, -Wd); g.lineTo(8, -Wd); g.lineTo(8, y1); g.lineTo(-8, y1 + (r() - .5)); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(150,136,96,.22)'; g.lineWidth = .5; g.beginPath(); g.moveTo(-8, y1 + .5); g.lineTo(8, y1 + .5); g.stroke();
      }
      // escamas aquilladas del lomo y los costados, en hileras al tresbolillo
      for (let y = -Wd + 1.4, row = 0; y < 3.6; y += 2.3, row++) for (let x = -7 + (row % 2) * 2.2; x < 8; x += 4.4) {
        const lit = y < -4;
        g.strokeStyle = 'rgba(4,4,2,.6)'; g.lineWidth = .42; g.beginPath(); g.moveTo(x - 1.9, y - .4); g.quadraticCurveTo(x, y + 1.6, x + 1.9, y - .4); g.stroke();
        g.strokeStyle = `rgba(190,180,140,${lit ? .26 : .12})`; g.lineWidth = .3; g.beginPath(); g.moveTo(x - 1.1, y - .6); g.lineTo(x + .9, y - .3); g.stroke();   // quilla
      }
      // escudo ventral: línea transversal con sombra y filo de luz
      g.strokeStyle = 'rgba(10,8,4,.7)'; g.lineWidth = .55; g.beginPath(); g.moveTo(-2.6, 4.6); g.quadraticCurveTo(-3.4, 9, -2.6, Wd); g.stroke();
      g.strokeStyle = 'rgba(220,206,160,.3)'; g.lineWidth = .35; g.beginPath(); g.moveTo(-1.9, 4.8); g.quadraticCurveTo(-2.7, 9, -1.9, Wd); g.stroke();
      stain(g, '#1a140a', .35, seed + 3, 30, [-8, -Wd, 8, Wd]);
      // filo de los costados, sin línea de tinta
      g.fillStyle = lin(g, 0, -Wd, 0, -Wd + 2, [[0, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(-8, -Wd, 16, 2);
      g.fillStyle = lin(g, 0, Wd - 2, 0, Wd, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.6)']]); g.fillRect(-8, Wd - 2, 16, 2);
      g.restore();
      // extremos fundidos a lo largo del cuerpo
      g.save(); g.globalCompositeOperation = 'destination-in';
      g.fillStyle = lin(g, -8, 0, 8, 0, [[0, 'rgba(0,0,0,0)'], [.3, 'rgba(0,0,0,1)'], [.7, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(-9, -Wd - 3, 18, Wd * 2 + 6);
      g.restore();
    });
    S.seg = slice(1401, false); S.seg2 = slice(1403, false); S.segB = slice(1405, true); S.segB2 = slice(1407, true);
    // cabeza de víbora: sienes anchas, hocico romo, escudos grandes arriba y escamas labiales pálidas
    S.head = part([-10, -20, 46, 8], k, g => {
      const path = P('M -8 3 C -10 -4 -7 -10 -1 -12.6 C 6 -15.6 14 -15 20 -13.4 C 26 -12 32 -10.6 37 -9 C 41 -7.6 43.4 -5 43.2 -2.4 C 43 -.2 41.6 1.8 39.6 2.2 L 30 2.6 C 20 2.8 10 3.2 4 4.8 C 0 5.8 -5 5.4 -8 3 Z');
      scl(g, path, [-10, -16, 43.4, 5.8], 1411, {
        center: [14, -14], r: 40, paint: gg => {
          blot(gg, 4, -2, 12, 7, .45);                                             // sien abultada en sombra
          blot(gg, 16, -12.4, 14, 2.4, .26, '220,212,180');                        // luz de luna sobre el lomo de la cabeza
          // franja oscura que va del ojo al ángulo de la mandíbula (típica de víbora)
          gg.fillStyle = 'rgba(10,8,4,.6)'; gg.fill(P('M 27 -8 C 22 -6 14 -4 6 -1 C 2 .6 -2 2 -5 3 C -2 4.6 2 4 6 2.4 C 14 .4 22 -2 28 -5 Z'));
          // escudos de la cabeza (grandes y planos arriba) y escamas pequeñas de la mejilla
          [[2, -12], [9, -14], [16, -14.2], [23, -13]].forEach(([x, y]) => groove(gg, `M ${x} ${y} C ${x + 1} ${y + 2} ${x + 1} ${y + 3.6} ${x} ${y + 4.6}`, .4, .45));
          groove(gg, 'M -1 -10 C 8 -12 18 -12.4 30 -10.4', .4, .3);
          for (let y = -7, row = 0; y < 2; y += 2.1, row++) for (let x = -5 + row % 2; x < 24 - row * 2; x += 2.6) { gg.strokeStyle = 'rgba(4,4,2,.45)'; gg.lineWidth = .32; gg.beginPath(); gg.arc(x, y, 1.2, .3, Math.PI - .3); gg.stroke(); }
          // escamas labiales del labio superior, pálidas
          for (let x = 12; x < 41; x += 3.1) { const y = lerp(3.1, 2.1, (x - 12) / 29); gg.fillStyle = 'rgba(150,136,100,.45)'; gg.fillRect(x, y - 2.2, 2.7, 2.2); groove(gg, `M ${x + 2.8} ${y - 2.2} L ${x + 2.8} ${y}`, .3, .5); }
          gg.fillStyle = '#050403'; gg.beginPath(); gg.ellipse(36.4, -4.2, 1.1, .8, -.3, 0, TAU); gg.fill();   // foseta
          gg.beginPath(); gg.ellipse(41.4, -5.6, .9, .6, -.4, 0, TAU); gg.fill();                              // narina
          // ojo ámbar apagado con pupila de rendija, hundido bajo la ceja
          gg.fillStyle = '#0a0804'; gg.beginPath(); gg.ellipse(28.4, -7.6, 3.2, 2.7, 0, 0, TAU); gg.fill();
          gg.fillStyle = lin(gg, 0, -10, 0, -5.4, [[0, '#3a2c0c'], [.55, '#86681e'], [1, '#4a380c']]); gg.beginPath(); gg.ellipse(28.4, -7.4, 2.5, 2.1, 0, 0, TAU); gg.fill();
          gg.fillStyle = 'rgba(2,2,1,.85)'; gg.beginPath(); gg.ellipse(28.9, -7.4, .22, 1.7, 0, 0, TAU); gg.fill();
          blot(gg, 28.2, -9, 3.4, 1.8, .75);                                        // sombra de la ceja sobre el ojo
          gg.fillStyle = 'rgba(255,240,200,.75)'; gg.beginPath(); gg.arc(27.4, -6.6, .32, 0, TAU); gg.fill();  // brillo húmedo
        }
      });
      // escama supraocular: la ceja de la víbora, saliente
      scl(g, 'M 22 -12 C 25 -14 30 -13.6 33.4 -11 C 31.6 -10.2 29.4 -9.8 27 -9.8 C 25 -10 23.4 -10.8 22 -12 Z', [22, -14, 33.4, -9.8], 1412, { base: '#3a3828', hi: '#8a8462' });
      glow(g, () => ellipseGlow(g, 28.4, -7, 2, 1.4, 0, 'rgba(230,170,40,.45)', .3));
    });
    // mandíbula: escamas labiales pálidas, garganta clara y dientes pequeños curvados hacia atrás
    S.jaw = part([-4, -4, 42, 10], k, g => {
      scl(g, 'M 0 0 C 10 .6 24 .4 38 .4 C 39.4 1.4 38.6 3 36 3.6 C 26 5.4 14 6.4 4 7 C 1 7 -1.4 5 -1.4 3 C -1.4 1.6 -1 .6 0 0 Z', [-1.4, 0, 39.4, 7], 1413, {
        base: '#3a3628', hi: '#8a8262', center: [18, 1], paint: gg => {
          gg.fillStyle = 'rgba(160,148,110,.4)'; gg.fill(P('M 2 4.6 C 12 4.4 24 3.8 36 3.2 L 34 4.2 C 24 5.4 14 6.2 4 6.8 Z'));   // garganta
          for (let x = 4; x < 37; x += 3.2) groove(gg, `M ${x} .4 L ${x - .3} 2.6`, .28, .45);
        }
      });
      g.fillStyle = '#d8ceb0'; for (let x = 10; x < 36; x += 3.4) { g.beginPath(); g.moveTo(x, .6); g.quadraticCurveTo(x + .1, -1, x - .8, -1.6); g.lineTo(x + .9, .6); g.fill(); }
    });
    // interior de la boca (cuña que tapa el hueco entre cabeza y mandíbula al abrirla)
    S.maw = part([-1, -10, 40, 1], k, g => {
      // sector con el frente en arco centrado en la bisagra: las copias giradas comparten el mismo arco (sin dientes)
      const d = new Path2D(); d.moveTo(0, 0); d.lineTo(37, 0); d.arc(0, 0, 37, 0, -.26, true); d.closePath();
      // (color solo a lo largo: las copias giradas se funden sin dibujar un abanico)
      g.fillStyle = lin(g, 0, 0, 38, 0, [[0, '#0e0406'], [.5, '#2a1014'], [1, '#3e1c20']]); g.fill(d);
    });
    // colmillo de víbora: plegado hacia atrás en reposo, se yergue al abrir la boca
    S.fangS = part([-11, -2, 1, 2], k, g => {
      g.fillStyle = lin(g, 0, 0, -10, 0, [[0, '#8a8068'], [.4, '#e8dfc6'], [1, '#c8bc9a']]);
      g.beginPath(); g.moveTo(0, -1.1); g.quadraticCurveTo(-5, -1.2, -10, .6); g.quadraticCurveTo(-5, .2, 0, 1.1); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(30,24,14,.6)'; g.lineWidth = .25; g.stroke();
    });
    // lengua bífida
    S.tongue = part([-1, -3, 18, 3], k, g => {
      g.strokeStyle = '#3a1216'; g.lineCap = 'round'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(6, -.6, 11, 0); g.stroke();
      g.lineWidth = .6; g.beginPath(); g.moveTo(10.6, 0); g.quadraticCurveTo(13.6, -.4, 16.6, -2); g.moveTo(10.6, 0); g.quadraticCurveTo(13.6, .8, 16.6, 1.8); g.stroke();
      g.strokeStyle = 'rgba(200,120,120,.35)'; g.lineWidth = .3; g.beginPath(); g.moveTo(1, -.3); g.quadraticCurveTo(6, -.9, 10, -.3); g.stroke();
    });
    // montículo de barro mojado: cieno pardo negruzco con brillos húmedos, ondas y algo de broza flotando
    S.mud = part([-40, -10, 40, 9], k, g => {
      const path = P('M -38 4 C -34 0 -26 -1 -18 -2 C -14 -6 -8 -8.6 0 -8.6 C 8 -8.6 14 -6 18 -2 C 26 -1 34 0 38 4 C 30 7.4 14 8.4 0 8.2 C -14 8.4 -30 7.4 -38 4 Z');
      organic(g, path, [-38, -8.6, 38, 8.4], { base: '#1c1810', hi: '#4a4230', lo: '#040302', seed: 1421, grain: .7, pores: .5, grime: .6, center: [0, -7], r: 30, rim: 'rgba(200,196,170,.3)', ol: 'rgba(4,3,2,.8)', paint: gg => {
        const r = D.rng(1422);
        for (let i = 0; i < 14; i++) { const x = -34 + r() * 68, y = 1 + r() * 5; gg.strokeStyle = `rgba(190,186,160,${.12 + r() * .16})`; gg.lineWidth = .35; gg.beginPath(); gg.ellipse(x, y, 2 + r() * 4, .5 + r() * .5, 0, Math.PI * 1.1, Math.PI * 1.9); gg.stroke(); }
        for (let i = 0; i < 10; i++) { const x = -14 + r() * 28, y = -7 + r() * 6; blot(gg, x, y, 1.6 + r() * 2, .6 + r() * .6, .22, '200,196,170'); }   // barro brillante al escurrir
        for (let i = 0; i < 6; i++) { const x = -32 + r() * 64, y = 2 + r() * 4; gg.strokeStyle = 'rgba(60,52,30,.7)'; gg.lineWidth = .4; gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x + 2 + r() * 3, y + (r() - .5)); gg.stroke(); }   // broza
      } });
    });
    return S;
  }
  // columna: curva de Bézier cúbica en ese desde el lodo (0,0) hasta la cabeza
  function serpSpine(ps) {
    const rise = ps.rise, H = 150 - (ps.lunge > 0 ? ps.lunge * 40 : ps.lunge * 10), sw = ps.sway || 0, lg = ps.lunge || 0;
    const P0 = [0, 8], P1 = [-46 + sw * 18 - lg * 10, -rise * H * .32], P2 = [40 - sw * 12 + lg * 24, -rise * H * .64], P3 = [16 + lg * 76 + sw * 10, -rise * H];
    return t => {
      const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      return [a * P0[0] + b * P1[0] + c * P2[0] + d * P3[0], a * P0[1] + b * P1[1] + c * P2[1] + d * P3[1],
        3 * u * u * (P1[0] - P0[0]) + 6 * u * t * (P2[0] - P1[0]) + 3 * t * t * (P3[0] - P2[0]), 3 * u * u * (P1[1] - P0[1]) + 6 * u * t * (P2[1] - P1[1]) + 3 * t * t * (P3[1] - P2[1])];
    };
  }
  function composeSerpent(g, rig, ps, base, rec, shadows) {
    const M = new Mx(g, base), { pp, mark, drop } = helpers(g, M, base, rec, shadows), p = rig.parts, sp = serpSpine(ps), N = 40;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1) * .96, [x, y, tx, ty] = sp(t); if (y > 6) continue;
      const s = lerp(1.6, .74, Math.pow(t, .8));
      const pt = i % 6 < 2 ? (i % 12 < 6 ? p.segB : p.segB2) : (i % 2 ? p.seg2 : p.seg);   // bandas cada pocas rodajas
      M.save(); M.translate(x, y); M.rotate(Math.atan2(ty, tx)); M.scale(s); pp(pt, false); M.restore();   // sin sombra propia: haría costuras
    }
    const [hx, hy, tx, ty] = sp(1), ang = clamp(Math.atan2(ty, tx) * .35, -.7, .6) + (ps.head || 0), jaw = ps.jaw || 0;
    M.save(); M.translate(hx, hy); M.rotate(ang);
    M.save(); M.translate(-2, 2);
    for (let i = 1; i <= 4; i++) { M.save(); M.rotate(jaw * i / 4); pp(p.maw, false); M.restore(); }
    if (ps.tongue > .05) { M.save(); M.translate(38, -1); M.rotate(jaw * .5 + .05); M.m[0] *= ps.tongue; M.m[1] *= ps.tongue; M.g.scale(ps.tongue, 1); pp(p.tongue, false); M.restore(); }
    M.save(); M.rotate(jaw); pp(p.jaw); M.restore();
    M.restore();
    M.save(); M.translate(35, -.6); M.rotate(-clamp(jaw * 1.7, 0, 1.45)); pp(p.fangS, false); M.restore();
    pp(p.head); mark('head', 14, -18); mark('eye', 28, -7.4); mark('mouth', 40, 0);
    M.restore();
    M.save(); M.translate(0, 4); pp(p.mud); M.restore();
    drop(false);
  }
  const SEB = { rise: 1, sway: 0, lunge: 0, jaw: .02, head: 0, tongue: 0 };
  const SERPENT_ANIMS = {
    idle: { n: 20, loop: true, dur: 1.8, pose: u => { const s = Math.sin(u * TAU), f = Math.sin((u - .55) * TAU * 2.5); return Object.assign({}, SEB, { sway: .7 * s, head: .06 * Math.cos(u * TAU), jaw: 0, tongue: u > .55 && u < .95 ? Math.max(0, f) : 0 }); } },
    attack: { n: 16, dur: 1.0, wind: .48, strike: .14, pose: u => kf(SEB, [[0, {}], [.4, { lunge: -.45, jaw: .9, head: -.35, sway: -.4 }, eOut], [.5, { lunge: 1, jaw: .15, head: .2 }, snap], [.74, { lunge: .9, jaw: .2, head: .15 }], [1, {}]], u) },
    cast: { n: 14, dur: 1.0, rel: .55, pose: u => kf(SEB, [[0, {}], [.45, { lunge: -.35, jaw: 1, head: -.55, sway: -.3 }, eOut], [.58, { lunge: .3, jaw: .9, head: .1 }, snap], [1, {}]], u) },
    rise: { n: 12, loop: true, dur: .9, pose: u => Object.assign({}, SEB, { sway: .5 * Math.sin(u * TAU), jaw: .6, head: -.2 }) },   // (las crías emergen del lodo)
    burrow: { n: 12, dur: .6, pose: u => kf(SEB, [[0, {}], [1, { rise: .02, sway: .3, jaw: 0, head: .4 }]], u, eIn) },
    stun: { n: 10, loop: true, dur: .9, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, SEB, { rise: .75, sway: s * .5, head: .5 + .2 * s, jaw: .5 }); } },
    hurt: { n: 4, dur: .3, pose: u => kf(SEB, [[0, {}], [.3, { lunge: -.3, head: -.4, jaw: .8 }, snap], [1, {}]], u) },
    death: { n: 18, dur: 1.6, pose: u => kf(SEB, [[0, { lunge: -.3, head: -.5, jaw: 1 }], [.5, { rise: .7, head: .6, jaw: .6, sway: .6 }, eIn], [1, { rise: .12, head: .9, jaw: .3, sway: .9 }, eIn]], u) }
  };

  // =================================================================
  //  EL COLOSO DE LA FORJA — roca volcánica y hierro con grietas de lava
  //  (cuerpo humanoide del Verdugo, pero sin capucha ni cuchilla: puños de piedra)
  // =================================================================
  const BD = C.BD;
  // (2026-11-21) Antes: todas las piezas eran píldoras redondeadas de roca negra iguales con grietas de lava en
  // zigzag amarillo limpio (vectorial, casi neón): un muñeco de carbón. Ahora: placas de basalto talladas en facetas
  // (cara de arriba con luz, de abajo en sombra) y el magma asomando ENTRE las placas, vivo junto al pecho y apagado
  // en los extremos; horno con rejilla de hierro en el pecho, máscara de hierro remachada y bandas de hierro.
  const LAVA = { base: '#2a2624', hi: '#6a605a', lo: '#080605', mottle: ['#1a1210', .4], grain: .7, grime: .55, pores: .5, cracks: 2, rim: 'rgba(255,190,140,.22)', ol: 'rgba(4,2,1,.92)', lw: .45 };
  // silueta rellena de magma y cubierta de placas de piedra irregulares con juntas (retícula deformada)
  function plated(g, d, box, seed, o) {
    o = o || {}; const path = typeof d === 'string' ? P(d) : d, r = D.rng(seed), cell = o.cell || 8, gap = o.gap || .75, hot = o.hot == null ? .4 : o.hot;
    const [hx, hy, hr] = o.heat || [lerp(box[0], box[2], .5), lerp(box[1], box[3], .5), Math.max(box[2] - box[0], box[3] - box[1]) * .7];
    g.save(); g.clip(path);
    g.fillStyle = '#160502'; g.fillRect(box[0] - 1, box[1] - 1, box[2] - box[0] + 2, box[3] - box[1] + 2);
    const mg = g.createRadialGradient(hx, hy, 0, hx, hy, hr); mg.addColorStop(0, `rgba(255,160,50,${hot})`); mg.addColorStop(.45, `rgba(210,60,12,${hot * .75})`); mg.addColorStop(1, 'rgba(150,34,8,.6)');
    g.fillStyle = mg; g.fillRect(box[0] - 1, box[1] - 1, box[2] - box[0] + 2, box[3] - box[1] + 2);
    // retícula deformada y GIRADA (cada pieza con su ángulo: alineada salían franjas horizontales, como estratos)
    const ccx = (box[0] + box[2]) / 2, ccy = (box[1] + box[3]) / 2, ext = Math.hypot(box[2] - box[0], box[3] - box[1]) + cell * 2;
    const ang = .35 + r() * .5, ca = Math.cos(ang), sa = Math.sin(ang);
    const nx = Math.ceil(ext / cell) + 1, ny = nx, cw = ext / (nx - 1), chh = cw, V = [];
    for (let j = 0; j < ny; j++) { V.push([]); for (let i = 0; i < nx; i++) { const lx = -ext / 2 + i * cw + (r() - .5) * cw * .75, ly = -ext / 2 + j * chh + (r() - .5) * chh * .75; V[j].push([ccx + lx * ca - ly * sa, ccy + lx * sa + ly * ca]); } }
    // (2026-11-24) losas IRREGULARES: algunas piezas vecinas se funden en una losa mayor (de seis lados) y cada junta
    // tiene su propio ancho; con la retícula sola, el Coloso parecía acolchado en rombos regulares
    const used = new Set();
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      if (used.has(j * nx + i)) continue;
      let q = [V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]];
      if (i < nx - 2 && r() < .3) { q = [V[j][i], V[j][i + 1], V[j][i + 2], V[j + 1][i + 2], V[j + 1][i + 1], V[j + 1][i]]; used.add(j * nx + i + 1); }   // dos de ancho
      else if (j < ny - 2 && r() < .2) { q = [V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 2][i + 1], V[j + 2][i], V[j + 1][i]]; used.add((j + 1) * nx + i); }   // dos de alto
      if (r() < .3) { const k2 = r() < .5 ? 1 : 3; q = q.map((v, n) => n === k2 ? [v[0] + (r() - .5) * cw * .3, v[1] + (r() - .5) * chh * .3] : v); }
      const cx = q.reduce((a, v) => a + v[0], 0) / q.length, cy = q.reduce((a, v) => a + v[1], 0) / q.length, gp = gap * (.55 + r() * .9);
      if (cx < box[0] - cell || cx > box[2] + cell || cy < box[1] - cell || cy > box[3] + cell) continue;   // fuera de la pieza
      const sh = q.map(v => { const dx = v[0] - cx, dy = v[1] - cy, L = Math.hypot(dx, dy) || 1, f = Math.max(.2, 1 - gp / L); return [cx + dx * f, cy + dy * f]; });
      // bordes desconchados: un punto intermedio en cada lado, metido hacia dentro
      const poly = []; sh.forEach((v, n) => { const w = sh[(n + 1) % sh.length]; poly.push(v); const t = .3 + r() * .4, mx = lerp(v[0], w[0], t), my = lerp(v[1], w[1], t); poly.push([mx + (cx - mx) * r() * .12, my + (cy - my) * r() * .12]); });
      const pd = 'M ' + poly.map(v => v[0].toFixed(2) + ' ' + v[1].toFixed(2)).join(' L ') + ' Z';
      const xs = poly.map(v => v[0]), ys = poly.map(v => v[1]), bx = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      const tone = r(), base = tone < .33 ? '#2a2624' : tone < .66 ? '#322c28' : '#221e1c';
      organic(g, P(pd), bx, Object.assign({}, LAVA, { base, seed: seed * 7 + i * 31 + j, center: [lerp(bx[0], bx[2], .35), lerp(bx[1], bx[3], .2)], r: Math.max(bx[2] - bx[0], bx[3] - bx[1]) * 1.1 }));
      // bisel: cantos de arriba con luz, de abajo en sombra; el magma calienta los cantos cercanos al núcleo
      const heat = clamp(1 - Math.hypot(cx - hx, cy - hy) / hr, 0, 1) * hot;
      g.lineCap = 'round';
      for (let n = 0; n < poly.length; n++) {
        const a = poly[n], b = poly[(n + 1) % poly.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        let nxv = b[1] - a[1], nyv = -(b[0] - a[0]); const L = Math.hypot(nxv, nyv) || 1; nxv /= L; nyv /= L; if ((mx - cx) * nxv + (my - cy) * nyv < 0) { nxv = -nxv; nyv = -nyv; }
        const ix = -nxv * .35, iy = -nyv * .35;
        if (nyv < -.35) { g.strokeStyle = 'rgba(255,232,200,.32)'; g.lineWidth = .45; }
        else if (nyv > .35) { g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = .6; }
        else continue;
        g.beginPath(); g.moveTo(a[0] + ix, a[1] + iy); g.lineTo(b[0] + ix, b[1] + iy); g.stroke();
        if (heat > .08) { g.strokeStyle = `rgba(255,110,30,${heat * .5})`; g.lineWidth = .35; g.beginPath(); g.moveTo(a[0] - ix * .3, a[1] - iy * .3); g.lineTo(b[0] - ix * .3, b[1] - iy * .3); g.stroke(); }
      }
    }
    if (o.paint) o.paint(g);
    g.restore();
    D.outline(g, path, .7, 'rgba(4,2,1,.9)');
  }
  const band = (g, d, box, seed, rv) => metal(g, P(d), box, { kind: 'iron', seed, scr: 4, rust: .5, rivets: rv || [] });
  function paintGolem(k) {
    const S = {};
    S.torso = part([-28, -74, 33, 15], k, g => {
      plated(g, 'M -18 10 L -24 -4 L -26 -22 L -24 -40 L -20 -54 L -12 -64 L -2 -69 L 10 -70 L 20 -64 L 27 -54 L 30 -40 L 29 -24 L 26 -10 L 20 4 L 14 10 L 0 12 Z', [-26, -70, 30, 12], 1501, { cell: 17, gap: 1.1, hot: 1, heat: [18, -50, 36] });
      // horno del pecho: marco de hierro remachado, fuego detrás de los barrotes y hollín que sube
      // (arriba y delante del pecho, donde el brazo no lo tapa)
      g.save(); g.translate(16, -48); g.scale(.7, .7); g.translate(-6, 42);
      blot(g, 6, -58, 8, 10, .55, '10,6,4');
      const fr = P('M -4 -52 L 16 -52 L 17 -32 L -5 -32 Z'), hole = P('M -1 -49 L 13.4 -49 L 14 -35 L -2 -35 Z');
      metal(g, fr, [-5, -52, 17, -32], { kind: 'iron', seed: 1503, scr: 4, rust: .6, rivets: [[-3, -50.6, .8], [15, -50.6, .8], [-3.6, -33.6, .8], [15.6, -33.6, .8]] });
      g.save(); g.clip(hole); const fg = g.createRadialGradient(6, -40, 0, 6, -40, 10); fg.addColorStop(0, '#ffe2a0'); fg.addColorStop(.35, '#ff8a28'); fg.addColorStop(.8, '#a02808'); fg.addColorStop(1, '#3a0a02'); g.fillStyle = fg; g.fillRect(-3, -50, 18, 16);
      g.fillStyle = 'rgba(40,8,2,.5)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(-1 + i * 1.8, -37 + Math.sin(i * 2.3) * 1.4, 1.4, .9, 0, 0, TAU); g.fill(); }   // brasas
      g.restore();
      for (let x = 1; x < 13; x += 3) { metal(g, P(`M ${x} -49.4 L ${x + 1.3} -49.4 L ${x + 1.4} -34.6 L ${x - .1} -34.6 Z`), [x - .1, -49.4, x + 1.4, -34.6], { kind: 'iron', seed: 1504 + x, scr: 0, env: false }); }
      glow(g, () => { ellipseGlow(g, 6, -41, 10, 9, 0, 'rgba(255,120,30,.28)', .8); });
      g.restore();
      band(g, 'M -21 -10 L 26.6 -10 L 26 -2 L -20 -2 Z', [-21, -10, 26.6, -2], 1502, [[-14, -6, 1.1], [0, -6, 1.1], [14, -6, 1.1]]);
    });
    S.head = part([-15, -35, 23, 7], k, g => {
      plated(g, 'M -10 4 L -12 -8 L -9 -22 L -2 -30 L 8 -32 L 16 -27 L 19 -16 L 18 -4 L 12 3 Z', [-12, -32, 19, 4], 1511, { cell: 11, gap: .9, hot: .35, heat: [2, -8, 16] });
      // máscara de hierro remachada fundida a la piedra, con una ranura incandescente por visor
      metal(g, P('M 3 -25 L 19.6 -22.6 L 20.4 -7 L 14 -5.4 L 6 -8 L 2.6 -16 Z'), [2.6, -25, 20.4, -5.4], { kind: 'iron', seed: 1512, scr: 5, rust: .55, rivets: [[5, -22.6, .7], [18.4, -21, .7], [18.6, -8.6, .7], [7.6, -9.6, .7]] });
      g.fillStyle = '#0a0302'; g.fill(P('M 7.4 -17.6 L 20 -16.8 L 20 -13.8 L 7.4 -14.6 Z'));
      groove(g, 'M 6 -11.4 L 19.6 -10.4', .35, .5);
      glow(g, () => { ellipseGlow(g, 14, -15.8, 5.6, 1.4, 0, 'rgba(255,110,20,.85)', 1); glowDot(g, 15, -15.8, .9, 'rgba(255,236,170,1)', 1); });
    });
    S.pauldron = part([-22, -22, 24, 17], k, g => {
      plated(g, 'M -18 10 L -20 0 L -16 -10 L -8 -17 L 4 -19 L 14 -16 L 20 -8 L 21 2 L 20 10 L 8 7 L -6 7 Z', [-20, -19, 21, 10], 1521, { cell: 14, gap: 1, hot: .45, heat: [0, 6, 18] });
      band(g, 'M -18.6 5.6 L 20.4 5.6 L 20 10 L -18 10 Z', [-18.6, 5.6, 20.4, 10], 1522, [[-12, 7.8, .8], [0, 7.8, .8], [12, 7.8, .8]]);
    });
    S.armU = part([-13, -5, 13, 37], k, g => plated(g, 'M -9 0 L -11 10 L -10 20 L -8 30 L -4 34 L 4 34 L 8 30 L 10 20 L 11 10 L 9 0 L 4 -3 L -4 -3 Z', [-11, -3, 11, 34], 1531, { cell: 12, gap: 1, hot: .45, heat: [0, 4, 22] }));
    S.armL = part([-15, -5, 15, 47], k, g => {
      plated(g, 'M -7 0 L -8 8 L -7.4 16 L -7 22 L 7 22 L 8 16 L 8.6 8 L 7.6 0 L 4 -3 L -4 -3 Z', [-8, -3, 8.6, 22], 1541, { cell: 11, gap: .9, hot: .25, heat: [0, 0, 20] });
      band(g, 'M -8 6 L 8.6 6 L 8.4 12 L -7.6 12 Z', [-8, 6, 8.6, 12], 1542, [[-4, 9, .8], [0, 9, .8], [4, 9, .8]]);
      // puño de bloques: nudillos marcados
      plated(g, 'M -11 21 L -13 27 L -12.6 36 L -10 42 L -4 45.6 L 5 45.6 L 10 42 L 12.6 36 L 13 27 L 11 21 Z', [-13, 21, 13, 45.6], 1543, { cell: 10, gap: .9, hot: .2, heat: [0, 26, 18], paint: gg => { [-7, -2.4, 2.4, 7].forEach(x => blot(gg, x, 30, 1.8, 1.2, .25, '255,240,220')); } });
    });
    S.thigh = part([-14, -4, 14, 43], k, g => {
      plated(g, 'M -11 -2 L -12 8 L -11 20 L -10 30 L -8.6 40 L 9 40 L 10.6 30 L 12 18 L 12 6 L 11 -2 Z', [-12, -2, 12, 40], 1551, { cell: 13, gap: 1, hot: .5, heat: [0, -2, 24] });
      band(g, 'M -10.4 28 L 11 28 L 10.6 33 L -10 33 Z', [-10.4, 28, 11, 33], 1552, [[-6, 30.5, .8], [5, 30.5, .8]]);
    });
    S.shin = part([-11, -3, 11, 42], k, g => {
      plated(g, 'M -8.6 0 L -9.6 10 L -9.2 22 L -8.2 32 L -8.6 40 L 8.2 40 L 8.2 32 L 9.2 22 L 9.8 10 L 8.8 0 Z', [-9.6, 0, 9.8, 40], 1561, { cell: 12, gap: 1, hot: .2, heat: [0, 0, 22] });
      band(g, 'M -9.4 4 L 9.6 4 L 9.4 9 L -9.2 9 Z', [-9.4, 4, 9.6, 9], 1562, [[-5, 6.5, .7], [5, 6.5, .7]]);
    });
    S.foot = part([-12, -5, 24, 9], k, g => plated(g, 'M -9 -2 L -11 2 L -11 6 L -9 8 L 19 8 L 22 7 L 22.6 3 L 16 1 L 7 -.6 L 2 -3 L -4 -3.4 Z', [-11, -3.4, 22.6, 8], 1571, { cell: 10, gap: .9, hot: .12 }));
    return S;
  }
  const golemRig = p => { backs(p, .5); return { name: 'golem', dims: BD, parts: p }; };

  // =================================================================
  //  LA CONDESA SANGRIENTA — aristócrata vampírica: cuello de encaje alzado tras la cabeza, moño alto con una tiara
  //  fina de plata ennegrecida, corsé de encaje negro con ballenas, mangas largas de encaje en punta, vestido color
  //  vino con cola y alas de murciélago oscuras.
  //  (2026-11-21: antes tenía proporciones de muñeca —cabeza grande, redonda y blanca—, corona dorada de juguete,
  //  corpiño con franjas doradas como un cascanueces, manga abullonada y brazo blanco desnudo, y falda en cono)
  // =================================================================
  const CSKIN = { base: '#7e7074', hi: '#b2a2a2', lo: '#2a1e24', grain: .25, pores: 0, rim: 'rgba(255,236,236,.2)' };
  const CLACE = { base: '#140608', hi: '#4a1a22', lo: '#020001' };
  // encaje: retícula fina de rombos y pequeños huecos (solo dentro de lo ya pintado)
  function lace(g, box, a, seed) {
    const r = D.rng(seed); g.save(); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = `rgba(130,90,100,${a})`; g.lineWidth = .18;
    for (let x = box[0] - 40; x < box[2]; x += 1.8) { g.beginPath(); g.moveTo(x, box[1]); g.lineTo(x + (box[3] - box[1]), box[3]); g.stroke(); g.beginPath(); g.moveTo(x + (box[3] - box[1]), box[1]); g.lineTo(x, box[3]); g.stroke(); }
    g.fillStyle = `rgba(150,110,120,${a * .8})`; for (let i = 0; i < (box[2] - box[0]) * (box[3] - box[1]) / 6; i++) { g.beginPath(); g.arc(lerp(box[0], box[2], r()), lerp(box[1], box[3], r()), .22, 0, TAU); g.fill(); }
    g.restore();
  }
  function paintCountess(k) {
    const S = {};
    S.robe = part([-42, -52, 24, 66], k, g => {
      // cuello de encaje alzado (gola en abanico) que se abre detrás de la cabeza: marca la silueta
      const ruff = P('M -1 -21 C -8 -24 -15 -33 -18 -46 C -15.6 -48 -12.6 -48.4 -10 -47 C -8.6 -40 -5 -31 1.6 -24.6 Z');
      g.fillStyle = 'rgba(10,5,8,.9)'; g.fill(ruff);
      g.save(); g.clip(ruff); g.strokeStyle = 'rgba(150,110,124,.2)'; g.lineWidth = .25;
      for (let i = 0; i <= 8; i++) { const t = i / 8; g.beginPath(); g.moveTo(0, -22); g.lineTo(lerp(-18, -10, t), lerp(-46, -47, t)); g.stroke(); }
      lace(g, [-19, -49, 2, -21], .2, 1640); g.restore();
      g.strokeStyle = 'rgba(160,120,130,.26)'; g.lineWidth = .3; g.beginPath();
      for (let i = 0; i < 6; i++) { const x0 = lerp(-18, -10, i / 6), x1 = lerp(-18, -10, (i + 1) / 6), y0 = lerp(-46, -47, i / 6), y1 = lerp(-46, -47, (i + 1) / 6); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 1.2, x1, y1); }   // borde festoneado
      g.stroke();
      // vestido color vino con cola larga que se arrastra hacia atrás
      const gown = P('M -7 -22 C -9 -14 -9 -6 -7 2 C -12 14 -18 30 -26 46 C -30 52 -35 57 -39 60' + ragged(-39, 60, 12, 58, 18, 2.2, 1602) + ' C 13 44 12 24 8 4 C 10 -4 10 -14 7 -22 Z');
      cloth(g, gown, [-39, -22, 13, 62], { base: '#3a0a12', hi: '#7a2430', lo: '#080103', seed: 1601, folds: ['M -4 8 C -10 24 -18 40 -30 56', 'M 0 8 C -2 26 -6 42 -14 58', 'M 5 10 C 6 26 6 42 4 57', 'M -6 6 C -14 22 -24 40 -36 58'], fw: 2.2, fdark: .65, fhi: 'rgba(255,170,170,.08)', rim: 'rgba(255,190,190,.16)', dirt: .3, axis: [10, -22, -30, 60],
        paint: gg => {
          // abertura delantera de la falda: enagua negra
          gg.fillStyle = 'rgba(6,1,3,.75)'; gg.fill(P('M 2 6 C 4 20 6 38 8 57.6 L 12 57.4 C 12 40 10.4 22 8 6 Z'));
          // corsé de encaje negro con ballenas, en punta bajo la cintura
          const cor = P('M -7 -21 C -3 -19 3 -19 7 -21 L 8.4 2 C 5 4 3 6 .6 9 C -2 6 -4.6 4 -7.4 2 Z');
          gg.fillStyle = 'rgba(8,2,4,.9)'; gg.fill(cor);
          gg.save(); gg.clip(cor); lace(gg, [-8, -21, 9, 9], .28, 1603);
          gg.strokeStyle = 'rgba(100,26,36,.55)'; gg.lineWidth = .35; [-4.6, -1.8, 1.2, 4.2].forEach(x => { gg.beginPath(); gg.moveTo(x, -19.6); gg.quadraticCurveTo(x * .7, -6, x * .25 + .6, 6); gg.stroke(); });
          const cl = gg.createLinearGradient(-7, 0, 8, 0); cl.addColorStop(0, 'rgba(0,0,0,.5)'); cl.addColorStop(.6, 'rgba(0,0,0,0)'); cl.addColorStop(1, 'rgba(255,200,200,.06)'); gg.fillStyle = cl; gg.fillRect(-8, -22, 17, 32);
          gg.restore();
          gg.strokeStyle = 'rgba(150,120,90,.3)'; gg.lineWidth = .35; gg.stroke(P('M -37 58.6 C -20 59 -4 59.4 11 57'));   // bordado apagado en el bajo
          blot(gg, -14, 52, 22, 8, .45, '8,1,3');   // el bajo y la cola, en sombra
        } });
    });
    S.head = part([-16, -40, 20, 10], k, g => {
      // cuello largo
      organic(g, P('M 1.6 6 C 1.8 1 2.4 -2.6 3.4 -6 L 8.8 -5 C 8.2 -1.6 8 2 8.6 6 Z'), [1.6, -6, 8.8, 6], Object.assign({}, CSKIN, { seed: 1610, center: [7, -3], paint: gg => blot(gg, 4, -2, 3, 6, .45, '30,10,20') }));
      // cabeza algo más pequeña y alzada sobre el cuello (proporciones de mujer adulta, no de muñeca)
      g.save(); g.translate(2, -3); g.scale(.84, .84); g.translate(-2, 0);
      // moño alto de pelo negro recogido (aplastado hacia la línea del pelo: a tamaño completo era una colmena)
      g.save(); g.translate(2, -17); g.scale(.92, .72); g.translate(-2, 17);
      cloth(g, P('M -8 -4 C -12 -11 -11 -21 -5 -26 C -2 -31 4 -32 8 -29 C 11 -27 12 -23 11 -19.6 C 8 -20.6 4 -20 1 -17.6 C -2 -14 -4 -9 -8 -4 Z'), [-12, -32, 12, -4], { base: '#140c10', hi: '#3e2a34', lo: '#020102', seed: 1611, folds: ['M -6 -22 C -9 -14 -9 -8 -7 -4', 'M 0 -27 C -3 -22 -5 -16 -6 -10'], fw: .8, fhi: 'rgba(230,200,220,.12)' });
      // moño alto alargado hacia atrás, unido al peinado (una bola suelta encima se leía como una oreja de ratón)
      cloth(g, P('M -9 -20 C -13 -27 -12 -36 -6 -39 C -2 -40.6 1 -38 1 -34 C 1 -30 -1 -27 -2 -24 Z'), [-13, -40.6, 1, -20], { base: '#140c10', hi: '#46303c', lo: '#020102', seed: 1614, folds: ['M -4 -38 C -8 -33 -9 -27 -8 -22', 'M -1 -36 C -4 -31 -5 -26 -4 -22'], fw: .6, fhi: 'rgba(230,200,220,.12)', rim: 'rgba(230,200,220,.18)' });
      g.strokeStyle = 'rgba(120,90,110,.3)'; g.lineWidth = .25; g.stroke(P('M -6 -24 C -4 -28 0 -30 4 -29'));
      metal(g, P('M -11.6 -30 L -2 -35.6 L -1.6 -34.8 L -11.2 -29.2 Z'), [-11.6, -35.6, -1.6, -29.2], { kind: 'black', seed: 1615, scr: 0, env: false });   // aguja del moño
      g.restore();
      // rostro de perfil: frente alta, nariz recta y fina, pómulo alto, labios oscuros y mentón afilado
      organic(g, P('M 1 -17 C 4 -21 10 -21 12.4 -17 C 13.4 -15 13.6 -13 14.6 -11 C 15.8 -9.4 16.6 -8.4 16 -7.6 C 15 -7.2 14 -7.2 13.6 -6.6 C 14 -5.6 13.6 -4.6 13 -4.2 C 13.4 -3.4 13 -2 12 -1 C 10 .6 7 1 4.6 .2 C 1.6 -1.6 .2 -5.4 .2 -9.6 C .2 -12.6 .4 -15 1 -17 Z'), [.2, -21, 16.6, 1], Object.assign({}, CSKIN, { seed: 1612, center: [11, -12], paint: gg => {
        blot(gg, 11, -12, 3, 2.2, .7, '30,8,18');              // cuenca del ojo
        blot(gg, 7, -6, 3.6, 3, .45, '30,8,18');               // bajo el pómulo
        blot(gg, 3.4, -9, 3, 6, .5, '30,8,18');                // hacia la nuca
        blot(gg, 8, 0, 6, 1.6, .4, '30,8,18');                 // bajo el mandíbula
        blot(gg, 9.6, -8.6, 2.4, 1, .25, '255,244,240');       // pómulo alto
        blot(gg, 14.4, -10, 1.6, 2.2, .2, '255,244,240');      // dorso de la nariz
        gg.strokeStyle = 'rgba(30,8,16,.7)'; gg.lineWidth = .45; gg.beginPath(); gg.moveTo(8.8, -14.4); gg.quadraticCurveTo(11.4, -15.4, 13.6, -13.6); gg.stroke();   // ceja arqueada
        gg.fillStyle = '#2a0408'; gg.fill(P('M 11.6 -4.8 C 12.6 -5 13.4 -5.2 13.8 -5 C 13.4 -4.4 12.6 -4 11.6 -4.2 Z'));   // labios oscuros
        gg.fillStyle = '#060104'; gg.beginPath(); gg.ellipse(11.2, -12, 1.4, .8, -.15, 0, TAU); gg.fill();
      } }));
      g.fillStyle = 'rgba(216,204,192,.7)'; g.beginPath(); g.moveTo(12.6, -4.3); g.lineTo(12.8, -3.2); g.lineTo(13.1, -4.3); g.fill();   // un colmillo apenas visible
      // pelo por delante: baja sobre la frente en pico y tapa la sien hasta detrás de la oreja (enmarca la cara;
      // sin él, la frente era una cúpula pálida bajo un casquete negro)
      cloth(g, P('M -1 -22 C 4 -25 10 -24 13 -19.4 C 11.6 -18.4 10 -17.4 9 -16.4 C 8 -17.6 6.4 -18 5 -17 C 3.4 -15.4 2.6 -12 3 -7.6 C 1 -9.6 -.4 -14 -1 -22 Z'), [-1, -25, 13, -7.6], { base: '#140c10', hi: '#46303c', lo: '#020102', seed: 1616, folds: ['M 1 -21 C 2 -17 2 -12 2.6 -8.6', 'M 5 -23 C 7 -21.6 9 -20 11 -19'], fw: .5, fhi: 'rgba(230,200,220,.12)', rim: 'rgba(230,200,220,.2)' });
      // tiara fina de plata ennegrecida (sin gema: su destello rojo se leía como un segundo ojo)
      metal(g, P('M .6 -21.6 L 1.8 -24.6 L 3 -22.4 L 5 -26.6 L 6.8 -22 L 8.4 -24.4 L 9.4 -20.8 C 6.4 -20.2 3.4 -20.4 .6 -21.6 Z'), [.6, -26.6, 9.4, -20.2], { kind: 'black', seed: 1613, scr: 2, env: false });
      glow(g, () => { ellipseGlow(g, 11.4, -12, 1.4, .8, 0, 'rgba(255,40,50,.75)', 1); glowDot(g, 11.6, -12, .45, 'rgba(255,220,220,1)', 1); });
      g.restore();
    });
    // brazo: manga larga de encaje negro que acaba en punta sobre el dorso de la mano, mano pálida de dedos largos
    S.arm = part([-8, -3, 10, 38], k, g => {
      const sl = P('M -3.4 0 C -4 7 -4 13 -3.6 19 L -1.6 23 L 3 19 C 3.6 13 3.6 7 3 0 C 1.4 -1.8 -1.8 -1.8 -3.4 0 Z');
      cloth(g, sl, [-4, -1.8, 3.6, 23], Object.assign({ seed: 1621, fw: .8, folds: ['M 0 1 C -1 8 -1 14 -2 20'], rim: 'rgba(230,170,180,.18)', paint: gg => lace(gg, [-4, -2, 4, 23], .3, 1625) }, CLACE));
      organic(g, P('M -2.6 19.6 C -3 23 -2.4 26 -1.4 28 L 2.6 28 C 3.2 25 3.2 22 2.6 19.6 Z'), [-3, 19.6, 3.2, 28], Object.assign({}, CSKIN, { seed: 1622 }));
      [[-1.8, 0, 3], [-.4, 1.8, 3.6], [1, 1.2, 3.4], [2.2, 0, 2.8]].forEach(([x, e, L], i) => {
        organic(g, P(`M ${x - .45} 27.6 C ${x - .5} ${30 + e} ${x} ${32 + e + L * .4} ${x + 1.2} ${33.6 + e + L * .5} L ${x + 1.6} ${33 + e + L * .5} C ${x + .7} ${31 + e} ${x + .45} ${29.6 + e} ${x + .5} 27.6 Z`), [x - 1, 27.6, x + 2, 34 + e + L], Object.assign({}, CSKIN, { seed: 1626 + i, lw: .25 }));
        g.fillStyle = '#1a0206'; g.beginPath(); g.moveTo(x + 1, 33.4 + e + L * .5); g.lineTo(x + 2.2, 35.4 + e + L * .5); g.lineTo(x + 1.7, 33 + e + L * .5); g.fill();   // uña oscura
      });
      // la punta de la manga cae sobre el dorso de la mano
      g.fillStyle = 'rgba(14,4,6,.95)'; g.fill(P('M -3.4 18.6 L 3 18.6 L -.6 24.6 Z'));
    });
    S.armB = shade(S.arm, .5, '#05060c');
    S.wing = part([-50, -44, 6, 8], k, g => {
      const mem = P('M 0 0 L -9 -21 L -46 -33 C -41 -27 -41 -21 -42 -15.6 C -36 -15 -33 -12 -31.5 -7.5 C -27 -9 -22.5 -6 -21 -.9 C -15 -2.1 -9 0 -4.5 4.5 Z');
      g.save(); g.globalAlpha = .92;
      organic(g, mem, [-46, -33, 0, 4.5], { base: '#1e070c', hi: '#56202a', lo: '#040001', seed: 1631, grain: .4, rim: 'rgba(220,140,150,.22)', center: [-18, -20], ol: 'rgba(8,0,2,.9)', paint: gg => {
        gg.strokeStyle = 'rgba(80,20,30,.45)'; gg.lineWidth = .25;   // venas de la membrana
        [['M -9 -21 C -18 -22 -26 -18 -34 -20'], ['M -9 -21 C -16 -16 -22 -12 -28 -12'], ['M -9 -21 C -12 -12 -16 -6 -18 -3']].forEach(([d]) => gg.stroke(P(d)));
      } });
      g.restore();
      const fing = 'M 0 0 L -9 -21 M -9 -21 L -46 -33 M -9 -21 L -42 -15.6 M -9 -21 L -31.5 -7.5 M -9 -21 L -21 -.9';
      g.save(); g.lineCap = 'round'; g.translate(0, .4); g.strokeStyle = 'rgba(4,0,2,.6)'; g.lineWidth = 2; g.stroke(P(fing)); g.translate(0, -.4); g.strokeStyle = '#2e1016'; g.lineWidth = 1.1; g.stroke(P(fing)); g.translate(0, -.35); g.strokeStyle = 'rgba(170,110,120,.3)'; g.lineWidth = .35; g.stroke(P(fing)); g.restore();
    });
    S.wingB = shade(S.wing, .5, '#06000a');
    return S;
  }
  function composeWinged(g, rig, ps, base, rec, shadows) {
    const M = new Mx(g, base), { pp, drop } = helpers(g, M, base, rec, shadows), p = rig.parts;
    const wing = (part, a, sy) => { M.save(); M.translate(-2, -16 + (ps.by || 0)); M.rotate(a); M.g.scale(1, sy); M.m[2] *= sy; M.m[3] *= sy; pp(part); M.restore(); };
    g.globalAlpha = ps.alpha == null ? 1 : ps.alpha;
    wing(p.wingB, (ps.wa || 0) - .25, (ps.ws == null ? 1 : ps.ws) * .85);
    wing(p.wing, ps.wa || 0, ps.ws == null ? 1 : ps.ws);
    g.globalAlpha = 1; drop(false);
    C.composeWraith(g, rig, ps, base, rec, shadows);
  }
  // animaciones del espectro con aleteo añadido
  const withWings = (A, f) => { const o = {}; for (const k in A) { const a = A[k], pose = a.pose; o[k] = Object.assign({}, a, { n: Math.max(a.n, 14), pose: u => Object.assign(pose(u), f(u, k)) }); } return o; };
  const COUNTESS_ANIMS = withWings(C.WR_ANIMS, (u, k) => { const s = Math.cos(u * TAU * (k === 'float' ? 3 : 1)); return k === 'death' ? { wa: .4 + .8 * u, ws: .6 - u * .4 } : { wa: .2 + .35 * s, ws: s * .9 + (s < 0 ? -.05 : 0) }; });

  // =================================================================
  //  EL ARCHIMAGO HUECO — capucha alta con la calavera hundida en su sombra, aro de hierro, manto deshilachado,
  //  túnica de bajo desgarrado con runas apagadas, mano de huesos largos y grimorio con cantoneras de hierro
  //  (2026-11-21: antes era una calavera desnuda con corona de bronce sobre una túnica con anillas doradas: se leía
  //  como un huevo coronado, un muñeco; ahora la silueta la marca la capucha y solo la mandíbula recibe luz)
  // =================================================================
  const LROBE = { base: '#251b2e', hi: '#5c4a72', lo: '#060409' };
  // mancha de sombra o luz elíptica y difusa (modelado sin trazos)
  function blot(g, x, y, rx, ry, a, rgb) {
    const r = g.createRadialGradient(x, y, 0, x, y, 1); r.addColorStop(0, `rgba(${rgb || '8,4,12'},${a})`); r.addColorStop(1, `rgba(${rgb || '8,4,12'},0)`);
    g.save(); g.translate(x, y); g.scale(rx, ry); g.translate(-x, -y); g.fillStyle = r; g.beginPath(); g.arc(x, y, 1, 0, TAU); g.fill(); g.restore();
  }
  // borde desgarrado: puntos irregulares de (x0,y0) a (x1,y1), con jirones que cuelgan hasta `deep`
  function ragged(x0, y0, x1, y1, n, deep, seed) {
    const r = D.rng(seed); let d = '', t = 0;
    // (paso y profundidad irregulares: algún jirón largo, tramos casi rectos; no una sierra)
    for (let i = 0; t < 1; i++) {
      t = Math.min(1, t + (.4 + r() * 1.3) / n);
      const x = lerp(x0, x1, t), y = lerp(y0, y1, t), q = r();
      const dy = i % 2 ? (q * q * 1.6 + .15) * deep : -(r() * .35) * deep;
      d += ` L ${(x + (r() - .5) * .8).toFixed(2)} ${(y + dy).toFixed(2)}`;
    }
    return d;
  }
  function paintLich(k) {
    const S = {};
    S.robe = part([-34, -30, 22, 68], k, g => {
      const robe = P('M -10 -22 C -15 -10 -17 4 -19 18 C -21 32 -25 44 -30 56' + ragged(-30, 56, 10, 55, 16, 4.5, 1704) + ' C 11 40 12 20 12 6 C 13 -4 12 -14 8 -22 Z');
      cloth(g, robe, [-30, -22, 13, 61], Object.assign({ seed: 1701, folds: ['M -6 -14 C -10 4 -14 24 -22 52', 'M -12 -6 C -16 12 -20 30 -27 50', 'M 2 -14 C 2 6 0 26 -2 54', 'M 8 -8 C 8 10 7 28 6 50'], fw: 1.8, fdark: .6, fhi: 'rgba(210,195,235,.08)', rim: 'rgba(200,185,240,.18)', dirt: .4, axis: [10, -22, -24, 58],
        paint: gg => {
          // túnica interior por la abertura delantera, más oscura, con runas bordadas casi apagadas
          gg.fillStyle = 'rgba(8,4,12,.7)'; gg.fill(P('M 3 -18 C 4 0 4 24 4 52 L 9 53 C 10 34 11 14 10 -4 C 10 -12 9 -16 7 -20 Z'));
          gg.strokeStyle = 'rgba(176,148,96,.32)'; gg.lineWidth = .4;
          for (let y = -10; y < 48; y += 4.2) { const x = 3.6 + y * .008; gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x + .9, y + 1.2); gg.lineTo(x + .2, y + 2.4); if ((y | 0) % 3) { gg.moveTo(x + 1.3, y + .4); gg.lineTo(x + 1.3, y + 2); } gg.stroke(); }
          // fajín de cuero con cordón y un amuleto de hueso
          leather(gg, P('M -17 5 C -6 7 4 7 11.6 5 L 11.8 9 C 4 11 -6 11 -17.6 9 Z'), [-17.6, 5, 11.8, 11], { seed: 1705, base: '#1e140e', hi: '#4a3222' });
          gg.strokeStyle = 'rgba(30,20,14,.9)'; gg.lineWidth = .5; gg.beginPath(); gg.moveTo(6, 9.6); gg.quadraticCurveTo(6.8, 16, 6.2, 22); gg.stroke();
          bone(gg, 'M 5 22 C 5 20.6 7.4 20.6 7.4 22 L 7 26 C 6.6 27 5.8 27 5.4 26 Z', [5, 20.6, 7.4, 27], 1706, { lw: .3 });
          blot(gg, -8, 46, 18, 8, .35);   // el bajo, en penumbra
          blot(gg, -2, -18, 12, 6, .12, '200,190,235');   // hombros: algo de luz
        } }, LROBE));
      // manto corto sobre los hombros, de borde deshilachado, cerrado con un broche de hierro
      cloth(g, P('M -13 -24 C -6 -27 4 -27 10 -24 C 13 -18 14 -10 13 -4' + ragged(13, -4, -16, -2, 11, 3.2, 1707) + ' C -17 -10 -16 -18 -13 -24 Z'), [-17, -27, 14, 2],
        { base: '#1d1524', hi: '#4a3a5c', lo: '#040208', seed: 1708, folds: ['M -6 -24 C -8 -16 -9 -8 -9 0', 'M 4 -24 C 5 -16 6 -8 6 -2'], fw: 1.4, fdark: .55, fhi: 'rgba(210,195,235,.07)', rim: 'rgba(200,185,240,.2)', axis: [10, -27, -14, 2] });
      metal(g, P('M 6.4 -21.6 C 6.4 -23.4 9.6 -23.4 9.6 -21.6 C 9.6 -19.8 6.4 -19.8 6.4 -21.6 Z'), [6.4, -23.4, 9.6, -19.8], { kind: 'iron', seed: 1709, scr: 1, env: false });
    });
    S.head = part([-18, -42, 22, 8], k, g => {
      const opening = 'M 13.6 -15.6 C 8.6 -16 4.4 -11.6 4.2 -5.6 C 4 -1 5.4 2.4 8 5';
      // 1 · hueco de la capucha (lo que queda en sombra alrededor de la calavera)
      g.fillStyle = '#030206'; g.fill(P(opening + ' L 14 4 C 15 -2 15.4 -9 13.6 -15.6 Z'));
      // 2 · calavera, hundida: la parte alta queda bajo el ala de la capucha
      bone(g, 'M -4 -4 C -7 -10 -6 -18 0 -22 C 6 -25 13 -22 15 -16 C 16.6 -11 16 -6 13 -3 L 13 1 L 4 1 C 0 0 -2 -2 -4 -4 Z', [-7, -25, 16.6, 1], 1712, { base: '#968c7c', hi: '#d0c6b0', lo: '#221d18', mottle: ['#4a3e34', .3], grime: .3, paint: gg => {
        blot(gg, 6, -3.5, 7, 3, .55);                     // bajo el pómulo
        blot(gg, 9, -8.4, 3.6, 1.1, .32, '255,246,226');  // pómulo (lo único que recibe luz de lleno)
        gg.fillStyle = '#040208'; gg.beginPath(); gg.ellipse(9.8, -12, 3, 2.6, -.2, 0, TAU); gg.fill();
        gg.fillStyle = '#0a0612'; gg.fill(P('M 13 -7 L 15.6 -6.6 L 14 -3.4 Z'));
        gg.strokeStyle = 'rgba(14,6,14,.7)'; gg.lineWidth = .5; gg.beginPath(); gg.moveTo(3, -2.6); gg.quadraticCurveTo(7, -1.4, 13.4, -2.6); gg.stroke();   // línea de la mandíbula
        gg.fillStyle = 'rgba(10,6,10,.85)'; for (let x = 5; x < 13; x += 1.6) gg.fillRect(x, -2.2, .5, 2.8);
        // sombra que proyecta el ala de la capucha: los ojos quedan en la oscuridad
        const sh = gg.createLinearGradient(0, -18, 0, -6); sh.addColorStop(0, 'rgba(3,2,6,.92)'); sh.addColorStop(.55, 'rgba(3,2,6,.55)'); sh.addColorStop(1, 'rgba(3,2,6,0)');
        gg.fillStyle = sh; gg.fillRect(-8, -26, 26, 22);
      } });
      // 3 · ojo: una brasa fría y pequeña en el fondo de la cuenca
      glow(g, () => { ellipseGlow(g, 9.8, -12, 2, 1.5, 0, 'rgba(110,165,255,.75)', 1); glowDot(g, 10, -12, .55, 'rgba(225,236,255,1)', 1); });
      // 4 · capucha alta (sin la abertura de la cara) con el ala por delante de la frente
      const hood = P('M -13 6 C -17 -4 -16 -17 -12 -26 C -9 -32 -6 -37 -3 -40 C -1 -35 4 -31 9 -29 C 14 -27 17.5 -23 18.5 -18 C 17 -16.4 15.4 -15.6 13.6 -15.6 C 8.6 -16 4.4 -11.6 4.2 -5.6 C 4 -1 5.4 2.4 8 5 C 2 7.4 -6 7.4 -13 6 Z');
      cloth(g, hood, [-17, -40, 18.5, 7], { base: '#1e1626', hi: '#4e3e62', lo: '#040208', seed: 1711, folds: ['M -10 -24 C -12 -14 -12 -4 -10 4', 'M -4 -34 C -6 -24 -6 -14 -2 -4', 'M 6 -28 C 3 -22 1 -14 1 -6'], fw: 1.3, fdark: .6, fhi: 'rgba(210,195,235,.08)', rim: 'rgba(200,185,240,.22)', axis: [14, -34, -14, 6],
        paint: gg => { blot(gg, -8, 0, 9, 7, .45); blot(gg, 6, -31, 10, 4, .16, '200,190,235'); blot(gg, -9, -26, 4, 8, .1, '200,190,235'); } });   // luz de luna en lo alto de la capucha
      // grosor del paño en el borde de la abertura (canto con algo de luz y sombra hacia dentro)
      g.save(); g.lineCap = 'round';
      g.strokeStyle = 'rgba(3,2,6,.8)'; g.lineWidth = 1.1; g.translate(.7, 0); g.stroke(P(opening)); g.translate(-.7, 0);
      g.strokeStyle = 'rgba(120,104,150,.38)'; g.lineWidth = .6; g.stroke(P(opening)); g.restore();
      // aro de hierro sobre la capucha, con tres púas cortas (rango, no joya)
      metal(g, P('M 1 -31.6 C 6 -29.8 11 -27.8 15.4 -24.6 L 16.2 -22.8 C 11.4 -25.8 6 -27.8 .8 -29.6 Z'), [.8, -31.6, 16.2, -22.8], { kind: 'iron', seed: 1713, scr: 3, env: false });
      [[4, -30.4], [8.8, -28.4], [13.2, -25.8]].forEach(([x, y], i) => metal(g, P(`M ${x - 1} ${y + .4} L ${x + .8} ${y - 3.8 - (i === 1 ? 1 : 0)} L ${x + 1.2} ${y + .9} Z`), [x - 1, y - 4.8, x + 1.2, y + .9], { kind: 'iron', seed: 1714 + i, scr: 1, env: false }));
    });
    S.arm = part([-12, -4, 17, 40], k, g => {
      cloth(g, P('M -4 0 C -5 8 -7 14 -9 21 L -6 20.4 L -4.6 23 L -2 20.6 L .6 23.4 L 2.6 20.8 L 5 22.6 L 6 19 C 5.6 12 4.6 6 3.6 0 C 1.6 -2 -2 -2 -4 0 Z'), [-9, -1.6, 6, 23.4],
        Object.assign({ seed: 1721, folds: ['M 0 2 C -1 8 -3 14 -5 20'], fw: 1, rim: 'rgba(200,185,240,.18)', axis: [5, 0, -8, 22] }, LROBE));
      // grimorio: tapas de cuero gastado con cantoneras de hierro, páginas amarillentas y una runa que apenas brilla
      leather(g, P('M 1 27 L 14 23.6 L 15.2 34 L 2.4 37.6 Z'), [1, 23.6, 15.2, 37.6], { seed: 1726, base: '#2a1610', hi: '#5e3a24' });
      const pg = P('M 2.8 28 L 12.8 25.2 L 13.6 32.8 L 3.6 35.6 Z');
      g.fillStyle = '#9c8e70'; g.fill(pg);
      g.save(); g.clip(pg); const pl = g.createLinearGradient(2.8, 32, 13.4, 29); pl.addColorStop(0, 'rgba(40,24,14,.55)'); pl.addColorStop(.5, 'rgba(40,24,14,0)'); pl.addColorStop(1, 'rgba(40,24,14,.35)'); g.fillStyle = pl; g.fillRect(2, 24, 13, 13); g.restore();
      g.strokeStyle = 'rgba(50,30,20,.45)'; g.lineWidth = .3; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(4.6, 29.4 + i * 1.4); g.lineTo(11.6, 27.4 + i * 1.4); g.stroke(); }
      [[1, 27, 1, 1], [14, 23.6, -1, 1], [15.2, 34, -1, -1], [2.4, 37.6, 1, -1]].forEach(([x, y, sx, sy], i) => metal(g, P(`M ${x} ${y} L ${x + 1.8 * sx} ${y - .45 * sx * sy} L ${x + .35 * sx} ${y + 1.8 * sy} Z`), [x - 2, y - 2, x + 2, y + 2], { kind: 'iron', seed: 1727 + i, scr: 0, env: false }));
      glow(g, () => { glowDot(g, 8.4, 30.4, 3, 'rgba(120,170,255,.32)', .7); g.strokeStyle = 'rgba(170,205,255,.6)'; g.lineWidth = .3; g.beginPath(); g.ellipse(8.4, 30.4, 1.4, 1.1, -.25, .3, TAU - .5); g.moveTo(8.1, 28.6); g.lineTo(8.7, 32.2); g.stroke(); });   // runa: círculo abierto atravesado (no una letra)
      // mano de huesos largos (cuatro dedos con nudillos y el pulgar) que sujeta el libro por abajo
      [[-2.6, 0, 3], [-1, 1.6, 3.4], [.6, 1, 3.2], [2.2, 0, 2.6]].forEach(([x, e, L], i) => {
        bone(g, `M ${x - .5} 21 C ${x - .6} ${25 + e} ${x + .3} ${28 + e + L * .4} ${x + 2} ${30 + e + L * .6} L ${x + 2.6} ${29.4 + e + L * .6} C ${x + 1.3} ${27 + e + L * .3} ${x + .6} ${24 + e} ${x + .6} 21 Z`, [x - 1, 21, x + 3, 31 + e + L], 1722 + i, { lw: .3, base: '#857c6a', hi: '#c4b9a0' });
        blot(g, x + .1, 25 + e, .7, .7, .5);   // nudillo
      });
      bone(g, 'M 3 21 C 4.6 22 5.6 24 5.4 26.6 L 4.6 26.8 C 4.4 24.6 3.6 23 2.4 22 Z', [2.4, 21, 5.6, 26.8], 1729, { lw: .3, base: '#857c6a', hi: '#c4b9a0' });
    });
    S.armB = shade(S.arm, .5, '#05060c');
    return S;
  }

  // =================================================================
  //  EL CAZADOR PÁLIDO — cazador de piel cenicienta: sombrero de ala ancha con pluma, gabán de cuero largo,
  //  manto de piel sobre los hombros, botas altas y un gran arco largo de madera negra con puntas de hueso
  //  (mismo esqueleto de animación que el arquero, pero un cuerpo vivo y una silueta completamente distinta)
  // =================================================================
  const COAT = { base: '#2a231e', hi: '#5e4c3c', lo: '#0a0705' };
  const PALE = { base: '#8e8a86', hi: '#cfcac4', lo: '#2e2a32', mottle: ['#5a5060', .35], grain: .45, pores: .3, grime: .45, rim: 'rgba(220,230,255,.35)', ol: 'rgba(10,10,14,.9)' };
  const pale = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, PALE, { seed: s }, x || {}));
  function paintHunter(k) {
    const S = {};
    S.torso = part([-16, -56, 18, 10], k, g => {
      leather(g, P('M -12 6 C -14 -10 -13 -32 -10 -46 C -6 -52 4 -53 10 -50 C 14 -44 14 -30 12 -16 C 11 -6 10 2 9 6 Z'), [-14, -53, 14, 6], {
        seed: 1801, base: COAT.base, hi: COAT.hi, lo: COAT.lo, stitch: ['M 8 -48 C 10 -34 10 -18 8 4'],
        paint: gg => { [[9, -40], [9.4, -32], [9.2, -24], [8.6, -16]].forEach(([x, y]) => rivet(gg, x, y, .8, { hi: '#e8d8b0', mid: '#8a7040', lo: '#1a1206' })); groove(gg, 'M -6 -46 C -8 -30 -8 -14 -6 2', .6, .4); }
      });
      // bandolera con colmillos y garras de sus presas
      leather(g, P('M -11 -42 C -4 -32 4 -20 11 -8 L 9 -6 C 2 -18 -6 -30 -12.6 -39 Z'), [-12.6, -42, 11, -6], { seed: 1802, base: '#3a2414', hi: '#7a5434' });
      [[-6, -34], [-1, -26], [4, -18]].forEach(([x, y], i) => bone(g, `M ${x} ${y} C ${x + 1} ${y + 3} ${x + .6} ${y + 6} ${x - 1} ${y + 8} C ${x - .6} ${y + 5} ${x - 1} ${y + 2} ${x - 1.6} ${y} Z`, [x - 2, y, x + 1, y + 8], 1803 + i, { lw: .3 }));
      leather(g, P('M -12.6 -6 C -3 -3.4 5 -3 11.6 -4 L 11.6 1 C 5 2 -3 1.6 -12.6 -1 Z'), [-12.6, -6, 11.6, 2], { seed: 1806, base: '#1e140c', hi: '#4a3420', stitch: ['M -12 -3.6 C -3 -1 5 -.6 11 -1.6'] });
      metal(g, P('M -1 -5 L 4 -5 L 4 1 L -1 1 Z'), [-1, -5, 4, 1], { kind: 'bronze', seed: 1807, scr: 1, env: false });
    });
    S.clothF = part([-2, -3, 19, 46], k, g => leather(g, P('M 0 -2 C 5 -1 10 -1 14 -2.4 C 15 10 16 24 17 38 L 12 42 L 8 38 L 3 43 L 0 36 C -.4 24 -.2 10 0 -2 Z'), [-.4, -2.4, 17, 43],
      { seed: 1811, base: COAT.base, hi: COAT.hi, lo: COAT.lo, stitch: ['M 13 0 C 14 14 15 26 16 36'], paint: gg => { stain(gg, '#1a0e08', .5, 1812, 30, [0, 20, 17, 43]); groove(gg, 'M 6 2 C 6 16 6.6 28 7 40', .6, .4); } }));
    S.clothB = part([-22, -3, 2, 50], k, g => leather(g, P('M -14 -2 C -9 -1 -4 -1 0 -2 C 0 12 -1 26 -2 38 L -6 46 L -10 40 L -14 48 L -17 41 L -21 45 C -20 30 -17 14 -14 -2 Z'), [-21, -2, 0, 48],
      { seed: 1813, base: '#1e1814', hi: '#463a2e', lo: '#060403', paint: gg => stain(gg, '#120a06', .5, 1814, 30, [-21, 20, 0, 48]) }));
    // (2026-11-22) Antes: melena casi blanca que se fundía con la cara en una bola pálida, ojo de neón azul, ala del
    // sombrero recta y fina como un palo y una pluma blanca de pie (se leía como una oreja de conejo): un muñeco.
    // Ahora: pelo oscuro y lacio, embozo que tapa hasta la nariz, el ala ancha y caída le deja los ojos en sombra
    // (solo un destello frío), y una pluma de halcón parda echada hacia atrás.
    S.head = part([-26, -48, 28, 6], k, g => {
      // pelo lacio, gris oscuro, que asoma bajo el sombrero y cae hasta la nuca en mechones
      cloth(g, P('M -5 -24 C -10 -20 -12 -12 -12.6 -3 L -11 -5.6 L -10.2 -.6 L -8.4 -4.6 L -7 -1 C -6.4 -8 -4.6 -14 -2 -18 C -2.6 -20.6 -2.4 -22.6 -1 -24 Z'), [-12.6, -24, -1, -.6], { base: '#2a2826', hi: '#5a564e', lo: '#060505', seed: 1820, folds: ['M -5 -21 C -8 -14 -9.6 -8 -10.4 -2', 'M -3 -20 C -5 -14 -6.4 -8 -7.4 -2'], fw: .6, fdark: .6, fhi: 'rgba(220,215,200,.12)', lw: .4 });
      // rostro ceniciento y enjuto, de perfil: frente bajo el ala, nariz aguileña, pómulo alto y mejilla hundida
      pale(g, 'M -4 -5 C -6 -10 -6 -18 -3 -23 C 1 -25.6 6 -25.6 9 -23.4 C 10.6 -21.6 11 -20 11.4 -18.6 C 12.4 -17 14 -14.6 15.6 -12.4 C 16.2 -11.6 15.6 -10.8 14.6 -10.8 L 12.6 -10.6 C 12 -6 7 -3 2 -3 C -1 -3 -3 -4 -4 -5 Z', [-6, -25.6, 16.2, -3], 1821, {
        base: '#64605c', hi: '#a29c94', lo: '#1a161e', center: [11, -14], paint: gg => {
          blot(gg, 6, -10, 3.6, 2.6, .6);                          // mejilla hundida
          blot(gg, 8, -16.4, 3, 2.2, .9);                          // cuenca del ojo, honda
          blot(gg, 2, -14, 4, 7, .5);                              // sien
          blot(gg, 13.4, -13.6, 1.4, 2.4, .34, '255,248,236');     // dorso de la nariz aguileña
          blot(gg, 9, -12.6, 2.2, .9, .22, '255,248,236');         // pómulo alto
          groove(gg, 'M 12.4 -12.2 C 13.2 -11.4 13.8 -11 14.6 -11', .35, .5);   // aleta de la nariz
          groove(gg, 'M 6 -13.4 C 8 -12.6 10 -12.8 11.6 -13.8', .35, .45);      // ojera
          // sombra del ala del sombrero sobre la frente y los ojos
          gg.fillStyle = lin(gg, 0, -26, 0, -12, [[0, 'rgba(4,4,6,.95)'], [.5, 'rgba(4,4,6,.72)'], [1, 'rgba(4,4,6,0)']]); gg.fillRect(-8, -27, 26, 15);
        }
      });
      // la nuca y la sien quedan bajo el pelo: el cráneo pálido entero hacía de la cabeza un huevo
      cloth(g, P('M -6 -24 C -7.6 -22 -8 -17 -8 -12 C -8 -8 -9 -4 -10 0 L -8 -2 L -7.4 1.4 L -5.6 -1.6 L -4 1 C -3.4 -4 -2 -8 -1 -11 C 0 -14 1 -18 2.4 -22 C 2.8 -23.6 2 -24.4 1 -24.6 Z'), [-10, -24.6, 2.8, 1.4], { base: '#262422', hi: '#56524a', lo: '#050404', seed: 1830, folds: ['M -3 -22 C -4.6 -14 -6 -8 -8 -1', 'M 0 -22 C -1 -16 -2.4 -10 -4 -2'], fw: .6, fdark: .6, fhi: 'rgba(220,215,200,.12)', lw: .4 });
      g.fillStyle = '#040406'; g.beginPath(); g.ellipse(8.6, -16.2, 1.2, .7, -.1, 0, TAU); g.fill();
      glow(g, () => glowDot(g, 8.9, -16.2, .65, 'rgba(200,220,240,.85)', .9));   // destello frío en el ojo, sin halo
      // embozo de lana oscura subido hasta la nariz, con pliegues y el borde deshilachado
      // (por debajo de la nariz: el perfil aguileño tiene que asomar o la cabeza se lee como una bola)
      cloth(g, P('M -7 -5 C -3 -8.6 4 -10 12.4 -9.4 C 13.4 -7 12.6 -3.4 9.4 -.6 C 3 2.6 -4 2 -8.6 -1.6 Z'), [-8.6, -10, 13.4, 2.6], { base: '#1e1c1e', hi: '#46424a', lo: '#040405', seed: 1822, folds: ['M -2 -8 C 2 -6.6 7 -6 12 -7', 'M -4 -5 C 1 -3.4 6 -3 11 -4', 'M -6 -2 C -1 0 4 0 8 -1'], fw: .8, fdark: .6, weave: .5, rim: 'rgba(210,210,220,.16)' });
      // sombrero: copa alta abollada de fieltro gastado
      leather(g, P('M -7 -24 C -8 -31 -7 -38 -2 -41 C 2 -42.6 7 -42 9.6 -38 C 10.6 -35 10.8 -29 10.4 -24 Z'), [-8, -42.6, 10.8, -24], { seed: 1823, base: '#1c1814', hi: '#4a4036', lo: '#040302', paint: gg => {
        blot(gg, 2, -40, 6, 1.6, .55);                                    // abolladura de la copa
        blot(gg, -2, -36, 3, 6, .2, '230,220,200');                       // luz de luna en el fieltro
        stain(gg, '#0a0806', .5, 1827, 30, [-8, -42, 11, -24]);
      } });
      // cinta de cuero oscuro con hebilla de hueso
      leather(g, P('M -7.4 -27.6 C -1 -28.4 5 -28.4 10.4 -27.6 L 10.5 -25 C 5 -25.6 -1 -25.6 -7.5 -24.8 Z'), [-7.5, -28.4, 10.5, -24.8], { seed: 1824, base: '#2a1a12', hi: '#5a3c28' });
      bone(g, 'M 6 -28 L 8.6 -28 L 8.6 -25.4 L 6 -25.4 Z', [6, -28, 8.6, -25.4], 1828, { lw: .3 });
      // pluma de halcón parda con barras, metida en la cinta y echada hacia atrás sobre la copa
      cloth(g, P('M -5 -26 C -9 -29.6 -13 -32.4 -17.4 -34.6 C -18.6 -35 -18.6 -33.6 -17.6 -33 C -14 -30.4 -10.6 -28 -7.6 -25.6 Z'), [-18.6, -35, -5, -25.6], { base: '#3a2e22', hi: '#7a6650', lo: '#0a0806', seed: 1826, weave: .3, lw: .35, paint: gg => {
        gg.strokeStyle = 'rgba(14,10,6,.65)'; gg.lineWidth = .6; for (let i = 0; i < 5; i++) { const t = .15 + i * .17, x = lerp(-6, -17.6, t), y = lerp(-25.8, -34.4, t); gg.beginPath(); gg.moveTo(x - 1, y - .2); gg.lineTo(x + .6, y + 1.4); gg.stroke(); }
        gg.strokeStyle = 'rgba(220,206,180,.3)'; gg.lineWidth = .25; gg.stroke(P('M -6 -26 C -10 -29 -14 -32 -17.6 -34.2'));   // raquis
      } });
      // ala ancha de fieltro: losa gruesa casi plana, de puntas romas y un poco caída por delante (con puntas finas
      // curvadas se leía como unos cuernos); cara de arriba con luz, canto y cara de abajo en sombra
      leather(g, P('M -22.4 -21 C -23 -23 -20.6 -24.8 -15 -25.4 C -6 -26.2 6 -26.4 16 -25.6 C 21.6 -25.2 24.6 -23.6 24.4 -21.4 C 24.2 -19.6 22.2 -19 18.6 -19.6 C 10 -20.8 -4 -21.2 -15 -20.6 C -19.4 -20.4 -22 -20.2 -22.4 -21 Z'), [-23, -26.4, 24.6, -19], { seed: 1825, base: '#221c18', hi: '#56493c', lo: '#040302', paint: gg => {
        blot(gg, 0, -25, 16, 1.2, .24, '230,220,200');                   // luz en la cara de arriba
        blot(gg, 2, -20.4, 20, 1.3, .65);                                // cara de abajo en sombra
        stain(gg, '#0a0806', .45, 1829, 30, [-23, -26, 25, -19]);
      } });
    });
    // manto de piel de lobo sobre los hombros: pelaje pardo grisáceo peinado hacia abajo y flecos de pelo en el borde
    // (2026-11-22: antes era un óvalo gris liso con arañazos: se leía como una piedra sobre el hombro)
    S.pauldron = part([-17, -14, 17, 16], k, g => {
      const pts = ovoid(0, -.4, 12.4, 8.6, .05, 0, 44, .06, 1833), path = ptsPath(pts);
      organic(g, path, [-13, -9, 13, 9], { base: '#3a332c', hi: '#7a6e5e', lo: '#0c0906', seed: 1831, grain: .6, pores: 0, grime: .5, center: [2, -7], rim: 'rgba(230,220,200,.22)', paint: gg => {
        pelt(gg, [-13, -9, 13, 9], 420, 1832, [.15, 1], { len: 2.6, w: .3, hi: '150,138,120' });
        blot(gg, 0, 6, 12, 4, .45);
      } });
      hair(g, pts, { len: 3.4, flow: [.1, 1.4], k: 5, seed: 1834, w: .34, col: '18,14,10', hi: '140,128,110', only: (x, y, nx, ny) => ny > -.6 });
      hair(g, pts, { len: 2, flow: [-.2, .4], k: 3, seed: 1835, w: .3, col: '18,14,10', hi: '150,138,120', only: (x, y, nx, ny) => ny <= -.6 });
    });
    S.armU = part([-6, -3, 6, 30], k, g => leather(g, P('M -4.4 -1 C -5.4 8 -5 18 -4 27 C -3.6 30 3.6 30 4 27 C 5 18 5.4 8 4.4 -1 C 2 -3.4 -2 -3.4 -4.4 -1 Z'), [-5.4, -3, 5.4, 30], { seed: 1841, base: COAT.base, hi: COAT.hi, lo: COAT.lo, axis: [-5, 0, 5, 0] }));
    S.armL = part([-6, -2, 7, 30], k, g => {
      leather(g, P('M -3.6 0 C -4 8 -3.6 14 -3 19 L 3.6 19 C 4 14 4.4 8 4 0 Z'), [-4, 0, 4.4, 19], { seed: 1842, base: '#3a2414', hi: '#7a5434', stitch: ['M -3 4 L 3.6 4', 'M -3 10 L 3.6 10', 'M -2.8 16 L 3.6 16'] });
      leather(g, P('M -3.4 18 C -4 21 -3.6 25 -2 27.4 C .6 28.6 3.8 28 4.6 26 C 5 23.4 4.6 20.6 3.8 18 Z'), [-4, 18, 5, 28.6], { seed: 1843, base: '#141010', hi: '#3a3230' });   // guante
    });
    S.thigh = part([-6, -4, 6, 39], k, g => cloth(g, P('M -5 -2 C -5.6 12 -4.6 26 -3.6 36 L 3.6 36 C 4.6 26 5.6 12 5 -2 Z'), [-5.6, -2, 5.6, 36], { base: '#22201e', hi: '#4a4440', lo: '#060504', seed: 1851, folds: ['M 0 2 C 0 14 .4 26 .6 34'], fw: 1 }));
    S.shin = part([-6, -2, 5, 37], k, g => leather(g, P('M -4.4 -1 C -4.8 10 -4.4 22 -3.6 34 L 3 34 C 3.8 22 4.4 10 4.2 -1 C 4.6 -2.6 -4.8 -2.6 -4.4 -1 Z'), [-4.8, -2.6, 4.6, 34], { seed: 1852, base: '#1a120c', hi: '#4a3424', stitch: ['M -4 4 C 0 5 3 5 4 4'] }));
    S.foot = part([-6, -3, 15, 7], k, g => leather(g, P('M -3.6 -1.6 C -5.4 0 -5.6 3.4 -4.4 5.4 L 12 5.4 C 13.6 5 14 3.8 13 3 C 9 2 5.4 .4 3 -1.4 C 1 -2.6 -2 -2.6 -3.6 -1.6 Z'), [-5.6, -2.6, 14, 5.4], { seed: 1853, base: '#140e08', hi: '#3e2c1c' }));
    S.bow = part([-4, -36, 11, 36], k, g => {
      organic(g, P('M -2 -32 C 5 -22 7.4 -9 7.4 0 C 7.4 9 5 22 -2 32 L -.2 33 C 7 22 9.4 9 9.4 0 C 9.4 -9 7 -22 -.2 -33 Z'), [-2, -33, 9.4, 33], { base: '#1c1410', hi: '#5a4430', lo: '#040202', seed: 1861, grain: .6, rim: 'rgba(255,230,200,.3)' });
      [[-1.4, -33, -1], [-1.4, 33, 1]].forEach(([x, y, s], i) => bone(g, `M ${x} ${y} C ${x - 2} ${y + s * 2} ${x - 3.4} ${y + s * 4.4} ${x - 3} ${y + s * 6} C ${x - 1} ${y + s * 4.6} ${x + .6} ${y + s * 3} ${x + 1.4} ${y + s * 1} Z`, [x - 3.4, Math.min(y, y + s * 6), x + 1.4, Math.max(y, y + s * 6)], 1862 + i, { lw: .3 }));
      leather(g, P('M 6 -5 L 9.8 -5 L 9.8 5 L 6 5 Z'), [6, -5, 9.8, 5], { seed: 1864, base: '#4a0c10', hi: '#8a2a2a' });
    });
    S.quiver = part([-7, -28, 8, 9], k, g => {
      for (let i = 0; i < 5; i++) { const x = -3.6 + i * 1.6; g.strokeStyle = '#2a1e14'; g.lineWidth = .7; g.beginPath(); g.moveTo(x, -6); g.lineTo(x - .6, -21); g.stroke(); cloth(g, P(`M ${x - .6} -21 l -1.6 -5 l 1.4 1.2 l .4 -2 l .6 2 l 1.4 -1.2 Z`), [x - 2.4, -27, x + 1.2, -20], { base: '#d8d4cc', hi: '#ffffff', lo: '#6a6670', seed: 1871 + i, lw: .35 }); }
      leather(g, P('M -5.4 -8 C -1 -9 2 -9 6 -8 L 5 8 C 1 9 -2 9 -5 8 Z'), [-5.4, -9, 6, 9], { seed: 1877, base: '#2a1a10', hi: '#5a3a24', stitch: ['M -4.4 -6 C -1 -6.8 2 -6.8 5 -6'] });
    });
    return S;
  }
  function hunterRig(parts) {
    backs(parts, .5);
    return { name: 'hunter', dims: C.SD, parts,
      backItem: (ps, M, pp) => { M.save(); M.rotate(ps.lean); M.translate(-11, -32); M.rotate(-.45); pp(parts.quiver); M.restore(); },
      farItem: ps => ({ behind: false, draw: (M, pp, mark) => { M.save(); M.rotate(ps.shB + ps.elB + (ps.wrB || 0) - .05); pp(parts.bow); mark('bowT', -1.4, -32.6); mark('bowB', -1.4, 32.6); mark('bowG', 7, 0); M.restore(); } }) };
  }

  // =================================================================
  //  LA BRUJA DEL BOSQUE — vieja encorvada de sombrero puntiagudo torcido, melena gris y lacia, manto de
  //  musgo con amuletos de hueso, mano de dedos largos y un cayado de raíz con un farol mortecino.
  //  (sin halo ni brillos de neón: la luz es la del farol y un destello pálido en el ojo)
  // =================================================================
  const MOSS = { base: '#22261c', hi: '#525a3e', lo: '#040503' };
  // (2026-11-21: piel cetrina y más oscura; la de antes, gris verdosa y clara, hacía de la cara una bola pálida)
  const HAG = { base: '#6e6c5c', hi: '#aaa690', lo: '#1a1914', mottle: ['#4a4636', .35], grain: .55, pores: .45, grime: .4, rim: 'rgba(214,220,200,.24)', ol: 'rgba(8,10,6,.92)' };
  const BARK = { base: '#2a2018', hi: '#62503a', lo: '#060403', grain: .8, grime: .5, pores: .3, cracks: 5, rim: 'rgba(220,205,170,.22)', ol: 'rgba(6,4,2,.95)' };
  const hag = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, HAG, { seed: s }, x || {}));
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  function paintWitch(k) {
    const S = {};
    S.robe = part([-38, -36, 22, 68], k, g => {
      // manto encorvado: JOROBA que sube por detrás de la cabeza (2026-11-21: antes era una columna recta) y bajo
      // desgarrado de forma irregular (antes, dientes de sierra)
      const robe = P('M 6 -22 C 2 -30 -10 -33 -17 -27 C -23 -21 -24 -9 -23 3 C -24 18 -28 34 -33 52' + ragged(-33, 52, 9, 50, 16, 4, 1802) + ' C 11 36 13 20 13 6 C 14 -6 12 -16 6 -22 Z');
      const rnd = seeded(1801);
      cloth(g, robe, [-33, -33, 14, 62], Object.assign({}, MOSS, { seed: 1801, dirt: .6, grime: .6, folds: ['M -12 -20 C -16 0 -20 22 -27 48', 'M -2 -12 C -3 6 -5 26 -9 50', 'M 6 -8 C 6 10 4 28 1 46', 'M -18 -10 C -21 6 -24 24 -30 44'], fw: 1.7, fdark: .55, fhi: 'rgba(200,210,170,.08)', rim: 'rgba(190,200,170,.18)', axis: [8, -33, -26, 56],
        paint: gg => {
          // musgo y liquen sobre la joroba y los hombros
          for (let i = 0; i < 80; i++) { const x = -22 + rnd() * 30, y = -32 + rnd() * 16 + Math.abs(x + 8) * .25; gg.fillStyle = `rgba(${52 + rnd() * 22 | 0},${60 + rnd() * 20 | 0},${36 + rnd() * 12 | 0},${.16 + rnd() * .18})`; gg.beginPath(); gg.ellipse(x, y, .3 + rnd() * .7, .2 + rnd() * .4, rnd() * 3, 0, TAU); gg.fill(); }
          blot(gg, -6, 44, 20, 10, .4, '6,6,4');            // el bajo, en penumbra
          blot(gg, -8, -28, 10, 5, .14, '210,215,190');     // luna sobre la joroba
          // cinturón de cuerda
          gg.strokeStyle = '#3a2e1c'; gg.lineWidth = 1.6; gg.stroke(P('M -20 6 C -10 8 2 8 12 5')); gg.strokeStyle = 'rgba(150,120,80,.35)'; gg.lineWidth = .5; gg.stroke(P('M -20 5.4 C -10 7.4 2 7.4 12 4.4'));
        } }));
      // chal de lana parda sobre la joroba y los hombros, deshilachado (otra capa: la figura deja de ser un tubo)
      cloth(g, P('M -18 -28 C -10 -33 2 -29 9 -22 C 12 -16 13 -10 12 -6' + ragged(12, -6, -23, -6, 11, 3.2, 1809) + ' C -25 -13 -23 -23 -18 -28 Z'), [-25, -33, 13, -2],
        { base: '#2a2620', hi: '#5a5244', lo: '#060504', seed: 1810, dirt: .4, folds: ['M -10 -30 C -12 -22 -13 -14 -13 -6', 'M 0 -28 C 1 -20 2 -12 2 -6', 'M -19 -24 C -21 -18 -22 -12 -22 -6'], fw: 1.3, fdark: .55, fhi: 'rgba(220,210,190,.08)', rim: 'rgba(210,205,185,.2)', weave: .55, axis: [6, -33, -20, -2] });
      // amuletos colgando del cinturón: huesecillos, una ramita y una bolsa de cuero
      g.strokeStyle = '#2a2014'; g.lineWidth = .45;
      [[-14, 7, 12], [-6, 8, 9], [3, 7.4, 13], [9, 5.6, 8]].forEach(([x, y, l]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + .6, y + l * .5); g.stroke(); });
      C.bone(g, 'M -15 13 C -14 12 -12.6 12.2 -12.6 13.4 L -12.8 18 C -12.6 19.2 -14.6 19.4 -14.8 18 Z', [-15, 12, -12.6, 19.4], 1806, { lw: .3 });
      C.bone(g, 'M 2.6 14 C 4 13 6 13.4 6 15 C 6.4 16.6 5 18 3.6 17.6 C 2.4 17.2 2 15.4 2.6 14 Z', [2, 13, 6.4, 18], 1807, { lw: .3 });
      leather(g, P('M -7.6 12 C -5 11 -3 11.4 -3 13 C -2.6 16 -4 18 -5.6 18 C -7.4 18 -8.6 16 -7.6 12 Z'), [-8.6, 11, -2.6, 18], { seed: 1808 });
      g.strokeStyle = '#3a2a18'; g.lineWidth = .7; g.stroke(P('M 9.6 10 L 10.6 15 M 10.2 12.4 L 12 13.6 M 10.4 14 L 8.8 15.6'));
      // los jirones del bajo se oscurecen (barro y sombra) y solo las puntas se pierden: flota, pero no es un espectro
      g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, 30, 0, 64, [[0, 'rgba(6,6,4,0)'], [1, 'rgba(6,6,4,.75)']]); g.fillRect(-38, 30, 62, 38); g.restore();
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = lin(g, 0, 46, 0, 64, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.8)']]); g.fillRect(-38, 46, 62, 22); g.restore();
    });
    S.head = part([-30, -70, 32, 16], k, g => {
      // (2026-11-21) cabeza adelantada y caída: una vieja encorvada, no una figura erguida
      g.save(); g.translate(3, 3.5); g.rotate(.2);
      // melena lacia y OSCURA (antes gris clara: se fundía con la cara en una bola pálida), en mechones sueltos
      cloth(g, P('M 3 -16 C -7 -18 -14 -9 -18 5 L -16.4 3.4 L -15.4 9.6 L -13 4.4 L -11.6 11 L -9.4 4.6 L -7.4 8 C -6 0 -2 -7 3.6 -11 Z'), [-18, -18, 3.6, 11], { base: '#24241f', hi: '#4c4a42', lo: '#060605', seed: 1811, folds: ['M -4 -15 C -9 -6 -12 0 -15 8', 'M 0 -14 C -4 -6 -7 0 -10 8', 'M -8 -14 C -12 -6 -15 0 -16.6 4'], fw: .6, fdark: .6, fhi: 'rgba(220,220,210,.1)', weave: .25, rim: 'rgba(210,210,200,.14)' });
      g.strokeStyle = 'rgba(140,140,130,.22)'; g.lineWidth = .3;
      [['M -2 -15 C -7 -7 -10 0 -12 9'], ['M -6 -15 C -10 -7 -13 -1 -15 7'], ['M 1 -13 C -2 -7 -5 -1 -7 6']].forEach(([d]) => g.stroke(P(d)));
      // rostro de perfil, huesudo: frente huidiza, nariz larga y ganchuda, boca hundida sin dientes y mentón saliente;
      // el ala del sombrero le deja los ojos en sombra y solo la nariz, el pómulo y el mentón cogen luz
      hag(g, 'M 2 -16 C 6 -17.6 10 -17 11 -14.6 C 11.6 -13 12 -12 13 -11 C 14.6 -9.6 16.6 -8.4 17.4 -6.6 C 16.2 -6 14.6 -6.4 13.4 -6 C 13.4 -4.6 13 -3.4 12 -2.8 C 13.2 -1.6 13.6 0 13 1.6 C 11 3.2 7.6 3 5 1.4 C 2.4 -.6 .8 -5 .8 -9.6 C .8 -12.6 1.2 -14.6 2 -16 Z', [.6, -17.6, 17.4, 3.2], 1812, { center: [10, -7], paint: gg => {
        blot(gg, 9, -11, 3.2, 2.4, .75);                    // cuenca del ojo
        blot(gg, 3.4, -11, 2.4, 4, .4);                     // sien
        blot(gg, 7, -4.6, 3.4, 2.8, .5);                    // mejilla hundida
        blot(gg, 9, 2.4, 5, 1.4, .45);                      // bajo el mentón
        blot(gg, 14.6, -8, 2.6, 1, .32, '255,248,225');     // dorso de la nariz
        blot(gg, 8.4, -7.6, 2.2, 1, .22, '255,248,225');    // pómulo
        blot(gg, 12, .6, 1.6, 1, .28, '255,248,225');       // mentón
        gg.strokeStyle = 'rgba(24,22,16,.6)'; gg.lineWidth = .32;
        gg.stroke(P('M 9.6 -6.2 C 10.6 -5.6 11.6 -5.4 12.6 -5.6')); gg.stroke(P('M 4.6 -4 C 5.6 -2.4 7 -1.6 8.6 -1.6')); gg.stroke(P('M 3.6 -9 C 4.4 -8 4.6 -6.6 4.2 -5.4')); gg.stroke(P('M 6 -15 C 7 -15.4 8 -15.4 9 -15'));
        gg.strokeStyle = 'rgba(30,10,8,.8)'; gg.lineWidth = .45; gg.stroke(P('M 9.6 -2.2 C 10.6 -1.6 11.4 -2 12 -2.8'));   // boca hundida
        gg.fillStyle = '#050504'; gg.beginPath(); gg.ellipse(9, -11, 1.5, 1, -.2, 0, TAU); gg.fill();
        // sombra del ala del sombrero sobre la frente y los ojos
        const sh = gg.createLinearGradient(0, -17, 0, -8.5); sh.addColorStop(0, 'rgba(4,4,3,.9)'); sh.addColorStop(.6, 'rgba(4,4,3,.5)'); sh.addColorStop(1, 'rgba(4,4,3,0)');
        gg.fillStyle = sh; gg.fillRect(0, -18, 18, 10);
        gg.fillStyle = '#4e4c3e'; gg.beginPath(); gg.arc(14.2, -7.2, .5, 0, TAU); gg.fill();   // verruga
      } });
      glow(g, () => glowDot(g, 9.3, -11, .5, 'rgba(226,214,150,.8)', 1));   // un destello pálido en el ojo hundido
      // mechones que caen por delante de la oreja
      g.strokeStyle = 'rgba(70,70,64,.9)'; g.lineWidth = .55; g.stroke(P('M 1.4 -15 C .2 -10 .6 -5 -.6 1')); g.stroke(P('M 2.8 -15.4 C 1.8 -10 2.6 -6 1.4 0'));
      g.strokeStyle = 'rgba(160,160,150,.3)'; g.lineWidth = .25; g.stroke(P('M 1.8 -15 C .6 -10 1 -5 -.2 1'));
      // sombrero puntiagudo de fieltro gastado, con la punta vencida hacia atrás
      cloth(g, P('M -8 -17 C -7 -28 -6 -38 -10 -47 C -14 -55 -20 -59 -23 -64 C -16 -61 -8 -56 -2 -48 C 4 -40 7 -28 9 -18 Z'), [-23, -64, 9, -17], { base: '#1a1814', hi: '#47423a', lo: '#030302', seed: 1815, dirt: .5, folds: ['M -4 -20 C -3 -30 -4 -40 -9 -50', 'M 4 -20 C 3 -30 0 -40 -4 -48', 'M -12 -52 C -15 -55 -18 -58 -21 -62'], fw: 1, fdark: .55, rim: 'rgba(200,200,180,.16)' });
      // remiendo cosido en la copa
      g.fillStyle = 'rgba(50,40,30,.85)'; g.fill(P('M -2 -34 L 3 -35 L 3.6 -29 L -1.4 -28.6 Z')); g.save(); g.setLineDash([.5, .9]); g.strokeStyle = 'rgba(160,140,100,.6)'; g.lineWidth = .3; g.stroke(P('M -2 -34 L 3 -35 L 3.6 -29 L -1.4 -28.6 Z')); g.restore();
      cloth(g, P('M -21 -15.6 C -11 -20 6 -21.4 23 -17.4 C 21 -15.4 15 -14.4 9 -14.6 L 7 -13 L 4 -14.2 C -4 -13.8 -12 -14 -21 -15.6 Z'), [-21, -21.4, 23, -13], { base: '#1e1c18', hi: '#4e483e', lo: '#040302', seed: 1816, dirt: .5, fw: .8 });
      // cinta de cordel con un cráneo de pájaro
      g.strokeStyle = '#4a3c26'; g.lineWidth = 1.4; g.stroke(P('M -7.4 -19.4 C -2 -20.4 4 -20.4 8.6 -19.4'));
      C.bone(g, 'M 2 -22 C 3.6 -23.4 6 -23.2 6.6 -21.6 L 9.2 -21 L 6.4 -20.4 C 5.6 -19.2 3.4 -19.2 2.4 -20 Z', [2, -23.4, 9.2, -19.2], 1817, { lw: .3 });
      g.restore();
    });
    // brazo delantero (el que conjura): manga rota y mano huesuda de dedos largos y uñas negras
    S.arm = part([-9, -3, 10, 40], k, g => {
      cloth(g, P('M -4 0 C -5 8 -6 14 -7 22 L -4.6 20 L -3 24 L -1 20 L 1 24 L 3 20 L 5 22 C 5 13 4.4 6 3.6 0 C 1.6 -2 -2 -2 -4 0 Z'), [-7, -1.6, 5, 24], Object.assign({}, MOSS, { seed: 1821, fw: 1, dirt: .5 }));
      hag(g, 'M -2.4 20 C -3 24 -2.6 27 -1.4 29 L 2.6 29 C 3.4 26 3.2 23 2.6 20 Z', [-3, 20, 3.4, 29], 1822);
      [[-1.6, 0], [0, 2.4], [1.4, 1.6], [2.6, 0]].forEach(([x, e], i) => {
        hag(g, `M ${x - .5} 28 C ${x - .6} ${32 + e} ${x} ${35 + e} ${x + 1.4} ${37 + e} L ${x + 1.8} ${36.4 + e} C ${x + .8} ${34 + e} ${x + .5} ${31 + e} ${x + .6} 28 Z`, [x - 1, 28, x + 2, 37 + e], 1823 + i, { pores: 0, lw: .3 });
        g.fillStyle = '#0a0806'; g.beginPath(); g.arc(x + 1.6, 36.6 + e, .45, 0, TAU); g.fill();
      });
    });
    // brazo trasero: empuña el cayado de raíz retorcida, que sube por encima del hombro con un farol colgando
    const back = part([-14, -42, 10, 64], k, g => {
      organic(g, P('M -2 62 C -3 44 0 30 -1 14 C -2 0 1 -14 -1 -26 C -2 -30 -4 -33 -7 -35 L -4.6 -38.4 C -1 -36 2.6 -31 3.4 -26 C 5 -14 2.6 0 3.6 14 C 4.6 30 2 44 2.6 62 Z'), [-7, -38.4, 5, 62], Object.assign({}, BARK, { seed: 1831, center: [1, -10], hi: '#7a6648' }));
      g.strokeStyle = '#140e08'; g.lineWidth = .6;
      g.stroke(P('M 1.6 -6 C 4 -8 5.6 -8 6.4 -10')); g.stroke(P('M .6 36 C -1.6 38 -3.4 38 -4.4 40')); g.stroke(P('M 1.4 52 C 3.6 54 4 56 5.4 57'));
      // farol: jaula de ramitas con una brasa mortecina
      g.strokeStyle = '#2a2016'; g.lineWidth = .4; g.beginPath(); g.moveTo(-5.4, -35.6); g.lineTo(-7.4, -29.4); g.stroke();
      g.fillStyle = 'rgba(20,14,8,.9)'; g.fill(P('M -10 -29 L -5 -29 L -5.6 -22 L -9.4 -22 Z'));
      glow(g, () => { glowDot(g, -7.5, -25.6, 4.2, 'rgba(255,170,90,.35)', 1); glowDot(g, -7.5, -25.6, 1.4, 'rgba(255,214,150,.9)', 1); });
      g.strokeStyle = '#3a2c1a'; g.lineWidth = .5; g.stroke(P('M -10 -29 L -9.4 -22 M -8.4 -29 L -8.2 -22 M -6.6 -29 L -6.8 -22 M -5 -29 L -5.6 -22 M -10.4 -29.2 L -4.6 -29.2 M -9.8 -21.8 L -5.2 -21.8'));
      // manga y mano que agarra el cayado
      cloth(g, P('M -4 0 C -5 8 -5.6 14 -6 19 L -3.6 18 L -2 21 L 0 18 L 2 21 L 4 19 C 4.4 12 4.2 6 3.6 0 C 1.6 -2 -2 -2 -4 0 Z'), [-6, -1.6, 4.4, 21], Object.assign({}, MOSS, { seed: 1832, fw: 1, dirt: .5 }));
      hag(g, 'M -2.6 19 C -3.4 21 -3.4 24 -2.4 26 C -.4 27 2.6 27 4 25.6 C 4.4 23.6 4 21 3 19 Z', [-3.4, 19, 4.4, 27], 1833, { pores: .2 });
    });
    S.armB = shade(back, .28, '#05060c');
    return S;
  }

  // ---------- Registro ----------
  const wraithRig = name => p => ({ name, parts: p });
  Object.assign(C.CHARS, {
    bSpider: { paint: paintSpider, rig: p => ({ name: 'spider', parts: p }), compose: composeSpider, anims: SPIDER_ANIMS, glow: 'rgba(255,40,40,.3)', scale: 2.15, rimA: .5 },
    bGargoyle: { paint: paintGargoyle, rig: p => ({ name: 'gargoyle', parts: p }), compose: composeGargoyle, anims: GARGOYLE_ANIMS, glow: 'rgba(255,150,60,.3)', scale: 2.3, rimA: .55, rim: '#b8c0d8' },
    bSerpent: { paint: paintSerpent, rig: p => ({ name: 'serpent', parts: p }), compose: composeSerpent, anims: SERPENT_ANIMS, glow: 'rgba(200,230,60,.28)', scale: 1.55, rimA: .5 },
    bGolem: { paint: paintGolem, rig: golemRig, anims: C.BS_ANIMS, glow: 'rgba(255,110,30,.45)', scale: 1.55, rimA: .55, rim: '#ffb080' },
    bCountess: { paint: paintCountess, rig: wraithRig('countess'), compose: composeWinged, anims: COUNTESS_ANIMS, glow: 'rgba(255,40,60,.4)', scale: 2.2, rimA: .45, rim: '#ffb0b8', desat: .15 },
    // enemigos comunes de cada fase, hechos con el mismo arte a menor escala y con su propio tono
    spiderling: { paint: paintSpider, rig: p => ({ name: 'spider', parts: p }), compose: composeSpider, anims: SPIDER_ANIMS, glow: 'rgba(255,40,40,.2)', scale: .82, rimA: .45, tint: 'rgba(40,10,20,.12)' },
    serpling: { paint: paintSerpent, rig: p => ({ name: 'serpent', parts: p }), compose: composeSerpent, anims: SERPENT_ANIMS, glow: 'rgba(200,230,60,.2)', scale: .72, rimA: .45, tint: 'rgba(60,40,10,.15)' },
    gargoyleS: { paint: paintGargoyle, rig: p => ({ name: 'gargoyle', parts: p }), compose: composeGargoyle, anims: GARGOYLE_ANIMS, glow: 'rgba(255,150,60,.2)', scale: 1.05, rimA: .5, rim: '#b8c0d8', tint: 'rgba(40,30,60,.14)' },
    bHunter: { paint: paintHunter, rig: hunterRig, anims: C.AR_ANIMS, extra: C.archerExtra, glow: 'rgba(170,200,255,.35)', scale: 1.8, rimA: .5, rim: '#c8d4ff', desat: .2 },
    bLich: { paint: paintLich, rig: wraithRig('lich'), compose: C.composeWraith, anims: C.WR_ANIMS, glow: 'rgba(120,160,255,.45)', scale: 2.3, rimA: .45, rim: '#b0c8ff', desat: .2 },
    // Acólito del Réquiem (fase IV): el arte del Archimago a escala de enemigo común, más apagado y sin corona de luz
    // Montero del Cazador (fase III): el arte del Cazador Pálido a escala de enemigo común, más apagado y sin brillo;
    // usa el esqueleto de animación del arquero (mismas animaciones) y sustituye a los arqueros esqueléticos fuera de las criptas
    poacher: { paint: paintHunter, rig: hunterRig, anims: C.AR_ANIMS, extra: C.archerExtra, scale: .95, rimA: .55, rim: '#d8dce8', desat: .15 },   // (con contraste: sobre la madera de la aldea se perdía)
    acolyte: { paint: paintLich, rig: wraithRig('lich'), compose: C.composeWraith, anims: C.WR_ANIMS, glow: 'rgba(120,160,255,.18)', scale: 1.2, rimA: .4, rim: '#a8b8e0', desat: .35, tint: 'rgba(16,10,36,.22)' },
    // (sustituye a la antigua variante teñida del espectro de js/characters.js)
    bWitch: { paint: paintWitch, rig: wraithRig('witch'), compose: C.composeWraith, anims: C.WR_ANIMS, scale: 2.3, rimA: .4, rim: '#c8d0b8', desat: .25 }
  });

  // ---------- Presencia de los jefes ----------
  // Medidos en pantalla, los jefes solo sacaban 1,35–1,6 veces la altura del caballero (el Gul Alfa, ni eso).
  // Este factor los lleva a ~1,8–1,9 veces: el arte se hornea a mayor tamaño (sin reescalar, sin perder nitidez)
  // y js/game/05-enemigos.js agranda con el mismo factor su caja de golpe y el alcance de sus tajos, para que
  // lo que se ve sea lo que golpea.
  const BOSS_SIZE = {
    bSkeleton: 1.3, bGhoul: 1.45, bRevenant: 1.3, bRevenantNS: 1.3, bZombie: 1.3, bInferno: 1.3, bRequiem: 1.25,
    bSpider: 1.3, bGargoyle: 1.15, bSerpent: 1.3, bGolem: 1.4, bCountess: 1.2, bHunter: 1.2, bLich: 1.35,
    bWitch: 1.1, bBat: 1.35, bWraith: 1.15, boss: 1.3
  };
  for (const k in BOSS_SIZE) if (C.CHARS[k]) C.CHARS[k].scale = (C.CHARS[k].scale || 1) * BOSS_SIZE[k];
  window.DR_BOSS_SIZE = BOSS_SIZE;
})();
