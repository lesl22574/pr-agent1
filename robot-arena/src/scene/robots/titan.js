/** ТИТАН — широкий штурмовик с пушкой и кулаком. */
import * as THREE from 'three';
import { part, chamferBox, taperedBox, prism, torus, ico } from '../geometry.js';

export function buildTitan(m, weaponSide) {
  const group = new THREE.Group();

  const legs = [-1, 1].map((side) => {
    const leg = new THREE.Group();
    leg.position.x = side * 0.56;
    leg.add(
      part(chamferBox(0.74, 0.3, 1.08, 0.1), m.dark, { pos: [0, 0.15, 0.08] }),
      part(chamferBox(0.52, 0.12, 0.32, 0.04), m.secondary, { pos: [0, 0.3, 0.46] }),
      part(taperedBox(0.68, 0.68, 0.48, 0.5, 0.8), m.primary, { pos: [0, 0.7, 0] }),
      part(chamferBox(0.38, 0.36, 0.18, 0.06), m.secondary, { pos: [0, 1.02, 0.29] }),
      part(prism(0.16, 0.16, 0.42, 6), m.metal, { pos: [0, 1.12, 0], rot: [0, 0, Math.PI / 2] }),
      part(prism(0.21, 0.19, 0.5, 6), m.dark, { pos: [0, 1.38, 0] }),
    );
    group.add(leg);
    return leg;
  });

  const hips = new THREE.Group();
  hips.position.y = 1.66;
  hips.add(
    part(chamferBox(1.46, 0.36, 0.82, 0.1), m.dark),
    part(chamferBox(0.42, 0.46, 0.2, 0.08), m.primary, { pos: [0, -0.1, 0.42] }),
  );

  const torso = new THREE.Group();
  torso.position.y = 1.83;
  const core = part(prism(0.2, 0.2, 0.12, 6), m.glow, { pos: [0, 0.7, 0.66], rot: [Math.PI / 2, 0, 0] });
  torso.add(
    part(taperedBox(1.05, 0.72, 1.98, 1.14, 1.2), m.primary, { pos: [0, 0.6, 0] }),
    part(taperedBox(0.86, 0.14, 1.32, 0.14, 0.6), m.secondary, { pos: [0, 0.78, 0.55] }),
    part(chamferBox(1.28, 0.2, 0.78, 0.06), m.dark, { pos: [0, 1.22, -0.05] }),
    part(chamferBox(1.2, 0.86, 0.36, 0.1), m.dark, { pos: [0, 0.68, -0.66] }),
    core,
    part(torus(0.28, 0.065, 4, 6), m.metal, { pos: [0, 0.7, 0.66] }),
  );
  for (const side of [-1, 1]) {
    torso.add(
      part(prism(0.12, 0.15, 0.8, 6), m.metal, { pos: [side * 0.45, 1.3, -0.76], rot: [-0.35, 0, side * -0.12] }),
      part(prism(0.09, 0.09, 0.06, 6), m.glow, { pos: [side * 0.5, 1.68, -0.9], rot: [-0.35, 0, 0] }),
      part(ico(0.58), m.primary, { pos: [side * 1.26, 1.04, 0], scale: [1.05, 0.82, 1.1] }),
      part(chamferBox(0.52, 0.12, 0.92, 0.04), m.secondary, { pos: [side * 1.3, 1.48, 0], rot: [0, 0, side * -0.2] }),
      part(chamferBox(0.08, 0.08, 0.3, 0.02), m.glow, { pos: [side * 1.73, 1.08, 0.1] }),
    );
  }

  const head = new THREE.Group();
  head.position.set(0, 3.12, 0.16);
  head.add(
    part(chamferBox(0.68, 0.48, 0.62, 0.15), m.secondary),
    part(chamferBox(0.52, 0.12, 0.08, 0.03), m.glow, { pos: [0, 0.02, 0.31] }),
    part(chamferBox(0.12, 0.24, 0.52, 0.05), m.primary, { pos: [0, 0.29, -0.04] }),
    part(chamferBox(0.6, 0.13, 0.3, 0.04), m.dark, { pos: [0, -0.2, 0.2] }),
  );

  const arms = {};
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 1.34, 2.74, 0);
    arm.add(
      part(prism(0.2, 0.2, 0.55, 6), m.dark, { pos: [0, -0.32, 0] }),
      part(ico(0.22), m.metal, { pos: [0, -0.62, 0] }),
    );
    if (side === weaponSide) {
      arm.add(
        part(prism(0.34, 0.4, 0.82, 8), m.primary, { pos: [0, -1.02, 0] }),
        part(prism(0.45, 0.45, 0.17, 8), m.secondary, { pos: [0, -1.3, 0] }),
        part(chamferBox(0.2, 0.52, 0.22, 0.05), m.dark, { pos: [0, -0.96, 0.4] }),
        part(chamferBox(0.07, 0.36, 0.05, 0.01), m.glow, { pos: [0, -0.96, 0.53] }),
        part(prism(0.23, 0.23, 0.48, 8), m.dark, { pos: [0, -1.6, 0] }),
        part(torus(0.2, 0.055, 4, 8), m.glow, { pos: [0, -1.85, 0], rot: [Math.PI / 2, 0, 0] }),
      );
    } else {
      arm.add(
        part(taperedBox(0.54, 0.54, 0.42, 0.42, 0.74), m.primary, { pos: [0, -1.0, 0] }),
        part(chamferBox(0.62, 0.5, 0.62, 0.13), m.dark, { pos: [0, -1.55, 0.03] }),
        part(chamferBox(0.48, 0.1, 0.1, 0.03), m.glow, { pos: [0, -1.53, 0.36] }),
      );
    }
    arms[side] = arm;
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -1.95, 0);
  arms[weaponSide].add(muzzle);

  group.add(hips, torso, head, arms[-1], arms[1]);

  return {
    group,
    head,
    torso,
    legs,
    weaponArm: arms[weaponSide],
    offArm: arms[-weaponSide],
    muzzle,
    core,
    height: 3.6,
    radius: 2.15,
  };
}
