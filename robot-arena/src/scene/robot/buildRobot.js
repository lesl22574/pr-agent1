import * as THREE from 'three';
import { box, cone, cyl, glowMat, group, hull, ico, mat, part, rbox, torus } from '../geometry.js';

/**
 * Собирает low-poly робота из модулей. Модель смотрит в +Z, ноги стоят на y = 0.
 * Варианты деталей выбираются полем `model` в game/robots.js.
 *
 * `mirrored` переносит основное оружие на другую руку, чтобы у обоих бойцов
 * оно было повёрнуто к камере.
 */
export function buildRobot(robot, { mirrored = false } = {}) {
  const { palette, model } = robot;
  const materials = {
    primary: mat(palette.primary, { metalness: 0.35, roughness: 0.42 }),
    secondary: mat(palette.secondary, { metalness: 0.3, roughness: 0.5 }),
    dark: mat(palette.dark, { metalness: 0.55, roughness: 0.45 }),
    // Основа тёмная: яркость даёт только собственное свечение, без «засветки» от ламп.
    glow: mat('#0b1620', { emissive: palette.glow, emissiveIntensity: 1.45 }),
    flame: glowMat(palette.glow, 2.4, { transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
  const m = materials;

  const root = new THREE.Group();
  const body = group(root, { p: [0, 1.3, 0] });

  // Таз и поясница
  part(body, rbox(0.86, 0.3, 0.52, 0.09), m.dark);
  part(body, box(0.3, 0.14, 0.06), m.glow, { p: [0, 0.0, 0.27] });
  part(body, cyl(0.22, 0.3, 0.3, 8), m.secondary, { p: [0, 0.27, 0] });

  // Торс
  const torso = group(body, { p: [0, 0.76, 0] });
  const chest = hull([
    [-0.74, 0.48, 0.3], [0.74, 0.48, 0.3], [-0.74, 0.48, -0.34], [0.74, 0.48, -0.34],
    [-0.56, 0.16, 0.54], [0.56, 0.16, 0.54],
    [-0.4, -0.44, 0.3], [0.4, -0.44, 0.3], [-0.42, -0.44, -0.3], [0.42, -0.44, -0.3],
    [-0.42, 0.66, 0.2], [0.42, 0.66, 0.2], [-0.42, 0.66, -0.26], [0.42, 0.66, -0.26],
  ]);
  part(torso, chest, m.primary);
  part(torso, rbox(0.62, 0.18, 0.12, 0.04), m.secondary, { p: [0, -0.3, 0.33] });
  for (const x of [-0.45, 0.45]) {
    part(torso, box(0.2, 0.05, 0.04), m.glow, { p: [x, 0.36, 0.45], r: [-0.3, 0, 0] });
  }

  // Ядро на груди
  const coreMount = group(torso, { p: [0, 0.14, 0.56] });
  part(coreMount, torus(0.2, 0.05, 6, 10), m.secondary);
  const core = part(coreMount, ico(0.13), m.glow);

  // Реактивный ранец
  part(torso, rbox(0.8, 0.66, 0.3, 0.08), m.dark, { p: [0, 0.08, -0.46] });
  const flames = [];
  for (const x of [-0.24, 0.24]) {
    part(torso, cyl(0.12, 0.17, 0.36, 8), m.secondary, { p: [x, -0.14, -0.66] });
    part(torso, cyl(0.1, 0.1, 0.05, 8), m.glow, { p: [x, -0.33, -0.66] });
    const flame = group(torso, { p: [x, -0.34, -0.66] });
    part(flame, cone(0.13, 0.75, 6), m.flame, { p: [0, -0.37, 0], r: [Math.PI, 0, 0], shadow: false });
    flame.visible = false;
    flames.push(flame);
  }

  // Шея и голова
  part(torso, cyl(0.14, 0.16, 0.18, 6), m.dark, { p: [0, 0.73, 0] });
  const head = group(torso, { p: [0, 0.98, 0.02] });
  HEADS[model.head](head, m);

  // Руки
  const primarySide = mirrored ? 1 : -1;
  const primaryArm = buildArm(torso, primarySide, model.shoulders, model.rightHand, m);
  const offArm = buildArm(torso, -primarySide, model.shoulders, model.leftHand, m);

  // Ноги
  const legs = [-0.36, 0.36].map((x) => {
    const leg = group(body, { p: [x, -0.06, 0] });
    part(leg, ico(0.17), m.secondary);
    part(leg, cyl(0.18, 0.15, 0.52, 6), m.dark, { p: [0, -0.3, 0] });
    part(leg, ico(0.19), m.secondary, { p: [0, -0.58, 0.03] });
    part(leg, rbox(0.36, 0.56, 0.4, 0.1), m.primary, { p: [x * 0.06, -0.86, 0.03] });
    part(leg, box(0.08, 0.28, 0.04), m.glow, { p: [x * 0.06, -0.86, 0.24] });
    part(leg, rbox(0.48, 0.22, 0.68, 0.08), m.dark, { p: [x * 0.1, -1.13, 0.11] });
    part(leg, rbox(0.5, 0.12, 0.2, 0.04), m.secondary, { p: [x * 0.1, -1.14, 0.38] });
    return leg;
  });

  const hitPoint = group(torso, { p: [0, 0.1, 0.45] });

  return {
    root,
    materials,
    parts: { body, torso, head, core, primaryArm, offArm, legs, flames, hitPoint, primarySide },
  };
}

function buildArm(torso, side, shoulderStyle, handStyle, m) {
  const shoulder = group(torso, { p: [side * 0.92, 0.32, 0] });
  SHOULDERS[shoulderStyle](shoulder, side, m);
  part(shoulder, cyl(0.13, 0.11, 0.46, 6), m.dark, { p: [side * 0.04, -0.34, 0] });
  const elbow = group(shoulder, { p: [side * 0.06, -0.6, 0] });
  part(elbow, ico(0.16), m.secondary);
  part(elbow, rbox(0.34, 0.54, 0.36, 0.09), m.primary, { p: [0, -0.3, 0] });
  part(elbow, box(0.04, 0.3, 0.14), m.glow, { p: [side * 0.18, -0.3, 0] });
  const hand = group(elbow, { p: [0, -0.62, 0] });
  const muzzle = HANDS[handStyle](hand, m);
  return { shoulder, elbow, hand, muzzle, side, style: handStyle };
}

const HEADS = {
  visor(head, m) {
    part(head, rbox(0.64, 0.48, 0.56, 0.12), m.primary);
    part(head, box(0.5, 0.13, 0.06), m.glow, { p: [0, 0.04, 0.27] });
    part(head, rbox(0.38, 0.13, 0.12, 0.04), m.dark, { p: [0, -0.16, 0.25] });
    for (const x of [-0.34, 0.34]) {
      part(head, cyl(0.13, 0.13, 0.08, 8), m.secondary, { p: [x, 0.02, 0], r: [0, 0, Math.PI / 2] });
    }
    part(head, rbox(0.14, 0.08, 0.5, 0.03), m.secondary, { p: [0, 0.27, 0] });
    part(head, cyl(0.018, 0.018, 0.36, 5), m.dark, { p: [0.33, 0.26, -0.04] });
    part(head, ico(0.055), m.glow, { p: [0.33, 0.47, -0.04] });
  },
  horned(head, m) {
    part(head, rbox(0.7, 0.44, 0.58, 0.1), m.primary);
    part(head, rbox(0.74, 0.12, 0.62, 0.04), m.dark, { p: [0, 0.18, 0] });
    for (const x of [-0.16, 0.16]) {
      part(head, box(0.15, 0.08, 0.05), m.glow, { p: [x, 0.02, 0.29], r: [0, 0, x * 1.6] });
    }
    for (const x of [-0.14, 0, 0.14]) part(head, box(0.06, 0.14, 0.04), m.dark, { p: [x, -0.14, 0.29] });
    for (const side of [-1, 1]) {
      part(head, cone(0.1, 0.46, 5), m.secondary, { p: [side * 0.4, 0.3, 0], r: [0, 0, -side * 0.62] });
    }
  },
  dome(head, m) {
    part(head, new THREE.SphereGeometry(0.38, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), m.primary, { p: [0, -0.04, 0] });
    part(head, cyl(0.39, 0.32, 0.2, 9), m.dark, { p: [0, -0.14, 0] });
    part(head, cyl(0.12, 0.12, 0.1, 8), m.glow, { p: [0, 0.07, 0.32], r: [Math.PI / 2, 0, 0] });
    part(head, torus(0.14, 0.035, 5, 8), m.secondary, { p: [0, 0.07, 0.36] });
    part(head, hull([[0, 0.5, -0.1], [0, 0.26, 0.2], [0, 0.2, -0.42], [0.04, 0.24, -0.06], [-0.04, 0.24, -0.06]]), m.secondary);
  },
};

const SHOULDERS = {
  round(shoulder, side, m) {
    part(shoulder, ico(0.38), m.primary, { p: [side * 0.08, 0.05, 0], s: [1, 0.88, 1] });
    part(shoulder, torus(0.3, 0.05, 4, 10), m.secondary, { p: [side * 0.1, 0.0, 0], r: [Math.PI / 2, 0, 0] });
  },
  block(shoulder, side, m) {
    part(shoulder, rbox(0.64, 0.46, 0.68, 0.1), m.primary, { p: [side * 0.12, 0.08, 0] });
    part(shoulder, rbox(0.7, 0.12, 0.72, 0.04), m.secondary, { p: [side * 0.12, 0.34, 0] });
    for (const z of [-0.14, 0.14]) part(shoulder, box(0.05, 0.08, 0.16), m.glow, { p: [side * 0.45, 0.06, z] });
  },
  blade(shoulder, side, m) {
    part(shoulder, rbox(0.44, 0.36, 0.52, 0.12), m.primary, { p: [side * 0.08, 0.04, 0] });
    const fin = hull([
      [0, 0, 0.18], [0, 0, -0.26], [side * 0.14, -0.04, -0.04],
      [side * 0.46, 0.58, -0.3], [side * 0.2, 0.14, 0.14],
    ]);
    part(shoulder, fin, m.secondary, { p: [side * 0.1, 0.18, 0] });
    part(shoulder, box(0.3, 0.04, 0.04), m.glow, { p: [side * 0.12, 0.06, 0.27] });
  },
};

/** Каждая «кисть» возвращает точку, из которой вылетают снаряды. */
const HANDS = {
  cannon(hand, m) {
    part(hand, cyl(0.2, 0.22, 0.16, 8), m.dark, { p: [0, -0.02, 0] });
    part(hand, cyl(0.15, 0.17, 0.42, 8), m.secondary, { p: [0, -0.26, 0] });
    part(hand, torus(0.15, 0.04, 5, 8), m.glow, { p: [0, -0.48, 0], r: [Math.PI / 2, 0, 0] });
    part(hand, cyl(0.08, 0.08, 0.04, 8), m.glow, { p: [0, -0.47, 0] });
    return group(hand, { p: [0, -0.56, 0] });
  },
  fist(hand, m) {
    part(hand, rbox(0.42, 0.36, 0.42, 0.1), m.dark, { p: [0, -0.1, 0] });
    part(hand, rbox(0.46, 0.12, 0.46, 0.04), m.secondary, { p: [0, -0.2, 0] });
    part(hand, ico(0.06), m.glow, { p: [0, -0.05, 0.22] });
    return group(hand, { p: [0, -0.36, 0] });
  },
  hammer(hand, m) {
    part(hand, cyl(0.16, 0.16, 0.14, 8), m.secondary, { p: [0, -0.04, 0] });
    part(hand, rbox(0.66, 0.5, 0.74, 0.12), m.dark, { p: [0, -0.34, 0] });
    for (const z of [-0.4, 0.4]) part(hand, rbox(0.56, 0.4, 0.1, 0.03), m.secondary, { p: [0, -0.34, z] });
    part(hand, box(0.68, 0.08, 0.5), m.glow, { p: [0, -0.34, 0] });
    return group(hand, { p: [0, -0.62, 0] });
  },
  blade(hand, m) {
    part(hand, rbox(0.3, 0.2, 0.34, 0.06), m.dark, { p: [0, -0.04, 0] });
    for (const x of [-0.09, 0.09]) {
      part(hand, cone(0.07, 0.86, 4), m.secondary, { p: [x, -0.56, 0.04], r: [Math.PI, 0, 0], s: [0.6, 1, 1.6] });
      part(hand, box(0.02, 0.6, 0.02), m.glow, { p: [x, -0.46, 0.15] });
    }
    return group(hand, { p: [0, -0.9, 0] });
  },
};
