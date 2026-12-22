import * as THREE from 'three';
import { C } from './palette.js';
import { Kit } from './kit.js';

/** Природа: камни и лёд пустыни, а потом трава, цветы, кусты и деревья. */

export const rockGeometries = () =>
  [0, 1, 2, 3].map((i) => {
    const k = new Kit(100 + i);
    k.ico(0.5, 1, '#ffffff', { y: 0.2, sx: 1 + i * 0.12, sy: 0.72 - i * 0.05, sz: 0.9, jitter: 0.11, top: '#ffe9dc', vary: 0.1 });
    if (i % 2) k.ico(0.26, 1, '#fff0e8', { x: 0.5, y: 0.08, z: 0.16, sy: 0.7, jitter: 0.06, vary: 0.1 });
    return k.geometry();
  });

/** Высокие слоистые скалы. */
export const spireGeometries = () =>
  [0, 1].map((i) => {
    const k = new Kit(110 + i);
    let y = 0;
    let r = 1.25;
    for (let layer = 0; layer < 4 + i; layer++) {
      const h = k.rng.range(0.7, 1.2);
      k.cyl(r * k.rng.range(0.78, 0.98), r, h, 7, layer % 2 ? '#fff' : '#f3d9cb', {
        y, ry: k.rng.range(0, 1), x: k.rng.range(-0.1, 0.1), jitter: 0.09, vary: 0.08,
      });
      y += h * 0.94;
      r *= k.rng.range(0.74, 0.92);
    }
    return k.geometry();
  });

export const iceGeometry = () => {
  const k = new Kit(120);
  const spikes = [[0, 0, 1.3, 0.24], [0.3, 0.12, 0.8, 0.17], [-0.26, 0.18, 0.95, 0.18], [0.05, -0.3, 0.65, 0.15], [-0.3, -0.2, 0.5, 0.13]];
  for (const [x, z, h, r] of spikes) {
    k.at({ x, z, rx: z * 1.1, rz: -x * 1.1 }, () => {
      k.cyl(r * 0.72, r, h * 0.72, 5, '#79c4e6', { y: -0.12, top: '#c9f0fa', gloss: 0.8, night: 0.22 });
      k.cone(r * 0.72, h * 0.4, 5, '#c9f0fa', { y: h * 0.72 - 0.12, top: '#ffffff', gloss: 0.8, night: 0.22 });
    });
  }
  return k.geometry();
};

/** Травинка из трёх граней: травы много, поэтому она должна быть лёгкой. */
const blade = (k, h, options) =>
  k.add(new THREE.ConeGeometry(0.032, h, 3, 1, true).translate(0, h / 2, 0), '#5f9c3a', {
    top: '#c2e46d', vary: 0.12, lift: 0.75, glow: 0.05, ...options,
  });

export const grassGeometries = () =>
  [0, 1].map((i) => {
    const k = new Kit(130 + i);
    k.around(7 + i * 2, () =>
      blade(k, k.rng.range(0.22, 0.46), { x: k.rng.range(-0.05, 0.05), z: 0.04, rx: k.rng.range(0.1, 0.7) }));
    return k.geometry();
  });

export const flowerGeometries = () =>
  [['#ffffff', '#ffe9f4', '#ffd24f'], ['#ff9a3d', '#ffd26a', '#a34a1e'], ['#b07cf2', '#e2c8ff', '#ffe27a'], ['#ff6f91', '#ffc0cf', '#ffe27a']].map(
    ([base, tip, heart], i) => {
      const k = new Kit(140 + i);
      for (const [x, z, h] of [[0, 0, 0.42], [0.16, 0.1, 0.3], [-0.12, 0.14, 0.34]]) {
        k.at({ x, z, rx: z * 0.5, rz: -x * 0.6 }, () => {
          blade(k, h, { sx: 0.5, sz: 0.5 });
          blade(k, h * 0.6, { rx: 0.6 });
          k.at({ y: h, rx: 0.35 }, () => {
            k.cone(0.115, 0.07, 6, tip, { rx: Math.PI, y: 0.05, top: base, lift: 0.7, glow: 0.12 });
            k.ico(0.042, 0, heart, { y: 0.055, sy: 0.6, lift: 0.5, glow: 0.12 });
          });
        });
      }
      return k.geometry();
    },
  );

export const bushGeometry = () => {
  const k = new Kit(150);
  [[0, 0.32, 0, 0.46], [0.36, 0.22, 0.12, 0.32], [-0.3, 0.2, 0.18, 0.34], [0.05, 0.2, -0.34, 0.3]].forEach(([x, y, z, r], i) =>
    k.ico(r, i ? 0 : 1, '#3f8a45', { x, y, z, sy: 0.82, ry: i, jitter: r * 0.12, top: '#8ccf5a', vary: 0.09, lift: 0.25 }));
  return k.geometry();
};

export const treeGeometries = () => {
  const pine = new Kit(160);
  pine.cyl(0.09, 0.15, 0.75, 6, '#7a4a35', { top: '#9a6446' });
  [[1.02, 0.5, 1.15], [0.82, 1.05, 1.05], [0.6, 1.6, 0.95], [0.36, 2.1, 0.75]].forEach(([r, y, h], i) =>
    pine.cone(r, h, 7, '#2c7a4a', { y, ry: i * 0.7, jitter: 0.05, top: '#6fc25f', vary: 0.1, lift: 0.3 }));

  const round = new Kit(161);
  round.beam([0, 0, 0], [0.06, 1.15, 0], 0.13, '#7a4a35', { end: 0.08, sides: 6 });
  round.beam([0.04, 0.75, 0], [0.42, 1.2, 0.1], 0.05, '#7a4a35');
  for (const [x, y, z, r] of [[0, 1.65, 0, 0.72], [0.5, 1.4, 0.15, 0.46], [-0.46, 1.42, 0.12, 0.48], [0.02, 1.36, -0.45, 0.46], [0.08, 2.1, 0.05, 0.46]]) {
    round.ico(r, 1, '#3f9048', { x, y, z, sy: 0.86, jitter: r * 0.11, top: '#a2d95f', vary: 0.08, lift: 0.25 });
  }

  // Марсианская осень: медные кроны для контраста с зеленью
  const copper = new Kit(162);
  copper.beam([0, 0, 0], [-0.04, 1.3, 0.03], 0.11, '#6a4038', { end: 0.07, sides: 6 });
  for (const [x, y, z, r] of [[0, 1.8, 0, 0.58], [0.36, 1.5, 0.1, 0.42], [-0.36, 1.55, 0.05, 0.42], [0, 2.3, 0, 0.36]]) {
    copper.ico(r, 1, '#d9622f', { x, y, z, sy: 0.95, jitter: r * 0.11, top: '#ffb44a', vary: 0.08, lift: 0.25 });
  }
  return [pine.geometry(), round.geometry(), copper.geometry()];
};

export const lilyGeometry = () => {
  const k = new Kit(170);
  k.cyl(0.42, 0.42, 0.03, 9, '#4fa04a', { top: '#7cc65a' });
  k.cyl(0.28, 0.28, 0.03, 8, '#5cb04f', { x: 0.55, z: 0.3, top: '#8ad062' });
  k.around(7, () => k.leaf(0.2, 0.11, '#ff9fc4', { x: 0, y: 0.05, rx: 0.75, bend: 0.2, top: '#ffe6f0' }));
  k.ico(0.05, 0, C.yellow, { y: 0.09 });
  return k.geometry();
};

export const cloudGeometry = () => {
  const k = new Kit(180);
  for (const [x, y, z, r] of [[0, 0, 0, 3], [2.9, -0.4, 0.4, 2.2], [-2.8, -0.5, 0.3, 2.3], [1.2, 0.9, -0.6, 2.1], [-1.4, 0.7, 0.6, 1.9], [4.8, -0.8, 0, 1.4], [-4.7, -0.9, 0, 1.5]]) {
    k.ico(r, 1, '#e9dff0', { x, y, z, sy: 0.55, jitter: r * 0.07, top: '#ffffff', vary: 0.03 });
  }
  return k.geometry();
};
