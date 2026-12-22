/** Квадрокоптеры-помощники. Цвет огня показывает роль. */
import * as THREE from 'three';
import { createGlow } from '../materials.js';
import { ModelBuilder } from '../ModelBuilder.js';

export const DRONE_COLORS = {
  water: { light: '#4fc3ff', body: '#e8eef5' },
  harvest: { light: '#8dff6a', body: '#ffd166' },
  plant: { light: '#ffcf4a', body: '#c7b3ff' },
};

export function createDrone(kind) {
  const { light, body } = DRONE_COLORS[kind];
  const root = new THREE.Group();
  const builder = new ModelBuilder({ seed: 12, jitter: 0.04 })
    .ico(0.26, body, { detail: 1, s: [1.15, 0.6, 1.15] })
    .cylinder(0.16, 0.2, 0.08, '#4b545f', { p: [0, -0.16, 0] })
    .ico(0.09, light, { p: [0, -0.22, 0], layer: 'glow' })
    .box(0.1, 0.07, 0.04, '#1f2b3a', { p: [0, 0.02, 0.29] })
    .box(0.05, 0.035, 0.02, light, { p: [0, 0.02, 0.315], layer: 'glow' });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    builder.beam([0, 0.02, 0], [x * 0.38, 0.07, z * 0.38], 0.028, '#8a949f');
    builder.cylinder(0.055, 0.055, 0.09, '#4b545f', { p: [x * 0.38, 0.09, z * 0.38] });
  }
  root.add(builder.toObject({ receiveShadow: false }));

  const rotorMaterial = new THREE.MeshBasicMaterial({
    color: '#dfe8f2',
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rotorGeometry = new THREE.BoxGeometry(0.44, 0.008, 0.045);
  const rotors = [];
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const rotor = new THREE.Mesh(rotorGeometry, rotorMaterial);
    rotor.position.set(x * 0.38, 0.15, z * 0.38);
    root.add(rotor);
    rotors.push(rotor);
  }

  const glow = createGlow(light, 1.3, 0.55);
  glow.position.y = -0.24;
  root.add(glow);
  return { root, rotors };
}
