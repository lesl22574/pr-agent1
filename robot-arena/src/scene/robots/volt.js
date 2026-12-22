/** ВОЛЬТ — парящий инженер с катушками, кольцами и «летающими» руками. */
import * as THREE from 'three';
import { part, chamferBox, taperedBox, prism, torus, ico, octa, hull, segment } from '../geometry.js';
import { additiveMaterial } from '../materials.js';

export function buildVolt(m, weaponSide, palette) {
  const group = new THREE.Group();
  const body = new THREE.Group(); // всё, что парит
  group.add(body);

  const base = new THREE.Group();
  const ring = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ring.push([Math.cos(a) * 0.56, 1.58, Math.sin(a) * 0.56], [Math.cos(a) * 0.34, 1.12, Math.sin(a) * 0.34]);
  }
  base.add(
    part(hull([...ring, [0, 0.72, 0], [0, 1.72, 0]]), m.dark),
    part(octa(0.14), m.glow, { pos: [0, 1.22, 0.44] }),
  );
  const ringOuter = part(torus(0.84, 0.055, 4, 16), m.secondary, { pos: [0, 1.3, 0], rot: [Math.PI / 2, 0, 0] });
  const ringInner = part(torus(0.6, 0.038, 4, 12), m.glow, { pos: [0, 0.95, 0], rot: [Math.PI / 2, 0, 0], cast: false });
  const flame = part(
    new THREE.ConeGeometry(0.24, 0.75, 6, 1, true),
    additiveMaterial(palette.glow, 1.8, 0.55),
    { pos: [0, 0.4, 0], rot: [Math.PI, 0, 0], cast: false, receive: false },
  );

  const torso = new THREE.Group();
  torso.position.y = 2.3;
  const core = part(ico(0.25), m.glow, { pos: [0, 0.05, 0.7] });
  torso.add(
    part(ico(0.82), m.primary, { scale: [1.1, 0.95, 0.9] }),
    part(torus(0.84, 0.09, 4, 10), m.secondary, { pos: [0, -0.24, 0], rot: [Math.PI / 2, 0, 0], scale: [1.07, 0.9, 1] }),
    core,
    part(torus(0.34, 0.065, 4, 8), m.dark, { pos: [0, 0.05, 0.68] }),
  );
  const coilBalls = [];
  for (const side of [-1, 1]) {
    const x = side * 0.58;
    torso.add(part(prism(0.19, 0.26, 0.24, 6), m.dark, { pos: [x, 0.62, -0.42] }));
    [0.22, 0.19, 0.16].forEach((r, i) => {
      torso.add(part(torus(r, 0.055, 4, 8), m.secondary, { pos: [x, 0.82 + i * 0.15, -0.42], rot: [Math.PI / 2, 0, 0] }));
    });
    torso.add(part(prism(0.05, 0.05, 0.56, 5), m.metal, { pos: [x, 0.98, -0.42] }));
    const ball = part(ico(0.12), m.glow, { pos: [x, 1.34, -0.42] });
    coilBalls.push(ball);
    torso.add(ball);
  }

  const head = new THREE.Group();
  head.position.set(0, 3.26, 0.05);
  head.add(
    part(ico(0.4, 1), m.dark, { scale: [1, 0.86, 1] }),
    part(
      hull([
        [-0.38, 0.12, 0], [0.38, 0.12, 0], [-0.26, 0.14, 0.3], [0.26, 0.14, 0.3],
        [-0.26, 0.14, -0.3], [0.26, 0.14, -0.3], [0, 0.44, -0.05],
      ]),
      m.primary,
    ),
    part(ico(0.14), m.glow, { pos: [0, -0.02, 0.36] }),
    part(torus(0.17, 0.04, 4, 8), m.metal, { pos: [0, -0.02, 0.35] }),
  );
  for (const side of [-1, 1]) {
    head.add(
      part(segment([side * 0.2, 0.22, -0.05], [side * 0.52, 0.66, -0.14], 0.028, 0.018, 5), m.metal),
      part(octa(0.085), m.glow, { pos: [side * 0.53, 0.68, -0.14] }),
    );
  }

  const arms = {};
  const hands = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 1.18, 2.6, 0);
    const hand = new THREE.Group();
    hand.add(
      part(taperedBox(0.32, 0.32, 0.44, 0.44, 0.5), m.primary, { pos: [0, -0.74, 0] }),
      part(chamferBox(0.4, 0.2, 0.4, 0.06), m.dark, { pos: [0, -1.14, 0] }),
      part(ico(0.1), m.glow, { pos: [0, -1.28, 0] }),
    );
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      hand.add(
        part(new THREE.ConeGeometry(0.075, 0.42, 5), m.secondary, {
          pos: [Math.cos(a) * 0.17, -1.4, Math.sin(a) * 0.17],
          rot: [Math.PI - Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3],
        }),
      );
    }
    arm.add(
      part(ico(0.26), m.primary),
      part(torus(0.2, 0.035, 4, 8), m.glow, { pos: [0, -0.38, 0], rot: [Math.PI / 2, 0, 0], cast: false }),
      hand,
    );
    hands.push(hand);
    arms[side] = arm;
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -1.6, 0);
  arms[weaponSide].add(muzzle);

  body.add(base, ringOuter, ringInner, flame, torso, head, arms[-1], arms[1]);

  return {
    group,
    head,
    torso,
    legs: [],
    weaponArm: arms[weaponSide],
    offArm: arms[-weaponSide],
    muzzle,
    core,
    height: 3.95,
    radius: 2.15,
    idle(t) {
      body.position.y = 0.14 + Math.sin(t * 2.1) * 0.09;
      ringOuter.rotation.z = t * 0.9;
      ringOuter.rotation.x = Math.PI / 2 + Math.sin(t * 1.3) * 0.12;
      ringInner.rotation.z = -t * 2.2;
      flame.scale.set(1, 0.85 + Math.sin(t * 23) * 0.12 + Math.sin(t * 37) * 0.08, 1);
      hands.forEach((hand, i) => {
        hand.position.y = Math.sin(t * 2.6 + i * Math.PI) * 0.06;
      });
      coilBalls.forEach((ball, i) => ball.scale.setScalar(1 + Math.max(0, Math.sin(t * 7 + i * 2.4)) * 0.25));
    },
  };
}
