'use strict';
/* =====================================================================
   DARK REQUIEM · Personajes
   Diseño de piezas (pintadas en raster por DRPaint), esqueleto de animación
   humanoide y fotogramas clave de cada animación. Vista lateral mirando a la
   derecha (+x = delante, y hacia abajo). Unidades = píxeles del mundo.
   ===================================================================== */
window.DRChars = (() => {
  const D = window.DRPaint;
  const { P, part, cpart, put, metal, cloth, organic, leather, lin, rad, fillGrad, inner, softLine, softFill, glowDot, ellipseGlow, scratches, dabs, rivet, outline, groove, mail, tex, stain, TAU, lerp, clamp } = D;
  const ease = t => t * t * (3 - 2 * t);

  // ---------- Matriz con seguimiento (para conocer manos, filo, anclajes) ----------
  function Mx(g, m) { this.g = g; this.m = m.slice(); this.st = []; this.b = m.slice(); }
  Mx.prototype = {
    save() { this.st.push(this.m.slice()); this.g.save(); },
    restore() { this.m = this.st.pop(); this.g.restore(); },
    translate(x, y) { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; this.g.translate(x, y); },
    rotate(a) {
      if (!a) return; const c = Math.cos(a), s = Math.sin(a), m = this.m, a0 = m[0], b0 = m[1], c0 = m[2], d0 = m[3];
      m[0] = a0 * c + c0 * s; m[1] = b0 * c + d0 * s; m[2] = -a0 * s + c0 * c; m[3] = -b0 * s + d0 * c; this.g.rotate(a);
    },
    scale(s) { const m = this.m; m[0] *= s; m[1] *= s; m[2] *= s; m[3] *= s; this.g.scale(s, s); },
    pt(x, y) { const m = this.m, b = this.b; return [(m[0] * x + m[2] * y + m[4] - b[4]) / b[0], (m[1] * x + m[3] * y + m[5] - b[5]) / b[3]]; }
  };
  const NULLG = { save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, drawImage() {}, setTransform() {}, beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, stroke() {}, fill() {}, arc() {}, ellipse() {} };
  ['shadowColor', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'globalAlpha', 'lineWidth', 'strokeStyle', 'fillStyle', 'lineCap', 'globalCompositeOperation'].forEach(k => { NULLG[k] = 0; });

  // ---------- Composición del humanoide ----------
  const hipH = (d, ps) => Math.max(d.TL * Math.cos(ps.thF) + d.SL * Math.cos(ps.thF - ps.knF), d.TL * Math.cos(ps.thB) + d.SL * Math.cos(ps.thB - ps.knB)) + d.ANK;

  // Orden de capas (lejos → cerca): brazo lejano, tela trasera, pierna lejana, torso, pierna cercana,
  // faldón delantero, cabeza, objeto frontal (escudo), brazo cercano con arma, hombrera.
  // rec: { bbox, pts } se rellena en la pasada en seco; shadows: sombras proyectadas entre piezas.
  function helpers(g, M, base, rec, shadows) {
    const drop = on => {
      if (!shadows) return;
      if (on) { g.shadowColor = 'rgba(0,0,0,.62)'; g.shadowBlur = 4.5 * base[0]; g.shadowOffsetX = -1.4 * base[0]; g.shadowOffsetY = 1.9 * base[0]; }
      else { g.shadowColor = 'rgba(0,0,0,0)'; g.shadowBlur = 0; g.shadowOffsetX = g.shadowOffsetY = 0; }
    };
    const pp = (p, on) => {
      if (!p) return;
      if (rec) { const x0 = -p.ox, y0 = -p.oy, x1 = x0 + p.cv.width / p.k, y1 = y0 + p.cv.height / p.k; for (const c of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { const q = M.pt(c[0], c[1]); rec.bbox[0] = Math.min(rec.bbox[0], q[0]); rec.bbox[1] = Math.min(rec.bbox[1], q[1]); rec.bbox[2] = Math.max(rec.bbox[2], q[0]); rec.bbox[3] = Math.max(rec.bbox[3], q[1]); } }
      drop(on !== false); put(g, p);
    };
    const mark = (k, x, y) => { if (rec) rec.pts[k] = M.pt(x, y); };
    return { drop, pp, mark };
  }
  function compose(g, ch, ps, base, rec, shadows) {
    const d = ch.dims, pr = ch.parts, M = new Mx(g, base);
    const { drop, pp, mark } = helpers(g, M, base, rec, shadows);
    const leg = (th, kn, ft, back) => {
      M.save(); M.rotate(-th); pp(back ? pr.thighB : pr.thigh);
      M.translate(0, d.TL); M.rotate(kn); pp(back ? pr.shinB : pr.shin);
      M.translate(0, d.SL); M.rotate(th - kn + (ft || 0)); pp(back ? pr.footB : pr.foot);
      M.restore();
    };
    const arm = (sh, el, wr, back, item) => {
      M.save(); M.translate(d.sh[0], d.sh[1]); M.rotate(-sh);
      pp(back ? pr.armUB : pr.armU);
      M.translate(0, d.UL); M.rotate(-el);
      M.save(); M.translate(0, d.FL); M.rotate(-wr);
      mark(back ? 'handB' : 'hand', 0, 0);
      if (item && item.behind) item.draw(M, pp, mark);
      M.restore();
      pp(back ? pr.armLB : pr.armL);
      M.save(); M.translate(0, d.FL); M.rotate(-wr);
      if (item && !item.behind) item.draw(M, pp, mark);
      M.restore();
      M.restore();
    };
    M.save();
    if (ps.gx || ps.gy) M.translate(ps.gx || 0, ps.gy || 0);   // desplazamiento de todo el cuerpo en pantalla (la voltereta rueda pegada al suelo)
    if (ps.rot) { M.translate(ps.rpx || 0, ps.rpy || 0); M.rotate(ps.rot); M.translate(-(ps.rpx || 0), -(ps.rpy || 0)); }
    M.translate(ps.hx || 0, -hipH(d, ps) + (ps.hy || 0));
    mark('hip', 0, 0);
    if (ch.backItem) ch.backItem(ps, M, pp, mark);
    M.save(); M.rotate(ps.lean); arm(ps.shB, ps.elB, ps.wrB || 0, true, ch.farItem && ch.farItem(ps)); M.restore();
    if (pr.clothB) { M.save(); M.rotate(-(Math.min(ps.thF, ps.thB) * .45) + ps.lean * .3 + (ps.clB || 0)); pp(pr.clothB); M.restore(); }
    leg(ps.thB, ps.knB, ps.ftB, true);
    M.save(); M.rotate(ps.lean);
    pp(pr.torso);
    mark('chest', d.sh[0] + 4, d.sh[1] + 10);
    M.restore();
    leg(ps.thF, ps.knF, ps.ftF, false);
    if (pr.clothF) { M.save(); M.rotate(-(Math.max(ps.thF, ps.thB) * .55) + ps.lean * .35 + (ps.clF || 0)); pp(pr.clothF); M.restore(); }
    M.save(); M.rotate(ps.lean);
    if (pr.belt) pp(pr.belt);
    M.save(); M.translate(d.neck[0], d.neck[1]); M.rotate(-ps.lean * .5 + (ps.head || 0)); if (pr.headSc) M.scale(pr.headSc, pr.headSc); pp(pr.head); mark('head', 0, -d.headH); mark('eye', d.eye ? d.eye[0] : 8, d.eye ? d.eye[1] : -14);
    if (pr.jaw) { M.save(); M.translate(d.jawP[0], d.jawP[1]); M.rotate(ps.jaw || 0); pp(pr.jaw); M.restore(); }
    M.restore();
    if (ch.frontItem) ch.frontItem(ps, M, pp, mark);
    arm(ps.shF, ps.elF, ps.wrF, false, ch.nearItem && ch.nearItem(ps));
    if (pr.pauldron) { M.save(); M.translate(d.sh[0], d.sh[1]); M.rotate(-Math.max(-.3, Math.min(1.2, ps.shF)) * .2); pp(pr.pauldron); M.restore(); }
    M.restore();
    M.restore();
    drop(false);
  }

  // ---------- Fotogramas clave ----------
  // keys: [[t, pose, easing], ...] ordenadas; las poses heredan de base
  function kf(base, keys, u, fn) {
    if (u <= keys[0][0]) return Object.assign({}, base, keys[0][1]);
    for (let i = 1; i < keys.length; i++) {
      if (u <= keys[i][0]) {
        const a = Object.assign({}, base, keys[i - 1][1]), b = Object.assign({}, base, keys[i][1]);
        const t = (u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]), e = (keys[i][2] || fn || ease)(t);
        const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? a[k] + ((b[k] == null ? a[k] : b[k]) - a[k]) * e : a[k];
        for (const k in b) if (!(k in a)) o[k] = b[k];
        return o;
      }
    }
    return Object.assign({}, base, keys[keys.length - 1][1]);
  }
  const eIn = t => t * t, eOut = t => 1 - (1 - t) * (1 - t), snap = t => 1 - Math.pow(1 - t, 3);
  function legC(ph, amp, lift, base) { const c = Math.cos(ph); return { th: amp * Math.sin(ph), kn: (base || .12) + lift * Math.max(0, c), ft: -.25 * Math.max(0, c) + .2 * Math.max(0, -Math.sin(ph)) * Math.max(0, -c) }; }

  // ---------- Locomoción con pies plantados ----------
  // Cada pie sigue una trayectoria en el espacio de la cadera: durante el APOYO retrocede en línea recta
  // a la misma velocidad que avanza el cuerpo (no patina) y durante el VUELO describe un arco hacia
  // delante. Las piernas se resuelven con cinemática inversa de dos huesos (muslo + espinilla).
  // El juego avanza la fase por distancia recorrida: fase = distancia / zancada.
  const fr1 = v => v - Math.floor(v);
  function ikLeg(d, fx, fy) {
    const L1 = d.TL, L2 = d.SL;
    const D = clamp(Math.hypot(fx, fy), Math.abs(L1 - L2) + 1, L1 + L2 - .08);
    const a = Math.atan2(fx, fy);
    const hip = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
    const knee = Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
    return { th: a + hip, kn: Math.PI - knee };
  }
  // o: { stride (unidades locales por ciclo), duty (fracción de apoyo), hip (cadera→tobillo), bob, lift,
  //      heel/toe (giro del pie al apoyar talón y despegar punta), roll (inicio del despegue), kick (talón atrás al correr), reach }
  function footAt(u, o) {
    const half = o.stride * o.duty / 2;
    if (u < o.duty) {
      const t = u / o.duty;
      let ft = 0;
      if (t < .14) ft = -o.heel * (1 - t / .14);
      if (t > o.roll) ft = o.toe * (t - o.roll) / (1 - o.roll);
      return { x: half - t * 2 * half, y: 0, ft, ground: true };
    }
    const t = (u - o.duty) / (1 - o.duty), e = t * t * (3 - 2 * t);
    const x = -half + e * 2 * half - (o.kick || 0) * Math.sin(Math.PI * Math.min(1, t * 1.7)) * (1 - t);
    const y = -o.lift * Math.pow(Math.sin(Math.PI * t), .85) - (o.kick || 0) * .5 * Math.sin(Math.PI * Math.min(1, t * 1.7)) * (1 - t);
    return { x, y, ft: o.toe * (1 - t) * (1 - t) * 1.1 - o.heel * t * t, ground: false };
  }
  function gait(d, o, u) {
    const near = footAt(fr1(u), o), far = footAt(fr1(u + .5), o);
    const s = Math.cos(4 * Math.PI * (u - o.duty / 2));      // 1 = apoyo medio (cuerpo arriba al caminar)
    const H = o.hip + (o.run ? -o.bob * s : o.bob * s);
    const leg = f => {
      let y = H + f.y;
      if (f.ground && f.ft > 0) y -= (o.footL || 14) * Math.sin(f.ft) * .85;   // el tobillo sube al rodar sobre la punta
      const ik = ikLeg(d, f.x + (o.reach || 0), y);
      return { th: ik.th, kn: ik.kn, ft: f.ft };
    };
    const a = leg(near), b = leg(far);
    const ps = { thF: a.th, knF: a.kn, ftF: a.ft, thB: b.th, knB: b.kn, ftB: b.ft };
    ps.hy = hipH(d, ps) - (H + d.ANK);
    const half = o.stride * o.duty / 2;
    return { ps, nx: clamp(near.x / half, -1, 1), fx: clamp(far.x / half, -1, 1), bob: s };
  }
  // Pose de parada: interpola desde la zancada a la pose de reposo (asienta los pies)
  const stopFrom = (base, walkPose, n) => ({ n: n || 5, dur: .17, pose: u => kf(base, [[0, walkPose], [1, {}]], u, t => 1 - (1 - t) * (1 - t)) });

  // ===================================================================
  //  CABALLERO RÉQUIEM — acero ennegrecido, tabardo de lino con cruz,
  //  yelmo de visera afilada con brasas en la rendija
  // ===================================================================
  const KD = { TL: 38, SL: 38, ANK: 7.4, UL: 28, FL: 25, sh: [0, -45], neck: [2, -55], cape: [-12, -52], headH: 30, eye: [9, -14] };
  // o: { kind (material), tab: colores del tabardo, cross, helm: 'armet'|'horned', weapon: 'sword'|'mace', tower }
  function paintKnight(k, o) {
    o = o || {};
    const S = {}, MK = o.kind || 'black';
    D.setTrim(o.trim === undefined ? '#9a7434' : o.trim);   // ribete de bronce envejecido
    const TAB = o.tab || { base: '#c2bba8', hi: '#f6f2e6', lo: '#6c665a', back: ['#7c776a', '#a8a294', '#2e2b26'], dirt: .32 };
    S.torso = part([-21, -64, 26, 12], k, g => {
      const body = P('M -12 8 C -14 -2 -14 -10 -12 -16 C -15 -24 -18 -34 -17 -42 C -16 -50 -12 -55 -6 -57 C 0 -59 8 -58 12 -55 C 19 -50 24 -42 24 -33 C 24 -25 19 -19 14 -15 C 15 -9 16 -2 14 8 Z');
      g.save(); g.fillStyle = '#121318'; g.fill(body); g.clip(body); mail(g, [-18, -60, 25, 9], 1.6, 3, '170,180,200'); inner(g, body, 3, 'rgba(0,0,0,.85)', 0, 0); g.restore(); outline(g, body, .9);
      metal(g, P('M -12 -16 C -15 -24 -17.6 -34 -16.6 -42 C -15.6 -49 -12 -54 -6 -56.6 L 0 -56 C -3.6 -46 -4 -30 -2.6 -16 C -6 -15 -9 -15 -12 -16 Z'), [-18, -57, 0, -15],
        { kind: MK, axis: [-18, 0, 0, 0], seed: 21, scr: 10, hot: [[-10, -44, 2, 8, .3]] });
      metal(g, P('M -5 -56.6 C 4 -59.4 14 -55 20 -47 C 24.6 -40 24.6 -30 20.4 -23 C 18 -19 15.6 -16.6 13.4 -15 C 6 -15.6 -1 -16 -4.4 -16 C -6 -30 -6.6 -44 -5 -56.6 Z'), [-7, -60, 25, -15], {
        kind: MK, axis: [-6, -52, 25, -30], seed: 22, scr: 24, hz: .5,
        hot: [[14, -44, 3.6, 8, .6, -.35], [20, -32, 1.4, 5, .4, -.15], [4, -54, 5, 1.4, .35], [8, -22, 5, 1.2, .25]],
        grooves: ['M 4 -58 C 15 -51 21 -40 18 -26 C 17 -21 15 -18 13.4 -15.2', 'M -4 -24 C 3 -22.6 10 -20.6 16 -17.6'],
        paint: gg => {
          if (o.cross === false) return;
          const cr = P('M 8.6 -50 L 11.6 -50.4 L 12 -42 L 18.6 -42.6 L 18.4 -39.4 L 12.1 -39 L 12.6 -27 L 9.6 -26.8 L 9.4 -39 L 3.6 -38.8 L 3.8 -42 L 9.2 -42.2 Z');
          gg.save(); gg.globalAlpha = .9; gg.fillStyle = lin(gg, 0, -50, 0, -27, [[0, '#c0382a'], [1, '#6a160e']]); gg.fill(cr);
          gg.clip(cr); tex(gg, 'grime', [2, -52, 20, -25], 'multiply', .55); tex(gg, D.TEX.pores, [2, -52, 20, -25], 'destination-out', .7, 14); gg.restore();
        }
      });
      for (const [d, s] of [['M -5.6 -17 C 2 -15.6 9 -15 15 -14.6 L 14.6 -9.6 C 8 -10 1 -10.6 -6 -12 Z', 23], ['M -6.4 -12.2 C 1 -10.8 8 -10.2 14.8 -9.8 L 15 -4.8 C 8 -5.2 0 -6 -7.2 -7.2 Z', 24]])
        metal(g, P(d), [-8, -18, 16, -4], { kind: MK, axis: [0, -17, 0, -4], seed: s, scr: 6, hz: .55, rivets: [[12.6, -9.6, .7]], env: false, hot: [[9, -12, 4.6, 1, .35]] });
      leather(g, P('M -13.6 -7 C -4 -4.6 6 -3 16 -2.2 L 16.2 3.2 C 6 2.4 -4 .6 -13.8 -1.6 Z'), [-14, -7, 17, 4], { seed: 25, stitch: ['M -12.6 -5.6 C -4 -3.4 6 -1.8 15.4 -1', 'M -12.6 -2.8 C -4 -.8 6 .8 15.4 1.8'] });
      metal(g, P('M 11 -2.6 L 16.4 -2.2 L 16.4 4 L 11 3.6 Z'), [11, -3, 17, 4], { kind: 'iron', seed: 26, scr: 3, rivets: [[13.7, .7, .85]] });
      metal(g, P('M -8.6 -53.6 C -6 -61 6 -63 12 -56.6 C 9 -54.4 4 -53.6 0 -53.6 C -3.4 -53.6 -6 -53 -8.6 -53.6 Z'), [-9, -63, 12, -53],
        { kind: MK, axis: [-9, -62, 12, -53], seed: 27, scr: 6, hot: [[4, -59.6, 4, 1.2, .55]], grooves: ['M -7 -56 C -2 -60 4 -61 10 -57.6'] });
      if (!o.ornate) cloth(g, P('M -7 -59 C -13 -57 -19.4 -50 -20 -42 L -19.6 -33.6 L -17.6 -37.4 L -16.6 -31.6 L -14.6 -35.6 L -12.6 -30.6 L -11.8 -38 C -10 -46 -6.6 -52.6 -1 -57.4 Z'), [-20, -60, -1, -30],
        { base: '#1a1622', hi: '#463d55', lo: '#060508', seed: 28, folds: ['M -12 -55 C -14 -49 -15 -43 -15.4 -35', 'M -7 -55 C -9 -49 -11 -44 -12.4 -37'], fw: 1.4, fhi: 'rgba(150,140,190,.2)' });
    });
    S.clothF = part([-4, -1, 21, 48], k, g => {
      const p = P('M 0 1 C 6 2.2 12 2.2 16.4 1.2 C 17.4 14 18.2 28 19.2 40 L 17.4 44 L 15.6 41 L 13.2 46.4 L 11 42.2 L 8.6 47.2 L 6.2 43 L 4 46.4 L 2 42.4 L -.6 45.2 L -2.2 40 C -1.6 28 -1 14 0 1 Z');
      cloth(g, p, [-3, 0, 20, 47], {
        base: TAB.base, hi: TAB.hi, lo: TAB.lo, seed: 31 + (o.seed || 0), dirt: TAB.dirt, grime: .3, axis: [19, 2, -2, 40],
        folds: ['M 4.6 5 C 4.2 18 3.6 30 3 43', 'M 11.6 5 C 12 18 12.6 30 13.4 43', 'M 8 22 C 8.2 30 8.4 37 8.6 45'], fdark: .35,
        paint: gg => {
          if (o.cross === false) return;
          const cr = P('M 7.2 8 L 10.4 8 L 10.6 15.4 L 15.4 15.4 L 15.4 18.8 L 10.7 18.8 L 11.1 33 L 7.7 33 L 7.4 18.8 L 2.6 18.8 L 2.8 15.4 L 7.3 15.4 Z');
          gg.save(); gg.globalCompositeOperation = 'multiply'; gg.fillStyle = '#c42c22'; gg.globalAlpha = .92; gg.fill(cr); gg.restore();
          gg.save(); gg.clip(cr); tex(gg, D.TEX.pores, [2, 7, 16, 34], 'destination-out', .45, 12); gg.restore();
        }
      });
    });
    S.clothB = part([-17, -1, 2, 47], k, g => {
      const p = P('M -14 1 C -9 2 -4 2.2 0 1.6 C 0 14 -.8 28 -1.6 40 L -3.6 44.4 L -5.6 40.6 L -8.2 45.4 L -10.6 41.4 L -12.8 44.6 L -15 39 C -15.6 26 -15.2 13 -14 1 Z');
      cloth(g, p, [-16, 0, 1, 46], { base: TAB.back[0], hi: TAB.back[1], lo: TAB.back[2], seed: 32, dirt: TAB.dirt, folds: ['M -10 4 C -10.6 18 -11 30 -11.6 42', 'M -5 4 C -5 18 -4.6 30 -4.4 42'], fdark: .4 });
    });
    // --- yelmo: armet con cresta en aleta y visera afilada ---
    S.head = part([-14, -34, 21, 4], k, g => {
      metal(g, P('M -9 -20.6 C -7 -28 0 -32.4 7.6 -29.4 C 3 -29.2 -2 -27.6 -5.6 -23.4 Z'), [-9, -33, 8, -20], { kind: MK, axis: [-9, -30, 8, -22], seed: 40, scr: 4, hot: [[0, -28, 4, .9, .6]] });
      const helm = P('M -9.6 0 C -12.2 -6 -12.6 -14 -10.4 -20 C -7.6 -26.4 0 -28.6 6 -25.4 C 9.6 -23.4 11.6 -19.4 12.4 -15.6 L 18.8 -10.2 C 15.4 -7 12.6 -4 9.4 -1.2 C 4.6 1.4 -3.6 1.8 -9.6 0 Z');
      metal(g, helm, [-13, -29, 19, 2], {
        kind: MK, axis: [-12, -24, 18, -6], seed: 42, scr: 16, hz: .48,
        hot: [[3.6, -24.6, 4.4, 1.4, .6, -.3], [10, -16, 1.1, 3.4, .45, .4], [-5.6, -18, 1.4, 5, .28]],
        grooves: ['M -9.6 -11 C -4 -12 2 -12.4 7 -12.6', 'M 1 -27.4 C 1.4 -19 1.2 -10 .6 .6'],
        rivets: [[2.6, -14, .95], [-6.4, -5, .7], [-2, -2, .65]]
      });
      metal(g, P('M 6.4 -21.6 C 9.6 -20 11.6 -17.6 12.4 -15.6 L 18.8 -10.2 C 15.4 -7 12.6 -4 9.4 -1.2 C 7.6 -6.6 6.4 -14 6.4 -21.6 Z'), [6, -22, 19, -1],
        { kind: MK, axis: [7, -19, 19, -5], seed: 43, scr: 6, hz: .55, hot: [[13.6, -9.6, 3.4, .9, .65, .6]], rivets: [[8.4, -19.4, .6]], grooves: ['M 9.6 -17.4 C 12 -14 15 -11.6 18.2 -10.4'] });
      const slit = P('M 4.6 -16.2 C 7.8 -16.8 10.8 -16 13.4 -13.8 L 12.9 -12.5 C 10.4 -14.3 7.6 -14.9 4.6 -14.7 Z');
      g.fillStyle = '#020102'; g.fill(slit);
      g.save(); g.clip(slit); g.fillStyle = lin(g, 4, 0, 14, 0, [[0, 'rgba(255,90,30,.2)'], [.65, 'rgba(255,120,40,1)'], [1, 'rgba(255,210,130,1)']]); g.fillRect(4, -18, 10, 6); g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 10.6, -14.6, 4.6, 1.8, .3, 'rgba(255,110,40,.9)', .85); g.restore();
      [[12.6, -7.6], [14.4, -8.6], [11.4, -5.6], [13.2, -6.2], [16, -9.6]].forEach(([x, y]) => { g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, .5, .72, .5, 0, TAU); g.fill(); g.fillStyle = 'rgba(210,225,250,.35)'; g.beginPath(); g.arc(x - .25, y + .55, .26, 0, TAU); g.fill(); });
    });
    S.pauldron = part([-15, -23, 16, 16], k, g => {
      metal(g, P('M -10 -5 C -12.4 -12 -12.6 -18 -10 -22 C -7.4 -16.6 -3.4 -12.6 1 -11.4 Z'), [-13, -22, 1, -5], { kind: MK, axis: [-13, -12, 1, -12], seed: 51, scr: 4, hot: [[-9, -14, .8, 3.4, .55, -.4]] });
      const L = [
        ['M -12.6 8.8 C -4 6 5 6 14.2 8.2 L 13 14 C 5 12 -3 12 -11.4 15 Z', [-13, 6, 15, 15], [[5, 9, 5, 1, .45]]],
        ['M -13.4 3.4 C -4 .6 6 .6 15 2.6 L 14.2 8.6 C 5 6.4 -4 6.4 -12.6 9.4 Z', [-14, 0, 15, 10], [[6, 3.4, 5.6, 1, .5]]],
        ['M -13 4 C -13.6 -6 -7 -12.6 1.6 -12.6 C 10 -12.6 15 -6.6 14.6 3 C 6 .6 -4 .6 -13 4 Z', [-14, -13, 15, 4], [[4, -9, 5.6, 1.8, .65], [11, -3, 1.6, 3.6, .45]]]
      ];
      L.forEach((l, i) => metal(g, P(l[0]), l[1], { kind: MK, axis: [l[1][0], l[1][1], l[1][2], l[1][3]], seed: 52 + i, scr: 9, hz: .5, hot: l[2], rivets: i < 2 ? [[-8.6, l[1][3] - 2.6, .65], [10, l[1][3] - 2.6, .65]] : [[1.6, -2, .9]] }));
    });
    S.armU = part([-9, -3, 9, 35], k, g => {
      const ml = P('M -6.6 0 C -6.8 10 -6 20 -5 28 L 5 28 C 5.8 20 6.8 10 6.6 0 Z');
      g.save(); g.fillStyle = '#121318'; g.fill(ml); g.clip(ml); mail(g, [-8, -1, 8, 29], 1.5, 61, '170,180,200'); inner(g, ml, 2.4, 'rgba(0,0,0,.85)', 0, 0); g.restore();
      metal(g, P('M -6.6 3 C -7 12 -6.2 20 -5.2 25 C -1.4 26.8 2.4 26.8 5.6 25 C 6.4 18 6.8 11 6.4 3 C 2.4 1.6 -2.4 1.6 -6.6 3 Z'), [-7, 2, 7, 27], { kind: MK, axis: [-7, 0, 7, 0], seed: 62, scr: 8, hot: [[2, 14, 1.1, 8, .5]], rivets: [[4, 5.6, .6]] });
      metal(g, P('M -6.8 24 C -7.8 28.4 -6.2 33 -1 33.8 C 3.4 34.2 7 31.4 7.4 27 C 3.4 25 -2 24.4 -6.8 24 Z'), [-8, 24, 8, 34], { kind: MK, axis: [-8, 24, 8, 34], seed: 63, scr: 4, hot: [[1.4, 27.4, 3, 1.4, .6]], rivets: [[.4, 29, .95]] });
      metal(g, P('M -5.6 25.4 C -10.4 24.2 -12.6 27.8 -11.4 32.6 C -9.2 31.4 -7 31 -4.6 31.4 Z'), [-12, 24, -4, 33], { kind: MK, axis: [-12, 24, -4, 33], seed: 64, scr: 2 });
    });
    S.armL = part([-11, -2, 9, 33], k, g => {
      metal(g, P('M -5.4 .6 C -6 7 -5.6 13 -4.6 18 L 4.6 18 C 5.6 13 6 7 5.4 .6 C 1.8 -.4 -1.8 -.4 -5.4 .6 Z'), [-6, 0, 6, 18], { kind: MK, axis: [-6, 0, 6, 0], seed: 71, scr: 9, hot: [[1.6, 8, 1, 6, .55]], grooves: ['M 3 1 C 3.4 7 3.2 12 2.8 17'] });
      metal(g, P('M -6.6 16 L -10.6 13.6 L -7 19 Z'), [-11, 13, -6, 19], { kind: MK, seed: 72, scr: 0, env: false });
      metal(g, P('M -6.4 14.4 C -7.6 16.6 -7.6 19 -7 21.2 L 7.2 21.2 C 7.8 19 7.6 16.6 6.5 14.4 C 2.2 13.4 -2.2 13.4 -6.4 14.4 Z'), [-8, 13.4, 8, 21.2], { kind: MK, axis: [0, 13.4, 0, 21.2], seed: 73, scr: 4, hot: [[1, 16, 5.6, 1, .55]], rivets: [[-4, 17.6, .6], [4, 17.6, .6]] });
      metal(g, P('M -5.8 20 C -6.8 23.2 -6.6 27.6 -5.2 30.6 C -2.4 32.4 2.8 32.4 5.8 30.6 C 7.2 27.4 7.4 23.2 6.8 20 Z'), [-7, 20, 8, 32], { kind: MK, axis: [-7, 20, 8, 32], seed: 74, scr: 4, hot: [[2, 22.6, 3.4, 1, .55], [4.6, 28.4, 1.6, .8, .45]], grooves: ['M -5 24.6 C -1 25.4 3 25.4 6.6 24.4', 'M -4.6 27.8 C -1 28.6 3 28.6 6 27.8'] });
    });
    S.thigh = part([-11, -4, 12, 44], k, g => {
      cloth(g, P('M -9.4 -2 C -10.4 10 -8.2 26 -7 38 L 7 38 C 8.2 26 10.4 10 9.4 -2 Z'), [-10, -2, 10, 38], { base: '#1c1922', hi: '#363042', lo: '#060508', seed: 81, weave: .5, folds: ['M -3 2 C -3 14 -2.6 26 -2.4 36'], fw: 1.2 });
      metal(g, P('M -6.6 1 C -8.4 12 -7.6 24 -6 33 C -1.6 35 3.6 35 7.4 33 C 8.6 24 9.4 12 8.4 1 C 3.6 -1 -2 -1 -6.6 1 Z'), [-8, -1, 9, 35], { kind: MK, axis: [-8, 0, 9, 0], seed: 82, scr: 12, hot: [[4, 14, 1.5, 9, .55], [-3, 20, 1, 6, .22]], grooves: ['M 5.4 2 C 6.4 13 6.2 23 5 32'], rivets: [[-3.4, 4, .75], [6, 3.8, .75]] });
      metal(g, P('M -5.8 31.4 C -6.8 36 -5 41.4 0 42.8 C 5.4 43.4 9.4 40 9.4 35 C 5.4 32.4 -1 31.2 -5.8 31.4 Z'), [-7, 31, 10, 43], { kind: MK, axis: [-7, 31, 10, 43], seed: 83, scr: 5, hot: [[3.4, 35, 2.8, 1.6, .7]], rivets: [[1.8, 37.6, 1]] });
      metal(g, P('M 7.4 33.4 C 11.6 32.2 13.6 35.6 12 39.8 C 10.4 38.8 9.2 38.2 8 38.6 Z'), [7, 32, 14, 40], { kind: MK, axis: [7, 32, 14, 40], seed: 84, scr: 2 });
    });
    S.shin = part([-9, -3, 8, 41], k, g => {
      metal(g, P('M -6.4 1 C -8.4 8 -7.8 17 -5.8 25 C -4.6 31 -4.2 35 -4.3 38.6 L 4.4 38.6 C 4.6 33 5.6 26 6.4 18 C 6.8 11 7 5 6.2 1 C 2.4 -.8 -2.4 -.8 -6.4 1 Z'), [-8, -1, 7, 39], {
        kind: MK, axis: [-8, 0, 7, 0], seed: 91, scr: 14, hot: [[4, 10, 1.3, 8, .65], [3, 26, 1, 6, .45]], grooves: ['M 4.8 2 C 5.6 12 5.2 24 3.4 37'], rivets: [[-4, 4, .65]]
      });
    });
    S.foot = part([-11, -4, 21, 8], k, g => {
      metal(g, P('M -6 -2.6 C -7.6 1.6 -7.6 5.4 -6.4 7.4 L 15 7.4 C 18 7 19.8 5.8 20.4 4.6 C 16 3 10 1.4 5.6 -.4 C 2.4 -2.4 -2.4 -3.4 -6 -2.6 Z'), [-8, -3.4, 21, 7.4], {
        kind: MK, axis: [0, -3, 0, 7.4], seed: 95, scr: 6, hz: .6, hot: [[9, 1.8, 4.6, .9, .6, .25], [-1, -1.4, 3.4, .9, .45]],
        grooves: ['M 2 -1 C 2.6 2 2.7 4.8 2.5 7.2', 'M 6.8 .8 C 7.2 3 7.3 5.2 7.2 7.2', 'M 11.6 2.4 C 11.9 4.2 12 5.8 11.9 7.2']
      });
      metal(g, P('M -6.6 2.6 L -10.6 1.6 L -6.6 4.6 Z'), [-11, 1, -6, 5], { kind: MK, seed: 96, scr: 0, env: false });
      g.fillStyle = 'rgba(0,0,0,.85)'; g.fillRect(-6.4, 6.8, 21, 1);
    });
    S.sword = cpart([-16, -13, 106, 13], k, g => {
      const blade = P('M 10.6 -3 L 90 -2.3 L 104.4 0 L 90 2.3 L 10.6 3 Z');
      g.save(); g.fillStyle = '#6d7686'; g.fill(blade); g.clip(blade);
      fillGrad(g, blade, lin(g, 0, -3, 0, 3, [[0, '#f2f6ff'], [.12, '#8e98aa'], [.3, '#3b414e'], [.48, '#d6deeb'], [.52, '#9aa3b4'], [.7, '#262a33'], [.88, '#5a6272'], [1, '#c8d0de']]));
      fillGrad(g, blade, lin(g, 10, 0, 104, 0, [[0, 'rgba(0,0,0,.35)'], [.2, 'rgba(0,0,0,0)'], [.55, 'rgba(160,185,240,.22)'], [.6, 'rgba(255,255,255,.35)'], [.66, 'rgba(160,185,240,.1)'], [1, 'rgba(0,0,0,.25)']]));
      g.fillStyle = 'rgba(10,12,18,.65)'; g.fill(P('M 13 -.7 L 72 -.45 L 74 0 L 72 .45 L 13 .7 Z'));
      tex(g, 'streak', [10, -4, 105, 4], 'overlay', .3, 30);
      scratches(g, [12, -3, 100, 3], 26, 101, { ang: 0, spread: .5, len: 7, rgb: '255,255,255', a: .5, w: .18 });
      g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(120,170,255,.55)'; g.lineWidth = .35;
      g.stroke(P('M 16 -1.4 l 1.2 1.4 l -1.2 1.4 M 20 -1.4 v 2.8 M 20 0 l 1.4 -1.2 M 24 1.4 l 1 -2.8 l 1 2.8 M 29 -1.4 c 1 1 1 1.8 0 2.8 M 33 -1.4 l 1.6 2.8 M 34.6 -1.4 l -1.6 2.8'));
      ellipseGlow(g, 25, 0, 12, 2, 0, 'rgba(90,140,255,.35)', .7); g.restore();
      g.restore();
      g.save(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = .3; g.beginPath(); g.moveTo(14, -2.75); g.lineTo(90, -2.1); g.lineTo(103.6, -.05); g.stroke(); g.restore();
      outline(g, blade, .7);
      leather(g, P('M -9.8 -1.6 L 6.6 -1.8 L 6.6 1.8 L -9.8 1.6 Z'), [-10, -2, 7, 2], { base: '#1e130d', hi: '#4a3020', seed: 102, paint: gg => { gg.strokeStyle = 'rgba(0,0,0,.7)'; gg.lineWidth = .4; for (let x = -9; x < 7; x += 1.6) { gg.beginPath(); gg.moveTo(x, -1.8); gg.lineTo(x + 1.2, 1.8); gg.stroke(); } } });
      metal(g, P('M 6 -2.4 L 9.4 -2.6 L 9.6 -9 C 9.8 -11.2 11.8 -12.6 13 -11.2 C 11.2 -10.6 10.8 -9.6 11 -8 L 11 -2.6 L 11 2.6 L 11 8 C 10.8 9.6 11.2 10.6 13 11.2 C 11.8 12.6 9.8 11.2 9.6 9 L 9.4 2.6 L 6 2.4 Z'), [6, -12.6, 13.4, 12.6], { kind: 'iron', axis: [6, -12, 13, -12], seed: 103, scr: 4, hot: [[10, -6, .6, 3, .6], [10, 5, .6, 2, .4]] });
      metal(g, P('M -15 0 C -15 -3.4 -12.8 -4.4 -11 -3.2 L -9.6 -1.4 L -9.6 1.4 L -11 3.2 C -12.8 4.4 -15 3.4 -15 0 Z'), [-15, -4.4, -9.6, 4.4], { kind: 'iron', axis: [-15, -4, -10, 4], seed: 104, scr: 2, hot: [[-13, -1.6, 1, .8, .7]] });
      g.save(); g.fillStyle = rad(g, -12.6, -.6, .1, -12.4, 0, 1.4, [[0, '#ff9a80'], [.4, '#a01818'], [1, '#2a0406']]); g.beginPath(); g.arc(-12.4, 0, 1.3, 0, TAU); g.fill(); g.restore();
    });
    S.shield = part([-15, -25, 15, 25], k, g => {
      const sh = P('M -12.4 -21.6 C -4 -24.2 4 -24.2 12.4 -21.6 C 12.9 -6 10.2 8.4 0 22.6 C -10.2 8.4 -12.9 -6 -12.4 -21.6 Z');
      metal(g, sh, [-13, -24, 13, 23], {
        kind: MK, axis: [-13, 0, 13, 0], seed: 111, scr: 24, scrLen: 7, hot: [[4, -12, 3, 9, .35, .1]],
        paint: gg => {
          const cr = P('M -1.8 -19 L 1.8 -19 L 1.8 -7 L 9.4 -7 L 9.2 -3.4 L 1.8 -3.4 L 1.6 16 L -1.6 16 L -1.8 -3.4 L -9.2 -3.4 L -9.4 -7 L -1.8 -7 Z');
          gg.save(); gg.globalAlpha = .9; gg.fillStyle = lin(gg, 0, -19, 0, 16, [[0, '#b8382a'], [1, '#5a120c']]); gg.fill(cr); gg.clip(cr); tex(gg, D.TEX.pores, [-10, -20, 10, 17], 'destination-out', .9, 10); gg.restore();
        }
      });
      g.save(); g.lineWidth = 2; g.strokeStyle = lin(g, -12, -20, 12, 20, [[0, '#a2aaba'], [.5, '#2a2e36'], [1, '#6a7080']]); g.stroke(sh); g.restore();
      outline(g, sh, .9);
      [[-9.6, -19.4], [0, -21.4], [9.6, -19.4], [-9, 2], [9, 2], [0, 18.6]].forEach(r => rivet(g, r[0], r[1], .9));
    });
    // Escudo de caballero oscuro en vista tres cuartos: forma de escudo gótico (heater) alargado y abombado,
    // canto grueso visible detrás, acero negro con campo carmesí, ribete de oro y blasón (corona y gema)
    S.shieldSide = part([-11, -35, 17, 36], k, g => {
      const edge = P('M -8 -29.4 L -4 -31 C -5.4 -8 -3.6 14 2.5 33 L -.6 32.6 C -7 14 -9.4 -8 -8 -29.4 Z');
      metal(g, edge, [-9.4, -31, 2.5, 33], { kind: 'iron', axis: [-9.4, 0, -3, 0], seed: 113, scr: 6, env: false, trim: null, hot: [[-6.4, -10, .6, 10, .35]] });
      g.save(); g.clip(edge); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill(edge); g.restore();
      const face = P('M -4 -31 C 2 -32.4 8 -31.4 13 -28.6 C 14.6 -8 12 13 2.5 33 C -3.6 14 -5.4 -8 -4 -31 Z');
      metal(g, face, [-5.4, -32.4, 14.6, 33], {
        kind: MK, axis: [-5, -10, 14.6, 10], seed: 115, scr: 18, scrLen: 6, trim: null,
        hot: [[10.6, -12, 1.3, 12, .55, .06], [-1.4, 4, .8, 10, .25]],
        paint: gg => {
          const field = P('M -1.4 -27.4 C 3 -28.4 7.4 -27.8 10.8 -25.6 C 11.8 -8 9.6 10 2.6 27.4 C -1.8 11 -2.8 -8 -1.4 -27.4 Z');
          gg.save(); gg.fillStyle = lin(gg, -2, -28, 12, 28, [[0, '#a8182a'], [.55, '#5a0812'], [1, '#2a0408']]); gg.fill(field); gg.clip(field);
          tex(gg, 'grime', [-3, -29, 12, 28], 'multiply', .5); tex(gg, D.TEX.pores, [-3, -29, 12, 28], 'destination-out', .35, 10);
          ellipseGlow(gg, 8.6, -12, 1.6, 10, .06, 'rgba(255,120,120,.6)', .35);
          gg.restore();
          gg.save(); gg.lineWidth = 1.1; gg.strokeStyle = 'rgba(0,0,0,.75)'; gg.stroke(field); gg.restore();
          D.gild(gg, field, .55);
        }
      });
      // ribete de oro alrededor de la cara
      g.save(); g.lineWidth = 2.2; g.strokeStyle = 'rgba(14,8,2,.9)'; g.stroke(face);
      g.lineWidth = 1.5; g.strokeStyle = lin(g, -4, -31, 13, 33, [[0, '#ffe8a8'], [.35, '#c8963a'], [.7, '#6a4416'], [1, '#b08440']]); g.stroke(face);
      g.lineWidth = .4; g.strokeStyle = 'rgba(255,240,190,.7)'; g.translate(-.3, -.3); g.stroke(face); g.restore();
      outline(g, face, .7); outline(g, edge, .7);
      // blasón: corona dorada, gema y espiga; volutas a los lados (comprimido por la perspectiva)
      g.save(); g.translate(5, -9); g.scale(.78, 1);
      goldFill(g, 'M -3.4 -6.2 L -3 -10.4 L -1.6 -7.4 L 0 -12 L 1.6 -7.4 L 3 -10.4 L 3.4 -6.2 C 2.2 -5.4 -2.2 -5.4 -3.4 -6.2 Z', [-3.4, -12, 3.4, -5.4]);
      goldFill(g, 'M 0 4 L -1.2 14 L 0 18 L 1.2 14 Z', [-1.2, 4, 1.2, 18]);
      D.gild(g, D.curl(-4.6, 0, 3.6, -1, 0), .6); D.gild(g, D.curl(4.6, 0, 3.6, 1, Math.PI), .6);
      D.gem(g, 0, 0, 2.4);
      g.restore();
      [[-2.2, -28.6], [11.2, -26.6], [12, -4], [-3.2, -4], [2.6, 29.4]].forEach(r => rivet(g, r[0], r[1], .75, { hi: '#fff0c0', mid: '#a07a40', lo: '#1c1206' }));
    });
    S.axe = part([-9, -16, 13, 9], k, g => {
      leather(g, P('M -1.2 -11 L 1.2 -11 L 1.4 8 L -1.4 8 Z'), [-1.5, -11, 1.5, 8], { base: '#3a2416', hi: '#6a4a30', seed: 121 });
      metal(g, P('M -1.6 -13.4 L 2 -12.6 C 5.6 -13.4 9 -15.6 11.6 -15 C 12.4 -10.6 12.4 -5.6 11.2 -1.6 C 8.6 -2.6 5.6 -4.4 2 -5.2 L -1.6 -5.2 C -3.6 -7.2 -3.6 -11.4 -1.6 -13.4 Z'), [-3.6, -15.6, 12.4, -1.6], { kind: 'steel', axis: [-3, -15, 12, -2], seed: 122, scr: 6, hot: [[9.6, -9, .7, 4, .7]] });
      g.save(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = .35; g.beginPath(); g.moveTo(11.4, -14.6); g.quadraticCurveTo(12.2, -9, 11, -2); g.stroke(); g.restore();
    });
    if (o.helm === 'horned') S.head = part([-24, -44, 22, 4], k, g => {
      // gran yelmo cerrado con cuernos retorcidos y fuego espectral
      const horn = (d, bx, s) => organic(g, P(d), bx, { base: '#3a3024', hi: '#8a7a5a', lo: '#0e0a06', seed: s, grain: .6, cracks: 8, ao: .8, rim: 'rgba(255,240,200,.3)',
        paint: gg => { gg.strokeStyle = 'rgba(0,0,0,.45)'; gg.lineWidth = .5; for (let i = 0; i < 9; i++) { gg.beginPath(); gg.moveTo(bx[0] + i * 2.4, bx[1]); gg.lineTo(bx[0] + i * 2.4 + 3, bx[3]); gg.stroke(); } } });
      horn('M -8 -22 C -14 -26 -20 -30 -22.6 -40 C -18 -34 -12 -32 -6 -28 Z', [-23, -41, -5, -21], 131);
      const helm = P('M -11 1 C -12 -8 -12.4 -18 -11 -24 C -7 -28.6 5 -29.4 10.6 -25.6 C 12.6 -18 13 -8 12 1 C 4 3 -4 3 -11 1 Z');
      metal(g, helm, [-12.4, -29.4, 13, 3], { kind: MK, axis: [-12, -20, 13, -20], seed: 132, scr: 20, rust: o.kind === 'rust' ? .7 : 0, hot: [[6, -14, 1.4, 9, .4]], grooves: ['M 1 -28.6 C 1.4 -18 1.4 -8 1 2.4', 'M -11.4 -4 C -4 -3 4 -3 12.4 -4.4'], rivets: [[-8, -21, .8], [-8, -1.4, .8], [9.6, -1.8, .8], [6, -21.6, .8]] });
      const slit = P('M -1 -15.6 L 12.4 -16.4 L 12.4 -13.4 L -1 -12.8 Z');
      g.fillStyle = '#010204'; g.fill(slit);
      g.save(); g.globalCompositeOperation = 'lighter'; g.clip(slit); g.fillStyle = lin(g, -1, 0, 13, 0, [[0, 'rgba(60,110,200,.12)'], [1, 'rgba(150,180,225,.55)']]); g.fillRect(-2, -17, 15, 5); g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 9, -14.6, 4.2, 1.6, 0, 'rgba(110,150,210,.5)', .45);   // brillo frío y apagado tras la mirilla (era un neón azul) g.restore();
      horn('M 4 -24 C 10 -30 16 -32 17.4 -42 C 20 -34 16 -26 9 -21.6 Z', [3, -43, 20, -21], 133);
    });
    if (o.weapon === 'mace') S.sword = cpart([-14, -13, 70, 13], k, g => {
      leather(g, P('M -12 -1.8 L 50 -1.6 L 50 1.6 L -12 1.8 Z'), [-12, -2, 50, 2], { base: '#2a1a10', hi: '#5a4028', seed: 141 });
      metal(g, P('M -13.6 0 C -13.6 -3 -11.6 -3.8 -10 -2.6 L -10 2.6 C -11.6 3.8 -13.6 3 -13.6 0 Z'), [-14, -4, -10, 4], { kind: 'iron', seed: 142, scr: 2 });
      const fl = P('M 48 -3 L 52 -11.6 L 58 -11.6 L 64 -6 L 68 0 L 64 6 L 58 11.6 L 52 11.6 L 48 3 Z');
      metal(g, fl, [48, -12, 68, 12], { kind: 'iron', axis: [48, -12, 68, 12], seed: 143, scr: 10, rust: .6, hot: [[58, -6, 4, 1.2, .5]], grooves: ['M 52 -11 L 56 0 L 52 11', 'M 58 -11 L 60 0 L 58 11'] });
      rivet(g, 58, 0, 1.6);
    });
    if (o.tower) S.shield = part([-17, -36, 17, 34], k, g => {
      const sh = P('M -14 -32 C -5 -34.6 5 -34.6 14 -32 L 14.6 18 C 12 24 6 29 0 32 C -6 29 -12 24 -14.6 18 Z');
      metal(g, sh, [-15, -35, 15, 32], { kind: 'rust', axis: [-15, 0, 15, 0], seed: 151, scr: 30, scrLen: 9, rust: .8, hot: [[5, -14, 3, 12, .3]],
        // blasón de campo granate con un cheurón de hueso, la pintura gastada hacia los bordes (antes un picado fino a
        // escala 12 recortado en la pintura, que se leía como papel de lija)
        paint: gg => {
          const field = P('M -9 -26 L 9 -26 L 9 -2 C 9 10 4 18 0 22 C -4 18 -9 10 -9 -2 Z');
          gg.save(); gg.clip(field); gg.globalAlpha = .7; gg.fillStyle = '#5a1216'; gg.fillRect(-10, -27, 20, 50);
          gg.globalAlpha = .5; gg.fillStyle = '#a89a80'; gg.fill(P('M -9.4 4 L 0 -8 L 9.4 4 L 9.4 10 L 0 -2 L -9.4 10 Z'));
          gg.restore();
          inner(gg, field, 2.4, 'rgba(26,12,8,.75)', 0, 0);
        } });
      g.save(); g.lineWidth = 2.4; g.strokeStyle = lin(g, -14, -30, 14, 30, [[0, '#8a7a66'], [.5, '#2a1e16'], [1, '#5a4a3a']]); g.stroke(sh); g.restore();
      outline(g, sh, 1);
      for (let y = -28; y <= 22; y += 10) { rivet(g, -11.6, y, 1, { hi: '#c8a888', mid: '#6a4a36', lo: '#140c08' }); rivet(g, 11.6, y, 1, { hi: '#c8a888', mid: '#6a4a36', lo: '#140c08' }); }
      rivet(g, 0, -4, 2.4, { hi: '#c8a888', mid: '#6a4a36', lo: '#140c08' });
    });
    if (o.ornate) { ornateKnight(S, k, MK); if (o.flashy) flashyExtras(S, k); }
    D.setTrim(null);
    return S;
  }

  // ===================================================================
  //  ARMADURA DE GALA DEL CABALLERO OSCURO (solo el protagonista y el Rey Réquiem):
  //  yelmo con cuernos, cresta dentada y penacho carmesí; hombreras con pinchos,
  //  roseta y filigrana de oro; peto con blasón; escarcelas de acero en lugar del tabardo
  // ===================================================================
  function goldFill(g, d, bx) {
    const p = typeof d === 'string' ? P(d) : d;
    g.save(); g.fillStyle = 'rgba(8,4,0,.8)'; g.translate(.2, .4); g.fill(p); g.translate(-.2, -.4);
    g.fillStyle = lin(g, bx[0], bx[1], bx[2], bx[3], [[0, '#fff0b8'], [.3, '#e0b050'], [.65, '#8a5a1c'], [1, '#3a2208']]); g.fill(p);
    g.clip(p); tex(g, 'grime', bx, 'multiply', .3); g.restore();
    g.save(); g.strokeStyle = 'rgba(30,16,4,.9)'; g.lineWidth = .35; g.stroke(p); g.restore();
  }
  function ornateKnight(S, k, MK) {
    const { gild, curl, gem, paintOn } = D;
    // --- yelmo ---
    S.head = part([-30, -54, 24, 6], k, g => {
      cloth(g, P('M -1 -29 C -9 -34.6 -19 -33 -25.6 -24 C -28.6 -18 -28.4 -10 -26 -3 L -24.2 -8.6 L -22.4 -2.4 L -21.2 -10.6 L -18.6 -5 C -17.6 -13 -14 -21 -5 -25 Z'), [-29, -35, 0, -2],
        { base: '#5a0a12', hi: '#c8303c', lo: '#160204', seed: 44, folds: ['M -6 -28 C -14 -27 -20 -21 -23 -8', 'M -10 -30 C -18 -29 -24 -21 -26 -10'], fw: 1, fhi: 'rgba(255,140,140,.25)' });
      const hornD = 'M -5 -21 C -13 -22 -21 -27 -23.6 -36 C -25 -42 -23 -48 -18.6 -51.6 C -20 -46.6 -20 -41.4 -18 -37 C -15.4 -31.4 -10 -28.4 -3 -27 Z';
      g.save(); g.translate(4.4, -1.6);
      metal(g, P(hornD), [-25, -52, -3, -21], { kind: MK, axis: [-25, -52, -3, -21], seed: 45, scr: 3, hot: [[-20, -40, .8, 4, .3, -.4]] });
      g.fillStyle = 'rgba(4,4,12,.5)'; g.fill(P(hornD)); g.restore();
      metal(g, P('M -9.4 -19 L -8.6 -29 L -5.4 -25.8 L -3.6 -35 L -.6 -28.4 L 1.6 -38.6 L 3.8 -29.2 L 6.8 -33.8 L 7.4 -25.4 L 6 -21 Z'), [-9.4, -39, 7.6, -19],
        { kind: MK, axis: [-9, -38, 8, -20], seed: 46, scr: 4, hot: [[1.6, -32, .6,3, .6]] });
      const helm = P('M -9.6 0 C -12.2 -6 -12.6 -14 -10.4 -20 C -7.6 -26.4 0 -28.6 6 -25.4 C 9.6 -23.4 11.6 -19.4 12.4 -15.6 L 18.8 -10.2 C 15.4 -7 12.6 -4 9.4 -1.2 C 4.6 1.4 -3.6 1.8 -9.6 0 Z');
      metal(g, helm, [-13, -29, 19, 2], {
        kind: MK, axis: [-12, -24, 18, -6], seed: 42, scr: 14, hz: .48,
        hot: [[3.6, -24.6, 4.4, 1.4, .6, -.3], [10, -16, 1.1, 3.4, .45, .4], [-5.6, -18, 1.4, 5, .28]],
        rivets: [[-6.4, -5, .7], [-2, -2, .65]]
      });
      metal(g, P('M 6.4 -21.6 C 9.6 -20 11.6 -17.6 12.4 -15.6 L 18.8 -10.2 C 15.4 -7 12.6 -4 9.4 -1.2 C 7.6 -6.6 6.4 -14 6.4 -21.6 Z'), [6, -22, 19, -1],
        { kind: MK, axis: [7, -19, 19, -5], seed: 43, scr: 6, hz: .55, hot: [[13.6, -9.6, 3.4, .9, .65, .6]], grooves: ['M 9.6 -17.4 C 12 -14 15 -11.6 18.2 -10.4'] });
      // filigrana de oro: nervio central, banda de la frente, borde de la visera y volutas en la carrillera
      gild(g, 'M .8 -27.6 C 1.3 -19 1.1 -10 .5 .4', .75);
      gild(g, 'M -10.8 -12.2 C -4 -13 2 -13.4 6.4 -13.2', .7);
      gild(g, 'M 6.8 -21.4 C 7.2 -13 7.9 -6 9.6 -1.6', .6);
      gild(g, curl(-4.6, -6.4, 3.4, 1, -1.2), .5); gild(g, curl(-6.6, -18.6, 2.6, -1, 1.6), .5); gild(g, curl(3.6, -6.2, 2.2, -1, 2.4), .45);
      // rendija de la visera con brasas carmesí
      const slit = P('M 4.6 -16.2 C 7.8 -16.8 10.8 -16 13.4 -13.8 L 12.9 -12.5 C 10.4 -14.3 7.6 -14.9 4.6 -14.7 Z');
      g.fillStyle = '#020102'; g.fill(slit);
      g.save(); g.clip(slit); g.fillStyle = lin(g, 4, 0, 14, 0, [[0, 'rgba(120,8,18,.2)'], [.6, 'rgba(196,26,34,.85)'], [1, 'rgba(236,120,96,.9)']]); g.fillRect(4, -18, 10, 6); g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 10.6, -14.6, 3.6, 1.3, .3, 'rgba(255,30,50,.9)', .32); g.restore();
      [[12.6, -7.6], [14.4, -8.6], [11.4, -5.6], [13.2, -6.2], [16, -9.6]].forEach(([x, y]) => { g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, .5, .72, .5, 0, TAU); g.fill(); });
      // cuerno cercano con anillas de oro
      metal(g, P(hornD), [-25, -52, -3, -21], { kind: MK, axis: [-25, -52, -3, -21], seed: 47, scr: 4, hot: [[-21.4, -41, .9, 5, .55, -.35], [-11, -25.6, 3, .8, .4, -.3]] });
      gild(g, 'M -9.4 -21.2 C -10.2 -23.4 -9.6 -26 -7.8 -27.8', .95); gild(g, 'M -17.6 -26 C -18 -28 -16.8 -30 -14.6 -31', .85); gild(g, 'M -22.2 -35.4 C -21.8 -37.2 -20.4 -38.2 -18.6 -38', .7);
    });
    // --- hombrera con pinchos ---
    S.pauldron = part([-25, -31, 21, 21], k, g => {
      [['M -13.4 -3 L -23.6 -15.6 L -9.4 -9.6 Z', 150], ['M -9.4 -9.6 L -16.4 -27 L -3.6 -12.6 Z', 151], ['M -3 -13 L -5.6 -29.4 L 3 -13.6 Z', 152]]
        .forEach(([d, s]) => metal(g, P(d), [-24, -30, 3, -3], { kind: MK, axis: [-24, -20, 3, -20], seed: s, scr: 2, hot: [[-10, -15, .6, 4, .5, -.6]] }));
      const L = [
        ['M -16 12.4 C -6 9 6 9 17.4 11.6 L 16 18.6 C 6 16 -4 16 -14.6 19.4 Z', [-16, 9, 18, 20]],
        ['M -16.8 5.4 C -6 2 7 2 18.2 4.6 L 17.4 11.8 C 6 9.4 -5 9.4 -16 12.8 Z', [-17, 2, 19, 13]],
        ['M -16.4 6 C -17.2 -7 -8.6 -15.6 1.6 -15.6 C 12 -15.6 18.6 -7.6 18 4.8 C 7 2.2 -5 2.2 -16.4 6 Z', [-17.2, -15.6, 18.6, 6]]
      ];
      L.forEach((l, i) => metal(g, P(l[0]), l[1], { kind: MK, axis: l[1], seed: 153 + i, scr: 9, hz: .5,
        hot: i === 2 ? [[5, -10, 6, 2, .65], [13, -3, 1.8, 4, .45]] : [[6, l[1][1] + 3, 6, 1, .45]], rivets: i < 2 ? [[-11, l[1][3] - 3.6, .7], [13, l[1][3] - 3.6, .7]] : null }));
      gild(g, 'M -14.6 17.2 C -4 14 6 14 15.6 16.4', .6); gild(g, 'M -15.4 10.8 C -5 7.4 6 7.4 16.8 9.8', .6);
      gild(g, 'M -14.4 3.2 C -14.6 -6 -8 -13 1.6 -13.2 C 11 -13.2 16.4 -6.6 15.8 2.6', .7);
      gild(g, curl(-6.4, -4.6, 4.2, 1, Math.PI * .9), .55); gild(g, curl(9.6, -4.6, 4.2, -1, .2), .55);
      goldFill(g, 'M 1.6 -12 L 3.1 -7.6 L 7.6 -6 L 3.1 -4.4 L 1.6 0 L .1 -4.4 L -4.4 -6 L .1 -7.6 Z', [-4.4, -12, 7.6, 0]);
      gem(g, 1.6, -6, 1.5, '#7a0814', 0);
    });
    // --- escarcelas (sustituyen al tabardo) ---
    const tasset = (dx, flip, seed) => g => {
      const X = x => flip ? -x + dx : x + dx;
      const lame = (pts, bx, i) => {
        const d = pts.replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (m, a, b) => `${X(+a).toFixed(2)} ${b}`);
        const b2 = [Math.min(X(bx[0]), X(bx[2])), bx[1], Math.max(X(bx[0]), X(bx[2])), bx[3]];
        metal(g, P(d), b2, { kind: MK, axis: [b2[0], b2[1], b2[2], b2[3]], seed: seed + i, scr: 6, hz: .5, hot: [[X(6), bx[1] + 3, 5, 1, .45]], rivets: [[X(10.4), bx[1] + 3.4, .6]] });
      };
      lame('M -5 13.6 C 2 15 8 15 14.4 13.6 L 14.4 20.6 C 10 24 0 24 -5 20.6 Z', [-5, 13.6, 14.4, 24], 2);
      lame('M -4.6 6.6 C 2 8 8 8 13.8 6.6 L 14.4 15 C 8 16.4 2 16.4 -5 15 Z', [-5, 6.6, 14.4, 16.4], 1);
      lame('M -4 -1 C 2 .6 8 .8 13 -.4 L 13.8 8 C 8 9.4 2 9.4 -4.4 8 Z', [-4.4, -1, 13.8, 9.4], 0);
      const gl = d => gild(g, d.replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (m, a, b) => `${X(+a).toFixed(2)} ${b}`), .55);
      gl('M -4.4 20.4 C 0 23 10 23 14 20.4'); gl('M -4.4 14.6 C 2 15.8 8 15.8 14 14.6'); gl('M -3.8 7.6 C 2 8.8 8 8.8 13.4 7.6');
      if (!flip) { gild(g, curl(X(4.6), 3.6, 2.2, 1, 0), .45); }
    };
    S.clothF = part([-6, -2, 16, 25], k, tasset(0, false, 160));
    S.clothB = part([-17, -2, 6, 25], k, tasset(-2, true, 164));
    // --- peto: blasón dorado con gema, volutas y ribete del cuello ---
    paintOn(S.torso, [-21, -64, 26, 12], g => {
      gild(g, 'M -3 -55.4 C 6 -58 13.6 -54 19 -46.4', .7);
      gild(g, 'M 13.2 -34 C 13.6 -28 13.4 -22 12.8 -16.4', .55);
      goldFill(g, 'M 10.6 -41.8 L 11 -45.6 L 12.2 -42.8 L 13 -47 L 13.8 -42.8 L 15 -45.6 L 15.4 -41.8 C 14.6 -41 11.4 -41 10.6 -41.8 Z', [10.6, -47, 15.4, -41]);
      goldFill(g, 'M 13 -35.4 L 12.1 -29 L 13 -26.4 L 13.9 -29 Z', [12, -35.4, 14, -26.4]);
      gild(g, curl(9.2, -38.4, 3.4, -1, 0), .55); gild(g, curl(16.8, -38.4, 3.4, 1, Math.PI), .55);
      gild(g, curl(5.2, -27.4, 2.6, -1, -.6), .45); gild(g, curl(19, -29, 2.4, 1, 3.6), .45);
      gem(g, 13, -38.4, 1.9, '#9a0a18', .18);   // el único acento carmesí del peto
    });
    greatsword(S, k, false);
    // --- remates dorados en brazos y piernas ---
    paintOn(S.armU, [-9, -3, 9, 35], g => { gild(g, 'M -6.4 27 C -2 25.4 3 25.6 7 27.4', .55); gild(g, curl(.4, 29.4, 1.8, 1, 0), .4); });
    paintOn(S.armL, [-11, -2, 9, 33], g => { gild(g, 'M -5.2 2.4 C -1.8 1.4 1.8 1.4 5.2 2.4', .5); gild(g, 'M -6.2 15.6 C -2 14.8 2 14.8 6.2 15.6', .5); gild(g, curl(0, 8, 2, 1, 0), .4); });
    paintOn(S.thigh, [-11, -4, 12, 44], g => { gild(g, 'M -5.6 33 C -1 32 5 33 9 35.4', .55); gild(g, curl(1.8, 37.6, 2.4, 1, 0), .45); });
    paintOn(S.shin, [-9, -3, 8, 41], g => { gild(g, 'M -6 2.4 C -2 1.2 2 1.2 6 2.4', .55); gild(g, 'M -4.6 34 C -1.4 33.4 1.6 33.4 4.6 34', .5); gild(g, curl(.4, 8.6, 2.2, -1, 1), .4); });
    paintOn(S.foot, [-11, -4, 21, 8], g => { gild(g, 'M -6 -1.6 C -2 -2.6 2.4 -1.8 5.4 .2', .5); });
  }
  // --- MANDOBLE a dos manos: hoja ancha y robusta con biseles y vaceo, puño largo forrado, gavilanes curvos.
  // sober (protagonista v2): acero gastado sin runas luminosas ni gemas, pomo de hierro (realista)
  function greatsword(S, k, sober) {
    const BK = sober ? 'worn' : 'black';
    S.sword = cpart([-29, -17, 118, 17], k, g => {
      const blade = P('M 11 -5 L 90 -4.5 L 101 -3 L 114 0 L 101 3 L 90 4.5 L 11 5 Z');
      g.save(); g.fillStyle = '#6d7686'; g.fill(blade); g.clip(blade);
      fillGrad(g, blade, lin(g, 0, -5, 0, 5, sober
        ? [[0, '#cfd4dc'], [.1, '#7c838f'], [.26, '#30343c'], [.47, '#a8afba'], [.53, '#7a808b'], [.72, '#1e2127'], [.9, '#454a54'], [1, '#9aa0aa']]
        : [[0, '#f2f6ff'], [.1, '#a4aebf'], [.26, '#3b414e'], [.47, '#d6deeb'], [.53, '#9aa3b4'], [.72, '#262a33'], [.9, '#5a6272'], [1, '#c8d0de']]));
      fillGrad(g, blade, lin(g, 11, 0, 114, 0, [[0, 'rgba(0,0,0,.35)'], [.2, 'rgba(0,0,0,0)'], [.55, 'rgba(160,185,240,.16)'], [.6, `rgba(255,255,255,${sober ? .2 : .35})`], [.66, 'rgba(160,185,240,.08)'], [1, 'rgba(0,0,0,.25)']]));
      g.fillStyle = 'rgba(10,12,18,.65)'; g.fill(P('M 14 -1.3 L 80 -.8 L 84 0 L 80 .8 L 14 1.3 Z'));
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .35; g.stroke(P('M 13 -3.6 L 92 -3.1 M 13 3.6 L 92 3.1'));   // biseles del filo
      tex(g, 'streak', [10, -6, 115, 6], 'overlay', .3, 30);
      if (sober) tex(g, 'grime', [10, -6, 115, 6], 'multiply', .35);
      scratches(g, [12, -5, 110, 5], 34, 105, { ang: 0, spread: .5, len: 8, rgb: '255,255,255', a: sober ? .35 : .5, w: .2 });
      if (!sober) {
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(200,50,56,.32)'; g.lineWidth = .4;
        g.stroke(P('M 18 -1.8 l 1.4 1.8 l -1.4 1.8 M 23 -1.8 v 3.6 M 23 0 l 1.6 -1.4 M 28 1.8 l 1.2 -3.6 l 1.2 3.6 M 34 -1.8 c 1.2 1.2 1.2 2.4 0 3.6 M 39 -1.8 l 2 3.6 M 41 -1.8 l -2 3.6'));
        ellipseGlow(g, 29, 0, 14, 2.4, 0, 'rgba(255,40,60,.3)', .18); g.restore();
      }
      g.restore();
      g.save(); g.strokeStyle = `rgba(255,255,255,${sober ? .6 : .9})`; g.lineWidth = .35; g.beginPath(); g.moveTo(14, -4.7); g.lineTo(90, -4.2); g.lineTo(101, -2.8); g.lineTo(113.2, -.05); g.stroke(); g.restore();
      outline(g, blade, .75);
      metal(g, P('M 10.6 -5.3 L 18 -5.1 L 18 5.1 L 10.6 5.3 Z'), [10.6, -5.3, 18, 5.3], { kind: BK, seed: 106, scr: 2, trim: null });   // ricasso
      if (!sober) D.gild(g, 'M 12 -2.4 C 14 -1 14 1 12 2.4 M 16.6 -2.6 L 16.6 2.6', .4);
      leather(g, P('M -19 -1.9 L 7 -2.1 L 7 2.1 L -19 1.9 Z'), [-19, -2.1, 7, 2.1], { base: '#1e130d', hi: '#4a3020', seed: 102, paint: gg => { gg.strokeStyle = 'rgba(0,0,0,.7)'; gg.lineWidth = .4; for (let x = -18.4; x < 7; x += 1.6) { gg.beginPath(); gg.moveTo(x, -2.1); gg.lineTo(x + 1.2, 2.1); gg.stroke(); } } });
      metal(g, P('M -7 -2.4 L -5 -2.4 L -5 2.4 L -7 2.4 Z'), [-7, -2.4, -5, 2.4], { kind: sober ? 'iron' : 'bronze', seed: 107, scr: 0, env: false, trim: null });
      // gavilanes (los del protagonista, rectos y sobrios)
      if (sober) metal(g, P('M 6.6 -2.8 L 10.4 -3 L 10.6 -13 L 13 -13.6 L 12.2 -3 L 12.2 3 L 13 13.6 L 10.6 13 L 10.4 3 L 6.6 2.8 Z'), [6.6, -13.6, 13, 13.6], { kind: BK, axis: [6.6, -13, 13, -13], seed: 103, scr: 4, hot: [[11, -8, .6, 3, .4]] });
      else metal(g, P('M 6.6 -2.8 L 10.4 -3 L 10.4 -11 C 10.6 -14 13 -16 15.4 -14.8 C 13 -14 12 -12.6 12.2 -10.6 L 12.2 -3 L 12.2 3 L 12.2 10.6 C 12 12.6 13 14 15.4 14.8 C 13 16 10.6 14 10.4 11 L 10.4 3 L 6.6 2.8 Z'), [6.6, -16, 15.4, 16], { kind: 'black', axis: [6.6, -15, 15, -15], seed: 103, scr: 4, hot: [[11, -8, .6, 3, .6], [11, 7, .6, 2, .4]] });
      metal(g, P('M -28 0 C -28 -4.4 -25.2 -5.6 -22.6 -4 L -19.2 -1.8 L -19.2 1.8 L -22.6 4 C -25.2 5.6 -28 4.4 -28 0 Z'), [-28, -5.6, -19.2, 5.6], { kind: BK, axis: [-28, -5, -19, 5], seed: 104, scr: 2, hot: [[-25, -2, 1, .8, .5]] });
      if (!sober) D.gem(g, -24.2, 0, 1.5, '#7a0814', 0);
    });
    S.sword.tip = 114; S.swordTip = 114;
  }

  // ===================================================================
  //  ARMAS DEL ARSENAL (2026-11-22): antes todas las espadas se veían como el Mandoble (solo cambiaba el color de
  //  la estela). Ahora cada una tiene su propia hoja, guarda y pomo. Todas comparten la geometría del puño
  //  (empuñadura de x −19 a 7, guarda hacia x 7–13) para que las dos manos y la IK agarren igual.
  //  El caballero se hornea con el arma equipada: CHARS['knight_' + arma] (registro, más abajo).
  // ===================================================================
  const gripWrap = (g, base, hi, seed, wire) => leather(g, P('M -19 -1.9 L 7 -2.1 L 7 2.1 L -19 1.9 Z'), [-19, -2.1, 7, 2.1], { base, hi, seed, paint: gg => {
    gg.strokeStyle = 'rgba(0,0,0,.7)'; gg.lineWidth = .4; for (let x = -18.4; x < 7; x += 1.6) { gg.beginPath(); gg.moveTo(x, -2.1); gg.lineTo(x + 1.2, 2.1); gg.stroke(); }
    if (wire) { gg.strokeStyle = wire; gg.lineWidth = .22; for (let x = -17.6; x < 7; x += 1.6) { gg.beginPath(); gg.moveTo(x, -2.1); gg.lineTo(x + 1.2, 2.1); gg.stroke(); } }
  } });
  const glint = (g, fn) => { g.save(); g.globalCompositeOperation = 'lighter'; fn(); g.restore(); };
  // HACHA-ESPADA DEL VERDUGO: hoja de un solo filo que se ensancha hacia la punta y acaba en media luna, como el
  // hacha del verdugo; hierro ennegrecido con el filo afilado claro, remaches en el lomo, sangre seca junto al filo
  function armVerdugo(k) {
    const EDGE = 'M 111 -12 C 113.4 -4 112.4 8 106 17 C 102 22 96 25 90 26 C 80 18 60 10 40 7';
    const sw = cpart([-30, -15, 116, 29], k, g => {
      const blade = P('M 12 -4.4 L 92 -6 C 100 -7.6 107 -10 111 -12 C 113.4 -4 112.4 8 106 17 C 102 22 96 25 90 26 C 80 18 60 10 40 7 L 12 4.4 Z');
      metal(g, blade, [12, -12, 113.4, 26], { kind: 'iron', axis: [0, -12, 0, 26], seed: 1501, scr: 6, rust: .04, trim: null, hot: [[60, -3.4, 26, 1.2, .26]], paint: gg => {
        gg.fillStyle = 'rgba(8,8,12,.32)'; gg.fillRect(10, -14, 106, 42);
        const ed = P(EDGE); gg.save(); gg.lineCap = 'round';
        gg.lineWidth = 6; gg.strokeStyle = 'rgba(176,182,194,.4)'; gg.stroke(ed); gg.lineWidth = 2.2; gg.strokeStyle = 'rgba(222,228,238,.4)'; gg.stroke(ed); gg.restore();
        for (let x = 20; x < 90; x += 12) rivet(gg, x, -2.6, .7, { hi: '#c8ccd4', mid: '#5a5e66', lo: '#101114' });
        const r = D.rng(1504); for (let i = 0; i < 7; i++) { const t = .2 + r() * .7, x = lerp(108, 60, t), y = lerp(-4, 16, t) + 6; bblot(gg, x, y, 2 + r() * 3, 1.2 + r() * 1.6, .5, '54,8,6'); }
        gg.save(); gg.globalCompositeOperation = 'destination-out'; gg.beginPath(); gg.arc(97, 5, 2.8, 0, TAU); gg.fill(); gg.restore();   // ojo de colgar
      } });
      g.save(); g.strokeStyle = 'rgba(235,240,250,.5)'; g.lineWidth = .45; g.stroke(P(EDGE)); g.restore();
      // guarda: barra de hierro gruesa y recta; puño de cuero rojo oscuro; pomo de anilla
      metal(g, P('M 6.6 -6.4 L 12.4 -6.4 L 12.4 6.4 L 6.6 6.4 Z'), [6.6, -6.4, 12.4, 6.4], { kind: 'iron', seed: 1502, scr: 2, trim: null, env: false, rivets: [[9.5, -3.6, .8], [9.5, 3.6, .8]] });
      gripWrap(g, '#3a1410', '#7a3428', 1503);
      const ring = new Path2D(); ring.arc(-24, 0, 5, 0, TAU); ring.arc(-24, 0, 2.6, 0, TAU, true);
      metal(g, ring, [-29, -5, -19, 5], { kind: 'iron', seed: 1505, scr: 1, trim: null, env: false });
    });
    sw.tip = 112; return sw;
  }
  // COLMILLO DE HUESO: un colmillo enorme convertido en hoja curva, con el filo de abajo dentado, atado al puño con
  // tendones; la guarda es una quijada y el pomo, un nudillo
  function armColmillo(k) {
    const sw = cpart([-30, -18, 100, 15], k, g => {
      const blade = P('M 11 -4.6 C 34 -6 60 -8 78 -11 C 86 -12.6 92 -14 97 -15.4 C 93 -10 86 -5 76 -1 C 60 3.4 36 5 11 4.6 Z');
      bone(g, blade, [11, -15.4, 97, 5], 1511, { base: '#a89c80', hi: '#e2d8c0', lo: '#2e261a', paint: gg => {
        for (let i = 0; i < 5; i++) groove(gg, `M 14 ${-2.6 + i * 1.4} C 40 ${-3.6 + i * 1.2} 64 ${-6 + i} 88 ${-12.4 + i * .7}`, .3, .25);
        stain(gg, '#4a3c26', .18, 1512, 24, [11, -15, 97, 5]);
        bblot(gg, 28, 2.6, 14, 2.2, .35, '60,44,28'); bblot(gg, 60, -6, 16, 1.6, .25, '255,248,230');
      } });
      // dientes a lo largo del filo de abajo
      const E = [[16, 4.6], [36, 4.8], [56, 3], [70, .6], [80, -2.4], [88, -7]];
      for (let i = 0; i < 12; i++) {
        const t = i / 11 * (E.length - 1.001), j = Math.floor(t), f = t - j, x = lerp(E[j][0], E[j + 1][0], f), y = lerp(E[j][1], E[j + 1][1], f);
        bone(g, `M ${x - 1.4} ${y - .4} L ${x + .6} ${y + 2.2} L ${x + 1.4} ${y - .6} Z`, [x - 1.4, y - .6, x + 1.4, y + 2.2], 1513 + i, { base: '#c8bea6', hi: '#f0e8d4', lw: .2, pores: 0 });
      }
      // ataduras de tendón junto a la guarda
      g.strokeStyle = '#3a2618'; g.lineWidth = 1.1; for (let x = 13; x < 20; x += 1.7) { g.beginPath(); g.moveTo(x, -5); g.lineTo(x + .8, 5); g.stroke(); }
      g.strokeStyle = 'rgba(180,140,100,.35)'; g.lineWidth = .3; for (let x = 13; x < 20; x += 1.7) { g.beginPath(); g.moveTo(x - .2, -5); g.lineTo(x + .6, 5); g.stroke(); }
      // guarda de quijada con muelas, puño de cuero con tendón y pomo de nudillo
      bone(g, 'M 7 -3 C 8 -9 10 -12 13 -13 C 11.4 -10 10.6 -6 10.8 -3 L 10.8 3 C 10.6 6 11.4 10 13 13 C 10 12 8 9 7 3 Z', [7, -13, 13, 13], 1525, { base: '#9c9078', hi: '#d8ceb6', lw: .3 });
      [[11.4, -9], [11.2, -6], [11.2, 6], [11.4, 9]].forEach(([x, y], i) => bone(g, `M ${x} ${y - 1} L ${x + 1.8} ${y - .6} L ${x + 1.8} ${y + .6} L ${x} ${y + 1} Z`, [x, y - 1, x + 1.8, y + 1], 1530 + i, { base: '#d0c6ae', lw: .2, pores: 0 }));
      gripWrap(g, '#2a1c12', '#5a3e28', 1526, 'rgba(200,170,130,.45)');
      bone(g, 'M -19 -2.2 C -22 -4.4 -26 -4 -27 -1.4 C -27.6 0 -27.6 0 -27 1.4 C -26 4 -22 4.4 -19 2.2 Z', [-27.6, -4.4, -19, 4.4], 1527, { lw: .3 });
    });
    sw.tip = 97; return sw;
  }
  // FILO LUNAR: estoque largo y estrecho de plata pálida, con un vaceo en el que hay grabadas las fases de la luna,
  // guarda de luna creciente (los gavilanes se curvan hacia la hoja), piedra de luna y cuero azul noche
  function armLunar(k) {
    const sw = cpart([-30, -15, 118, 15], k, g => {
      const blade = P('M 12 -3.2 L 96 -2.6 L 108 -1.4 L 116 0 L 108 1.4 L 96 2.6 L 12 3.2 Z');
      // plata pulida y fría (degradado propio, como el del Mandoble: con metal() salía gris piedra)
      g.save(); g.fillStyle = '#8c98ac'; g.fill(blade); g.clip(blade);
      fillGrad(g, blade, lin(g, 0, -3.2, 0, 3.2, [[0, '#f4f8ff'], [.12, '#b4c0d4'], [.3, '#5a6478'], [.48, '#e8eef8'], [.54, '#aab6ca'], [.74, '#3a4252'], [.9, '#6a7488'], [1, '#d8e0ee']]));
      fillGrad(g, blade, lin(g, 12, 0, 116, 0, [[0, 'rgba(0,0,0,.3)'], [.25, 'rgba(0,0,0,0)'], [.6, 'rgba(200,220,255,.3)'], [.66, 'rgba(160,190,240,.1)'], [1, 'rgba(0,0,0,.2)']]));
      g.fillStyle = 'rgba(24,32,52,.5)'; g.fill(P('M 18 -.8 L 92 -.5 L 96 0 L 92 .5 L 18 .8 Z'));   // vaceo
      for (let i = 0; i < 5; i++) {   // fases de la luna grabadas en el vaceo
        const x = 26 + i * 14; g.fillStyle = 'rgba(220,234,255,.6)'; g.beginPath(); g.arc(x, 0, .85, 0, TAU); g.fill();
        g.fillStyle = 'rgba(20,26,42,.9)'; g.beginPath(); g.arc(x + (i - 2) * .42, 0, .85, 0, TAU); g.fill();
      }
      tex(g, 'streak', [10, -4, 117, 4], 'overlay', .25, 30);
      scratches(g, [14, -3, 110, 3], 26, 1528, { ang: 0, spread: .5, len: 8, rgb: '255,255,255', a: .4, w: .18 });
      g.restore(); outline(g, blade, .6);
      glint(g, () => ellipseGlow(g, 64, 0, 52, 2.6, 0, 'rgba(140,190,255,.12)', 1));   // un brillo frío muy tenue, sin neón
      g.save(); g.strokeStyle = 'rgba(240,246,255,.6)'; g.lineWidth = .3; g.stroke(P('M 14 -3.1 L 96 -2.5 L 108 -1.3 L 115.4 0')); g.restore();
      metal(g, P('M 7 -2.6 L 11 -2.8 C 12 -8 15 -12 20 -13.4 C 16 -10 13.6 -7 13.4 -2.8 L 13.4 2.8 C 13.6 7 16 10 20 13.4 C 15 12 12 8 11 2.8 L 7 2.6 Z'), [7, -13.4, 20, 13.4], { kind: 'steel', axis: [7, -13, 20, -13], seed: 1522, scr: 2, trim: null });
      const mg = g.createRadialGradient(9.4, -.6, .2, 9.6, 0, 1.9); mg.addColorStop(0, '#f4f8ff'); mg.addColorStop(.5, '#a8bedc'); mg.addColorStop(1, '#2a3448');
      g.fillStyle = mg; g.beginPath(); g.ellipse(9.8, 0, 1.6, 1.9, 0, 0, TAU); g.fill();   // piedra de luna
      gripWrap(g, '#161c2a', '#34425e', 1523, 'rgba(200,214,240,.4)');
      metal(g, P('M -19 -2.2 C -22 -5.6 -27 -5.4 -28 -1.6 C -26 -2.6 -24 -2 -23.4 0 C -24 2 -26 2.6 -28 1.6 C -27 5.4 -22 5.6 -19 2.2 Z'), [-28, -5.6, -19, 5.6], { kind: 'steel', seed: 1524, scr: 1, trim: null, env: false });   // pomo de media luna
    });
    sw.tip = 116; return sw;
  }
  // RÉQUIEM NOCTURNO: flamberga de acero negro (filos ondulados), ancha junto a la guarda y de punta larga, con un
  // reflejo violeta apagado en los filos, guarda de alas de murciélago, amatista oscura y pomo de púas
  function armNoche(k) {
    const sw = cpart([-31, -17, 121, 17], k, g => {
      const top = [], bot = [];
      for (let x = 14; x <= 104; x += 3) { const w = lerp(5.4, 3.2, (x - 14) / 90), s = Math.sin((x - 14) / 9 * Math.PI) * 1.1; top.push(`${x} ${(-w + s).toFixed(2)}`); bot.push(`${x} ${(w + s).toFixed(2)}`); }
      const blade = P(`M 12 -5.4 L ${top.join(' L ')} L 118 0 L ${bot.reverse().join(' L ')} L 12 5.4 Z`);
      metal(g, blade, [12, -6.6, 118, 6.6], { kind: 'black', axis: [0, -6, 0, 6], seed: 1541, scr: 6, trim: null, hot: [[66, -2, 30, .9, .22]], paint: gg => {
        gg.fillStyle = 'rgba(6,4,10,.45)'; gg.fillRect(10, -8, 110, 16);                                         // acero ennegrecido
        gg.fillStyle = 'rgba(4,2,8,.75)'; gg.fill(P('M 16 -1 L 90 -.6 L 94 0 L 90 .6 L 16 1 Z'));               // vaceo
        gg.save(); gg.clip(blade); gg.lineWidth = 1.4; gg.strokeStyle = 'rgba(150,100,210,.22)';
        gg.stroke(P(`M ${top.slice().join(' L ')}`)); gg.restore();
      } });
      g.save(); g.strokeStyle = 'rgba(206,180,240,.4)'; g.lineWidth = .3; g.stroke(P(`M ${top.join(' L ')} L 118 0`)); g.restore();
      // guarda de alas de murciélago
      metal(g, P('M 6.6 -2.8 L 10.6 -3 L 11 -8 L 9 -10 L 12 -11 L 11 -14 L 14 -12.6 L 16.6 -16 L 15.4 -10 L 13 -3 L 13 3 L 15.4 10 L 16.6 16 L 14 12.6 L 11 14 L 12 11 L 9 10 L 11 8 L 10.6 3 L 6.6 2.8 Z'), [6.6, -16, 16.6, 16], { kind: 'black', axis: [6, -16, 16, -16], seed: 1542, scr: 2, trim: null, hot: [[12, -9, .6, 2.4, .4]] });
      const am = g.createRadialGradient(9.4, -.6, .2, 9.6, 0, 2); am.addColorStop(0, '#d8b0ff'); am.addColorStop(.45, '#5a2a8a'); am.addColorStop(1, '#14061e');
      g.fillStyle = am; g.beginPath(); g.ellipse(9.8, 0, 1.7, 2.1, 0, 0, TAU); g.fill();   // amatista
      gripWrap(g, '#0e0a10', '#2e2434', 1543, 'rgba(190,190,210,.45)');
      metal(g, P('M -19 -2.4 L -22 -5.4 L -23 -2.6 L -29 0 L -23 2.6 L -22 5.4 L -19 2.4 Z'), [-29, -5.4, -19, 5.4], { kind: 'black', seed: 1544, scr: 1, trim: null, env: false });   // pomo de púas
    });
    sw.tip = 118; return sw;
  }
  const KNIGHT_ARMS = { verdugo: armVerdugo, colmillo: armColmillo, lunar: armLunar, noche: armNoche };

  // ARMADURA DE GALA, aún más vistosa (protagonista): sobre la armadura con cuernos, penacho y filigrana,
  // un faldón trasero largo de terciopelo carmesí con cenefa bordada en oro y borlas
  function flashyExtras(S, k) {
    S.clothB = part([-19, -1, 3, 66], k, g => {
      const r = D.rng(461);
      const p = P('M -14.6 1 C -9 2 -4 2.2 0 1.6 C .2 18 -.4 36 -1.2 54 L -3.2 60 L -6 55 L -8.6 61 L -11.4 55.6 L -14 61 L -16.4 54 C -16.4 36 -15.8 16 -14.6 1 Z');
      cloth(g, p, [-17, 0, 1, 61], { base: '#6a0a16', hi: '#d0303e', lo: '#1a0206', seed: 462, dirt: .18, weave: .5, folds: ['M -10 4 C -10.6 20 -11 38 -11.8 56', 'M -5 4 C -5 22 -4.6 38 -4.4 55'], fdark: .45, fhi: 'rgba(255,150,150,.22)' });
      // cenefa dorada bordada a lo largo del bajo y de los cantos
      D.gild(g, 'M -16 52 L -13.8 58 L -11.4 52.6 L -8.6 58.4 L -6 52.4 L -3.4 57.4 L -1.4 51.6', .8);
      D.gild(g, 'M -14.2 3 C -15.2 18 -15.8 34 -15.8 50', .6); D.gild(g, 'M -.6 3 C -.4 18 -.8 34 -1.6 50', .6);
      for (let y = 10; y < 48; y += 9) D.gild(g, D.curl(-8.2, y, 2, (y / 9) % 2 ? 1 : -1, r() * 3), .45);
    });
  }

  // Variantes oscurecidas para los miembros lejanos
  function backs(S, amt) {
    ['armU', 'armL', 'thigh', 'shin', 'foot'].forEach(n => { if (S[n] && !S[n + 'B']) S[n + 'B'] = D.shade(S[n], amt || .42, '#070814'); });
    return S;
  }

  function knightRig(parts) {
    backs(parts, .45);
    return {
      name: 'knight', dims: KD, parts,
      // (la punta se lee de swordTip: las piezas pregeneradas no conservan la propiedad .tip de la pieza)
      nearItem: () => ({ behind: true, draw: (M, pp, mark) => { pp(parts.sword); mark('tip', parts.swordTip || parts.sword.tip || 104, 0); mark('hilt', 11, 0); } }),
      farItem: ps => ps.axe > .5 ? { behind: false, draw: (M, pp) => { M.save(); M.rotate(-.4); M.translate(0, 3); pp(parts.axe); M.restore(); } } : null,
      // (el caballero ya no lleva escudo: se cubre con el mandoble)
      frontItem: parts.swordTip || parts.sword.tip ? null : (ps, M, pp, mark) => {
        if (!(ps.sh > .02)) return;
        const d = KD; M.save();
        M.translate(d.sh[0], d.sh[1]); M.rotate(-ps.shB); M.translate(0, d.UL); M.rotate(-ps.elB); M.translate(0, d.FL);
        // el escudo va embrazado (correas en el antebrazo): su centro queda a mitad del antebrazo, no en el puño
        M.translate(0, -9); M.rotate(ps.shB + ps.elB - .05); M.translate(4, 0);
        M.scale(1.18 + .08 * ps.sh);
        M.g.globalAlpha = Math.min(1, ps.sh * 1.6); pp(parts.shieldSide); M.g.globalAlpha = 1;
        mark('shield', 0, 0);
        M.restore();
      }
    };
  }

  // ---------- Animaciones del caballero ----------
  // Guardia en reposo: pies separados y rodillas algo flexionadas (misma altura de cadera que al andar)
  const KN_IDLE_F = ikLeg(KD, 11, 74), KN_IDLE_B = ikLeg(KD, -9, 74);   // piernas casi rectas, porte erguido
  const KB = { lean: .06, hx: 0, hy: 0, thF: KN_IDLE_F.th, knF: KN_IDLE_F.kn, ftF: 0, thB: KN_IDLE_B.th, knB: KN_IDLE_B.kn, ftB: 0, shF: .42, elF: 1.0, wrF: -1.07, shB: -.1, elB: .45, wrB: 0, head: 0, rot: 0, rpx: 0, rpy: 0, sh: 0, axe: 0, clF: 0, clB: 0 };
  // Brazo cercano dirigido: coloca la mano en (tx, ty) respecto al hombro (en el marco inclinado del torso:
  // x hacia delante, y hacia abajo) y orienta la hoja con el ángulo de PANTALLA s (0 = al frente, π/2 = arriba).
  // El codo queda siempre abajo/atrás (natural). Devuelve { shF, elF, wrF }.
  function aimArm(tx, ty, s, lean) {
    const d = KD, D = Math.max(6, Math.min(d.UL + d.FL - .5, Math.hypot(tx, ty)));
    const el = Math.acos(clamp((D * D - d.UL * d.UL - d.FL * d.FL) / (2 * d.UL * d.FL), -1, 1));
    const sh = Math.atan2(tx, ty) - Math.atan2(d.FL * Math.sin(el), d.UL + d.FL * Math.cos(el));
    return { shF: sh, elF: el, wrF: s + (lean || 0) - sh - el };
  }
  // GUARDIA con el mandoble: postura defensiva baja y estable. Rodillas flexionadas con los pies bien
  // separados (peso algo atrás), mentón recogido y las manos juntas delante del pecho: la hoja casi
  // vertical, levemente inclinada hacia delante, interpuesta entre el cuerpo y el enemigo.
  const GUARD_LEAN = .16;
  const KN_GUARD = Object.assign({ lean: GUARD_LEAN, hx: -2, head: .07 }, aimArm(25, 9, 1.3, GUARD_LEAN));
  const KN_BLOCK = (() => { const f = ikLeg(KD, 22, 67), b = ikLeg(KD, -23, 69); return { thF: f.th, knF: f.kn, ftF: 0, thB: b.th, knB: b.kn, ftB: .05 }; })();
  // Golpe encajado: el impacto empuja las manos hacia el pecho y la hoja hacia atrás; el cuerpo cede un poco
  const KN_BLOCKED = (() => { const f = ikLeg(KD, 26, 66), b = ikLeg(KD, -27, 68); return Object.assign({ lean: .04, hx: -8, hy: 1, head: -.04, thF: f.th, knF: f.kn, ftF: 0, thB: b.th, knB: b.kn, ftB: .1 }, aimArm(19, 7, 1.62, .04)); })();
  // TROTE LIGERO (2026-12-01): el paso normal (280 px/s) se animaba como un andar y salía un caminar a toda prisa, 3,6
  // pasos por segundo, más deprisa que al correr. Ahora es un trote: un breve vuelo entre pisadas (apoyo .38), el cuerpo
  // baja al apoyar y sube en el vuelo (run), rodillas algo más flexionadas y una zancada larga: 2,9 pasos por segundo.
  // (177.16 = 41 fotogramas de pantalla justos a 280 px/s con la escala 1.08: el paso no da tirones)
  const KW = { stride: 177.16, duty: .38, hip: 64, bob: 2.6, lift: 16, heel: .2, toe: .6, roll: .5, kick: 6, run: true, footL: 14 };
  // (2026-12-01) carrera más erguida: cadera 59 → 63 (corría agachado, rodillas siempre muy dobladas) con un apoyo algo más
  // corto para que el pie siga llegando al suelo, y la patada trasera 16 → 10 (la espinilla quedaba horizontal: parecía
  // arrodillarse)
  const KR = { stride: 240, duty: .32, hip: 63, bob: 3.6, lift: 24, heel: .2, toe: .8, roll: .45, kick: 10, run: true, footL: 14 };
  // Trote: algo inclinado hacia delante, el mandoble firme delante del pecho con un vaivén corto al ritmo de las pisadas,
  // el brazo libre acompaña en contrafase y la cabeza absorbe el rebote
  const knWalk = u => { const G = gait(KD, KW, u), nx = G.nx;
    return Object.assign({}, KB, G.ps, { lean: .17 + .02 * G.bob, shF: .38 - .16 * nx, elF: 1.08 + .07 * nx, wrF: -1.12 + .06 * nx, shB: .1 + .45 * nx, elB: .7 + .22 * Math.max(0, nx), head: -.05 - .015 * G.bob, clF: -.08 + .05 * nx, clB: .1 }); };
  // Correr: torso inclinado, brazos que bombean, espada baja hacia delante
  const knRun = u => { const G = gait(KD, KR, u), nx = G.nx;
    return Object.assign({}, KB, G.ps, { lean: .3 + .025 * G.bob, shF: .3 - .32 * nx, elF: 1.25 + .08 * nx, wrF: -1.15 + .14 * nx, shB: .3 + .62 * nx, elB: 1.2 + .2 * Math.max(0, nx), head: -.12 - .02 * G.bob, clF: -.2, clB: .25 }); };
  // Salto en postura de combate: el mandoble no se agita; se mantiene sujeto delante del pecho,
  // con la punta adelantada y algo alzada, listo para golpear en cualquier momento del vuelo
  const RISE = Object.assign({ lean: .1, thF: 1.05, knF: 1.5, ftF: .2, thB: -.15, knB: 1.0, ftB: .35, shB: 1.0, elB: .6 }, aimArm(27, 13, .72, .1));
  const APEX = Object.assign({ lean: .12, thF: .75, knF: 1.15, ftF: .15, thB: .05, knB: .95, ftB: .3, shB: 1.25, elB: .5 }, aimArm(27, 10, .8, .12));
  const FALL = Object.assign({ lean: .06, thF: .35, knF: .45, ftF: .1, thB: -.3, knB: .7, ftB: .25, shB: 1.55, elB: .35, clF: -.25, clB: .2 }, aimArm(28, 6, .95, .06));
  // Punto más bajo del cuerpo del caballero (con el grosor de la armadura) tras el giro de la pose (rot alrededor de
  // rpx, rpy): sirve para que la voltereta ruede apoyada en el suelo sin hundirse ni flotar. No cuenta la hoja.
  // tramo final de la escalera que se sube encaramándose, en unidades del dibujo (= LAD_TOP del juego, 112 px, / 1,08)
  const LADTOP_D = 104;
  // avance de los pies al encaramarse (el juego usa la misma curva, ladEase en 02-escenario.js): empieza a la velocidad de
  // trepar —sin frenazo al pasar del trepar al encaramarse— y termina suave
  const ladEase = k => k * (.74 + k * (1.52 - 1.26 * k));
  function lowestPt(p) {
    const hx = p.hx || 0, hy = -hipH(KD, p) + (p.hy || 0), pts = [[hx, hy, 14]];
    for (const [th, kn] of [[p.thF, p.knF], [p.thB, p.knB]]) {
      const kx = hx + KD.TL * Math.sin(th), ky = hy + KD.TL * Math.cos(th);
      pts.push([kx, ky, 9], [kx + KD.SL * Math.sin(th - kn), ky + KD.SL * Math.cos(th - kn), 9]);
    }
    const sl = Math.sin(p.lean), cl = Math.cos(p.lean);
    pts.push([hx + 45 * sl, hy - 45 * cl, 14], [hx + 72 * sl, hy - 72 * cl, 10]);   // hombros y yelmo
    const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0), px = p.rpx || 0, py = p.rpy || 0;
    let m = -1e9; for (const [x, y, r] of pts) m = Math.max(m, py + (x - px) * s + (y - py) * c + r);
    return m;
  }
  const KN_ANIMS = {
    // Reposo: respiración, leve cambio del peso entre piernas y la espada que oscila al ritmo del pecho
    idle: { n: 16, loop: true, dur: 2.2, pose: u => { const b = Math.sin(u * TAU), c = Math.cos(u * TAU), w = Math.sin(u * TAU + .8);
      const lf = ikLeg(KD, 11 + .8 * w, 74 - .4 * b), lb = ikLeg(KD, -9 + .8 * w, 74 - .4 * b);
      return Object.assign({}, KB, { thF: lf.th, knF: lf.kn, thB: lb.th, knB: lb.kn, lean: .06 + .014 * b, hx: .8 * w, shF: .42 + .035 * b, elF: 1.0 + .045 * b, wrF: -1.07 + .03 * c, shB: -.1 + .04 * b, elB: .45 + .035 * b, head: -.03 * b + .015 * w }); } },
    walk: { n: 20, loop: true, stride: KW.stride, pose: knWalk },
    run: { n: 16, loop: true, stride: KR.stride, pose: knRun },
    // avance con el escudo en alto: pasos cortos, sin patinar
    blockWalk: { n: 14, loop: true, stride: 96, pose: u => { const G = gait(KD, { stride: 96, duty: .6, hip: 68, bob: 2, lift: 8, heel: .2, toe: .35, roll: .65, footL: 14 }, u);
      return Object.assign({}, KB, G.ps, KN_GUARD, { lean: GUARD_LEAN + .01 * G.bob }); } },
    stopA: stopFrom(KB, knWalk(0)), stopB: stopFrom(KB, knWalk(.5)),
    stopRA: stopFrom(KB, knRun(.05), 6), stopRB: stopFrom(KB, knRun(.55), 6),
    // GIRO en marcha (2026-12-02): al cambiar de sentido ya mira hacia el nuevo lado, pero el cuerpo aún resbala hacia
    // atrás: pie trasero clavado y estirado frenando, rodilla delantera flexionada bajo el cuerpo, torso volcado hacia
    // donde va a salir y el mandoble bajo, firme. Termina en una salida inclinada que enlaza con el trote o la carrera
    turn: { n: 5, dur: .13, pose: u => kf(KB, [
      [0, { lean: .44, hy: 3, hx: -3, thF: .78, knF: 1.38, ftF: -.05, thB: -.72, knB: .22, ftB: .35, shF: .22, elF: 1.3, wrF: -1.12, shB: .75, elB: .95, head: -.2, clF: -.32, clB: .4 }],
      [1, { lean: .3, hy: 1, thF: .5, knF: .9, ftF: 0, thB: -.36, knB: .55, ftB: .15, shF: .3, elF: 1.25, wrF: -1.15, shB: .4, elB: 1.1, head: -.12, clF: -.2, clB: .25 }]], u, eOut) },
    rise: { n: 4, pose: u => kf(KB, [[0, Object.assign({}, RISE, { thF: .8, knF: 1.1, lean: .14 })], [1, RISE]], u) },
    // DOBLE SALTO: se recoge en el aire (rodillas al pecho, mandoble alzado tras el hombro) y se impulsa
    // pisando un sello de almas: piernas que patean hacia abajo, cuerpo estirado y la hoja apuntando al cielo
    // (el caballero gira una vuelta completa hacia delante, recogido y con el mandoble pegado a la espalda, y
    //  sale del giro con la hoja en alto; el giro es lo que se lee de lejos)
    // (0,5 s: la voltereta completa se lee bien de lejos; bien recogido para que el giro sea compacto)
    dbl: { n: 18, dur: .5, pose: u => {
      const TUCK = Object.assign({ lean: .78, hx: 4, hy: 3, thF: 1.75, knF: 2.45, ftF: .55, thB: 1.45, knB: 2.45, ftB: .6, head: .4, clF: -.35, clB: .3 }, aimArm(10, 16, -2.55, .78));
      const p = kf(KB, [
        [0, Object.assign({}, APEX)],
        [.12, TUCK, eOut],
        [.74, TUCK],
        [1, Object.assign({}, RISE, aimArm(22, -14, 1.3, .1))]
      ], u);
      p.rot = u < .08 ? 0 : u > .8 ? TAU : TAU * ease((u - .08) / .72); p.rpx = 8; p.rpy = -40;
      return p;
    } },
    apex: { n: 4, pose: u => kf(KB, [[0, RISE], [1, APEX]], u) },
    fall: { n: 5, pose: u => kf(KB, [[0, APEX], [.5, Object.assign({}, FALL, { thF: .5, knF: .7, thB: -.15, knB: .8 })], [1, FALL]], u) },
    land: { n: 5, pose: u => kf(KB, [[0, { lean: .32, hy: 2, thF: .95, knF: 1.75, ftF: -.1, thB: -.05, knB: 1.45, ftB: .1, shF: .7, elF: .8, wrF: -1, shB: .6, elB: .5 }], [.45, { lean: .18, thF: .6, knF: 1.0, thB: -.1, knB: .8, shF: .55, elF: .9, shB: .2 }], [1, {}]], u, eOut) },
    // Golpe 1: carga de la espada sobre el hombro con el codo flexionado, giro del torso y tajo amplio que se
    // extiende con el brazo estirado a la altura del pecho del enemigo (máximo alcance en el impacto),
    // continuación hacia abajo y vuelta a la guardia. Ángulo de la hoja s = hombro + codo + muñeca.
    // Esgrima de caballero: la mano dibuja un arco continuo y la hoja la sigue con la muñeca casi fija
    // (sin giros bruscos); el brazo del escudo se queda SIEMPRE delante del pecho (nunca tapa la capa).
    // Ángulo de la hoja s = hombro + codo + muñeca (0 = al frente, π/2 = arriba, π = atrás).
    // Golpe 1: tajo diagonal descendente. Carga sobre el hombro (hoja atrás), el peso pasa a la pierna
    // delantera y la hoja cae en diagonal hasta quedar horizontal con el brazo extendido.
    atk1: { n: 16, dur: .42, wind: .125, strike: .14, pose: u => kf(KB, [
      [0, {}],
      [.3, { lean: -.12, hx: -3, shF: 2.5, elF: 1.3, wrF: -.9, shB: .75, elB: 1.5, thF: .22, knF: .2, thB: -.4, knB: .3, head: .05 }, eOut],              // s≈2.9: hoja atrás, sobre el hombro
      [.42, { lean: .1, hx: 2, shF: 2.05, elF: .6, wrF: -1.05, shB: .65, elB: 1.35, thF: .55, knF: .45, thB: -.6, knB: .25 }, eIn],                    // s≈1.6: hoja en alto
      [.52, { lean: .3, hx: 8, shF: 1.45, elF: .1, wrF: -1.5, shB: .45, elB: 1.1, thF: .82, knF: .75, thB: -.72, knB: .2, head: .06, clF: -.2 }, snap],  // s≈0: extensión total al frente
      [.66, { lean: .33, hx: 9, shF: .95, elF: .25, wrF: -1.95, shB: .4, elB: 1.15, thF: .8, knF: .75, thB: -.7, knB: .2 }, eOut],                    // continuación hacia abajo
      [.84, { lean: .18, hx: 5, shF: .62, elF: .7, wrF: -1.35, shB: .1, elB: .8, thF: .5, knF: .45, thB: -.4, knB: .2 }],
      [1, {}]
    ], u) },
    // Golpe 2: revés ascendente; la hoja baja junto a la rodilla y sube cortando por delante hasta lo alto
    atk2: { n: 14, dur: .40, wind: .1, strike: .1, pose: u => kf(KB, [
      [0, { lean: .32, hx: 8, shF: .95, elF: .25, wrF: -1.95, shB: .4, elB: 1.15, thF: .8, knF: .75, thB: -.7, knB: .2 }],
      [.25, { lean: .34, hx: 4, shF: .35, elF: .5, wrF: -2.55, shB: .55, elB: 1.4, thF: .65, knF: .8, thB: -.5, knB: .35 }, eOut],                    // s≈-1.7: hoja abajo
      [.38, { lean: .2, hx: 8, shF: 1.3, elF: .2, wrF: -1.5, shB: .7, elB: 1.3, thF: .55, knF: .45, thB: -.6, knB: .2 }, eIn],                         // s≈0: al frente
      [.5, { lean: -.04, hx: 10, hy: -3, shF: 2.2, elF: .25, wrF: -1.2, shB: .85, elB: 1.2, thF: .42, knF: .25, thB: -.55, knB: .15, head: -.08, clF: .2 }, snap],  // s≈1.25
      [.7, { lean: -.06, hx: 8, hy: -2, shF: 2.5, elF: .45, wrF: -1.0, shB: .8, elB: 1.25, thF: .35, knF: .25, thB: -.5, knB: .2 }],                    // s≈1.95: hoja arriba
      [1, {}]
    ], u) },
    // Golpe 3 (y Golpe Demoledor): mandoble a DOS MANOS. Ambas manos agarran la empuñadura sobre la cabeza
    // (mismos ángulos en los dos brazos = misma mano) y descargan juntas contra el suelo.
    atk3: { n: 16, dur: .56, wind: .2, strike: .09, pose: u => kf(KB, [
      [0, { lean: -.06, hx: 8, hy: -2, shF: 2.5, elF: .45, wrF: -1.0, shB: .8, elB: 1.25 }],
      [.33, { lean: -.24, hx: 3, hy: -4, shF: 2.85, elF: .62, wrF: -.75, shB: 2.85, elB: .62, thF: .3, knF: .2, thB: -.28, knB: .3, ftB: .4, head: .1 }, eOut],   // s≈2.7: hoja tras la cabeza
      [.47, { lean: .55, hx: 12, hy: 6, shF: 1.0, elF: .15, wrF: -1.9, shB: 1.0, elB: .15, thF: 1.0, knF: 1.3, thB: -.8, knB: .45, head: .15, clF: -.3 }, eIn],  // s≈-.75: contra el suelo
      [.72, { lean: .5, hx: 12, hy: 6, shF: .95, elF: .17, wrF: -1.9, shB: .95, elB: .17, thF: 1.0, knF: 1.3, thB: -.8, knB: .45 }],
      [1, {}]
    ], u) },
    // TAJO AÉREO DESCENDENTE (sin voltereta): en el aire el caballero recoge la pierna delantera, arquea la
    // espalda y alza el mandoble a dos manos por encima del hombro; después descarga un tajo diagonal hacia
    // abajo y adelante con todo el peso del torso, y recupera la guardia mientras cae.
    // (wind/strike: el filo barre entre u≈.33 y u≈.57, sincronizado con la ventana de golpe del juego)
    // TAJO EN PICADO (ataque en el salto): en el aire alza el mandoble a dos manos por encima de la cabeza,
    // lo descarga hacia delante y abajo y CAE A PLOMO con la hoja por delante hasta el suelo, donde el juego
    // provoca el impacto. La animación se detiene en la pose de caída (u ≈ .55) mientras dura el descenso.
    air: { n: 14, dur: .5, wind: .14, strike: 99, pose: u => kf(KB, [
      [0, APEX],
      [.28, Object.assign({ lean: -.22, hx: -2, hy: -5, thF: 1.25, knF: 1.7, ftF: .25, thB: .1, knB: 1.3, ftB: .4, head: .08, clF: .15 }, aimArm(4, -25, 2.6, -.22)), eOut],   // mandoble en alto, tras la cabeza
      [.4, Object.assign({ lean: .32, hx: 8, thF: 1.0, knF: 1.5, ftF: .2, thB: .2, knB: 1.5, ftB: .35, head: .1, clF: -.2 }, aimArm(36, 8, -.45, .32)), snap],               // tajo hacia delante y abajo
      [.55, Object.assign({ lean: .38, hx: 9, hy: 2, thF: .85, knF: 1.35, ftF: .15, thB: .25, knB: 1.6, ftB: .3, head: .12, clF: -.25 }, aimArm(30, 22, -1.05, .38))],     // cae con la hoja apuntando al suelo
      [1, Object.assign({ lean: .38, hx: 9, hy: 2, thF: .85, knF: 1.35, ftF: .15, thB: .25, knB: 1.6, ftB: .3, head: .12, clF: -.25 }, aimArm(30, 22, -1.05, .38))]
    ], u) },
    // Estocada en picado: espada a dos manos apuntando al suelo, piernas recogidas (se mantiene hasta tocar algo)
    plunge: { n: 8, dur: .3, wind: .1, strike: 99, pose: u => kf(KB, [
      [0, APEX],
      [.33, { lean: .08, hx: 2, shF: .3, elF: .25, wrF: -2.1, shB: .3, elB: .25, thF: 1.15, knF: 1.95, ftF: .3, thB: .55, knB: 1.85, ftB: .4, head: .12, clF: -.2, clB: .2 }, eOut],
      [1, { lean: .1, hx: 2, shF: .32, elF: .25, wrF: -2.12, shB: .32, elB: .25, thF: 1.1, knF: 1.9, ftF: .3, thB: .5, knB: 1.8, ftB: .4, head: .12, clF: -.2, clB: .2 }]
    ], u) },
    // BARRIDO DESLIZANTE (ataque a la carrera): se tira al suelo deslizándose con la pierna delantera
    // estirada y la trasera de rodillas, el torso echado atrás, y desliza con el mandoble por delante, bajo y al frente;
    // al frenar lo remata con un tajo ascendente (derriba y lanza por los aires a los enemigos)
    // (2026-12-02, «cuesta acertar»: la hoja solo iba al frente 0,15 s y luego se alzaba en vertical mientras el caballero
    //  seguía deslizándose: llegaba hasta el enemigo con la espada en alto y no le hacía nada. Ahora va al frente
    //  durante todo el desliz y lo bastante baja para alcanzar también a los enemigos pequeños)
    runAtk: { n: 16, dur: .56, wind: .07, strike: .36, pose: u => {
      const SL = { thF: 1.5, knF: .2, ftF: -.45, thB: -.1, knB: 1.95, ftB: .7, head: .12 };
      return kf(KB, [
        [0, { lean: .3, shF: .3, elF: 1.25, wrF: -1.15, thF: .7, knF: .6, thB: -.5, knB: .5 }],
        [.12, Object.assign({ lean: -.26 }, SL, aimArm(26, 36, -.14, -.26)), eOut],               // cae al desliz con la hoja baja, al frente
        [.5, Object.assign({ lean: -.3 }, SL, aimArm(38, 30, -.08, -.3))],                       // estocada: los brazos empujan la hoja hacia delante
        [.66, Object.assign({ lean: -.3, hy: -2 }, SL, aimArm(36, 26, .05, -.3))],
        [.8, Object.assign({ lean: -.16, hy: -4 }, SL, aimArm(22, -4, 1.45, -.16)), snap],      // tajo ascendente al frenar
        [1, {}]
      ], u);
    } },
    // GOLPE DEMOLEDOR (ataque cargado): alza el mandoble muy por detrás de la cabeza arqueando la espalda,
    // da un paso largo y lo clava contra el suelo con todo el peso del cuerpo (onda de choque)
    smash: { n: 16, dur: .72, wind: .31, strike: .1, pose: u => kf(KB, [
      [0, {}],
      [.43, { lean: -.32, hx: -2, hy: -6, shF: 3.0, elF: .55, wrF: -.55, thF: .3, knF: .25, thB: -.32, knB: .35, ftB: .4, head: .14 }, eOut],   // carga: hoja tras la espalda
      [.53, { lean: .72, hx: 20, hy: 14, shF: .95, elF: .1, wrF: -1.7, thF: 1.25, knF: 1.55, thB: -.95, knB: .5, head: .2 }, snap],            // impacto contra el suelo
      [.82, { lean: .68, hx: 20, hy: 14, shF: .92, elF: .12, wrF: -1.72, thF: 1.25, knF: 1.55, thB: -.95, knB: .5, head: .18 }],
      [1, {}]
    ], u) },
    hurt: { n: 7, dur: .38, pose: u => kf(KB, [
      [0, {}],
      [.25, { lean: -.42, hx: -4, head: -.32, shF: -.35, elF: .45, wrF: -.3, shB: 1.1, elB: .4, thF: .45, knF: .55, thB: -.35, knB: .65, clF: .3 }, snap],
      [1, { lean: -.15, head: -.1, shF: .2, elF: .8, wrF: -.6, shB: .3, elB: .4 }]
    ], u) },
    death: { n: 20, dur: 1.5, pose: u => kf(KB, [
      [0, { lean: -.42, hx: -4, head: -.32, shF: -.35, elF: .45, wrF: -.3, shB: 1.1, elB: .4 }],
      [.25, { lean: .25, thF: 1.15, knF: 2.35, ftF: .9, thB: .25, knB: 2.3, ftB: .9, shF: .35, elF: .35, wrF: -1.3, shB: .2, elB: .3, head: .3 }, eIn],
      [.48, { lean: .5, thF: 1.2, knF: 2.45, ftF: .9, thB: .3, knB: 2.4, ftB: .9, shF: .15, elF: .2, wrF: -1.4, shB: .05, elB: .2, head: .5 }],
      [.82, { lean: .3, thF: 1.2, knF: 2.45, ftF: .9, thB: .3, knB: 2.4, ftB: .9, shF: 1.6, elF: .3, wrF: -.9, shB: 1.4, elB: .2, head: .2, rot: 1.42, rpx: 18 }, eIn],
      [1, { lean: .3, thF: 1.1, knF: 2.2, ftF: .9, thB: .3, knB: 2.2, ftB: .9, shF: 1.7, elF: .25, wrF: -.9, shB: 1.5, elB: .15, head: .15, rot: 1.5, rpx: 18 }, eOut]
    ], u) },
    // ESQUIVA: voltereta por el suelo. Se lanza hacia delante, se hace un ovillo con el mandoble pegado al cuerpo,
    // rueda una vuelta completa PEGADO AL SUELO (como una rueda: hombros, espalda y caderas van tocando el suelo) y se
    // levanta en guardia, con el mandoble como al andar (invulnerable durante el giro)
    // (2026-12-02, «el rodar se ve raro»: antes giraba sobre un punto fijo alto; a mitad del giro quedaba cabeza abajo,
    //  tan alto como de pie y con la espada al cielo, como haciendo el pino. Además el giro arrancaba y frenaba tanto que
    //  se quedaba inclinado con la hoja clavada en el suelo, y al levantarse la espada saltaba de golpe a la guardia)
    roll: { n: 18, dur: .46, pose: u => {
      const L = 1.0;
      // ovillo: muslos contra el pecho y el mandoble a lo largo del cuerpo hacia las caderas (se lleva por encima del
      // hombro: el ángulo 3,7 = -2,58 + 2π hace que la hoja pase por arriba, nunca clavándose en el suelo)
      const TUCK = Object.assign({ lean: L, hx: 2, thF: 2.0, knF: 2.55, ftF: .6, thB: 1.8, knB: 2.6, ftB: .6, head: .5, clF: -1.3, clB: -1.35 }, aimArm(10, 14, 3.7, L));
      const DIVE = Object.assign({ lean: .55, hy: 3, thF: 1.15, knF: 1.75, ftF: .1, thB: -.05, knB: 1.45, ftB: .25, head: .3, clF: -.4 }, aimArm(14, 6, 2.0, .55));
      const UP = Object.assign({ lean: .3, hy: 2, thF: .85, knF: 1.45, ftF: -.05, thB: -.1, knB: 1.2, ftB: .1, head: .1 }, aimArm(20, 2, 1.7, .3));
      const p = kf(KB, [
        [0, { lean: .3, hy: 1, thF: .7, knF: 1.1, thB: -.15, knB: .9, head: .1 }],
        [.1, DIVE, eOut],
        [.2, TUCK, eOut],
        [.72, TUCK],
        [.88, UP, eOut],
        [1, { lean: .14, thF: .5, knF: .85, thB: -.15, knB: .7 }]   // en guardia, con el mandoble como al andar
      ], u);
      // giro casi uniforme (algo más rápido al lanzarse que al levantarse): sin poses congeladas al principio ni al final
      const t = clamp((u - .06) / .8, 0, 1);
      p.rot = t <= 0 || t >= 1 ? 0 : TAU * t * (1.25 - .25 * t); p.rpx = 30; p.rpy = -40;
      p.gy = -lowestPt(p);   // lo más bajo del cuerpo (hombro, cadera, rodilla o yelmo) siempre a ras de suelo
      // el mandoble no gira con el cuerpo: la muñeca lo mantiene alzado hacia arriba y atrás durante todo el giro (en
      // pantalla), así la hoja nunca se clava en el suelo; al principio y al final vuelve a su ángulo de guardia
      const sScr = kf({ s: 0 }, [[.1, { s: 1.75 }], [.3, { s: 2.3 }], [.7, { s: 2.3 }], [.88, { s: 1.6 }]], u).s;
      const wFix = sScr + p.rot + p.lean - p.shF - p.elF, w = clamp(Math.min(u / .1, (1 - u) / .12), 0, 1);
      p.wrF = lerp(p.wrF, wFix, w);
      return p;
    } },
    // TREPAR por una escalera, de perfil frente a ella: paso en diagonal (mano cercana + pie lejano y luego al
    // revés). Un ciclo = dos peldaños (56 u); cada mano y cada pie pasa medio ciclo APOYADO en un peldaño
    // (se desliza hacia abajo respecto al cuerpo a la misma velocidad a la que sube: queda fijo en el mundo)
    // y el otro medio ciclo se estira hacia el peldaño siguiente. El mandoble cuelga de la mano cercana
    // por delante de la escalera.
    climb: { n: 16, loop: true, dur: .35, pose: u => {
      const RUNG = 28;
      // w: 0 = arriba, 1 = abajo (en el marco del cuerpo); r: 1 en mitad del alcance (despega la mano/pie del peldaño)
      const lim = p => { p = ((p % 1) + 1) % 1; if (p < .5) return { w: p * 2, r: 0 }; const t = (p - .5) * 2; return { w: 1 - ease(t), r: Math.sin(t * Math.PI) }; };
      const A = lim(u), B = lim(u + .5), lean = .07;
      const hF = aimArm(22 - 6 * A.r, -36 + RUNG * A.w, -1.45, lean);   // mano cercana (con la espada)
      const hB = aimArm(24 - 6 * B.r, -36 + RUNG * B.w, 0, lean);       // mano lejana
      const fF = ikLeg(KD, 13 - 4 * B.r, 47 + RUNG * B.w), fB = ikLeg(KD, 13 - 4 * A.r, 47 + RUNG * A.w);
      return Object.assign({}, KB, hF, { lean, hy: -1.5 * (A.r + B.r), head: -.2 - .05 * (A.r - B.r),
        shB: hB.shF, elB: hB.elF, wrB: .2, thF: fF.th, knF: fF.kn, ftF: .1 + .25 * B.r, thB: fB.th, knB: fB.kn, ftB: .1 + .25 * A.r, clF: 0, clB: 0 }); } },
    // ENCARAMARSE ARRIBA de la escalera (2026-12-02): en el último tramo (LADTOP_D, 4 peldaños) el caballero ya no trepa
    // agarrando el aire por encima de la escalera: apoya las manos en el piso de arriba (primero la del mandoble, que
    // deja la hoja tendida en el suelo), se impulsa con los brazos, sube la rodilla al borde y termina agachado sobre
    // el piso (la pose con la que empieza «land»). Al bajar desde arriba se reproduce al revés.
    // k: 0 = en la escalera (la pose de trepar en su fase 0) … 1 = arriba. El juego sube los pies con ladEase(k), así que
    // aquí el piso queda a LADTOP_D·(1 − ladEase(k)) por encima de ellos y las manos se apoyan justo sobre él. Las manos
    // compensan además el acercamiento del cuerpo a la escalera (climbOx en el juego: 19 px → 0) para no patinar.
    ladTop: { n: 14, pose: k => {
      const E = ladEase(k), floorY = -LADTOP_D * (1 - E);
      const LAND0 = { lean: .32, hy: 2, thF: .95, knF: 1.75, ftF: -.1, thB: -.05, knB: 1.45, ftB: .1, shF: .7, elF: .8, wrF: -1, shB: .6, elB: .5 };
      const p = kf(KB, [
        [0, KN_ANIMS.climb.pose(0)],
        [.4, Object.assign({}, KN_ANIMS.climb.pose(.5), { lean: .2, head: -.08 })],                                  // sube un peldaño más
        [.75, { lean: .5, hx: 4, thF: 1.7, knF: 2.3, ftF: .3, thB: -.1, knB: .25, ftB: .2, head: .08, clF: -.3 }],   // rodilla al borde, brazos empujando
        [1, LAND0]
      ], k);
      const hip = [p.hx || 0, -hipH(KD, p) + (p.hy || 0)], sl = Math.sin(p.lean), cl = Math.cos(p.lean);
      const sh = [hip[0] + 45 * sl, hip[1] - 45 * cl];
      const toArm = (x, y, s) => { const dx = x - sh[0], dy = y - sh[1]; return aimArm(dx * cl + dy * sl, -dx * sl + dy * cl, s, p.lean); };
      const o = ease(clamp((k - .4) / .6, 0, 1)), hx0 = 30 + 17.6 * (1 - o);
      const nF = toArm(hx0, floorY - 3, .05), nB = toArm(hx0 + 8, floorY - 3, 0);
      const wN = ease(clamp(k / .28, 0, 1)) * (1 - ease(clamp((k - .82) / .18, 0, 1)));
      const wB = ease(clamp((k - .08) / .27, 0, 1)) * (1 - ease(clamp((k - .8) / .2, 0, 1)));
      p.shF = lerp(p.shF, nF.shF, wN); p.elF = lerp(p.elF, nF.elF, wN); p.wrF = lerp(p.wrF, nF.wrF, wN);
      p.shB = lerp(p.shB, nB.shF, wB); p.elB = lerp(p.elB, nB.elF, wB); p.wrB = lerp(p.wrB || 0, nB.wrF, wB);
      return p;
    } },
    // TAJO DESDE LA ESCALERA: piernas en los peldaños y la mano lejana agarrada a la escalera (la pose de
    // trepar); con la mano cercana alza el mandoble sobre el hombro y lo descarga al frente a una mano.
    ladAtk: { n: 14, dur: .42, wind: .13, strike: .15, pose: u => {
      const c = KN_ANIMS.climb.pose(0);
      return kf(c, [
        [0, {}],
        [.3, { lean: -.06, shF: 2.7, elF: 1.15, wrF: -.85, head: -.12 }, eOut],                    // hoja atrás, sobre el hombro
        [.44, { lean: .16, shF: 1.75, elF: .2, wrF: -1.25, head: -.02, clF: -.2 }, snap],           // tajo al frente
        [.62, { lean: .2, shF: 1.05, elF: .35, wrF: -1.8, head: 0 }, eOut],                         // remata hacia abajo
        [1, {}]
      ], u);
    } },
    // Guardia con el mandoble: pies separados y AMBOS en el suelo (cinemática inversa); se adopta en 4 fotogramas
    block: { n: 5, pose: u => kf(KB, [[0, {}], [1, Object.assign({}, KN_GUARD, KN_BLOCK)]], u, eOut) },
    // Golpe detenido con la guardia: sacudida breve hacia atrás (manos al pecho, hoja empujada) y vuelta a la guardia
    blockHit: { n: 7, dur: .26, pose: u => kf(KB, [[0, Object.assign({}, KN_GUARD, KN_BLOCK)], [.25, KN_BLOCKED, snap], [1, Object.assign({}, KN_GUARD, KN_BLOCK)]], u) },
    throw: { n: 8, dur: .32, rel: .11, pose: u => kf(KB, [
      [0, { axe: 1 }],
      [.34, { axe: 1, lean: -.14, shB: 2.9, elB: .95, shF: .2, elF: 1.1, thB: -.4, knB: .3, thF: .25, knF: .3 }, eOut],
      [.36, { axe: 0, lean: -.1, shB: 2.6, elB: .7 }],
      [.6, { axe: 0, lean: .26, shB: 1.35, elB: .05, shF: .25, elF: 1.2, thF: .6, knF: .5, thB: -.5, knB: .2 }, snap],
      [1, {}]
    ], u) }
  };

  // MANDOBLE A DOS MANOS: tras calcular cada pose, el brazo lejano se resuelve por cinemática inversa para
  // que su mano agarre el puño justo detrás de la mano cercana (hacia el pomo). Ambos brazos parten del mismo
  // hombro en la vista lateral. No se aplica al lanzar el hacha, al recibir daño ni al morir.
  function twoHand(ps) {
    const d = KD, a1 = ps.shF, a2 = a1 + ps.elF, s = a2 + ps.wrF;
    let tx = d.UL * Math.sin(a1) + d.FL * Math.sin(a2) - 8 * Math.cos(s), ty = d.UL * Math.cos(a1) + d.FL * Math.cos(a2) + 8 * Math.sin(s);
    const D = Math.max(6, Math.min(d.UL + d.FL - .5, Math.hypot(tx, ty)));
    const c = clamp((D * D - d.UL * d.UL - d.FL * d.FL) / (2 * d.UL * d.FL), -1, 1), el = Math.acos(c);
    const sh = Math.atan2(tx, ty) - Math.atan2(d.FL * Math.sin(el), d.UL + d.FL * Math.cos(el));
    ps.shB = sh; ps.elB = el; ps.wrB = s - sh - el - Math.PI / 2;
    return ps;
  }
  for (const k in KN_ANIMS) if (!['throw', 'hurt', 'death', 'climb', 'ladAtk'].includes(k)) { const f = KN_ANIMS[k].pose; KN_ANIMS[k].pose = u => twoHand(f(u)); }

  // ===================================================================
  //  ESQUELETO GUERRERO / ARQUERO — hueso amarillento, hierro oxidado
  // ===================================================================
  // v2: hueso viejo y sucio (marfil apagado con tierra y moho), sin el blanco limpio de un muñeco
  const BONE = { base: '#988a70', hi: '#ddd2b4', lo: '#2c2418', mottle: ['#5a4a34', .4, '#3a3026'], cracks: 9, aoc: '24,16,8', ao: .9, rim: 'rgba(235,228,205,.28)', grain: .6, grime: .42, pores: .45, ol: 'rgba(14,10,6,.7)' };
  const bone = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, BONE, { seed: s }, x || {}));
  const SD = { TL: 36, SL: 36, ANK: 5, UL: 27, FL: 24, sh: [0, -42], neck: [3, -50], headH: 30, jawP: [1, -5], eye: [8, -15] };
  function paintSkeleton(k, o) {
    o = o || {};
    const S = {}, ember = o.archer ? ['rgba(140,255,120,1)', 'rgba(90,220,80,.9)'] : ['rgba(255,170,90,1)', 'rgba(255,90,40,.9)'];
    S.torso = part([-14, -54, 18, 10], k, g => {
      // columna
      let v = '';
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, x = (1 - t) * (1 - t) * -4 + 2 * (1 - t) * t * -9.6 + t * t * -1, y = (1 - t) * (1 - t) * -6 + 2 * (1 - t) * t * -30 + t * t * -49;
        v += `M ${x - 2.3} ${y - 1.4} L ${x + 2.1} ${y - 1.6} L ${x + 2.3} ${y + 1.5} L ${x - 2.2} ${y + 1.6} Z M ${x - 2} ${y - .4} L ${x - 4.6} ${y + .8} L ${x - 2} ${y + 1.2} Z `;
      }
      bone(g, v, [-14, -51, 3, -4], 201, { lo: '#2a2418' });
      // costillas
      let rd = '';
      for (let i = 0; i < 6; i++) {
        const y = -43 + i * 5.1, sx = -6.4 + i * .1, fx = 14.2 - i * 1.15, fy = y + 6 + i * .4;
        rd += `M ${sx} ${y} C ${sx + 7} ${y - 5.2} ${fx + 2.4} ${y - 2.6} ${fx} ${fy} L ${fx - 2} ${fy + .3} C ${fx - .4} ${y + .9} ${sx + 6} ${y - 2.1} ${sx} ${y + 2.3} Z `;
      }
      bone(g, rd, [-7, -48, 17, -11], 202, { center: [6, -40] });
      bone(g, 'M 12 -45.4 C 14.2 -40 14.6 -32 13.2 -25 L 11.4 -25 C 12.4 -32 12 -40 10.6 -45.4 Z', [10, -46, 15, -24], 203);
      bone(g, 'M -1 -48 C 4 -50.6 9 -50 12.4 -46.2 L 11.6 -44.8 C 8.6 -47.6 4.4 -48 .2 -46.2 Z', [-1, -51, 13, -44], 204);
      bone(g, 'M -9 -9 C -12 -4 -11.2 4 -6 7.4 C -1.6 9.8 4.4 8.8 8.2 5 C 10.2 2 9.6 -3 6.8 -6 C 4 -9.6 -5 -11.2 -9 -9 Z', [-12, -11, 10, 10], 205, {
        paint: gg => { gg.fillStyle = 'rgba(8,5,2,.9)'; gg.beginPath(); gg.ellipse(1.4, 2, 2.6, 3.4, .3, 0, TAU); gg.fill(); }
      });
      leather(g, P(o.archer ? 'M -10 -30 C -2 -38 6 -44 12 -47 L 13 -44.6 C 7 -41.6 -1 -35.6 -8.4 -27.6 Z' : 'M -9 -44 C -3 -36 4 -26 10 -16 L 8 -15 C 2 -25 -5 -35 -11 -42.6 Z'), [-11, -48, 13, -15], { seed: 206 });
      leather(g, P('M -10.4 -6 C -2 -3.6 6 -2.6 11.6 -3.2 L 11.8 .6 C 6 1 -2 0 -10.6 -2.4 Z'), [-11, -6, 12, 1], { seed: 207 });
    });
    S.clothF = part([-2, -3, 14, 28], k, g => cloth(g, P('M 0 -2 C 4 -1 8 -1 11 -2.4 C 11.6 6 12 14 12.6 21 L 10.6 26 L 9 21.6 L 7 27 L 5 22 L 3 26 L 1 20.6 C .4 14 0 6 0 -2 Z'), [0, -3, 13, 27],
      { base: o.archer ? '#2c3a2e' : '#5a1c1c', hi: o.archer ? '#5a6e58' : '#9a3a30', lo: '#140808', seed: 208, dirt: .5, folds: ['M 4 1 C 4 9 3.6 16 3.4 23', 'M 8.4 1 C 8.6 9 9 16 9.4 23'] }));
    S.clothB = part([-14, -3, 1, 26], k, g => cloth(g, P('M -11 -2 C -7 -1 -3 -1 0 -2 C -.4 6 -.6 13 -1 19 L -3 23 L -4.6 18 L -6.6 24 L -8.6 18.6 L -10.4 22 C -11.4 14 -11.6 6 -11 -2 Z'), [-12, -3, 0, 24],
      { base: o.archer ? '#1e281e' : '#3a1212', hi: o.archer ? '#3a4a3a' : '#6a2620', lo: '#080404', seed: 209, dirt: .5 }));
    S.head = part([-16, -36, 17, 8], k, g => {
      if (o.archer) cloth(g, P('M -9 6 C -14 2 -15.6 -8 -14 -18 C -12 -27 -5 -33 3 -33 C 9 -33 13.4 -29 14 -22.6 C 11 -24.4 6 -24.6 2.6 -22 C .6 -16 .6 -9 2 -3 C -1 0 -4 3 -6 8 Z'), [-16, -34, 15, 8],
        { base: '#2c2620', hi: '#5a5044', lo: '#0a0806', seed: 210, folds: ['M -8 -26 C -12 -16 -12 -6 -9 4'], dirt: .3 });
      bone(g, 'M -9 -6 C -12 -10 -12.6 -18 -9.6 -23 C -6 -28.4 2 -29.4 7.4 -26 C 11 -23.6 12.6 -19.6 12.4 -15.6 C 12.2 -13.4 13 -12 13.6 -10.4 C 14.2 -8.6 13.4 -7.2 12 -6.8 L 12.4 -5 C 12.6 -3.6 11.6 -2.6 10 -2.8 L 4 -3.4 C 1 -3.6 -1 -4.6 -3 -5.6 C -5 -4.4 -7.4 -4.6 -9 -6 Z', [-12.6, -29.4, 14, -2.6], 211, {
        center: [4, -22], paint: gg => {
          const orb = P('M 5 -16.6 C 6.8 -18.1 9.6 -17.9 10.8 -16.4 C 11.1 -14.8 10.3 -13.1 8.6 -12.7 C 6.5 -12.5 5 -13.7 4.8 -15.2 Z');   // (2026-11-24: más pequeña y almendrada; era una cuenca redonda enorme)
          gg.fillStyle = '#0a0604'; gg.fill(orb); D.inner(gg, orb, 1.6, 'rgba(0,0,0,1)', 0, 0);
          gg.fillStyle = '#100804'; gg.fill(P('M 11.6 -11 C 12.6 -10 12.8 -8.4 12.2 -7.4 L 10.6 -8.4 Z'));
          groove(gg, 'M 2.4 -10 C 5 -8.6 8 -8.8 10.4 -10', .6, .6); groove(gg, 'M -8 -14 C -4 -17 0 -18 3 -17.4', .5, .5);
          gg.fillStyle = '#e8e0c8'; for (let x = 5.6; x < 11.6; x += 1.15) { gg.fillRect(x, -4.4, .9, 1.7); gg.fillStyle = 'rgba(0,0,0,.6)'; gg.fillRect(x + .9, -4.4, .25, 1.7); gg.fillStyle = '#e8e0c8'; }
        }
      });
      // brasa apagada en el fondo de la órbita (no un faro)
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 8, -15, 1.8, 1.4, 0, ember[1], .45); glowDot(g, 8.2, -15, .6, ember[0], .7); g.restore();
      if (!o.archer && o.helm !== false) {   // (o.helm false: cráneo descubierto, para pieles que llevan su propio tocado)
        // bacinete de hierro abollado con gola de malla rota (soldado muerto de una guerra antigua)
        const av = P('M -10.6 -18 C -13 -14 -13.4 -8 -11.6 -4 L -6.6 -5.4 C -8 -9 -7.6 -14 -6 -18 Z');
        g.save(); g.fillStyle = '#0e0d0c'; g.fill(av); g.clip(av); D.mail(g, [-14, -19, -5, -3], 1.3, 212, '120,112,98'); g.restore(); outline(g, av, .6);
        const helm = P('M -11.6 -17.4 C -12.6 -25 -8 -31.4 -1 -33.6 L 1.6 -34.6 L 3.6 -33.2 C 9 -31.4 12.4 -26 12.4 -19.4 C 6 -20.8 -4 -20.6 -11.6 -17.4 Z');
        metal(g, helm, [-12.6, -34.6, 12.4, -17.4], { kind: 'iron', axis: [-12, -32, 12, -18], seed: 212, scr: 16, rust: .35, hot: [[3, -29, 3.6, 1, .3]], grooves: ['M 2 -34 C 2.6 -28 2.6 -23 2.2 -19.6'], rivets: [[-8, -20, .6], [9, -20.4, .6]],
          paint: gg => { gg.fillStyle = 'rgba(0,0,0,.55)'; gg.beginPath(); gg.ellipse(-5, -27, 2.2, 1.4, .4, 0, TAU); gg.fill(); gg.beginPath(); gg.ellipse(7, -24, 1.4, .9, -.3, 0, TAU); gg.fill(); } });
        D.edgeWear(g, helm, 213, 'rgba(180,176,166,.3)', .6);
      }
    });
    S.jaw = part([-1, -3, 12, 6], k, g => bone(g, 'M 0 -1.6 C 1 -.6 1.4 1.4 1.6 3.4 C 4 4.6 8 4.4 11 3.4 C 11.8 2.6 11.6 1.6 10.8 1.4 L 5 1.6 C 3.4 1 2.4 -.4 2.2 -2.4 Z', [0, -2.4, 11.8, 4.6], 213, {
      paint: gg => { gg.fillStyle = '#e8e0c8'; for (let x = 5; x < 10.8; x += 1.15) gg.fillRect(x, .2, .9, 1.4); }
    }));
    if (!o.archer) S.pauldron = part([-11, -9, 12, 12], k, g => {
      metal(g, P('M -9.4 4.6 C -4 2.6 4 2.6 10.4 4 L 9.6 9.4 C 4 8 -3 8 -8.6 10 Z'), [-10, 2, 11, 10], { kind: 'iron', axis: [-10, 2, 11, 10], seed: 214, rust: .35, scr: 6 });
      metal(g, P('M -9.6 6 C -10 -2 -4.4 -7.4 1.6 -7.4 C 7.6 -7.4 11 -2.4 10.6 4.6 C 4 2.6 -3 2.6 -9.6 6 Z'), [-10, -7.4, 11, 6], { kind: 'iron', axis: [-10, -7, 11, 5], seed: 215, rust: .35, scr: 8, hot: [[3, -4, 4, 1.2, .3]], rivets: [[0, 0, .8]] });
    });
    S.armU = part([-5, -3, 5, 30], k, g => bone(g, 'M -2.6 -1.4 C -4 1 -3.4 4.4 -2.2 6 C -1.8 12 -1.8 18 -2.4 23.4 C -3.8 25.4 -3 28.6 0 29.2 C 3 29.2 3.8 26 2.6 23.4 C 2 18 2 12 2.4 6 C 3.6 4.2 4 1 2.6 -1.4 C 1 -3 -1.2 -3 -2.6 -1.4 Z', [-4, -3, 4, 29.2], 216, { axis: [-4, 0, 4, 0] }));
    S.armL = part([-5, -2, 6, 29], k, g => {
      bone(g, 'M -2.6 0 C -2.8 6 -2.2 14 -1.8 20 L -.4 20 C -.6 14 -.9 6 -.7 0 Z M .8 .4 C 1.2 6 1.4 14 1.8 20 L 3.2 20 C 3 14 2.8 6 2.6 .4 Z', [-3, 0, 3.4, 20], 217);
      bone(g, 'M -2.8 19.4 C -3.6 21.6 -3.2 25 -1.8 27 C .4 28.4 3.6 28 4.4 26 C 4.8 24 4.4 21.4 3.4 19.4 Z', [-3.6, 19.4, 4.8, 28.4], 218, { paint: gg => { groove(gg, 'M -2.6 23 C 0 23.6 2.4 23.6 4.4 23', .45, .7); groove(gg, 'M -2 25.4 C .4 26 2.6 26 4.2 25.4', .45, .7); } });
    });
    S.thigh = part([-6, -4, 6, 39], k, g => bone(g, 'M -3.4 -2 C -5.4 0 -4.6 3.6 -2.4 4.6 C -2 14 -1.8 24 -2.6 31.6 C -4.4 33.4 -3.6 37.6 0 38 C 3.6 38 4.6 34 2.8 31.6 C 2.2 24 2.4 14 2.6 4.6 C 4.2 3 4 -1 2 -2.4 C .4 -3.6 -2 -3.4 -3.4 -2 Z', [-5, -3.6, 5, 38], 219, { axis: [-5, 0, 5, 0] }));
    S.shin = part([-6, -2, 4, 37], k, g => {
      bone(g, 'M -4.6 2 C -4.8 12 -4.4 24 -3.6 34 L -2.6 34 C -3.2 24 -3.6 12 -3.4 2 Z', [-5, 2, -2.6, 34], 220, { lo: '#2a2418' });
      bone(g, 'M -2.6 0 C -2.4 10 -1.8 22 -1.6 33 C -2.6 34.6 -2 36.6 0 36.6 C 2.2 36.6 2.6 34.4 1.6 33 C 1.6 22 2.2 10 2.8 0 C 1.4 -1.2 -1.2 -1.2 -2.6 0 Z', [-2.8, -1.2, 2.8, 36.6], 221, { axis: [-3, 0, 3, 0] });
    });
    S.foot = part([-6, -3, 14, 6], k, g => bone(g, 'M -3 -1.6 C -5 0 -5.4 3 -4 4.8 L 2 4.8 C 6 4.6 10 4.8 13 4.4 C 14 3.8 13.6 2.6 12.6 2.4 C 9 2 5 .6 2.6 -1.4 C .6 -2.6 -1.6 -2.6 -3 -1.6 Z', [-5.4, -2.6, 14, 4.8], 222, {
      paint: gg => { ['M 3 1 L 3.4 4.6', 'M 6.6 2 L 6.8 4.6', 'M 9.6 2.6 L 9.8 4.6'].forEach(d => groove(gg, d, .45, .7)); }
    }));
    if (o.archer) {
      S.bow = cpart([-3, -33, 10, 33], k, g => {
        organic(g, P('M -2 -30 C 4 -20 6.2 -8 6.2 0 C 6.2 8 4 20 -2 30 L -.4 30.6 C 5.6 20 7.8 8 7.8 0 C 7.8 -8 5.6 -20 -.4 -30.6 Z'), [-2, -31, 8, 31], { base: '#3e2a1a', hi: '#8a6440', lo: '#120a04', seed: 223, grain: .6, rim: 'rgba(255,220,180,.3)' });
        leather(g, P('M 5 -4 L 8.4 -4 L 8.4 4 L 5 4 Z'), [5, -4, 8.4, 4], { seed: 224 });
      });
      S.quiver = part([-6, -24, 7, 8], k, g => {
        g.strokeStyle = '#3a2a1a'; g.lineWidth = .7;
        for (let i = 0; i < 4; i++) { const x = -3 + i * 1.8; g.beginPath(); g.moveTo(x, -6); g.lineTo(x - .6, -19); g.stroke(); cloth(g, P(`M ${x - .6} -19 l -1.4 -4 l 1.2 1 l .4 -1.6 l .6 1.6 l 1.2 -1 Z`), [x - 2, -23, x + 1, -18], { base: '#7a2a20', hi: '#c05040', lo: '#2a0a08', seed: 225 + i, lw: .4 }); }
        leather(g, P('M -4.6 -7 C -1 -8 2 -8 5 -7 L 4 7 C 1 8 -2 8 -4 7 Z'), [-5, -8, 5, 8], { seed: 230, stitch: ['M -3.6 -5 C -1 -5.8 2 -5.8 4 -5'] });
      });
    } else {
      S.sword = cpart([-12, -9, 76, 9], k, g => {
        const blade = P('M 9 -2.6 L 64 -2.2 L 74 0 L 64 2.2 L 9 2.6 Z');
        metal(g, blade, [9, -2.6, 74, 2.6], { kind: 'iron', axis: [0, -2.6, 0, 2.6], seed: 231, rust: .75, scr: 14, scrAng: 0, hot: [[40, -1.2, 18, .5, .35]], env: false,
          paint: gg => { gg.save(); gg.globalCompositeOperation = 'destination-out'; [[22, -2.6], [38, 2.4], [51, -2.4], [58, 2.2]].forEach(([x, y]) => { gg.beginPath(); gg.moveTo(x - 1.4, y); gg.lineTo(x, y * .5); gg.lineTo(x + 1.6, y); gg.fill(); }); gg.restore(); } });
        metal(g, P('M 7 -7 L 9.6 -7 L 9.6 7 L 7 7 Z'), [7, -7, 9.6, 7], { kind: 'rust', seed: 232, scr: 3 });
        cloth(g, P('M -8 -1.8 L 7 -1.8 L 7 1.8 L -8 1.8 Z'), [-8, -2, 7, 2], { base: '#3a2a20', hi: '#6a5040', lo: '#100804', seed: 233, folds: ['M -6 -2 L -5 2', 'M -2 -2 L -1 2', 'M 2 -2 L 3 2'], fw: .6 });
        metal(g, P('M -11 0 C -11 -2.4 -9.4 -3 -8 -2 L -8 2 C -9.4 3 -11 2.4 -11 0 Z'), [-11, -3, -8, 3], { kind: 'rust', seed: 234, scr: 1 });
      });
    }
    return S;
  }
  function skeletonRig(parts, o) {
    backs(parts, .5);
    const r = { name: o && o.archer ? 'archer' : 'skeleton', dims: SD, parts };
    if (o && o.archer) {
      r.backItem = (ps, M, pp) => { M.save(); M.rotate(ps.lean); M.translate(-10, -30); M.rotate(-.45); pp(parts.quiver); M.restore(); };
      r.farItem = ps => ({ behind: false, draw: (M, pp, mark) => { M.save(); M.rotate(ps.shB + ps.elB + (ps.wrB || 0) - .05); pp(parts.bow); mark('bowT', -1.2, -30.4); mark('bowB', -1.2, 30.4); mark('bowG', 6, 0); M.restore(); } });
    } else r.nearItem = () => ({ behind: true, draw: (M, pp, mark) => { pp(parts.sword); mark('tip', 74, 0); mark('hilt', 9, 0); } });
    return r;
  }
  // Cuerda del arco y flecha cargada (se dibuja tras componer, con los puntos de la pasada en seco)
  function archerExtra(g, rig, ps, pts) {
    if (!pts || !pts.bowT) return;
    const hand = pts.hand, t = pts.bowT, b = pts.bowB, dr = ps.draw || 0;
    const mid = [lerp((t[0] + b[0]) / 2, hand[0], dr), lerp((t[1] + b[1]) / 2, hand[1], dr)];
    g.save(); g.lineCap = 'round';
    g.strokeStyle = 'rgba(225,215,190,.85)'; g.lineWidth = .45; g.beginPath(); g.moveTo(t[0], t[1]); g.lineTo(mid[0], mid[1]); g.lineTo(b[0], b[1]); g.stroke();
    if (ps.arrow) {
      const gp = pts.bowG, dx = gp[0] - mid[0], dy = gp[1] - mid[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, ex = mid[0] + ux * 46, ey = mid[1] + uy * 46;
      g.strokeStyle = '#4a3420'; g.lineWidth = .9; g.beginPath(); g.moveTo(mid[0], mid[1]); g.lineTo(ex, ey); g.stroke();
      g.fillStyle = '#9aa0aa'; g.beginPath(); g.moveTo(ex + ux * 4, ey + uy * 4); g.lineTo(ex - uy * 1.6, ey + ux * 1.6); g.lineTo(ex + uy * 1.6, ey - ux * 1.6); g.fill();
      g.fillStyle = '#8a2a20'; g.beginPath(); g.moveTo(mid[0], mid[1]); g.lineTo(mid[0] + ux * 6 - uy * 1.8, mid[1] + uy * 6 + ux * 1.8); g.lineTo(mid[0] + ux * 6, mid[1] + uy * 6); g.fill();
    }
    g.restore();
  }
  const SKB = { lean: .12, hx: 0, hy: 0, thF: .15, knF: .22, ftF: 0, thB: -.12, knB: .18, ftB: 0, shF: .55, elF: .85, wrF: -.75, shB: .15, elB: .6, wrB: 0, head: .04, jaw: .05, rot: 0, rpx: 0, rpy: 0, draw: 0, arrow: 0 };
  const skHurt = n => ({ n: n || 4, dur: .34, pose: u => kf(SKB, [[0, {}], [.3, { lean: -.38, hx: -4, head: -.34, jaw: .5, shF: -.2, elF: .4, shB: 1.0, elB: .3, thF: .4, knF: .5, thB: -.3, knB: .6 }, snap], [1, { lean: -.1, jaw: .2 }]], u) });
  const skDeath = (B) => ({ n: 12, dur: 1.1, pose: u => kf(B, [
    [0, { lean: -.38, hx: -4, head: -.34, jaw: .5 }],
    [.35, { lean: -.1, thF: 1.0, knF: 2.2, ftF: .8, thB: .2, knB: 2.3, ftB: .8, shF: .2, elF: .3, shB: .1, elB: .3, head: -.2, jaw: .7 }, eIn],
    [1, { lean: -.3, thF: 1.0, knF: 2.2, ftF: .8, thB: .2, knB: 2.3, ftB: .8, shF: 1.6, elF: .2, shB: 1.9, elB: .2, head: -.5, jaw: .8, rot: -1.45, rpx: -14 }, eIn]
  ], u) });
  // Aturdimiento (tras un golpe pesado): tambaleo, cabeza caída, brazos sin fuerza
  const stunOf = (B, o) => ({ n: 10, loop: true, dur: .9, pose: u => { const s = Math.sin(u * TAU), c = Math.cos(u * TAU);
    return Object.assign({}, B, { lean: (o.lean || 0) + .08 * s, hx: 2.5 * s, hy: 1.5 + 1 * c, head: (o.head || 0) + .22 * Math.sin(u * TAU + 1), jaw: .45 + .1 * c, shF: (o.shF != null ? o.shF : .2) + .15 * c, elF: .3, shB: (o.shB != null ? o.shB : .1) - .12 * c, elB: .3,
      thF: B.thF + .12 + .06 * s, knF: B.knF + .3, thB: B.thB - .06 * s, knB: B.knB + .3 }); } });
  const SW = { stride: 120, duty: .58, hip: 64.5, bob: 2.4, lift: 11, heel: .25, toe: .45, roll: .6, footL: 12 };
  const skWalk = (B, armF, armB) => u => { const G = gait(SD, SW, u), nx = G.nx;
    return Object.assign({}, B, G.ps, { lean: B.lean + .02 * G.bob, shF: B.shF - armF * nx, shB: B.shB + armB * nx, elB: B.elB + .15 * Math.max(0, nx), head: .04 - .03 * G.bob, jaw: .05 + .12 * Math.abs(G.bob) }); };
  const SK_ANIMS = {
    idle: { n: 8, loop: true, dur: 1.2, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, SKB, { lean: .12 + .02 * s, hy: .6 * s, shF: .55 + .04 * s, shB: .15 - .04 * s, head: .04 + .05 * Math.sin(u * TAU + 1), jaw: .05 + .1 * Math.max(0, Math.sin(u * TAU * 2)) }); } },
    walk: { n: 16, loop: true, stride: 120, pose: skWalk(SKB, .1, .38) },
    stun: stunOf(SKB, { lean: .05, shF: .3 }),
    attack: { n: 12, dur: 1.0, wind: .5, strike: .14, pose: u => kf(SKB, [
      [0, {}],
      [.46, { lean: -.12, hx: -2, shF: 2.7, elF: .6, wrF: -.5, shB: -.35, elB: .6, thF: .2, knF: .2, thB: -.42, knB: .3, jaw: .3, head: .08 }, eOut],
      [.58, { lean: .38, hx: 6, shF: .75, elF: .1, wrF: -1.7, shB: -.8, elB: .3, thF: .72, knF: .62, thB: -.62, knB: .2, jaw: .45, head: .1 }, snap],
      [.78, { lean: .3, hx: 6, shF: .6, elF: .2, wrF: -1.6, thF: .65, knF: .6, thB: -.55, knB: .2, jaw: .2 }],
      [1, {}]
    ], u) },
    hurt: skHurt(), death: skDeath(SKB)
  };
  const AKB = Object.assign({}, SKB, { shB: .55, elB: .25, wrB: 0, shF: .35, elF: .7, wrF: 0 });
  const AR_ANIMS = {
    idle: { n: 8, loop: true, dur: 1.3, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, AKB, { lean: .1 + .02 * s, hy: .6 * s, shB: .55 + .04 * s, head: .04 + .04 * Math.sin(u * TAU + 1), jaw: .05 + .08 * Math.max(0, Math.sin(u * TAU * 2)) }); } },
    walk: { n: 16, loop: true, stride: 120, pose: skWalk(AKB, .25, .08) },
    stun: stunOf(AKB, { lean: .05, shB: .4 }),
    shoot: { n: 12, dur: 1.2, rel: .66, pose: u => kf(AKB, [
      [0, {}],
      [.18, { lean: .02, shB: 1.5, elB: .04, wrB: 0, shF: 1.25, elF: 1.6, arrow: 1, draw: .15, thF: .3, knF: .25, thB: -.35, knB: .2 }, eOut],
      [.55, { lean: -.04, shB: 1.52, elB: .02, shF: 1.35, elF: 2.75, arrow: 1, draw: 1, head: -.04, thF: .3, knF: .25, thB: -.35, knB: .2 }, eOut],
      [.56, { lean: -.04, shB: 1.52, elB: .02, shF: 1.25, elF: 2.6, arrow: 0, draw: 0 }],
      [.75, { lean: .05, shB: 1.4, elB: .1, shF: .9, elF: 2.0, arrow: 0, draw: 0, jaw: .3 }],
      [1, {}]
    ], u) },
    hurt: { n: 4, dur: .34, pose: u => kf(AKB, [[0, {}], [.3, { lean: -.38, hx: -4, head: -.34, jaw: .5, shF: -.2, elF: .4, shB: 1.0, elB: .3, thF: .4, knF: .5, thB: -.3, knB: .6 }, snap], [1, { lean: -.1, jaw: .2 }]], u) },
    death: skDeath(AKB)
  };
  // LANCERO: la lanza baja y al frente; ataca con una ESTOCADA larga (no con un tajo por arriba) y embiste
  const LKB = Object.assign({}, SKB, { lean: .1, shF: .7, elF: 1.1, wrF: -1.35, shB: .35, elB: .9 });   // en guardia: la punta algo alzada
  const LN_ANIMS = Object.assign({}, SK_ANIMS, {
    idle: { n: 8, loop: true, dur: 1.4, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, LKB, { lean: .1 + .015 * s, hy: .5 * s, shF: LKB.shF + .03 * s, head: .04 + .04 * Math.sin(u * TAU + 1), jaw: .05 + .08 * Math.max(0, Math.sin(u * TAU * 2)) }); } },
    walk: { n: 16, loop: true, stride: 120, pose: skWalk(LKB, .04, .3) },
    stun: stunOf(LKB, { lean: .05, shF: .3 }),
    attack: { n: 12, dur: .95, wind: .45, strike: .14, pose: u => kf(LKB, [
      [0, {}],
      // (ángulo de la lanza ≈ inclinación − (hombro + codo + muñeca): recta al golpear, algo alzada al recogerla)
      [.44, { lean: -.16, hx: -7, shF: .55, elF: 1.55, wrF: -2.05, shB: .1, elB: 1.2, thF: .05, knF: .35, thB: -.3, knB: .5, jaw: .3 }, eOut],
      [.56, { lean: .34, hx: 12, shF: 1.5, elF: .05, wrF: -1.26, shB: .7, elB: .5, thF: .78, knF: .5, thB: -.7, knB: .15, jaw: .45 }, snap],
      [.8, { lean: .28, hx: 11, shF: 1.4, elF: .12, wrF: -1.29, shB: .6, elB: .6, thF: .7, knF: .5, thB: -.6, knB: .2, jaw: .2 }],
      [1, {}]
    ], u) },
    death: skDeath(LKB)
  });

  // ===================================================================
  //  ZOMBI — carne putrefacta, harapos, garras
  // ===================================================================
  const FLESH = { base: '#6b665c', hi: '#a49c8a', lo: '#1c1916', mottle: ['#463a30', .6, '#4e2e3c'], grain: .55, pores: .35, aoc: '20,10,10', rim: 'rgba(215,220,230,.24)', cracks: 4, ol: 'rgba(10,8,6,.92)' };
  const flesh = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, FLESH, { seed: s }, x || {}));
  const RAG = { base: '#4a4034', hi: '#7a6c58', lo: '#14100c', dirt: .7, fdark: .5 };
  const rag = (g, d, bx, s, x) => cloth(g, P(d), bx, Object.assign({}, RAG, { seed: s }, x || {}));
  const ZD = { TL: 34, SL: 34, ANK: 5.4, UL: 27, FL: 27, sh: [2, -42], neck: [6, -47], headH: 28, jawP: [2, -4.6], eye: [7, -14] };
  function paintZombie(k) {
    const S = {};
    S.torso = part([-15, -51, 17, 8], k, g => {
      const body = 'M -11 4 C -13 -6 -12.6 -16 -13 -26 C -13.4 -34 -11 -42 -6 -46 C -1 -49.4 7 -49 11 -45 C 15 -40 15.4 -32 14 -26 C 13 -20 14.6 -14 15 -8 C 15.4 -3 14 2 12 5 Z';
      flesh(g, body, [-13.4, -49.4, 15.4, 5], 301, { center: [6, -30], paint: gg => {
        // herida abierta en el vientre con costillas a la vista
        const w = P('M 3 -22 C 7 -25 12 -24 13.4 -19 C 14 -14 11 -11 7 -11.6 C 3.4 -12.4 1.6 -18 3 -22 Z');
        gg.fillStyle = rad(gg, 8, -17, .5, 8, -17, 7, [[0, '#0c0202'], [.6, '#2e0808'], [1, '#5a2420']]); gg.fill(w);
        gg.save(); gg.clip(w); gg.globalAlpha = .6; for (let i = 0; i < 3; i++) { gg.strokeStyle = '#9a8c74'; gg.lineWidth = .8; gg.beginPath(); gg.moveTo(3, -22 + i * 3.6); gg.quadraticCurveTo(9, -24 + i * 3.6, 14, -20 + i * 3.4); gg.stroke(); } gg.restore();
        gg.save(); gg.globalAlpha = .5; gg.strokeStyle = '#ffd0b0'; gg.lineWidth = .3; gg.stroke(w); gg.restore();
        gg.strokeStyle = 'rgba(60,20,40,.5)'; gg.lineWidth = .4; ['M -6 -12 C -4 -8 -5 -4 -3 0', 'M 10 -8 C 9 -4 11 -1 10 2', 'M -9 -20 C -6 -18 -7 -14 -4 -12'].forEach(d => gg.stroke(P(d)));
      } });
      rag(g, 'M -12.6 -30 C -13.4 -38 -11 -44 -6 -46.4 C -1 -49.4 7 -49 11 -45 C 14.6 -40.6 15.4 -34 14.6 -27 L 12 -23 L 10.4 -26.6 L 7.4 -21.4 L 5 -25 L 2 -19 L -1 -23 L -4 -16 L -6.6 -21 L -9.6 -14 L -11.4 -19 Z', [-13.4, -49.4, 15.4, -14], 302,
        { base: '#5a5446', hi: '#8e8670', folds: ['M -6 -44 C -7 -36 -6 -28 -5 -20', 'M 4 -46 C 5 -38 4 -30 3 -22'], paint: gg => { gg.fillStyle = 'rgba(70,10,10,.55)'; gg.beginPath(); gg.ellipse(9, -30, 3, 5, .3, 0, TAU); gg.fill(); } });
      rag(g, 'M -11.6 -4 C -2 -2 6 -1.6 14.6 -3 L 13 6.4 C 4 7.4 -4 6.8 -11.2 5.4 Z', [-12, -4, 15, 7.4], 303, { base: '#3a3024', hi: '#5e4e3a' });
      g.strokeStyle = '#6a5a3a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-11.4, -2.6); g.quadraticCurveTo(2, 0, 14.4, -1.4); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = .4; g.stroke();
    });
    S.head = part([-12, -30, 15, 10], k, g => {
      // (2026-12-02) cuello: la cabeza gira sobre su pivote y su base quedaba 3–4 unidades por encima de los hombros,
      // con un hueco entre ambos (la cabeza parecía flotar). El cuello baja hasta meterse bajo el borde del torso.
      flesh(g, 'M -5.6 -6 C -6.4 -1 -6 4 -5 9 L 7 9 C 7.8 4 7.6 -1 6.8 -5.6 Z', [-6.4, -6, 7.8, 9], 310, { axis: [-7, 0, 8, 0], paint: gg => {
        gg.strokeStyle = 'rgba(40,20,30,.55)'; gg.lineWidth = .5; gg.stroke(P('M -2 -4 C -1 0 -2.4 4 -1.4 8'));   // tendón
        gg.strokeStyle = 'rgba(60,20,30,.45)'; gg.lineWidth = .35; gg.stroke(P('M 3 -3 C 4.4 1 3 4 4 7'));
      } });
      flesh(g, 'M -8 -2 C -11 -8 -11.6 -17 -9 -22 C -6 -27 1 -28.6 6.4 -26 C 10.4 -24 12 -19.6 11.6 -15.6 C 12.6 -14 13.6 -12.4 13.4 -10.6 C 12.6 -9.6 11.6 -9.4 11 -9.6 C 11.4 -8 11 -6.4 9.4 -5.4 L 4 -4.6 C 1 -4.4 -3 -2.6 -8 -2 Z', [-11.6, -28.6, 13.6, -2], 311, {
        center: [4, -20], paint: gg => {
          bone(gg, 'M -6 -22 C -3 -25 1 -25 2 -22 C 1 -19 -3 -18 -6 -19.4 Z', [-6, -25, 2, -18], 312, { lw: .4 });
          gg.fillStyle = 'rgba(80,10,10,.6)'; gg.beginPath(); gg.ellipse(-2, -21.4, 4.6, 3.2, 0, 0, TAU); gg.save(); gg.globalCompositeOperation = 'multiply'; gg.fill(); gg.restore();
          const orb = P('M 4.6 -16.4 C 6.6 -17.6 9.2 -17.2 10.2 -15.4 C 10.4 -13.4 9 -12 7 -12 C 5.2 -12.2 4.2 -14 4.6 -16.4 Z');
          gg.fillStyle = '#0c0806'; gg.fill(orb); D.inner(gg, orb, 1.4, 'rgba(0,0,0,1)', 0, 0);
          gg.fillStyle = '#e0d6b8'; for (let x = 5; x < 10.4; x += 1.1) gg.fillRect(x, -5.6, .85, 1.5);
          gg.fillStyle = '#20140c'; gg.fill(P('M 11.6 -11 C 12.6 -10.4 12.8 -9.4 12.2 -9 L 10.8 -9.8 Z'));
          groove(gg, 'M -1 -14 C -2.4 -12 -2.6 -9.6 -1.6 -8', .7, .7);
          gg.strokeStyle = 'rgba(20,16,12,.85)'; gg.lineWidth = .35; for (let i = 0; i < 9; i++) { gg.beginPath(); gg.moveTo(-8 + i * .9, -24 + i * .3); gg.quadraticCurveTo(-11 + i * .5, -16, -12 + i * .4, -8 + i); gg.stroke(); }
        }
      });
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 7.4, -14.4, 1.8, 1.3, 0, 'rgba(210,180,110,.5)', .35); glowDot(g, 7.6, -14.4, .5, 'rgba(240,225,180,.8)', .55); g.restore();
    });
    S.jaw = part([-1, -3, 12, 7], k, g => flesh(g, 'M 0 -1 C 1 1 1.6 3.4 2.6 4.6 C 5 5.6 8.4 5.2 10.4 4 C 10.8 3 10.4 2 9.4 2 L 4 2 C 2.6 1.4 1.4 0 1.4 -1.6 Z', [0, -1.6, 10.8, 5.6], 313, {
      paint: gg => { gg.fillStyle = '#d8cca8'; for (let x = 4.4; x < 9.8; x += 1.1) gg.fillRect(x, 1.2, .85, 1.4); }
    }));
    S.armU = part([-7, -3, 7, 29], k, g => {
      flesh(g, 'M -4.4 0 C -4.8 10 -4.2 20 -3.6 26 C -3.8 30.4 3.6 30.4 3.4 26 C 4 20 4.6 10 4.4 0 Z', [-4.8, 0, 4.6, 29.4], 321, { axis: [-5, 0, 5, 0] });
      rag(g, 'M -6 -1 C -6.4 6 -6 12 -5 17 L -3.4 15 L -2 19 L 0 15.6 L 2 19.4 L 3.4 15 L 5.4 17 C 6 12 6.4 6 6 -1 Z', [-6.4, -1, 6.4, 19.4], 322, { base: '#5a5446', hi: '#8e8670' });
    });
    S.armL = part([-6, -2, 9, 37], k, g => {
      flesh(g, 'M -3.4 0 C -3.6 8 -3.2 16 -2.6 21 L 2.8 21 C 3.4 16 3.8 8 3.6 0 C 3.6 -3.4 -3.4 -3.4 -3.4 0 Z', [-3.6, -2.6, 3.8, 21], 323, { axis: [-4, 0, 4, 0], paint: gg => { gg.strokeStyle = 'rgba(40,20,50,.5)'; gg.lineWidth = .35; gg.stroke(P('M 1 2 C 0 8 1.6 12 .6 18')); } });
      for (let i = 0; i < 4; i++) {
        const x = -2.4 + i * 1.7, L = 7 + (i === 1 || i === 2 ? 1.6 : 0);
        flesh(g, `M ${x - .7} 25 C ${x - .6} ${25 + L * .5} ${x + .4} ${25 + L * .8} ${x + 2} ${25 + L} L ${x + 2.4} ${24.6 + L} C ${x + 1.4} ${25 + L * .6} ${x + .8} ${25 + L * .3} ${x + .8} 25 Z`, [x - 1, 25, x + 3, 26 + L], 324 + i, { lw: .4 });
        g.fillStyle = '#1a140c'; g.beginPath(); g.moveTo(x + 1.6, 24.6 + L); g.lineTo(x + 3.6, 25.8 + L); g.lineTo(x + 2.4, 24.2 + L); g.fill();
      }
      flesh(g, 'M -3 20 C -4 22 -4 25 -3 27 L 3.6 27 C 4.6 25 4.6 22 3.4 20 Z', [-4, 20, 4.6, 27], 328);
    });
    S.thigh = part([-9, -4, 9, 37], k, g => rag(g, 'M -8 -2 C -9 10 -7.4 24 -6 34 L 6.4 34 C 7.6 24 9 10 8 -2 Z', [-9, -2, 9, 34], 331, { base: '#3e3428', hi: '#66563e', folds: ['M -2 2 C -2.4 14 -2 24 -1.6 32', 'M 4 4 C 4.6 14 4.2 24 3.6 32'], paint: gg => { gg.fillStyle = 'rgba(0,0,0,.6)'; gg.beginPath(); gg.ellipse(2, 20, 1.6, 3, .2, 0, TAU); gg.fill(); } }));
    S.shin = part([-7, -2, 7, 36], k, g => {
      flesh(g, 'M -3.6 0 C -3.8 12 -3 24 -2.6 34 L 2.8 34 C 3.4 24 4 12 3.8 0 C 3.8 -3.6 -3.6 -3.6 -3.6 0 Z', [-3.8, -2.7, 4, 34], 332, { axis: [-4, 0, 4, 0] });
      rag(g, 'M -6 0 C -6.4 6 -6 12 -5.4 16 L -3.4 13.6 L -1.6 18 L .4 14 L 2.6 17.6 L 4.4 13.4 L 5.6 15.4 C 6 10 6.2 5 6 0 Z', [-6.4, 0, 6.2, 18], 333, { base: '#3e3428', hi: '#66563e' });
    });
    S.foot = part([-6, -3, 16, 6], k, g => flesh(g, 'M -3.6 -1.6 C -5.4 0 -5.6 3.4 -4.4 5.4 L 12 5.4 C 13.6 5 14 3.8 13 3 C 9 2 5.4 .4 3 -1.4 C 1 -2.6 -2 -2.6 -3.6 -1.6 Z', [-5.6, -2.6, 14, 5.4], 334, {
      paint: gg => { ['M 7 2.4 L 7.4 5.4', 'M 9.6 3 L 9.8 5.4', 'M 11.6 3.4 L 11.8 5.4'].forEach(d => groove(gg, d, .4, .6)); }
    }));
    return S;
  }
  // Postura de cadáver que anda: brazos COLGANDO, inertes (no estirados al frente como el zombi de dibujos animados),
  // cabeza vencida hacia el pecho y el torso caído hacia delante. Solo alza los brazos para atacar o al salir de la tumba.
  const ZB = { lean: .38, hx: 0, hy: 0, thF: .1, knF: .3, ftF: 0, thB: -.12, knB: .24, ftB: 0, shF: .32, elF: .42, wrF: -.1, shB: .1, elB: .28, wrB: -.1, head: .46, jaw: .32, rot: 0, rpx: 0, rpy: 0 };
  const ZB_ANIMS = {
    idle: { n: 8, loop: true, dur: 1.9, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, ZB, { lean: .38 + .03 * s, hy: 1 * s, shF: .32 + .06 * Math.sin(u * TAU + .6), shB: .1 + .05 * Math.sin(u * TAU + 1.4), head: .46 + .07 * Math.sin(u * TAU + 2), jaw: .32 + .1 * Math.max(0, s) }); } },
    // paso arrastrado: apoyo largo, poca elevación, un bandazo del torso en cada pisada y los brazos balanceándose sueltos
    walk: { n: 16, loop: true, stride: 72, pose: u => { const G = gait(ZD, { stride: 72, duty: .66, hip: 62, bob: 1.8, lift: 5, heel: .05, toe: .2, roll: .72, footL: 12 }, u), nx = G.nx;
      return Object.assign({}, ZB, G.ps, { lean: .4 + .05 * G.bob, hx: 1.5 * nx, shF: .3 - .2 * nx, elF: .42 + .08 * nx, shB: .12 + .18 * nx, head: .46 + .08 * G.bob, jaw: .32 + .1 * Math.sin(u * TAU * 2) }); } },
    stun: stunOf(ZB, { lean: .25, head: .3, shF: .8, shB: .7 }),
    attack: { n: 12, dur: 1.5, wind: .7, strike: .16, pose: u => kf(ZB, [
      [0, {}],
      [.44, { lean: -.06, shF: 2.75, elF: .3, shB: 2.6, elB: .35, jaw: .55, head: .02, thF: .2, knF: .2, thB: -.3, knB: .3 }, eOut],
      [.55, { lean: .52, hx: 5, shF: .55, elF: .2, shB: .45, elB: .2, jaw: .2, head: .32, thF: .5, knF: .6, thB: -.4, knB: .2 }, snap],
      [.8, { lean: .45, hx: 5, shF: .7, elF: .2, shB: .6, elB: .2, jaw: .3, thF: .45, knF: .55, thB: -.35, knB: .2 }],
      [1, {}]
    ], u) },
    hurt: { n: 4, dur: .3, pose: u => kf(ZB, [[0, {}], [.3, { lean: -.15, hx: -4, head: -.3, jaw: .6, shF: .6, shB: 2.0, elB: .2 }, snap], [1, { lean: .15 }]], u) },
    death: { n: 12, dur: 1.5, pose: u => kf(ZB, [
      [0, { lean: -.15, hx: -4, head: -.3, jaw: .6 }],
      [.3, { lean: .4, thF: .9, knF: 2.0, ftF: .7, thB: .2, knB: 2.0, ftB: .7, shF: .5, shB: .3, head: .4, jaw: .7 }, eIn],
      [1, { lean: .3, thF: .9, knF: 2.0, ftF: .7, thB: .2, knB: 2.0, ftB: .7, shF: 2.4, elF: .1, shB: 2.2, head: .2, jaw: .8, rot: 1.45, rpx: 16 }, eIn]
    ], u) },
    rise: { n: 6, loop: true, dur: .7, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, ZB, { lean: .08, shF: 2.5 + .25 * s, elF: .3, shB: 2.3 - .25 * s, elB: .3, head: -.1, jaw: .5 + .2 * s }); } }
  };

  // ===================================================================
  //  GUL — criatura oscura rápida: piel cenicienta, espolones, garras
  // ===================================================================
  const SKIN = { base: '#3d4250', hi: '#7c86a0', lo: '#0c0d12', mottle: ['#1c2030', .5, '#3a2a3e'], grain: .6, pores: .3, rim: 'rgba(170,190,255,.35)', cracks: 3, ol: 'rgba(4,4,8,.95)' };
  const skin = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, SKIN, { seed: s }, x || {}));
  const GD = { TL: 30, SL: 30, ANK: 9, UL: 30, FL: 30, sh: [4, -34], neck: [10, -40], headH: 22, jawP: [3, -4], eye: [7, -14] };
  function paintGhoul(k) {
    const S = {};
    S.torso = part([-16, -46, 18, 8], k, g => {
      let sp = '';
      for (let i = 0; i < 6; i++) { const t = i / 5, x = lerp(-10.6, -1, t), y = lerp(-24, -41, t); sp += `M ${x} ${y} L ${x - 4.6 + t * 2} ${y - 3.4 - t * 1.4} L ${x + 2} ${y - 1.4} Z `; }
      bone(g, sp, [-15, -46, 2, -21], 401, { base: '#8a8270', hi: '#d8cfb4', lo: '#2a241a' });
      skin(g, 'M -9 4 C -12 -6 -13 -18 -11 -28 C -9 -36 -3 -42 4 -42 C 10 -42 14 -38 15 -32 C 15.6 -24 12 -18 10 -12 C 9 -6 10 0 8 5 Z', [-13, -42, 15.6, 5], 402, {
        center: [6, -32], paint: gg => {
          for (let i = 0; i < 5; i++) groove(gg, `M ${-4 + i * .6} ${-34 + i * 4.4} C ${2 + i} ${-36 + i * 4.4} ${8 + i * .4} ${-33 + i * 4} ${11 - i * .6} ${-28 + i * 4}`, .6, .55);
          groove(gg, 'M -8 -6 C -4 -4 2 -4 8 -6', .6, .5);
        }
      });
    });
    S.head = part([-17, -25, 23, 4], k, g => {
      skin(g, 'M -4 -16 C -9 -20 -13 -22 -16.6 -22.4 C -13.4 -18 -9.4 -14 -5 -12 Z', [-17, -23, -4, -12], 411, { lo: '#05060a' });
      skin(g, 'M -6 -2 C -9 -6 -9.6 -13 -7 -18 C -4 -22.6 3 -23.4 8 -20 C 12 -17 16 -14 20.6 -11.6 C 21.4 -10.4 21 -9 19.6 -8.6 L 12 -6.4 C 8 -4 2 -1.6 -6 -2 Z', [-9.6, -23.4, 21.4, -1.6], 412, {
        center: [4, -16], paint: gg => {
          gg.fillStyle = '#f0e8d0'; for (let x = 8.6; x < 19.6; x += 1.2) { gg.beginPath(); gg.moveTo(x, -6.6 - (x - 8) * .2); gg.lineTo(x + .5, -4.4 - (x - 8) * .18); gg.lineTo(x + 1, -6.8 - (x - 8) * .2); gg.fill(); }
          groove(gg, 'M -2 -16 C 2 -14 6 -12.6 12 -12', .6, .6); groove(gg, 'M 0 -20 C 4 -20 9 -18 14 -14.6', .5, .5);
          const orb = P('M 4.6 -16.4 C 6.4 -17.2 8.6 -16.8 9.4 -15.2 C 8.6 -13.6 6.4 -13.2 4.8 -14 Z'); gg.fillStyle = '#050304'; gg.fill(orb);
        }
      });
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 7.2, -15.2, 3.4, 1.8, -.2, 'rgba(255,230,90,.95)', .95); glowDot(g, 7.4, -15.2, .9, 'rgba(255,255,220,1)', 1); g.restore();
    });
    S.jaw = part([-1, -3, 20, 5], k, g => skin(g, 'M 0 -1 C 4 0 10 1 17.6 -.4 C 19 .2 19 1.6 17.6 2.2 C 12 3.6 5 3.6 1 2.4 C -.6 1.4 -.8 0 0 -1 Z', [-.8, -1, 19, 3.6], 413, {
      paint: gg => { gg.fillStyle = '#f0e8d0'; for (let x = 5; x < 17; x += 1.3) { gg.beginPath(); gg.moveTo(x, .2); gg.lineTo(x + .55, -2.4); gg.lineTo(x + 1.1, .2); gg.fill(); } }
    }));
    S.armU = part([-6, -4, 6, 34], k, g => skin(g, 'M -4 -1 C -5.4 8 -4.6 18 -3.6 28 C -3.8 32.6 3.4 32.6 3.2 28 C 4.4 18 5.4 8 4 -1 C 2 -3.4 -2 -3.4 -4 -1 Z', [-5.4, -3, 5.4, 32], 421, { axis: [-5, 0, 5, 0], paint: gg => groove(gg, 'M 1.6 2 C 2.6 10 2 20 1 28', .5, .5) }));
    S.armL = part([-7, -2, 10, 45], k, g => {
      skin(g, 'M -3.2 0 C -3.6 10 -3 20 -2.4 26 L 2.6 26 C 3.2 20 3.8 10 3.4 0 C 3.4 -3.4 -3.2 -3.4 -3.2 0 Z', [-3.6, -2.6, 3.8, 26], 422, { axis: [-4, 0, 4, 0] });
      [[-2.4, 0], [0, 2], [2.4, 1]].forEach(([x, e], i) => bone(g, `M ${x - .8} 30 C ${x - 1} ${36 + e} ${x + .6} ${40 + e} ${x + 4} ${42 + e} C ${x + 1.8} ${38 + e} ${x + 1.2} ${35 + e} ${x + 1} 30 Z`, [x - 1, 30, x + 4, 42 + e], 423 + i, { base: '#2a241c', hi: '#8a7e66', lo: '#0a0806', rim: 'rgba(255,240,210,.35)', lw: .5 }));
      skin(g, 'M -3.4 25 C -4.6 27 -4.6 30 -3.6 32 L 4 32 C 5 30 5 27 3.6 25 Z', [-4.6, 25, 5, 32], 426);
    });
    S.thigh = part([-7, -5, 7, 35], k, g => skin(g, 'M -5.6 -2 C -6.4 8 -5 20 -4.2 29 C -4.4 34 4.2 34 4 29 C 5 20 6.4 8 5.6 -2 C 3 -4.6 -3 -4.6 -5.6 -2 Z', [-6.4, -4, 6.4, 33], 431, { axis: [-6, 0, 6, 0] }));
    S.shin = part([-6, -4, 6, 32], k, g => skin(g, 'M -4 0 C -4.4 10 -3.4 20 -3 30 L 2.4 30 C 3 20 3.8 10 3.6 0 C 3.6 -3.6 -4 -3.6 -4 0 Z', [-4.4, -2.8, 3.8, 30], 432, { axis: [-5, 0, 5, 0] }));
    S.foot = part([-6, -3, 19, 12], k, g => {
      skin(g, 'M -3 -1.6 C -4.6 2 -4.4 6 -3 9.6 L 13 10 C 15 9.6 15.4 8.4 14 7.6 L 6 6 C 3 4 1 1 -.4 -2 Z', [-4.6, -2, 15.4, 10], 433);
      [12, 14.4].forEach((x, i) => bone(g, `M ${x} 8 C ${x + 2} 8 ${x + 3.6} 9 ${x + 4} 11 C ${x + 2.6} 10.4 ${x + 1.2} 10 ${x} 10 Z`, [x, 8, x + 4, 11], 434 + i, { base: '#2a241c', hi: '#8a7e66', lo: '#0a0806', lw: .4 }));
    });
    return S;
  }
  const GB = { lean: .95, hx: 0, hy: 0, thF: .65, knF: 1.35, ftF: .25, thB: .15, knB: 1.2, ftB: .25, shF: 1.15, elF: .35, wrF: 0, shB: .85, elB: .45, wrB: 0, head: -.55, jaw: .15, rot: 0, rpx: 0, rpy: 0 };
  const GH_ANIMS = {
    idle: { n: 8, loop: true, dur: 1.0, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, GB, { lean: .95 + .04 * s, hy: 1.4 * s, shF: 1.15 + .06 * s, shB: .85 - .06 * s, head: -.55 + .08 * Math.sin(u * TAU * 2), jaw: .15 + .15 * Math.max(0, Math.sin(u * TAU * 2)) }); } },
    // galope: patas traseras con pies plantados y las garras delanteras alternándose como un cuadrúpedo
    run: { n: 14, loop: true, stride: 170, pose: u => { const G = gait(GD, { stride: 170, duty: .38, hip: 42, bob: 3, lift: 14, heel: 0, toe: .6, roll: .4, kick: 8, run: true, footL: 14, reach: 3 }, u), nx = G.nx;
      return Object.assign({}, GB, G.ps, { ftF: G.ps.ftF + .25, ftB: G.ps.ftB + .25, lean: .85 + .06 * G.bob, shF: 1.05 + .75 * nx, elF: .3 + .2 * Math.max(0, -nx), shB: 1.05 - .75 * nx, elB: .35 + .2 * Math.max(0, nx), head: -.5 - .05 * G.bob, jaw: .3 }); } },
    stun: stunOf(GB, { lean: .7, head: -.3, shF: 1.4, shB: 1.2 }),
    attack: { n: 10, dur: .7, wind: .3, strike: .12, pose: u => kf(GB, [
      [0, {}],
      [.42, { lean: .5, shF: 2.7, elF: .9, shB: 1.6, jaw: .7, head: -.25, thF: .8, knF: 1.6 }, eOut],
      [.58, { lean: 1.1, hx: 10, shF: .55, elF: .1, shB: .5, jaw: .9, head: -.6, thF: .9, knF: 1.0, thB: -.4, knB: .6 }, snap],
      [.8, { lean: 1.0, hx: 10, shF: .7, elF: .2, jaw: .4 }],
      [1, {}]
    ], u) },
    leap: { n: 3, pose: u => kf(GB, [[0, { lean: .7, thF: .9, knF: 1.9, thB: .5, knB: 1.8, shF: 1.6, shB: 1.4, jaw: .5 }], [.5, { lean: .55, thF: -.1, knF: .3, thB: -.8, knB: .4, shF: 2.0, elF: .2, shB: 1.85, elB: .2, jaw: .9, head: -.3 }], [1, { lean: .8, thF: .7, knF: 1.2, thB: .1, knB: 1.0, shF: 1.5, elF: .3, shB: 1.3, jaw: .6 }]], u) },
    hurt: { n: 4, dur: .3, pose: u => kf(GB, [[0, {}], [.3, { lean: .4, hx: -5, head: -.2, jaw: .8, shF: .3, shB: 2.2 }, snap], [1, { lean: .8 }]], u) },
    death: { n: 10, dur: 1.0, pose: u => kf(GB, [
      [0, { lean: .4, hx: -5, head: -.2, jaw: .8 }],
      [.4, { lean: .9, thF: 1.1, knF: 2.2, thB: .5, knB: 2.1, shF: .6, elF: .8, shB: .4, elB: .8, head: -.3, jaw: .9 }, eIn],
      [1, { lean: .5, thF: 1.2, knF: 2.3, thB: .6, knB: 2.2, shF: 1.6, elF: .4, shB: 1.4, elB: .4, head: -.2, jaw: .9, rot: .9, rpx: 22 }, eIn]
    ], u) }
  };

  // ===================================================================
  //  CABALLERO HUECO — armadura oxidada, gran yelmo con cuernos,
  //  escudo torre y maza (enemigo resistente que guarda zonas)
  // ===================================================================
  function revenantRig(parts, noShield) {
    backs(parts, .5);
    return {
      name: 'revenant', dims: KD, parts,
      nearItem: () => ({ behind: true, draw: (M, pp, mark) => { pp(parts.sword); mark('tip', 66, 0); mark('hilt', 40, 0); } }),
      frontItem: (ps, M, pp, mark) => {
        if (noShield) return;   // desarmado: sin escudo torre
        const d = KD; M.save();
        M.translate(d.sh[0], d.sh[1]); M.rotate(-ps.shB); M.translate(0, d.UL); M.rotate(-ps.elB); M.translate(0, d.FL);
        M.rotate(ps.shB + ps.elB - .04); M.translate(6, -2);
        pp(parts.shield); mark('shield', 0, 0);
        M.restore();
      }
    };
  }
  const REV_LOOK = { kind: 'rust', trim: null, helm: 'horned', weapon: 'mace', tower: true, cross: false, seed: 7, tab: { base: '#5a1418', hi: '#9a2c2a', lo: '#1a0406', back: ['#3a0c10', '#6a1c1e', '#120204'], dirt: .5 } };
  const RB = Object.assign({}, KB, { lean: .1, shB: 1.1, elB: .85, shF: .35, elF: .95, wrF: -.95, head: .05 });
  const RV_ANIMS = {
    idle: { n: 8, loop: true, dur: 1.8, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, RB, { lean: .1 + .015 * s, hy: 1 * s, shF: .35 + .04 * s, shB: 1.1 + .03 * s, head: .05 - .03 * s }); } },
    // paso pesado: cadera baja, rebote marcado al apoyar y escudo firme delante
    walk: { n: 16, loop: true, stride: 118, pose: u => { const G = gait(KD, { stride: 118, duty: .6, hip: 67, bob: 2.6, lift: 10, heel: .2, toe: .4, roll: .62, footL: 14 }, u), nx = G.nx;
      return Object.assign({}, RB, G.ps, { lean: .14 + .02 * G.bob, shF: .35 - .1 * nx, shB: 1.1 + .04 * nx, head: .05 - .02 * G.bob }); } },
    stun: stunOf(RB, { lean: .1, shF: .3, shB: .7 }),
    attack: { n: 14, dur: 1.3, wind: .6, strike: .14, pose: u => kf(RB, [
      [0, {}],
      [.44, { lean: -.22, hy: -3, shF: 3.0, elF: .8, wrF: -.5, shB: .7, elB: .6, thF: .2, knF: .2, thB: -.35, knB: .3, head: -.05 }, eOut],
      [.56, { lean: .5, hx: 8, hy: 5, shF: .8, elF: .1, wrF: -2.0, shB: .6, elB: .5, thF: .85, knF: 1.0, thB: -.7, knB: .35, head: .15 }, snap],
      [.82, { lean: .45, hx: 8, hy: 5, shF: .8, elF: .12, wrF: -2.0, shB: .6, elB: .5, thF: .85, knF: 1.0, thB: -.7, knB: .35 }],
      [1, {}]
    ], u) },
    hurt: { n: 4, dur: .3, pose: u => kf(RB, [[0, {}], [.3, { lean: -.18, hx: -3, head: -.15, shB: 1.4 }, snap], [1, {}]], u) },
    death: { n: 14, dur: 1.6, pose: u => kf(RB, [
      [0, { lean: -.2, hx: -3, head: -.2 }],
      [.4, { lean: .3, thF: 1.15, knF: 2.35, ftF: .9, thB: .25, knB: 2.3, ftB: .9, shF: .3, elF: .3, wrF: -1.3, shB: .4, elB: .3, head: .4 }, eIn],
      [1, { lean: .3, thF: 1.15, knF: 2.35, ftF: .9, thB: .25, knB: 2.3, ftB: .9, shF: 1.7, elF: .25, wrF: -.9, shB: 1.6, elB: .2, head: .2, rot: 1.48, rpx: 18 }, eIn]
    ], u) }
  };

  // ===================================================================
  //  MURCIÉLAGO DEMONÍACO — membranas translúcidas, pelaje, ojos rojos
  // ===================================================================
  function paintBat(k) {
    const S = {};
    S.body = part([-14, -14, 19, 10], k, g => {
      organic(g, P('M -11 2 C -12 -3 -8 -7 -2 -7 C 3 -7 6 -5 8 -3 C 9 -7 11 -11 12 -12.4 C 12.8 -9 12.8 -6 12.2 -4 C 13.6 -6.4 15.2 -8.6 16.2 -9.2 C 16.6 -6 15.6 -3 14.8 -1.6 C 16.6 -.6 17.8 .6 17.8 2 C 17.2 3 15.6 3.4 14.2 3 C 11 6 6 7.2 0 6.6 C -5 6.2 -9.6 5 -11 2 Z'), [-12, -12.4, 17.8, 7.2], {
        base: '#221c1a', hi: '#5c4e48', lo: '#060404', seed: 501, grain: .7, rim: 'rgba(210,200,195,.24)', center: [6, -3],
        paint: gg => { scratches(gg, [-11, -7, 14, 6], 70, 502, { ang: Math.PI * .95, spread: .7, len: 2.6, rgb: '150,110,120', a: .5, w: .3 }); gg.fillStyle = '#f2ece0'; [[14.6, 3], [16, 2.6]].forEach(([x, y]) => { gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x + .4, y + 2.4); gg.lineTo(x + .9, y); gg.fill(); }); }
      });
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 13.4, -1.6, 2.6, 1.8, 0, 'rgba(255,40,40,.95)', 1); glowDot(g, 13.6, -1.6, .8, 'rgba(255,220,200,1)', 1); g.restore();
      skin(g, 'M -8 4 L -11 8.6 L -9.4 8.8 L -7.6 6 Z M -4 5 L -6 9.4 L -4.6 9.4 L -3 6 Z', [-11, 4, -3, 9.4], 503, { base: '#1a1014', hi: '#4a3036' });
    });
    S.wing = part([-34, -30, 4, 6], k, g => {
      const mem = P('M 0 0 L -6 -14 L -30 -22 C -27 -18 -27 -14 -28 -10.4 C -24 -10 -22 -8 -21 -5 C -18 -6 -15 -4 -14 -.6 C -10 -1.4 -6 0 -3 3 Z');
      g.save(); g.globalAlpha = .92;
      organic(g, mem, [-30, -22, 0, 3], { base: '#2a2222', hi: '#5e5050', lo: '#0a0606', seed: 511, grain: .5, rim: 'rgba(205,195,190,.32)', center: [-12, -12], ol: 'rgba(8,2,4,.95)',
        paint: gg => { gg.strokeStyle = 'rgba(30,8,14,.55)'; gg.lineWidth = .3; for (let i = 0; i < 8; i++) { gg.beginPath(); gg.moveTo(-6 - i * 2.4, -14 + i * .4); gg.quadraticCurveTo(-10 - i * 2, -6, -6 - i * 2, 0); gg.stroke(); } } });
      g.restore();
      const fing = 'M 0 0 L -6 -14 M -6 -14 L -30 -22 M -6 -14 L -28 -10.4 M -6 -14 L -21 -5 M -6 -14 L -14 -.6';
      g.save(); g.lineCap = 'round'; g.strokeStyle = '#120a0e'; g.lineWidth = 1.6; g.stroke(P(fing)); g.strokeStyle = '#5a4c48'; g.lineWidth = .7; g.stroke(P(fing)); g.restore();
      bone(g, 'M -6.6 -16 C -8 -18 -7.6 -20.4 -6 -21 C -6 -19 -5.4 -17.4 -4.6 -16 Z', [-8, -21, -4.6, -16], 512, { base: '#3a302a', hi: '#9a8a7a', lw: .3 });
    });
    S.wingB = D.shade(S.wing, .5, '#08040a');
    return S;
  }
  function composeBat(g, rig, ps, base, rec, shadows) {
    const M = new Mx(g, base), { pp, mark, drop } = helpers(g, M, base, rec, shadows), p = rig.parts;
    M.save(); M.translate(0, ps.by || 0); M.rotate(ps.tilt || 0);
    const wing = (part, a, sy) => { M.save(); M.translate(2, -4); M.rotate(a); M.g.scale(1, sy); M.m[2] *= sy; M.m[3] *= sy; pp(part); M.restore(); };
    wing(p.wingB, ps.wa - .2, ps.ws * .85);
    pp(p.body); mark('head', 12, -6); mark('eye', 13.4, -1.6);
    wing(p.wing, ps.wa, ps.ws);
    M.restore(); drop(false);
  }
  const BT_ANIMS = {
    fly: { n: 6, loop: true, dur: .26, pose: u => { const s = Math.cos(u * TAU); return { wa: .12 + .35 * s, ws: s * 1.0 + (s < 0 ? -.05 : 0), by: 2.6 * s, tilt: -.05 }; } },
    dive: { n: 2, pose: u => ({ wa: -.9 - .1 * u, ws: .45, by: 0, tilt: .45 }) },
    hang: { n: 1, pose: () => ({ wa: .9, ws: -.55, by: 0, tilt: 0 }) },
    hurt: { n: 2, pose: u => ({ wa: .3 - u * .2, ws: -.8, by: 0, tilt: -.4 }) },
    dead: { n: 1, pose: () => ({ wa: .5, ws: -.35, by: 0, tilt: 0 }) }
  };

  // ===================================================================
  //  ENEMIGOS DE CADA ZONA (2026-11-22): «pieles» sobre las IA de siempre, con su propio aspecto, para que en la
  //  biblioteca, la aldea, el pantano, el bosque y los salones no sean siempre los mismos esqueletos y necrófagos.
  //  Mismo rig y mismas animaciones que su base (las cajas de golpe no cambian); se pintan encima de sus piezas.
  // ===================================================================
  // LIBRO MALDITO (biblioteca, IA de murciélago): vuela batiendo las tapas; entre las páginas, un ojo
  function paintBook(k) {
    const S = {};
    const LEATH = { base: '#3a1414', hi: '#7a3a2e', lo: '#0c0404', grain: .6, grime: .5, pores: .2, rim: 'rgba(240,200,170,.3)' };
    S.body = part([-14, -10, 16, 10], k, g => {
      organic(g, P('M -11 -6 L 12 -6 L 13 6 L -10 6 Z'), [-11, -6, 13, 6], { base: '#b8ab8a', hi: '#e6dcc0', lo: '#4a4030', seed: 531, grain: .4, grime: .55, pores: 0, paint: gg => {
        gg.strokeStyle = 'rgba(70,56,36,.6)'; gg.lineWidth = .25; for (let y = -5; y < 6; y += 1.1) { gg.beginPath(); gg.moveTo(-10.6, y); gg.lineTo(12.4, y + .2); gg.stroke(); }   // cantos de las páginas
        gg.fillStyle = 'rgba(60,20,10,.4)'; gg.beginPath(); gg.ellipse(4, 3, 5, 2, 0, 0, TAU); gg.fill();   // mancha de humedad
      } });
      leather(g, P('M -12 -6.6 C -14 -3 -14 3 -12 6.6 L -10 6.6 L -10 -6.6 Z'), [-14, -6.6, -10, 6.6], Object.assign({ seed: 532 }, LEATH));   // lomo
      // el ojo que mira desde la abertura de las páginas
      g.fillStyle = '#140606'; g.beginPath(); g.ellipse(6, -.4, 3, 1.8, 0, 0, TAU); g.fill();
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 6.2, -.4, 2.4, 1.4, 0, 'rgba(255,90,40,.7)', .7); glowDot(g, 6.4, -.5, .5, 'rgba(255,230,200,1)', 1); g.restore();
    });
    S.wing = part([-34, -30, 6, 6], k, g => {
      // hojas sueltas que asoman bajo la tapa
      for (let i = 0; i < 3; i++) organic(g, P(`M 0 2 L ${-3 + i} ${-20 + i * 2} L ${-26 + i * 2} ${-21 + i * 3} L ${-25 + i * 2} ${-1 + i} Z`), [-26, -21, 0, 2], { base: '#c8bc9c', hi: '#f0e8d0', lo: '#5a5040', seed: 540 + i, grain: .3, grime: .4, pores: 0, lw: .3 });
      // tapa de cuero repujado con cantoneras de latón
      leather(g, P('M 0 3 L -4 -23 L -30 -25 L -29 1 Z'), [-30, -25, 0, 3], Object.assign({ seed: 535, paint: gg => {
        D.groove(gg, 'M -3 0 L -6 -20 L -27 -22 L -26.4 -1 Z', .5, .6);
        gg.strokeStyle = 'rgba(200,160,90,.35)'; gg.lineWidth = .4; gg.beginPath(); gg.moveTo(-15, -6); gg.lineTo(-17, -16); gg.moveTo(-11, -11); gg.lineTo(-21, -11); gg.stroke();   // cruz grabada
      } }, LEATH));
      for (const [x, y] of [[-29, -24], [-28.4, 0]]) metal(g, P(`M ${x} ${y - 2} L ${x + 4} ${y - 2} L ${x + 4} ${y + 2} L ${x} ${y + 2} Z`), [x, y - 2, x + 4, y + 2], { kind: 'bronze', seed: 537 + x, scr: 0, env: false, trim: null });
    });
    S.wingB = D.shade(S.wing, .5, '#08040a');
    return S;
  }
  // sobre las piezas ya pintadas de su base: tinte de la piel, ropas, sogas, algas…
  const tintOn = (p, rgb, a) => D.paintOn(p, [-40, -60, 40, 60], g => { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(${rgb},${a})`; g.fillRect(-60, -80, 120, 160); });
  const strands = (g, pts, col, len, seed) => { const r = D.rng(seed); g.save(); g.lineCap = 'round'; for (const [x, y] of pts) { const L = len * (.6 + r() * .7); g.strokeStyle = col; g.lineWidth = .5 + r() * .6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - .5) * 3, y + L * .5, x + (r() - .5) * 2, y + L); g.stroke(); } g.restore(); };
  // APESTADO (aldea, IA de zombi): capucha de arpillera, vendas sucias sobre la boca y bubas negras
  function plagued(S, k) {
    // (2026-12-02) el capuchón era del mismo pardo oscuro que la piel y a escala de juego no se distinguía del zombi.
    // Un capuchón claro tampoco bastó (mismo valor que la piel del zombi). Ahora viste el hábito gris oscuro de
    // leproso (capucha, sayo hasta la cadera ceñido con cuerda, mangas) y lleva la campanilla de bronce en la mano:
    // a escala de juego se lee una figura encapuchada oscura con la cara vendada clara.
    ['torso', 'head', 'armU', 'armL', 'jaw'].forEach(n => S[n] && tintOn(S[n], '120,110,60', .2));
    const BURLAP = { base: '#3a3631', hi: '#6a6458', lo: '#0c0a08', dirt: .35, weave: .75 };
    D.paintOn(S.torso, [-15, -51, 17, 8], g => {
      cloth(g, P('M -13 -30 C -13.6 -40 -9 -48 0 -49.6 C 8 -50.4 14.6 -46 15.6 -38 C 16 -30 15 -22 15.6 -12 C 16 -4 16.4 2 16 6 L 13 4 L 10.6 7.6 L 7.6 4.4 L 4.6 7.8 L 1.6 4.6 L -1.6 7.8 L -4.4 4.4 L -7.4 7.6 L -10 4.4 L -12.6 7.4 C -13.4 0 -13.2 -10 -13 -20 Z'), [-13.6, -50.4, 16.4, 7.8],
        Object.assign({ seed: 553, folds: ['M -6 -46 C -7 -30 -7 -14 -6 4', 'M 6 -48 C 7 -32 6 -14 7 5', 'M 12 -36 C 13 -24 12.6 -10 13 3'], fw: .9 }, BURLAP));
      const belt = P('M -13 -6.4 C -2 -4.4 6 -4.2 16 -6 L 16 -3.6 C 6 -1.8 -2 -2 -13 -4 Z');
      g.fillStyle = '#5e4c32'; g.fill(belt); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = .4; g.stroke(belt);
      g.strokeStyle = 'rgba(170,146,104,.45)'; g.lineWidth = .35; g.setLineDash([.6, 1]); g.stroke(P('M -12 -5 C -2 -3.2 6 -3 15 -4.8')); g.setLineDash([]);
      g.strokeStyle = '#5e4c32'; g.lineWidth = 1; g.lineCap = 'round'; g.stroke(P('M 9 -4 C 9.4 -1 9 2 9.8 5.4')); g.lineCap = 'butt';   // cabo de la cuerda
    });
    D.paintOn(S.armU, [-7, -3, 7, 29], g => cloth(g, P('M -6 -1 C -6.4 8 -6 16 -5 22 L -3 20 L -1 23.6 L 1 20 L 3 23.4 L 5.4 21 C 6 15 6.4 8 6 -1 Z'), [-6.4, -1, 6.4, 23.6], Object.assign({ seed: 554, folds: ['M 0 1 C .4 8 0 15 .4 20'], fw: .6 }, BURLAP)));
    // campanilla de leproso colgando de la mano (solo la de delante, como la pala del sepulturero)
    S.armLB = D.shade(S.armL, .5, '#070814');
    S.armL = merge(S.armL, part([-5, 25, 7, 42], k, g => {
      g.strokeStyle = '#2a2016'; g.lineWidth = .7; g.stroke(P('M .6 27 C .9 29 .8 30.6 1 32'));
      metal(g, P('M -1.4 33 C -1.6 34.6 -2.2 37 -3.2 38.4 L 5.2 38.4 C 4.2 37 3.6 34.6 3.4 33 C 3 31.6 -1 31.6 -1.4 33 Z'), [-3.2, 31.6, 5.2, 38.4], { kind: 'bronze', seed: 555, scr: 2, rust: .3, paint: gg => { gg.fillStyle = 'rgba(70,40,14,.4)'; gg.globalCompositeOperation = 'multiply'; gg.fillRect(-4, 31, 10, 8); gg.globalCompositeOperation = 'source-over'; } });
      g.fillStyle = '#1a120a'; g.beginPath(); g.ellipse(1, 38.6, 3.8, .7, 0, 0, TAU); g.fill();
      g.fillStyle = '#6a4c22'; g.beginPath(); g.arc(1.2, 39.6, .8, 0, TAU); g.fill();   // badajo
    }));
    D.paintOn(S.head, [-12, -30, 15, 4], g => {
      cloth(g, P('M -11 -1 C -13.6 -12 -12.6 -23 -7.4 -27.6 C -2 -31.6 6.4 -31 10.6 -27 C 12.2 -24.8 12.6 -22.4 12 -20 C 8 -22.4 4 -23.4 0 -22.4 C -4 -20.4 -6 -14 -6.4 -8 C -7.4 -4.4 -9 -1.8 -11 -1 Z'), [-13.6, -31.6, 12.6, -1],
        Object.assign({ seed: 551, folds: ['M -8 -24 C -9 -16 -9 -10 -8 -3', 'M 2 -29 C -2 -24 -4 -18 -5 -12'], fw: .8 }, BURLAP));
      cloth(g, P('M 1 -10.6 C 5 -11.6 9 -11.4 12.6 -10 L 12 -6 C 8 -6.6 4 -6.4 .6 -5.4 Z'), [.6, -11.6, 12.6, -5.4], { base: '#a49a80', hi: '#d6ccb0', lo: '#4a4232', seed: 552, dirt: .5, folds: ['M 4 -11 L 3.6 -6', 'M 8 -11.2 L 7.8 -6.4'], fw: .5 });   // vendas
      for (const [x, y, s] of [[-1, -15, 1.3], [5, -17.6, 1]]) { g.fillStyle = '#1a0a14'; g.beginPath(); g.ellipse(x, y, s, s * .8, 0, 0, TAU); g.fill(); }   // bubas en la cara
    });
    // cola de la capucha (liripipe) que cae por la espalda: da al apestado una silueta propia
    // (la cabeza va muy vencida hacia delante: con la cola corta parecía un gancho sobre la nuca; baja hasta la espalda)
    S.head = merge(part([-22, -28, -6, 26], k, g => cloth(g, P('M -9 -26 C -14 -24.6 -17.6 -16 -18 -6 C -18.2 4 -17.2 14 -15.4 22.6 L -13.8 22.4 C -14.4 14 -14.4 6 -13.6 -2 C -12.8 -10 -11 -17 -7.6 -21.6 Z'), [-18.2, -26, -7.6, 22.6],
      Object.assign({ seed: 556, folds: ['M -12 -22 C -15.4 -14 -16 0 -15 18'], fw: .5 }, BURLAP))), S.head);
    return S;
  }
  // AHOGADO (pantano, IA de zombi): piel hinchada y verdosa, brillo de agua y algas que le cuelgan
  function drowned(S) {
    ['torso', 'head', 'armU', 'armL', 'shin', 'foot', 'jaw'].forEach(n => S[n] && tintOn(S[n], '50,110,96', .3));
    const weed = 'rgba(40,58,30,.9)';
    D.paintOn(S.head, [-12, -30, 15, 4], g => { strands(g, [[-8, -24], [-6, -26], [-3, -27], [0, -27.4], [3, -27], [-9, -20]], weed, 14, 561); g.fillStyle = 'rgba(220,240,235,.4)'; g.beginPath(); g.ellipse(4, -22, 3, 1.2, -.3, 0, TAU); g.fill(); });
    D.paintOn(S.armL, [-6, -2, 9, 37], g => strands(g, [[-2, 6], [1, 10], [2, 16]], weed, 12, 562));
    D.paintOn(S.torso, [-15, -51, 17, 8], g => { strands(g, [[-8, -44], [-2, -46], [6, -46], [12, -40]], weed, 16, 563); g.fillStyle = 'rgba(220,240,235,.3)'; g.beginPath(); g.ellipse(8, -34, 3, 6, .2, 0, TAU); g.fill(); });
    return S;
  }
  // AHORCADO (bosque, IA de necrófago): la soga aún al cuello, con el cabo deshilachado colgando a la espalda
  // (2026-12-02) la soga era un hilo fino del color de la piel y el cabo subía como un cuerno: no se distinguía del
  // necrófago. Ahora es una soga gruesa de cáñamo claro, con el nudo de horca en la nuca y el cabo cortado colgando
  // por la espalda, y la piel más cenicienta y amoratada
  const ROPE = ['#1c140a', '#62503a', 'rgba(170,146,104,.5)'];
  const ropeLine = (g, d, w) => { const p = P(d); g.save(); g.lineCap = 'round'; g.strokeStyle = ROPE[0]; g.lineWidth = w + 1.1; g.stroke(p); g.strokeStyle = ROPE[1]; g.lineWidth = w; g.stroke(p); g.setLineDash([.5, 1.1]); g.strokeStyle = ROPE[2]; g.lineWidth = w * .75; g.stroke(p); g.restore(); };
  function hanged(S, k) {
    ['torso', 'head', 'armU', 'armL', 'jaw'].forEach(n => S[n] && tintOn(S[n], '74,58,92', .24));
    D.paintOn(S.head, [-17, -25, 23, 4], g => {
      ropeLine(g, 'M -7 -2.4 C -1 1.6 5 1.8 10.4 -1', 2.6);   // lazada al cuello
      // nudo de horca: vueltas apretadas en la nuca
      for (let i = 0; i < 4; i++) ropeLine(g, `M ${-10.4 + i * .2} ${-6.4 + i * 1.5} C ${-8.6 + i * .2} ${-7 + i * 1.5} ${-6.6 + i * .2} ${-6.4 + i * 1.5} ${-6 + i * .2} ${-5.4 + i * 1.5}`, 1.5);
    });
    // el cabo cortado cuelga por la espalda y acaba deshilachado
    S.head = merge(S.head, part([-26, -10, -5, 16], k, g => {
      ropeLine(g, 'M -9 -3.4 C -14 -4 -19 -1 -21.4 8', 2.4);
      strands(g, [[-21.4, 8], [-21, 8.2], [-21.8, 7.8], [-21.2, 8.4]], 'rgba(130,108,72,.85)', 3.4, 571);
    }));
    D.paintOn(S.torso, [-16, -46, 18, 8], g => cloth(g, P('M -9 -2 C -11 -10 -11 -20 -9 -28 L -4 -26 L -6 -20 L -2 -24 L -3 -16 L 2 -20 L 1 -12 L 6 -14 L 5 -6 L 8 -4 C 6 0 0 1 -9 -2 Z'), [-11, -28, 8, 1], { base: '#3a3630', hi: '#6a645a', lo: '#0c0a08', seed: 572, dirt: .5, fw: .6 }));   // camisa hecha jirones
    return S;
  }
  // GUARDIA DE LA CORTE (salones, IA de esqueleto): jubón granate podrido con ribete de oro gastado y gola
  // (2026-12-02) sin el bacinete de los demás esqueletos: gorra de terciopelo con pluma caída y gorguera grande, para
  // que su silueta no sea la misma que la del guerrero, el lancero y el fundidor
  function courtier(S, k) {
    D.paintOn(S.torso, [-14, -54, 18, 10], g => {
      cloth(g, P('M -10 -46 C -6 -50 4 -51 12 -47 C 14 -36 14 -22 13 -6 L 9 -2 L 6 -6 L 2 -1 L -2 -5 L -6 -1 L -9 -5 C -11 -18 -11 -34 -10 -46 Z'), [-11, -51, 14, -1], { base: '#4a0e18', hi: '#8a2a34', lo: '#120206', seed: 581, dirt: .4, folds: ['M -4 -46 C -5 -32 -5 -18 -4 -4', 'M 6 -48 C 7 -34 7 -20 6 -6'], fw: 1.2 });
      D.gild(g, 'M 12 -46 C 13.4 -34 13.4 -20 12.4 -7', .5); D.gild(g, 'M -9.6 -44 C -10.6 -32 -10.6 -18 -9.4 -6', .45);
      for (let y = -42; y < -10; y += 7) { g.fillStyle = '#8a6a2a'; g.beginPath(); g.arc(3, y, .9, 0, TAU); g.fill(); }   // botonadura
    });
    // gorguera de lechuguilla: dos filas de cañones de lienzo sucio alrededor del cuello, más ancha que los hombros
    S.torso = merge(S.torso, part([-16, -58, 22, -40], k, g => {
      const LACE = { base: '#a8a090', hi: '#e2dccc', lo: '#3e3a30', weave: .6, lw: .3, dirt: .25 };
      for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
        const x = -10 + i * 3.1 + row * 1.5, y = -48.6 - row * 3.4, r = 2.4 - row * .3;
        cloth(g, P(`M ${x - r} ${y} C ${x - r - .4} ${y - r * 1.5} ${x + r + .4} ${y - r * 1.5} ${x + r} ${y} C ${x + r + .4} ${y + r * 1.3} ${x - r - .4} ${y + r * 1.3} ${x - r} ${y} Z`), [x - r - .6, y - r * 1.6, x + r + .6, y + r * 1.4], Object.assign({ seed: 590 + i + row * 9 }, LACE));
      }
    }));
    S.head = merge(S.head, part([-26, -40, 18, -18], k, g => {
      // pluma pálida que cae hacia atrás
      organic(g, P('M -5 -32 C -11 -34.6 -19 -32 -24 -22 C -23.4 -20.8 -22.4 -20.8 -21.6 -22 C -17.6 -28 -11.4 -30.8 -5 -29.6 Z'), [-24, -34.6, -5, -20.8], { base: '#9a968c', hi: '#dcd8cc', lo: '#3a3834', seed: 595, grain: .3, pores: 0, lw: .3,
        paint: gg => { gg.strokeStyle = 'rgba(40,38,34,.5)'; gg.lineWidth = .25; for (let i = 0; i < 10; i++) { const t = i / 10; gg.beginPath(); gg.moveTo(-6 - t * 16, -31.6 + t * 6 - t * t * 2); gg.lineTo(-8 - t * 16, -29.4 + t * 7); gg.stroke(); } } });
      // gorra plana de terciopelo vino, ladeada sobre el cráneo, con cinta dorada y broche
      const cap = P('M -13 -24 C -15 -30 -9 -35.4 0 -35.6 C 8 -35.6 14 -33 15.4 -29 C 15.8 -27.4 14.4 -26.6 12.6 -26.8 C 6 -27.6 -2 -27 -8 -25.4 C -10.4 -24.6 -12 -23.4 -13 -24 Z');
      cloth(g, cap, [-15, -35.6, 15.8, -23.4], { base: '#3a0a16', hi: '#7a2232', lo: '#0e0206', seed: 596, folds: ['M -6 -34 C -7 -30 -7 -27 -6 -25.6', 'M 6 -35 C 7 -31 7 -29 6.6 -27.4'], fw: .8, dirt: .3 });
      D.gild(g, 'M -12 -25 C -6 -27.6 4 -28.4 13 -27.4', .55);
      g.fillStyle = '#b08a3a'; g.beginPath(); g.arc(-5, -31, 1.2, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,240,200,.5)'; g.beginPath(); g.arc(-5.3, -31.3, .45, 0, TAU); g.fill();
    }));
    return S;
  }
  // (2026-11-23) más zonas: el cementerio, la forja, los menhires y el castillo también tienen los suyos.
  // merge: une dos piezas en una más grande (b encima de a) para añadir lo que no cabe en el recuadro de la base
  // (el ala del sombrero, la pala, la lanza…) sin volver a pasar el pase pictórico sobre lo ya pintado.
  const merge = (a, b) => {
    const k = a.k, x0 = Math.min(-a.ox, -b.ox), y0 = Math.min(-a.oy, -b.oy);
    const x1 = Math.max(-a.ox + a.cv.width / k, -b.ox + b.cv.width / k), y1 = Math.max(-a.oy + a.cv.height / k, -b.oy + b.cv.height / k);
    const [c, g] = D.mk((x1 - x0) * k, (y1 - y0) * k); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); D.put(g, a); D.put(g, b);
    return { cv: c, ox: -x0, oy: -y0, k };
  };
  const glowLine = (g, d, w, col) => { g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = w * 2.6; g.globalAlpha = .35; g.stroke(P(d)); g.globalAlpha = 1; g.lineWidth = w; g.stroke(P(d)); g.restore(); };
  const WOOD = { base: '#4a3420', hi: '#8a6440', lo: '#140a04', grain: .8, grime: .4, pores: 0 };
  // SEPULTURERO (cementerio, IA de zombi): sombrero de ala ancha, mandil de cuero manchado de tierra y la pala
  function gravedigger(S, k) {
    ['torso', 'armU', 'armL', 'head', 'jaw'].forEach(n => S[n] && tintOn(S[n], '70,58,44', .14));
    ['thigh', 'shin', 'foot'].forEach(n => S[n] && tintOn(S[n], '46,34,22', .32));   // barro hasta las rodillas
    D.paintOn(S.torso, [-15, -51, 17, 8], g => {
      leather(g, P('M 1 -38 C 6 -40 11 -40 14.6 -38 C 15.4 -26 15.6 -12 15.2 6 C 10 7.6 4 7.6 -1 6.4 C -.6 -8 -.4 -24 1 -38 Z'), [-1, -40, 15.6, 7.6],
        { base: '#3a2818', hi: '#6e5034', lo: '#0e0804', seed: 601, stitch: ['M 2 -36 C 6 -37.6 10 -37.6 13.6 -36'] });
      g.fillStyle = 'rgba(30,20,10,.55)'; for (const [x, y, r] of [[6, -10, 3], [11, -2, 2.4], [4, 2, 2], [9, -20, 1.6]]) { g.beginPath(); g.ellipse(x, y, r, r * .7, .4, 0, TAU); g.fill(); }   // tierra
      g.strokeStyle = '#2a1c10'; g.lineWidth = .9; g.beginPath(); g.moveTo(1.4, -37); g.quadraticCurveTo(-4, -44, -6, -48); g.stroke();   // correa al cuello
    });
    S.head = merge(S.head, part([-21, -38, 22, -14], k, g => {
      const felt = { base: '#262019', hi: '#544638', lo: '#080604', seed: 611, dirt: .6 };
      cloth(g, P('M -8 -21 C -9 -27 -7.4 -33 -3 -35 C 2 -36.6 7 -35.6 9.4 -32 C 10.6 -29 10.8 -25 10.4 -21 Z'), [-9, -36.6, 10.8, -21], Object.assign({ folds: ['M -2 -35 C -3 -30 -3 -25 -2.4 -21.4', 'M 5 -35.6 C 6 -31 6 -26 5.6 -21.6'], fw: .8 }, felt));
      leather(g, P('M -8.6 -24.6 C -2 -25.6 4 -25.6 10.6 -24.4 L 10.4 -21.6 C 4 -22.6 -2 -22.6 -8.4 -21.6 Z'), [-8.6, -25.6, 10.6, -21.6], { seed: 612, base: '#3a2a1a', hi: '#6a5034' });   // cinta
      cloth(g, P('M -19 -19.4 C -14 -23.4 -4 -24 4 -23.4 C 11 -23 17 -21.4 20.6 -18.4 C 17 -17 11 -17.6 4 -18.6 C -4 -19.4 -12 -18.4 -19 -19.4 Z'), [-19, -24, 20.6, -17], Object.assign({ fw: .6, folds: ['M -10 -21 C -6 -22 -2 -22 2 -21.6'] }, felt, { seed: 613 }));   // ala ancha y caída
    }));
    // la pala, agarrada por el mango (la mano queda por encima); solo en la mano de delante
    S.armLB = D.shade(S.armL, .5, '#070814');
    S.armL = merge(part([-12, -8, 18, 84], k, g => {
      g.save(); g.translate(0, 24); g.rotate(-.16);
      organic(g, P('M -1.2 -30 L 1.2 -30 L 1.4 40 L -1.4 40 Z'), [-1.4, -30, 1.4, 40], Object.assign({ seed: 621 }, WOOD));
      metal(g, P('M -5.4 40 L 5.4 40 L 5.8 52 C 5 56 2 58.6 0 59.4 C -2 58.6 -5 56 -5.8 52 Z'), [-5.8, 40, 5.8, 59.4], { kind: 'rust', seed: 622, scr: 6, rust: .7, axis: [-6, 0, 6, 0],
        paint: gg => { gg.fillStyle = 'rgba(40,28,16,.75)'; gg.beginPath(); gg.ellipse(0, 55, 5, 3.4, 0, 0, TAU); gg.fill(); } });   // pala con tierra pegada
      metal(g, P('M -1.8 37 L 1.8 37 L 2 41 L -2 41 Z'), [-2, 37, 2, 41], { kind: 'iron', seed: 623, scr: 1 });
      g.restore();
    }), S.armL);
    return S;
  }
  // FUNDIDOR (forja, IA de esqueleto): huesos tiznados de hollín con grietas al rojo, mandil de cuero y un cazo
  // de hierro con metal fundido en lugar de la espada
  function smelter(S, k) {
    ['torso', 'head', 'armU', 'armL', 'thigh', 'shin', 'foot', 'jaw'].forEach(n => S[n] && tintOn(S[n], '40,26,20', .4));
    ['clothF', 'clothB'].forEach(n => S[n] && tintOn(S[n], '50,30,16', .55));
    const HOT = 'rgba(255,120,30,.95)';
    D.paintOn(S.torso, [-14, -54, 18, 10], g => {
      leather(g, P('M 2 -44 C 7 -46 12 -45 14.4 -42 C 15 -30 15 -16 14.4 -2 C 10 0 5 0 1 -1.6 C .6 -16 .8 -30 2 -44 Z'), [.6, -46, 15, 0], { base: '#4a2a16', hi: '#8a5a34', lo: '#120604', seed: 631, stitch: ['M 2.6 -42 C 7 -43.6 11 -43.4 13.6 -40.6'] });
      for (const [x, y] of [[6, -30], [10, -14], [4, -8]]) { g.fillStyle = 'rgba(20,8,2,.8)'; g.beginPath(); g.ellipse(x, y, 1.8, 1.3, 0, 0, TAU); g.fill(); }   // quemaduras del mandil
      glowLine(g, 'M -4 -40 C -6 -34 -5 -30 -7 -24', .45, HOT); glowLine(g, 'M -3 -18 C -1 -14 -2 -10 0 -7', .4, HOT);
    });
    D.paintOn(S.head, [-16, -36, 17, 8], g => { glowLine(g, 'M -9 -10 C -6 -8 -5 -12 -2 -9', .4, HOT); glowLine(g, 'M 2 -26 C 4 -23 3 -21 5 -19', .35, HOT); });
    // (2026-12-02) capucha de cuero de fundidor (sin el bacinete de los demás) con los anteojos de forja subidos a la frente
    S.head = merge(S.head, part([-17, -38, 16, 6], k, g => {
      leather(g, P('M -12 4 C -15.6 -6 -15 -20 -9.6 -28.6 C -5 -35 4 -36 9.6 -32.4 C 12.6 -30.4 13.8 -27.4 13.4 -24.6 C 9 -26 3.6 -25.8 .6 -23.4 C -2 -18 -3 -10 -5 -3 C -7 0 -9 3 -12 4 Z'), [-15.6, -36, 13.8, 4],
        { base: '#3a2414', hi: '#6e4a2c', lo: '#0e0604', seed: 645, stitch: ['M -11 -20 C -10 -27 -5 -32 2 -33.6', 'M -12.6 -4 C -13.4 -10 -13 -16 -11.4 -21'] });
      const strap = P('M -10 -27.6 C -4 -26 3 -25.6 9.6 -27 L 9.4 -25 C 3 -23.6 -4 -24 -10.4 -25.6 Z');
      leather(g, strap, [-10.4, -27.6, 9.6, -23.6], { base: '#1e140c', hi: '#4a3422', seed: 646 });
      metal(g, P('M 6.4 -30.6 C 9.6 -31.6 12.6 -29.6 12.8 -26.6 C 12.8 -23.8 10.4 -22 7.8 -22.4 C 5.2 -22.8 3.8 -25.4 4.4 -27.8 C 4.8 -29.2 5.4 -30.2 6.4 -30.6 Z'), [3.8, -31.6, 12.8, -22], { kind: 'iron', seed: 647, rust: .3, scr: 3, rivets: [[5, -26.4, .5]] });
      const lens = P('M 7.4 -29.4 C 9.4 -29.8 11.4 -28.4 11.4 -26.4 C 11.4 -24.6 9.8 -23.4 8 -23.8 C 6.4 -24.2 5.6 -26 6 -27.6 C 6.2 -28.6 6.8 -29.2 7.4 -29.4 Z');
      g.fillStyle = rad(g, 9.6, -27.4, .3, 8.8, -26.4, 3.4, [[0, '#7a4a20'], [.5, '#2a160a'], [1, '#080402']]); g.fill(lens);   // vidrio ahumado con el reflejo de la forja
      g.fillStyle = 'rgba(255,210,150,.55)'; g.beginPath(); g.ellipse(9.8, -28, .9, .5, -.5, 0, TAU); g.fill();
    }));
    D.paintOn(S.armU, [-5, -3, 5, 30], g => glowLine(g, 'M 0 6 C -1 12 1 16 0 22', .35, HOT));
    D.paintOn(S.thigh, [-6, -4, 6, 39], g => glowLine(g, 'M 0 8 C 1 16 -1 22 0 30', .35, HOT));
    // el cazo: mango largo de hierro y la cuchara llena de metal al rojo
    S.sword = cpart([-12, -12, 82, 10], k, g => {
      metal(g, P('M -8 -1.4 L 58 -1.2 L 58 1.2 L -8 1.4 Z'), [-8, -1.4, 58, 1.4], { kind: 'iron', axis: [0, -1.4, 0, 1.4], seed: 641, rust: .5, scr: 8, env: false });
      leather(g, P('M -9 -2.2 L 6 -2.2 L 6 2.2 L -9 2.2 Z'), [-9, -2.2, 6, 2.2], { seed: 642, base: '#2a1a10', hi: '#5a3a24' });
      metal(g, P('M 56 -2 C 58 -8 64 -10.6 70 -10.4 C 76 -10 80 -6 80 -1 C 80 4 75 7.4 68 7.4 C 61 7.4 57 4 56 -2 Z'), [56, -10.6, 80, 7.4], { kind: 'iron', seed: 643, rust: .6, scr: 10, env: false });
      const mol = P('M 58.4 -3 C 60 -7.6 64.6 -9 70 -8.8 C 75 -8.6 78.4 -6 78.6 -3 C 74 -1.6 64 -1.4 58.4 -3 Z');
      g.fillStyle = rad(g, 68, -5.6, .5, 68, -5.6, 11, [[0, '#fff2b0'], [.35, '#ffb040'], [.8, '#e04010'], [1, '#601000']]); g.fill(mol);
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 68, -5.4, 10, 4, 0, 'rgba(255,140,40,.8)', .8); g.restore();
    });
    return S;
  }
  // LANCERO DEL RÉQUIEM (castillo, IA propia sobre el esqueleto): cresta de crin en el bacinete, sobreveste azul
  // noche con la campana de la orden y una lanza larga en vez de la espada
  function lancer(S, k) {
    ['clothF', 'clothB'].forEach(n => S[n] && tintOn(S[n], '20,34,80', .62));
    D.paintOn(S.torso, [-14, -54, 18, 10], g => {
      cloth(g, P('M -1 -46 C 4 -48 10 -48 13 -46 C 14 -34 14 -20 13.4 -4 C 9 -2 4 -2 -.6 -3.4 C -1.6 -18 -1.8 -32 -1 -46 Z'), [-1.8, -48, 14, -2], { base: '#16204a', hi: '#3a4a8a', lo: '#04060e', seed: 651, dirt: .4, folds: ['M 3 -46 C 2.6 -34 2.6 -20 3 -4', 'M 10 -46 C 10.6 -34 10.6 -20 10.2 -4'], fw: 1 });
      // la campana de la orden, bordada en hilo pálido
      const bell = 'M 6.4 -33 C 4.6 -33 4 -31 4 -29 C 4 -27 3.2 -25.6 2.4 -25 L 10.6 -25 C 9.8 -25.6 9 -27 9 -29 C 9 -31 8.4 -33 6.6 -33 Z M 5.8 -24.4 C 6 -23.4 7 -23.4 7.2 -24.4';
      D.gild(g, bell, .5, '#c8c2b0');
    });
    // (2026-12-02) capacete de ala ancha (chapel de fierro) sobre el bacinete, en vez de la cresta y la crin: la
    // silueta del guardia de la muralla se distingue de lejos de la del esqueleto guerrero
    S.head = merge(S.head, part([-21, -42, 22, -14], k, g => {
      metal(g, P('M -11.6 -21 C -12.6 -29.6 -6.6 -37.4 .6 -38 C 8 -38.2 13.4 -30.4 12.6 -21 Z'), [-12.6, -38.2, 13.4, -21], { kind: 'iron', axis: [-12, -36, 13, -21], seed: 661, rust: .3, scr: 8,
        hot: [[2, -33, 4, 1.2, .3]], grooves: ['M .8 -37.6 C 1.2 -31 1.2 -26 1 -21.4'], rivets: [[-8, -23.6, .6], [9.6, -23.6, .6]] });
      metal(g, P('M -19 -18.6 C -11 -24 5 -24.4 20 -19 C 20.8 -17.6 19.8 -16.4 18 -16.8 C 5 -20.6 -9 -20.2 -17.6 -16.6 C -19.4 -16.4 -20 -17.6 -19 -18.6 Z'), [-20, -24.4, 20.8, -16.4], { kind: 'iron', axis: [0, -24, 0, -16], seed: 663, rust: .35, scr: 6 });   // ala
    }));
    S.sword = cpart([-44, -8, 140, 8], k, g => {
      organic(g, P('M -42 -1.4 L 112 -1.2 L 112 1.2 L -42 1.4 Z'), [-42, -1.4, 112, 1.4], Object.assign({ seed: 671 }, WOOD, { base: '#3a2818' }));
      leather(g, P('M -6 -2 L 8 -2 L 8 2 L -6 2 Z'), [-6, -2, 8, 2], { seed: 672 });
      metal(g, P('M -44 -2 L -40 -2 L -40 2 L -44 2 Z'), [-44, -2, -40, 2], { kind: 'iron', seed: 673, scr: 1 });
      metal(g, P('M 110 -2.4 L 116 -2.2 L 116 2.2 L 110 2.4 Z'), [110, -2.4, 116, 2.4], { kind: 'iron', seed: 674, scr: 2 });
      metal(g, P('M 116 -1.8 C 122 -5 130 -5.4 138 0 C 130 5.4 122 5 116 1.8 Z'), [116, -5.4, 138, 5.4], { kind: 'iron', axis: [0, -5, 0, 5], seed: 675, rust: .35, scr: 8, env: false, grooves: ['M 117 0 L 135 0'] });
      cloth(g, P('M 104 1.4 C 103 6 101 9 98 10 C 100 7 101 4 101 1.4 Z M 106 1.4 C 106 5 105 8 103 9.6 C 104.4 6.6 104.6 3.6 104 1.4 Z'), [98, 1.4, 106, 10], { base: '#5a0e14', hi: '#9a2a2a', lo: '#140204', seed: 676, lw: .3 });   // borla
    });
    return S;
  }
  // CUERVO DE LOS MENHIRES (IA propia sobre el murciélago): plumaje negro azulado, pico gris y ojo pálido
  function paintCrow(k) {
    const S = {}, FEATH = { base: '#141420', hi: '#4a5070', lo: '#020206', grain: .5, grime: .2, pores: 0, rim: 'rgba(170,190,255,.4)' };
    S.body = part([-22, -12, 22, 10], k, g => {
      organic(g, P('M -20 -1 L -10 -4 C -6 -8 2 -9 8 -7 C 11 -9 14 -9.4 16 -7.6 C 17.4 -6 17.4 -3.6 16.4 -2 C 14 2 8 6 0 6.4 C -6 6.6 -10 4 -12 2 L -21 4 Z'), [-21, -9.4, 17.4, 6.6], Object.assign({ seed: 681, center: [4, -4],
        paint: gg => { scratches(gg, [-18, -8, 14, 6], 90, 682, { ang: Math.PI, spread: .35, len: 3.2, rgb: '120,130,170', a: .45, w: .3 }); } }, FEATH));
      metal(g, P('M 16 -6.2 C 19 -6.4 22 -5 23 -3 C 21 -2.6 18.6 -2.4 16.4 -2.6 Z'), [16, -6.4, 23, -2.4], { kind: 'iron', seed: 683, scr: 1, env: false, trim: null });   // pico
      g.fillStyle = '#0a0a0e'; g.beginPath(); g.ellipse(13.4, -5.4, 1.5, 1.3, 0, 0, TAU); g.fill();
      g.save(); g.globalCompositeOperation = 'lighter'; glowDot(g, 13.6, -5.6, .7, 'rgba(220,230,255,.95)', .9); g.restore();
      g.strokeStyle = '#2a2a30'; g.lineWidth = .7; g.beginPath(); g.moveTo(-1, 6); g.lineTo(-2, 10); g.moveTo(2, 6); g.lineTo(1.6, 10); g.stroke();   // patas recogidas
    });
    S.wing = part([-36, -30, 6, 6], k, g => {
      for (let i = 0; i < 6; i++) {   // remeras abiertas como dedos
        const a = -.75 + i * .12, L = 28 - i * 2.2, ex = Math.cos(Math.PI + a) * L, ey = Math.sin(Math.PI + a) * L;
        organic(g, P(`M ${-4 - i * 1.4} ${-6 + i * 1.2} L ${ex - 1.4} ${ey - 1} L ${ex + 1.2} ${ey + 1.8} L ${-1 - i * 1.4} ${-3 + i * 1.2} Z`), [Math.min(ex, -6) - 2, Math.min(ey, -8) - 2, 0, 4], Object.assign({ seed: 690 + i, lw: .3 }, FEATH));
      }
      organic(g, P('M 2 2 L -4 -10 C -10 -14 -18 -15 -24 -14 C -18 -8 -12 -2 -2 3 Z'), [-24, -15, 2, 3], Object.assign({ seed: 699, center: [-8, -6] }, FEATH, { base: '#1c1c2a' }));   // cobijas
    });
    S.wingB = D.shade(S.wing, .5, '#08040a');
    return S;
  }

  // ===================================================================
  //  ESPECTRO — aparición encapuchada que flota y lanza fuego maldito
  // ===================================================================
  function paintWraith(k) {
    const S = {};
    // (2026-12-02, v3) Antes era un bloque recto cuyo bajo se borraba con un degradado (quedaba una franja pálida),
    // con la cara como un agujero negro y las manos como palillos. Ahora: hombros anchos que se deshacen en jirones
    // arrastrados hacia atrás (solo se desvanecen las puntas), capucha con pico caído, una calavera que asoma en la
    // penumbra y manos huesudas con nudillos. Tonos fríos y apagados: es sombra, no neón.
    const WR_CL = { base: '#171a22', hi: '#3e4452', lo: '#030305', dirt: .12, grime: .4, fhi: 'rgba(170,180,200,.08)', rim: 'rgba(170,180,210,.2)' };
    const WR_BONE = { base: '#5c5a58', hi: '#aaa59c', lo: '#141312', mottle: ['#3a3836', .35], cracks: 4, grime: .35, rim: 'rgba(200,208,225,.3)', ol: 'rgba(6,6,10,.85)' };
    S.robe = part([-40, -26, 18, 66], k, g => {
      const robe = P('M -9 -23 C -15 -12 -18 0 -20 12 C -23 24 -28 36 -37 50 C -32 48 -28 45 -25 41 C -26 48 -27 55 -31 63 C -24 57 -20 50 -17 42 C -16 50 -15 56 -13 64 C -10 56 -9 48 -8 40 C -6 46 -4 51 -1 56 C 0 48 0 40 1 33 C 4 24 9 14 11 4 C 13 -6 12 -14 8 -23 Z');
      cloth(g, robe, [-37, -23, 13, 64], Object.assign({ seed: 701, folds: ['M -6 -16 C -10 0 -16 22 -27 46', 'M -1 -16 C -2 4 -7 24 -15 50', 'M 5 -12 C 5 6 2 22 -4 44', 'M 9 -6 C 8 8 5 20 0 32'], fw: 1.5, fdark: .55 }, WR_CL));
      // las puntas de los jirones se deshacen en el aire (la túnica sigue leyéndose entera hasta media altura)
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = lin(g, 0, 30, 0, 66, [[0, 'rgba(0,0,0,0)'], [.55, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,.92)']]); g.fillRect(-42, 30, 62, 38); g.restore();
    });
    S.head = part([-21, -33, 18, 5], k, g => {
      // capucha con el pico vencido hacia atrás; el borde de la abertura algo levantado
      const hood = P('M -11 3 C -14 -6 -13 -13 -11.6 -17.6 C -15 -18.4 -18.4 -19.6 -20.6 -22.4 C -17 -26.4 -10 -28.6 -3 -27.6 C 4 -29 11 -25 14 -18 C 16 -12 15 -4 12 2 C 8 0 3 -1 -2 0 C -5 1 -8 2 -11 3 Z');
      cloth(g, hood, [-20.6, -29, 16, 3], Object.assign({ seed: 702, folds: ['M -6 -22 C -10 -12 -10 -4 -8 2', 'M -9 -25 C -13 -23 -16 -22 -19.6 -22.4'], fw: 1.1 }, WR_CL));
      const face = P('M 4 -18 C 8 -19 12 -16 12.6 -10 C 13 -5 11 -1 7 -1 C 4 -2 2.6 -6 2.8 -11 C 3 -14 3 -16.6 4 -18 Z');
      g.fillStyle = '#020203'; g.fill(face);
      g.save(); g.clip(face);
      // la calavera en la penumbra: pómulo, maxilar y dientes; la frente y las órbitas quedan bajo la sombra de la capucha
      bone(g, 'M 6.4 -12.6 C 8.6 -14 11.6 -13.4 12.8 -11 C 13.2 -8.4 12.4 -6.4 10.6 -5.6 C 9 -5.2 7.4 -5.8 6.6 -7.2 C 5.8 -8.8 5.6 -11 6.4 -12.6 Z', [5.6, -14, 13.2, -5.2], 703, Object.assign({ lw: .3, center: [11, -10] }, WR_BONE));
      g.fillStyle = '#060608'; g.beginPath(); g.ellipse(9.6, -11.8, 1.5, 1.2, -.2, 0, TAU); g.fill();   // cuenca del ojo
      g.fillStyle = '#0a0a0c'; g.beginPath(); g.moveTo(11.6, -8.6); g.lineTo(12.6, -7.4); g.lineTo(11.4, -7); g.fill();   // hueco de la nariz
      g.fillStyle = 'rgba(200,196,184,.55)'; for (let x = 8; x < 12.2; x += .9) g.fillRect(x, -5.9, .6, 1);   // dientes
      g.fillStyle = lin(g, 0, -19, 0, -9, [[0, 'rgba(0,0,0,1)'], [.55, 'rgba(0,0,0,.75)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(2, -20, 12, 12);   // sombra de la capucha
      g.restore();
      D.inner(g, face, 1.8, 'rgba(0,0,0,1)', 0, 0);
      bone(g, 'M 6 -5 C 8 -3.8 10.6 -3.8 12 -5 L 11.6 -2.4 C 10 -1.4 8 -1.4 6.4 -2.4 Z', [6, -5.4, 12, -1.4], 709, Object.assign({ lw: .3 }, WR_BONE));
      g.save(); g.globalCompositeOperation = 'lighter'; glowDot(g, 9.7, -11.9, .75, 'rgba(190,205,230,.55)', 1); glowDot(g, 12.1, -11.4, .55, 'rgba(190,205,230,.35)', 1); g.restore();
    });
    S.arm = part([-11, -3, 12, 40], k, g => {
      // muñeca y huesos de la mano asomando de la manga; dedos largos y nudosos que se curvan hacia delante
      bone(g, 'M -1.6 17 L -1 24 L .6 24 L .4 17 Z M 1.2 17 L 1.8 24 L 3 24 L 2.4 17 Z', [-1.6, 17, 3, 24], 704, Object.assign({ lw: .3 }, WR_BONE));
      [[-2.6, 0, .1], [-.6, 2.4, .25], [1.4, 1.6, .35], [3.4, -.6, .5]].forEach(([x, e, c], i) => {
        const L = 11 + e, kx = x + c * 2, ky = 24 + L * .5, tx = x + 1 + c * 6, ty = 24 + L;
        bone(g, `M ${x - .8} 23.4 L ${x + .8} 23.4 L ${kx + .7} ${ky} L ${tx + .5} ${ty - .4} L ${tx + 1.4} ${ty + .4} L ${tx - .2} ${ty} L ${kx - .7} ${ky + .4} Z`, [x - 1, 23, tx + 2, ty + 1], 705 + i, Object.assign({ lw: .3, cracks: 0 }, WR_BONE));
        g.fillStyle = 'rgba(210,206,196,.35)'; g.beginPath(); g.arc(kx, ky, .55, 0, TAU); g.fill();   // nudillo
      });
      // manga acampanada y deshilachada
      cloth(g, P('M -4 0 C -6 8 -8.6 14 -9.6 22 L -7 20.4 L -5.6 25 L -3.4 20.6 L -1 24.4 L .8 20.2 L 3 23 L 4.6 19.6 L 6.6 21.4 C 5.8 13 4.6 6 3.6 0 C 1.6 -2 -2 -2 -4 0 Z'), [-9.6, -1.6, 6.6, 25], Object.assign({ seed: 708, fw: 1 }, WR_CL));
    });
    S.armB = D.shade(S.arm, .5, '#05060c');
    return S;
  }
  function composeWraith(g, rig, ps, base, rec, shadows) {
    const M = new Mx(g, base), { pp, mark, drop } = helpers(g, M, base, rec, shadows), p = rig.parts;
    M.save(); M.translate(0, ps.by || 0);
    g.globalAlpha = ps.alpha == null ? 1 : ps.alpha;
    M.save(); M.translate(-3, -17); M.rotate(-(ps.armB || .3)); pp(p.armB); M.restore();
    M.save(); M.rotate(ps.sway || 0); pp(p.robe); M.restore();
    M.save(); M.translate(1, -19); M.rotate(ps.head || 0); pp(p.head); mark('eye', 9.6, -11.4); mark('head', 0, -26); M.restore();
    M.save(); M.translate(4, -16); M.rotate(-(ps.arm || .2)); pp(p.arm); mark('hand', .6, 30); M.restore();
    M.restore(); g.globalAlpha = 1; drop(false);
  }
  const WR_ANIMS = {
    float: { n: 12, loop: true, dur: 1.5, pose: u => { const s = Math.sin(u * TAU), c = Math.cos(u * TAU); return { by: 3 * s, sway: .07 * c, arm: .3 + .12 * s, armB: .25 - .1 * s, head: .04 * c }; } },
    cast: { n: 12, dur: 1.0, rel: .55, pose: u => kf({ by: 0, sway: 0, arm: .3, armB: .25, head: 0 }, [[0, {}], [.5, { arm: 1.85, armB: 1.1, sway: -.12, head: -.12, by: -3 }, eOut], [.6, { arm: 1.45, armB: .9, sway: .1, head: .05 }, snap], [1, {}]], u) },
    hurt: { n: 4, dur: .25, pose: u => kf({ by: 0, sway: 0, arm: .3, armB: .25, head: 0 }, [[0, {}], [.3, { sway: -.25, by: -4, arm: -.2, armB: 1.2, head: -.3 }, snap], [1, {}]], u) },
    death: { n: 10, dur: .9, pose: u => ({ by: -24 * u, sway: -.3 * u, arm: .3 + 1.4 * u, armB: .25 + 1.2 * u, head: -.4 * u, alpha: 1 - u * u }) }
  };

  // ===================================================================
  //  MINI JEFE · EL VERDUGO DE LA CRIPTA — gigante encapuchado, torso cosido,
  //  delantal de cuero manchado, hombrera de pinchos y cuchilla descomunal
  // ===================================================================
  const BD = { TL: 40, SL: 40, ANK: 8, UL: 32, FL: 30, sh: [0, -52], neck: [5, -61], headH: 44, eye: [11, -21], jawP: [0, 0] };
  // (2026-11-22: piel de carne curtida y cetrina; la de antes, gris casi blanca, se leía como un maniquí de escayola)
  const BSKIN = { base: '#4c3c32', hi: '#8c725e', lo: '#120c08', mottle: ['#3a2218', .2], grain: .5, pores: .35, grime: .45, aoc: '30,14,10', rim: 'rgba(255,230,210,.26)', cracks: 2, ol: 'rgba(10,6,4,.92)' };
  const bblot = (g, x, y, rx, ry, a, rgb) => { const r = g.createRadialGradient(x, y, 0, x, y, 1); r.addColorStop(0, `rgba(${rgb || '20,10,6'},${a})`); r.addColorStop(1, `rgba(${rgb || '20,10,6'},0)`); g.save(); g.translate(x, y); g.scale(rx, ry); g.translate(-x, -y); g.fillStyle = r; g.beginPath(); g.arc(x, y, 1, 0, TAU); g.fill(); g.restore(); };
  const bskin = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, BSKIN, { seed: s }, x || {}));
  const stitches = (g, d) => { groove(g, d, .9, .8); g.save(); g.strokeStyle = 'rgba(20,10,8,.9)'; g.lineWidth = .5; const p = P(d); g.setLineDash([.6, 2]); g.lineWidth = 2.4; g.globalAlpha = .7; g.stroke(p); g.restore(); };
  function paintBoss(k) {
    const S = {};
    S.torso = part([-24, -70, 29, 14], k, g => {
      bskin(g, 'M -16 10 C -20 0 -22 -12 -21 -26 C -22 -40 -20 -54 -12 -62 C -4 -68 8 -68 16 -63 C 24 -56 28 -44 27 -32 C 26 -20 22 -10 22 0 C 22 6 20 10 18 12 Z', [-22, -68, 28, 12], 801, {
        center: [12, -46], paint: gg => {
          // modelado del torso con luz y sombra (pectoral, costado, vientre caído), no solo líneas
          bblot(gg, 14, -50, 10, 5, .3, '255,236,214');      // pectoral con luz de luna
          bblot(gg, 14, -42, 11, 3.4, .5);                    // sombra bajo el pectoral
          bblot(gg, 16, -24, 9, 9, .2, '255,236,214');        // vientre
          bblot(gg, 14, -10, 11, 5, .5);                      // vientre caído sobre el cinturón
          bblot(gg, -14, -30, 8, 26, .55);                    // espalda y costado en sombra
          groove(gg, 'M -4 -50 C 4 -44 14 -44 23 -48', .6, .4); groove(gg, 'M 8 -38 C 16 -30 21 -20 22 -10', .5, .3);
          stitches(gg, 'M -10 -42 L 16 -18'); stitches(gg, 'M 4 -60 C 10 -54 12 -48 20 -44');
          // vello oscuro en el pecho y salpicaduras de sangre seca (pardas, no rojo vivo)
          const r = D.rng(809); gg.strokeStyle = 'rgba(26,16,10,.45)'; gg.lineWidth = .3;
          for (let i = 0; i < 70; i++) { const x = 4 + r() * 20, y = -52 + r() * 16; gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x + .6 + r() * .6, y + 1 + r()); gg.stroke(); }
          for (let i = 0; i < 9; i++) { const x = 6 + r() * 18, y = -40 + r() * 30; bblot(gg, x, y, .6 + r() * 1.4, .6 + r() * 1.4, .55, '62,12,8'); gg.strokeStyle = 'rgba(62,12,8,.45)'; gg.lineWidth = .4 + r() * .4; gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x - .4, y + 2 + r() * 5); gg.stroke(); }
        }
      });
      leather(g, P('M -15 -60 L -10 -63 L 25 -20 L 23 -13 Z'), [-15, -63, 25, -13], { seed: 802, base: '#2a1a12', hi: '#5a3c2a', stitch: ['M -12 -60 L 23 -17'] });
      [[-6, -51], [4, -39], [14, -27]].forEach(([x, y]) => rivet(g, x, y, 1.1, { hi: '#d8c8b0', mid: '#6a5a4a', lo: '#14100c' }));
      leather(g, P('M -18 -6 C -2 -3 12 -2 24 -4 L 24 5 C 12 7 -2 6 -18 3 Z'), [-18, -6, 24, 7], { seed: 803, base: '#24160e', hi: '#523624', stitch: ['M -16 -3.6 C -2 -1 12 0 23 -2'] });
      bone(g, 'M 14 -5 C 14 -9 21 -9 21 -5 C 21 -2 20 0 19 1 L 16 1 C 15 0 14 -2 14 -5 Z', [14, -9, 21, 1], 804, { paint: gg => { gg.fillStyle = '#0c0806'; gg.beginPath(); gg.ellipse(16.2, -4.6, .9, 1.1, 0, 0, TAU); gg.ellipse(18.8, -4.6, .9, 1.1, 0, 0, TAU); gg.fill(); } });
    });
    S.clothF = part([-4, -2, 27, 62], k, g => {
      leather(g, P('M 0 0 C 8 1 16 1 22 0 C 23 18 24 36 25 54 L 20 58 L 15 54 L 10 59 L 5 55 L 0 58 L -2 52 C -1 34 -1 16 0 0 Z'), [-2, 0, 25, 59], {
        seed: 805, base: '#3a2416', hi: '#7a5236', lo: '#120a06', stitch: ['M 1 2 C 0 20 0 36 -1 52', 'M 21 2 C 22 20 23 36 24 52'],
        paint: gg => { stain(gg, '#2a0806', .3, 806, 30, [-2, 0, 25, 59]); groove(gg, 'M 10 4 C 10 20 11 36 12 54', .6, .4); bblot(gg, 12, 8, 9, 5, .45, '40,6,4'); }
      });
    });
    S.clothB = part([-22, -2, 2, 50], k, g => cloth(g, P('M -18 0 C -12 1 -6 1 0 0 C 0 14 -1 30 -2 42 L -5 47 L -8 42 L -11 48 L -14 42 L -17 46 L -19 40 C -19.6 26 -19.4 12 -18 0 Z'), [-20, 0, 1, 48],
      { base: '#1c1414', hi: '#3e2c2a', lo: '#060404', seed: 807, dirt: .5, folds: ['M -12 3 C -12 18 -13 30 -14 42'] }));
    S.head = part([-17, -48, 22, 7], k, g => {
      const hood = P('M -12 2 C -15 -8 -15 -22 -11 -32 C -8 -40 -4 -46 0 -47 C 3 -41 9 -35 14 -28 C 17 -22 18.6 -14 17.6 -8 C 16.6 -2 12 2 6 4 C 0 5 -6 5 -12 2 Z');
      leather(g, hood, [-15, -47, 18.6, 5], { seed: 811, base: '#1a1414', hi: '#4a3c3a', lo: '#040303', stitch: ['M 0 -46 C -2 -34 -4 -20 -6 2', 'M -12 -6 C -6 -4 2 -4 8 -6'] });
      [[11, -21, 2.4, 1.6], [16.4, -20, 1.6, 1.3]].forEach(([x, y, rx, ry]) => { g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, rx, ry, -.1, 0, TAU); g.fill(); });
      g.save(); g.globalCompositeOperation = 'lighter'; ellipseGlow(g, 11.4, -21, 4.4, 2.6, 0, 'rgba(255,50,30,.95)', 1); glowDot(g, 11.6, -21, 1.1, 'rgba(255,220,180,1)', 1); ellipseGlow(g, 16.4, -20, 2.6, 1.8, 0, 'rgba(255,50,30,.7)', .8); g.restore();
      metal(g, P('M 5 -13 L 17.6 -13.4 C 18.6 -9 17.6 -4.4 14.6 -2 L 5 -2.6 Z'), [5, -13.4, 18.6, -2], { kind: 'iron', axis: [5, -13, 18, -2], seed: 812, scr: 6, rust: .6, rivets: [[7, -11, .7], [7, -4.6, .7]], grooves: ['M 9 -10.6 L 16.6 -10.8', 'M 9 -7.6 L 17 -7.8', 'M 9 -4.8 L 15.6 -5'] });
    });
    S.pauldron = part([-17, -24, 19, 20], k, g => {
      metal(g, P('M -8 -6 L -11 -20 L -3 -8 Z M 0 -10 L 1 -24 L 5 -10 Z M 8 -8 L 13 -21 L 13 -5 Z'), [-11, -24, 13, -5], { kind: 'rust', seed: 821, scr: 3, rust: .5, env: false });
      metal(g, P('M -15 7 C -16 -4 -9 -12 1 -12 C 11 -12 17 -4 17 7 C 7 4 -5 4 -15 7 Z'), [-16, -12, 17, 7], { kind: 'rust', axis: [-16, -12, 17, 7], seed: 822, scr: 10, hot: [[3, -8, 6, 1.6, .5]], rivets: [[-10, 3, .9], [1, 1, .9], [12, 3, .9]] });
      g.save(); g.lineWidth = .9; for (let i = 0; i < 6; i++) { const y = 8 + i * 2.2; g.strokeStyle = '#121010'; g.beginPath(); g.ellipse(-12 + (i % 2) * .6, y, .9, 1.3, 0, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(200,190,170,.5)'; g.lineWidth = .4; g.stroke(); g.lineWidth = .9; } g.restore();
    });
    S.armU = part([-11, -4, 11, 37], k, g => {
      bskin(g, 'M -8.6 0 C -10.6 10 -9.6 20 -7.6 28 C -6.6 35 6.6 35 7.6 28 C 9.6 20 10.6 10 8.6 0 C 4.6 -3.4 -4.6 -3.4 -8.6 0 Z', [-10.6, -3, 10.6, 34], 831, { axis: [-10, 0, 10, 0], paint: gg => { groove(gg, 'M 3 4 C 5 12 5 20 3 28', .6, .4); stitches(gg, 'M -6 6 L 4 16'); } });
      leather(g, P('M -9.4 11 C -3 9.6 3 9.6 9.6 11 L 9.4 16 C 3 14.6 -3 14.6 -9.2 16 Z'), [-9.4, 9.6, 9.6, 16], { seed: 832 });
    });
    S.armL = part([-11, -5, 11, 38], k, g => {
      bskin(g, 'M -6.6 0 C -7.6 8 -7 16 -6 22 L 6.6 22 C 7.6 16 8.2 8 7.2 0 C 7.2 -4.4 -6.6 -4.4 -6.6 0 Z', [-7.6, -3.4, 8.2, 22], 841);
      leather(g, P('M -7.4 3 C -2 1.6 3 1.6 8 3 L 7.6 19 C 3 18 -2 18 -6.8 19 Z'), [-7.4, 1.6, 8, 19], { seed: 842, base: '#2a1a12', hi: '#5a3c2a', stitch: ['M -6 6 L 6.6 6', 'M -6 16 L 6.4 16'] });
      [[-4, 10], [0, 10], [4, 10]].forEach(([x, y]) => rivet(g, x, y, .9, { hi: '#d8c8b0', mid: '#6a5a4a', lo: '#14100c' }));
      bskin(g, 'M -7.6 21 C -8.6 25 -8.2 31 -6.2 34 C -2.6 36.4 4 36.4 7.4 34 C 9.4 30 9.6 25 8.6 21 Z', [-8.6, 21, 9.6, 36.4], 843, { paint: gg => { groove(gg, 'M -6 26 C -2 27 3 27 8 26', .5, .6); groove(gg, 'M -6 30 C -2 31 3 31 7.6 30', .5, .6); } });
    });
    S.thigh = part([-12, -4, 12, 43], k, g => cloth(g, P('M -10 -2 C -11 12 -9 28 -7.6 40 L 8 40 C 9.6 28 11 12 10 -2 Z'), [-11, -2, 11, 40], { base: '#2a2220', hi: '#54463e', lo: '#0a0806', seed: 851, dirt: .4, folds: ['M -3 2 C -3 16 -2.6 28 -2 38', 'M 5 4 C 6 16 5.6 28 5 38'] }));
    S.shin = part([-10, -3, 10, 42], k, g => {
      leather(g, P('M -7.6 0 C -8.6 10 -8.2 22 -7.2 32 L -7.6 40 L 7.2 40 L 7.2 32 C 8.2 22 8.8 10 7.8 0 Z'), [-8.6, 0, 8.8, 40], { seed: 852, base: '#2a1c14', hi: '#5a4030', paint: gg => { for (let y = 6; y < 34; y += 5) groove(gg, `M -8 ${y} C -2 ${y + 2} 3 ${y + 2} 8.4 ${y}`, .7, .55); } });
    });
    S.foot = part([-11, -4, 23, 9], k, g => {
      leather(g, P('M -8 -2 C -9.6 2 -9.6 6 -8.4 8 L 17 8 C 20 7.6 21.4 6 21 4 C 18 2.6 12 1.4 7 0 C 3 -2.6 -3 -3.4 -8 -2 Z'), [-9.6, -3.4, 21.4, 8], { seed: 853, base: '#1e140e', hi: '#4a3424' });
      metal(g, P('M 11 1.6 C 15 2.4 19 3 21 4 C 21.4 6 20 7.6 17 8 L 11 8 Z'), [11, 1.6, 21.4, 8], { kind: 'iron', seed: 854, scr: 3, rust: .4, env: false });
    });
    S.cleaver = part([-24, -12, 97, 40], k, g => {
      leather(g, P('M -22 -2.2 L 50 -2.2 L 50 2.2 L -22 2.2 Z'), [-22, -2.2, 50, 2.2], { seed: 861, base: '#3a2414', hi: '#7a5434', lo: '#100804', paint: gg => { gg.strokeStyle = 'rgba(0,0,0,.6)'; gg.lineWidth = .5; for (let x = -20; x < 8; x += 2) { gg.beginPath(); gg.moveTo(x, -2.2); gg.lineTo(x + 1.5, 2.2); gg.stroke(); } } });
      metal(g, P('M -24 0 C -24 -3.4 -21 -4 -19.4 -2.4 L -19.4 2.4 C -21 4 -24 3.4 -24 0 Z'), [-24, -4, -19, 4], { kind: 'iron', seed: 862, scr: 1 });
      // (2026-11-22) hoja de hacha-cuchilla con el filo en media luna. Antes era un rectángulo cubierto de óxido y
      // manchas rojas de punta a punta: se leía como una placa con estampado de camuflaje, no como hierro.
      // Ahora: hierro oscuro, óxido solo en manchas, banda clara del filo afilado y la sangre seca junto al filo.
      const EDGE = 'M 88 -10 C 96 -2 99.4 12 96.6 24 C 95 31 91 36 86 39';
      const blade = P('M 44 -6 L 88 -10 C 96 -2 99.4 12 96.6 24 C 95 31 91 36 86 39 C 76 34 64 31 54 30 C 50 22 46 10 44 -6 Z');
      metal(g, blade, [44, -10, 99.4, 39], { kind: 'iron', axis: [44, -10, 95, 36], seed: 863, scr: 6, scrLen: 9, rust: .1, hot: [[70, 0, 16, 2, .22, .1]],
        paint: gg => {
          const ed = P(EDGE);
          gg.fillStyle = 'rgba(8,8,12,.42)'; gg.fillRect(43, -11, 58, 52);                                                         // hierro ennegrecido: la hoja no brilla entera
          bblot(gg, 62, 22, 14, 8, .35, '70,40,20');                                                                                // algo de óxido junto al lomo, no por toda la hoja
          gg.save(); gg.lineCap = 'round';
          gg.lineWidth = 9; gg.strokeStyle = 'rgba(10,10,12,.35)'; gg.translate(-2.6, 0); gg.stroke(ed); gg.translate(2.6, 0);   // bisel: sombra antes del filo
          gg.lineWidth = 6; gg.strokeStyle = 'rgba(176,182,194,.42)'; gg.stroke(ed);                                                // banda afilada
          gg.lineWidth = 2.4; gg.strokeStyle = 'rgba(220,226,236,.4)'; gg.stroke(ed);
          gg.restore();
          scratches(gg, [84, -10, 99, 39], 14, 866, { len: 3, rgb: '220,226,236', a: .25, w: .2, ang: 1.3 });             // marcas de la piedra de afilar
          // sangre seca junto al filo, con regueros que bajan por la hoja
          const r = D.rng(867);
          for (let i = 0; i < 8; i++) {
            const t = .15 + r() * .75, x = 92 + Math.sin(t * Math.PI) * 4 - 2, y = lerp(-6, 36, t);
            bblot(gg, x - 3, y, 3 + r() * 3, 1.6 + r() * 2, .5, '54,8,6');
            gg.strokeStyle = `rgba(48,6,4,${.35 + r() * .3})`; gg.lineWidth = .5 + r() * .7; gg.beginPath(); gg.moveTo(x - 4, y); gg.quadraticCurveTo(x - 6, y + 4, x - 6.6 - r() * 4, y + 4 + r() * 7); gg.stroke();
          }
          stain(gg, '#2a0604', .3, 864, 22, [78, -10, 99, 39]);
          gg.save(); gg.globalCompositeOperation = 'destination-out'; gg.beginPath(); gg.arc(52, 1, 3, 0, TAU); gg.fill();         // agujero de colgar junto al lomo
          [[97.6, 8], [95.4, 26]].forEach(([x, y]) => { gg.beginPath(); gg.moveTo(x + 2, y - 2); gg.lineTo(x - 1.4, y); gg.lineTo(x + 2, y + 2.2); gg.fill(); });   // mellas
          gg.restore();
        } });
      g.save(); g.strokeStyle = 'rgba(235,240,250,.6)'; g.lineWidth = .55; g.stroke(P(EDGE)); g.restore();
      metal(g, P('M 42 -4.6 L 50 -4.6 L 50 4.6 L 42 4.6 Z'), [42, -4.6, 50, 4.6], { kind: 'iron', seed: 865, scr: 2, rivets: [[46, 0, 1.2]] });
    });
    return S;
  }
  const BIDL_F = ikLeg(BD, 16, 74), BIDL_B = ikLeg(BD, -14, 74);
  const BB = { lean: .12, hx: 0, hy: 0, thF: BIDL_F.th, knF: BIDL_F.kn, ftF: 0, thB: BIDL_B.th, knB: BIDL_B.kn, ftB: 0, shF: .5, elF: .7, wrF: -1.6, shB: .2, elB: .7, wrB: 0, head: .05, rot: 0, rpx: 0, rpy: 0, clF: 0, clB: 0 };
  const BS_ANIMS = {
    idle: { n: 12, loop: true, dur: 2.0, pose: u => { const s = Math.sin(u * TAU); return Object.assign({}, BB, { lean: .12 + .03 * s, hy: 1.6 * s, shF: .5 + .05 * s, shB: .2 + .06 * s, elB: .7 + .05 * s, head: .05 - .05 * s }); } },
    walk: { n: 16, loop: true, stride: 130, pose: u => { const G = gait(BD, { stride: 130, duty: .62, hip: 70, bob: 2.6, lift: 10, heel: .18, toe: .35, roll: .64, footL: 18 }, u), nx = G.nx;
      return Object.assign({}, BB, G.ps, { lean: .16 + .03 * G.bob, shF: .5 - .12 * nx, shB: .2 + .35 * nx, head: .05 - .04 * G.bob }); } },
    charge: { n: 12, loop: true, stride: 230, pose: u => { const G = gait(BD, { stride: 230, duty: .4, hip: 64, bob: 4, lift: 22, heel: .15, toe: .7, roll: .45, kick: 12, run: true, footL: 18 }, u), nx = G.nx;
      return Object.assign({}, BB, G.ps, { lean: .5 + .04 * G.bob, shF: -.45 - .2 * nx, elF: .7, wrF: -.3, shB: .4 + .7 * nx, elB: 1.0, head: -.2 }); } },
    cleave: { n: 16, dur: 1.5, wind: .75, strike: .16, pose: u => kf(BB, [
      [0, {}],
      [.46, { lean: -.26, hy: -3, shF: 3.0, elF: .6, wrF: -.6, shB: 2.8, elB: .75, thF: .3, knF: .3, thB: -.4, knB: .35, head: -.1 }, eOut],
      [.56, { lean: .55, hx: 16, hy: 9, shF: .8, elF: .1, wrF: -2.0, shB: .95, elB: .2, thF: 1.0, knF: 1.25, thB: -.85, knB: .35, head: .2 }, snap],
      [.82, { lean: .5, hx: 16, hy: 9, shF: .8, elF: .12, wrF: -2.0, shB: .95, elB: .25, thF: 1.0, knF: 1.25, thB: -.85, knB: .35 }],
      [1, {}]
    ], u) },
    sweep: { n: 14, dur: 1.15, wind: .5, strike: .18, pose: u => kf(BB, [
      [0, {}],
      [.42, { lean: -.18, hx: -8, shF: 2.6, elF: .4, wrF: 0, shB: -.3, elB: .5, thF: .1, knF: .3, thB: -.5, knB: .4, head: 0 }, eOut],
      [.58, { lean: .32, hx: 12, shF: 1.25, elF: 0, wrF: -1.25, shB: -.6, elB: .4, thF: .8, knF: .8, thB: -.7, knB: .3 }, snap],
      [.8, { lean: .28, hx: 12, shF: .9, elF: .1, wrF: -1.6, thF: .75, knF: .8, thB: -.65, knB: .3 }],
      [1, {}]
    ], u) },
    roar: { n: 10, dur: 1.2, pose: u => kf(BB, [[0, {}], [.25, { lean: -.28, head: -.5, shF: 1.5, elF: .2, wrF: -1.2, shB: 1.7, elB: .2 }, eOut], [.8, { lean: -.24, head: -.42, shF: 1.6, elF: .25, wrF: -1.2, shB: 1.8, elB: .25, hx: 1.5 }], [1, {}]], u) },
    stun: stunOf(BB, { lean: .25, head: .4, shF: .3, shB: .2 }),
    hurt: { n: 4, dur: .25, pose: u => kf(BB, [[0, {}], [.3, { lean: -.1, head: -.18, hx: -3 }, snap], [1, {}]], u) },
    death: { n: 22, dur: 2.4, pose: u => kf(BB, [
      [0, { lean: -.2, head: -.4, hx: -4 }],
      [.3, { lean: .3, thF: 1.15, knF: 2.35, ftF: .9, thB: .25, knB: 2.3, ftB: .9, shF: .3, elF: .2, wrF: -1.6, shB: .1, elB: .3, head: .5 }, eIn],
      [.6, { lean: .5, thF: 1.2, knF: 2.45, ftF: .9, thB: .3, knB: 2.4, ftB: .9, shF: .1, elF: .2, wrF: -1.7, shB: 0, elB: .2, head: .7 }],
      [1, { lean: .3, thF: 1.2, knF: 2.4, ftF: .9, thB: .3, knB: 2.4, ftB: .9, shF: 1.6, elF: .2, wrF: -1.2, shB: 1.5, elB: .2, head: .3, rot: 1.48, rpx: 20 }, eIn]
    ], u) }
  };

  // ===================================================================
  //  REGISTRO
  // ===================================================================
  const CHARS = {
    // protagonista: ARMADURA DE GALA extravagante (cuernos, penacho carmesí, pinchos, filigrana de oro, gemas y
    // faldón de terciopelo).
    knight: { paint: k => Object.assign(paintKnight(k, { ornate: true, flashy: true, cross: false, trim: '#c09440' }), { headSc: .92 }), rig: knightRig, anims: KN_ANIMS, rimA: .95, desat: .04, scale: 1.08, after: (out, rig) => { out.icons = { axe: rig.parts.axe, shield: rig.parts.shield }; } },
    skeleton: { paint: k => Object.assign(paintSkeleton(k), { headSc: .76 }), rig: p => skeletonRig(p), anims: SK_ANIMS, scale: 1.0, rimA: .45 },
    archer: { paint: k => Object.assign(paintSkeleton(k, { archer: true }), { headSc: .78 }), rig: p => skeletonRig(p, { archer: true }), anims: AR_ANIMS, scale: 1.0, rimA: .45, extra: archerExtra },
    zombie: { paint: k => Object.assign(paintZombie(k), { headSc: .8 }), rig: p => { backs(p, .5); return { name: 'zombie', dims: ZD, parts: p }; }, anims: ZB_ANIMS, glow: 'rgba(150,255,120,.18)', scale: 1.0, rimA: .45 },
    ghoul: { paint: paintGhoul, rig: p => { backs(p, .5); return { name: 'ghoul', dims: GD, parts: p }; }, anims: GH_ANIMS, glow: 'rgba(200,150,255,.25)', scale: 1.0, rimA: .6 },
    revenant: { paintKey: 'revenant', paint: k => paintKnight(k, REV_LOOK), rig: p => revenantRig(p), anims: RV_ANIMS, glow: 'rgba(90,170,255,.3)', scale: 1.22, rimA: .5, after: (out, rig) => { out.icons = { shield: rig.parts.shield }; } },
    revenantNS: { paintKey: 'revenant', paint: k => paintKnight(k, REV_LOOK), rig: p => revenantRig(p, true), anims: RV_ANIMS, glow: 'rgba(90,170,255,.3)', scale: 1.22, rimA: .5 },
    bat: { paint: paintBat, rig: p => ({ name: 'bat', parts: p }), compose: composeBat, anims: BT_ANIMS, glow: 'rgba(255,60,60,.22)', scale: 1.15, rimA: .5 },
    wraith: { paint: paintWraith, rig: p => ({ name: 'wraith', parts: p }), compose: composeWraith, anims: WR_ANIMS, scale: 1.25, rimA: .3, rim: '#9aa4bc', desat: .5 },
    boss: { paint: paintBoss, rig: p => { backs(p, .5); return { name: 'boss', dims: BD, parts: p, nearItem: () => ({ behind: true, draw: (M, pp, mark) => { pp(p.cleaver); mark('tip', 94, 14); mark('hilt', 46, 0); } }) }; }, anims: BS_ANIMS, glow: 'rgba(255,60,40,.3)', scale: 1.45, rimA: .5 }
  };
  CHARS.skeleton.after = (out, rig) => { out.icons = { bone: rig.parts.armU }; };
  // enemigos de cada zona (pieles sobre las IA de siempre; levels/builder.js los reparte según el bioma)
  Object.assign(CHARS, {
    bookBat: Object.assign({}, CHARS.bat, { paint: paintBook, glow: null, scale: 1.7 }),
    plagued: Object.assign({}, CHARS.zombie, { paint: k => plagued(Object.assign(paintZombie(k), { headSc: .8 }), k) }),
    drowned: Object.assign({}, CHARS.zombie, { paint: k => drowned(Object.assign(paintZombie(k), { headSc: .8 })), glow: null }),
    hanged: Object.assign({}, CHARS.ghoul, { paint: k => hanged(paintGhoul(k), k) }),
    courtier: Object.assign({}, CHARS.skeleton, { paint: k => courtier(Object.assign(paintSkeleton(k, { helm: false }), { headSc: .76 }), k) }),
    gravedigger: Object.assign({}, CHARS.zombie, { paint: k => gravedigger(Object.assign(paintZombie(k), { headSc: .8 }), k), glow: null }),
    smelter: Object.assign({}, CHARS.skeleton, { paint: k => smelter(Object.assign(paintSkeleton(k, { helm: false }), { headSc: .76 }), k), glow: 'rgba(255,120,40,.22)', after: null }),
    lancer: Object.assign({}, CHARS.skeleton, { paint: k => lancer(Object.assign(paintSkeleton(k), { headSc: .76 }), k), anims: LN_ANIMS, after: null }),
    crow: Object.assign({}, CHARS.bat, { paint: paintCrow, glow: null, scale: 1.6 })
  });
  // EL CABALLERO CON CADA ARMA DEL ARSENAL: las mismas piezas que el caballero y solo cambia la del arma.
  // «base»/«extra»: las piezas pregeneradas (js/parts.js) guardan solo el arma y toman el resto de las del caballero.
  // Si no hay pregeneradas, el cuerpo se pinta una vez (KBASE) y se comparte entre las armas.
  let KBASE = null;
  for (const w in KNIGHT_ARMS) {
    const extra = k => { const sword = KNIGHT_ARMS[w](k); return { sword, swordTip: sword.tip }; };
    CHARS['knight_' + w] = Object.assign({}, CHARS.knight, { pack: 'knight', base: 'knight', extra, paint: k => {
      const x = extra(k);   // (primero el arma: el pase pictórico que activa la forja sigue encendido)
      if (!KBASE || KBASE.k !== k) KBASE = { k, S: CHARS.knight.paint(k) };
      return Object.assign({}, KBASE.S, x);
    } });
  }
  // Jefes de los niveles 2–10: el mismo arte pintado a escala de jefe, con tonalidad y halo propios
  const V = (base, o) => Object.assign({}, CHARS[base], { pack: base }, o);   // las variantes usan el arte de su base
  Object.assign(CHARS, {
    bSkeleton: V('skeleton', { scale: 1.9, glow: 'rgba(255,190,90,.38)', tint: 'rgba(255,200,120,.10)' }),
    bBat: V('bat', { scale: 3.0, glow: 'rgba(255,40,40,.4)', tint: 'rgba(110,0,20,.18)' }),
    bGhoul: V('ghoul', { scale: 1.85, glow: 'rgba(200,120,255,.38)', tint: 'rgba(60,0,80,.16)' }),
    bWraith: V('wraith', { scale: 2.3, glow: 'rgba(170,100,255,.42)', tint: 'rgba(120,60,255,.18)', rim: '#c8a0ff' }),
    bRevenant: V('revenant', { scale: 1.6, glow: 'rgba(80,90,180,.45)', tint: 'rgba(8,8,26,.38)' }),
    bRevenantNS: V('revenantNS', { scale: 1.6, glow: 'rgba(80,90,180,.45)', tint: 'rgba(8,8,26,.38)' }),
    bZombie: V('zombie', { scale: 2.0, glow: 'rgba(150,255,90,.32)', tint: 'rgba(70,90,0,.16)' }),
    bArcher: V('archer', { scale: 1.75, glow: 'rgba(220,230,255,.4)', tint: 'rgba(200,210,255,.14)' }),
    bInferno: V('boss', { scale: 1.5, glow: 'rgba(255,90,20,.5)', tint: 'rgba(255,60,0,.2)' }),
    // el Señor de la Noche conserva la armadura de gala con cuernos (el villano, no el héroe)
    bRequiem: V('knight', { paint: k => paintKnight(k, { ornate: true, cross: false, trim: '#b08a3e' }), scale: 1.6, glow: 'rgba(220,40,60,.5)', tint: 'rgba(40,0,22,.36)', after: null }),
    // jefes de fase de la campaña: el Guardián de los Huesos (coloso óseo de luz fría, mayor que el Rey
    // Esqueleto). (bWitch es la variante antigua de la Bruja: js/bosses.js la sustituye por su arte propio)
    bGuardian: V('skeleton', { scale: 2.25, glow: 'rgba(140,200,255,.45)', tint: 'rgba(120,170,255,.16)', rim: '#a8d0ff' }),
    bWitch: V('wraith', { scale: 2.4, glow: 'rgba(120,255,150,.45)', tint: 'rgba(40,140,60,.22)', rim: '#a0ffb8' })
  });
  // (js/bosses.js añade los jefes propios de cada nivel con estas mismas herramientas)
  return { CHARS, compose, hipH, kf, legC, gait, ikLeg, ease, eIn, eOut, snap, Mx, NULLG, backs, helpers, composeWraith, WR_ANIMS, BD, BB, BS_ANIMS, stunOf, bone, skin, stitches, SD, AR_ANIMS, archerExtra };
})();
