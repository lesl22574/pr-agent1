import * as THREE from 'three';
import { C } from './palette.js';
import { Kit } from './kit.js';

/** Грузовая ракета. flame — пламя, видно только в полёте. */
export function createRocket() {
  const group = new THREE.Group();
  const k = new Kit(201);
  k.at({ y: 0.75 }, () => {
    k.lathe([[0, 0], [0.5, 0], [0.74, 0.3], [0.88, 1.1], [0.9, 1.9], [0.8, 2.75], [0.66, 3.3]], 12, C.white, { vary: 0.03 });
    k.lathe([[0.66, 3.3], [0.44, 3.85], [0.2, 4.2], [0, 4.36]], 12, C.orange, { vary: 0.03 });
    k.cyl(0.905, 0.9, 0.2, 12, C.teal, { y: 1.05 });
    k.cyl(0.8, 0.86, 0.1, 12, C.orange, { y: 2.55 });
    k.cyl(0.03, 0.04, 0.35, 5, C.white, { y: 4.3 });
    k.ico(0.065, 1, C.red, { y: 4.68, glow: 1.2, night: 1 });
    // Иллюминаторы
    for (const [angle, y, r] of [[0, 2.05, 0.27], [2.1, 2.05, 0.2], [-2.1, 2.05, 0.2]]) {
      k.at({ ry: angle }, () =>
        k.at({ y, z: 0.8, rx: Math.PI / 2 }, () => {
          k.cyl(r + 0.08, r + 0.1, 0.14, 10, C.cream);
          k.cyl(r, r, 0.17, 10, '#6fd3e8', { night: 1.1, gloss: 0.9, vary: 0.02 });
        }));
    }
    // Стабилизаторы — они же опоры
    k.around(4, () => {
      k.hull([[-0.05, 1.05, 0.8], [0.05, 1.05, 0.8], [-0.05, 0.1, 0.55], [0.05, 0.1, 0.55], [-0.04, -0.35, 1.5], [0.04, -0.35, 1.5], [-0.04, 0.15, 1.42], [0.04, 0.15, 1.42]], C.orange, { vary: 0.04 });
      k.bevel(0.3, 0.09, 0.34, 0.03, C.dark, { y: -0.44, z: 1.48 });
    }, Math.PI / 4);
    k.cyl(0.3, 0.46, 0.34, 10, C.dark, { y: -0.32 });
    k.box(0.5, 0.62, 0.05, C.cream, { y: 0.32, z: 0.8, rx: -0.12 });
  });
  group.add(k.mesh());

  const fire = new Kit(202);
  fire.cone(0.42, 2, 8, '#ff8a2a', { rx: Math.PI, glow: 2.2, top: '#ffb648' });
  fire.cone(0.26, 1.25, 7, '#ffe9a8', { rx: Math.PI, y: -0.02, glow: 3, top: '#ffffff' });
  const flame = fire.mesh({ castShadow: false, receiveShadow: false });
  flame.position.y = 0.42;
  flame.visible = false;
  group.add(flame);
  return { group, flame };
}

/** Ровер-исследователь на шести колёсах. */
export function createRover() {
  const group = new THREE.Group();
  const k = new Kit(211);
  k.at({ y: 0.42 }, () => {
    k.bevel(1.05, 0.42, 1.65, 0.1, C.white, { vary: 0.03 });
    k.bevel(1.12, 0.12, 1.5, 0.04, C.orange, { y: 0.12 });
    k.at({ y: 0.45, z: -0.28, rx: -0.12 }, () => {
      k.box(1.2, 0.05, 0.95, C.cream);
      for (const x of [-0.38, 0, 0.38]) for (const z of [-0.2, 0.2]) k.box(0.34, 0.03, 0.36, '#24408c', { x, z, y: 0.045, gloss: 0.9, vary: 0.2 });
    });
    // Мачта с «глазами»
    k.cyl(0.05, 0.065, 0.62, 6, C.steel, { x: 0.26, z: 0.55, y: 0.4 });
    k.at({ x: 0.26, y: 1.06, z: 0.6 }, () => {
      k.bevel(0.52, 0.26, 0.26, 0.05, C.white);
      for (const x of [-0.13, 0.13]) {
        k.cyl(0.085, 0.085, 0.08, 8, C.dark, { x, y: 0.13, z: 0.12, rx: Math.PI / 2 });
        k.cyl(0.055, 0.055, 0.1, 8, '#7ff0e6', { x, y: 0.13, z: 0.12, rx: Math.PI / 2, glow: 0.8, night: 1.4 });
      }
    });
    k.cyl(0.012, 0.018, 0.95, 4, C.grey, { x: -0.42, z: -0.6, y: 0.4, rz: 0.1 });
    k.ico(0.045, 0, C.red, { x: -0.51, z: -0.6, y: 1.36, glow: 1 });
    for (const x of [-0.36, 0.36]) k.box(0.2, 0.1, 0.05, C.lamp, { x, y: 0.16, z: 0.83, glow: 0.3, night: 3 });
    k.beam([-0.2, 0.3, 0.8], [-0.3, 0.44, 1.12], 0.035, C.steel);
    k.beam([-0.3, 0.44, 1.12], [-0.3, 0.12, 1.3], 0.03, C.steel);
    k.ico(0.075, 0, C.orange, { x: -0.3, y: 0.1, z: 1.3 });
    for (const x of [-0.6, 0.6]) k.beam([x * 0.94, 0.12, -0.62], [x * 0.94, 0.12, 0.62], 0.04, C.steel);
  });
  group.add(k.mesh());

  const wheel = new Kit(212);
  wheel.cyl(0.27, 0.27, 0.22, 10, C.dark, { rz: Math.PI / 2, x: 0.11, vary: 0.12 });
  wheel.cyl(0.13, 0.13, 0.25, 6, C.cream, { rz: Math.PI / 2, x: 0.125 });
  const template = wheel.mesh();
  const wheels = [];
  for (const x of [-0.68, 0.68]) {
    for (const z of [-0.62, 0, 0.62]) {
      const w = template.clone();
      w.position.set(x, 0.27, z);
      group.add(w);
      wheels.push(w);
    }
  }
  return { group, wheels };
}

/** Дрон-поливальщик. */
export function createDrone() {
  const group = new THREE.Group();
  const k = new Kit(221);
  k.ico(0.2, 1, C.white, { sy: 0.72, vary: 0.03 });
  k.cyl(0.205, 0.205, 0.05, 9, C.orange, { y: -0.03 });
  k.cyl(0.085, 0.085, 0.06, 9, C.black, { y: 0.02, z: 0.14, rx: Math.PI / 2 });
  k.cyl(0.055, 0.055, 0.075, 9, '#7ff0e6', { y: 0.02, z: 0.14, rx: Math.PI / 2, glow: 1.2, night: 1 });
  k.ico(0.11, 1, C.blue, { y: -0.17, top: C.ice, gloss: 0.7, glow: 0.15 });
  k.around(4, () => {
    k.beam([0, 0, 0.12], [0, 0.05, 0.36], 0.022, C.steel);
    k.cyl(0.03, 0.03, 0.07, 6, C.dark, { y: 0.03, z: 0.36 });
  }, Math.PI / 4);
  group.add(k.mesh({ receiveShadow: false }));

  const blade = new Kit(222);
  blade.box(0.3, 0.008, 0.035, '#dff6fb');
  const template = blade.mesh({ castShadow: false });
  const rotors = [0, 1, 2, 3].map((i) => {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const rotor = template.clone();
    rotor.position.set(Math.sin(a) * 0.36, 0.11, Math.cos(a) * 0.36);
    group.add(rotor);
    return rotor;
  });
  return { group, rotors };
}
