/**
 * Постройки колонии. Каждая функция возвращает ModelBuilder или объект с
 * подвижными частями, чтобы из них можно было делать и мир, и иконки магазина.
 */
import * as THREE from 'three';
import { MATERIALS } from '../materials.js';
import { ModelBuilder } from '../ModelBuilder.js';

const TAU = Math.PI * 2;
const WHITE = '#eee8de';
const METAL = '#9aa3ad';
const DARK = '#4a525d';
const ORANGE = '#ff8a3d';
const WINDOW = '#ffd27a';

/** Жилой модуль. «Вперёд» (шлюз) — ось +X. */
export function createHabitat() {
  const b = new ModelBuilder({ seed: 31, jitter: 0.045 });
  b.cylinder(3.5, 3.8, 0.4, '#8b847d', { segments: 12, p: [0, 0.2, 0] })
    .dome(3.1, WHITE, { segments: 14, rings: 5, p: [0, 0.4, 0] })
    .cylinder(3.02, 3.09, 0.26, ORANGE, { segments: 14, open: true, p: [0, 0.95, 0] })
    .cylinder(0.62, 0.8, 0.3, '#c6bfb4', { segments: 10, p: [0, 3.5, 0] })
    .cylinder(0.035, 0.05, 1.3, DARK, { segments: 5, p: [0, 4.3, 0] })
    .ico(0.11, '#ff5a5a', { p: [0, 5.0, 0], layer: 'glow' });

  for (const a of [0.62, -0.62, 1.35, 2.25, -2.3, Math.PI]) {
    const radius = Math.sqrt(3.1 ** 2 - 1.25 ** 2);
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    b.box(0.2, 0.62, 0.72, '#69727e', { p: [x * 0.985, 1.65, z * 0.985], r: [0, -a, 0] });
    b.box(0.08, 0.46, 0.56, WINDOW, { p: [x * 1.03, 1.65, z * 1.03], r: [0, -a, 0], layer: 'lamps' });
    b.box(0.1, 0.5, 0.05, '#69727e', { p: [x * 1.035, 1.65, z * 1.035], r: [0, -a, 0] });
  }

  // Шлюз и переход в оранжерею
  b.box(1.7, 1.9, 1.7, '#ddd6ca', { p: [3.15, 1.25, 0] })
    .box(1.8, 0.16, 1.8, ORANGE, { p: [3.15, 2.24, 0] })
    .box(0.1, 1.35, 0.95, DARK, { p: [4.02, 1.05, -0.0] })
    .box(0.06, 0.3, 0.34, WINDOW, { p: [4.09, 1.4, 0], layer: 'lamps' })
    .box(0.08, 0.1, 0.32, '#5ef2a0', { p: [4.06, 1.9, 0], layer: 'glow' });

  // Боковой модуль-лаборатория
  b.cylinder(1.35, 1.35, 3.4, '#e4ded3', { segments: 10, p: [-0.6, 1.55, -3.8], r: [Math.PI / 2, 0, 0] })
    .dome(1.35, '#d8d1c5', { segments: 10, rings: 3, p: [-0.6, 1.55, -5.5], r: [-Math.PI / 2, 0, 0], s: [1, 0.55, 1] })
    .cylinder(1.4, 1.4, 0.2, ORANGE, { segments: 10, p: [-0.6, 1.55, -4.0], r: [Math.PI / 2, 0, 0] })
    .box(0.3, 1.0, 0.3, DARK, { p: [0.2, 0.4, -4.9] })
    .box(0.3, 1.0, 0.3, DARK, { p: [-1.4, 0.4, -4.9] });
  for (const z of [-3.3, -4.65]) {
    b.box(0.08, 0.5, 0.5, WINDOW, { p: [0.74, 1.7, z], layer: 'lamps' });
  }

  b.cylinder(0.92, 0.92, 2.5, '#cfd6dd', { segments: 8, p: [5.2, 1.05, 0], r: [0, 0, Math.PI / 2] })
    .cylinder(1.0, 1.0, 0.18, METAL, { segments: 8, p: [4.45, 1.05, 0], r: [0, 0, Math.PI / 2] })
    .cylinder(1.0, 1.0, 0.18, METAL, { segments: 8, p: [6.2, 1.05, 0], r: [0, 0, Math.PI / 2] });
  return b;
}

/** Солнечная панель: стойка и поворотная «голова». */
export function createSolarPanel() {
  const root = new THREE.Group();
  root.add(
    new ModelBuilder({ seed: 41 })
      .cylinder(0.32, 0.38, 0.12, DARK, { p: [0, 0.06, 0] })
      .cylinder(0.07, 0.09, 0.9, METAL, { p: [0, 0.5, 0] })
      .toObject(),
  );
  const builder = new ModelBuilder({ seed: 42, jitter: 0.12 }).box(2.1, 0.07, 1.34, '#d9dde3', { p: [0, 0, 0], jitter: 0 });
  for (let i = 0; i < 4; i += 1) {
    for (const z of [-0.315, 0.315]) {
      builder.box(0.47, 0.035, 0.59, '#1f4186', { p: [-0.753 + i * 0.502, 0.045, z], layer: 'glossy' });
    }
  }
  const head = builder.toObject();
  head.position.y = 0.98;
  head.rotation.x = 0.5;
  root.add(head);
  return { root, head };
}

/** Буровая установка: вышка неподвижна, бур вращается. */
export function createDrill() {
  const root = new THREE.Group();
  const frame = new ModelBuilder({ seed: 51 })
    .cylinder(1.05, 1.25, 0.24, '#6d7580', { segments: 6, p: [0, 0.12, 0] })
    .box(0.62, 0.34, 0.62, ORANGE, { p: [0, 2.72, 0] })
    .box(0.4, 0.16, 0.4, DARK, { p: [0, 2.98, 0] })
    .ico(0.09, '#6ef2ff', { p: [0, 3.14, 0], layer: 'glow' })
    .cylinder(0.34, 0.4, 0.22, DARK, { p: [0, 0.34, 0] });
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + 0.5;
    frame.beam([Math.cos(a) * 0.95, 0.2, Math.sin(a) * 0.95], [Math.cos(a) * 0.2, 2.65, Math.sin(a) * 0.2], 0.065, '#e8a93c');
    const b = a + TAU / 3;
    frame.beam([Math.cos(a) * 0.62, 1.2, Math.sin(a) * 0.62], [Math.cos(b) * 0.62, 1.2, Math.sin(b) * 0.62], 0.035, '#c98f2f');
  }
  root.add(frame.toObject());

  const shaftBuilder = new ModelBuilder({ seed: 52 })
    .cylinder(0.09, 0.09, 2.1, METAL, { segments: 6, p: [0, 1.55, 0] })
    .cone(0.22, 0.42, '#c3ccd6', { segments: 6, p: [0, 0.36, 0], r: [Math.PI, 0, 0], layer: 'glossy' });
  for (let i = 0; i < 6; i += 1) {
    const a = i * 1.1;
    shaftBuilder.box(0.34, 0.05, 0.11, DARK, { p: [Math.cos(a) * 0.12, 0.7 + i * 0.26, Math.sin(a) * 0.12], r: [0, -a, 0.2] });
  }
  const shaft = shaftBuilder.toObject();
  root.add(shaft);
  return { root, shaft };
}

export function createTank() {
  const b = new ModelBuilder({ seed: 61, jitter: 0.035 })
    .cylinder(0.72, 0.72, 1.45, '#e8edf2', { segments: 10, p: [0, 1.02, 0] })
    .dome(0.72, '#dfe5ec', { segments: 10, rings: 3, p: [0, 1.74, 0], s: [1, 0.55, 1] })
    .cylinder(0.745, 0.745, 0.2, '#3fb6ff', { segments: 10, open: true, p: [0, 1.5, 0] })
    .cylinder(0.745, 0.745, 0.08, '#3fb6ff', { segments: 10, open: true, p: [0, 0.55, 0] })
    .cylinder(0.14, 0.14, 0.18, METAL, { p: [0, 2.16, 0] });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    b.box(0.13, 0.42, 0.13, DARK, { p: [x * 0.44, 0.2, z * 0.44] });
  }
  return b;
}

export function createBattery() {
  const b = new ModelBuilder({ seed: 71 })
    .box(0.95, 0.14, 0.82, '#6d7580', { p: [0, 0.07, 0] })
    .box(0.82, 1.0, 0.64, '#3c4655', { p: [0, 0.64, 0] })
    .box(0.88, 0.14, 0.7, ORANGE, { p: [0, 1.2, 0] })
    .cylinder(0.08, 0.08, 0.14, METAL, { p: [-0.2, 1.33, 0] })
    .cylinder(0.08, 0.08, 0.14, METAL, { p: [0.2, 1.33, 0] });
  for (let i = 0; i < 3; i += 1) {
    b.box(0.5, 0.11, 0.04, '#6dff9c', { p: [0, 0.4 + i * 0.22, 0.33], layer: 'glow' });
  }
  return b;
}

/** Площадка для ракеты с башней обслуживания. */
export function createLaunchPad() {
  const b = new ModelBuilder({ seed: 81 })
    .cylinder(3.1, 3.4, 0.3, '#77797f', { segments: 8, p: [0, 0.15, 0] })
    .cylinder(2.3, 2.3, 0.06, '#ffc94a', { segments: 16, p: [0, 0.31, 0] })
    .cylinder(2.05, 2.05, 0.08, '#575c65', { segments: 16, p: [0, 0.32, 0] });
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * TAU;
    b.cylinder(0.11, 0.13, 0.22, DARK, { p: [Math.cos(a) * 2.75, 0.4, Math.sin(a) * 2.75] });
    b.ico(0.09, i % 2 ? '#5ef2c0' : '#ffb347', { p: [Math.cos(a) * 2.75, 0.58, Math.sin(a) * 2.75], layer: 'glow' });
  }
  // Башня
  const legs = [[-2.35, -0.3], [-1.85, -0.3], [-2.35, 0.3], [-1.85, 0.3]];
  for (const [x, z] of legs) b.beam([x, 0.3, z], [x, 4.6, z], 0.05, '#d8673a');
  for (let level = 0; level < 5; level += 1) {
    const y = 0.5 + level * 0.9;
    b.beam([-2.35, y, 0.3], [-1.85, y + 0.9, 0.3], 0.028, '#b9552f');
    b.beam([-1.85, y, -0.3], [-2.35, y + 0.9, -0.3], 0.028, '#b9552f');
    b.box(0.62, 0.06, 0.72, '#c3c9d1', { p: [-2.1, y + 0.9, 0] });
  }
  b.box(1.1, 0.14, 0.3, '#d8673a', { p: [-1.45, 3.7, 0] })
    .ico(0.1, '#ff5a5a', { p: [-2.1, 5.15, 0], layer: 'glow' });
  return b;
}

export function createRocket() {
  const b = new ModelBuilder({ seed: 82, jitter: 0.035 })
    .cylinder(0.72, 0.84, 2.8, '#f2eee7', { segments: 12, p: [0, 2.35, 0] })
    .cone(0.72, 1.35, '#ff7a35', { segments: 12, p: [0, 4.42, 0] })
    .cylinder(0.73, 0.74, 0.18, '#ff7a35', { segments: 12, open: true, p: [0, 3.5, 0] })
    .cylinder(0.83, 0.845, 0.22, '#48525f', { segments: 12, open: true, p: [0, 1.25, 0] })
    .cylinder(0.42, 0.62, 0.45, '#515862', { segments: 10, p: [0, 0.74, 0], layer: 'glossy' })
    .cylinder(0.03, 0.03, 0.5, METAL, { segments: 4, p: [0, 5.3, 0] });
  const windowAngle = Math.PI / 4.2;
  for (const [y, size] of [[2.95, 0.24], [2.25, 0.16]]) {
    const x = Math.sin(windowAngle) * 0.77;
    const z = Math.cos(windowAngle) * 0.77;
    b.torus(size + 0.02, 0.045, METAL, { p: [x, y, z], r: [0, windowAngle, 0] });
    b.cylinder(size, size, 0.07, '#7fe0ff', { segments: 12, p: [x * 0.99, y, z * 0.99], r: [Math.PI / 2, windowAngle, 0], layer: 'lamps' });
  }
  const fin = new THREE.Shape();
  fin.moveTo(0, 0);
  fin.lineTo(0.72, -0.4);
  fin.lineTo(0.72, 0.12);
  fin.lineTo(0, 1.15);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU;
    const geometry = new THREE.ExtrudeGeometry(fin, { depth: 0.11, bevelEnabled: false });
    geometry.translate(0.76, 0, -0.055);
    b.add(geometry, '#ff7a35', { p: [0, 0.95, 0], r: [0, a, 0] });
  }
  return b;
}

export function createRover() {
  const root = new THREE.Group();
  root.add(
    new ModelBuilder({ seed: 91 })
      .box(1.7, 0.42, 1.0, WHITE, { p: [0, 0.72, 0] })
      .box(1.5, 0.14, 0.86, ORANGE, { p: [0, 0.48, 0] })
      .box(0.95, 0.07, 0.9, '#1f4186', { p: [-0.28, 1.0, 0], layer: 'glossy' })
      .cylinder(0.045, 0.045, 0.66, METAL, { p: [0.55, 1.25, 0.15] })
      .box(0.26, 0.2, 0.44, WHITE, { p: [0.58, 1.66, 0.15] })
      .box(0.03, 0.09, 0.09, '#7ff3ff', { p: [0.72, 1.67, 0.04], layer: 'glow' })
      .box(0.03, 0.09, 0.09, '#7ff3ff', { p: [0.72, 1.67, 0.26], layer: 'glow' })
      .box(0.05, 0.1, 0.2, '#fff2b0', { p: [0.87, 0.76, -0.3], layer: 'lamps' })
      .box(0.05, 0.1, 0.2, '#fff2b0', { p: [0.87, 0.76, 0.3], layer: 'lamps' })
      .beam([-0.7, 0.95, -0.3], [-0.85, 1.55, -0.4], 0.015, DARK)
      .ico(0.05, '#ff5a5a', { p: [-0.85, 1.57, -0.4], layer: 'glow' })
      .toObject(),
  );
  const wheelGeometry = new ModelBuilder({ seed: 92 })
    .cylinder(0.3, 0.3, 0.22, '#3a3e46', { segments: 9, r: [Math.PI / 2, 0, 0] })
    .cylinder(0.13, 0.13, 0.25, METAL, { segments: 6, r: [Math.PI / 2, 0, 0] })
    .box(0.42, 0.06, 0.26, '#565c66')
    .build();
  const wheels = [];
  for (const x of [-0.62, 0.05, 0.68]) {
    for (const z of [-0.64, 0.64]) {
      const wheel = new THREE.Mesh(wheelGeometry.solid, MATERIALS.solid);
      wheel.castShadow = true;
      wheel.position.set(x, 0.3, z);
      root.add(wheel);
      wheels.push(wheel);
    }
  }
  return { root, wheels };
}

export function createDronePad() {
  const b = new ModelBuilder({ seed: 93 })
    .cylinder(1.55, 1.7, 0.2, '#6d7580', { segments: 8, p: [0, 0.1, 0] })
    .cylinder(1.2, 1.2, 0.04, '#ffc94a', { segments: 14, p: [0, 0.21, 0] })
    .cylinder(1.02, 1.02, 0.06, '#505761', { segments: 14, p: [0, 0.22, 0] })
    .box(0.12, 0.02, 0.8, '#e8edf2', { p: [-0.28, 0.265, 0] })
    .box(0.12, 0.02, 0.8, '#e8edf2', { p: [0.28, 0.265, 0] })
    .box(0.5, 0.02, 0.12, '#e8edf2', { p: [0, 0.265, 0] });
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + TAU / 8;
    b.ico(0.09, '#5ef2c0', { p: [Math.cos(a) * 1.42, 0.26, Math.sin(a) * 1.42], layer: 'glow' });
  }
  return b;
}

export function createSatelliteDish() {
  const root = new THREE.Group();
  root.add(
    new ModelBuilder({ seed: 94 })
      .cylinder(0.55, 0.75, 0.3, DARK, { p: [0, 0.15, 0] })
      .cylinder(0.16, 0.22, 1.6, METAL, { p: [0, 1.0, 0] })
      .toObject(),
  );
  const head = new THREE.Group();
  head.position.y = 1.9;
  const profile = [[0.02, 0], [0.7, 0.13], [1.35, 0.5], [1.3, 0.56], [0.66, 0.24], [0.02, 0.12]].map(
    ([x, y]) => new THREE.Vector2(x, y),
  );
  const bowl = new ModelBuilder({ seed: 95 })
    .add(new THREE.LatheGeometry(profile, 12), WHITE)
    .beam([0, 0.1, 0], [0, 1.0, 0], 0.03, METAL)
    .box(0.18, 0.16, 0.18, ORANGE, { p: [0, 1.05, 0] })
    .toObject();
  bowl.rotation.x = 0.85;
  head.add(bowl);
  root.add(head);
  return { root, head };
}

/** Ящики, бочки и верстак внутри купола. */
export function createFarmProps() {
  const b = new ModelBuilder({ seed: 96, jitter: 0.07 });
  const crate = (x, z, size, angle, y = 0) => {
    b.box(size, size * 0.8, size, '#c98b4a', { p: [x, y + size * 0.4, z], r: [0, angle, 0] });
    b.box(size * 1.04, size * 0.1, size * 1.04, '#9c6633', { p: [x, y + size * 0.7, z], r: [0, angle, 0] });
    b.box(size * 1.04, size * 0.1, size * 1.04, '#9c6633', { p: [x, y + size * 0.1, z], r: [0, angle, 0] });
  };
  crate(-6.45, -1.6, 0.75, 0.3);
  crate(-6.2, -2.45, 0.6, -0.4);
  crate(-6.45, -1.6, 0.5, 0.9, 0.6);
  for (const [x, z, c] of [[6.3, -2.2, '#3fb6ff'], [6.55, -1.45, '#ff8a3d'], [5.95, -1.55, '#e8edf2']]) {
    b.cylinder(0.33, 0.33, 0.85, c, { segments: 9, p: [x, 0.43, z] });
    b.cylinder(0.35, 0.35, 0.07, DARK, { segments: 9, p: [x, 0.3, z] });
    b.cylinder(0.35, 0.35, 0.07, DARK, { segments: 9, p: [x, 0.62, z] });
  }
  // Верстак с рассадой
  b.box(2.2, 0.1, 0.75, '#b8c0c9', { p: [1.9, 0.72, -6.45] })
    .box(0.1, 0.68, 0.6, DARK, { p: [0.95, 0.34, -6.45] })
    .box(0.1, 0.68, 0.6, DARK, { p: [2.85, 0.34, -6.45] });
  for (let i = 0; i < 5; i += 1) {
    const x = 1.1 + i * 0.4;
    b.cylinder(0.13, 0.09, 0.2, '#c4633f', { p: [x, 0.87, -6.45] });
    b.ico(0.13, i % 2 ? '#62c24a' : '#8ddb55', { p: [x, 1.06, -6.45], r: [i, i, 0] });
  }
  // Ёмкости с удобрением
  crate(6.35, 2.1, 0.7, 0.2);
  crate(6.1, 2.95, 0.55, 0.7);
  return b;
}
