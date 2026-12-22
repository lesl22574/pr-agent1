/**
 * Модели растений. Для каждой формы (look.shape) есть свой «рецепт»,
 * цвета берутся из config/crops.js. Стадии: seed → sprout → young → ripe.
 */
import { CROP_BY_ID } from '../../config/crops.js';
import { ModelBuilder } from '../ModelBuilder.js';
import { createRng } from '../random.js';

const TAU = Math.PI * 2;

/** Лист — приплюснутый многогранник, повёрнутый наружу от стебля. */
function leaf(b, color, size, angle, distance, height, tilt = 0.35) {
  b.ico(size, color, {
    p: [Math.cos(angle) * distance, height, Math.sin(angle) * distance],
    r: [0, -angle, tilt],
    s: [1.25, 0.28, 0.75],
  });
}

function rosette(b, color, { count, size, distance, height, phase = 0, tilt }) {
  for (let i = 0; i < count; i += 1) {
    leaf(b, color, size, phase + (i / count) * TAU, distance, height, tilt);
  }
}

const SHAPES = {
  root(b, look, stage) {
    const ripe = stage === 'ripe';
    b.cylinder(0.02, 0.035, ripe ? 0.3 : 0.2, '#4b8a38', { segments: 5, p: [0, ripe ? 0.15 : 0.1, 0] });
    rosette(b, look.leaf, { count: 4, size: ripe ? 0.14 : 0.1, distance: 0.11, height: 0.1 });
    rosette(b, look.leaf, { count: 3, size: ripe ? 0.13 : 0.09, distance: 0.07, height: ripe ? 0.23 : 0.17, phase: 0.6 });
    b.ico(ripe ? 0.1 : 0.06, look.leaf, { p: [0, ripe ? 0.32 : 0.22, 0], s: [1, 0.7, 1] });
    if (!ripe) return;
    for (let i = 0; i < 3; i += 1) {
      const a = i * 2.1 + 0.4;
      b.ico(0.1, look.fruit, {
        p: [Math.cos(a) * 0.2, 0.04, Math.sin(a) * 0.2],
        r: [a, a * 2, 0],
        s: [1.25, 0.85, 0.95],
        detail: 0,
      });
    }
    for (const [x, z] of [[0.07, 0.05], [-0.08, -0.03]]) {
      b.ico(0.04, look.accent, { p: [x, 0.39, z], s: [1, 0.5, 1] });
      b.ico(0.017, '#ffd84a', { p: [x, 0.415, z] });
    }
  },

  carrot(b, look, stage) {
    const ripe = stage === 'ripe';
    const fronds = ripe ? 7 : 5;
    const length = ripe ? 0.4 : 0.27;
    for (let i = 0; i < fronds; i += 1) {
      const a = (i / fronds) * TAU;
      const lean = i % 2 ? 0.55 : 0.25;
      const base = [Math.cos(a) * 0.03, ripe ? 0.1 : 0.02, Math.sin(a) * 0.03];
      const tip = [
        base[0] + Math.cos(a) * Math.sin(lean) * length,
        base[1] + Math.cos(lean) * length,
        base[2] + Math.sin(a) * Math.sin(lean) * length,
      ];
      b.beam(base, tip, 0.012, '#4c9438', { segments: 4 });
      for (const k of [0.6, 0.85, 1]) {
        b.ico(0.045 * (1.2 - k * 0.4), look.leaf, {
          p: base.map((v, j) => v + (tip[j] - v) * k),
          r: [a, a, lean],
          s: [1, 0.7, 1],
        });
      }
    }
    if (!ripe) return;
    b.cylinder(0.115, 0.085, 0.14, look.fruit, { segments: 7, p: [0, 0.06, 0] });
    b.cylinder(0.075, 0.115, 0.05, look.fruit, { segments: 7, p: [0, 0.15, 0] });
  },

  bush(b, look, stage) {
    const ripe = stage === 'ripe';
    const height = ripe ? 0.72 : 0.5;
    b.cylinder(0.022, 0.022, height, '#9a6b3f', { segments: 5, p: [0.02, height / 2, -0.03] });
    const clumps = ripe
      ? [[0.13, 0.18, 0.06], [-0.14, 0.24, -0.02], [0.04, 0.36, -0.12], [-0.05, 0.46, 0.09], [0.1, 0.55, 0], [0, 0.68, 0]]
      : [[0.09, 0.15, 0.04], [-0.1, 0.22, -0.02], [0.02, 0.34, 0.03], [0, 0.44, -0.02]];
    clumps.forEach(([x, y, z], i) => {
      b.ico(ripe ? 0.14 : 0.11, look.leaf, { p: [x, y, z], r: [i, i * 2, 0], s: [1.1, 0.75, 1.1] });
    });
    const fruits = ripe
      ? [[0.2, 0.24, 0.16], [-0.2, 0.3, 0.1], [0.13, 0.43, 0.12], [-0.08, 0.53, 0.19], [0.21, 0.56, -0.02], [-0.16, 0.16, 0.14]]
      : [[0.14, 0.2, 0.12], [-0.11, 0.3, 0.09]];
    for (const [x, y, z] of fruits) {
      b.ico(ripe ? 0.078 : 0.04, ripe ? look.fruit : '#9ccf4c', { p: [x, y, z], detail: 1 });
      if (ripe) b.cone(0.035, 0.03, '#2f7a34', { segments: 5, p: [x, y + 0.075, z] });
    }
  },

  berry(b, look, stage) {
    const ripe = stage === 'ripe';
    rosette(b, look.leaf, { count: 5, size: ripe ? 0.13 : 0.1, distance: 0.14, height: 0.1, tilt: 0.45 });
    rosette(b, look.leaf, { count: 4, size: ripe ? 0.11 : 0.08, distance: 0.06, height: ripe ? 0.21 : 0.15, phase: 0.8, tilt: 0.55 });
    const flowers = ripe ? [[0.05, 0.3, -0.02]] : [[0.07, 0.23, 0.04], [-0.06, 0.2, -0.07]];
    for (const [x, y, z] of flowers) {
      b.ico(0.038, look.accent, { p: [x, y, z], s: [1, 0.45, 1] });
      b.ico(0.016, '#ffd84a', { p: [x, y + 0.02, z] });
    }
    if (!ripe) return;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU + 0.3;
      const x = Math.cos(a) * 0.23;
      const z = Math.sin(a) * 0.23;
      const y = 0.11 + (i % 2) * 0.05;
      b.cone(0.07, 0.13, look.fruit, { segments: 7, p: [x, y, z], r: [Math.PI + Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25] });
      b.cone(0.055, 0.035, '#2f8a3a', { segments: 5, p: [x, y + 0.08, z] });
    }
  },

  stalk(b, look, stage) {
    const ripe = stage === 'ripe';
    const height = ripe ? 1.08 : 0.6;
    b.cylinder(0.028, 0.045, height, '#6aa83a', { segments: 6, p: [0, height / 2, 0] });
    const leaves = ripe ? 6 : 4;
    for (let i = 0; i < leaves; i += 1) {
      const a = i * 2.4;
      const y = 0.14 + (i / leaves) * (height * 0.75);
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      b.ico(0.11, look.leaf, { p: [dx * 0.12, y + 0.08, dz * 0.12], r: [0, -a, 0.75], s: [1.7, 0.16, 0.6] });
      b.ico(0.09, look.leaf, { p: [dx * 0.29, y + 0.11, dz * 0.29], r: [0, -a, -0.45], s: [1.6, 0.16, 0.45] });
    }
    if (!ripe) {
      b.cone(0.05, 0.18, look.leaf, { segments: 5, p: [0, height + 0.08, 0] });
      return;
    }
    for (const [side, y] of [[1, 0.52], [-1, 0.72]]) {
      const x = side * 0.11;
      b.cylinder(0.035, 0.075, 0.26, look.fruit, { segments: 7, p: [x, y + 0.03, 0], r: [0, 0, -side * 0.35] });
      b.cone(0.07, 0.2, '#8ec94a', { segments: 5, p: [x * 0.82, y - 0.06, 0.03], r: [0.1, 0, -side * 0.3] });
    }
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU;
      b.beam([0, height, 0], [Math.cos(a) * 0.1, height + 0.18, Math.sin(a) * 0.1], 0.012, '#e7c27a', { segments: 4 });
    }
  },

  gourd(b, look, stage) {
    const ripe = stage === 'ripe';
    rosette(b, look.leaf, { count: 5, size: ripe ? 0.2 : 0.15, distance: ripe ? 0.3 : 0.17, height: 0.08, tilt: 0.2 });
    rosette(b, look.leaf, { count: 3, size: ripe ? 0.15 : 0.12, distance: ripe ? 0.2 : 0.08, height: ripe ? 0.22 : 0.16, phase: 0.9 });
    if (!ripe) {
      b.ico(0.11, '#a9c23a', { p: [0.08, 0.1, 0.08], s: [1, 0.85, 1], detail: 1 });
      return;
    }
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      b.ico(0.18, look.fruit, {
        p: [Math.cos(a) * 0.1, 0.19, Math.sin(a) * 0.1],
        r: [0, -a, 0],
        s: [1, 1.05, 0.82],
        detail: 1,
        jitter: 0.04,
      });
    }
    b.cylinder(0.03, 0.05, 0.14, look.accent, { segments: 5, p: [0.02, 0.42, 0], r: [0, 0, -0.3] });
    b.torus(0.06, 0.012, '#5d9c3a', { p: [0.11, 0.42, 0], r: [0, 0.4, 0] });
  },

  mushroom(b, look, stage) {
    const ripe = stage === 'ripe';
    const stems = ripe
      ? [[0, 0, 0.42, 0.19], [0.2, 0.08, 0.26, 0.12], [-0.17, 0.1, 0.3, 0.13], [-0.06, -0.19, 0.2, 0.1]]
      : [[0, 0, 0.22, 0.09], [0.14, 0.06, 0.13, 0.06], [-0.12, -0.08, 0.15, 0.065]];
    stems.forEach(([x, z, h, cap], i) => {
      const color = i % 2 ? look.accent : look.fruit;
      b.cylinder(cap * 0.22, cap * 0.34, h, look.leaf, { segments: 6, p: [x, h / 2, z] });
      b.dome(cap, color, { segments: 8, rings: 3, p: [x, h - 0.01, z], s: [1, 0.75, 1], layer: 'glow' });
      b.cylinder(cap * 0.95, cap * 0.95, 0.015, look.leaf, { segments: 8, p: [x, h - 0.015, z] });
      if (ripe) {
        b.ico(cap * 0.16, '#ffffff', { p: [x + cap * 0.45, h + cap * 0.55, z], layer: 'glow' });
        b.ico(cap * 0.12, '#ffffff', { p: [x - cap * 0.3, h + cap * 0.62, z + cap * 0.3], layer: 'glow' });
      }
    });
  },
};

/** Сколько растений на грядке и где они стоят. */
export function plantLayout(cropId) {
  const shape = CROP_BY_ID[cropId]?.look.shape;
  if (shape === 'gourd') return [[-0.4, -0.34], [0.42, -0.05], [-0.12, 0.45]];
  if (shape === 'bush' || shape === 'mushroom') return [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]];
  if (shape === 'carrot') {
    return [-0.5, 0, 0.5].flatMap((z) => [-0.5, 0, 0.5].map((x) => [x, z]));
  }
  return [-0.39, 0.39].flatMap((z) => [-0.52, 0, 0.52].map((x) => [x, z]));
}

/** Геометрии растения по слоям. */
export function buildPlant(cropId, stage) {
  const crop = CROP_BY_ID[cropId];
  const builder = new ModelBuilder({ seed: cropId.length * 31 + stage.length, jitter: 0.1 });
  if (stage === 'seed') {
    const rng = createRng(3);
    for (let i = 0; i < 3; i += 1) {
      const x = (rng() - 0.5) * 0.2;
      const z = (rng() - 0.5) * 0.2;
      builder.ico(0.07, '#8b4a30', { p: [x, 0.01, z], s: [1.2, 0.55, 1.2] });
      builder.ico(0.025, crop.look.fruit, { p: [x, 0.06, z] });
    }
  } else if (stage === 'sprout') {
    builder.cylinder(0.014, 0.02, 0.14, '#5a9c3c', { segments: 5, p: [0, 0.07, 0] });
    leaf(builder, crop.look.shape === 'mushroom' ? crop.look.fruit : '#8ee05a', 0.075, 0.3, 0.07, 0.16, 0.45);
    leaf(builder, crop.look.shape === 'mushroom' ? crop.look.accent : '#77cc48', 0.075, 0.3 + Math.PI, 0.07, 0.15, 0.45);
  } else {
    SHAPES[crop.look.shape](builder, crop.look, stage);
  }
  return builder.build();
}
