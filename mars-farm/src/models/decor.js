import * as THREE from 'three';
import { C } from './palette.js';
import { Kit } from './kit.js';

/**
 * Модели декора. Каждый предмет — небольшой low-poly набор из фирменных цветов.
 * Новый декор: добавьте запись в config/decor.js и функцию с тем же id сюда.
 */
const DECOR_MODELS = {
  stoneCircle(k) {
    // Семь красных камней по кругу, между ними — низкие фонари, которые светятся ночью.
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = Math.sin(a) * 0.6;
      const z = Math.cos(a) * 0.6;
      k.ico(0.2, 1, C.rock[i % C.rock.length], { x, z, y: 0.1, sy: 0.7, top: '#d9785a', vary: 0.04 });
      const b = a + Math.PI / n;
      const lx = Math.sin(b) * 0.6;
      const lz = Math.cos(b) * 0.6;
      k.cyl(0.03, 0.04, 0.22, 5, C.steel, { x: lx, z: lz, y: 0 });
      k.ico(0.07, 0, C.lamp, { x: lx, z: lz, y: 0.26, glow: 0.6, night: 0.8 });
    }
  },
  gnomes(k) {
    for (const x of [-0.35, 0.35]) {
      k.cyl(0.14, 0.18, 0.4, 6, C.teal, { x, y: 0 });
      k.ico(0.16, 1, C.white, { x, y: 0.5 });
      k.cone(0.12, 0.3, 6, C.orange, { x, y: 0.6 });
    }
  },
  cacti(k) {
    for (const [x, z, h] of [[-0.3, 0, 0.9], [0.2, 0.2, 0.6], [0.1, -0.3, 0.45]]) {
      k.cyl(0.13, 0.14, h, 6, '#4fa86a', { x, z, y: 0 });
      k.cap(0.13, 6, 2, '#4fa86a', { x, z, y: h });
    }
  },
  plaques(k) {
    for (const x of [-0.5, 0, 0.5]) {
      k.cyl(0.03, 0.03, 0.6, 4, C.dark, { x, y: 0 });
      k.box(0.36, 0.22, 0.05, C.cream, { x, y: 0.5 });
    }
  },
  pool(k) {
    k.cyl(0.8, 0.8, 0.12, 10, C.sand, { y: 0 });
    k.cyl(0.66, 0.66, 0.1, 10, C.teal, { y: 0.02 });
  },
  archway(k) {
    k.box(0.14, 1.8, 0.14, C.white, { x: -0.9, y: 0 });
    k.box(0.14, 1.8, 0.14, C.white, { x: 0.9, y: 0 });
    k.box(2.0, 0.2, 0.16, '#ff8b3d', { y: 1.8 });
    for (let i = 0; i < 6; i++) k.ico(0.12, 0, i % 2 ? '#ff6f91' : '#ffd166', { x: -0.8 + i * 0.32, y: 1.95 });
  },
  stonePath(k) {
    for (let i = 0; i < 5; i++) k.cyl(0.36, 0.4, 0.08, 7, C.sand, { x: -0.8 + i * 0.4, z: (i % 2) * 0.15, y: 0 });
    for (const x of [-0.8, 0, 0.8]) k.cyl(0.05, 0.05, 0.5, 5, C.dark, { x, z: 0.5, y: 0 });
    for (const x of [-0.8, 0, 0.8]) k.ico(0.1, 0, '#fff3c4', { x, y: 0.52, z: 0.5, night: 1, glow: 0.9 });
  },
  windmill(k) {
    k.cyl(0.12, 0.2, 1.4, 6, C.white, { y: 0 });
    k.cap(0.2, 6, 2, C.orange, { y: 1.4 });
    for (let i = 0; i < 4; i++) {
      k.at({ rz: (i * Math.PI) / 2 + 0.3, y: 1.5, z: 0.1 }, () => k.box(0.1, 0.9, 0.03, C.white, { y: 0.45 }));
    }
  },
  flags(k) {
    for (const x of [-0.6, 0.6]) {
      k.cyl(0.03, 0.03, 1.8, 4, C.dark, { x, y: 0 });
      k.box(0.6, 0.36, 0.02, x < 0 ? '#ff8b3d' : '#35bdae', { x: x + 0.3, y: 1.4 });
    }
  },
  rocketModel(k) {
    k.box(0.9, 0.12, 0.9, C.dark, { y: 0 });
    k.cyl(0.14, 0.18, 1.5, 8, C.white, { y: 0.12 });
    k.cone(0.14, 0.45, 8, C.orange, { y: 1.62 });
    k.cyl(0.04, 0.04, 0.2, 5, C.dark, { y: 0.12, rx: 0 });
  },
  greenhouseView(k) {
    k.box(1.6, 0.15, 1.6, C.cream, { y: 0 });
    k.box(1.5, 1.0, 1.5, '#bfe9e0', { y: 0.15 });
    k.cap(1.0, 4, 2, C.teal, { y: 1.15, ry: Math.PI / 4 });
    for (let i = 0; i < 3; i++) k.ico(0.14, 0, '#5fb14a', { x: -0.5 + i * 0.5, y: 0.22, z: 0.4 });
  },
  aquarium(k) {
    k.box(1.3, 0.2, 1.3, C.cream, { y: 0 });
    k.box(1.1, 0.9, 1.1, '#bfe9e0', { y: 0.2 });
    k.box(1.0, 0.7, 1.0, '#1d7f80', { y: 0.3 });
    for (const [x, z, h] of [[-0.3, -0.2, 0.5], [0.1, 0.25, 0.7], [0.3, -0.3, 0.4], [-0.1, 0.1, 0.6]]) {
      k.cyl(0.04, 0.05, h, 5, '#1f8f8a', { x, z, y: 0.3 });
    }
    for (const [x, z] of [[0.2, 0.0], [-0.25, 0.3], [0.05, -0.15]]) k.ico(0.035, 0, '#e8fff8', { x, z, y: 0.9 });
    k.box(1.14, 0.04, 0.04, C.steel, { y: 1.1, z: 0.55 });
    k.box(1.14, 0.04, 0.04, C.steel, { y: 1.1, z: -0.55 });
  },
  telescope(k) {
    k.cyl(0.4, 0.5, 0.4, 8, C.cream, { y: 0 });
    k.cyl(0.08, 0.08, 1.4, 6, C.white, { y: 0.6, rx: -0.9, z: 0.1 });
    k.cyl(0.14, 0.14, 0.2, 6, C.dark, { y: 1.1, rx: -0.9, z: 0.5 });
    k.box(0.1, 0.9, 0.1, C.steel, { y: 0.4, rx: 0.2 });
  },
  glassGarden(k) {
    k.box(1.8, 0.12, 1.8, C.cream, { y: 0 });
    k.cap(1.0, 8, 4, '#bfe9e0', { y: 0.12, sy: 0.9 });
    for (let i = 0; i < 4; i++) k.ico(0.16, 0, '#5fb14a', { x: -0.5 + (i % 2) * 1.0, z: -0.5 + Math.floor(i / 2) * 1.0, y: 0.25 });
  },
};

/** Группа с моделью декора по id из config/decor.js. */
export function createDecorModel(id) {
  const group = new THREE.Group();
  const k = new Kit(id.length + 7);
  DECOR_MODELS[id](k);
  group.add(k.mesh());
  return group;
}
