/** ВЕКТОР — лёгкий дуэлянт на «обратных коленях», с бластером и энергоклинком. */
import * as THREE from 'three';
import { part, chamferBox, prism, octa, hull, segment } from '../geometry.js';

export function buildVector(m, weaponSide) {
  const group = new THREE.Group();

  const legs = [-1, 1].map((side) => {
    const x = side * 0.42;
    const hip = [x * 0.8, 1.82, 0];
    const knee = [x * 1.2, 1.22, 0.44];
    const ankle = [x * 1.28, 0.56, -0.24];
    const foot = [x * 1.3, 0.14, 0.06];
    const leg = new THREE.Group();
    leg.add(
      part(segment(hip, knee, 0.2, 0.13), m.primary),
      part(segment(knee, ankle, 0.14, 0.09), m.secondary),
      part(segment(ankle, foot, 0.08, 0.11), m.dark),
      part(octa(0.17), m.dark, { pos: knee }),
      part(octa(0.13), m.metal, { pos: ankle }),
      part(chamferBox(0.06, 0.3, 0.06, 0.01), m.glow, { pos: [knee[0] + side * 0.02, knee[1] - 0.22, knee[2] - 0.02], rot: [0.8, 0, 0] }),
      part(
        hull([
          [-0.21, 0, -0.22], [0.21, 0, -0.22], [0, 0, 0.6],
          [-0.15, 0.2, -0.16], [0.15, 0.2, -0.16], [0, 0.14, 0.22],
        ]),
        m.primary,
        { pos: [foot[0], 0, foot[2]] },
      ),
    );
    group.add(leg);
    return leg;
  });

  const hips = new THREE.Group();
  hips.position.y = 1.86;
  hips.add(
    part(
      hull([
        [-0.46, 0.12, -0.22], [0.46, 0.12, -0.22], [-0.46, 0.12, 0.22], [0.46, 0.12, 0.22],
        [0, -0.3, 0.22], [0, -0.3, -0.2],
      ]),
      m.dark,
    ),
  );

  const torso = new THREE.Group();
  torso.position.y = 1.98;
  const core = part(octa(0.16), m.glow, { pos: [0, 0.68, 0.46] });
  torso.add(
    part(prism(0.17, 0.23, 0.42, 6), m.metal, { pos: [0, 0.18, 0] }),
    part(
      hull([
        [-0.3, 0.36, 0.22], [0.3, 0.36, 0.22], [-0.3, 0.36, -0.2], [0.3, 0.36, -0.2],
        [-0.76, 1.04, 0.2], [0.76, 1.04, 0.2], [-0.7, 1.08, -0.3], [0.7, 1.08, -0.3],
        [0, 0.76, 0.48], [0, 1.22, 0.12], [0, 0.5, -0.36],
      ]),
      m.primary,
    ),
    part(
      hull([
        [-0.52, 0.99, 0.26], [0.52, 0.99, 0.26], [0, 0.74, 0.52], [0, 1.06, 0.42],
        [-0.42, 1.02, 0.18], [0.42, 1.02, 0.18],
      ]),
      m.secondary,
    ),
    core,
  );

  for (const side of [-1, 1]) {
    torso.add(
      // наплечник
      part(
        hull([
          [0, 0.2, -0.22], [0, 0.2, 0.22], [side * 0.46, 0.06, 0], [0, -0.1, -0.2], [0, -0.1, 0.2],
          [side * 0.3, 0.2, -0.14], [side * 0.3, 0.2, 0.14],
        ]),
        m.secondary,
        { pos: [side * 0.82, 1.06, 0] },
      ),
      // крылья-ускорители
      part(
        hull([
          [0, 0, 0], [side * 1.0, 0.8, -0.2], [side * 0.26, 0.44, -0.04], [side * 0.05, -0.12, -0.08],
          [side * 0.94, 0.76, -0.28], [0, 0, -0.1], [side * 0.26, 0.42, -0.14],
        ]),
        m.primary,
        { pos: [side * 0.26, 0.82, -0.36] },
      ),
      part(segment([side * 0.28, 0.86, -0.42], [side * 1.26, 1.66, -0.6], 0.028, 0.012, 4), m.glow),
      part(prism(0.1, 0.15, 0.4, 6), m.dark, { pos: [side * 0.32, 0.62, -0.48], rot: [0.3, 0, 0] }),
      part(prism(0.1, 0.1, 0.04, 6), m.glow, { pos: [side * 0.32, 0.41, -0.55], rot: [0.3, 0, 0] }),
    );
  }

  const head = new THREE.Group();
  head.position.set(0, 3.42, 0.06);
  head.add(
    part(
      hull([
        [-0.24, -0.16, -0.2], [0.24, -0.16, -0.2], [-0.27, 0.13, -0.22], [0.27, 0.13, -0.22],
        [0, -0.2, 0.34], [0, 0.06, 0.4], [0, 0.27, -0.08], [-0.19, -0.18, 0.1], [0.19, -0.18, 0.1],
      ]),
      m.secondary,
    ),
    part(prism(0.1, 0.1, 0.24, 6), m.dark, { pos: [0, -0.24, -0.04] }),
  );
  for (const side of [-1, 1]) {
    head.add(
      part(chamferBox(0.22, 0.055, 0.05, 0.01), m.glow, { pos: [side * 0.11, 0.0, 0.3], rot: [0, side * 0.55, side * 0.35] }),
      part(hull([[0, 0, 0], [0, 0.1, -0.12], [side * 0.08, 0.56, -0.42], [side * 0.06, 0.03, -0.06]]), m.primary, {
        pos: [side * 0.22, 0.08, -0.08],
      }),
    );
  }

  const arms = {};
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.98, 2.98, 0);
    arm.add(
      part(segment([0, 0, 0], [side * 0.08, -0.56, 0], 0.13, 0.1), m.dark),
      part(octa(0.15), m.metal, { pos: [side * 0.08, -0.6, 0] }),
    );
    if (side === weaponSide) {
      arm.add(
        part(chamferBox(0.3, 0.76, 0.36, 0.08), m.primary, { pos: [side * 0.08, -1.02, 0.02] }),
        part(chamferBox(0.34, 0.14, 0.4, 0.04), m.secondary, { pos: [side * 0.08, -1.24, 0.02] }),
        part(prism(0.1, 0.1, 0.36, 6), m.dark, { pos: [side * 0.08, -1.55, 0.02] }),
        part(prism(0.13, 0.13, 0.06, 6), m.glow, { pos: [side * 0.08, -1.73, 0.02] }),
        // энергоклинок
        part(
          hull([
            [-0.015, -0.7, 0.2], [0.015, -0.7, 0.2], [0, -1.35, 0.34], [0, -2.25, 0.22], [0, -1.3, 0.18],
          ]),
          m.glow,
          { pos: [side * 0.08, 0, 0.03], cast: false },
        ),
      );
    } else {
      arm.add(
        part(segment([side * 0.08, -0.6, 0], [side * 0.1, -1.35, 0.04], 0.14, 0.11), m.primary),
        part(prism(0.38, 0.38, 0.09, 6), m.secondary, { pos: [side * 0.24, -1.0, 0], rot: [0, 0, Math.PI / 2] }),
        part(prism(0.14, 0.14, 0.11, 6), m.glow, { pos: [side * 0.26, -1.0, 0], rot: [0, 0, Math.PI / 2] }),
        part(chamferBox(0.2, 0.24, 0.26, 0.05), m.dark, { pos: [side * 0.1, -1.45, 0.04] }),
      );
    }
    arms[side] = arm;
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(weaponSide * 0.08, -1.82, 0.02);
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
    height: 3.75,
    radius: 2.15,
  };
}
