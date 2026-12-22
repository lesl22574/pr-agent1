import * as THREE from 'three';
import { C } from './palette.js';
import { Kit } from './kit.js';

/**
 * Фермер в скафандре, ростом около 1.4. Части — отдельные группы,
 * чтобы их можно было анимировать кодом (см. actors/Farmer.js).
 */
export function createAstronaut() {
  const group = new THREE.Group();
  /** Всё тело: наклоняется и подпрыгивает целиком. */
  const body = new THREE.Group();
  group.add(body);

  const torso = new Kit(301);
  torso.bevel(0.5, 0.5, 0.36, 0.1, C.white, { y: 0.4, vary: 0.03 });
  torso.bevel(0.46, 0.13, 0.34, 0.04, C.orange, { y: 0.4 });
  torso.box(0.24, 0.17, 0.05, C.cream, { y: 0.6, z: 0.17 });
  torso.box(0.06, 0.05, 0.03, C.red, { x: -0.06, y: 0.68, z: 0.2, glow: 0.6 });
  torso.box(0.06, 0.05, 0.03, C.teal, { x: 0.05, y: 0.68, z: 0.2, glow: 0.6 });
  // Ранец
  torso.bevel(0.42, 0.5, 0.2, 0.06, C.orange, { y: 0.44, z: -0.27 });
  for (const x of [-0.11, 0.11]) torso.cyl(0.075, 0.075, 0.44, 7, C.cream, { x, y: 0.47, z: -0.39 });
  torso.box(0.2, 0.05, 0.05, C.teal, { y: 0.86, z: -0.37, glow: 0.3, night: 1.2 });
  body.add(torso.mesh());

  const head = new THREE.Group();
  head.position.y = 0.92;
  const helmet = new Kit(302);
  helmet.cyl(0.2, 0.23, 0.08, 9, C.orange, { y: -0.04 });
  helmet.ico(0.34, 2, C.white, { y: 0.26, sy: 0.96, vary: 0.025 });
  // Стекло шлема: тёплый медовый блеск
  helmet.ico(0.3, 2, '#e8973c', { y: 0.26, z: 0.1, sx: 0.94, sy: 0.76, top: '#ffd27d', vary: 0.04, gloss: 1, night: 0.12 });
  for (const x of [-0.33, 0.33]) helmet.cyl(0.085, 0.1, 0.07, 7, C.orange, { x: x + 0.035, y: 0.25, rz: Math.PI / 2 });
  helmet.cyl(0.012, 0.016, 0.26, 4, C.steel, { x: 0.33, y: 0.32 });
  helmet.ico(0.035, 0, C.teal, { x: 0.33, y: 0.59, glow: 1.4 });
  helmet.box(0.14, 0.055, 0.05, C.lamp, { y: 0.55, z: 0.2, rx: -0.5, glow: 0.3, night: 3 });
  head.add(helmet.mesh());
  body.add(head);

  const limb = (draw, seed, x, y) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const k = new Kit(seed);
    draw(k);
    pivot.add(k.mesh());
    return pivot;
  };
  const arm = (k) => {
    k.bevel(0.16, 0.22, 0.18, 0.045, C.white, { y: -0.2 });
    k.bevel(0.15, 0.2, 0.17, 0.04, C.cream, { y: -0.36 });
    k.bevel(0.17, 0.05, 0.19, 0.015, C.orange, { y: -0.2 });
    k.ico(0.095, 1, C.steel, { y: -0.42 });
  };
  const leg = (k) => {
    k.bevel(0.19, 0.26, 0.21, 0.05, C.white, { y: -0.26 });
    k.bevel(0.21, 0.17, 0.3, 0.05, C.orange, { y: -0.42, z: 0.035 });
  };
  const armL = limb(arm, 303, 0.33, 0.84);
  const armR = limb(arm, 304, -0.33, 0.84);
  const legL = limb(leg, 305, 0.125, 0.42);
  const legR = limb(leg, 306, -0.125, 0.42);
  body.add(armL, armR);
  group.add(legL, legR);

  return { group, body, head, armL, armR, legL, legR };
}
