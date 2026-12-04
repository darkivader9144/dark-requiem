'use strict';
/* =====================================================================
   DARK REQUIEM · Personajes que no son enemigos
     · La Peregrina Velada — encapuchada, manto de lana gris azulado hasta el suelo,
       velo sobre el rostro y un farol de luz cálida. Aparece al empezar cada fase.
     · El Herrero de las almas — corpulento, capucha de cuero, mandil chamuscado, brazos
       recios y un martillo de forja. Espera junto a la última luz antes de cada guardián.
   Mismo sistema que los demás personajes: piezas pintadas en raster sobre el esqueleto de
   animación del espectro (manto, cabeza y dos brazos), con poses de reposo y de conversación.
   ===================================================================== */
(() => {
  const D = window.DRPaint, C = window.DRChars;
  const { P, part, organic, metal, cloth, leather, lin, glowDot, TAU } = D;
  const glow = (g, fn) => { g.save(); g.globalCompositeOperation = 'lighter'; fn(); g.restore(); };
  const SKIN = { base: '#a8968a', hi: '#e2d2c4', lo: '#3a2e2c', mottle: ['#7a5a50', .25], grain: .4, pores: .3, grime: .3, rim: 'rgba(255,236,220,.32)', ol: 'rgba(12,8,8,.9)' };
  const skin = (g, d, bx, s, x) => organic(g, typeof d === 'string' ? P(d) : d, bx, Object.assign({}, SKIN, { seed: s }, x || {}));

  // ---------- LA PEREGRINA VELADA ----------
  const WOOL = { base: '#262a34', hi: '#59606e', lo: '#05060a' };
  function paintPilgrim(k) {
    const S = {};
    S.robe = part([-30, -28, 20, 66], k, g => {
      // manto largo hasta el suelo, algo acampanado, con el bajo raído
      const robe = P('M -7 -24 C -15 -20 -17 -6 -17 6 C -18 22 -21 40 -25 62 L -19 60 L -14 63 L -8 60 L -2 63 L 4 60 L 10 62 C 12 44 13 24 12 6 C 12 -6 11 -18 6 -24 Z');
      cloth(g, robe, [-25, -24, 13, 63], Object.assign({}, WOOL, { seed: 1901, dirt: .5, grime: .5, folds: ['M -8 -12 C -11 8 -14 32 -18 58', 'M -1 -12 C -2 10 -3 34 -4 60', 'M 6 -8 C 7 12 8 34 7 58'], fw: 1.8, fdark: .55, fhi: 'rgba(200,210,230,.08)', rim: 'rgba(190,200,220,.2)',
        paint: gg => { // cordón a la cintura y borde de la capa
          gg.strokeStyle = '#4a3c2a'; gg.lineWidth = 1.2; gg.stroke(P('M -16 8 C -8 10 2 10 12 7'));
          gg.strokeStyle = 'rgba(160,140,100,.4)'; gg.lineWidth = .5; gg.stroke(P('M 10 7.4 C 11 13 10.6 18 11.4 22'));
        } }));
      // concha de peregrina colgada del cordón
      metal(g, P('M 8.6 20 C 10 19 12.4 19.4 13 21 C 13.4 23 12 25 10.6 25.6 C 9.2 25 8 23 8.6 20 Z'), [8, 19, 13.4, 25.6], { kind: 'bronze', seed: 1905, scr: 1, env: false });
    });
    S.head = part([-16, -34, 18, 8], k, g => {
      // capucha profunda; dentro, el velo deja ver solo la barbilla y los labios
      cloth(g, P('M -12 6 C -15 -6 -13 -20 -5 -26 C 2 -30 11 -27 14 -20 C 16 -13 15 -4 13 3 C 9 1 4 0 -1 1 C -5 2 -9 4 -12 6 Z'), [-15, -30, 16, 6], Object.assign({}, WOOL, { seed: 1911, dirt: .4, folds: ['M -7 -22 C -11 -12 -11 -2 -9 5'], fw: 1.2, rim: 'rgba(190,200,220,.22)' }));
      const face = P('M 4 -18 C 8 -19 12 -16 12.6 -10 C 13 -5 11 -1 7 -1 C 4 -2 2.6 -6 2.8 -11 C 3 -14 3 -16.6 4 -18 Z');
      g.fillStyle = '#060608'; g.fill(face); D.inner(g, face, 2.4, 'rgba(0,0,0,1)', 0, 0);
      skin(g, 'M 6 -6.4 C 8 -5 11 -5 12.4 -6.4 C 12.6 -3.6 11.4 -1.4 9 -1 C 7.4 -1 6.2 -2.6 6 -6.4 Z', [6, -6.4, 12.6, -1], 1912, { pores: 0, center: [10, -4] });
      g.strokeStyle = 'rgba(90,40,40,.7)'; g.lineWidth = .45; g.stroke(P('M 9.4 -4.2 C 10.4 -3.9 11.3 -4 11.9 -4.4'));
      // velo de gasa sobre los ojos (deja intuir un brillo pálido)
      g.save(); g.globalAlpha = .55; g.fillStyle = '#3a404c'; g.fill(P('M 3 -16 C 7 -17 12 -15 13.4 -9 L 12.6 -6.6 C 9 -7.4 5 -7.4 3 -7 Z')); g.restore();
      glow(g, () => glowDot(g, 9.6, -11.2, .6, 'rgba(210,220,240,.5)', 1));
    });
    // brazo delantero: sostiene un farol de hierro con una vela
    S.arm = part([-8, -3, 10, 46], k, g => {
      cloth(g, P('M -4 0 C -5 8 -5.4 14 -5.6 21 L 4.4 21 C 4.6 13 4.2 6 3.6 0 C 1.6 -2 -2 -2 -4 0 Z'), [-5.6, -1.6, 4.6, 21], Object.assign({}, WOOL, { seed: 1921, fw: 1 }));
      skin(g, 'M -2.6 20 C -3.2 23 -2.6 26 -1 27 L 2.4 27 C 3.4 25 3.2 22 2.6 20 Z', [-3.2, 20, 3.4, 27], 1922, { pores: 0 });
      g.strokeStyle = '#1a1612'; g.lineWidth = .5; g.beginPath(); g.moveTo(.4, 27); g.lineTo(.6, 31); g.stroke();
      metal(g, P('M -3 31 L 4 31 L 3.4 41 L -2.4 41 Z'), [-3, 31, 4, 41], { kind: 'iron', seed: 1925, scr: 2, env: false });
      g.fillStyle = 'rgba(255,190,110,.5)'; g.fill(P('M -1.8 32.4 L 2.8 32.4 L 2.4 39.6 L -1.4 39.6 Z'));
      glow(g, () => { glowDot(g, .5, 36, 7, 'rgba(255,170,90,.32)', 1); glowDot(g, .5, 36.4, 1.6, 'rgba(255,228,170,.95)', 1); });
      g.strokeStyle = '#141210'; g.lineWidth = .6; g.stroke(P('M -3 31 L 4 31 M -2.4 41 L 3.4 41 M .5 31 L .5 41 M -2.7 36 L 3.7 36'));
    });
    S.armB = D.shade(part([-8, -3, 10, 24], k, g => cloth(g, P('M -4 0 C -5 8 -5.4 14 -5.6 21 L 4.4 21 C 4.6 13 4.2 6 3.6 0 C 1.6 -2 -2 -2 -4 0 Z'), [-5.6, -1.6, 4.6, 21], Object.assign({}, WOOL, { seed: 1931, fw: 1 }))), .45, '#05060c');
    return S;
  }

  // ---------- EL HERRERO DE LAS ALMAS ----------
  const HIDE = { base: '#4e3822', hi: '#86643e', lo: '#100a06' };
  // piel curtida por la fragua (más oscura y rojiza que la de la peregrina)
  const TAN = { base: '#6e5444', hi: '#a6866c', lo: '#1e140e', mottle: ['#5a3a2a', .35] };
  function paintSmith(k) {
    const S = {};
    S.robe = part([-34, -30, 24, 66], k, g => {
      // torso ancho con camisa de lana oscura y mandil de cuero chamuscado hasta las botas
      cloth(g, P('M -10 -26 C -20 -24 -24 -10 -23 4 C -23 22 -22 42 -22 62 L 14 62 C 15 42 16 22 16 4 C 17 -10 13 -22 6 -26 Z'), [-23, -26, 16, 62], { base: '#22201e', hi: '#4c4844', lo: '#050404', seed: 2001, dirt: .5, folds: ['M -14 -8 C -16 14 -17 36 -18 58', 'M 10 -8 C 11 14 12 36 12 58'], fw: 1.6, fdark: .5 });
      leather(g, P('M -12 -6 C -6 -9 6 -9 12 -6 L 13 58 C 4 61 -6 61 -14 58 Z'), [-14, -9, 13, 61], Object.assign({}, HIDE, { seed: 2002 }));
      // quemaduras y hollín en el mandil, correa y una bolsa de almas que emite una luz fría muy tenue
      g.fillStyle = 'rgba(8,6,4,.55)'; [[-4, 18, 3.4], [5, 30, 2.6], [-7, 40, 2.2], [2, 48, 3]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y, r, r * .7, .4, 0, TAU); g.fill(); });
      g.strokeStyle = '#1a120a'; g.lineWidth = 1.4; g.stroke(P('M -12 -6 C -14 -14 -12 -22 -8 -25 M 12 -6 C 13 -14 11 -22 6 -25'));
      leather(g, P('M -20 10 C -17 9 -14 10 -14 13 C -13.6 17 -15 20 -17.4 20 C -20 20 -21.4 16 -20 10 Z'), [-21.4, 9, -13.6, 20], Object.assign({}, HIDE, { seed: 2005 }));
      glow(g, () => glowDot(g, -17.4, 15, 4, 'rgba(140,170,255,.28)', 1));
      metal(g, P('M -18 8.4 L -15 8.4 L -15 10 L -18 10 Z'), [-18, 8.4, -15, 10], { kind: 'iron', seed: 2006, scr: 0, env: false });
    });
    S.head = part([-18, -36, 20, 8], k, g => {
      // capucha de cuero con el rostro barbudo en sombra
      cloth(g, P('M -13 6 C -16 -6 -14 -20 -6 -27 C 2 -32 12 -28 15 -20 C 17 -13 16 -4 14 4 C 9 2 4 1 -1 2 C -5 3 -10 4 -13 6 Z'), [-16, -32, 17, 6], { base: '#1e1c1a', hi: '#4a4640', lo: '#040403', seed: 2011, dirt: .5, folds: ['M -7 -22 C -11 -12 -11 -2 -9 5'], fw: 1.2, rim: 'rgba(220,200,180,.18)' });
      const face = P('M 3 -18 C 7 -20 12 -17 13 -11 C 13.6 -6 12 -2 8 -1 C 5 -1 2.4 -4 2.4 -9 C 2.4 -13 2.4 -16 3 -18 Z');
      skin(g, face, [2.4, -20, 13.6, -1], 2012, Object.assign({ center: [10, -12] }, TAN));
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fill(P('M 3 -18 C 7 -20 12 -17 13 -12 C 9 -13 5 -13 3 -12 Z'));   // sombra de la capucha sobre los ojos
      g.fillStyle = '#1a1210'; g.beginPath(); g.ellipse(9.6, -11.6, 1.2, .8, 0, 0, TAU); g.fill();
      glow(g, () => glowDot(g, 9.9, -11.7, .45, 'rgba(255,190,120,.8)', 1));
      // barba espesa y gris
      cloth(g, P('M 4 -6 C 6 -4 10 -4 13 -6 C 13.4 -1 12 4 9 7 C 7 8 5 6 4.4 3 C 4 0 3.8 -3 4 -6 Z'), [3.8, -6, 13.4, 8], { base: '#3e3a36', hi: '#6e6862', lo: '#100e0c', seed: 2014, folds: ['M 7 -4 C 7.6 0 7.4 3 8 6', 'M 10 -4 C 10.4 0 10 3 9.6 5'], fw: .5, weave: .6 });
    });
    // brazo delantero: brazo desnudo y recio con muñequera, empuña el martillo de forja
    S.arm = part([-12, -6, 16, 46], k, g => {
      skin(g, 'M -5 0 C -6.6 8 -6.4 14 -5.4 22 L 4.4 22 C 5.6 14 5.4 7 4.6 0 C 2 -2.4 -3 -2.4 -5 0 Z', [-6.6, -2.4, 5.6, 22], 2021, Object.assign({ center: [2, 6] }, TAN));
      leather(g, P('M -5.6 16 L 4.8 16 L 4.6 22 L -5.4 22 Z'), [-5.6, 16, 4.8, 22], Object.assign({}, HIDE, { seed: 2022, base: '#2a1c12' }));
      skin(g, 'M -4.6 21.6 C -5.4 25 -4.6 28 -2.4 29.4 L 3 29.4 C 4.8 27.6 5 24.6 4.2 21.6 Z', [-5.4, 21.6, 5, 29.4], 2023, Object.assign({ pores: .2 }, TAN));
      // mango de madera y cabeza de hierro
      organic(g, P('M -.6 18 L 1.6 18 L 1.8 44 L -.4 44 Z'), [-.6, 18, 1.8, 44], { base: '#3a2818', hi: '#6e5034', lo: '#0c0806', seed: 2025, grain: .7 });
      metal(g, P('M -7 39 L 9 39 L 9.6 46 L -7.4 46 Z'), [-7.4, 39, 9.6, 46], { kind: 'iron', seed: 2026, scr: 4 });
    });
    S.armB = D.shade(part([-12, -6, 16, 30], k, g => {
      skin(g, 'M -5 0 C -6.6 8 -6.4 14 -5.4 22 L 4.4 22 C 5.6 14 5.4 7 4.6 0 C 2 -2.4 -3 -2.4 -5 0 Z', [-6.6, -2.4, 5.6, 22], 2031, TAN);
      skin(g, 'M -4.6 21.6 C -5.4 25 -4.6 28 -2.4 29.4 L 3 29.4 C 4.8 27.6 5 24.6 4.2 21.6 Z', [-5.4, 21.6, 5, 29.4], 2032, Object.assign({ pores: .2 }, TAN));
    }), .5, '#05060c');
    return S;
  }

  // reposo (respira, apenas se mece) y conversación (gesto con el brazo, asiente)
  const NPC_ANIMS = {
    idle: { n: 16, loop: true, dur: 3.2, pose: u => { const s = Math.sin(u * TAU); return { by: .6 * s, sway: .015 * s, arm: .26 + .03 * s, armB: .2, head: .03 * Math.cos(u * TAU) }; } },
    talk: { n: 16, loop: true, dur: 1.6, pose: u => { const s = Math.sin(u * TAU * 2); return { by: .4 * s, sway: .03 * s, arm: .5 + .3 * Math.max(0, Math.sin(u * TAU)), armB: .25, head: -.05 + .07 * s }; } }
  };
  const rig = name => p => ({ name, parts: p });
  Object.assign(C.CHARS, {
    npcPilgrim: { paint: paintPilgrim, rig: rig('pilgrim'), compose: C.composeWraith, anims: NPC_ANIMS, scale: 1.4, rimA: .45, rim: '#c8d0e4', desat: .2 },
    npcSmith: { paint: paintSmith, rig: rig('smith'), compose: C.composeWraith, anims: NPC_ANIMS, scale: 1.55, rimA: .45, rim: '#e0c8b0', desat: .15 }
  });
})();
