/**
 * Руки. Описана левая рука (наружу — +X), правая получается зеркально.
 *
 * upper / lower — длины плеча и предплечья;
 * buildUpper — плечо, висит от сустава вниз (−Y);
 * buildLower — предплечье с кистью или оружием, начало координат в локте;
 * muzzle — точка, откуда стреляет оружие; fist — центр кулака.
 */
export const arms = {
  /** Крупное предплечье и кулак: им же бьёт «Реактивный кулак». */
  fist: {
    upper: 0.48,
    fist: [0, -0.74, 0],
    buildUpper(s) {
      s.drum(0.15, 0.13, 0.46, 8, 'dark', { at: [0, -0.22, 0] });
      s.block(0.27, 0.22, 0.29, 'light', { at: [0, -0.2, 0], chamfer: 0.04 });
    },
    buildLower(s) {
      s.drum(0.15, 0.15, 0.28, 8, 'metal', { axis: 'x' });
      s.block(0.38, 0.5, 0.42, 'light', { at: [0, -0.33, 0], top: 0.7, chamfer: 0.07 });
      s.block(0.43, 0.17, 0.47, 'main', { at: [0, -0.44, 0], chamfer: 0.05 });
      s.block(0.12, 0.36, 0.2, 'trim', { at: [0.18, -0.28, 0], rot: [0, 0, 0.12], chamfer: 0.03 });
      s.block(0.35, 0.28, 0.38, 'dark', { at: [0, -0.7, 0], chamfer: 0.07 });
      for (let i = 0; i < 4; i++) {
        s.block(0.078, 0.24, 0.13, 'metal', { at: [-0.13 + 0.087 * i, -0.74, 0.16], chamfer: 0.025 });
      }
      s.block(0.1, 0.18, 0.15, 'metal', { at: [-0.2, -0.68, 0.08], chamfer: 0.025 });
    },
  },

  /** Гранёная пушка с кольцами. */
  cannon: {
    upper: 0.48,
    muzzle: [0, -1.02, 0],
    buildUpper(s) {
      arms.fist.buildUpper(s);
    },
    buildLower(s) {
      s.drum(0.16, 0.16, 0.3, 8, 'metal', { axis: 'x' });
      s.drum(0.2, 0.27, 0.36, 8, 'light', { at: [0, -0.2, 0], chamfer: 0.05 });
      s.drum(0.29, 0.29, 0.14, 8, 'main', { at: [0, -0.42, 0], chamfer: 0.04 });
      s.drum(0.21, 0.17, 0.46, 8, 'dark', { at: [0, -0.68, 0] });
      s.drum(0.2, 0.2, 0.07, 8, 'metal', { at: [0, -0.66, 0], chamfer: 0.02 });
      s.drum(0.2, 0.23, 0.14, 8, 'trim', { at: [0, -0.91, 0], chamfer: 0.03 });
      s.drum(0.13, 0.13, 0.04, 8, 'glow', { at: [0, -0.985, 0], chamfer: 0.01 });
      s.block(0.09, 0.34, 0.12, 'main', { at: [0, -0.52, 0.27], chamfer: 0.03 });
      s.block(0.05, 0.16, 0.04, 'glow', { at: [0, -0.52, 0.335], chamfer: 0.01 });
    },
  },

  /** Клешня-хваталка. */
  claw: {
    upper: 0.4,
    fist: [0, -0.62, 0],
    buildUpper(s) {
      s.drum(0.09, 0.09, 0.42, 6, 'metal', { at: [0, -0.2, 0] });
      for (const y of [-0.12, -0.24]) s.drum(0.125, 0.125, 0.05, 8, 'dark', { at: [0, y, 0], chamfer: 0.015 });
    },
    buildLower(s) {
      s.drum(0.13, 0.13, 0.24, 8, 'dark', { axis: 'x' });
      s.drum(0.15, 0.21, 0.4, 8, 'main', { at: [0, -0.24, 0], chamfer: 0.05 });
      s.drum(0.22, 0.22, 0.09, 8, 'dark', { at: [0, -0.45, 0], chamfer: 0.02 });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        const [x, z] = [Math.sin(a), Math.cos(a)];
        const at = (r, y, side = 0) => [x * r + z * side, y, z * r - x * side];
        s.hull([at(0.1, -0.48, 0.06), at(0.1, -0.48, -0.06), at(0.2, -0.46, 0.06), at(0.2, -0.46, -0.06), at(0.3, -0.62, 0.05), at(0.3, -0.62, -0.05), at(0.22, -0.64, 0.05), at(0.22, -0.64, -0.05)], 'metal');
        s.hull([at(0.3, -0.61, 0.05), at(0.3, -0.61, -0.05), at(0.22, -0.63, 0.05), at(0.22, -0.63, -0.05), at(0.09, -0.86, 0.025), at(0.09, -0.86, -0.025)], 'metal');
      }
    },
  },

  /** Короткий бластер с раструбом. */
  blaster: {
    upper: 0.4,
    muzzle: [0, -0.8, 0],
    buildUpper(s) {
      arms.claw.buildUpper(s);
    },
    buildLower(s) {
      s.drum(0.13, 0.13, 0.24, 8, 'dark', { axis: 'x' });
      s.drum(0.2, 0.22, 0.36, 8, 'main', { at: [0, -0.22, 0], chamfer: 0.06 });
      s.drum(0.13, 0.13, 0.2, 8, 'dark', { at: [0, -0.48, 0] });
      s.drum(0.13, 0.25, 0.2, 8, 'trim', { at: [0, -0.65, 0], chamfer: 0.03 });
      s.drum(0.17, 0.17, 0.03, 8, 'glow', { at: [0, -0.755, 0], chamfer: 0.01 });
      s.block(0.12, 0.2, 0.16, 'light', { at: [0, -0.22, 0.22], chamfer: 0.03 });
    },
  },

  /** Три зубца, между которыми висит заряд. */
  prongs: {
    upper: 0.54,
    muzzle: [0, -0.98, 0],
    buildUpper(s) {
      s.drum(0.1, 0.09, 0.52, 6, 'dark', { at: [0, -0.25, 0] });
      s.block(0.2, 0.3, 0.22, 'light', { at: [0, -0.24, 0], bottom: 0.7, chamfer: 0.04 });
    },
    buildLower(s) {
      s.drum(0.11, 0.11, 0.22, 6, 'metal', { axis: 'x' });
      s.block(0.26, 0.54, 0.3, 'main', { at: [0, -0.32, 0], top: 0.6, chamfer: 0.06 });
      s.drum(0.17, 0.14, 0.1, 6, 'dark', { at: [0, -0.62, 0], chamfer: 0.02 });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const [x, z] = [Math.sin(a), Math.cos(a)];
        const at = (r, y, side = 0) => [x * r + z * side, y, z * r - x * side];
        s.hull([at(0.08, -0.6, 0.05), at(0.08, -0.6, -0.05), at(0.2, -0.58, 0), at(0.22, -0.76, 0.035), at(0.22, -0.76, -0.035), at(0.15, -0.78, 0), at(0.1, -1.04, 0)], 'light');
      }
      s.ball(0.095, 'glow', { at: [0, -0.84, 0] });
      s.hull([[0.12, -0.12, -0.1], [0.06, -0.12, -0.16], [0.12, -0.4, -0.12], [0.06, -0.42, -0.16], [0.16, 0.24, -0.42]], 'light');
    },
  },

  /** Узкая кисть с длинным плавником-лезвием. */
  fin: {
    upper: 0.54,
    fist: [0, -0.7, 0],
    buildUpper(s) {
      arms.prongs.buildUpper(s);
    },
    buildLower(s) {
      s.drum(0.11, 0.11, 0.22, 6, 'metal', { axis: 'x' });
      s.block(0.24, 0.56, 0.28, 'main', { at: [0, -0.32, 0], top: 0.6, chamfer: 0.06 });
      s.block(0.22, 0.24, 0.26, 'dark', { at: [0, -0.7, 0], chamfer: 0.05 });
      for (let i = 0; i < 3; i++) s.block(0.06, 0.22, 0.09, 'metal', { at: [-0.07 + 0.07 * i, -0.76, 0.11], chamfer: 0.02 });
      s.hull([[0.12, -0.14, 0.05], [0.12, -0.14, -0.08], [0.17, -0.5, 0.05], [0.17, -0.5, -0.08], [0.2, -0.3, -0.24], [0.24, -1.12, 0.0], [0.14, -0.5, -0.02]], 'light');
      s.hull([[0.2, -0.36, 0.03], [0.2, -0.5, 0.04], [0.225, -0.98, 0.01], [0.24, -0.4, -0.06], [0.24, -0.9, -0.03]], 'glow');
    },
  },

  /** Кулак-молот размером с тумбу. */
  hammer: {
    upper: 0.46,
    fist: [0, -0.94, 0],
    buildUpper(s) {
      s.drum(0.24, 0.22, 0.48, 8, 'dark', { at: [0, -0.22, 0] });
      s.drum(0.28, 0.28, 0.12, 8, 'metal', { at: [0, -0.24, 0] });
    },
    buildLower(s) {
      s.drum(0.23, 0.23, 0.44, 8, 'metal', { axis: 'x' });
      s.block(0.64, 0.62, 0.7, 'main', { at: [0, -0.42, 0], top: 0.62, chamfer: 0.1 });
      s.block(0.7, 0.15, 0.76, 'trim', { at: [0, -0.62, 0], chamfer: 0.04 });
      s.block(0.6, 0.42, 0.62, 'dark', { at: [0, -0.92, 0], chamfer: 0.1 });
      for (let i = 0; i < 4; i++) {
        s.block(0.13, 0.34, 0.18, 'metal', { at: [-0.215 + 0.143 * i, -0.98, 0.27], chamfer: 0.035 });
      }
      s.block(0.17, 0.26, 0.24, 'metal', { at: [-0.34, -0.88, 0.1], chamfer: 0.04 });
    },
  },

  /** Блок стволов. */
  barrels: {
    upper: 0.46,
    muzzle: [0, -1.2, 0],
    buildUpper(s) {
      arms.hammer.buildUpper(s);
    },
    buildLower(s) {
      s.drum(0.23, 0.23, 0.44, 8, 'metal', { axis: 'x' });
      s.block(0.58, 0.52, 0.62, 'main', { at: [0, -0.34, 0], top: 0.7, chamfer: 0.1 });
      s.drum(0.31, 0.31, 0.13, 10, 'trim', { at: [0, -0.62, 0], chamfer: 0.04 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        s.drum(0.08, 0.08, 0.6, 6, i % 2 ? 'dark' : 'metal', { at: [Math.sin(a) * 0.18, -0.88, Math.cos(a) * 0.18] });
      }
      s.drum(0.29, 0.29, 0.1, 10, 'dark', { at: [0, -1.02, 0], chamfer: 0.03 });
      s.drum(0.1, 0.1, 0.12, 6, 'glow', { at: [0, -1.13, 0], chamfer: 0.02 });
      s.block(0.16, 0.36, 0.2, 'light', { at: [0.3, -0.3, 0], chamfer: 0.04 });
    },
  },
};
