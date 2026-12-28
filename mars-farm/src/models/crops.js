import { CROP_IDS } from '../config/crops.js';
import { C } from './palette.js';
import { Kit } from './kit.js';

/**
 * Модели культур. Каждая — функция (k, stage), которая рисует растения на грядке:
 *   stage 1 — молодое растение, 2 — взрослое, 3 — спелое. Росток (stage 0) общий.
 * Земля — на высоте y = 0, грядка — квадрат примерно 1.3 × 1.3.
 *
 * Новая культура: добавьте запись в config/crops.js и функцию с тем же id сюда.
 */

const FIVE = [[-0.38, -0.38], [0.38, -0.38], [0, 0], [-0.38, 0.38], [0.38, 0.38]];
const FOUR = [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]];
const grid = (n, step) =>
  Array.from({ length: n * n }, (_, i) => [
    ((i % n) - (n - 1) / 2) * step,
    (Math.floor(i / n) - (n - 1) / 2) * step,
  ]);
const NINE = grid(3, 0.42);
const FIELD = grid(5, 0.27);

/** Куда втыкаются ростки у каждой культуры. */
const LAYOUT = {
  salad: FIVE,
  potato: FOUR,
  carrot: NINE,
  wheat: FIELD,
  tomato: FOUR,
  sunflower: FOUR,
  pumpkin: [[0, 0], [-0.4, 0.34], [0.4, -0.3]],
  glowshroom: FIVE,
};

/** Повторяет растение в каждой точке со случайным поворотом и размером. */
function plantAll(k, points, size, draw, spread = 0.04) {
  points.forEach(([x, z], i) => {
    const s = size * k.rng.range(0.88, 1.12);
    const shift = () => k.rng.range(-spread, spread);
    k.at({ x: x + shift(), z: z + shift(), ry: k.rng.range(0, 6.28), s }, () => draw(i));
  });
}

function sprouts(k, points, leaf = '#7ecb52', tip = '#b4e56b') {
  plantAll(k, points, 1, () => {
    k.cyl(0.012, 0.018, 0.09, 4, '#b9dd7a');
    k.around(2, () => k.leaf(0.15, 0.09, leaf, { y: 0.08, rx: 0.75, bend: 0.4, top: tip }));
  });
}

/**
 * Новые культуры: общий рост (листья, на 3 стадии плод) и свой плод и цвет ростка.
 * layout — точки на грядке, leaf/tip — цвета листьев, fruit — плод из fruits.
 */
const GROWTH = {
  radish: { layout: FIVE, leaf: '#5aaa3a', tip: '#8fd35a', length: 0.3, width: 0.12, count: 5 },
  spinach: { layout: FIVE, leaf: '#2f7d3a', tip: '#4fae55', length: 0.34, width: 0.2, count: 7 },
  pea: { layout: FOUR, leaf: '#4f9e3a', tip: '#8fd35a', length: 0.3, width: 0.16, count: 6 },
  cucumber: { layout: FOUR, leaf: '#3f9a48', tip: '#7fd06a', length: 0.42, width: 0.24, count: 6 },
  onion: { layout: NINE, leaf: '#7bbf4a', tip: '#a8dc6a', length: 0.36, width: 0.06, count: 4 },
  barley: { layout: FIELD, leaf: '#c7b65a', tip: '#e8d27a', length: 0.4, width: 0.05, count: 3 },
  pepper: { layout: FOUR, leaf: '#3f9a41', tip: '#6dc04f', length: 0.34, width: 0.2, count: 6 },
  cabbage: { layout: FOUR, leaf: '#5aa844', tip: '#9fd27a', length: 0.4, width: 0.3, count: 7 },
  beet: { layout: NINE, leaf: '#6b8f2a', tip: '#b8d86a', length: 0.4, width: 0.16, count: 4 },
  corn: { layout: FOUR, leaf: '#6fb34a', tip: '#a6d86a', length: 0.46, width: 0.14, count: 5 },
  strawberry: { layout: NINE, leaf: '#3f9a41', tip: '#6dc04f', length: 0.24, width: 0.16, count: 5 },
  spirulina: { layout: FIVE, leaf: '#1f8f8a', tip: '#5fe0c8', length: 0.28, width: 0.14, count: 5 },
  eggplant: { layout: FOUR, leaf: '#3f9a41', tip: '#6dc04f', length: 0.36, width: 0.2, count: 5 },
  grape: { layout: FOUR, leaf: '#4a9a3a', tip: '#8fd35a', length: 0.34, width: 0.24, count: 6 },
  garlic: { layout: NINE, leaf: '#7fbf55', tip: '#b5e27a', length: 0.34, width: 0.05, count: 4 },
  apple: { layout: FIVE, leaf: '#3f8f3a', tip: '#7fc85a', length: 0.4, width: 0.26, count: 7 },
};

/** Растение культуры на стадиях 1–3. На 3 стадии над листьями появляется плод. */
function growth(k, stage, style, fruit) {
  const scale = [0, 0.55, 0.85, 1][stage];
  plantAll(k, style.layout, scale, () => {
    k.around(style.count + stage, () =>
      k.leaf(style.length, style.width, style.leaf, { y: 0.02, rx: 0.9 + stage * 0.1, bend: 0.6, top: style.tip, vary: 0.1 }));
    if (stage === 3 && fruit) k.at({ y: 0.2, s: 0.8 }, () => fruit(k));
  });
}

const models = {
  salad(k, stage) {
    plantAll(k, FIVE, [0, 0.5, 0.78, 1.06][stage], (i) => {
      const purple = i % 3 === 1;
      const base = purple ? '#e8a9cc' : '#e3f2a4';
      const tip = purple ? '#a62f7e' : '#5fc043';
      k.around(8, () => k.leaf(0.36, 0.3, base, { rx: 1.02, bend: 0.75, top: tip, vary: 0.12 }));
      k.around(6, () => k.leaf(0.34, 0.27, base, { y: 0.03, rx: 0.62, bend: 0.6, top: tip, vary: 0.1 }), 0.4);
      k.around(4, () => k.leaf(0.28, 0.22, '#f0f7bd', { y: 0.05, rx: 0.28, bend: 0.35, top: purple ? '#d2589f' : '#a3dc62' }), 0.2);
    });
  },

  potato(k, stage) {
    plantAll(k, FOUR, [0, 0.5, 0.82, 1][stage], () => {
      k.around(7, () => k.leaf(0.46, 0.24, '#2f7f3c', { rx: k.rng.range(0.75, 1.05), bend: 0.45, top: '#56a847', vary: 0.12 }));
      k.around(6, () => k.leaf(0.46, 0.22, '#368a40', { y: 0.05, rx: k.rng.range(0.3, 0.55), bend: 0.4, top: '#6dbb50', vary: 0.12 }), 0.5);
      if (stage < 2) return;
      k.around(2, () =>
        k.at({ x: 0.1, y: 0.42, rz: -0.25 }, () => {
          k.around(5, () => k.leaf(0.1, 0.075, '#fdf6ff', { rx: 1.15, bend: 0.2, top: '#e7d3ff' }));
          k.ico(0.028, 0, '#ffd24f', { y: 0.02 });
        }), k.rng.range(0, 3));
      if (stage < 3) return;
      k.around(4, () =>
        k.ico(0.12, 1, '#d8a566', { x: 0.27, y: 0.035, ry: k.rng.range(0, 6), sx: 1.25, sy: 0.85, jitter: 0.014, top: '#f0c98c', vary: 0.08 }), k.rng.range(0, 3));
    });
  },

  carrot(k, stage) {
    plantAll(k, NINE, [0, 0.55, 0.85, 1][stage], () => {
      const lift = [0, 0, 0.05, 0.17][stage];
      if (lift) {
        k.cyl(0.082, 0.07, lift, 7, '#f27a26', { top: '#ff9a3d' });
        k.cyl(0.03, 0.082, 0.03, 7, '#e87222', { y: lift });
      }
      k.at({ y: lift }, () => {
        k.around(6, () => k.leaf(0.44, 0.1, '#3f9a41', { rx: k.rng.range(0.2, 0.6), bend: 0.5, belly: 0.65, top: '#8bd257', vary: 0.1 }));
        k.leaf(0.46, 0.09, '#4aa646', { rx: 0.05, bend: 0.2, belly: 0.65, top: '#9bdc60' });
      });
    }, 0.03);
  },

  wheat(k, stage) {
    const ripe = stage === 3;
    const stem = ripe ? '#e6b94e' : '#74b548';
    const ear = ripe ? '#f7bf3e' : '#a6cf5e';
    const tip = ripe ? '#ffe08a' : '#cfe88a';
    plantAll(k, FIELD, [0, 0.5, 0.85, 1][stage], () => {
      const h = k.rng.range(0.66, 0.84);
      k.at({ rx: k.rng.range(-0.09, 0.14), rz: k.rng.range(-0.1, 0.1) }, () => {
        k.cyl(0.011, 0.016, h, 3, stem, { top: ear });
        k.leaf(h * 0.62, 0.05, stem, { y: 0.06, rx: 0.35, bend: 0.6, top: tip });
        if (stage < 2) return;
        k.at({ y: h - 0.04, rx: 0.12 }, () => {
          k.around(3, () => k.ico(0.042, 0, ear, { x: 0.024, y: 0.05, sy: 2, top: tip, lift: 0.5, glow: 0.08 }));
          k.around(3, () => k.ico(0.036, 0, ear, { x: 0.018, y: 0.15, sy: 2.1, top: tip, lift: 0.5, glow: 0.08 }), 0.8);
          k.cone(0.026, 0.14, 4, ear, { y: 0.19, top: tip });
        });
      });
    }, 0.05);
  },

  tomato(k, stage) {
    plantAll(k, FOUR, [0, 0.52, 0.85, 1][stage], () => {
      k.cyl(0.016, 0.02, 1.08, 4, '#c79a6b', { x: 0.03 });
      k.beam([0, 0, 0], [0.05, 0.86, 0.02], 0.024, '#4e9a41');
      for (let i = 0; i < 4; i++) {
        const y = 0.2 + i * 0.22;
        k.around(4, () =>
          k.leaf(0.3 - i * 0.035, 0.2 - i * 0.02, '#2f8a3f', { y, rx: k.rng.range(0.85, 1.15), bend: 0.5, top: '#62b84b', vary: 0.14 }), i * 0.8);
      }
      k.leaf(0.2, 0.12, '#4aa847', { y: 0.86, bend: 0.3, top: '#8fd45f' });
      if (stage < 2) return;
      const color = stage === 3 ? '#e23a2a' : '#a9c94c';
      const shine = stage === 3 ? '#ff7350' : '#d6e276';
      const size = stage === 3 ? 0.092 : 0.058;
      k.around(3, (i) => k.ico(size, 1, color, { x: 0.17, y: 0.3 + i * 0.06, top: shine, gloss: 0.35 }), 0.4);
      k.around(3, (i) => k.ico(size * 0.92, 1, color, { x: 0.14, y: 0.6 + i * 0.05, top: shine, gloss: 0.35 }), 1.5);
    });
  },

  sunflower(k, stage) {
    const head = (size, draw) => {
      const h = 1.3 * k.rng.range(0.88, 1.1);
      k.beam([0, 0, 0], [0, h, 0.04], 0.034, '#4d9a3f', { end: 0.024 });
      [0.28, 0.5, 0.72].forEach((t, i) =>
        k.around(2, () => k.leaf(0.36 - i * 0.05, 0.24 - i * 0.03, '#2f8a3f', { y: h * t, rx: 0.95, bend: 0.5, top: '#6bbd4e', vary: 0.1 }), i * 1.5));
      k.at({ y: h, z: 0.05, rx: 0.95, s: size }, draw);
    };
    // Все головки смотрят в одну сторону — за солнцем
    FOUR.forEach(([x, z]) =>
      k.at({ x, z, ry: k.rng.range(-0.25, 0.25), s: [0, 0.45, 0.82, 1][stage] }, () =>
        head(1, () => {
          if (stage < 3) {
            k.ico(0.1, 1, '#5fae48', { y: 0.04, sy: 0.8, top: '#a8d85c' });
            return;
          }
          k.around(12, () => k.leaf(0.23, 0.11, '#ffa51f', { y: 0.02, rx: 1.42, z: 0.1, bend: 0.1, top: '#ffd844', vary: 0.08 }));
          k.around(10, () => k.leaf(0.19, 0.1, '#ffb52b', { y: 0.045, rx: 1.2, z: 0.09, bend: 0.1, top: '#ffe35c' }), 0.3);
          k.cyl(0.115, 0.135, 0.06, 9, '#5a3620', { y: 0.02, top: '#8a5a30' });
          k.cyl(0.05, 0.07, 0.02, 7, '#3f2616', { y: 0.075 });
        })));
  },

  pumpkin(k, stage) {
    const s = [0, 0.5, 0.86, 1][stage];
    k.around(7, (i) => {
      const far = 0.3 + (i % 2) * 0.17;
      k.at({ z: far * s, s, ry: k.rng.range(-0.3, 0.3) }, () => {
        k.cyl(0.014, 0.018, 0.17, 4, '#7cb551');
        k.leaf(0.42, 0.42, '#2f8640', { y: 0.16, rx: 1.12, bend: 0.4, belly: 0.4, top: '#5cb14b', vary: 0.12 });
      });
    });
    if (stage < 2) return;
    const fruit = (x, z, size, color, shine) =>
      k.at({ x, z, s: size, ry: k.rng.range(0, 6) }, () => {
        k.around(8, () => k.ico(0.25, 1, color, { x: 0.15, y: 0.25, sy: 1.12, sz: 0.82, top: shine, vary: 0.06 }));
        k.beam([0, 0.42, 0], [0.05, 0.66, 0.02], 0.05, '#6f8f3f', { end: 0.034 });
      });
    if (stage === 2) {
      fruit(0.05, 0.02, 0.5, '#8fb24a', '#c7d56a');
      k.at({ x: -0.3, y: 0.24, z: 0.2, rx: 0.3 }, () =>
        k.around(5, () => k.leaf(0.17, 0.12, '#ffb02e', { rx: 0.75, bend: 0.3, top: '#ffe066' })));
      return;
    }
    fruit(0.02, 0.02, 1.02, '#f07a1f', '#ffae45');
    fruit(0.43, 0.38, 0.52, '#f58a2a', '#ffbb55');
  },

  glowshroom(k, stage) {
    const s = [0, 0.45, 0.8, 1][stage];
    const kinds = [
      [0, 0, 0.72, 0.27], [-0.36, -0.3, 0.46, 0.2], [0.38, -0.22, 0.54, 0.21], [0.24, 0.38, 0.36, 0.17],
      [-0.32, 0.32, 0.5, 0.2], [-0.02, -0.46, 0.27, 0.13], [-0.5, 0.04, 0.24, 0.12], [0.5, 0.14, 0.22, 0.12],
    ];
    kinds.forEach(([x, z, h, r], i) => {
      const cap = i % 3 === 1 ? ['#8f6bff', '#d3b8ff'] : ['#25c9d6', '#9df7e8'];
      k.at({ x, z, s, rx: z * -0.25, rz: x * 0.3, ry: i }, () => {
        k.cyl(0.035, 0.055, h, 6, '#cbb9e6', { top: '#f4ecff', glow: 0.05, night: 0.3 });
        k.cap(r, 8, 3, cap[0], { y: h - 0.03, sy: 0.8, top: cap[1], vary: 0.08, glow: 0.16, night: 1.15 });
        k.cyl(r * 0.96, r * 0.6, 0.05, 8, '#e9dcff', { y: h - 0.075, glow: 0.1, night: 0.9 });
        if (stage < 3) return;
        k.around(4, () => k.ico(r * 0.13, 0, '#ffffff', { x: r * 0.55, y: h + r * 0.5, glow: 0.4, night: 1.6 }), i);
      });
    });
  },
};

const cache = new Map();

/** Готовая геометрия культуры на нужной стадии (0…3). */
export function cropGeometry(cropId, stage) {
  const key = `${cropId}/${stage}`;
  if (!cache.has(key)) {
    const k = new Kit(CROP_IDS.indexOf(cropId) * 10 + stage + 1);
    if (stage === 0) sprouts(k, LAYOUT[cropId] ?? GROWTH[cropId]?.layout ?? FIVE, GROWTH[cropId]?.leaf, GROWTH[cropId]?.tip);
    else if (models[cropId]) models[cropId](k, stage);
    else if (GROWTH[cropId]) growth(k, stage, GROWTH[cropId], fruits[cropId]);
    else sprouts(k, FIVE);
    cache.set(key, k.geometry());
  }
  return cache.get(key);
}

/** Одиночный плод для иконок и летящего урожая. */
const fruits = {
  salad: (k) => {
    k.around(8, () => k.leaf(0.42, 0.36, '#e3f2a4', { rx: 1.0, bend: 0.75, top: '#5bb840', vary: 0.12 }));
    k.around(6, () => k.leaf(0.4, 0.32, '#e8f5ac', { y: 0.05, rx: 0.6, bend: 0.6, top: '#6cc64a', vary: 0.1 }), 0.4);
    k.around(5, () => k.leaf(0.33, 0.27, '#f0f7bd', { y: 0.08, rx: 0.25, bend: 0.4, top: '#a8de66' }), 0.2);
  },
  potato: (k) => {
    k.ico(0.3, 1, '#c98f52', { x: -0.12, y: 0.22, sx: 1.25, sy: 0.82, rz: 0.25, jitter: 0.03, top: '#f0c98c', vary: 0.07 });
    k.ico(0.24, 1, '#c08548', { x: 0.24, y: 0.17, z: 0.16, sx: 1.15, sy: 0.85, rz: -0.2, jitter: 0.026, top: '#e8bd7c', vary: 0.07 });
  },
  carrot: (k) =>
    k.at({ rz: -0.5, x: -0.14, y: 0.02 }, () => {
      k.lathe([[0.01, 0], [0.09, 0.2], [0.15, 0.48], [0.17, 0.62], [0.05, 0.68], [0, 0.68]], 8, '#ee6f1f', { top: '#ffa04a', vary: 0.06 });
      k.at({ y: 0.65 }, () => k.around(6, () => k.leaf(0.4, 0.13, '#3f9a41', { rx: 0.35, bend: 0.5, belly: 0.6, top: '#8bd257' })));
    }),
  wheat: (k) =>
    [-0.36, -0.12, 0.12, 0.36].forEach((tilt, n) =>
      k.at({ rz: -tilt, rx: n % 2 ? 0.1 : -0.1 }, () => {
        k.cyl(0.016, 0.02, 0.62, 4, '#d6a63f');
        for (let i = 0; i < 4; i++) k.around(3, () => k.ico(0.062, 0, '#f7bf3e', { x: 0.045, y: 0.48 + i * 0.12, sy: 1.8, top: '#ffe08a', lift: 0.4, glow: 0.08 }), i);
        k.cone(0.03, 0.16, 4, '#ffd978', { y: 0.93 });
      })),
  tomato: (k) => {
    const one = (x, y, z, s) =>
      k.at({ x, y, z, s }, () => {
        k.ico(0.28, 2, '#d9301f', { y: 0.24, sy: 0.88, top: '#ff7250', vary: 0.03, gloss: 0.5 });
        k.around(5, () => k.leaf(0.17, 0.07, '#3f9a41', { y: 0.47, rx: 1.45, bend: 0.1, top: '#6dc04f' }));
        k.cyl(0.014, 0.02, 0.1, 4, '#4e9a41', { y: 0.46 });
      });
    one(-0.17, 0, 0, 1);
    one(0.26, 0, 0.14, 0.78);
  },
  sunflower: (k) =>
    k.at({ y: 0.42, rx: 1.2 }, () => {
      k.around(13, () => k.leaf(0.33, 0.15, '#ff9f1a', { rx: 1.45, z: 0.16, bend: 0.1, top: '#ffd63d', vary: 0.08 }));
      k.around(11, () => k.leaf(0.27, 0.13, '#ffb42a', { y: 0.04, rx: 1.25, z: 0.14, bend: 0.1, top: '#ffe35c' }), 0.25);
      k.cyl(0.17, 0.2, 0.08, 10, '#5a3620', { y: 0.02, top: '#8a5a30' });
      k.cyl(0.08, 0.11, 0.03, 8, '#3f2616', { y: 0.09 });
    }),
  pumpkin: (k) => {
    k.around(9, () => k.ico(0.27, 1, '#ec7218', { x: 0.19, y: 0.28, sy: 1.08, sz: 0.8, top: '#ffb04a', vary: 0.05 }));
    k.beam([0, 0.5, 0], [0.07, 0.74, 0.03], 0.06, '#6f8f3f', { end: 0.04 });
    k.leaf(0.3, 0.26, '#2f8640', { x: 0.04, y: 0.54, rx: 1.2, ry: 0.9, bend: 0.4, top: '#5cb14b' });
  },
  glowshroom: (k) => {
    const one = (x, z, h, r, a, b) =>
      k.at({ x, z, rz: -x * 0.4 }, () => {
        k.cyl(0.06, 0.09, h, 7, '#cbb9e6', { top: '#f4ecff', glow: 0.1 });
        k.cap(r, 9, 3, a, { y: h - 0.03, sy: 0.82, top: b, glow: 0.35, vary: 0.07 });
        k.cyl(r * 0.96, r * 0.6, 0.06, 9, '#e9dcff', { y: h - 0.08, glow: 0.2 });
        k.around(5, () => k.ico(r * 0.12, 0, '#ffffff', { x: r * 0.6, y: h + r * 0.46, glow: 0.7 }), 0.4);
      });
    one(-0.1, 0, 0.5, 0.36, '#25c9d6', '#9df7e8');
    one(0.3, 0.16, 0.28, 0.22, '#8f6bff', '#d3b8ff');
  },
  radish: (k) => {
    k.ico(0.2, 1, '#d8324a', { y: 0.2, sy: 1.15, top: '#ff7a8a', vary: 0.05 });
    k.around(5, () => k.leaf(0.3, 0.1, '#5aaa3a', { y: 0.36, rx: 1.2, bend: 0.5, top: '#8fd35a' }));
  },
  spinach: (k) => k.around(6, () => k.leaf(0.36, 0.2, '#2f7d3a', { y: 0.08, rx: 0.9, bend: 0.5, top: '#4fae55', vary: 0.1 })),
  pea: (k) => {
    for (let i = 0; i < 4; i++) k.ico(0.1, 1, '#7ccc4a', { x: -0.16 + i * 0.1, y: 0.18 + (i % 2) * 0.04, z: (i - 1.5) * 0.04, sx: 0.8, sy: 0.6, sz: 2.4, top: '#b7e88a' });
    k.leaf(0.22, 0.1, '#3f9a41', { y: 0.36, rx: 1.1, bend: 0.4 });
  },
  cucumber: (k) =>
    k.at({ rz: 1.05, y: 0.22 }, () => {
      k.cyl(0.08, 0.1, 0.7, 8, '#3f9d48', { top: '#7fd06a', vary: 0.04 });
      for (let i = 0; i < 4; i++) k.ico(0.025, 0, '#2a6e33', { y: -0.25 + i * 0.16, x: 0.09 });
    }),
  onion: (k) => {
    k.ico(0.24, 1, '#9a4fa8', { y: 0.2, sy: 1.05, top: '#d9b0e6', vary: 0.04 });
    k.cone(0.05, 0.36, 5, '#7bbf4a', { y: 0.36 });
  },
  barley: (k) =>
    [-0.3, -0.1, 0.1, 0.3].forEach((tilt, n) =>
      k.at({ rz: -tilt, rx: n % 2 ? 0.08 : -0.08 }, () => {
        k.cyl(0.012, 0.016, 0.58, 4, '#c9a84a');
        k.ico(0.05, 0, '#e8c060', { y: 0.6, sy: 2.2, top: '#fff0b0', lift: 0.4 });
      })),
  pepper: (k) => {
    k.lathe([[0.01, 0], [0.12, 0.04], [0.16, 0.2], [0.12, 0.34], [0.02, 0.36]], 8, '#e8402a', { y: 0.02, top: '#ff8a4a', vary: 0.04 });
    k.cone(0.07, 0.1, 5, '#3f9a41', { y: 0.36 });
  },
  cabbage: (k) => {
    k.ico(0.3, 2, '#7fbf5a', { y: 0.28, sy: 0.9, top: '#b5e27a', vary: 0.05 });
    k.around(6, () => k.leaf(0.34, 0.2, '#5aa844', { y: 0.06, rx: 0.8, bend: 0.5, top: '#8fca6a' }));
  },
  beet: (k) => {
    // Свёкла: вытянутый тёмно-бордовый корень, крупные листья с красноватым оттенком.
    k.ico(0.19, 1, '#5e1233', { y: 0.2, sy: 1.5, top: '#9a2a55', vary: 0.04 });
    k.cyl(0.035, 0.01, 0.12, 5, '#e8c6d4', { y: -0.02 });
    k.around(6, () => k.leaf(0.26, 0.13, '#6b8f2a', { y: 0.42, rx: 1.0, bend: 0.6, top: '#b8d86a' }));
  },
  corn: (k) => {
    k.cyl(0.1, 0.12, 0.5, 8, '#f5c531', { y: 0.22, rz: -0.3, top: '#ffe27a', vary: 0.04 });
    k.around(4, () => k.leaf(0.42, 0.14, '#6fb34a', { y: 0.1, rx: 0.6, bend: 0.4, top: '#a6d86a' }));
  },
  strawberry: (k) => {
    k.lathe([[0.01, 0], [0.14, 0.02], [0.13, 0.16], [0.06, 0.26], [0, 0.28]], 8, '#e8283c', { y: 0.04, top: '#ff5a6a', vary: 0.04 });
    k.around(5, () => k.leaf(0.14, 0.06, '#3f9a41', { y: 0.24, rx: 1.2 }));
  },
  spirulina: (k) => {
    for (const [x, z] of [[-0.12, 0], [0.12, 0.04], [0, -0.12], [0.02, 0.12]]) k.ico(0.14, 1, '#1f8f8a', { x, z, y: 0.14, top: '#5fe0c8', vary: 0.05 });
  },
  eggplant: (k) => {
    k.ico(0.2, 1, '#5b2a7a', { y: 0.24, sy: 1.5, top: '#9a5cb8', vary: 0.04 });
    k.cone(0.08, 0.1, 6, '#3f9a41', { y: 0.42 });
  },
  grape: (k) => {
    for (let r = 0; r < 3; r++) for (let c = 0; c <= r; c++) k.ico(0.08, 1, '#6a3fa0', { x: (c - r / 2) * 0.16, y: 0.5 - r * 0.13, z: 0.04, top: '#9a6fd0', vary: 0.04 });
    k.cyl(0.02, 0.03, 0.2, 4, '#5a7a3a', { y: 0.6 });
    k.around(4, () => k.leaf(0.22, 0.16, '#4a9a3a', { y: 0.3, rx: 1.0, bend: 0.4, top: '#8fd35a' }));
  },
  garlic: (k) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      k.ico(0.1, 1, '#f4f1e6', { x: Math.cos(a) * 0.13, z: Math.sin(a) * 0.13, y: 0.1, sy: 1.2, top: '#ffffff', vary: 0.03 });
    }
    k.around(5, () => k.leaf(0.26, 0.05, '#7fbf55', { y: 0.2, rx: 0.6, bend: 0.5, top: '#b5e27a' }));
  },
  apple: (k) => {
    k.ico(0.2, 1, '#d9372f', { y: 0.26, top: '#ff6a5a', vary: 0.04 });
    k.cyl(0.02, 0.03, 0.12, 4, '#5a4a2a', { y: 0.44 });
    k.around(4, () => k.leaf(0.2, 0.12, '#3f8f3a', { y: 0.46, rx: 1.1, bend: 0.4, top: '#7fc85a' }));
  },
};

export function fruitGeometry(cropId) {
  const key = `${cropId}/fruit`;
  if (!cache.has(key)) {
    const k = new Kit(CROP_IDS.indexOf(cropId) + 40);
    if (fruits[cropId]) fruits[cropId](k);
    else k.ico(0.35, 1, C.leaf, { y: 0.35, top: C.leafLight });
    cache.set(key, k.geometry());
  }
  return cache.get(key);
}
