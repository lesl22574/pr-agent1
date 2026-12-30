import * as THREE from 'three';
import { MAP } from '../config/map.js';
import { C } from './palette.js';
import { Kit } from './kit.js';

/** Жилой модуль: дом фермера. */
export function createHabitat() {
  const k = new Kit(61);
  k.cyl(3.05, 3.3, 0.55, 12, C.sand, { y: -0.25, vary: 0.03 });
  k.lathe([[2.4, 0.2], [2.62, 0.5], [2.62, 1.75], [2.3, 2.3], [1.35, 2.85], [0, 3.02]], 12, C.white, { vary: 0.035 });
  k.cyl(2.665, 2.665, 0.2, 12, C.orange, { y: 1.62 });
  k.cyl(2.665, 2.665, 0.07, 12, C.teal, { y: 0.62 });

  const windowAt = (angle, y, r, dist) =>
    k.at({ ry: angle }, () =>
      k.at({ y, z: dist, rx: Math.PI / 2 }, () => {
        k.cyl(r + 0.1, r + 0.12, 0.12, 9, C.cream);
        k.cyl(r, r, 0.15, 9, '#ffcf8a', { night: 2.1, gloss: 0.7, vary: 0.02 });
        k.box(0.05, 0.17, r * 2, C.cream);
      }));
  for (const a of [0.85, 1.55, -0.85, -1.6, 2.6]) windowAt(a, 1.12, 0.33, 2.52);

  // Дверь
  k.at({ z: 2.42 }, () => {
    k.bevel(1.5, 2.02, 0.62, 0.1, C.cream, { y: 0.24 });
    k.bevel(1.02, 1.62, 0.14, 0.05, C.orange, { y: 0.3, z: 0.29 });
    k.box(0.5, 0.36, 0.04, '#ffcf8a', { y: 1.3, z: 0.37, night: 2, gloss: 0.7 });
    k.box(0.08, 0.22, 0.05, C.white, { x: 0.34, y: 0.88, z: 0.37 });
    k.box(1.7, 0.1, 0.9, C.orange, { y: 2.24, z: 0.12, rx: 0.12 });
    k.ico(0.1, 1, C.lamp, { y: 2.12, z: 0.42, glow: 0.3, night: 2.6 });
    k.box(1.5, 0.2, 0.6, C.sand, { y: 0.05, z: 0.75 });
    k.box(1.7, 0.32, 0.6, C.sand, { y: -0.2, z: 1.2 });
  });

  // Боковой отсек
  k.at({ x: -2.5, z: -0.9, ry: -0.35, y: 0.95 }, () => {
    k.cyl(0.98, 0.98, 2.2, 10, C.white, { rz: Math.PI / 2, vary: 0.035 });
    k.cyl(1.01, 1.01, 0.18, 10, C.teal, { rz: Math.PI / 2, x: -0.35 });
    k.ico(0.98, 1, C.cream, { x: -2.2, sx: 0.45, vary: 0.03 });
    k.at({ x: -1.2, z: 0.92, rx: Math.PI / 2 }, () => {
      k.cyl(0.36, 0.38, 0.12, 8, C.cream);
      k.cyl(0.27, 0.27, 0.15, 8, '#ffcf8a', { night: 2.1, gloss: 0.7 });
    });
    for (const x of [-0.6, -1.9]) k.box(0.18, 0.9, 1.5, C.grey, { x, y: -0.95 });
  });

  // Крыша
  k.cyl(0.62, 0.72, 0.34, 9, C.cream, { y: 2.85 });
  k.cap(0.6, 9, 2, C.ice, { y: 3.18, sy: 0.6, gloss: 0.9, night: 0.9 });
  k.cyl(0.035, 0.05, 1.5, 5, C.white, { x: -1.25, z: -0.6, y: 2.5 });
  k.box(0.5, 0.04, 0.04, C.white, { x: -1.25, z: -0.6, y: 3.6 });
  k.box(0.34, 0.04, 0.04, C.white, { x: -1.25, z: -0.6, y: 3.8 });
  k.ico(0.075, 1, C.red, { x: -1.25, z: -0.6, y: 4.04, glow: 1.6 });
  k.at({ x: 1.1, z: -1, y: 2.5, rx: -0.3, rz: -0.35 }, () => {
    k.box(1.3, 0.06, 0.9, C.white);
    for (const x of [-0.4, 0, 0.4]) for (const z of [-0.2, 0.2]) k.box(0.36, 0.03, 0.36, '#24408c', { x, z, y: 0.05, gloss: 0.9, vary: 0.2 });
  });

  // Ящики с урожаем и бочка у входа
  k.at({ x: 2.35, z: 2.35, ry: 0.5 }, () => {
    k.bevel(0.72, 0.56, 0.72, 0.05, C.teal);
    k.box(0.74, 0.08, 0.2, C.white, { y: 0.24 });
    k.bevel(0.6, 0.48, 0.6, 0.05, C.orange, { x: 0.8, z: 0.05, ry: 0.3 });
    k.bevel(0.54, 0.44, 0.54, 0.05, C.yellow, { x: 0.1, y: 0.56, ry: 0.5 });
  });
  k.at({ x: -1.6, z: 2.75 }, () => {
    k.cyl(0.26, 0.2, 0.36, 7, C.rust, { top: C.orange });
    k.around(9, () => k.leaf(k.rng.range(0.5, 0.8), 0.2, C.leafDark, { y: 0.3, rx: k.rng.range(0.2, 0.8), bend: 0.4, top: C.leafLight, vary: 0.12 }));
  });
  const mesh = k.mesh();
  const group = new THREE.Group();
  group.add(mesh, flag());
  return group;
}

function flag() {
  const k = new Kit(62);
  k.at({ x: 3.4, z: 0.6 }, () => {
    k.cyl(0.03, 0.05, 3.1, 5, C.white);
    k.ico(0.07, 0, C.yellow, { y: 3.14 });
    k.hull([[0.03, 3, 0.01], [0.03, 2.3, 0.01], [1.05, 2.9, 0], [1.05, 2.34, 0], [0.03, 3, -0.01], [0.03, 2.3, -0.01]], C.orange);
    k.ico(0.17, 1, C.white, { x: 0.52, y: 2.64, sz: 0.14 });
    k.ico(0.1, 1, C.leaf, { x: 0.55, y: 2.67, z: 0.01, sz: 0.24 });
  });
  return k.mesh();
}

/** Посадочная площадка. */
export function createLaunchPad() {
  const { radius: r } = MAP.launchPad;
  const k = new Kit(71);
  k.cyl(r, r + 0.3, 0.55, 12, '#6d6672', { y: -0.25, vary: 0.03 });
  k.cyl(r - 0.22, r - 0.22, 0.03, 12, '#5a5460', { y: 0.3, vary: 0.03 });
  k.ring(r * 0.72, r * 0.79, 0.02, 12, C.white, { y: 0.33 });
  k.ring(r * 0.3, r * 0.35, 0.02, 12, C.orange, { y: 0.33 });
  k.around(4, () => k.box(0.16, 0.02, r * 0.24, C.white, { z: r * 0.5, y: 0.33 }), Math.PI / 4);
  k.around(12, (i) => {
    k.box(0.2, 0.14, 0.2, C.dark, { z: r - 0.1, y: 0.3 });
    k.box(0.13, 0.08, 0.13, i % 2 ? C.lamp : C.orange, { z: r - 0.1, y: 0.42, glow: 0.3, night: 2.2 });
  }, Math.PI / 12);

  // Башня обслуживания и топливные баки
  k.at({ x: r * 0.74, z: -r * 0.62, y: 0.3, ry: 0.7 }, () => {
    for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) k.beam([x, 0, z], [x, 4.1, z], 0.05, C.white);
    for (let i = 0; i < 5; i++) {
      const y = 0.55 + i * 0.8;
      for (let side = 0; side < 4; side++) {
        k.at({ ry: (side * Math.PI) / 2, y }, () => {
          k.beam([-0.3, 0, 0.3], [0.3, 0, 0.3], 0.03, C.orange);
          if (i < 4) k.beam([-0.3, 0, 0.3], [0.3, 0.8, 0.3], 0.02, C.grey);
        });
      }
    }
    k.bevel(0.85, 0.14, 0.85, 0.03, C.cream, { y: 4.1 });
    k.ico(0.09, 1, C.red, { y: 4.34, glow: 1.2, night: 1 });
  });
  k.at({ x: -r * 0.55, z: -r * 0.86 }, () => {
    for (const x of [0, 0.95]) {
      k.cyl(0.4, 0.4, 1.3, 9, C.white, { x });
      k.cap(0.4, 9, 2, C.white, { x, y: 1.3, sy: 0.6 });
      k.cyl(0.415, 0.415, 0.16, 9, C.teal, { x, y: 0.8 });
    }
    k.beam([0, 0.3, 0.3], [1.2, 0.36, 1.2], 0.05, C.steel);
  });
  return k.mesh();
}

/** Фонарь: опора и светящаяся голова. */
export function lampGeometry() {
  const k = new Kit(81);
  k.cyl(0.16, 0.2, 0.12, 7, C.steel);
  k.cyl(0.035, 0.05, 1.75, 6, C.white, { y: 0.1 });
  k.cyl(0.17, 0.1, 0.07, 7, C.orange, { y: 1.83 });
  k.cyl(0.13, 0.15, 0.24, 7, C.lamp, { y: 1.9, glow: 0.2, night: 3 });
  k.cone(0.22, 0.15, 7, C.orange, { y: 2.14 });
  return k.geometry();
}

/** Камни дорожки, три варианта. */
export function paverGeometries() {
  return [1, 2, 3].map((seed) => {
    const k = new Kit(90 + seed);
    const points = [];
    const corners = 5 + (seed % 2);
    for (let i = 0; i < corners; i++) {
      const a = (i / corners) * Math.PI * 2;
      const r = k.rng.range(0.4, 0.52);
      points.push([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 0.86, 0.1, Math.sin(a) * r * 0.86]);
    }
    k.hull(points, '#ffffff', { vary: 0.03 });
    return k.geometry();
  });
}

/** Разметка свободной площадки: колышки с лентой и парящий плюс. */
export function createPlotMarker(kind) {
  const half = kind === 'dome' ? 4.6 : 1.5;
  const group = new THREE.Group();
  const k = new Kit(95);
  if (kind === 'dome') {
    const n = 10;
    const at = (i) => {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      return [Math.sin(a) * half, Math.cos(a) * half];
    };
    for (let i = 0; i < n; i++) {
      const [x, z] = at(i);
      const [x2, z2] = at(i + 1);
      stake(k, x, z);
      k.beam([x, 0.42, z], [x2, 0.42, z2], 0.016, C.yellow, { sides: 3 });
    }
  } else {
    const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
    corners.forEach(([x, z], i) => {
      const [x2, z2] = corners[(i + 1) % 4];
      stake(k, x, z);
      k.beam([x, 0.42, z], [x2, 0.42, z2], 0.016, C.yellow, { sides: 3 });
    });
  }
  group.add(k.mesh());

  const plus = new Kit(96);
  const size = kind === 'dome' ? 1.05 : 0.72;
  const thick = size * 0.3;
  plus.bevel(size, thick, thick, thick * 0.2, C.white, { y: -thick / 2, glow: 0.12, night: 0.4 });
  for (const side of [-1, 1]) {
    plus.bevel(thick, (size - thick) / 2, thick, thick * 0.2, C.white, {
      y: side > 0 ? thick / 2 : -size / 2, glow: 0.12, night: 0.4,
    });
  }
  const sign = plus.mesh();
  sign.position.y = kind === 'dome' ? 1.7 : 1.15;
  group.add(sign);
  return { group, sign };
}

/** Подпись над свободной площадкой: название постройки, которая на ней появится. */
export function createPlotLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff6e6';
  ctx.beginPath();
  ctx.roundRect(4, 8, 248, 48, 16);
  ctx.fill();
  ctx.fillStyle = '#5a3a2a';
  ctx.font = '600 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.6, 0.65, 1);
  sprite.position.y = 1.75;
  return sprite;
}

function stake(k, x, z) {
  k.cyl(0.035, 0.05, 0.55, 5, C.white, { x, z });
  k.ico(0.07, 0, C.orange, { x, z, y: 0.58 });
}
